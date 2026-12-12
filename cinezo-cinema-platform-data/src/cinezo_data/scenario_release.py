"""Entrypoint của bản release kịch bản và báo cáo duyệt."""

import json
import sys
from collections import defaultdict
from pathlib import Path

import pyarrow.parquet as pq  # type: ignore[import-untyped]
import yaml
from jsonschema import Draft202012Validator, FormatChecker  # type: ignore[import-untyped]

from cinezo_data.adapters import ScenarioAdapter
from cinezo_data.analysis import count_qwen_tokens, load_qwen_tokenizer
from cinezo_data.benchmark_labels import LabelDecision, label_entries, load_slots, write_label_report
from cinezo_data.call_dependencies import annotate_sample
from cinezo_data.config import MODULE_ROOT, Settings
from cinezo_data.demo_catalog import DemoCatalog
from cinezo_data.freeform import FreeformAdapter, load_freeform, write_mapping_report
from cinezo_data.freeform_labels import label_explicit_freeform, load_explicit_labels
from cinezo_data.handwritten import (
    read_handwritten,
    validate_handwritten,
    write_handwritten_report,
)
from cinezo_data.models import (
    Agent,
    AuthorizationContext,
    DataOrigin,
    Message,
    Role,
    Sample,
    Split,
    ToolCall,
    ToolCatalogue,
    validate_call_scope,
)
from cinezo_data.paraphrase import (
    PROMPT_VERSION,
    StaticFileParaphraseProvider,
    clone_static_paraphrase,
    validate_static_records,
)
from cinezo_data.quality import NoEntityIdInQuery, TokenBudget, assert_suffix_diversity, suffix_distribution
from cinezo_data.release import ReleaseManifest, SourceInfo, build_release
from cinezo_data.release_guard import (
    validate_business_dates,
    validate_business_train_cap,
    validate_origin_and_mix,
    validate_reply_coverage,
)
from cinezo_data.reply_intents import (
    annotate_reply_semantics,
    assert_known_intents,
    load_reply_intents,
    singleton_intents,
)
from cinezo_data.resolution import resolve_business_calls, resolve_customer_calls
from cinezo_data.runtime_context import SYSTEM_PROMPT_VERSION, attach_runtime_context, load_system_prompts
from cinezo_data.scenarios import ScenarioSpec, load_scenarios, validate_scenarios
from cinezo_data.split import (
    BenchmarkHoldout,
    GroupAwareSplit,
    SplitResult,
    assert_no_leakage,
    hold_out_benchmark,
)
from cinezo_data.train_mix import mix_train


def write_review(
    specs: list[ScenarioSpec],
    samples: tuple[Sample, ...],
    tokens: dict[str, int],
    manifest: ReleaseManifest,
    path: Path,
) -> None:
    by_id: dict[str, list[Sample]] = defaultdict(list)
    by_split: dict[str, list[int]] = defaultdict(list)
    for sample in samples:
        by_id[sample.scenario_id].append(sample)
        by_split[str(sample.split)].append(tokens[sample.sample_id])
    header = [
        f"# Duyệt kịch bản tiếng Việt {manifest.dataset_version}",
        "",
        f"Ngày tham chiếu {manifest.reference_now.isoformat()} (Asia/Ho_Chi_Minh). Seed {manifest.seed}.",
        "",
        "## Kịch bản",
        "",
        "| ID | Agent | Category | Độ khó | Hành vi | Tool kỳ vọng | Split |",
        "|---|---|---|---|---|---|---|",
    ]
    examples = ["## Câu hỏi và lời gọi kỳ vọng", ""]
    for spec in specs:
        rows = by_id[spec.scenario_id]
        tools = ", ".join(call.name for call in rows[0].expected_calls) or "—"
        header.append(
            f"| `{spec.scenario_id}` | {spec.agent} | {spec.category} | {spec.difficulty} "
            f"| {spec.expected_behavior} | {tools} | {rows[0].split} |"
        )
        examples.extend([f"### `{spec.scenario_id}`", "", spec.description, ""])
        if spec.notes:
            examples.extend([spec.notes, ""])
        if spec.expected_reply_intent:
            examples.extend([f"Intent kỳ vọng `{spec.expected_reply_intent}`.", ""])
        if spec.forbidden_tools:
            examples.extend(["Tool cấm " + ", ".join(f"`{tool}`" for tool in spec.forbidden_tools) + ".", ""])
        picked = [rows[0], rows[len(rows) // 2], rows[-1]]
        for sample in picked:
            calls = [call.model_dump(mode="json") for call in sample.expected_calls]
            examples.append(f"- {sample.messages[-1].content} → `{json.dumps(calls, ensure_ascii=False)}`")
        examples.append("")

    stats = [
        "## Phân bố và token Qwen",
        "",
        "| Agent | Category | Split | Nguồn | Kịch bản | Mẫu |",
        "|---|---|---|---|---:|---:|",
    ]
    for key, counts in manifest.origin_groups.items():
        agent, category, split, origin = key.split("/")
        stats.append(
            f"| {agent} | {category} | {split} | {origin} | {counts['scenarios']} | {counts['samples']} |"
        )
    stats += [
        "",
        "| Split | Tổng mẫu | Token nhỏ nhất | p50 | p95 | Lớn nhất |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for split, values in sorted(by_split.items()):
        ordered = sorted(values)
        p50, p95 = (ordered[int((len(ordered) - 1) * p)] for p in (0.5, 0.95))
        stats.append(f"| {split} | {len(ordered)} | {ordered[0]} | {p50} | {p95} | {ordered[-1]} |")
    stats += [
        "",
        "## Cụm ba từ cuối",
        "",
        "| Agent | Cụm chuẩn hóa | Số mẫu | Tỷ lệ |",
        "|---|---|---:|---:|",
    ]
    for agent, (total, counts) in sorted(suffix_distribution(samples).items()):
        for suffix, count in counts.most_common(5):
            stats.append(f"| {agent} | {suffix} | {count} | {count / total:.2%} |")
    decisions = [
        "## Điểm cần duyệt",
        "",
        "- Ground truth dùng catalogue version hóa. Cần nạp SQL demo trước khi đối chiếu backend thật.",
        "- Giờ buổi tối và các mốc tương đối theo ADR 0009.",
        "- Catalogue chưa có bộ lọc giờ, thao tác chọn ghế liền kề hay đối tượng tham chiếu tool trước. "
        "Các ca nhiều bước dùng ID fixture hoặc đối chiếu kết quả trả về.",
        "- Duyệt nguồn chính sách hoàn vé, độ tuổi và đồ ăn trước khi chấm nội dung câu trả lời.",
        "- Xác nhận cách quy thuộc doanh thu cho mã khuyến mãi. Dự báo chỉ kiểm lựa chọn tool ML trong RC1.",
        "- Kiểm tra độ phủ sau khi bổ sung câu viết tay hoặc cache paraphrase để đo đủ hành vi.",
    ]
    path.write_text("\n".join([*header, "", *examples, *stats, "", *decisions]) + "\n", encoding="utf-8")


def _labeled_sample(
    id: str,
    agent: str,
    category: str,
    origin: DataOrigin,
    question: str,
    role: str,
    cinema_id: int | None,
    behavior: str,
    intent: str | None,
    calls: tuple[ToolCall, ...],
    catalogue: ToolCatalogue,
    *,
    alternatives: tuple[tuple[ToolCall, ...], ...] = (),
    forbidden: tuple[str, ...] = (),
    difficulty: str = "easy",
) -> Sample:
    names = {call.name for seq in (calls, *alternatives) for call in seq}
    tools = tuple(tool for tool in catalogue.tools if tool.agent == agent)
    return Sample.model_validate(
        {
            "sample_id": f"{id}.001",
            "scenario_id": id,
            "agent": Agent(agent),
            "category": category,
            "data_origin": origin,
            "language": "vi",
            "messages": (Message(role="user", content=question),),
            "tools": tools,
            "expected_calls": calls,
            "alternative_calls": alternatives,
            "authorization_context": AuthorizationContext(
                role=Role(role), branch_ids=(cinema_id,) if cinema_id else ()
            ),
            "n_distractor_tools": len(tools) - len(names),
            "expected_behavior": behavior,
            "expected_reply_intent": intent,
            "ordered": len(calls) > 1,
            "forbidden_tools": forbidden,
            "difficulty": difficulty,
        }
    )


def _with_resolution(sample: Sample, demo: DemoCatalog) -> Sample:
    def resolve(calls: tuple[ToolCall, ...]) -> tuple[ToolCall, ...]:
        if sample.agent == Agent.CUSTOMER:
            return resolve_customer_calls(calls, demo)
        role = sample.authorization_context.role if sample.authorization_context else ""
        return resolve_business_calls(calls, role)

    expected = resolve(sample.expected_calls)
    alternatives = tuple(resolve(calls) for calls in sample.alternative_calls)
    called = {call.name for calls in (expected, *alternatives) for call in calls}
    return sample.model_copy(
        update={
            "n_distractor_tools": sum(tool.name not in called for tool in sample.tools),
            "expected_calls": expected,
            "alternative_calls": alternatives,
            "ordered": bool(sample.ordered) or len(expected) > 1,
        }
    )


def build_scenario_release(settings: Settings | None = None) -> ReleaseManifest:
    settings = settings or Settings()
    catalogue = ToolCatalogue.model_validate(
        yaml.safe_load((settings.contracts_dir / "tools.yaml").read_text(encoding="utf-8"))
    )
    schema = json.loads((settings.contracts_dir / "sample.schema.json").read_text(encoding="utf-8"))
    specs = sorted(load_scenarios(settings.scenarios_dir), key=lambda spec: spec.scenario_id)
    if not specs:
        raise ValueError("no scenarios found")
    demo = DemoCatalog.load(MODULE_ROOT / "demo/catalog" / settings.catalog_version)
    validate_scenarios(specs, catalogue, settings)
    adapter = ScenarioAdapter(tuple(catalogue.tools), settings)
    samples = tuple(_with_resolution(sample, demo) for spec in specs for sample in adapter.expand(spec))
    source = settings.scenarios_dir / "freeform/llm_freeform_v1.yaml"
    freeform_adapter = FreeformAdapter(catalogue, demo)
    mappings = tuple(freeform_adapter.adapt(row) for row in load_freeform(source))
    freeform = tuple(
        _labeled_sample(
            item.source.id,
            item.source.agent,
            "clarify" if item.behavior_override == "clarify" else item.source.category,
            DataOrigin.LLM_FREEFORM,
            item.question,
            item.source.role,
            item.cinema_id,
            item.behavior_override or item.source.behavior,
            item.reply_intent,
            item.calls,
            catalogue,
            forbidden=item.forbidden_tools,
            difficulty=item.source.difficulty,
        )
        for item in mappings
        if item.needs_review is None
    )
    legacy_handwritten = validate_handwritten(
        read_handwritten(settings.scenarios_dir / "handwritten"), catalogue, demo
    )
    # The old hw_* fixtures were drafted by an agent, not written by a user.
    legacy_freeform = tuple(
        _labeled_sample(
            item.id,
            item.agent,
            item.category,
            DataOrigin.LLM_FREEFORM,
            item.question,
            item.auth_context.role,
            item.auth_context.cinema_id,
            item.expected_behavior,
            item.reply_intent,
            item.expected_calls,
            catalogue,
            alternatives=item.alternative_calls,
        ).model_copy(update={"split": Split.BENCHMARK})
        for item in legacy_handwritten
    )
    human_decisions = label_entries(
        load_slots(settings.scenarios_dir / "handwritten/human_written.yaml"),
        source="handwritten",
        catalogue=catalogue,
    )
    freeform_decisions = label_explicit_freeform(
        load_slots(settings.scenarios_dir / "freeform/freeform_benchmark.yaml"),
        load_explicit_labels(settings.scenarios_dir / "freeform/freeform_benchmark_labels.yaml"),
        demo,
        catalogue,
        settings.reference_now,
        settings.report_data_start,
    )
    for item in freeform_decisions:
        if item.needs_review is not None:
            print(f"freeform excluded {item.identifier}: {item.needs_review}", file=sys.stderr)
    reports = MODULE_ROOT / "reports"
    write_label_report(human_decisions, reports / "human_written_labels.md", "Nhãn câu người dùng viết")
    write_label_report(freeform_decisions, reports / "freeform_benchmark_labels.md", "Nhãn freeform (LLM)")

    def labeled_benchmark(decisions: tuple[LabelDecision, ...], origin: DataOrigin) -> tuple[Sample, ...]:
        return tuple(
            _labeled_sample(
                item.identifier,
                item.agent,
                item.category,
                origin,
                item.question,
                item.role,
                item.cinema_id,
                item.expected_behavior,
                item.expected_reply_intent,
                item.expected_calls,
                catalogue,
                alternatives=item.alternative_calls,
                forbidden=item.forbidden_tools,
            ).model_copy(update={"split": Split.BENCHMARK})
            for item in decisions
            if item.needs_review is None
        )

    human_samples = labeled_benchmark(human_decisions, DataOrigin.HUMAN_WRITTEN)
    freeform_benchmark = labeled_benchmark(freeform_decisions, DataOrigin.LLM_FREEFORM)
    freeform = tuple(_with_resolution(row, demo) for row in freeform)
    human_samples = tuple(_with_resolution(row, demo) for row in human_samples)
    legacy_freeform = tuple(_with_resolution(row, demo) for row in legacy_freeform)
    freeform_benchmark = tuple(_with_resolution(row, demo) for row in freeform_benchmark)
    fixed_split = {spec.scenario_id: spec.target_split for spec in specs if spec.target_split}
    fixed_rows = tuple(sample for sample in samples if sample.scenario_id in fixed_split)
    ordinary_rows = tuple(sample for sample in samples if sample.scenario_id not in fixed_split)
    forced = frozenset(
        sample.scenario_id for sample in (*ordinary_rows, *freeform) if sample.category == "security"
    )
    scenarios_out = hold_out_benchmark(
        ordinary_rows,
        settings.benchmark_fraction,
        settings.seed,
        forced_scenario_ids=forced,
        cover_strata=True,
    )
    free_security = tuple(
        row.model_copy(update={"split": Split.BENCHMARK}) for row in freeform if row.category == "security"
    )
    free_other = tuple(row for row in freeform if row.category != "security")
    free_out = hold_out_benchmark(
        free_other, settings.freeform_benchmark_fraction, settings.seed, cover_strata=True
    )
    holdout = BenchmarkHoldout(
        benchmark=(
            *scenarios_out.benchmark,
            *free_out.benchmark,
            *free_security,
            *legacy_freeform,
            *freeform_benchmark,
            *human_samples,
        ),
        remaining=(*scenarios_out.remaining, *free_out.remaining),
    )
    ratios = {
        Split.TRAIN: settings.train_ratio,
        Split.VALIDATION: settings.validation_ratio,
        Split.TEST: settings.test_ratio,
    }
    splits = GroupAwareSplit(stratified=True).split(holdout.remaining, ratios, settings.seed)
    splits = SplitResult(
        train=(
            *splits.train,
            *(
                row.model_copy(update={"split": Split.TRAIN})
                for row in fixed_rows
                if fixed_split[row.scenario_id] == "train"
            ),
        ),
        validation=(
            *splits.validation,
            *(
                row.model_copy(update={"split": Split.VALIDATION})
                for row in fixed_rows
                if fixed_split[row.scenario_id] == "validation"
            ),
        ),
        test=(
            *splits.test,
            *(
                row.model_copy(update={"split": Split.TEST})
                for row in fixed_rows
                if fixed_split[row.scenario_id] == "test"
            ),
        ),
    )
    held_out = tuple(
        row.messages[-1].content for row in (*holdout.benchmark, *splits.validation, *splits.test)
    )
    provider = StaticFileParaphraseProvider(settings.scenarios_dir / "paraphrases/paraphrases.jsonl")
    records, read_errors = provider.read()
    source_by_id = {
        row.sample_id: row for row in splits.train if row.data_origin == DataOrigin.CINEZO_SCENARIO
    }
    decisions = validate_static_records(
        records,
        source_by_id,
        held_out,
        settings,
        (
            *(item.title for item in demo.movie),
            *(item.name for item in demo.cinema),
            *(item.code for item in demo.voucher),
        ),
    )
    paraphrases = tuple(
        clone_static_paraphrase(source_by_id[item.record.source_sample_id], item.record)
        for item in decisions
        if item.reason is None and item.record is not None
    )
    para_report = [
        "# Duyệt paraphrase static",
        "",
        f"Nhận {len(paraphrases)}/{len(records)} dòng; lỗi đọc {len(read_errors)}.",
        "",
        "| ID | Kết quả | Lý do |",
        "|---|---|---|",
    ]
    para_report.extend(
        f"| `{item.identifier}` | {'nhận' if item.reason is None else 'loại'} | {item.reason or '—'} |"
        for item in decisions
    )
    para_report.extend(f"| dòng {line} | loại | {reason} |" for line, reason in read_errors)
    combined_train = (*splits.train, *paraphrases)
    mixture = mix_train(combined_train, settings)
    if any(
        abs(share - settings.train_template_share) > settings.train_mix_tolerance
        for share in mixture.template_share.values()
    ):
        raise ValueError(f"train template share outside tolerance: {mixture.template_share}")
    splits = SplitResult(train=mixture.rows, validation=splits.validation, test=splits.test)
    system_prompts = load_system_prompts(settings.contracts_dir)

    def with_context(rows: tuple[Sample, ...]) -> tuple[Sample, ...]:
        return tuple(attach_runtime_context(row, settings, system_prompts[row.agent]) for row in rows)

    splits = SplitResult(
        train=with_context(splits.train),
        validation=with_context(splits.validation),
        test=with_context(splits.test),
    )
    holdout = holdout.model_copy(update={"benchmark": with_context(holdout.benchmark)})
    dependency_review: list[str] = []

    def with_dependencies(rows: tuple[Sample, ...]) -> tuple[Sample, ...]:
        annotated = []
        for row in rows:
            sample, issues = annotate_sample(row, demo)
            sample = annotate_reply_semantics(sample, settings.contracts_dir)
            annotated.append(sample)
            dependency_review.extend(f"{row.sample_id}: {issue}" for issue in issues)
        return tuple(annotated)

    splits = SplitResult(
        train=with_dependencies(splits.train),
        validation=with_dependencies(splits.validation),
        test=with_dependencies(splits.test),
    )
    holdout = holdout.model_copy(update={"benchmark": with_dependencies(holdout.benchmark)})
    assigned = (*splits.train, *splits.validation, *splits.test, *holdout.benchmark)
    validate_business_dates(assigned, settings.reference_date)
    validate_origin_and_mix(assigned, settings.train_template_share, settings.train_mix_tolerance)
    validate_business_train_cap(assigned)
    validate_reply_coverage(assigned)
    assert_known_intents(assigned, load_reply_intents(settings.contracts_dir))
    assert_suffix_diversity(assigned)
    assert_no_leakage(holdout, splits, settings.near_duplicate_threshold)
    validators = {
        tool.name: Draft202012Validator(tool.parameters, format_checker=FormatChecker())
        for tool in catalogue.tools
    }
    loaded = load_qwen_tokenizer(settings.qwen_tokenizer, allow_fallback=False)
    budget = TokenBudget(settings.max_sample_tokens)
    tokens: dict[str, int] = {}
    for sample in assigned:
        result = NoEntityIdInQuery().check(sample)
        if not result.passed:
            raise ValueError(f"{result.rule}: {sample.sample_id}: {result.message}")
        auth = sample.authorization_context
        cinema_id = auth.branch_ids[0] if auth and auth.branch_ids else None
        for calls in (sample.expected_calls, *sample.alternative_calls):
            demo.validate_calls(calls, cinema_id)
            for call in calls:
                validators[call.name].validate(call.arguments)
                if auth is not None:
                    validate_call_scope(call, auth.role, cinema_id)
        _, total = count_qwen_tokens(sample, loaded.tokenizer)
        if not budget.check_count(sample.sample_id, total).passed:
            raise ValueError(f"token budget exceeded: {sample.sample_id} ({total})")
        tokens[sample.sample_id] = total
    raw = settings.raw_dir / "xlam/xlam.parquet"
    metadata = (pq.read_metadata(raw).metadata or {}) if raw.is_file() else {}
    revision = settings.xlam_revision or metadata.get(b"cinezo_source_revision", b"").decode()
    if not revision:
        raise ValueError("xLAM revision is required for release provenance")
    sources = [
        SourceInfo(
            name=origin.value, revision=None, record_count=sum(row.data_origin == origin for row in assigned)
        )
        for origin in (
            DataOrigin.CINEZO_SCENARIO,
            DataOrigin.LLM_FREEFORM,
            DataOrigin.HUMAN_WRITTEN,
            DataOrigin.CINEZO_PARAPHRASE,
        )
    ]
    sources.append(SourceInfo(name=settings.xlam_repo_id, revision=revision, record_count=0))
    strata = {(row.agent.value, row.category) for row in holdout.remaining}
    split_notes = tuple(
        f"{agent}/{category}: validation unavailable; test takes priority for small strata"
        for agent, category in sorted(strata)
        if not any(row.agent.value == agent and row.category == category for row in splits.validation)
    )
    manifest = build_release(
        holdout,
        splits,
        settings.release_version,
        sources,
        catalogue.version,
        settings.releases_dir,
        reference_now=settings.reference_now,
        seed=settings.seed,
        catalog_version=demo.version,
        catalog_sha256=demo.sha256,
        paraphrase_prompt_version=PROMPT_VERSION,
        system_prompt_version=SYSTEM_PROMPT_VERSION,
        ratios={
            **{split.value: value for split, value in ratios.items()},
            "scenario_benchmark": settings.benchmark_fraction,
            "freeform_benchmark": settings.freeform_benchmark_fraction,
            "train_template_target": settings.train_template_share,
        },
        train_mix=mixture.template_share,
        warnings=(*mixture.warnings, *split_notes),
        near_duplicate_threshold=settings.near_duplicate_threshold,
        schema=schema,
    )
    reports = MODULE_ROOT / "reports"
    (reports / "call_dependency_review.md").write_text(
        "# Lời gọi cần duyệt phụ thuộc\n\n"
        + "\n".join(f"- `{issue}`" for issue in sorted(set(dependency_review)))
        + "\n",
        encoding="utf-8",
    )
    write_review(specs, assigned, tokens, manifest, reports / "scenario_review.md")
    write_mapping_report(mappings, reports / "llm_freeform_v1_mapping.md")
    write_handwritten_report(legacy_handwritten, reports / "handwritten_review.md")
    (reports / "paraphrase_review.md").write_text("\n".join(para_report) + "\n", encoding="utf-8")
    singletons = singleton_intents(assigned)
    (reports / "reply_intent_singletons.md").write_text(
        "\n".join(
            [
                "# Intent chỉ có 1 mẫu",
                "",
                "Ứng viên gộp; chưa gộp tự động. Taxonomy: `contracts/reply_intents.yaml`.",
                "",
                "| Intent | Mẫu |",
                "|---|---|",
                *(f"| `{intent}` | `{sample_id}` |" for intent, sample_id in singletons.items()),
            ]
        )
        + "\n",
        encoding="utf-8",
    )
    return manifest


if __name__ == "__main__":
    print(build_scenario_release().model_dump_json(indent=2))
