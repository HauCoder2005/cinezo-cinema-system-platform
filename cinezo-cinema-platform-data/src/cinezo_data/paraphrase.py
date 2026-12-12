"""Kiểm soát paraphrase dựa trên prompt có version và cache cục bộ."""

import argparse
import hashlib
import json
import os
import re
from collections import Counter
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any, Literal, Protocol

import yaml
from pydantic import Field, ValidationError

from cinezo_data import SCHEMA_VERSION
from cinezo_data.business_time import DateSpan, merge_spans, resolve_date_spans, resolve_horizon_days
from cinezo_data.config import MODULE_ROOT, Settings
from cinezo_data.models import DataOrigin, GenerationProvenance, Sample, Split, ToolCall, _Frozen
from cinezo_data.scenarios import ScenarioSpec, load_scenarios, render
from cinezo_data.split import char_trigrams, normalize_query

PROMPT_VERSION = "v1"
_PLACEHOLDERS = re.compile(r"\{[^{}]+\}")
_DIGITS = re.compile(r"\d+")


class ParaphraseProvider(Protocol):
    def generate(self, scenario_id: str, template: str, count: int) -> tuple[str, ...]: ...


class ParaphraseEntry(_Frozen):
    text: str
    status: Literal["accepted", "rejected"]
    reject_reason: str | None = None


class CachedTemplate(_Frozen):
    source_template_hash: str
    provider: str
    model: str
    prompt_version: str
    generated_at: datetime
    entries: tuple[ParaphraseEntry, ...]


def template_hash(template: str) -> str:
    return hashlib.sha256(template.encode("utf-8")).hexdigest()


class CachedParaphraseProvider:
    def __init__(self, root: Path) -> None:
        self._root = root

    def load(self, scenario_id: str) -> tuple[CachedTemplate, ...]:
        path = self._root / f"{scenario_id}.yaml"
        if not path.is_file():
            return ()
        return tuple(
            CachedTemplate.model_validate(row) for row in yaml.safe_load(path.read_text(encoding="utf-8"))
        )

    def generate(self, scenario_id: str, template: str, count: int) -> tuple[str, ...]:
        return tuple(
            row.text
            for item in self.load(scenario_id)
            if item.source_template_hash == template_hash(template) and item.prompt_version == PROMPT_VERSION
            for row in item.entries
            if row.status == "accepted"
        )[:count]

    def store(self, scenario_id: str, generated: CachedTemplate) -> None:
        self._root.mkdir(parents=True, exist_ok=True)
        path = self._root / f"{scenario_id}.yaml"
        current = self.load(scenario_id)
        if any(item.source_template_hash == generated.source_template_hash for item in current):
            return
        with path.open("w", encoding="utf-8", newline="\n") as stream:
            yaml.safe_dump(
                [item.model_dump(mode="json") for item in (*current, generated)],
                stream,
                allow_unicode=True,
                sort_keys=False,
            )


class FakeParaphraseProvider:
    def __init__(self, responses: tuple[str, ...]) -> None:
        self._responses = responses

    def generate(self, scenario_id: str, template: str, count: int) -> tuple[str, ...]:
        return self._responses[:count]


class StaticParaphraseRecord(_Frozen):
    paraphrase_id: str = Field(pattern=r"^[a-z0-9][a-z0-9._-]{2,127}$")
    scenario_id: str
    source_sample_id: str
    agent: Literal["customer", "business"]
    split: Literal["train"]
    data_origin: Literal["cinezo_paraphrase"]
    generator: str = Field(min_length=1)
    prompt_version: str = Field(default="legacy-v1", min_length=1)
    generated_at: date
    style: str = Field(min_length=1)
    query: str = Field(min_length=1)


@dataclass(frozen=True)
class StaticDecision:
    record: StaticParaphraseRecord | None
    reason: str | None
    line: int
    identifier: str


class StaticFileParaphraseProvider:
    """Offline Strategy: read generated questions from an immutable JSONL input."""

    def __init__(self, path: Path, sources: Mapping[str, Sample | Mapping[str, Any]] | None = None) -> None:
        self.path = path
        self.sources = sources or {}

    def read(self) -> tuple[tuple[dict[str, Any], ...], tuple[tuple[int, str], ...]]:
        records = []
        errors = []
        with self.path.open(encoding="utf-8") as stream:
            for line_number, line in enumerate(stream, 1):
                try:
                    value = json.loads(line)
                except json.JSONDecodeError:
                    errors.append((line_number, "invalid_json"))
                    continue
                if not isinstance(value, dict):
                    errors.append((line_number, "invalid_record"))
                    continue
                records.append(value)
        return tuple(records), tuple(errors)

    def generate(self, scenario_id: str, template: str, count: int) -> tuple[str, ...]:
        records, _ = self.read()
        return tuple(
            str(record["query"])
            for record in records
            if record.get("scenario_id") == scenario_id
            and (source := self.sources.get(str(record.get("source_sample_id")))) is not None
            and normalize_query(_source_query(source)) == normalize_query(template)
        )[:count]


def _source_query(source: Sample | Mapping[str, Any]) -> str:
    if isinstance(source, Sample):
        return next((message.content for message in reversed(source.messages) if message.role == "user"), "")
    return next(
        (str(message["content"]) for message in reversed(source["messages"]) if message["role"] == "user"),
        "",
    )


def _source_field(source: Sample | Mapping[str, Any], field: str) -> str:
    value = getattr(source, field) if isinstance(source, Sample) else source[field]
    return str(value)


def _call_dates(source: Sample | Mapping[str, Any]) -> tuple[frozenset[DateSpan], int | None, bool]:
    """Date spans, forecast horizon and showtime references carried by the source's expected calls."""
    calls = source.expected_calls if isinstance(source, Sample) else source.get("expected_calls", ())
    spans: set[DateSpan] = set()
    horizon = None
    showtime = False
    for call in calls:
        arguments = call.arguments if isinstance(call, ToolCall) else call["arguments"]
        if "date" in arguments:
            value = date.fromisoformat(str(arguments["date"]))
            spans.add((value, value))
        if "start_date" in arguments and "end_date" in arguments:
            start = date.fromisoformat(str(arguments["start_date"]))
            spans.add((start, date.fromisoformat(str(arguments["end_date"]))))
        if "horizon_days" in arguments:
            horizon = int(arguments["horizon_days"])
        showtime = showtime or "showtime_id" in arguments
    return frozenset(spans), horizon, showtime


def _date_reason(source: Sample | Mapping[str, Any], query: str, reference: date) -> str | None:
    """Relative dates resolve per ADR 0009 and must match the dates the source calls use."""
    expected, horizon, showtime = _call_dates(source)
    expected = merge_spans(expected)
    found = merge_spans(resolve_date_spans(query, reference))
    if expected:
        if not found:
            return "entity_date_missing"
        if found != expected:
            return "entity_date"
    elif showtime and merge_spans(resolve_date_spans(_source_query(source), reference)) != found:
        # The showtime fixes the date even though no call argument spells it out.
        return "entity_date"
    if horizon is not None and resolve_horizon_days(query) != horizon:
        return "entity_horizon"
    return None


def _times(text: str) -> set[int]:
    found = {int(hour) * 60 + int(minute) for hour, minute in re.findall(r"\b(\d{1,2}):(\d{2})\b", text)}
    for match in re.finditer(r"\b(\d{1,2})\s*(?:h|giờ)\s*(\d{1,2})?\b", text, re.IGNORECASE):
        hour = int(match[1])
        context = text[match.end() : match.end() + 12].lower()
        if hour <= 12 and ("tối" in context or "chiều" in context):
            hour += 12
        found.add(hour * 60 + int(match[2] or 0))
    return found


def _entity_reason(
    source: Sample | Mapping[str, Any], query: str, settings: Settings, entity_names: Sequence[str]
) -> str | None:
    source_query = _source_query(source)
    source_norm = normalize_query(source_query)
    query_norm = normalize_query(query)
    for name in entity_names:
        canonical = normalize_query(name).removeprefix("cinezo ")
        if len(canonical) >= 5 and canonical in source_norm and canonical not in query_norm:
            # Short branch aliases are allowed only when they unambiguously name the same area.
            match = re.fullmatch(r"quan (\d+)", canonical)
            if not match or f"q{match[1]}" not in query_norm.split():
                return "entity_name"
    if reason := _date_reason(source, query, settings.reference_date):
        return reason
    source_times = _times(source_query)
    query_times = _times(query)
    if source_times and not source_times.issubset(query_times):
        return "entity_time"
    for code in re.findall(r"\b[A-Z][A-Z0-9]{3,}\b|\b[A-Z]\d{1,2}\b", source_query):
        if normalize_query(code) not in query_norm.split():
            return "entity_code"
    return None


def validate_static_records(
    records: Sequence[Mapping[str, Any]],
    sources: Mapping[str, Sample | Mapping[str, Any]],
    held_out_queries: Iterable[str],
    settings: Settings,
    entity_names: Sequence[str] = (),
) -> tuple[StaticDecision, ...]:
    """Reject each bad line independently, preserving reasons for review."""
    held_out = [char_trigrams(normalize_query(text)) for text in held_out_queries]
    seen_ids: set[str] = set()
    seen_queries = {normalize_query(_source_query(source)) for source in sources.values()}
    decisions = []
    for line, raw in enumerate(records, 1):
        identifier = str(raw.get("paraphrase_id", f"line-{line}"))
        try:
            record = StaticParaphraseRecord.model_validate(raw)
        except ValidationError:
            decisions.append(StaticDecision(None, "invalid_record", line, identifier))
            continue
        source = sources.get(record.source_sample_id)
        normalized = normalize_query(record.query)
        reason = None
        if record.paraphrase_id in seen_ids:
            reason = "duplicate_id"
        elif source is None:
            reason = "unknown_source_sample_id"
        elif _source_field(source, "scenario_id") != record.scenario_id:
            reason = "scenario_mismatch"
        elif _source_field(source, "agent") != record.agent:
            reason = "agent_mismatch"
        elif (
            _source_field(source, "split") != "train"
            or _source_field(source, "data_origin") != "cinezo_scenario"
        ):
            reason = "source_not_train_scenario"
        elif not record.query.strip():
            reason = "empty_query"
        elif re.search(r"\bdemo\b", record.query, re.IGNORECASE):
            reason = "demo_name"
        elif re.search(
            r"\b(?:movie|cinema|showtime|seat)[_-]?id\s*[:=]?\s*\d+|\bid\s+\d+",
            record.query,
            re.IGNORECASE,
        ):
            reason = "internal_id"
        elif normalized in seen_queries:
            reason = "duplicate_query"
        elif source is not None:
            try:
                reason = _entity_reason(source, record.query, settings, entity_names)
            except ValueError:
                reason = "invalid_entity_date_or_time"
        if reason is None:
            grams = char_trigrams(normalized)
            if any(
                len(grams & other) >= settings.near_duplicate_threshold * len(grams | other)
                for other in held_out
            ):
                reason = "held_out_overlap"
        seen_ids.add(record.paraphrase_id)
        seen_queries.add(normalized)
        decisions.append(StaticDecision(record, reason, line, identifier))
    return tuple(decisions)


def clone_static_paraphrase(source: Sample, record: StaticParaphraseRecord | None) -> Sample:
    if record is None:
        raise ValueError("cannot clone invalid static paraphrase")
    messages = list(source.messages)
    for index in range(len(messages) - 1, -1, -1):
        if messages[index].role == "user":
            messages[index] = messages[index].model_copy(update={"content": record.query})
            break
    else:
        raise ValueError("source has no user message")
    return source.model_copy(
        update={
            "schema_version": SCHEMA_VERSION,
            "sample_id": record.paraphrase_id,
            "data_origin": DataOrigin.CINEZO_PARAPHRASE,
            "split": Split.TRAIN,
            "messages": tuple(messages),
            "provenance": GenerationProvenance(
                generator=record.generator,
                prompt_version=record.prompt_version,
                generated_at=record.generated_at,
                source_sample_id=record.source_sample_id,
                style=record.style,
            ),
        }
    )


def decode_response(content: str) -> tuple[str, ...]:
    values = json.loads(content)
    if not isinstance(values, list) or not all(isinstance(item, str) for item in values):
        raise ValueError("paraphrase provider must return a JSON string array")
    return tuple(values)


def review_paraphrases(
    spec: ScenarioSpec,
    source: str,
    candidates: Iterable[str],
    held_out_queries: Iterable[str],
    settings: Settings,
) -> tuple[ParaphraseEntry, ...]:
    base = {normalize_query(template) for template in spec.templates}
    seen = set(base)
    held_out = [
        (query, char_trigrams(query)) for text in held_out_queries if (query := normalize_query(text))
    ]
    assignments = tuple(spec.assignments())
    output = []
    for text in candidates:
        normalized = normalize_query(text)
        reason = None
        if Counter(_PLACEHOLDERS.findall(text)) != Counter(_PLACEHOLDERS.findall(source)):
            reason = "placeholder_mismatch"
        elif Counter(_DIGITS.findall(text)) != Counter(_DIGITS.findall(source)):
            reason = "concrete_digits_changed"
        elif not 5 <= len(text.split()) <= 40:
            reason = "word_count"
        elif normalized in seen:
            reason = "duplicate_template"
        else:
            for assignment in assignments:
                rendered = normalize_query(render(text, assignment, settings.reference_date, question=True))
                grams = char_trigrams(rendered)
                if any(
                    rendered == query
                    or len(grams & other) >= settings.near_duplicate_threshold * len(grams | other)
                    for query, other in held_out
                ):
                    reason = "held_out_overlap"
                    break
        seen.add(normalized)
        output.append(
            ParaphraseEntry(text=text, status="rejected" if reason else "accepted", reject_reason=reason)
        )
    return tuple(output)


class OpenAIParaphraseProvider:
    def __init__(self, settings: Settings, prompt: str) -> None:
        from dotenv import dotenv_values
        from openai import OpenAI  # type: ignore[import-not-found]

        key = os.environ.get("OPENAI_API_KEY") or dotenv_values(MODULE_ROOT / ".env").get("OPENAI_API_KEY")
        if not key:
            raise ValueError("OPENAI_API_KEY is required only for provider execution")
        self._client = OpenAI(api_key=key)
        self._model = settings.paraphrase_model
        self._prompt = prompt

    def generate(self, scenario_id: str, template: str, count: int) -> tuple[str, ...]:
        response = self._client.chat.completions.create(
            model=self._model,
            messages=[
                {"role": "system", "content": self._prompt},
                {
                    "role": "user",
                    "content": json.dumps(
                        {"scenario": scenario_id, "template": template, "count": count}, ensure_ascii=False
                    ),
                },
            ],
        )
        return decode_response(response.choices[0].message.content or "")[:count]


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--scenario", default="all")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--provider", choices=("openai", "static"), default="openai")
    parser.add_argument("--file", type=Path)
    args = parser.parse_args(argv)
    settings = Settings()
    release = settings.releases_dir / settings.release_version
    if not (release / "manifest.json").is_file():
        parser.error(
            "build the local candidate release before paraphrasing; train assignment comes from the release"
        )
    if args.provider == "static":
        if args.file is None:
            parser.error("--file is required for static provider")
        from cinezo_data.demo_catalog import DemoCatalog

        static_provider = StaticFileParaphraseProvider(args.file)
        records, read_errors = static_provider.read()
        release_rows = [
            json.loads(line)
            for path in sorted(release.rglob("*.jsonl"))
            for line in path.read_text(encoding="utf-8").splitlines()
        ]
        sources = {
            row["sample_id"]: row
            for row in release_rows
            if row["split"] == "train" and row["data_origin"] == "cinezo_scenario"
        }
        held_out = [row["messages"][-1]["content"] for row in release_rows if row["split"] != "train"]
        demo = DemoCatalog.load()
        names = [
            *(item.title for item in demo.movie),
            *(item.name for item in demo.cinema),
            *(item.code for item in demo.voucher),
        ]
        decisions = validate_static_records(records, sources, held_out, settings, names)
        print(
            json.dumps(
                {
                    "accepted": sum(item.reason is None for item in decisions),
                    "rejected": dict(Counter(item.reason for item in decisions if item.reason)),
                    "read_errors": read_errors,
                },
                ensure_ascii=False,
                indent=2,
            )
        )
        return
    training_ids = set()
    held_out = []
    for path in sorted(release.rglob("*.jsonl")):
        for line in path.read_text(encoding="utf-8").splitlines():
            row = json.loads(line)
            if row["split"] != "train":
                held_out.append(row["messages"][-1]["content"])
            elif row["data_origin"] == "cinezo_scenario":
                training_ids.add(row["scenario_id"])
    specs = [
        item
        for item in load_scenarios(settings.scenarios_dir)
        if item.scenario_id in training_ids and args.scenario in {"all", item.scenario_id}
    ]
    if args.scenario != "all" and not specs:
        parser.error("requested scenario is not a template scenario in train")
    root = settings.scenarios_dir / "paraphrases"
    prompt = (root / f"PROMPT.{PROMPT_VERSION}.md").read_text(encoding="utf-8")
    cache = CachedParaphraseProvider(root)
    pending = [
        (spec, template)
        for spec in specs
        for template in spec.templates
        if not any(
            item.source_template_hash == template_hash(template) for item in cache.load(spec.scenario_id)
        )
    ]
    if args.dry_run:
        estimated = sum((len((prompt + template).encode()) + 3) // 4 for _, template in pending)
        print(
            f"Scenarios: {len(specs)}; templates without cache: {len(pending)}; "
            f"estimated input tokens: {estimated}"
        )
        return
    provider: ParaphraseProvider = OpenAIParaphraseProvider(settings, prompt)
    for spec, template in pending:
        candidates = provider.generate(spec.scenario_id, template, settings.paraphrases_per_template)
        entries = review_paraphrases(spec, template, candidates, held_out, settings)
        cache.store(
            spec.scenario_id,
            CachedTemplate(
                source_template_hash=template_hash(template),
                provider="openai",
                model=settings.paraphrase_model,
                prompt_version=PROMPT_VERSION,
                generated_at=datetime.now(UTC),
                entries=entries,
            ),
        )


if __name__ == "__main__":
    main()
