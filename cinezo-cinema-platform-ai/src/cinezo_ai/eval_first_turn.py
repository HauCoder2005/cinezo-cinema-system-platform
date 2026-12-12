"""Compare Qwen3.5 base and LoRA predictions on the first-turn test splits."""

import argparse
import csv
import json
import re
import unicodedata
from collections import Counter, defaultdict
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from pathlib import Path
from statistics import fmean
from typing import Any

import yaml

from cinezo_ai.data import Purpose
from cinezo_ai.llm import ToolCallRequest, parse_qwen_tool_calls
from cinezo_ai.reply_renderer import parse_structured_reply
from cinezo_ai.train_sft import (
    AGENTS,
    DEFAULT_CONFIG,
    MODULE_ROOT,
    TURN_END,
    FirstTurnSample,
    TrainConfig,
    generation_prompt,
    load_first_turn,
    load_text_model,
)

DATA_ROOT = MODULE_ROOT.parent / "cinezo-cinema-platform-data"
DEFAULT_REPORT = MODULE_ROOT / "reports/2026-12-12-first-turn-eval.md"
METRICS = ("behavior", "tool_set", "arguments", "intent", "slot_f1")


def _normalize_name(value: str) -> str:
    plain = unicodedata.normalize("NFD", value.casefold()).replace("đ", "d")
    plain = "".join(char for char in plain if unicodedata.category(char) != "Mn")
    words = re.findall(r"[a-z0-9]+", plain)
    return " ".join(word for word in words if word not in {"cinezo", "rap", "chi", "nhanh", "phim"})


def _read_csv(path: Path) -> list[dict[str, str]]:
    with path.open(encoding="utf-8", newline="") as stream:
        return list(csv.DictReader(stream))


class ArgumentMatching:
    def __init__(self, contract: dict[str, Any], catalog_dir: Path) -> None:
        if contract["default"] != "exact":
            raise ValueError("argument matching default must be exact")
        self.rules: dict[str, dict[str, str]] = contract["arguments"]
        self.entities: dict[str, dict[str, set[str]]] = {
            "cinema": {
                row["id"]: {_normalize_name(row["name"])} for row in _read_csv(catalog_dir / "cinema.csv")
            },
            "movie": {
                row["id"]: {_normalize_name(row["title"])} for row in _read_csv(catalog_dir / "movie.csv")
            },
        }
        for alias in _read_csv(catalog_dir / "cinema_alias.csv"):
            self.entities["cinema"][alias["cinema_id"]].add(_normalize_name(alias["alias"]))
        for rule in self.rules.values():
            if rule["strategy"] not in ("exact", "set", "entity_resolve"):
                raise ValueError(f"unsupported argument strategy: {rule}")
            if rule["strategy"] == "entity_resolve" and rule.get("entity") not in self.entities:
                raise ValueError(f"unsupported entity: {rule}")

    @classmethod
    def load(cls, path: Path, catalog_dir: Path) -> "ArgumentMatching":
        return cls(yaml.safe_load(path.read_text(encoding="utf-8")), catalog_dir)

    def _resolve(self, entity: str, value: Any) -> str | None:
        query = _normalize_name(value) if isinstance(value, str) else ""
        if not query:
            return None
        identifiers = {
            identifier
            for identifier, names in self.entities[entity].items()
            if any(query == name or query in name.split() or name.startswith(query + " ") for name in names)
        }
        return next(iter(identifiers)) if len(identifiers) == 1 else None

    def matches(self, tool: str, arg: str, expected: Any, actual: Any) -> bool:
        rule = self.rules.get(f"{tool}.{arg}", {"strategy": "exact"})
        if rule["strategy"] == "entity_resolve":
            identifier = self._resolve(rule["entity"], expected)
            return identifier is not None and identifier == self._resolve(rule["entity"], actual)
        if rule["strategy"] == "set":
            return (
                isinstance(expected, list)
                and isinstance(actual, list)
                and Counter(json.dumps(item, sort_keys=True) for item in expected)
                == Counter(json.dumps(item, sort_keys=True) for item in actual)
            )
        if isinstance(expected, str) and isinstance(actual, str):
            return expected.casefold() == actual.casefold()
        return type(expected) is type(actual) and expected == actual


@dataclass(frozen=True)
class Prediction:
    behavior: str
    calls: tuple[ToolCallRequest, ...] = ()
    intent: str | None = None
    slots: frozenset[str] = frozenset()


def _parameter_value(raw: str, schema: dict[str, Any]) -> Any:
    raw = raw.strip()
    kind = schema.get("type")
    if kind == "string" or (isinstance(kind, list) and "string" in kind and raw != "null"):
        return raw
    if raw in ("True", "False") and kind == "boolean":
        return raw == "True"
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return raw


def parse_prediction(content: str, tools: list[dict[str, Any]]) -> Prediction:
    content = content.strip()
    for terminator in (TURN_END, "<|endoftext|>"):
        content = content.removesuffix(terminator).rstrip()
    calls = parse_qwen_tool_calls(content)
    if calls:
        definitions = [tool.get("function", tool) for tool in tools]
        parameters = {tool["name"]: tool.get("parameters", {}).get("properties", {}) for tool in definitions}
        typed = tuple(
            ToolCallRequest(
                name=call.name,
                arguments={
                    key: _parameter_value(raw, parameters.get(call.name, {}).get(key, {}))
                    for key, raw in call.arguments.items()
                },
            )
            for call in calls
        )
        return Prediction("tool", calls=typed)
    reply = parse_structured_reply(content)
    if reply is None:
        return Prediction("invalid")
    return Prediction(
        reply["behavior"],
        intent=reply.get("expected_reply_intent"),
        slots=frozenset(reply.get("missing_slots", ())),
    )


def _expected_prediction(sample: FirstTurnSample) -> Prediction:
    label = sample.messages[-1]
    if calls := label.get("tool_calls"):
        return Prediction("tool", calls=tuple(ToolCallRequest.model_validate(call) for call in calls))
    result = parse_prediction(label["content"], sample.tools)
    if result.behavior not in ("clarify", "refuse"):
        raise ValueError(f"invalid expected behavior for {sample.sample_id}")
    return result


def _matching_calls(
    expected: tuple[ToolCallRequest, ...], actual: tuple[ToolCallRequest, ...], matching: ArgumentMatching
) -> bool:
    if len(expected) != len(actual):
        return False
    remaining = list(actual)
    for target in expected:
        for index, call in enumerate(remaining):
            if (
                target.name == call.name
                and target.arguments.keys() == call.arguments.keys()
                and all(
                    matching.matches(target.name, key, value, call.arguments[key])
                    for key, value in target.arguments.items()
                )
            ):
                remaining.pop(index)
                break
        else:
            return False
    return True


def score_prediction(
    expected: Prediction, actual: Prediction, matching: ArgumentMatching
) -> dict[str, float]:
    behavior_correct = actual.behavior == expected.behavior
    scores = {"behavior": float(behavior_correct)}
    if expected.behavior == "tool":
        scores["tool_set"] = float(
            behavior_correct
            and {call.name for call in expected.calls} == {call.name for call in actual.calls}
        )
        scores["arguments"] = float(
            behavior_correct and _matching_calls(expected.calls, actual.calls, matching)
        )
    else:
        scores["intent"] = float(behavior_correct and actual.intent == expected.intent)
        if expected.behavior == "clarify":
            total = len(expected.slots) + len(actual.slots)
            scores["slot_f1"] = (
                (2 * len(expected.slots & actual.slots) / total if total else 1.0)
                if behavior_correct
                else 0.0
            )
    return scores


@dataclass(frozen=True)
class CaseResult:
    sample: FirstTurnSample
    expected: Prediction
    actual: Prediction
    scores: dict[str, float]
    parse_error: str | None = None


def evaluate(
    samples: Sequence[FirstTurnSample], generate: Callable[[FirstTurnSample], str], matching: ArgumentMatching
) -> list[CaseResult]:
    results = []
    for sample in samples:
        expected = _expected_prediction(sample)
        content = generate(sample)
        error = None
        try:
            actual = parse_prediction(content, sample.tools)
        except ValueError as exc:
            actual = Prediction("invalid")
            error = str(exc)
        scores = score_prediction(expected, actual, matching)
        results.append(CaseResult(sample, expected, actual, scores, error))
    return results


def _summary(results: list[CaseResult]) -> dict[str, str]:
    values: dict[str, list[float]] = defaultdict(list)
    for result in results:
        for name, score in result.scores.items():
            values[name].append(score)
    return {
        name: f"{fmean(values[name]):.1%} (n={len(values[name])})" if values[name] else "—"
        for name in METRICS
    }


def _error_summary(result: CaseResult) -> str:
    failures = ", ".join(metric for metric, score in result.scores.items() if score < 1)
    if not failures:
        return "Đúng"
    if result.parse_error is not None:
        return result.parse_error
    actual = result.actual
    detail = ", ".join(call.name for call in actual.calls) or actual.intent or actual.behavior
    return f"{detail} ({failures})"


def write_report(
    path: Path, model: str, adapter: Path, base: list[CaseResult], lora: list[CaseResult]
) -> None:
    lines = [
        "# Đánh giá lượt đầu trên tập test",
        "",
        f"Model gốc `{model}`. Adapter `{adapter.name}`. Cả hai dùng cùng prompt và giải mã greedy.",
        "Tool set và đối số tính trên mẫu kỳ vọng gọi tool. Intent tính trên mẫu clarify/refuse. "
        "F1 slot lấy trung bình theo mẫu clarify.",
        "",
        "| Agent | Nhóm | Model | Mẫu | Hành vi | Tập tool | Đối số | Intent | F1 slot |",
        "|---|---|---|---:|---:|---:|---:|---:|---:|",
    ]
    for agent in AGENTS:
        for flag, label in ((None, "Tất cả"), (True, "unproven_dependency")):
            for model_label, results in (("Base", base), ("LoRA", lora)):
                group = [
                    item
                    for item in results
                    if item.sample.agent == agent
                    and (flag is None or item.sample.unproven_dependency is flag)
                ]
                summary = _summary(group)
                metrics = " | ".join(summary[name] for name in METRICS)
                lines.append(f"| {agent} | {label} | {model_label} | {len(group)} | {metrics} |")
    lines.extend(
        ["", "## Lỗi tiêu biểu", "", "| Sample ID | Agent | Kỳ vọng | Base | LoRA |", "|---|---|---|---|---|"]
    )
    errors = [
        (a, b)
        for a, b in zip(base, lora, strict=True)
        if any(score < 1 for score in (*a.scores.values(), *b.scores.values()))
    ]
    errors.sort(
        key=lambda pair: (
            min(pair[1].scores.values()),
            min(pair[0].scores.values()),
            pair[0].sample.sample_id,
        )
    )
    examples = [pair for agent in AGENTS for pair in [p for p in errors if p[0].sample.agent == agent][:5]]
    identifiers = {a.sample.sample_id for a, _ in examples}
    examples.extend(
        [pair for pair in errors if pair[0].sample.sample_id not in identifiers][: 10 - len(examples)]
    )
    for a, b in examples:
        label = ", ".join(call.name for call in a.expected.calls) or a.expected.intent or a.expected.behavior
        values = [f"`{a.sample.sample_id}`", a.sample.agent, label, _error_summary(a), _error_summary(b)]
        lines.append(
            "| " + " | ".join(value.replace("|", "&#124;").replace("\n", " ") for value in values) + " |"
        )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def generate_reply(model: Any, tokenizer: Any, sample: FirstTurnSample, max_new_tokens: int) -> str:
    import torch

    prompt = generation_prompt(sample, tokenizer)
    inputs = tokenizer(prompt, return_tensors="pt", add_special_tokens=False).to(model.device)
    with torch.inference_mode():
        tokens = model.generate(
            **inputs,
            do_sample=False,
            temperature=None,
            top_p=None,
            top_k=None,
            max_new_tokens=max_new_tokens,
            eos_token_id=tokenizer.eos_token_id,
            pad_token_id=tokenizer.pad_token_id,
        )
    return str(tokenizer.decode(tokens[0, inputs.input_ids.shape[-1] :], clean_up_tokenization_spaces=False))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG)
    parser.add_argument("--dataset-dir", type=Path)
    parser.add_argument("--adapter", type=Path)
    parser.add_argument("--precision", choices=("auto", "qlora", "bf16"), default="auto")
    parser.add_argument("--report", type=Path, default=DEFAULT_REPORT)
    parser.add_argument("--max-new-tokens", type=int, default=512)
    args = parser.parse_args()
    config = TrainConfig.load(args.config)
    dataset = (args.dataset_dir or config.dataset_dir).expanduser()
    adapter = (args.adapter or config.output_dir).expanduser().resolve()
    if not (adapter / "adapter_config.json").is_file():
        parser.error(f"missing adapter_config.json in {adapter}")
    if args.max_new_tokens < 1:
        parser.error("--max-new-tokens must be positive")
    samples = [
        sample for agent in AGENTS for sample in load_first_turn(dataset, agent, "test", Purpose.EVALUATION)
    ]
    matching = ArgumentMatching.load(
        DATA_ROOT / "contracts/argument_matching.yaml", DATA_ROOT / "demo/catalog/v2"
    )

    from peft import PeftModel
    from transformers import AutoTokenizer

    tokenizer = AutoTokenizer.from_pretrained(config.model)
    model, gpu = load_text_model(config.model, args.precision)
    print(f"Evaluating {len(samples)} test samples on {gpu['name']} ({gpu['precision']})")
    model.eval()
    base = evaluate(
        samples, lambda sample: generate_reply(model, tokenizer, sample, args.max_new_tokens), matching
    )
    lora_model = PeftModel.from_pretrained(model, adapter)
    lora_model.eval()
    lora = evaluate(
        samples, lambda sample: generate_reply(lora_model, tokenizer, sample, args.max_new_tokens), matching
    )
    write_report(args.report, config.model, adapter, base, lora)
    print(f"Report: {args.report}")


if __name__ == "__main__":
    main()
