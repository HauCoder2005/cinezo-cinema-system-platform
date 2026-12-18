"""Build the dated RC8 correction from the immutable RC7 release."""

import copy
import json
from collections import Counter
from datetime import date, datetime
from pathlib import Path
from typing import Any

import yaml

from cinezo_data.analysis import load_qwen_tokenizer
from cinezo_data.config import MODULE_ROOT, Settings
from cinezo_data.models import Agent, DataOrigin, Sample, Split, ToolCatalogue
from cinezo_data.release import SourceInfo, build_release
from cinezo_data.release_guard import (
    validate_business_dates,
    validate_business_train_cap,
    validate_origin_and_mix,
    validate_reply_coverage,
)
from cinezo_data.sft_export import export_sft
from cinezo_data.split import BenchmarkHoldout, SplitResult

_OLD = "agent-dataset-v0.1.0-rc7"
_NEW = "agent-dataset-v0.1.0-rc8"
_DATE = date(2026, 12, 14)


def _rows(root: Path) -> list[dict[str, Any]]:
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    return [
        json.loads(line)
        for entry in manifest["files"]
        for line in (root / entry["path"]).read_text(encoding="utf-8").splitlines()
    ]


def _call(name: str, arguments: dict[str, Any], number: int) -> dict[str, Any]:
    return {"name": name, "arguments": arguments, "id": f"c{number}", "depends_on": []}


def _add(
    rows: list[dict[str, Any]],
    seeds: dict[str, dict[str, Any]],
    *,
    scenario: str,
    query: str,
    role: str,
    split: str,
    number: int,
    calls: list[dict[str, Any]] | None = None,
) -> None:
    row = copy.deepcopy(seeds[role])
    row.update(
        sample_id=f"{scenario}.{number:03d}",
        scenario_id=scenario,
        split=split,
        category="clarify" if calls is None else "multi_tool" if len(calls) > 1 else "distractor",
        data_origin="cinezo_scenario" if split == "validation" or number % 4 == 0 else "cinezo_paraphrase",
        expected_behavior="clarify" if calls is None else "tool_calls",
        expected_reply_intent="ask_metric" if calls is None else None,
        expected_calls=calls or [],
        alternative_calls=[],
        missing_slots=["metric"] if calls is None else None,
        refuse_reason=None,
        forbidden_tools=[],
        ordered=False,
        has_parallel_calls=bool(calls and len(calls) > 1),
    )
    row["messages"][1]["content"] = query
    rows.append(row)


def _augment(rows: list[dict[str, Any]]) -> None:
    seeds = {
        role: next(
            row
            for row in rows
            if row["agent"] == "business"
            and row["split"] == "train"
            and row["authorization_context"]["role"] == role
        )
        for role in ("MANAGER", "ADMIN")
    }
    periods = (("3–5/12", "2026-12-03", "2026-12-05"), ("7–9/12", "2026-12-07", "2026-12-09"))
    branch_stems = (
        "Tổng hợp hiệu quả kinh doanh của {branch} kỳ {period}.",
        "Cho tôi bức tranh hiệu suất toàn rạp {branch} trong {period}.",
        "Xếp hạng kết quả chi nhánh {branch} ở giai đoạn {period}.",
        "Đánh giá hoạt động chi nhánh {branch} từ {period}.",
        "Tôi cần hiệu quả của cả rạp {branch} kỳ {period}.",
        "Tra hiệu suất chi nhánh {branch}, phạm vi {period}.",
        "Cho số liệu hiệu quả toàn chi nhánh {branch} {period}.",
        "Báo kết quả vận hành rạp {branch} trong {period}.",
        "Soát hiệu quả kinh doanh rạp {branch} kỳ {period}.",
        "Tổng quan hiệu suất địa điểm {branch} ở {period}.",
        "Xem rạp {branch} hoạt động hiệu quả ra sao trong {period}.",
    )
    movie_stems = (
        "Top {limit} phim bán nhiều vé nhất ở {branch} kỳ {period}.",
        "Xếp {limit} phim theo lượng vé bán tại {branch} {period}.",
        "Phim nào dẫn đầu số vé ở {branch} trong {period}, lấy {limit} phim?",
        "Lấy {limit} phim doanh thu cao nhất của {branch} {period}.",
        "Xếp hạng doanh thu của {limit} phim tại {branch} kỳ {period}.",
        "Danh sách {limit} phim kiếm nhiều tiền nhất ở {branch} {period}.",
        "Top {limit} phim có tỷ lệ lấp đầy cao ở {branch} {period}.",
        "Xếp {limit} phim theo công suất ghế ở {branch} kỳ {period}.",
        "Phim nào kín chỗ nhất tại {branch} {period}, lấy {limit} phim?",
        "Cho hiệu suất bán vé của {limit} phim đứng đầu {branch} {period}.",
        "Bảng phim bán chạy ở {branch} kỳ {period}, giới hạn {limit}.",
    )
    for role in ("MANAGER", "ADMIN"):
        branch = "Quận 1" if role == "MANAGER" else "Bình Thạnh"
        branch_id = 1 if role == "MANAGER" else 5
        for stem_index, stem in enumerate(branch_stems):
            for period_index, (period, start, end) in enumerate(periods):
                number = stem_index * 2 + period_index + 1
                arguments = {"branch_id": branch_id, "start_date": start, "end_date": end}
                _add(
                    rows,
                    seeds,
                    scenario=f"rc8_branch_{role.lower()}",
                    role=role,
                    split="train",
                    number=number,
                    query=stem.format(branch=branch, period=period),
                    calls=[_call("get_branch_performance", arguments, 1)],
                )
        for stem_index, stem in enumerate(movie_stems):
            for period_index, (period, start, end) in enumerate(periods):
                number = stem_index * 2 + period_index + 1
                sort_by = (
                    "revenue"
                    if stem_index in (3, 4, 5)
                    else "occupancy"
                    if stem_index in (6, 7, 8)
                    else "tickets_sold"
                )
                limit = 5 if period_index == 0 else 10
                arguments = {
                    "branch_id": branch_id,
                    "start_date": start,
                    "end_date": end,
                    "sort_by": sort_by,
                    "limit": limit,
                }
                _add(
                    rows,
                    seeds,
                    scenario=f"rc8_movie_{role.lower()}",
                    role=role,
                    split="train",
                    number=number,
                    query=stem.format(branch=branch, period=period, limit=limit),
                    calls=[_call("get_movie_performance", arguments, 1)],
                )

    revenue_stems = (
        "Cho doanh thu của {branch} kỳ {period}.",
        "Báo số tiền bán vé tại {branch} trong {period}.",
        "Tổng thu vé {branch} từ {period} là bao nhiêu?",
        "Lấy báo cáo doanh thu {branch} giai đoạn {period}.",
        "Tính số thu của rạp {branch} cho {period}.",
        "Tôi cần tổng doanh thu ở {branch} kỳ {period}.",
        "Xem tiền vé thu được tại {branch} trong {period}.",
        "Trích báo cáo bán vé {branch} cho {period}.",
    )
    compare_stems = (
        "Doanh thu {branch} {period} tăng giảm bao nhiêu so với {previous}?",
        "So doanh thu {branch} kỳ {period} với {previous}.",
        "Đối chiếu tiền vé {branch} giữa {period} và {previous}.",
        "Chênh lệch doanh thu {branch} {period} so với {previous}?",
        "Kỳ {period} của {branch} thu thế nào so với {previous}?",
        "So sánh hai kỳ doanh thu {branch}: {period} và {previous}.",
        "Báo mức biến động số thu {branch} {period} so với {previous}.",
        "Doanh thu rạp {branch} thay đổi ra sao từ {previous} sang {period}?",
    )
    combined_stems = (
        "Đối chiếu doanh thu và lấp đầy {branch} kỳ {period}.",
        "Lấy cùng lúc số thu vé và tỷ lệ kín ghế của {branch} {period}.",
        "Báo cả tiền vé lẫn công suất ghế tại {branch} trong {period}.",
        "Cho hai chỉ số doanh thu, lấp đầy ở {branch} kỳ {period}.",
        "Tổng hợp doanh số và mức kín chỗ {branch} {period}.",
        "Đặt doanh thu cạnh tỷ lệ lấp đầy của {branch} trong {period}.",
        "Tôi cần doanh thu kèm công suất rạp {branch} kỳ {period}.",
        "Xem số tiền thu và phần ghế được lấp tại {branch} {period}.",
    )
    revenue_periods = (
        ("3–4/12", "1–2/12", "2026-12-03", "2026-12-04", "2026-12-01", "2026-12-02"),
        ("6–7/12", "4–5/12", "2026-12-06", "2026-12-07", "2026-12-04", "2026-12-05"),
        ("9–10/12", "7–8/12", "2026-12-09", "2026-12-10", "2026-12-07", "2026-12-08"),
    )
    for stem_index in range(8):
        for period_index, (period, previous, start, end, prior_start, prior_end) in enumerate(
            revenue_periods
        ):
            number = stem_index * 3 + period_index + 1
            role = "MANAGER" if number % 2 else "ADMIN"
            branch = "Quận 1" if role == "MANAGER" else "Gò Vấp"
            branch_id = 1 if role == "MANAGER" else 4
            common = {"branch_id": branch_id, "start_date": start, "end_date": end}
            one = [_call("get_revenue_report", common, 1)]
            comparison = [
                _call(
                    "compare_revenue_periods",
                    {
                        "branch_id": branch_id,
                        "first_start_date": prior_start,
                        "first_end_date": prior_end,
                        "second_start_date": start,
                        "second_end_date": end,
                    },
                    1,
                )
            ]
            both = [*one, _call("get_occupancy_report", common, 2)]
            for scenario, stem, calls in (
                ("rc8_single_revenue", revenue_stems[stem_index], one),
                ("rc8_compare_revenue", compare_stems[stem_index], comparison),
                ("rc8_revenue_occupancy", combined_stems[stem_index], both),
            ):
                _add(
                    rows,
                    seeds,
                    scenario=scenario,
                    role=role,
                    split="train",
                    number=number,
                    query=stem.format(branch=branch, period=period, previous=previous),
                    calls=calls,
                )

    vague_stems = (
        "Tình hình {branch} {period} thế nào?",
        "Báo cáo giúp tôi về {branch} {period}.",
        "Ở {branch} {period} có gì đáng chú ý?",
        "Cho biết rạp {branch} {period} ra sao.",
        "Cập nhật tình hình {branch} trong {period}.",
        "Rạp {branch} hoạt động thế nào ở {period}?",
        "Xem tình hình chung của {branch} kỳ {period}.",
        "Giúp tôi biết {branch} {period} ổn không.",
        "Có báo cáo nào về {branch} {period} không?",
        "Tóm tắt tình hình {branch} {period}.",
        "Cho tôi biết {branch} {period} thế nào.",
        "Báo một chút về {branch} {period}.",
        "Theo dõi tình hình rạp {branch} vào {period}.",
        "Tổng quan {branch} trong {period} ra sao?",
    )
    for role in ("MANAGER", "ADMIN"):
        branch = "Quận 1" if role == "MANAGER" else "Thủ Đức"
        for stem_index, stem in enumerate(vague_stems):
            for period_index, period in enumerate(("5/12", "8/12", "10/12")):
                _add(
                    rows,
                    seeds,
                    scenario=f"rc8_missing_metric_{role.lower()}",
                    role=role,
                    split="train",
                    number=stem_index * 3 + period_index + 1,
                    query=stem.format(branch=branch, period=period),
                )

    validation = (
        (
            "branch",
            "MANAGER",
            "Đánh giá kết quả cả chi nhánh Quận 1 trong 2–4/12.",
            [
                _call(
                    "get_branch_performance",
                    {"branch_id": 1, "start_date": "2026-12-02", "end_date": "2026-12-04"},
                    1,
                )
            ],
        ),
        (
            "branch",
            "ADMIN",
            "Hiệu quả rạp Gò Vấp từ 2 đến 4/12 ra sao?",
            [
                _call(
                    "get_branch_performance",
                    {"branch_id": 4, "start_date": "2026-12-02", "end_date": "2026-12-04"},
                    1,
                )
            ],
        ),
        (
            "movie",
            "MANAGER",
            "Xếp 7 phim theo tiền vé ở Quận 1 trong 2–4/12.",
            [
                _call(
                    "get_movie_performance",
                    {
                        "branch_id": 1,
                        "start_date": "2026-12-02",
                        "end_date": "2026-12-04",
                        "sort_by": "revenue",
                        "limit": 7,
                    },
                    1,
                )
            ],
        ),
        (
            "movie",
            "ADMIN",
            "Top 7 phim bán nhiều vé tại Gò Vấp giai đoạn 2–4/12.",
            [
                _call(
                    "get_movie_performance",
                    {
                        "branch_id": 4,
                        "start_date": "2026-12-02",
                        "end_date": "2026-12-04",
                        "sort_by": "tickets_sold",
                        "limit": 7,
                    },
                    1,
                )
            ],
        ),
        (
            "single",
            "MANAGER",
            "Tổng tiền vé Quận 1 từ 2 tới 4/12.",
            [
                _call(
                    "get_revenue_report",
                    {"branch_id": 1, "start_date": "2026-12-02", "end_date": "2026-12-04"},
                    1,
                )
            ],
        ),
        (
            "compare",
            "ADMIN",
            "So doanh thu Gò Vấp 3–4/12 với 1–2/12.",
            [
                _call(
                    "compare_revenue_periods",
                    {
                        "branch_id": 4,
                        "first_start_date": "2026-12-01",
                        "first_end_date": "2026-12-02",
                        "second_start_date": "2026-12-03",
                        "second_end_date": "2026-12-04",
                    },
                    1,
                )
            ],
        ),
        (
            "combined",
            "ADMIN",
            "Báo tiền vé cùng tỷ lệ ghế kín ở Gò Vấp 2–4/12.",
            [
                _call(
                    "get_revenue_report",
                    {"branch_id": 4, "start_date": "2026-12-02", "end_date": "2026-12-04"},
                    1,
                ),
                _call(
                    "get_occupancy_report",
                    {"branch_id": 4, "start_date": "2026-12-02", "end_date": "2026-12-04"},
                    2,
                ),
            ],
        ),
        ("metric", "MANAGER", "Tình hình chung Quận 1 ngày 4/12 thế nào?", None),
        ("metric", "ADMIN", "Báo cáo giúp tôi về Bình Thạnh ngày 4/12.", None),
    )
    for number, (kind, role, query, validation_calls) in enumerate(validation, 1):
        _add(
            rows,
            seeds,
            scenario=f"rc8_validation_{kind}_{number}",
            role=role,
            split="validation",
            number=1,
            query=query,
            calls=validation_calls,
        )


def _fix_labels(rows: list[dict[str, Any]]) -> list[str]:
    changed: list[str] = []
    for row in rows:
        if row["scenario_id"] == "biz_distractor_branch_not_movie" and row["split"] == "test":
            assert len(row["expected_calls"]) == 2
            row["expected_calls"] = [{**row["expected_calls"][1], "id": "c1"}]
            changed.append(row["sample_id"])
        if row["scenario_id"] == "cust_price_and_combo" and row["split"] in {"train", "validation"}:
            old_calls = row["expected_calls"]
            assert old_calls[0]["name"] == "search_cinemas"
            renamed = []
            for call in old_calls[1:]:
                renamed.append(
                    {
                        **call,
                        "id": f"c{int(call['id'][1:]) + 1}",
                        "depends_on": [
                            f"c{int(value[1:]) + 1}" if value != "c1" else value
                            for value in call["depends_on"]
                        ],
                    }
                )
            row["expected_calls"] = [
                old_calls[0],
                _call("search_movies", {"title": "Căn Bếp Lộn Xộn"}, 2),
                *renamed,
            ]
    return changed


def build_rc8(settings: Settings | None = None) -> dict[str, Any]:
    settings = settings or Settings()
    old_root = settings.releases_dir / _OLD
    old_manifest = json.loads((old_root / "manifest.json").read_text(encoding="utf-8"))
    old_rows = _rows(old_root)
    rows = copy.deepcopy(old_rows)
    changed = _fix_labels(rows)
    assert changed == [f"biz_distractor_branch_not_movie.{number:03d}" for number in range(1, 6)]
    _augment(rows)
    old_test = {row["sample_id"]: row for row in old_rows if row["split"] == "test"}
    for row in rows:
        if row["split"] == "test" and row["sample_id"] in old_test:
            before = copy.deepcopy(old_test[row["sample_id"]])
            after = copy.deepcopy(row)
            if row["sample_id"] in changed:
                before["expected_calls"] = after["expected_calls"]
            assert before == after, row["sample_id"]
    catalogue = ToolCatalogue.model_validate(
        yaml.safe_load((settings.contracts_dir / "tools.yaml").read_text(encoding="utf-8"))
    )
    full_tools = {tool.name: tool.model_dump(mode="json") for tool in catalogue.tools}
    for row in rows:
        row["tools"] = [full_tools[tool["name"]] for tool in row["tools"]]
    samples = [Sample.model_validate(row) for row in rows]
    assigned = tuple(samples)
    validate_business_dates(assigned, settings.reference_date)
    validate_reply_coverage(assigned)
    validate_business_train_cap(assigned)
    validate_origin_and_mix(assigned, settings.train_template_share, settings.train_mix_tolerance)
    business_train = [row for row in assigned if row.agent == Agent.BUSINESS and row.split == Split.TRAIN]
    tool_rows = [row for row in business_train if row.expected_calls]
    admin_share = sum(
        row.authorization_context is not None and row.authorization_context.role == "ADMIN"
        for row in tool_rows
    ) / len(tool_rows)
    if admin_share < 0.30:
        raise ValueError(f"business ADMIN tool share below 30%: {admin_share:.3%}")
    splits = SplitResult(
        train=tuple(row for row in samples if row.split == Split.TRAIN),
        validation=tuple(row for row in samples if row.split == Split.VALIDATION),
        test=tuple(row for row in samples if row.split == Split.TEST),
    )
    holdout = BenchmarkHoldout(
        benchmark=tuple(row for row in samples if row.split == Split.BENCHMARK), remaining=()
    )
    origin_counts = Counter(row.data_origin.value for row in samples)
    sources = tuple(
        SourceInfo.model_validate(
            {**source, "record_count": origin_counts.get(source["name"], source["record_count"])}
        )
        for source in old_manifest["sources"]
    )
    shares = {
        agent.value: sum(
            row.data_origin == DataOrigin.CINEZO_SCENARIO
            for row in samples
            if row.agent == agent and row.split == Split.TRAIN
        )
        / sum(row.agent == agent and row.split == Split.TRAIN for row in samples)
        for agent in (Agent.CUSTOMER, Agent.BUSINESS)
    }
    schema = json.loads((settings.contracts_dir / "sample.schema.json").read_text(encoding="utf-8"))
    manifest = build_release(
        holdout,
        splits,
        _NEW,
        sources,
        old_manifest["tools_version"],
        settings.releases_dir,
        reference_now=datetime.fromisoformat(old_manifest["reference_now"]),
        catalog_version=old_manifest["catalog_version"],
        catalog_sha256=old_manifest["catalog_sha256"],
        paraphrase_prompt_version=old_manifest["paraphrase_prompt_version"],
        system_prompt_version=old_manifest["system_prompt_version"],
        ratios=old_manifest["ratios"],
        train_mix=shares,
        warnings=(*old_manifest["warnings"], "RC8 curated first-turn corrections from RC7"),
        seed=old_manifest["seed"],
        near_duplicate_threshold=settings.near_duplicate_threshold,
        schema=schema,
    )
    old_review = (MODULE_ROOT / "reports/call_dependency_review.md").read_text(encoding="utf-8")
    new_review_path = MODULE_ROOT / "reports/2026-12-14-call-dependency-review.md"
    new_review_path.write_text(
        "\n".join(
            line
            for line in old_review.splitlines()
            if not any(f"`{sample_id}:" in line for sample_id in changed)
        )
        + "\n",
        encoding="utf-8",
    )
    tokenizer = load_qwen_tokenizer(settings.qwen_tokenizer, allow_fallback=False)
    exported = export_sft(
        settings.releases_dir / _NEW,
        new_review_path,
        MODULE_ROOT / "datasets/training",
        MODULE_ROOT / "reports/2026-12-14-rc8-first-turn-export.md",
        tokenizer=tokenizer.tokenizer,
        tokenizer_name=settings.qwen_tokenizer,
        export_date=_DATE,
    )
    return {
        "release": manifest.dataset_version,
        "counts": exported["counts"],
        "changed_test_labels": changed,
        "business_admin_tool_share": admin_share,
        "template_share": shares,
    }


def main() -> None:
    print(json.dumps(build_rc8(), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
