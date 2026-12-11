"""Entrypoint của bản release kịch bản và báo cáo duyệt."""

import json
from collections import defaultdict
from pathlib import Path

import pyarrow.parquet as pq  # type: ignore[import-untyped]
import yaml

from cinezo_data.adapters import ScenarioAdapter
from cinezo_data.analysis import count_qwen_tokens, load_qwen_tokenizer
from cinezo_data.config import MODULE_ROOT, Settings
from cinezo_data.models import Sample, Split, ToolCatalogue
from cinezo_data.quality import TokenBudget
from cinezo_data.release import ReleaseManifest, SourceInfo, build_release
from cinezo_data.scenarios import ScenarioSpec, load_scenarios, validate_scenarios
from cinezo_data.split import GroupAwareSplit, hold_out_benchmark, normalize_query

RELEASE_VERSION = "agent-dataset-v0.1.0-rc1"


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
        "# Duyệt kịch bản tiếng Việt RC1",
        "",
        f"Ngày tham chiếu {manifest.reference_date} theo lịch Asia/Ho_Chi_Minh. Seed {manifest.seed}.",
        "",
        "## Kịch bản",
        "",
        "| ID | Agent | Category | Độ khó | Hành vi | Tool kỳ vọng | Split |",
        "|---|---|---|---|---|---|---|",
    ]
    examples = ["## Câu hỏi và lời gọi kỳ vọng", ""]
    for spec in specs:
        rows = by_id[spec.scenario_id]
        tools = ", ".join(call.name for call in spec.expected_calls.calls) or "—"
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
        "| Agent | Category | Split | Kịch bản | Mẫu |",
        "|---|---|---|---:|---:|",
    ]
    for key, counts in manifest.groups.items():
        agent, category, split = key.split("/")
        stats.append(f"| {agent} | {category} | {split} | {counts['scenarios']} | {counts['samples']} |")
    stats += [
        "",
        "| Split | Tổng mẫu | Token nhỏ nhất | p50 | p95 | Lớn nhất |",
        "|---|---:|---:|---:|---:|---:|",
    ]
    for split, values in sorted(by_split.items()):
        ordered = sorted(values)
        p50, p95 = (ordered[int((len(ordered) - 1) * p)] for p in (0.5, 0.95))
        stats.append(f"| {split} | {len(ordered)} | {ordered[0]} | {p50} | {p95} | {ordered[-1]} |")
    decisions = [
        "## Điểm cần duyệt",
        "",
        "- Xác nhận dữ liệu fixture cho ID rạp, phim, suất, ghế và combo trước khi đánh giá với backend.",
        "- Chốt giờ bắt đầu buổi tối (tạm dùng 18:00), cuối tuần và giờ hiện tại giả lập.",
        "- Catalogue chưa có bộ lọc giờ, thao tác chọn ghế liền kề hay đối tượng tham chiếu tool trước. "
        "Các ca nhiều bước dùng ID fixture hoặc đối chiếu kết quả trả về.",
        "- Duyệt nguồn chính sách hoàn vé, độ tuổi và đồ ăn trước khi chấm nội dung câu trả lời.",
        "- Xác nhận cách quy thuộc doanh thu cho mã khuyến mãi. Dự báo chỉ kiểm lựa chọn tool ML trong RC1.",
        "- Với seed hiện tại, validation chỉ có nhóm clarify. Cần thêm kịch bản trước khi dùng tập này "
        "để đo đủ hành vi.",
    ]
    path.write_text("\n".join([*header, "", *examples, *stats, "", *decisions]) + "\n", encoding="utf-8")


def build_scenario_release(settings: Settings | None = None) -> ReleaseManifest:
    settings = settings or Settings()
    catalogue = ToolCatalogue.model_validate(
        yaml.safe_load((settings.contracts_dir / "tools.yaml").read_text(encoding="utf-8"))
    )
    schema = json.loads((settings.contracts_dir / "sample.schema.json").read_text(encoding="utf-8"))
    specs = sorted(load_scenarios(settings.scenarios_dir), key=lambda spec: spec.scenario_id)
    if not specs:
        raise ValueError("no scenarios found")
    validate_scenarios(specs, catalogue, settings)
    adapter = ScenarioAdapter(tuple(catalogue.tools), settings)
    samples = tuple(sample for spec in specs for sample in adapter.expand(spec))
    loaded = load_qwen_tokenizer(settings.qwen_tokenizer, allow_fallback=False)
    budget = TokenBudget(settings.max_sample_tokens)
    seen: dict[str, str] = {}
    tokens: dict[str, int] = {}
    for sample in samples:
        query = normalize_query(sample.messages[-1].content)
        if query in seen:
            raise ValueError(f"duplicate query: {sample.sample_id} and {seen[query]}")
        seen[query] = sample.sample_id
        _, total = count_qwen_tokens(sample, loaded.tokenizer)
        if not budget.check_count(sample.sample_id, total).passed:
            raise ValueError(f"token budget exceeded: {sample.sample_id} ({total})")
        tokens[sample.sample_id] = total
    forced = frozenset(spec.scenario_id for spec in specs if spec.category == "security")
    holdout = hold_out_benchmark(
        samples, settings.benchmark_fraction, settings.seed, forced_scenario_ids=forced
    )
    ratios = {
        Split.TRAIN: settings.train_ratio,
        Split.VALIDATION: settings.validation_ratio,
        Split.TEST: settings.test_ratio,
    }
    splits = GroupAwareSplit().split(holdout.remaining, ratios, settings.seed)
    raw = settings.raw_dir / "xlam/xlam.parquet"
    metadata = (pq.read_metadata(raw).metadata or {}) if raw.is_file() else {}
    revision = settings.xlam_revision or metadata.get(b"cinezo_source_revision", b"").decode()
    if not revision:
        raise ValueError("xLAM revision is required for release provenance")
    sources = [
        SourceInfo(name="cinezo_scenario", revision=None, record_count=len(samples)),
        SourceInfo(name=settings.xlam_repo_id, revision=revision, record_count=0),
    ]
    manifest = build_release(
        holdout,
        splits,
        RELEASE_VERSION,
        sources,
        catalogue.version,
        settings.releases_dir,
        reference_date=settings.reference_date,
        seed=settings.seed,
        near_duplicate_threshold=settings.near_duplicate_threshold,
        schema=schema,
    )
    write_review(
        specs,
        (*splits.train, *splits.validation, *splits.test, *holdout.benchmark),
        tokens,
        manifest,
        MODULE_ROOT / "reports/scenario_review.md",
    )
    return manifest


if __name__ == "__main__":
    print(build_scenario_release().model_dump_json(indent=2))
