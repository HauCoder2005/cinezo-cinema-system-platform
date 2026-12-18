"""Create a reproducible Markdown summary from processed Parquet and figure outputs."""

# ruff: noqa: E501

import json
from collections import Counter
from pathlib import Path
from typing import Any

import pyarrow.parquet as pq  # type: ignore[import-untyped]

from cinezo_data.config import MODULE_ROOT, Settings

# Số liệu các lượt trước (2026-12-10), giữ để so sánh trước/sau:
# - "codex": giai đoạn 3 gốc của Codex; - "review1": sau review lần 1 (chưa có stringified_default).
PREVIOUS_VALID = 54_561
PREVIOUS_RULES = {
    "codex": {"ERROR:unique_query": 1_820, "WARNING:defaults_match": 27_561},
    "review1": {"INFO:empty_default": 6_962, "WARNING:default_type_mismatch": 24_125},
}
# Số token theo từng mẫu của lượt trước, đếm bằng Qwen2 BPE fallback (metadata ghi nguồn).
TOKEN_BASELINE = MODULE_ROOT / "reports" / "token_baseline" / "qwen2_bpe_fallback.parquet"

PRE_ALLOWLIST_RULES = (
    ("ERROR:required_arguments_present", "1,906", 558),
    ("OUT_OF_SCOPE:unsupported_type", "593", 233),
    ("FLAG:sensitive_credentials", "—", 1_404),
)


TOKENIZER_NOTE = {
    "full": "Token đếm bằng `AutoTokenizer` từ snapshot đầy đủ của `{repo}` (offline).",
    "qwen2_bpe_fallback": (
        "**Cảnh báo:** cache HF của `{repo}` vẫn thiếu `tokenizer.json`/`tokenizer_config.json`, nên token được "
        "đếm bằng Qwen2 BPE dựng lại từ `vocab.json`/`merges.txt` + chat template (bật rõ ràng bằng "
        "`CINEZO_DATA_ALLOW_TOKENIZER_FALLBACK=true`). Đây **không** phải số từ tokenizer đầy đủ và chưa dùng làm "
        "chuẩn phát hành."
    ),
}


def _quantiles(values: list[int]) -> tuple[int, int, int] | None:
    if not values:
        return None
    ordered = sorted(values)
    return tuple(ordered[int((len(ordered) - 1) * q)] for q in (0.5, 0.95, 0.99))  # type: ignore[return-value]


def _token_comparison(
    valid: list[dict[str, Any]], features: list[dict[str, Any]], source: str, settings: Settings
) -> str:
    """So sánh số token của lượt hiện tại với baseline theo từng mẫu (cùng ``id``)."""
    current = {
        int(row["id"]): int(item["qwen_tokens"])
        for row, item in zip(valid, features, strict=True)
        if item["qwen_tokens"] is not None
    }
    if not TOKEN_BASELINE.is_file():
        return "## Token\n\nKhông có baseline `reports/token_baseline/` để so sánh."
    baseline_table = pq.read_table(TOKEN_BASELINE)
    baseline_source = (baseline_table.schema.metadata or {}).get(b"tokenizer_source", b"?").decode()
    baseline_rows = baseline_table.to_pylist()
    baseline = {int(row["id"]): int(row["qwen_tokens"]) for row in baseline_rows}
    baseline_query = {int(row["id"]): row["query_tokens"] for row in baseline_rows}
    current_query = {int(row["id"]): item["query_tokens"] for row, item in zip(valid, features, strict=True)}
    common = sorted(current.keys() & baseline.keys())
    before_q = _quantiles([baseline[i] for i in common])
    after_q = _quantiles([current[i] for i in common])
    diffs = [current[i] - baseline[i] for i in common]
    ratios = sorted(current[i] / baseline[i] for i in common if baseline[i])
    changed = sum(diff != 0 for diff in diffs)
    same_query = sum(baseline_query[i] == current_query.get(i) for i in common)
    soft, hard = settings.mix_soft_max_tokens, settings.max_sample_tokens

    def over(values: dict[int, int], limit: int) -> int:
        return sum(values[i] > limit for i in common)

    def q(values: tuple[int, int, int] | None) -> str:
        return "/".join(map(str, values)) if values else "—"

    if source == baseline_source:
        verdict = "Hai lượt dùng cùng loại tokenizer nên số liệu trùng là kỳ vọng."
    else:
        verdict = (
            f"Tokenizer đầy đủ thay đổi số token ở **{changed:,}/{len(common):,}** mẫu "
            f"({changed / len(common) * 100:.2f}%). Token câu hỏi gần như trùng khớp, nên vocab/merges như nhau; "
            "chênh lệch đến từ phần chat template: cùng chuỗi render, nhưng bản fallback không đăng ký các token "
            "điều khiển như `<tool_call>`/`</tool_call>` là special token và tách chúng thành nhiều token. "
            "Số liệu `full` là chuẩn từ nay; baseline chỉ để đối chiếu."
        )
    return f"""## Token: trước/sau tokenizer

So sánh trên **{len(common):,}** mẫu hợp lệ có mặt ở cả hai lượt (khớp theo `id`). Trước: `{baseline_source}`; sau: `{source}`.

| Chỉ số | Trước | Sau |
|---|---:|---:|
| Tổng token p50/p95/p99 | {q(before_q)} | {q(after_q)} |
| Tối đa | {max(baseline[i] for i in common):,} | {max(current[i] for i in common):,} |
| Mẫu > {soft} token (ngưỡng mềm) | {over(baseline, soft):,} | {over(current, soft):,} |
| Mẫu > {hard} token (hard cap) | {over(baseline, hard):,} | {over(current, hard):,} |

| Chênh lệch theo mẫu (sau − trước) | Giá trị |
|---|---:|
| Mẫu đổi số token | {changed:,} ({changed / len(common) * 100:.2f}%) |
| Trung bình | {sum(diffs) / len(diffs):+.2f} token |
| Nhỏ nhất / lớn nhất | {min(diffs):+,} / {max(diffs):+,} token |
| Tỷ lệ sau/trước p50 / p99 | {ratios[len(ratios) // 2]:.4f} / {ratios[int((len(ratios) - 1) * 0.99)]:.4f} |
| Mẫu có token câu hỏi giống hệt | {same_query:,} ({same_query / len(common) * 100:.2f}%) |

{verdict}"""


def write_eda_summary(settings: Settings | None = None) -> Path:
    """Summarize the current processed snapshot; never read network resources."""
    settings = settings or Settings()
    processed_summary: dict[str, Any] = json.loads(
        (settings.processed_dir / "xlam_summary.json").read_text(encoding="utf-8")
    )
    valid = pq.read_table(
        settings.processed_dir / "xlam.parquet",
        columns=["id", "feature", "payload", "category", "exclude_from_mix"],
    ).to_pylist()
    bad = pq.read_table(
        settings.processed_dir / "xlam_quarantine.parquet", columns=["id", "rules"]
    ).to_pylist()
    notes = pq.read_table(
        settings.processed_dir / "xlam_warnings.parquet", columns=["id", "level", "rule"]
    ).to_pylist()
    total = len(valid) + len(bad)
    out_of_scope = sum(
        any(str(rule).startswith("out_of_scope") for rule in json.loads(row["rules"])) for row in bad
    )
    errors = len(bad) - out_of_scope
    warning_ids = {int(row["id"]) for row in notes if row["level"] == "WARNING"}
    mismatch_ids = {int(row["id"]) for row in notes if row["rule"] == "default_type_mismatch"}
    empty_ids = {int(row["id"]) for row in notes if row["rule"] == "empty_default"}
    default_ids = (
        mismatch_ids | empty_ids | {int(row["id"]) for row in notes if row["rule"] == "stringified_default"}
    )
    info_ids = {int(row["id"]) for row in notes if row["level"] == "INFO"}
    features: list[dict[str, Any]] = [json.loads(row["feature"]) for row in valid]
    query_token_values = [
        int(feature["query_tokens"]) for feature in features if feature["query_tokens"] is not None
    ]
    rule_counts: Counter[str] = Counter()
    for row in bad:
        for rule in json.loads(row["rules"]):
            level = "OUT_OF_SCOPE" if str(rule).startswith("out_of_scope") else "ERROR"
            label = str(rule).removeprefix("out_of_scope:") if level == "OUT_OF_SCOPE" else str(rule)
            rule_counts[f"{level}:{label}"] += 1
    for row in notes:
        rule_counts[f"{row['level']}:{row['rule']}"] += 1

    def pct(value: int, base: int = total) -> str:
        return f"{value / base * 100:.2f}%" if base else "—"

    rule_table = "\n".join(
        f"| `{name}` | {count:,} | {pct(count)} |" for name, count in sorted(rule_counts.items())
    )

    allowlist_comparison = "\n".join(
        f"| `{rule}` | {original} | {before:,} | {rule_counts[rule]:,} |"
        for rule, original, before in PRE_ALLOWLIST_RULES
    )

    def feature_row(name: str, key: str) -> str:
        quantiles = _quantiles([int(item[key]) for item in features if item[key] is not None])
        return (
            f"| {name} | {quantiles[0]} | {quantiles[1]} | {quantiles[2]} |"
            if quantiles
            else f"| {name} | — | — | — |"
        )

    tokenizer = processed_summary["tokenizer"]
    token_note = TOKENIZER_NOTE[tokenizer["source"]].format(repo=tokenizer["repo_id"])
    query_q = _quantiles(query_token_values)
    token_section = _token_comparison(valid, features, tokenizer["source"], settings)
    stringified_ids = {int(row["id"]) for row in notes if row["rule"] == "stringified_default"}

    categories = Counter(str(row["category"]) for row in valid)
    excluded = sum(bool(row["exclude_from_mix"]) for row in valid)
    candidates = [
        (row, item)
        for row, item in zip(valid, features, strict=True)
        if not row["exclude_from_mix"]
        and item["qwen_tokens"] is not None
        and item["qwen_tokens"] <= settings.mix_soft_max_tokens
    ]
    candidate_categories = Counter(str(row["category"]) for row, _ in candidates)
    over_soft = sum(
        1
        for row, item in zip(valid, features, strict=True)
        if not row["exclude_from_mix"]
        and item["qwen_tokens"] is not None
        and item["qwen_tokens"] > settings.mix_soft_max_tokens
    )
    distractors = sum(item["n_distractor_tools"] > 0 for item in features)
    parallel = sum(item["has_parallel_calls"] for item in features)
    top = Counter(
        call["name"] for row in valid for call in json.loads(row["payload"])["expected_calls"]
    ).most_common(30)
    top_table = "\n".join(f"| `{name}` | {count:,} |" for name, count in top)
    figures = sorted((MODULE_ROOT / "reports" / "figures").glob("*.png"))
    figure_list = "\n".join(f"- [{path.name}](figures/{path.name})" for path in figures) or "- Chưa có hình."
    api = categories.get("api_like", 0)
    compute = categories.get("compute_like", 0)
    cand_api = candidate_categories.get("api_like", 0)
    cand_compute = candidate_categories.get("compute_like", 0)
    label_meta_path = MODULE_ROOT / "reports" / "labeling" / "function_category_sample.meta.json"
    label_meta = json.loads(label_meta_path.read_text(encoding="utf-8"))
    function_counts = label_meta["population"]
    function_total = sum(function_counts.values())
    content = f"""# EDA xLAM — giai đoạn 3 (cập nhật sau review)

Nguồn: `datasets/raw/xlam/xlam.parquet`, xử lý offline qua `cinezo_data` (`HF_HUB_OFFLINE=1`). Provenance của lượt chạy: `datasets/processed/xlam_summary.json`.

{token_note}

## Chất lượng

- Trước lọc: **{total:,}**; sau lọc: **{len(valid):,}** ({pct(len(valid))}). Giai đoạn 3 trước review: {PREVIOUS_VALID:,}.
- ERROR: **{errors:,}** ({pct(errors)}); `out_of_scope`: **{out_of_scope:,}** ({pct(out_of_scope)}).
- WARNING ở **{len(warning_ids):,}** mẫu ({pct(len(warning_ids))}); INFO ở **{len(info_ids):,}** mẫu ({pct(len(info_ids))}). WARNING/INFO có thể chồng với ERROR.
- `exclude_from_mix` (nhiều hơn {processed_summary["max_calls"]} lời gọi hoặc có tên tham số nhạy cảm): **{excluded:,}** mẫu hợp lệ; vẫn giữ trong processed.

| Rule | Số lần ghi | Tỷ lệ trên tập thô |
|---|---:|---:|
{rule_table}

### Trước/sau các rule đã sửa

Số đếm là số mẫu vi phạm. Cột “Codex” là giai đoạn 3 gốc, “Review 1” là sau lần review trước.

| Rule | Codex | Review 1 | Hiện tại | Ghi chú |
|---|---:|---:|---:|---|
| `ERROR:unique_query` | {PREVIOUS_RULES["codex"]["ERROR:unique_query"]:,} | {PREVIOUS_RULES["codex"]["ERROR:unique_query"]:,} | {rule_counts["ERROR:unique_query"]:,} | Giữ bản `id` nhỏ nhất, không phụ thuộc thứ tự file |
| `WARNING:defaults_match` | {PREVIOUS_RULES["codex"]["WARNING:defaults_match"]:,} | — | — | Tách thành ba rule bên dưới |
| `INFO:empty_default` | — | {PREVIOUS_RULES["review1"]["INFO:empty_default"]:,} | {rule_counts["INFO:empty_default"]:,} | `None`/`""` ở tham số không phải string |
| `INFO:stringified_default` | — | — | {rule_counts["INFO:stringified_default"]:,} | Số bọc trong chuỗi (`'250'` cho `int`); không ép kiểu |
| `WARNING:default_type_mismatch` | — | {PREVIOUS_RULES["review1"]["WARNING:default_type_mismatch"]:,} | {rule_counts["WARNING:default_type_mismatch"]:,} | Sai kiểu thật (`0.7` cho `int`) |
| `FLAG:max_calls` | — | {rule_counts["FLAG:max_calls"]:,} | {rule_counts["FLAG:max_calls"]:,} | > {processed_summary["max_calls"]} lời gọi → `exclude_from_mix` |

| Kiểm tra | Trước sửa ngữ nghĩa | Sau sửa ngữ nghĩa, trước allowlist | Lượt EDA này |
|---|---:|---:|---:|
{allowlist_comparison}

Hợp của ba rule default: **{len(default_ids):,}** mẫu (bằng `defaults_match` cũ nếu không thiếu mẫu nào).

{token_section}

## Phân bố feature trên mẫu hợp lệ

| Feature | p50 | p95 | p99 |
|---|---:|---:|---:|
{feature_row("Tổng token Qwen3.5 (token/mẫu)", "qwen_tokens")}
{feature_row("Token câu hỏi (token/mẫu)", "query_tokens")}
{feature_row("Tool khả dụng (tool/mẫu)", "n_tools")}
{feature_row("Distractor (tool/mẫu)", "n_distractor_tools")}
{feature_row("Lời gọi (lần/mẫu)", "n_expected_calls")}
{feature_row("Độ dài query (ký tự/mẫu)", "query_chars")}

Token câu hỏi p50/p95/p99: **{"/".join(map(str, query_q)) if query_q else "—"}**.

## Loại hàm: `api_like` / `compute_like`

Bộ phân loại `{processed_summary["categorizer"]}` (rule-based, `cinezo_data.categorize`). Mẫu là `api_like` nếu ít nhất một hàm được gọi là `api_like`.

| Loại | Mẫu hợp lệ | Tỷ lệ mẫu | Hàm duy nhất (baseline gán nhãn) | Tỷ lệ hàm |
|---|---:|---:|---:|---:|
| `api_like` | {api:,} | {pct(api, len(valid))} | {function_counts["api_like"]:,} | {pct(function_counts["api_like"], function_total)} |
| `compute_like` | {compute:,} | {pct(compute, len(valid))} | {function_counts["compute_like"]:,} | {pct(function_counts["compute_like"], function_total)} |

Số hàm duy nhất theo tên lấy từ `reports/labeling/function_category_sample.meta.json`.

Chưa có nhãn tay nên chưa có precision/recall và **chưa chốt quota `api_like`**. Mẫu 100 hàm để gán nhãn: `reports/labeling/function_category_sample.csv` (phân tầng 50/50 theo nhãn dự đoán); điền cột `human_label` rồi chạy `make label-eval`. Ca biên đã biết: `reports/review_phase2_3.md`.

## Quy tắc chọn mẫu xLAM cho tập trộn

Một mẫu xLAM được đưa vào tập trộn khi **đồng thời**:

1. Nằm trong `xlam.parquet` (không ERROR, không `out_of_scope`).
2. `exclude_from_mix = false` (qua rule số lời gọi và rule tên tham số nhạy cảm).
3. Tổng token ≤ **{settings.mix_soft_max_tokens}** (ngưỡng mềm; hard cap {processed_summary["max_sample_tokens"]} đã áp ở bước lọc).
4. Ưu tiên `api_like`: lấy hết `api_like` đủ điều kiện trước, chỉ bổ sung `compute_like` khi chưa đủ quota xLAM. Quota chưa chốt, chờ kết quả đo bộ phân loại.

WARNING/INFO không loại mẫu; giữ metadata và không dùng default sai kiểu làm ground truth.

| Nhóm | Số mẫu |
|---|---:|
| Qua kiểm tra chất lượng và cờ loại, trước ngưỡng token | {len(valid) - excluded:,} |
| Qua kiểm tra chất lượng, cờ loại và ngưỡng ≤ {settings.mix_soft_max_tokens} token | {len(candidates):,} |
| Đủ điều kiện, `api_like` | {cand_api:,} |
| Đủ điều kiện, `compute_like` | {cand_compute:,} |
| Hợp lệ nhưng vượt ngưỡng mềm token | {over_soft:,} |
| Hợp lệ nhưng `exclude_from_mix` | {excluded:,} |

## Năm phát hiện chính

1. **{distractors:,}/{len(valid):,}** mẫu hợp lệ ({distractors / len(valid) * 100:.1f}%) có distractor.
2. **{parallel:,}/{len(valid):,}** mẫu ({parallel / len(valid) * 100:.1f}%) có nhiều lời gọi; tối đa **{max(item["n_expected_calls"] for item in features)}** lời gọi, nên cần cờ `max_calls`.
3. Tách `defaults_match` ({len(default_ids):,} mẫu): **{len(stringified_ids):,}** mẫu có số bọc trong chuỗi (INFO), **{len(empty_ids):,}** mẫu có default rỗng (INFO), chỉ **{len(mismatch_ids):,}** mẫu có default sai kiểu thật (WARNING). Một mẫu có thể thuộc nhiều nhóm.
4. Thiếu required (**{rule_counts["ERROR:required_arguments_present"]:,}**) và argument sai kiểu (**{rule_counts["ERROR:argument_types_match"]:,}**) là các lỗi chính bị lọc.
5. `api_like` chiếm {pct(api, len(valid))} mẫu hợp lệ, đủ để ưu tiên loại gần với tool Cinezo.

## Khuyến nghị cho dataset Cinezo

- Trộn **70% Cinezo / 30% xLAM** theo quy tắc chọn mẫu ở trên; giữ cùng `scenario_id` trong một split.
- Chèn **1–4 distractor tool**, chọn theo `distractor_group` của catalogue.
- Ngưỡng token: **{settings.mix_soft_max_tokens} mềm / {settings.max_sample_tokens} cứng**; xác nhận lại khi có tokenizer đầy đủ.

## Top 30 hàm

| Hàm | Số lời gọi |
|---|---:|
{top_table}

## Hình và notebook

{figure_list}

Notebook: [01_overview](../notebooks/01_overview.ipynb), [02_quality_outliers](../notebooks/02_quality_outliers.ipynb), [03_findings](../notebooks/03_findings.ipynb). Tính toán nằm trong `cinezo_data.eda_pages`; hàm vẽ chỉ nhận dữ liệu đã tính.
"""
    path = MODULE_ROOT / "reports" / "eda_summary.md"
    path.write_text(content, encoding="utf-8")
    return path


if __name__ == "__main__":
    print(write_eda_summary())
