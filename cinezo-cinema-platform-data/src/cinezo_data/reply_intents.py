"""Reply-intent taxonomy declared in ``contracts/reply_intents.yaml``."""

from collections import Counter
from collections.abc import Iterable
from pathlib import Path

import yaml

from cinezo_data.models import Sample


def load_reply_intents(contracts_dir: Path) -> frozenset[str]:
    document = yaml.safe_load((contracts_dir / "reply_intents.yaml").read_text(encoding="utf-8"))
    declared = [name for group in document["intents"].values() for name in group]
    if len(declared) != len(set(declared)):
        raise ValueError("duplicate reply intent in taxonomy")
    deprecated = set(document.get("deprecated", ()))
    if overlap := deprecated & set(declared):
        raise ValueError(f"deprecated intents still declared: {sorted(overlap)}")
    return frozenset(declared)


def assert_known_intents(samples: Iterable[Sample], intents: frozenset[str]) -> None:
    unknown = sorted(
        {
            f"{sample.scenario_id}:{sample.expected_reply_intent}"
            for sample in samples
            if sample.expected_reply_intent and sample.expected_reply_intent not in intents
        }
    )
    if unknown:
        raise ValueError(f"undeclared reply intents: {unknown}")


def singleton_intents(samples: Iterable[Sample]) -> dict[str, str]:
    """Intents backed by exactly one sample; candidates for a manual merge."""
    rows = [sample for sample in samples if sample.expected_reply_intent]
    counts = Counter(sample.expected_reply_intent for sample in rows)
    return {
        str(sample.expected_reply_intent): sample.sample_id
        for sample in sorted(rows, key=lambda row: str(row.expected_reply_intent))
        if counts[sample.expected_reply_intent] == 1
    }
