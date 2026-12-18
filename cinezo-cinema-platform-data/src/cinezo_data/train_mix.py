"""Lấy mẫu train theo agent, giữ phân bố category gần nguồn template."""

from collections import Counter, defaultdict
from collections.abc import Sequence
from dataclasses import dataclass
from math import floor
from random import Random

from cinezo_data.config import Settings
from cinezo_data.models import Agent, DataOrigin, Sample, Split

_ALTERNATIVE_ORIGINS = {"cinezo_paraphrase", "llm_freeform"}
BUSINESS_SCENARIO_CAP = 60


@dataclass(frozen=True)
class TrainMixResult:
    rows: tuple[Sample, ...]
    template_share: dict[str, float]
    warnings: tuple[str, ...]


def _cap_business_candidates(
    templates: Sequence[Sample], alternatives: Sequence[Sample], seed: int
) -> list[Sample]:
    """Spread paraphrases across source questions before repeating a source."""
    template_counts = Counter(row.scenario_id for row in templates)
    if oversized := {name: count for name, count in template_counts.items() if count > BUSINESS_SCENARIO_CAP}:
        raise ValueError(f"business scenario templates exceed cap: {oversized}")
    by_scenario: dict[str, list[Sample]] = defaultdict(list)
    for row in alternatives:
        by_scenario[row.scenario_id].append(row)
    selected: list[Sample] = []
    for scenario, candidates in sorted(by_scenario.items()):
        by_source: dict[str, list[Sample]] = defaultdict(list)
        rng = Random(f"{seed}:{scenario}:source-diversity")
        for row in sorted(candidates, key=lambda item: item.sample_id):
            source = row.provenance.source_sample_id if row.provenance else row.sample_id
            by_source[source].append(row)
        groups = [group for _, group in sorted(by_source.items())]
        for group in groups:
            rng.shuffle(group)
        remaining = BUSINESS_SCENARIO_CAP - template_counts[scenario]
        while remaining and any(groups):
            for group in groups:
                if group and remaining:
                    selected.append(group.pop())
                    remaining -= 1
    return selected


def _balanced_alternatives(
    alternatives: Sequence[Sample], template_counts: Counter[str], limit: int, cap: float, rng: Random
) -> list[Sample]:
    by_category: dict[str, list[Sample]] = defaultdict(list)
    for sample in sorted(alternatives, key=lambda item: item.sample_id):
        by_category[sample.category].append(sample)
    for group in by_category.values():
        rng.shuffle(group)
    # Decrease the target until available categories can supply a capped mixture.
    size = min(limit, len(alternatives))
    while size and sum(min(len(group), floor(size * cap)) for group in by_category.values()) < size:
        size -= 1
    max_per_category = floor(size * cap)
    weights = template_counts.total()
    used: Counter[str] = Counter()
    output: list[Sample] = []
    for _ in range(size):
        candidates = (
            cat for cat, rows in by_category.items() if used[cat] < min(max_per_category, len(rows))
        )
        category = max(
            candidates, key=lambda cat: (size * template_counts[cat] / (weights or 1) - used[cat], cat)
        )
        output.append(by_category[category][used[category]])
        used[category] += 1
    return output


def mix_train(rows: Sequence[Sample], settings: Settings) -> TrainMixResult:
    if any(row.split != Split.TRAIN for row in rows):
        raise ValueError("train mixture accepts only train rows")
    if any(row.data_origin not in {DataOrigin.CINEZO_SCENARIO, *_ALTERNATIVE_ORIGINS} for row in rows):
        raise ValueError("unsupported training origin")
    output: list[Sample] = []
    warnings = []
    shares = {}
    for agent in (Agent.CUSTOMER, Agent.BUSINESS):
        templates = [
            row for row in rows if row.agent == agent and row.data_origin == DataOrigin.CINEZO_SCENARIO
        ]
        alternatives = [row for row in rows if row.agent == agent and row.data_origin in _ALTERNATIVE_ORIGINS]
        if agent == Agent.BUSINESS:
            alternatives = _cap_business_candidates(templates, alternatives, settings.seed)
        requested = round(
            len(templates) * (1 - settings.train_template_share) / settings.train_template_share
        )
        selected = _balanced_alternatives(
            alternatives,
            Counter(row.category for row in templates),
            requested if templates else len(alternatives),
            settings.train_alternative_category_cap,
            Random(f"{settings.seed}:{agent}"),
        )
        total = len(templates) + len(selected)
        if total:
            shares[agent.value] = len(templates) / total
            if abs(shares[agent.value] - settings.train_template_share) > settings.train_mix_tolerance:
                warnings.append(
                    f"{agent}: target train mix unavailable with current source/category coverage"
                )
            output.extend((*templates, *selected))
    return TrainMixResult(tuple(sorted(output, key=lambda sample: sample.sample_id)), shares, tuple(warnings))
