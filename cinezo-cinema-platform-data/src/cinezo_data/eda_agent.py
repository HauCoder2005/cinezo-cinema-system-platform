"""Read release files and calculate notebook statistics without plotting or mutation."""

import json
import re
import unicodedata
from collections import Counter, defaultdict
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any

import pyarrow.parquet as pq  # type: ignore[import-untyped]

from cinezo_data.config import MODULE_ROOT
from cinezo_data.split import char_trigrams, normalize_query


def resolve_release(release: str = "", releases_dir: Path | None = None) -> Path:
    """Resolve an explicit release or choose the newest local manifest."""
    root = releases_dir or MODULE_ROOT / "datasets" / "releases"
    if release:
        candidate = Path(release)
        path = candidate if candidate.is_absolute() else root / release
    else:
        candidates = sorted(root.glob("*/manifest.json"), key=lambda item: item.stat().st_mtime)
        if not candidates:
            raise FileNotFoundError(f"no release manifest in {root}")
        path = candidates[-1].parent
    if not (path / "manifest.json").is_file():
        raise FileNotFoundError(path / "manifest.json")
    return path


def load_release(
    release: str = "", releases_dir: Path | None = None
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Load only files declared by a local release manifest."""
    path = resolve_release(release, releases_dir)
    manifest: dict[str, Any] = json.loads((path / "manifest.json").read_text(encoding="utf-8"))
    rows: list[dict[str, Any]] = []
    for entry in manifest["files"]:
        relative = Path(entry["path"])
        if relative.is_absolute() or ".." in relative.parts:
            raise ValueError(f"unsafe release path: {relative}")
        with (path / relative).open(encoding="utf-8") as stream:
            for line in stream:
                rows.append(json.loads(line))
    return rows, manifest


def user_query(row: Mapping[str, Any]) -> str:
    """Last user turn, excluding system prompt and tool messages."""
    return next(
        (str(message["content"]) for message in reversed(row["messages"]) if message["role"] == "user"), ""
    )


def _has_resolution(row: Mapping[str, Any]) -> bool:
    calls = row.get("expected_calls", [])
    return any(str(call.get("name", "")).startswith(("search_", "lookup_")) for call in calls[:-1]) and any(
        any(str(key).endswith("_id") for key in call.get("arguments", {})) for call in calls[1:]
    )


def _without_accents(text: str) -> str:
    return "".join(char for char in unicodedata.normalize("NFD", text) if not unicodedata.combining(char))


def analyze_release(rows: Sequence[Mapping[str, Any]], manifest: Mapping[str, Any]) -> dict[str, Any]:
    """Pure release statistics used by notebooks 04–06."""
    n = len(rows)
    counts = Counter(
        "/".join(
            str(row.get(key) or "unknown")
            for key in ("agent", "split", "category", "data_origin", "expected_behavior")
        )
        for row in rows
    )
    coverage = Counter((str(row["agent"]), str(row["category"]), str(row["split"])) for row in rows)
    origins = Counter((str(row["agent"]), str(row["split"]), str(row["data_origin"])) for row in rows)
    calls = Counter(
        (str(row["agent"]), str(row["split"]), len(row.get("expected_calls", []))) for row in rows
    )
    lengths = Counter((str(row["agent"]), str(row["split"]), len(user_query(row))) for row in rows)
    endings: Counter[str] = Counter()
    no_accent = 0
    abbreviations = 0
    abbreviation_words = {"ko", "k", "kh", "dc", "đc", "vs", "hn", "hcm", "bn", "mk", "ntn"}
    for row in rows:
        query = user_query(row)
        words = re.findall(r"\w+", query.lower())
        if len(words) >= 3:
            endings[" ".join(words[-3:])] += 1
        if query and _without_accents(query) == query:
            no_accent += 1
        if abbreviation_words.intersection(words):
            abbreviations += 1
    mix: dict[str, float] = {}
    for agent in sorted({str(row["agent"]) for row in rows}):
        train = [row for row in rows if row["agent"] == agent and row["split"] == "train"]
        mix[agent] = (
            sum(row["data_origin"] == "cinezo_scenario" for row in train) / len(train) if train else 0.0
        )
    return {
        "total": n,
        "counts": dict(counts),
        "coverage": dict(coverage),
        "origins": dict(origins),
        "calls": dict(calls),
        "query_lengths": dict(lengths),
        "endings": dict(endings.most_common(10)),
        "mix": mix,
        "mix_target": float(manifest.get("ratios", {}).get("train_template_target", 0.25)),
        "multi_step_rate": sum(len(row.get("expected_calls", [])) > 1 for row in rows) / n if n else 0.0,
        "resolution_rate": sum(_has_resolution(row) for row in rows) / n if n else 0.0,
        "no_accent_rate": no_accent / n if n else 0.0,
        "abbreviation_rate": abbreviations / n if n else 0.0,
        "benchmark_parts": dict(
            Counter(
                str(row.get("benchmark_part", "scenario")) if row["split"] == "benchmark" else "non_benchmark"
                for row in rows
            )
        ),
    }


def benchmark_parts(manifest: Mapping[str, Any]) -> dict[str, int]:
    """Counts for the four benchmark JSONL partitions, from the manifest."""
    return {
        Path(entry["path"]).stem: int(entry["record_count"])
        for entry in manifest["files"]
        if str(entry["path"]).startswith("benchmark/")
    }


def token_lengths(rows: Sequence[Mapping[str, Any]], tokenizer: Any) -> dict[tuple[str, str], list[int]]:
    """Calculate actual Qwen chat-template token counts by agent and split."""
    grouped: dict[tuple[str, str], list[int]] = defaultdict(list)
    for row in rows:
        value = _count_tokens(row, tokenizer)
        grouped[str(row["agent"]), str(row["split"])].append(value)
    return dict(grouped)


def _count_tokens(row: Mapping[str, Any], tokenizer: Any) -> int:
    if tokenizer is None:
        return int(row["qwen_tokens"])
    messages = list(row["messages"])
    if row.get("expected_calls"):
        messages.append({"role": "assistant", "tool_calls": row["expected_calls"]})
    rendered = tokenizer.apply_chat_template(
        messages, tools=row.get("tools", []), tokenize=True, add_generation_prompt=False
    )
    token_ids = rendered["input_ids"] if isinstance(rendered, Mapping) else rendered
    return len(token_ids)


def with_token_counts(rows: Sequence[Mapping[str, Any]], tokenizer: Any) -> list[dict[str, Any]]:
    """Return copies with Qwen token counts; leave release records untouched."""
    result = []
    for row in rows:
        result.append({**row, "qwen_tokens": _count_tokens(row, tokenizer)})
    return result


def load_xlam_features(path: Path | None = None) -> list[dict[str, Any]]:
    """Read only the post-filter feature column from processed xLAM."""
    source = path or MODULE_ROOT / "datasets" / "processed" / "xlam.parquet"
    return [
        json.loads(value.as_py()) for value in pq.read_table(source, columns=["feature"]).column("feature")
    ]


def leakage_checks(rows: Sequence[Mapping[str, Any]], threshold: float) -> dict[str, bool]:
    """Re-run scenario, exact-query and benchmark/train 3-gram checks."""
    groups: dict[str, set[str]] = defaultdict(set)
    for row in rows:
        groups[str(row["split"])].add(str(row["scenario_id"]))
    scenario_disjoint = sum(map(len, groups.values())) == len(set().union(*groups.values()))
    benchmark = [row for row in rows if row["split"] == "benchmark"]
    others = [row for row in rows if row["split"] != "benchmark"]
    benchmark_queries = {normalize_query(user_query(row)) for row in benchmark}
    exact_disjoint = all(normalize_query(user_query(row)) not in benchmark_queries for row in others)
    grams = [char_trigrams(query) for query in benchmark_queries]
    near_disjoint = all(
        all(len(current & other) < threshold * len(current | other) for other in grams)
        for row in others
        if row["split"] == "train"
        for current in [char_trigrams(normalize_query(user_query(row)))]
    )
    return {
        "scenario_disjoint": scenario_disjoint,
        "exact_query_disjoint": exact_disjoint,
        "near_duplicate_train_benchmark": near_disjoint,
    }


def xlam_comparison(
    rows: Sequence[Mapping[str, Any]], xlam_features: Sequence[Mapping[str, Any]]
) -> dict[str, dict[str, float]]:
    """Compare post-filter xLAM with Cinezo release using the same measures."""

    def measures(samples: Sequence[Mapping[str, Any]], *, xlam: bool) -> dict[str, float]:
        n = len(samples)
        if not n:
            return {name: 0.0 for name in ("n", "tools", "calls", "query_chars", "tokens")}
        return {
            "n": float(n),
            "tools": sum(
                float(row.get("n_tools", 0) if xlam else len(row.get("tools", []))) for row in samples
            )
            / n,
            "calls": sum(
                float(row.get("n_expected_calls", 0) if xlam else len(row.get("expected_calls", [])))
                for row in samples
            )
            / n,
            "query_chars": sum(
                float(row.get("query_chars", 0) if xlam else len(user_query(row))) for row in samples
            )
            / n,
            "tokens": sum(float(row.get("qwen_tokens") or 0) for row in samples) / n,
        }

    return {"xLAM": measures(xlam_features, xlam=True), "Cinezo": measures(rows, xlam=False)}
