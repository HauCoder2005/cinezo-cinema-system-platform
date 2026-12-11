"""Kiểm soát paraphrase dựa trên prompt có version và cache cục bộ."""

import argparse
import hashlib
import json
import os
import re
from collections import Counter
from collections.abc import Iterable
from datetime import UTC, datetime
from pathlib import Path
from typing import Literal, Protocol

import yaml

from cinezo_data.config import MODULE_ROOT, Settings
from cinezo_data.models import _Frozen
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
    args = parser.parse_args(argv)
    settings = Settings()
    release = settings.releases_dir / settings.release_version
    if not (release / "manifest.json").is_file():
        parser.error(
            "build the local candidate release before paraphrasing; train assignment comes from the release"
        )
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
