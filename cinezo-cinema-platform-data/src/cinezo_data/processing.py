"""Offline xLAM processing: raw Parquet to valid, quarantine and warning Parquet."""

import json
from collections import Counter
from typing import Any

import pyarrow as pa  # type: ignore[import-untyped]
import pyarrow.parquet as pq  # type: ignore[import-untyped]

from cinezo_data.adapters import XlamAdapter
from cinezo_data.analysis import compute_features, count_qwen_tokens, load_qwen_tokenizer
from cinezo_data.categorize import FunctionCategorizer, RuleBasedCategorizer, categorize_sample
from cinezo_data.config import Settings
from cinezo_data.quality import (
    ArgumentsKnown,
    ArgumentTypesMatch,
    DefaultTypeMismatch,
    EmptyDefault,
    ExpectedToolsAvailable,
    JsonFieldsParseable,
    KnownTypes,
    LastMessageIsUser,
    MaxCalls,
    MeaningfulDescriptions,
    RequiredArgumentsPresent,
    SensitiveCredentials,
    StringifiedDefault,
    TokenBudget,
    UniqueQuery,
    sensitive_parameter_matches,
)
from cinezo_data.sources import LocalSource


def process_xlam(settings: Settings, categorizer: FunctionCategorizer | None = None) -> dict[str, Any]:
    """Scan local cache only and persist three independently inspectable outputs.

    ``xlam.parquet`` giữ mẫu không ERROR/out_of_scope, kèm ``category`` và cờ ``exclude_from_mix``.
    Cảnh báo (INFO/WARNING/FLAG) nằm ở ``xlam_warnings.parquet``.
    """
    source_path = settings.raw_dir / "xlam" / "xlam.parquet"
    if not source_path.is_file():
        raise FileNotFoundError(source_path)
    settings.processed_dir.mkdir(parents=True, exist_ok=True)
    metadata = pq.read_metadata(source_path).metadata or {}
    revision = metadata.get(b"cinezo_source_revision", b"").decode() or None
    adapter = XlamAdapter(source_revision=revision)
    parse_rule = JsonFieldsParseable()
    loaded = load_qwen_tokenizer(settings.qwen_tokenizer, allow_fallback=settings.allow_tokenizer_fallback)
    tokenizer = loaded.tokenizer
    categorizer = categorizer or RuleBasedCategorizer()
    raw_index = pq.read_table(source_path, columns=["id", "query"]).to_pylist()
    unique_rule = UniqueQuery.from_records((int(row["id"]), str(row["query"])) for row in raw_index)
    error_rules = (
        ExpectedToolsAvailable(),
        ArgumentsKnown(),
        RequiredArgumentsPresent(),
        ArgumentTypesMatch(),
        LastMessageIsUser(),
        unique_rule,
    )
    warning_rules = (DefaultTypeMismatch(), MeaningfulDescriptions(), KnownTypes())
    info_rules = (EmptyDefault(), StringifiedDefault())
    mix_rules = (
        MaxCalls(settings.max_calls),
        SensitiveCredentials(
            settings.sensitive_parameter_segments,
            settings.sensitive_parameter_exact,
            settings.sensitive_parameter_allowlist,
        ),
    )
    budget_rule = TokenBudget(settings.max_sample_tokens)
    schema = pa.schema(
        [
            ("id", pa.int64()),
            ("payload", pa.string()),
            ("feature", pa.string()),
            ("rules", pa.string()),
            ("category", pa.string()),
            ("exclude_from_mix", pa.bool_()),
            ("exclusion_reasons", pa.string()),
        ]
    )
    warning_schema = pa.schema(
        [("id", pa.int64()), ("level", pa.string()), ("rule", pa.string()), ("message", pa.string())]
    )
    valid_writer = pq.ParquetWriter(settings.processed_dir / "xlam.parquet", schema, compression="zstd")
    bad_writer = pq.ParquetWriter(
        settings.processed_dir / "xlam_quarantine.parquet", schema, compression="zstd"
    )
    warning_writer = pq.ParquetWriter(
        settings.processed_dir / "xlam_warnings.parquet", warning_schema, compression="zstd"
    )
    counts: Counter[str] = Counter()
    rule_counts: Counter[str] = Counter()
    sensitive_tool_counts: Counter[str] = Counter()
    sensitive_parameter_counts: Counter[str] = Counter()
    suspected_false_positives: Counter[str] = Counter()
    batches: dict[str, list[dict[str, Any]]] = {"valid": [], "bad": [], "warning": []}

    def flush() -> None:
        for key, writer, target_schema in (
            ("valid", valid_writer, schema),
            ("bad", bad_writer, schema),
            ("warning", warning_writer, warning_schema),
        ):
            if batches[key]:
                writer.write_table(pa.Table.from_pylist(batches[key], schema=target_schema))
                batches[key].clear()

    try:
        for record in LocalSource(source_path, "xlam").records():
            counts["total"] += 1
            row_id = int(record["id"])
            parse_result = parse_rule.check(record)
            result = adapter.parse(record)
            if result.sample is None:
                counts["error"] += 1
                raw_errors = (parse_result.rule,) if not parse_result.passed else result.errors
                for rule in raw_errors:
                    rule_counts["ERROR:" + rule] += 1
                batches["bad"].append(
                    {
                        "id": row_id,
                        "payload": json.dumps(dict(record), ensure_ascii=False),
                        "feature": "",
                        "rules": json.dumps(raw_errors),
                        "category": None,
                        "exclude_from_mix": True,
                        "exclusion_reasons": json.dumps(["invalid_record"]),
                    }
                )
            else:
                sample = result.sample
                failures = [rule.check(sample) for rule in error_rules]
                warnings = [rule.check(sample) for rule in warning_rules]
                errors = [item.rule for item in failures if not item.passed]
                unsupported = "unsupported_type" in result.warnings
                if unsupported:
                    counts["out_of_scope"] += 1
                    rule_counts["OUT_OF_SCOPE:unsupported_type"] += 1
                    errors.append("out_of_scope:unsupported_type")
                for name in errors:
                    if not name.startswith("out_of_scope"):
                        rule_counts["ERROR:" + name] += 1
                infos = [rule.check(sample) for rule in info_rules]
                flags = [rule.check(sample) for rule in mix_rules]
                if result.dropped_unsupported_distractors:
                    batches["warning"].append(
                        {
                            "id": row_id,
                            "level": "INFO",
                            "rule": "dropped_unsupported_distractor",
                            "message": ", ".join(result.dropped_unsupported_distractors),
                        }
                    )
                    rule_counts["INFO:dropped_unsupported_distractor"] += 1
                    counts["dropped_unsupported_distractor_samples"] += 1
                for level, items in (("WARNING", warnings), ("INFO", infos), ("FLAG", flags)):
                    for item in items:
                        if not item.passed:
                            batches["warning"].append(
                                {"id": row_id, "level": level, "rule": item.rule, "message": item.message}
                            )
                            rule_counts[f"{level}:{item.rule}"] += 1
                for name in result.warnings:
                    if name != "unsupported_type":
                        batches["warning"].append(
                            {"id": row_id, "level": "WARNING", "rule": name, "message": "type conversion"}
                        )
                        rule_counts["WARNING:" + name] += 1
                category = categorize_sample(sample, categorizer).value
                exclusion_reasons = [item.rule for item in flags if not item.passed]
                exclude_from_mix = bool(exclusion_reasons)
                counts["exclude_from_mix"] += int(exclude_from_mix)
                counts["warning_samples"] += int(
                    any(not item.passed for item in warnings)
                    or any(name != "unsupported_type" for name in result.warnings)
                )
                feature = compute_features(sample)
                try:
                    query_tokens, total_tokens = count_qwen_tokens(sample, tokenizer)
                    feature = feature.model_copy(
                        update={"query_tokens": query_tokens, "qwen_tokens": total_tokens}
                    )
                    if not budget_rule.check_count(sample.sample_id, total_tokens).passed:
                        errors.append("token_budget")
                        rule_counts["ERROR:token_budget"] += 1
                except (TypeError, ValueError):
                    counts["token_count_failed"] += 1
                if errors and not unsupported:
                    counts["error"] += 1
                payload = {
                    "id": row_id,
                    "payload": sample.model_dump_json(
                        exclude={
                            "difficulty",
                            "expected_behavior",
                            "expected_reply_intent",
                            "ordered",
                            "forbidden_tools",
                            "runtime_context",
                        }
                    ),
                    "feature": feature.model_dump_json(),
                    "rules": json.dumps(errors),
                    "category": category,
                    "exclude_from_mix": exclude_from_mix,
                    "exclusion_reasons": json.dumps(exclusion_reasons),
                }
                if errors:
                    batches["bad"].append(payload)
                else:
                    counts["valid"] += 1
                    counts["valid_" + category] += 1
                    if "sensitive_credentials" in exclusion_reasons:
                        counts["sensitive_credentials_valid"] += 1
                        matches = sensitive_parameter_matches(
                            sample,
                            settings.sensitive_parameter_segments,
                            settings.sensitive_parameter_exact,
                            settings.sensitive_parameter_allowlist,
                        )
                        sensitive_tool_counts.update({tool for tool, _ in matches})
                        sensitive_parameter_counts.update({parameter for _, parameter in matches})
                        suspected_false_positives.update(
                            f"{tool}.{parameter}"
                            for tool, parameter in matches
                            if any(
                                part in parameter.lower()
                                for part in ("page", "cursor", "pagination", "next", "continuation")
                            )
                        )
                    batches["valid"].append(payload)
            if counts["total"] % 1000 == 0:
                flush()
        flush()
    finally:
        valid_writer.close()
        bad_writer.close()
        warning_writer.close()
    summary = {
        "counts": dict(counts),
        "rules": dict(rule_counts),
        "tokenizer": {"repo_id": loaded.repo_id, "source": loaded.source},
        "categorizer": categorizer.name,
        "max_calls": settings.max_calls,
        "max_sample_tokens": settings.max_sample_tokens,
        "sensitive_credentials": {
            "valid_samples": counts["sensitive_credentials_valid"],
            "top_tools": sensitive_tool_counts.most_common(10),
            "matched_parameter_names": sensitive_parameter_counts.most_common(),
            "suspected_false_positives": suspected_false_positives.most_common(),
        },
    }
    # Provenance cho báo cáo EDA: nguồn tokenizer và bộ phân loại không suy ra được từ Parquet.
    (settings.processed_dir / "xlam_summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )
    return summary
