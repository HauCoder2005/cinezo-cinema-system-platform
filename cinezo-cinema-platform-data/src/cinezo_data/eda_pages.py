"""Notebook-facing EDA computations for xLAM (notebooks 01–03); notebooks only call these functions."""

import json
from collections import Counter
from collections.abc import Sequence
from functools import cache
from pathlib import Path
from typing import Any, cast

import numpy as np
import pyarrow.parquet as pq  # type: ignore[import-untyped]
import yaml
from matplotlib import pyplot as plt

from cinezo_data.analysis import IQRDetector, MADDetector, TokenBudgetDetector, load_local_qwen_tokenizer
from cinezo_data.categorize import RuleBasedCategorizer
from cinezo_data.config import MODULE_ROOT, Settings
from cinezo_data.eda_agent import describe
from cinezo_data.labeling import unique_functions
from cinezo_data.models import Sample, XlamTool
from cinezo_data.quality import sensitive_parameter_matches
from cinezo_data.sources import LocalSource
from cinezo_data.viz import plot_bar, plot_box, plot_heatmap, plot_histogram

# Hành động pipeline áp cho từng mức (ADR 0007): đọc cùng bảng rule để biết rule nào thực sự loại mẫu.
LEVEL_ACTIONS = {
    "ERROR": "Loại khỏi processed (quarantine)",
    "OUT_OF_SCOPE": "Loại khỏi processed (kiểu chưa hỗ trợ)",
    "FLAG": "Giữ trong processed, exclude_from_mix = true",
    "WARNING": "Giữ; không dùng giá trị sai làm ground truth",
    "INFO": "Giữ; chỉ ghi nhận",
}
LEVEL_ORDER = tuple(LEVEL_ACTIONS)


def _rows(path: Path, columns: Sequence[str] | None = None) -> list[dict[str, Any]]:
    return cast(list[dict[str, Any]], pq.read_table(path, columns=columns).to_pylist())


def _save(figure: Any, name: str) -> str:
    path = MODULE_ROOT / "reports" / "figures" / name
    path.parent.mkdir(parents=True, exist_ok=True)
    figure.savefig(path, dpi=150)
    plt.close(figure)
    return str(path)


def _schema_columns(path: Path) -> list[dict[str, str]]:
    schema = pq.read_schema(path)
    return [{"cột": field.name, "kiểu": str(field.type)} for field in schema]


def _bucket_counts(values: Sequence[int], cap: int) -> dict[str, int]:
    """Đếm giá trị rời rạc; mọi giá trị > cap gộp vào nhãn ``>cap`` để trục x không bị kéo dài."""
    counts = Counter(min(value, cap + 1) for value in values)
    return {(f">{cap}" if key > cap else str(key)): counts[key] for key in sorted(counts)}


def _quarantine_split(quarantine: Sequence[dict[str, Any]]) -> tuple[int, int]:
    """(số mẫu ERROR, số mẫu chỉ out_of_scope) theo cùng quy ước với ``eda_report``."""
    out_of_scope = sum(
        any(str(rule).startswith("out_of_scope") for rule in json.loads(row["rules"])) for row in quarantine
    )
    return len(quarantine) - out_of_scope, out_of_scope


@cache
def overview() -> dict[str, Any]:
    """Quy mô, schema, mẫu trước/sau và phân bố độ dài, số tool, số lời gọi, token của xLAM hợp lệ."""
    settings = Settings()
    raw_path = settings.raw_dir / "xlam" / "xlam.parquet"
    processed_path = settings.processed_dir / "xlam.parquet"
    processed = _rows(processed_path)
    quarantine = _rows(settings.processed_dir / "xlam_quarantine.parquet", ["id", "rules"])
    features = [json.loads(row["feature"]) for row in processed]
    query_chars = [int(item["query_chars"]) for item in features]
    tools = [int(item["n_tools"]) for item in features]
    calls = [int(item["n_expected_calls"]) for item in features]
    token_values = [int(item["qwen_tokens"]) for item in features if item["qwen_tokens"] is not None]
    query_shares = [
        item["query_tokens"] / item["qwen_tokens"]
        for item in features
        if item.get("query_tokens") is not None and item["qwen_tokens"]
    ]
    raw = next(LocalSource(raw_path, "xlam").records())
    normalized = json.loads(processed[0]["payload"])
    raw_total = int(pq.read_metadata(raw_path).num_rows)
    errors, out_of_scope = _quarantine_split(quarantine)
    soft, hard = settings.mix_soft_max_tokens, settings.max_sample_tokens
    figures = {
        "query_hist": _save(
            plot_histogram(query_chars, title="Độ dài câu hỏi xLAM", x_label="Độ dài (ký tự)", unit="mẫu"),
            "01_query_chars_hist.png",
        ),
        "query_box": _save(
            plot_box(query_chars, title="Outlier độ dài câu hỏi xLAM", y_label="Độ dài (ký tự)"),
            "01_query_chars_box.png",
        ),
        "tools_bar": _save(
            plot_bar(
                _bucket_counts(tools, 10),
                title="Số tool khả dụng mỗi mẫu",
                x_label="Tool khả dụng (tool/mẫu)",
                y_label="Số mẫu (mẫu)",
            ),
            "01_tools_bar.png",
        ),
        "calls_bar": _save(
            plot_bar(
                _bucket_counts(calls, 10),
                title="Số lời gọi kỳ vọng mỗi mẫu",
                x_label="Lời gọi (lần/mẫu)",
                y_label="Số mẫu (mẫu)",
            ),
            "01_calls_bar.png",
        ),
        "tokens_hist": _save(
            plot_histogram(
                token_values,
                title="Tổng token sau chat template Qwen3.5",
                x_label="Token (token/mẫu)",
                unit="mẫu",
                thresholds={"Ngưỡng mềm": soft, "Hard cap": hard},
            ),
            "01_qwen_tokens_hist.png",
        ),
    }
    n = len(features)
    return {
        "funnel": {
            "raw": raw_total,
            "error": errors,
            "out_of_scope": out_of_scope,
            "valid": n,
        },
        "stats": {
            "samples": n,
            "query_chars": describe(query_chars),
            "tools": describe(tools),
            "calls": describe(calls),
            "qwen_tokens": describe(token_values),
            "query_token_share": describe(query_shares),
            # Giữ khóa cũ cho mã đang dùng.
            "query_chars_p50": describe(query_chars)["p50"],
            "tools_p50": describe(tools)["p50"],
            "calls_p50": describe(calls)["p50"],
            "qwen_tokens_p50": describe(token_values)["p50"],
        },
        "tools_counts": dict(Counter(tools)),
        "calls_counts": dict(Counter(calls)),
        "single_tool_rate": sum(value == 1 for value in tools) / n if n else 0.0,
        "multi_call_rate": sum(value > 1 for value in calls) / n if n else 0.0,
        "over_max_calls": sum(value > settings.max_calls for value in calls),
        "max_calls": settings.max_calls,
        "token_budget": {
            "soft": soft,
            "hard": hard,
            "over_soft": sum(value > soft for value in token_values),
            "over_hard": sum(value > hard for value in token_values),
        },
        "raw_columns": _schema_columns(raw_path),
        "processed_columns": _schema_columns(processed_path),
        "raw_schema": str(pq.read_schema(raw_path)),
        "processed_schema": str(pq.read_schema(processed_path)),
        "before": {
            "id": raw["id"],
            "query": raw["query"],
            "tools": json.loads(raw["tools"]),
            "answers": json.loads(raw["answers"]),
        },
        "after": normalized,
        "figures": figures,
    }


def _example_detail(payload: str, rule: str) -> str:
    """Câu hỏi và lời gọi của mẫu bị loại, đủ để người đọc hiểu vì sao rule bắt lỗi."""
    sample = json.loads(payload)
    query = next(
        (message["content"] for message in reversed(sample["messages"]) if message["role"] == "user"), ""
    )
    calls = "; ".join(
        f"{call['name']}({json.dumps(call['arguments'], ensure_ascii=False)})"
        for call in sample["expected_calls"]
    )
    return f"[{rule}] Q: {query[:120]} → {calls[:160]}"


@cache
def quality_outliers() -> dict[str, Any]:
    """Phễu lọc, rule theo mức và hành động, ví dụ thật, outlier token và allowlist tham số nhạy cảm."""
    settings = Settings()
    processed = _rows(settings.processed_dir / "xlam.parquet")
    quarantine = _rows(settings.processed_dir / "xlam_quarantine.parquet")
    warning_rows = _rows(settings.processed_dir / "xlam_warnings.parquet")
    total = len(processed) + len(quarantine)
    valid_ids = {row["id"] for row in processed}
    samples = [Sample.model_validate_json(row["payload"]) for row in processed]

    # Tham số nhạy cảm: so trước/sau allowlist trên CÙNG tập mẫu hợp lệ.
    before_matches = [
        sensitive_parameter_matches(
            sample, settings.sensitive_parameter_segments, settings.sensitive_parameter_exact
        )
        for sample in samples
    ]
    sensitive_after_ids = {
        row["id"] for row in warning_rows if row["rule"] == "sensitive_credentials" and row["id"] in valid_ids
    }
    sensitive_all = sum(row["rule"] == "sensitive_credentials" for row in warning_rows)
    after_matches = [
        sensitive_parameter_matches(
            sample,
            settings.sensitive_parameter_segments,
            settings.sensitive_parameter_exact,
            settings.sensitive_parameter_allowlist,
        )
        for sample in samples
    ]
    released = Counter(
        parameter
        for before, after in zip(before_matches, after_matches, strict=True)
        for _tool, parameter in set(before) - set(after)
    )
    matched_names = Counter(parameter for after in after_matches for _tool, parameter in after)

    rule_counts: Counter[str] = Counter()
    examples: dict[str, dict[str, Any]] = {}
    for row in quarantine:
        for rule in json.loads(row["rules"]):
            level = "OUT_OF_SCOPE" if str(rule).startswith("out_of_scope:") else "ERROR"
            label = str(rule).removeprefix("out_of_scope:") if level == "OUT_OF_SCOPE" else str(rule)
            rule_counts[f"{level}:{label}"] += 1
            examples.setdefault(
                f"{level}:{label}",
                {"id": row["id"], "level": level, "detail": _example_detail(row["payload"], label)},
            )
    for row in warning_rows:
        key = f"{row['level']}:{row['rule']}"
        rule_counts[key] += 1
        examples.setdefault(key, {"id": row["id"], "level": row["level"], "detail": str(row["message"])})
    ranked = sorted(
        rule_counts.items(), key=lambda pair: (LEVEL_ORDER.index(pair[0].split(":", 1)[0]), -pair[1])
    )
    rule_table: list[dict[str, Any]] = [
        {
            "mức": name.split(":", 1)[0],
            "rule": name.split(":", 1)[1],
            "số mẫu": count,
            "tỷ lệ trên tập thô (%)": round(count / total * 100, 2),
            "hành động": LEVEL_ACTIONS.get(name.split(":", 1)[0], ""),
        }
        for name, count in ranked
    ]
    rule_rates = {name: count / total * 100 for name, count in rule_counts.items()}

    features = [json.loads(row["feature"]) for row in processed]
    lengths = [item["qwen_tokens"] for item in features]
    if any(value is None for value in lengths):
        raise ValueError("Qwen token counts are required for the outlier notebook")
    ordered = sorted(lengths)
    q1 = ordered[int((len(ordered) - 1) * 0.25)]
    q3 = ordered[int((len(ordered) - 1) * 0.75)]
    median = float(np.median(lengths))
    mad = float(np.median([abs(value - median) for value in lengths]))
    thresholds = {
        "IQR (Q3 + k·IQR)": q3 + settings.iqr_k * (q3 - q1),
        "MAD (z ≥ ngưỡng)": median + settings.mad_threshold * mad / 0.6745,
        "Ngưỡng mềm trộn": float(settings.mix_soft_max_tokens),
        "Hard cap": float(settings.max_sample_tokens),
    }
    masks = {
        "IQR": IQRDetector(settings.iqr_k).detect(lengths),
        "MAD": MADDetector(settings.mad_threshold).detect(lengths),
        "SoftBudget": TokenBudgetDetector(settings.mix_soft_max_tokens).detect(lengths),
        "TokenBudget": TokenBudgetDetector(settings.max_sample_tokens).detect(lengths),
    }
    detector_counts = {name: sum(mask) for name, mask in masks.items()}
    excluded = [row for row in processed if row["exclude_from_mix"]]
    soft = settings.mix_soft_max_tokens
    over_soft_kept = sum(
        1
        for row, value in zip(processed, lengths, strict=True)
        if not row["exclude_from_mix"] and value > soft
    )
    errors, out_of_scope = _quarantine_split(quarantine)
    funnel = {
        "Tập thô": total,
        "Sau loại ERROR": total - errors,
        "Sau loại out_of_scope (processed)": len(processed),
        "Sau loại exclude_from_mix": len(processed) - len(excluded),
        f"Sau ngưỡng mềm ≤ {soft} token": len(processed) - len(excluded) - over_soft_kept,
    }
    figure_paths = {
        "funnel": _save(
            plot_bar(funnel, title="Phễu lọc xLAM", x_label="Bước", y_label="Số mẫu còn lại (mẫu)"),
            "02_filter_funnel.png",
        ),
        "rules": _save(
            plot_bar(
                {f"{item['mức']}:{item['rule']}": item["tỷ lệ trên tập thô (%)"] for item in rule_table},
                title="Tỷ lệ vi phạm rule xLAM (theo mức)",
                x_label="Mức : rule",
                y_label="Tỷ lệ trên tập thô (%)",
            ),
            "02_rule_failures.png",
        ),
        "token_thresholds": _save(
            plot_histogram(
                lengths,
                title="Tổng token Qwen3.5 và các ngưỡng outlier",
                x_label="Token (token/mẫu)",
                unit="mẫu",
                thresholds={
                    "IQR": thresholds["IQR (Q3 + k·IQR)"],
                    "MAD": thresholds["MAD (z ≥ ngưỡng)"],
                    "Ngưỡng mềm": thresholds["Ngưỡng mềm trộn"],
                },
            ),
            "02_token_thresholds.png",
        ),
        "detectors": _save(
            plot_bar(
                detector_counts,
                title="Số mẫu bị đánh dấu theo detector",
                x_label="Detector",
                y_label="Số outlier (mẫu)",
            ),
            "02_outlier_detectors.png",
        ),
    }
    longest = sorted(enumerate(processed), key=lambda pair: lengths[pair[0]], reverse=True)[:10]
    return {
        "total": total,
        "errors": errors,
        "out_of_scope": out_of_scope,
        "funnel": funnel,
        "excluded_reasons": dict(
            Counter(
                reason
                for row in excluded
                for reason in json.loads(row.get("exclusion_reasons") or "[]") or ["unknown"]
            )
        ),
        "rule_counts": dict(rule_counts),
        "rule_rates_percent": rule_rates,
        "rule_table": rule_table,
        "examples": examples,
        "detector_counts": detector_counts,
        "thresholds": thresholds,
        "token_budget": settings.max_sample_tokens,
        "soft_budget": soft,
        "allowlist": {
            "before": sum(bool(matches) for matches in before_matches),
            "after": len(sensitive_after_ids),
            "after_all_samples": sensitive_all,
        },
        "allowlist_released": dict(released.most_common(10)),
        "sensitive_names": dict(matched_names.most_common(10)),
        "longest_by_token": [
            {
                "id": row["id"],
                "tokens": lengths[index],
                "iqr": masks["IQR"][index],
                "mad": masks["MAD"][index],
                "over_soft": masks["SoftBudget"][index],
                "over_budget": masks["TokenBudget"][index],
            }
            for index, row in longest
        ],
        "figures": figure_paths,
    }


@cache
def findings() -> dict[str, Any]:
    """Hàm được gọi, loại hàm, cấu trúc lời gọi, ứng viên tập trộn và so sánh catalogue Cinezo."""
    settings = Settings()
    processed = _rows(settings.processed_dir / "xlam.parquet")
    features = [json.loads(row["feature"]) for row in processed]
    payloads = [json.loads(row["payload"]) for row in processed]
    n = len(features)
    call_counter = Counter(call["name"] for sample in payloads for call in sample["expected_calls"])
    top = call_counter.most_common(30)
    total_calls = sum(call_counter.values())
    heat_counts = Counter((min(item["n_tools"], 8), min(item["n_expected_calls"], 6)) for item in features)
    heat = [
        [heat_counts.get((tool_count, call_count), 0) for call_count in range(1, 7)]
        for tool_count in range(1, 9)
    ]

    # Loại hàm ở mức HÀM (mỗi tên một lần, cùng quy tắc chọn bản với labeling) và ở mức MẪU (cột category).
    categorizer = RuleBasedCategorizer()
    called_tools = [
        XlamTool.model_validate(tool)
        for sample in payloads
        for tool in sample["xlam_tools"]
        if tool["name"] in {call["name"] for call in sample["expected_calls"]}
    ]
    function_labels = {
        tool.name: categorizer.categorize(tool).value for tool in unique_functions(called_tools)
    }
    function_categories = Counter(function_labels.values())
    categories = Counter(str(row["category"]) for row in processed)
    call_share_by_category: Counter[str] = Counter()
    for name, count in call_counter.items():
        call_share_by_category[function_labels.get(name, "unknown")] += count

    catalogue = yaml.safe_load((settings.contracts_dir / "tools.yaml").read_text())
    cinezo_params = [len(tool["parameters"]["properties"]) for tool in catalogue["tools"]]
    xlam_params = [
        len(tool["parameters"].get("properties", {})) for sample in payloads for tool in sample["xlam_tools"]
    ]
    cinezo_desc = [len(tool["description"]) for tool in catalogue["tools"]]
    xlam_desc = [len(tool["description"]) for sample in payloads for tool in sample["xlam_tools"]]
    tokenizer = load_local_qwen_tokenizer(
        settings.qwen_tokenizer, allow_fallback=settings.allow_tokenizer_fallback
    )

    def tool_tokens(tool: dict[str, Any]) -> int:
        fields = {key: tool[key] for key in ("name", "description", "parameters")}
        return len(tokenizer.encode(json.dumps(fields, ensure_ascii=False), add_special_tokens=False))

    cinezo_token_values = [tool_tokens(tool) for tool in catalogue["tools"]]
    xlam_tokens_by_sample = [[tool_tokens(tool) for tool in sample["xlam_tools"]] for sample in payloads]
    xlam_token_values = [value for values in xlam_tokens_by_sample for value in values]
    agents = Counter(str(tool.get("agent", "unknown")) for tool in catalogue["tools"])
    catalogue_tokens_by_agent = {
        agent: sum(
            value
            for tool, value in zip(catalogue["tools"], cinezo_token_values, strict=True)
            if str(tool.get("agent", "unknown")) == agent
        )
        for agent in agents
    }
    xlam_sample_tool_tokens = [sum(values) for values in xlam_tokens_by_sample]

    comparison_rows = [
        {
            "chỉ số": "Tham số/tool",
            "Cinezo p50": describe(cinezo_params)["p50"],
            "xLAM p50": describe(xlam_params)["p50"],
            "Cinezo p95": describe(cinezo_params)["p95"],
            "xLAM p95": describe(xlam_params)["p95"],
        },
        {
            "chỉ số": "Ký tự mô tả/tool",
            "Cinezo p50": describe(cinezo_desc)["p50"],
            "xLAM p50": describe(xlam_desc)["p50"],
            "Cinezo p95": describe(cinezo_desc)["p95"],
            "xLAM p95": describe(xlam_desc)["p95"],
        },
        {
            "chỉ số": "Token/tool",
            "Cinezo p50": describe(cinezo_token_values)["p50"],
            "xLAM p50": describe(xlam_token_values)["p50"],
            "Cinezo p95": describe(cinezo_token_values)["p95"],
            "xLAM p95": describe(xlam_token_values)["p95"],
        },
    ]
    comparison = {
        "Cinezo params/tool": describe(cinezo_params)["p50"],
        "xLAM params/tool": describe(xlam_params)["p50"],
        "Cinezo description chars": describe(cinezo_desc)["p50"],
        "xLAM description chars": describe(xlam_desc)["p50"],
        "Cinezo tool tokens": describe(cinezo_token_values)["p50"],
        "xLAM tool tokens": describe(xlam_token_values)["p50"],
    }

    candidates = [
        row
        for row, item in zip(processed, features, strict=True)
        if not row["exclude_from_mix"]
        and item["qwen_tokens"] is not None
        and item["qwen_tokens"] <= settings.mix_soft_max_tokens
    ]
    candidate_categories = Counter(str(row["category"]) for row in candidates)
    excluded = sum(bool(row["exclude_from_mix"]) for row in processed)
    over_soft = sum(
        1
        for row, item in zip(processed, features, strict=True)
        if not row["exclude_from_mix"]
        and item["qwen_tokens"] is not None
        and item["qwen_tokens"] > settings.mix_soft_max_tokens
    )
    mix_table = [
        {"bước": "Mẫu hợp lệ (processed)", "số mẫu": n},
        {"bước": "Bị exclude_from_mix (FLAG)", "số mẫu": -excluded},
        {"bước": f"Vượt ngưỡng mềm {settings.mix_soft_max_tokens} token", "số mẫu": -over_soft},
        {"bước": "Đủ điều kiện trộn", "số mẫu": len(candidates)},
    ]

    figure_paths = {
        "top30": _save(
            plot_bar(dict(top), title="Top 30 hàm xLAM", x_label="Hàm", y_label="Số lời gọi (lần)"),
            "03_top30_functions.png",
        ),
        "tool_call_heatmap": _save(
            plot_heatmap(
                heat,
                [str(x) if x < 6 else "≥6" for x in range(1, 7)],
                [str(x) if x < 8 else "≥8" for x in range(1, 9)],
                title="Số tool × số lời gọi",
                color_label="Số mẫu (mẫu)",
            ),
            "03_tool_call_heatmap.png",
        ),
        "function_category": _save(
            plot_bar(
                dict(sorted(categories.items())),
                title="Loại mẫu xLAM hợp lệ (theo hàm được gọi)",
                x_label="Loại",
                y_label="Số mẫu (mẫu)",
            ),
            "03_function_category.png",
        ),
        "mix_candidates": _save(
            plot_bar(
                dict(sorted(candidate_categories.items())),
                title="Mẫu đủ điều kiện tập trộn theo loại",
                x_label="Loại",
                y_label="Số mẫu (mẫu)",
            ),
            "03_mix_candidates.png",
        ),
        "tool_tokens": _save(
            plot_bar(
                {"Cinezo": comparison["Cinezo tool tokens"], "xLAM": comparison["xLAM tool tokens"]},
                title="Trung vị token mỗi tool Cinezo và xLAM",
                x_label="Nguồn",
                y_label="Độ dài tool (token/tool)",
            ),
            "03_cinezo_tool_tokens.png",
        ),
    }
    return {
        "samples": n,
        "categories": dict(categories),
        "function_categories": dict(function_categories),
        "call_share_by_function_category": {
            key: value / total_calls for key, value in call_share_by_category.items()
        }
        if total_calls
        else {},
        "distinct_functions": len(call_counter),
        "top10_call_share": sum(count for _name, count in top[:10]) / total_calls if total_calls else 0.0,
        "mix_candidates": dict(candidate_categories),
        "mix_table": mix_table,
        "top30": top,
        "parallel_rate": sum(item["has_parallel_calls"] for item in features) / n,
        "multi_call_rate": sum(item["n_expected_calls"] > 1 for item in features) / n,
        "distractor_rate": sum(item["n_distractor_tools"] > 0 for item in features) / n,
        "single_tool_rate": sum(item["n_tools"] == 1 for item in features) / n,
        "comparison": comparison,
        "comparison_table": comparison_rows,
        "catalogue_tools_by_agent": dict(agents),
        "catalogue_tokens_by_agent": catalogue_tokens_by_agent,
        "xlam_sample_tool_tokens": describe(xlam_sample_tool_tokens),
        "token_comparison": {
            "Cinezo": {key: describe(cinezo_token_values)[key] for key in ("p50", "p95")},
            "xLAM": {key: describe(xlam_token_values)[key] for key in ("p50", "p95")},
        },
        "figures": figure_paths,
    }
