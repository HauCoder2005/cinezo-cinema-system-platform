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


def structure_comparison(
    rows: Sequence[Mapping[str, Any]], xlam_features: Sequence[Mapping[str, Any]]
) -> list[dict[str, Any]]:
    """So sánh cấu trúc theo trung vị và tỷ lệ, cùng đơn vị cho hai nguồn (bổ sung ``xlam_comparison``)."""

    def column(samples: Sequence[Mapping[str, Any]], *, xlam: bool) -> dict[str, float]:
        n = len(samples)
        tools = [int(row.get("n_tools", 0) if xlam else len(row.get("tools", []))) for row in samples]
        calls = [
            int(row.get("n_expected_calls", 0) if xlam else len(row.get("expected_calls", [])))
            for row in samples
        ]
        chars = [int(row.get("query_chars", 0) if xlam else len(user_query(row))) for row in samples]
        tokens = [int(row.get("qwen_tokens") or 0) for row in samples]
        return {
            "Số mẫu": float(n),
            "Tool khả dụng p50 (tool/mẫu)": describe(tools)["p50"],
            "Lời gọi p50 (lần/mẫu)": describe(calls)["p50"],
            "Mẫu không gọi tool (%)": sum(value == 0 for value in calls) / n * 100 if n else 0.0,
            "Mẫu nhiều lời gọi (%)": sum(value > 1 for value in calls) / n * 100 if n else 0.0,
            "Mẫu có lời gọi song song (%)": sum(bool(row.get("has_parallel_calls")) for row in samples)
            / n
            * 100
            if n
            else 0.0,
            "Mẫu nhiều lời gọi tuần tự (%)": sum(
                value > 1 and not row.get("has_parallel_calls")
                for value, row in zip(calls, samples, strict=True)
            )
            / n
            * 100
            if n
            else 0.0,
            "Độ dài câu hỏi p50 (ký tự)": describe(chars)["p50"],
            "Token p50 (token/mẫu)": describe(tokens)["p50"],
            "Token p95 (token/mẫu)": describe(tokens)["p95"],
        }

    xlam, cinezo = column(xlam_features, xlam=True), column(rows, xlam=False)
    return [
        {
            "chỉ số": name,
            "xLAM": xlam[name],
            "Cinezo": cinezo[name],
            "Cinezo / xLAM": cinezo[name] / xlam[name] if xlam[name] else float("nan"),
        }
        for name in xlam
    ]


# ---------------------------------------------------------------------------
# Bổ sung cho notebook 01–07: thống kê thuần, không vẽ, không ghi file.
# ---------------------------------------------------------------------------

_QUANTILE_KEYS = (("p50", 0.5), ("p95", 0.95), ("p99", 0.99))
_DATE_PATTERN = re.compile(
    r"\b\d{1,2}\s*[/-]\s*\d{1,2}\b|\b(?:ngay|thang|hom nay|hom qua|ngay mai|tuan|cuoi tuan|thu \d)\b"
)
ORIGIN_LABELS = {
    "cinezo_scenario": "Template (kịch bản gốc)",
    "cinezo_paraphrase": "Paraphrase của template",
    "llm_freeform": "LLM viết tự do",
    "human_written": "Người viết tay",
}


def describe(values: Sequence[int | float]) -> dict[str, float]:
    """min/p50/p95/p99/max/mean theo hạng gần nhất (cùng quy ước ``eda_report._quantiles``)."""
    if not values:
        return {"n": 0.0, "min": 0.0, "p50": 0.0, "p95": 0.0, "p99": 0.0, "max": 0.0, "mean": 0.0}
    ordered = sorted(float(value) for value in values)
    result = {"n": float(len(ordered)), "min": ordered[0], "max": ordered[-1]}
    result.update({key: ordered[int((len(ordered) - 1) * q)] for key, q in _QUANTILE_KEYS})
    result["mean"] = sum(ordered) / len(ordered)
    return result


def release_info(rows: Sequence[Mapping[str, Any]], manifest: Mapping[str, Any]) -> dict[str, Any]:
    """Thông tin định danh release và nguồn khai báo; trường thiếu trong manifest ghi ``—``."""
    split_counts = Counter(str(row["split"]) for row in rows)
    sources = {
        str(item.get("name")): int(item.get("record_count", 0)) for item in manifest.get("sources", [])
    }
    return {
        "fields": {
            key: str(manifest.get(key, "—"))
            for key in (
                "dataset_version",
                "schema_version",
                "tools_version",
                "catalog_version",
                "reference_now",
                "system_prompt_version",
                "paraphrase_prompt_version",
                "seed",
            )
        },
        "split_counts": {
            split: split_counts.get(split, 0) for split in ("train", "validation", "test", "benchmark")
        },
        "sources": sources,
        "xlam_in_release": sum(
            count for name, count in sources.items() if "xlam" in name.lower() and count > 0
        ),
        "warnings": list(manifest.get("warnings", [])),
    }


def crosstab(
    rows: Sequence[Mapping[str, Any]], index: Sequence[str], column: str
) -> dict[str, dict[str, int]]:
    """Bảng đếm ``index`` (ghép bằng ``/``) × ``column``; dùng cho pivot trong notebook."""
    table: dict[str, Counter[str]] = defaultdict(Counter)
    for row in rows:
        key = "/".join(str(row.get(name) or "unknown") for name in index)
        table[key][str(row.get(column) or "unknown")] += 1
    return {key: dict(values) for key, values in sorted(table.items())}


def coverage_gaps(rows: Sequence[Mapping[str, Any]]) -> list[dict[str, str]]:
    """Cặp agent/category có ở train nhưng thiếu ở validation, test hoặc benchmark."""
    present = {(str(row["agent"]), str(row["category"]), str(row["split"])) for row in rows}
    pairs = sorted({(agent, category) for agent, category, _split in present})
    gaps = []
    for agent, category in pairs:
        missing = [
            split
            for split in ("train", "validation", "test", "benchmark")
            if (agent, category, split) not in present
        ]
        if missing:
            gaps.append({"agent/category": f"{agent}/{category}", "thiếu ở": ", ".join(missing)})
    return gaps


def train_composition(rows: Sequence[Mapping[str, Any]]) -> dict[str, dict[str, float]]:
    """Tỷ lệ nguồn (``data_origin``) trong train theo agent; mỗi agent cộng lại bằng 1."""
    result: dict[str, dict[str, float]] = {}
    for agent in sorted({str(row["agent"]) for row in rows}):
        train = [row for row in rows if row["agent"] == agent and row["split"] == "train"]
        counts = Counter(str(row["data_origin"]) for row in train)
        result[agent] = (
            {origin: count / len(train) for origin, count in sorted(counts.items())} if train else {}
        )
    return result


def token_summary(
    tokens: Mapping[tuple[str, str], Sequence[int]], soft: int, hard: int
) -> list[dict[str, Any]]:
    """Mô tả token theo agent (gộp các split) và số mẫu vượt ngưỡng mềm/hard cap."""
    by_agent: dict[str, list[int]] = defaultdict(list)
    for (agent, _split), values in tokens.items():
        by_agent[agent].extend(values)
    table = []
    for agent, values in sorted(by_agent.items()):
        stats = describe(values)
        table.append(
            {
                "agent": agent,
                "số mẫu": len(values),
                "min": stats["min"],
                "p50": stats["p50"],
                "p95": stats["p95"],
                "max": stats["max"],
                "biên độ p95−min": stats["p95"] - stats["min"],
                f"> {soft} (mềm)": sum(value > soft for value in values),
                f"> {hard} (cứng)": sum(value > hard for value in values),
            }
        )
    return table


def behavior_summary(rows: Sequence[Mapping[str, Any]]) -> list[dict[str, Any]]:
    """Theo agent: tỷ lệ gọi tool, nhiều bước, tên → ID, song song và số lời gọi tối đa."""
    table = []
    for agent in sorted({str(row["agent"]) for row in rows}):
        selected = [row for row in rows if row["agent"] == agent]
        tool_rows = [row for row in selected if row.get("expected_calls")]
        n = len(selected)
        table.append(
            {
                "agent": agent,
                "số mẫu": n,
                "có lời gọi tool": len(tool_rows) / n if n else 0.0,
                "nhiều bước (>1 lời gọi)": sum(len(row["expected_calls"]) > 1 for row in tool_rows) / n
                if n
                else 0.0,
                "có bước tên → ID": sum(_has_resolution(row) for row in selected) / n if n else 0.0,
                "song song": sum(bool(row.get("has_parallel_calls")) for row in selected) / n if n else 0.0,
                "lời gọi tối đa": max((len(row.get("expected_calls", [])) for row in selected), default=0),
            }
        )
    return table


_ABBREVIATION_WORDS = frozenset({"ko", "k", "kh", "dc", "đc", "vs", "hn", "hcm", "bn", "mk", "ntn"})
# Câu "gần như không dấu": phần lớn từ không dấu, chỉ vài từ có dấu (thường do slot ngày/giờ chèn vào).
_MOSTLY_PLAIN_MAX_ACCENTED = 0.25


def accented_word_ratio(query: str) -> float:
    """Tỷ lệ từ có dấu trong câu; 0 là hoàn toàn không dấu."""
    words = re.findall(r"\w+", query.lower())
    return sum(_without_accents(word) != word for word in words) / len(words) if words else 0.0


def language_by_origin(rows: Sequence[Mapping[str, Any]]) -> list[dict[str, Any]]:
    """Đa dạng và độ tự nhiên của câu hỏi theo nguồn dữ liệu."""
    table = []
    for origin in sorted({str(row["data_origin"]) for row in rows}):
        selected = [row for row in rows if row["data_origin"] == origin]
        queries = [user_query(row) for row in selected]
        n = len(selected)
        scenarios = {str(row["scenario_id"]) for row in selected}
        table.append(
            {
                "nguồn": ORIGIN_LABELS.get(origin, origin),
                "số mẫu": n,
                "số scenario": len(scenarios),
                "mẫu/scenario": n / len(scenarios) if scenarios else 0.0,
                "câu hỏi duy nhất": len({normalize_query(query) for query in queries}) / n if n else 0.0,
                "không dấu": sum(bool(query) and _without_accents(query) == query for query in queries) / n
                if n
                else 0.0,
                "gần như không dấu": sum(
                    bool(query) and 0 < accented_word_ratio(query) <= _MOSTLY_PLAIN_MAX_ACCENTED
                    for query in queries
                )
                / n
                if n
                else 0.0,
                "viết tắt": sum(
                    bool(_ABBREVIATION_WORDS.intersection(re.findall(r"\w+", query.lower())))
                    for query in queries
                )
                / n
                if n
                else 0.0,
                "có ngày/giờ": sum(bool(_DATE_PATTERN.search(normalize_query(query))) for query in queries)
                / n
                if n
                else 0.0,
            }
        )
    return table


def no_accent_coverage(rows: Sequence[Mapping[str, Any]]) -> dict[str, Any]:
    """ADR 0008: mỗi scenario template cần ít nhất một cách hỏi không dấu hoặc viết tắt.

    ``strict``: câu hoàn toàn không dấu hoặc có từ viết tắt. ``loose``: chấp nhận thêm câu gần như không dấu
    (≤ 25% từ có dấu). Scenario chỉ đạt ``loose`` thường có slot có dấu chèn vào câu không dấu.
    """
    by_scenario: dict[str, list[str]] = defaultdict(list)
    for row in rows:
        if row["data_origin"] == "cinezo_scenario":
            by_scenario[str(row["scenario_id"])].append(user_query(row))

    def strict(query: str) -> bool:
        words = set(re.findall(r"\w+", query.lower()))
        return bool(query) and (accented_word_ratio(query) == 0 or bool(_ABBREVIATION_WORDS & words))

    def loose(query: str) -> bool:
        return strict(query) or (bool(query) and accented_word_ratio(query) <= _MOSTLY_PLAIN_MAX_ACCENTED)

    missing_strict = sorted(s for s, queries in by_scenario.items() if not any(map(strict, queries)))
    missing_loose = sorted(s for s, queries in by_scenario.items() if not any(map(loose, queries)))
    examples = {
        scenario: next((query for query in by_scenario[scenario] if loose(query)), by_scenario[scenario][0])
        for scenario in missing_strict
    }
    n = len(by_scenario)
    return {
        "scenarios": n,
        "strict_covered": n - len(missing_strict),
        "loose_covered": n - len(missing_loose),
        "rate": (n - len(missing_strict)) / n if n else 0.0,
        "missing_strict": missing_strict,
        "missing_loose": missing_loose,
        "examples": examples,
    }


def benchmark_cells(rows: Sequence[Mapping[str, Any]], min_samples: int = 10) -> list[dict[str, Any]]:
    """Mỗi ô agent/category của benchmark: số mẫu, số scenario và nửa độ rộng KTC 95% của accuracy.

    Nửa độ rộng lấy trường hợp xấu nhất p = 0,5 (1,96·√(0,25/n)); các mẫu cùng scenario tương quan nên
    độ chính xác thực còn kém hơn con số này.
    """
    groups: dict[tuple[str, str], list[Mapping[str, Any]]] = defaultdict(list)
    for row in rows:
        if row["split"] == "benchmark":
            groups[str(row["agent"]), str(row["category"])].append(row)
    table = []
    for (agent, category), selected in sorted(groups.items()):
        n = len(selected)
        table.append(
            {
                "agent": agent,
                "category": category,
                "số mẫu": n,
                "số scenario": len({str(row["scenario_id"]) for row in selected}),
                "±KTC95 (điểm %)": round(1.96 * (0.25 / n) ** 0.5 * 100, 1),
                "đủ mẫu": n >= min_samples,
            }
        )
    return table


def leakage_details(rows: Sequence[Mapping[str, Any]], threshold: float) -> dict[str, Any]:
    """Số liệu đứng sau ``leakage_checks``: scenario chung, câu trùng và Jaccard 3-gram lớn nhất."""
    groups: dict[str, set[str]] = defaultdict(set)
    for row in rows:
        groups[str(row["split"])].add(str(row["scenario_id"]))
    benchmark_ids = groups.get("benchmark", set())
    shared = {
        split: len(ids & benchmark_ids) for split, ids in sorted(groups.items()) if split != "benchmark"
    }
    benchmark = [normalize_query(user_query(row)) for row in rows if row["split"] == "benchmark"]
    benchmark_set = set(benchmark)
    exact = sum(
        normalize_query(user_query(row)) in benchmark_set for row in rows if row["split"] != "benchmark"
    )
    benchmark_grams = [char_trigrams(query) for query in benchmark_set]
    best = 0.0
    best_pair = ("", "")
    near = 0
    for row in rows:
        if row["split"] != "train":
            continue
        query = normalize_query(user_query(row))
        current = char_trigrams(query)
        for other_query, other in zip(benchmark_set, benchmark_grams, strict=True):
            union = len(current | other)
            score = len(current & other) / union if union else 0.0
            near += score >= threshold
            if score > best:
                best, best_pair = score, (query, other_query)
    return {
        "shared_scenarios": shared,
        "exact_overlaps": exact,
        "max_jaccard": best,
        "max_pair": {"train": best_pair[0], "benchmark": best_pair[1]},
        "pairs_over_threshold": near,
        "threshold": threshold,
        "benchmark_unique_queries": len(benchmark_set),
    }


def load_xlam_pool(path: Path | None = None) -> list[dict[str, Any]]:
    """Feature của xLAM sau lọc kèm ``exclude_from_mix``/``category`` nếu file có (fixture có thể thiếu)."""
    source = path or MODULE_ROOT / "datasets" / "processed" / "xlam.parquet"
    available = set(pq.read_schema(source).names)
    columns = [name for name in ("feature", "exclude_from_mix", "category") if name in available]
    table = pq.read_table(source, columns=columns).to_pylist()
    return [
        {
            **json.loads(row["feature"]),
            "exclude_from_mix": bool(row.get("exclude_from_mix", False)),
            "category": str(row.get("category") or "unknown"),
        }
        for row in table
    ]


def mix_plan(
    rows: Sequence[Mapping[str, Any]],
    pool: Sequence[Mapping[str, Any]],
    shares: Sequence[float],
    soft_max_tokens: int,
) -> list[dict[str, Any]]:
    """Với mỗi tỷ lệ xLAM mục tiêu trong train: số mẫu xLAM cần, phần trăm pool dùng tới và token TB sau trộn.

    Số mẫu cần = ``train_cinezo · s / (1 − s)``. Pool = mẫu không ``exclude_from_mix`` và ≤ ngưỡng mềm.
    """
    train = [row for row in rows if row["split"] == "train"]
    eligible = [
        item
        for item in pool
        if not item.get("exclude_from_mix") and int(item.get("qwen_tokens") or 0) <= soft_max_tokens
    ]
    api_like = sum(item.get("category") == "api_like" for item in eligible)
    cinezo_tokens = [float(row.get("qwen_tokens") or 0) for row in train]
    xlam_tokens = [float(item.get("qwen_tokens") or 0) for item in eligible]
    cinezo_mean = sum(cinezo_tokens) / len(cinezo_tokens) if cinezo_tokens else 0.0
    xlam_mean = sum(xlam_tokens) / len(xlam_tokens) if xlam_tokens else 0.0
    plan = []
    for share in shares:
        needed = round(len(train) * share / (1 - share)) if share < 1 else 0
        total = len(train) + needed
        plan.append(
            {
                "tỷ lệ xLAM": share,
                "mẫu Cinezo train": len(train),
                "mẫu xLAM cần": needed,
                "pool đủ điều kiện": len(eligible),
                "trong đó api_like": api_like,
                "% pool dùng": needed / len(eligible) * 100 if eligible else 0.0,
                "đủ bằng api_like": needed <= api_like,
                "token TB sau trộn": (cinezo_mean * len(train) + xlam_mean * needed) / total
                if total
                else 0.0,
            }
        )
    return plan
