"""Notebook-facing EDA computations; notebooks only call these functions."""

import json
from collections import Counter
from functools import cache
from pathlib import Path
from typing import Any, cast

import numpy as np
import pyarrow.parquet as pq  # type: ignore[import-untyped]
import yaml
from matplotlib import pyplot as plt

from cinezo_data.analysis import IQRDetector, MADDetector, TokenBudgetDetector, load_local_qwen_tokenizer
from cinezo_data.config import MODULE_ROOT, Settings
from cinezo_data.models import Sample
from cinezo_data.quality import sensitive_parameter_matches
from cinezo_data.sources import LocalSource
from cinezo_data.viz import plot_bar, plot_box, plot_heatmap, plot_histogram


def _rows(path: Path) -> list[dict[str, Any]]:
    return cast(list[dict[str, Any]], pq.read_table(path).to_pylist())


def _save(figure: Any, name: str) -> str:
    path = MODULE_ROOT / "reports" / "figures" / name
    path.parent.mkdir(parents=True, exist_ok=True)
    figure.savefig(path, dpi=150)
    plt.close(figure)
    return str(path)


@cache
def overview() -> dict[str, Any]:
    """Schema, before/after sample, histogram and boxplot."""
    settings = Settings()
    raw_path = settings.raw_dir / "xlam" / "xlam.parquet"
    processed = _rows(settings.processed_dir / "xlam.parquet")
    features = [json.loads(row["feature"]) for row in processed]
    query_chars = [item["query_chars"] for item in features]
    token_values = [item["qwen_tokens"] for item in features if item["qwen_tokens"] is not None]
    raw = next(LocalSource(raw_path, "xlam").records())
    normalized = json.loads(processed[0]["payload"])
    figures = [
        _save(
            plot_histogram(query_chars, title="Độ dài câu hỏi xLAM", x_label="Độ dài (ký tự)", unit="mẫu"),
            "01_query_chars_hist.png",
        ),
        _save(
            plot_box(query_chars, title="Outlier độ dài câu hỏi xLAM", y_label="Độ dài (ký tự)"),
            "01_query_chars_box.png",
        ),
        _save(
            plot_histogram(
                [item["n_tools"] for item in features],
                title="Số tool khả dụng mỗi mẫu",
                x_label="Tool khả dụng (tool/mẫu)",
                unit="mẫu",
            ),
            "01_tools_hist.png",
        ),
        _save(
            plot_box(
                [item["n_expected_calls"] for item in features],
                title="Outlier số lời gọi",
                y_label="Lời gọi (lần/mẫu)",
            ),
            "01_calls_box.png",
        ),
        _save(
            plot_histogram(
                token_values,
                title="Tổng token sau chat template Qwen3.5",
                x_label="Token (token/mẫu)",
                unit="mẫu",
            ),
            "01_qwen_tokens_hist.png",
        ),
        _save(
            plot_box(token_values, title="Outlier tổng token Qwen3.5", y_label="Token (token/mẫu)"),
            "01_qwen_tokens_box.png",
        ),
    ]
    return {
        "stats": {
            "samples": len(features),
            "query_chars_p50": float(np.median(query_chars)),
            "tools_p50": float(np.median([item["n_tools"] for item in features])),
            "calls_p50": float(np.median([item["n_expected_calls"] for item in features])),
            "qwen_tokens_p50": float(np.median(token_values)),
        },
        "raw_schema": str(pq.read_schema(raw_path)),
        "processed_schema": str(pq.read_schema(settings.processed_dir / "xlam.parquet")),
        "before": {
            "id": raw["id"],
            "query": raw["query"],
            "tools": json.loads(raw["tools"]),
            "answers": json.loads(raw["answers"]),
        },
        "after": normalized,
        "figures": figures,
    }


@cache
def quality_outliers() -> dict[str, Any]:
    """Rule rates, real failure examples and IQR/MAD comparison."""
    settings = Settings()
    processed = _rows(settings.processed_dir / "xlam.parquet")
    quarantine = _rows(settings.processed_dir / "xlam_quarantine.parquet")
    warning_rows = _rows(settings.processed_dir / "xlam_warnings.parquet")
    sensitive_before = sum(
        bool(
            sensitive_parameter_matches(
                Sample.model_validate_json(row["payload"]),
                settings.sensitive_parameter_segments,
                settings.sensitive_parameter_exact,
            )
        )
        for row in processed
    )
    sensitive_after = sum(row["rule"] == "sensitive_credentials" for row in warning_rows)
    rule_counts: Counter[str] = Counter()
    examples: dict[str, dict[str, Any]] = {}
    for row in quarantine:
        for rule in json.loads(row["rules"]):
            level = "OUT_OF_SCOPE" if str(rule).startswith("out_of_scope:") else "ERROR"
            label = str(rule).removeprefix("out_of_scope:") if level == "OUT_OF_SCOPE" else str(rule)
            rule_counts[f"{level}:{label}"] += 1
            examples.setdefault(rule, {"id": row["id"], "payload": row["payload"][:500]})
    for row in warning_rows:
        rule_counts[f"{row['level']}:{row['rule']}"] += 1
        examples.setdefault(row["rule"], {"id": row["id"], "message": row["message"]})
    rule_rates = {
        name: count / (len(processed) + len(quarantine)) * 100 for name, count in rule_counts.items()
    }
    features = [json.loads(row["feature"]) for row in processed]
    lengths = [item["qwen_tokens"] for item in features]
    if any(value is None for value in lengths):
        raise ValueError("Qwen token counts are required for the outlier notebook")
    masks = {
        "IQR": IQRDetector(settings.iqr_k).detect(lengths),
        "MAD": MADDetector(settings.mad_threshold).detect(lengths),
        "TokenBudget": TokenBudgetDetector(settings.max_sample_tokens).detect(lengths),
    }
    detector_counts = {name: sum(mask) for name, mask in masks.items()}
    figure_paths = [
        _save(
            plot_bar(
                rule_rates,
                title="Tỷ lệ vi phạm rule xLAM",
                x_label="Rule / mức độ",
                y_label="Tỷ lệ trên tập thô (%)",
            ),
            "02_rule_failures.png",
        ),
        _save(
            plot_bar(
                detector_counts,
                title="So sánh detector trên tổng token Qwen3.5",
                x_label="Detector",
                y_label="Số outlier (mẫu)",
            ),
            "02_outlier_detectors.png",
        ),
    ]
    longest = sorted(enumerate(processed), key=lambda pair: lengths[pair[0]], reverse=True)[:10]
    return {
        "rule_counts": dict(rule_counts),
        "rule_rates_percent": rule_rates,
        "examples": examples,
        "detector_counts": detector_counts,
        "token_budget": settings.max_sample_tokens,
        "allowlist": {"before": sensitive_before, "after": sensitive_after},
        "longest_by_token": [
            {
                "id": row["id"],
                "tokens": lengths[index],
                "iqr": masks["IQR"][index],
                "mad": masks["MAD"][index],
                "over_budget": masks["TokenBudget"][index],
            }
            for index, row in longest
        ],
        "figures": figure_paths,
    }


@cache
def findings() -> dict[str, Any]:
    """Function mix, distractors, parallel calls and Cinezo catalogue comparison."""
    settings = Settings()
    processed = _rows(settings.processed_dir / "xlam.parquet")
    features = [json.loads(row["feature"]) for row in processed]
    payloads = [json.loads(row["payload"]) for row in processed]
    top = Counter(call["name"] for sample in payloads for call in sample["expected_calls"]).most_common(30)
    calls = Counter(item["n_expected_calls"] for item in features)
    heat_counts = Counter((min(item["n_tools"], 8), min(item["n_expected_calls"], 6)) for item in features)
    heat = [
        [heat_counts.get((tool_count, call_count), 0) for call_count in range(1, 7)]
        for tool_count in range(1, 9)
    ]
    catalogue = yaml.safe_load((settings.contracts_dir / "tools.yaml").read_text())
    cinezo_params = [len(tool["parameters"]["properties"]) for tool in catalogue["tools"]]
    xlam_params = [
        sum(len(tool["parameters"]["properties"]) for tool in sample["xlam_tools"])
        / max(len(sample["xlam_tools"]), 1)
        for sample in payloads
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
    xlam_token_values = [tool_tokens(tool) for sample in payloads for tool in sample["xlam_tools"]]

    def median(values: list[float] | list[int]) -> float:
        ordered = sorted(values)
        return float(ordered[len(ordered) // 2])

    comparison = {
        "Cinezo params/tool": median(cinezo_params),
        "xLAM params/tool": median(xlam_params),
        "Cinezo description chars": median(cinezo_desc),
        "xLAM description chars": median(xlam_desc),
        "Cinezo tool tokens": median(cinezo_token_values),
        "xLAM tool tokens": median(xlam_token_values),
    }
    corr_fields = ["n_tools", "n_expected_calls", "n_distractor_tools", "query_chars", "description_chars"]
    corr_values = np.array([[item[field] for field in corr_fields] for item in features], dtype=float)
    correlation = np.corrcoef(corr_values, rowvar=False).tolist()
    figure_paths = [
        _save(
            plot_bar(dict(top), title="Top 30 hàm xLAM", x_label="Hàm", y_label="Số lời gọi (lần)"),
            "03_top30_functions.png",
        ),
        _save(
            plot_bar(
                {str(k): v for k, v in sorted(calls.items()) if k <= 10},
                title="Phân bố số lời gọi",
                x_label="Lời gọi/mẫu (lần)",
                y_label="Số mẫu (mẫu)",
            ),
            "03_call_distribution.png",
        ),
        _save(
            plot_heatmap(
                heat,
                [str(x) for x in range(1, 7)],
                [str(x) for x in range(1, 9)],
                title="Số tool × số lời gọi",
                color_label="Số mẫu (mẫu)",
            ),
            "03_tool_call_heatmap.png",
        ),
        _save(
            plot_bar(
                {"Cinezo": comparison["Cinezo params/tool"], "xLAM": comparison["xLAM params/tool"]},
                title="Trung vị số tham số/tool",
                x_label="Nguồn",
                y_label="Tham số (tham số/tool)",
            ),
            "03_cinezo_params.png",
        ),
        _save(
            plot_bar(
                {
                    "Cinezo": comparison["Cinezo description chars"],
                    "xLAM": comparison["xLAM description chars"],
                },
                title="Trung vị độ dài mô tả tool",
                x_label="Nguồn",
                y_label="Độ dài (ký tự/tool)",
            ),
            "03_cinezo_descriptions.png",
        ),
        _save(
            plot_heatmap(
                correlation,
                corr_fields,
                corr_fields,
                title="Tương quan feature xLAM",
                color_label="Hệ số Pearson",
                x_label="Feature",
                y_label="Feature",
            ),
            "03_feature_correlation.png",
        ),
        _save(
            plot_bar(
                {"Cinezo": comparison["Cinezo tool tokens"], "xLAM": comparison["xLAM tool tokens"]},
                title="Trung vị token mỗi tool Cinezo và xLAM",
                x_label="Nguồn",
                y_label="Độ dài tool (token/tool)",
            ),
            "03_cinezo_tool_tokens.png",
        ),
    ]
    categories = Counter(str(row["category"]) for row in processed)
    function_categories: dict[str, set[str]] = {category: set() for category in categories}
    for row, payload in zip(processed, payloads, strict=True):
        function_categories[str(row["category"])].update(call["name"] for call in payload["expected_calls"])
    candidates = [
        row
        for row, item in zip(processed, features, strict=True)
        if not row["exclude_from_mix"]
        and item["qwen_tokens"] is not None
        and item["qwen_tokens"] <= settings.mix_soft_max_tokens
    ]
    candidate_categories = Counter(str(row["category"]) for row in candidates)
    figure_paths += [
        _save(
            plot_bar(
                dict(sorted(categories.items())),
                title="Loại hàm được gọi trong mẫu xLAM hợp lệ",
                x_label="Loại",
                y_label="Số mẫu (mẫu)",
            ),
            "03_function_category.png",
        ),
        _save(
            plot_bar(
                dict(sorted(candidate_categories.items())),
                title="Mẫu đủ điều kiện tập trộn theo loại",
                x_label="Loại",
                y_label="Số mẫu (mẫu)",
            ),
            "03_mix_candidates.png",
        ),
    ]
    n = len(features)
    return {
        "categories": dict(categories),
        "function_categories": {key: len(value) for key, value in function_categories.items()},
        "mix_candidates": dict(candidate_categories),
        "top30": top,
        "parallel_rate": sum(item["has_parallel_calls"] for item in features) / n,
        "distractor_rate": sum(item["n_distractor_tools"] > 0 for item in features) / n,
        "comparison": comparison,
        "correlation": correlation,
        "token_comparison": {
            "Cinezo": {
                "p50": sorted(cinezo_token_values)[len(cinezo_token_values) // 2],
                "p95": sorted(cinezo_token_values)[int((len(cinezo_token_values) - 1) * 0.95)],
            },
            "xLAM": {
                "p50": sorted(xlam_token_values)[len(xlam_token_values) // 2],
                "p95": sorted(xlam_token_values)[int((len(xlam_token_values) - 1) * 0.95)],
            },
        },
        "recommendations": {
            "mix": "70% Cinezo / 30% xLAM valid",
            "distractor_tools": "1–4",
            "parallel_rate": "around 50%",
            "token_budget": f"{settings.mix_soft_max_tokens} soft / {settings.max_sample_tokens} hard",
        },
        "figures": figure_paths,
    }
