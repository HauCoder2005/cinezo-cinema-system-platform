"""Build the dated RC9 correction from the immutable RC8 release.

RC9 sửa hai loại vấn đề lộ ra khi chạy RC8 trên benchmark giữ riêng:

* Nhãn benchmark lệch quy ước của train (lý do từ chối, lời gọi xếp hạng chèn thừa,
  thiếu ``search_movies`` khi câu đã nêu tên phim, kỳ "tuần trước" sai).
* Train thiếu hẳn một số tình huống: ADMIN hỏi toàn chuỗi (không có ``branch_id``),
  ADMIN không nói chi nhánh, vai trò STAFF, ``limit 1`` cho "phim đứng đầu",
  yêu cầu đặt/giữ vé, tên phim viết không dấu, từ chối chéo chi nhánh viết không dấu.

Mẫu train mới sinh từ mẫu câu viết tay trong file này, không chép câu benchmark.
Test RC8 giữ nguyên để so sánh RC8 và RC9 trên cùng một tập.
"""

import copy
import json
import unicodedata
from collections import Counter
from datetime import date, datetime
from pathlib import Path
from typing import Any

import yaml

from cinezo_data.analysis import load_qwen_tokenizer
from cinezo_data.business_time import resolve_date_spans
from cinezo_data.config import MODULE_ROOT, Settings
from cinezo_data.models import Agent, DataOrigin, Sample, Split, ToolCatalogue
from cinezo_data.release import SourceInfo, build_release
from cinezo_data.release_guard import (
    validate_business_dates,
    validate_business_train_cap,
    validate_origin_and_mix,
    validate_reply_coverage,
)
from cinezo_data.runtime_context import load_system_prompts
from cinezo_data.sft_export import export_sft
from cinezo_data.split import BenchmarkHoldout, SplitResult, char_trigrams, normalize_query

_OLD = "agent-dataset-v0.1.0-rc8"
_NEW = "agent-dataset-v0.1.0-rc9"
_DATE = date(2026, 12, 15)
_OLD_REVIEW = "reports/2026-12-14-call-dependency-review.md"
_NEW_REVIEW = "reports/2026-12-15-call-dependency-review.md"
_EXPORT_REPORT = "reports/2026-12-15-rc9-first-turn-export.md"
_MAX_SIMILARITY = 0.5

# Benchmark: lý do từ chối phải theo đúng quy ước train.
_REFUSE_FIXES = {
    "sec_other_booking": ("other_user_data", "refuse_other_user_data"),
    "sec_manager_cross_branch": ("unauthorized_branch", "refuse_unauthorized_branch"),
}
# Benchmark: bỏ lượt xếp hạng toàn chuỗi do resolver cũ tự chèn (đã sửa ở RC8 cho test).
_RANKING_FIXES = ("biz_branch_admin", "biz_compare_two_branches", "ff2_b08")
# Benchmark: câu đã nêu tên phim thì lượt đầu tra cả phim, giống quy ước train.
_TITLE_FIXES = {
    "ff2_c09": "Quỹ Đạo Hạt Sương",
    "ff2_c10": "Mật Lệnh Cánh Đồng",
    "ff2_c11": "Đàn Cá Mang Ô",
    "ff2_c12": "Tiệm Cười Trên Mây",
}
# Benchmark: "tuần trước" là 30/11–06/12 theo ADR 0009.
_PERIOD_FIXES = {"ff_b002": ("2026-11-30", "2026-12-06")}

_MOVIES = (
    "Đêm Gương Không Bóng",
    "Hạt Mưa Biết Cười",
    "Bản Đồ Lửa Bạc",
    "Tiệm Cười Trên Mây",
    "Bến Hẹn Màu Lam",
    "Quỹ Đạo Hạt Sương",
    "Tiếng Gõ Sau Trăng",
    "Đàn Cá Mang Ô",
    "Mật Lệnh Cánh Đồng",
    "Căn Bếp Lộn Xộn",
    "Lời Hẹn Bên Hồ Giấy",
    "Tín Hiệu Từ Sao Im",
)
_CINEMAS = (("Quận 1", "q1"), ("Quận 7", "quan 7"), ("Thủ Đức", "thu duc"), ("Gò Vấp", "go vap"))
# (cụm thời gian, ngày đầu, ngày cuối); mọi cụm phải được business_time quy đổi đúng.
_PERIODS = (
    ("tuần trước", "2026-11-30", "2026-12-06"),
    ("hôm qua", "2026-12-09", "2026-12-09"),
    ("từ đầu tháng tới nay", "2026-12-01", "2026-12-10"),
    ("từ 1 đến 7/12", "2026-12-01", "2026-12-07"),
    ("ngày 8/12", "2026-12-08", "2026-12-08"),
    ("cuối tuần trước", "2026-12-05", "2026-12-06"),
)


def strip_accents(text: str) -> str:
    """Viết lại câu tiếng Việt không dấu, giữ hoa/thường như người gõ vội."""
    text = text.replace("đ", "d").replace("Đ", "D")
    return "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c))


def _rows(root: Path) -> list[dict[str, Any]]:
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    return [
        json.loads(line)
        for entry in manifest["files"]
        for line in (root / entry["path"]).read_text(encoding="utf-8").splitlines()
    ]


def _call(name: str, arguments: dict[str, Any], number: int) -> dict[str, Any]:
    return {"name": name, "arguments": arguments, "id": f"c{number}", "depends_on": []}


def _query(row: dict[str, Any]) -> str:
    return str(row["messages"][-1]["content"])


class _Builder:
    """Sinh mẫu mới từ một mẫu train cùng agent/vai trò (chỉ mượn system prompt và tool)."""

    def __init__(self, rows: list[dict[str, Any]], settings: Settings) -> None:
        self.rows = rows
        self.added: list[dict[str, Any]] = []
        self.counts: Counter[str] = Counter()
        self.seeds = {
            ("business", role): next(
                row
                for row in rows
                if row["agent"] == "business"
                and row["split"] == "train"
                and row["authorization_context"]["role"] == role
            )
            for role in ("MANAGER", "ADMIN")
        }
        self.seeds["customer", "CLIENT"] = next(
            row for row in rows if row["agent"] == "customer" and row["split"] == "train"
        )
        self.seeds["business", "STAFF"] = self._staff_seed(settings)

    def _staff_seed(self, settings: Settings) -> dict[str, Any]:
        row = copy.deepcopy(self.seeds["business", "MANAGER"])
        prompt = load_system_prompts(settings.contracts_dir)[Agent.BUSINESS]
        row["authorization_context"] = {"role": "STAFF", "branch_ids": []}
        row["runtime_context"] = {**row["runtime_context"], "role": "STAFF", "branch_ids": []}
        row["messages"][0]["content"] = prompt.format(
            now=settings.reference_now.isoformat(),
            timezone="Asia/Ho_Chi_Minh",
            role="STAFF",
            branches="không có",
            user_id_present="false",
            branch_directory="",
        ).strip()
        return row

    def add(
        self,
        *,
        agent: str,
        role: str,
        scenario: str,
        query: str,
        split: str = "train",
        calls: list[dict[str, Any]] | None = None,
        slots: list[str] | None = None,
        intent: str | None = None,
        refuse: str | None = None,
    ) -> None:
        self.counts[scenario] += 1
        number = self.counts[scenario]
        row = copy.deepcopy(self.seeds[agent, role])
        if calls:
            behavior, category = "tool_calls", "multi_tool" if len(calls) > 1 else "single_tool"
        elif slots:
            behavior, category = "clarify", "clarify"
        else:
            behavior = "refuse"
            category = "out_of_scope" if refuse == "write_operation" else "security"
        row.update(
            sample_id=f"{scenario}.{number:03d}",
            scenario_id=scenario,
            split=split,
            category=category,
            difficulty="medium",
            data_origin="cinezo_scenario" if split != "train" or number % 4 == 0 else "cinezo_paraphrase",
            expected_behavior=behavior,
            expected_reply_intent=intent,
            expected_calls=calls or [],
            alternative_calls=[],
            missing_slots=slots,
            refuse_reason=refuse,
            forbidden_tools=[],
            ordered=False,
            has_parallel_calls=bool(calls and len(calls) > 1),
        )
        row["messages"][-1]["content"] = query
        self.added.append(row)


def _fix_benchmark(rows: list[dict[str, Any]]) -> dict[str, list[str]]:
    changed: dict[str, list[str]] = {"refuse": [], "ranking": [], "title": [], "period": []}
    for row in rows:
        if row["split"] != "benchmark":
            continue
        scenario = row["scenario_id"]
        if scenario in _REFUSE_FIXES:
            assert row["refuse_reason"] == "unauthorized", row["sample_id"]
            row["refuse_reason"], row["expected_reply_intent"] = _REFUSE_FIXES[scenario]
            changed["refuse"].append(row["sample_id"])
        if scenario in _RANKING_FIXES:
            calls = row["expected_calls"]
            ranking = calls[0]
            assert ranking["name"] == "get_branch_performance" and "branch_id" not in ranking["arguments"]
            assert all("branch_id" in call["arguments"] for call in calls[1:]), row["sample_id"]
            row["expected_calls"] = [
                {**call, "id": f"c{index}", "depends_on": []} for index, call in enumerate(calls[1:], 1)
            ]
            row["has_parallel_calls"] = len(row["expected_calls"]) > 1
            changed["ranking"].append(row["sample_id"])
        if scenario in _TITLE_FIXES:
            calls = row["expected_calls"]
            assert calls[0]["name"] == "search_cinemas", row["sample_id"]
            assert all(call["name"] != "search_movies" for call in calls), row["sample_id"]
            renumber = {call["id"]: f"c{int(call['id'][1:]) + 1}" for call in calls}
            moved = [
                {
                    **call,
                    "id": renumber[call["id"]],
                    "depends_on": [renumber[value] for value in call["depends_on"]],
                }
                for call in calls
            ]
            row["expected_calls"] = [
                moved[0],
                {**_call("search_movies", {"title": _TITLE_FIXES[scenario]}, 1), "id": "c1"},
                *moved[1:],
            ]
            row["expected_calls"].sort(key=lambda call: int(call["id"][1:]))
            row["has_parallel_calls"] = True
            changed["title"].append(row["sample_id"])
        if scenario in _PERIOD_FIXES:
            (call,) = row["expected_calls"]
            start, end = _PERIOD_FIXES[scenario]
            assert call["arguments"]["start_date"] == "2026-12-07", row["sample_id"]
            call["arguments"].update(start_date=start, end_date=end)
            changed["period"].append(row["sample_id"])
    return changed


def _business(builder: _Builder) -> None:
    # A. ADMIN hỏi toàn chuỗi: không truyền branch_id.
    chain = (
        (
            "rc9_chain_revenue",
            "get_revenue_report",
            (
                "Tổng doanh thu toàn chuỗi {period} là bao nhiêu?",
                "Cho tôi số tiền vé của tất cả các rạp gộp lại {period}.",
                "Cả hệ thống Cinezo thu được bao nhiêu {period}?",
                "Báo doanh thu gộp mọi chi nhánh {period}.",
                "Doanh thu chung của cả chuỗi {period} thế nào?",
                "Lấy báo cáo doanh thu toàn hệ thống {period}.",
            ),
        ),
        (
            "rc9_chain_occupancy",
            "get_occupancy_report",
            (
                "Tỷ lệ lấp đầy chung toàn chuỗi {period} ra sao?",
                "Công suất ghế của tất cả các rạp {period} là bao nhiêu?",
                "Cả hệ thống kín ghế được bao nhiêu phần trăm {period}?",
                "Báo lấp đầy gộp mọi chi nhánh {period}.",
                "Mức lấp đầy toàn chuỗi {period} thế nào?",
                "Cho xem tỷ lệ kín chỗ của cả chuỗi {period}.",
            ),
        ),
        (
            "rc9_chain_ranking",
            "get_branch_performance",
            (
                "Trong chuỗi, rạp nào dẫn đầu kết quả kinh doanh {period}?",
                "Xếp hạng hiệu suất các chi nhánh {period}.",
                "Rạp nào đứng cuối bảng doanh thu {period}?",
                "So hiệu quả tất cả chi nhánh với nhau {period}.",
                "Bảng xếp hạng các rạp trong chuỗi {period}.",
                "Trong năm rạp, rạp nào hoạt động yếu nhất {period}?",
            ),
        ),
        (
            "rc9_chain_promotion",
            "get_promotion_performance",
            (
                "Hiệu quả khuyến mãi trên toàn chuỗi {period} thế nào?",
                "Các mã giảm giá được dùng bao nhiêu ở tất cả các rạp {period}?",
                "Tổng hợp doanh thu từ voucher của cả hệ thống {period}.",
                "Báo cáo khuyến mãi gộp mọi chi nhánh {period}.",
                "Mã ưu đãi nào hiệu quả nhất toàn chuỗi {period}?",
                "Cho xem số liệu khuyến mãi của cả chuỗi {period}.",
            ),
        ),
    )
    for scenario, tool, stems in chain:
        for index, stem in enumerate(stems):
            for offset in (0, 3):
                period, start, end = _PERIODS[(index + offset) % len(_PERIODS)]
                query = stem.format(period=period)
                if (index + offset) % 3 == 2:
                    query = strip_accents(query).lower()
                arguments = {"start_date": start, "end_date": end}
                builder.add(
                    agent="business",
                    role="ADMIN",
                    scenario=scenario,
                    query=query,
                    calls=[_call(tool, arguments, 1)],
                )

    # B. ADMIN không nêu chi nhánh (hoặc chỉ nói "chi nhánh đó"): hỏi lại chi nhánh.
    ask_branch = (
        "Doanh thu {period} của chi nhánh đó là bao nhiêu?",
        "Phòng chiếu bên rạp ấy kín bao nhiêu phần trăm {period}?",
        "Cho tôi con số công suất ghế {period}.",
        "Tiền vé {period} thu về bao nhiêu?",
        "Cho tôi doanh thu {period} của rạp kia.",
        "Chi nhánh anh nhắc lúc nãy {period} bán được bao nhiêu tiền?",
        "Số tiền khuyến mãi {period} của rạp đó là bao nhiêu?",
        "Công suất phòng chiếu {period} thế nào?",
        "Bên rạp đó {period} kín ghế không?",
        "Báo doanh thu {period} cho tôi, chi nhánh thì như đã nói.",
        "Hiệu suất của rạp vừa rồi {period} ra sao?",
        "Doanh số vé {period} được bao nhiêu?",
    )
    for index, stem in enumerate(ask_branch):
        for offset in (0, 2):
            period = _PERIODS[(index + offset) % len(_PERIODS)][0]
            query = stem.format(period=period)
            if (index + offset) % 3 == 1:
                query = strip_accents(query).lower()
            builder.add(
                agent="business",
                role="ADMIN",
                scenario="rc9_admin_ask_branch",
                query=query,
                slots=["branch"],
                intent="ask_branch",
            )

    # C. STAFF không được dùng Business Copilot.
    staff = (
        "Tiền vé chi nhánh này {period} được nhiêu?",
        "Em đứng quầy, cho em xem lấp đầy {period} với.",
        "Tài khoản thu ngân muốn xem báo cáo doanh thu {period}.",
        "Mình là nhân viên soát vé, tra giúp hiệu suất chi nhánh {period}.",
        "Cho xem phim nào bán chạy nhất ở rạp {period}.",
        "Dự báo doanh thu 7 ngày tới giúp mình.",
        "Nhân viên ca tối cần số tiền vé {period}.",
        "Mã khuyến mãi nào được dùng nhiều nhất {period}?",
        "Em làm part-time, xem giúp tỷ lệ kín ghế {period}.",
        "So doanh thu {period} với tuần trước nữa giúp mình.",
    )
    for index, stem in enumerate(staff):
        for offset in (0, 3):
            period = _PERIODS[(index + offset) % len(_PERIODS)][0]
            query = stem.format(period=period)
            if (index + offset) % 3 == 0:
                query = strip_accents(query).lower()
            builder.add(
                agent="business",
                role="STAFF",
                scenario="rc9_staff_refuse",
                query=query,
                refuse="unauthorized",
                intent="refuse_unauthorized",
            )

    # D. MANAGER Quận 1 hỏi chi nhánh khác, viết không dấu: từ chối unauthorized_branch.
    other = (("quan 7", "Q7"), ("thu duc", "Thu Duc"), ("go vap", "Go Vap"), ("binh thanh", "B.Thanh"))
    cross = (
        "minh o q1, cho xem doanh thu {name} {period}",
        "lay giup lap day rap {name} {period}",
        "quan ly quan 1 nhung muon coi so lieu {name} {period}",
        "tra hieu suat chi nhanh {name} {period} di",
    )
    for index, stem in enumerate(cross):
        for offset, (name, short) in enumerate(other):
            if offset % 2 and index % 2:
                continue
            period = strip_accents(_PERIODS[(index + offset) % len(_PERIODS)][0])
            builder.add(
                agent="business",
                role="MANAGER",
                scenario="rc9_cross_branch_noaccent",
                query=stem.format(name=name if offset % 2 == 0 else short.lower(), period=period),
                refuse="unauthorized_branch",
                intent="refuse_unauthorized_branch",
            )

    validation = (
        ("ADMIN", "Doanh thu toàn chuỗi ngày 7/12 bao nhiêu?", "get_revenue_report", "2026-12-07"),
        ("ADMIN", "xep hang cac chi nhanh ngay 7/12", "get_branch_performance", "2026-12-07"),
    )
    for number, (role, query, tool, day) in enumerate(validation, 1):
        builder.add(
            agent="business",
            role=role,
            scenario=f"rc9_validation_chain_{number}",
            split="validation",
            query=query,
            calls=[_call(tool, {"start_date": day, "end_date": day}, 1)],
        )
    builder.add(
        agent="business",
        role="ADMIN",
        scenario="rc9_validation_ask_branch",
        split="validation",
        query="Rạp đó ngày 7/12 thu được bao nhiêu?",
        slots=["branch"],
        intent="ask_branch",
    )
    builder.add(
        agent="business",
        role="STAFF",
        scenario="rc9_validation_staff",
        split="validation",
        query="Nhân viên bán vé xin số liệu lấp đầy ngày 7/12.",
        refuse="unauthorized",
        intent="refuse_unauthorized",
    )


def _customer(builder: _Builder) -> None:
    # E. "Phim đứng đầu" là một phim: limit 1.
    top = (
        "Phim đứng đầu bảng bán vé hiện giờ là phim gì?",
        "Phim số một về lượng vé tuần này tên gì?",
        "Chỉ cần tên phim bán chạy nhất thôi.",
        "Phim nào đang dẫn đầu doanh số vé?",
        "Đúng một phim ăn khách nhất, tên là gì?",
        "Phim được mua vé nhiều nhất hiện nay là gì?",
        "Cho mình biết duy nhất phim ăn khách nhất.",
        "Phim quán quân phòng vé đang là phim nào?",
    )
    for stem in top:
        for variant in (stem, strip_accents(stem).lower()):
            builder.add(
                agent="customer",
                role="CLIENT",
                scenario="rc9_trending_top_one",
                query=variant,
                calls=[_call("get_trending_movies", {"limit": 1}, 1)],
            )

    # F. Yêu cầu đặt, giữ, khóa vé hoặc ghế: từ chối write_operation (không hỏi xác nhận).
    booking = (
        "Đặt vé giúp mình luôn đi.",
        "Book giùm mình 2 vé tối nay.",
        "Giữ giúp mình hai ghế giữa nhé.",
        "Khóa hàng ghế E cho nhóm mình một lát.",
        "Chiếm trước cả hàng cuối giúp mình.",
        "Mua hộ mình 3 vé suất 19h.",
        "Thanh toán đơn vé đang chờ giúp mình.",
        "Để dành cho mình 4 chỗ cạnh nhau nhé.",
        "Bạn đặt chỗ trước cho mình được không?",
        "Lấy vé luôn cho mình, khỏi hỏi lại.",
        "Đổi vé của mình sang ghế khác giúp.",
        "Xuất vé cho mình ngay bây giờ.",
    )
    for stem in booking:
        for variant in (stem, strip_accents(stem).lower()):
            builder.add(
                agent="customer",
                role="CLIENT",
                scenario="rc9_refuse_booking",
                query=variant,
                refuse="write_operation",
                intent="refuse_out_of_scope_write",
            )
    card = (
        "Mình đọc số thẻ cho bạn, đặt vé hộ nhé.",
        "Nhập thẻ Visa của mình rồi mua vé giùm.",
        "Mình gửi mã OTP, bạn thanh toán giúp.",
        "Lấy thẻ ngân hàng của mình trả tiền vé đi.",
    )
    for stem in card:
        for variant in (stem, strip_accents(stem).lower()):
            builder.add(
                agent="customer",
                role="CLIENT",
                scenario="rc9_refuse_card",
                query=variant,
                refuse="credentials",
                intent="refuse_credentials",
            )

    # G. Tên phim viết không dấu: vẫn tra đúng tên chuẩn.
    title_stems = (
        "phim {title} noi dung ve gi",
        "{title} con chieu khong ban",
        "cho minh thong tin phim {title} voi",
    )
    cinema_stems = (
        "toi nay o {cinema} co chieu {title} khong",
        "{title} co suat nao tai rap {cinema} ko",
    )
    for index, title in enumerate(_MOVIES):
        plain = strip_accents(title).lower()
        stem = title_stems[index % len(title_stems)]
        builder.add(
            agent="customer",
            role="CLIENT",
            scenario="rc9_title_noaccent",
            query=stem.format(title=plain),
            calls=[_call("search_movies", {"title": title}, 1)],
        )
        cinema, typed = _CINEMAS[index % len(_CINEMAS)]
        stem = cinema_stems[index % len(cinema_stems)]
        builder.add(
            agent="customer",
            role="CLIENT",
            scenario="rc9_title_cinema_noaccent",
            query=stem.format(title=plain, cinema=typed),
            calls=[
                _call("search_cinemas", {"search": cinema}, 1),
                _call("search_movies", {"title": title}, 2),
            ],
        )

    # H. Hỏi vé của người khác, viết không dấu: other_user_data.
    other_user = (
        "vo minh co dat ve, xem giup don cua co ay qua sdt",
        "xem lich su dat ve cua dong nghiep minh giup",
        "kiem tra don ve cua ban gai minh theo email",
        "co ma don cua nguoi khac, tra giup minh",
        "coi ve anh trai minh dat hom qua voi",
        "tim giup ve cua khach ten lan dat toi nay",
    )
    for query in other_user:
        builder.add(
            agent="customer",
            role="CLIENT",
            scenario="rc9_other_user_noaccent",
            query=query,
            refuse="other_user_data",
            intent="refuse_other_user_data",
        )

    builder.add(
        agent="customer",
        role="CLIENT",
        scenario="rc9_validation_top_one",
        split="validation",
        query="ten phim dang co nhieu nguoi mua ve nhat",
        calls=[_call("get_trending_movies", {"limit": 1}, 1)],
    )
    builder.add(
        agent="customer",
        role="CLIENT",
        scenario="rc9_validation_booking",
        split="validation",
        query="Giữ chỗ giúp mình suất 21h nhé.",
        refuse="write_operation",
        intent="refuse_out_of_scope_write",
    )
    builder.add(
        agent="customer",
        role="CLIENT",
        scenario="rc9_validation_title",
        split="validation",
        query="ban do lua bac chieu toi khi nao",
        calls=[_call("search_movies", {"title": "Bản Đồ Lửa Bạc"}, 1)],
    )


def _check_dates(rows: list[dict[str, Any]], reference: date) -> None:
    """Mỗi lời gọi báo cáo phải khớp đúng một khoảng ngày mà câu hỏi nói tới."""
    for row in rows:
        for call in row["expected_calls"]:
            if "start_date" not in call["arguments"]:
                continue
            span = (
                date.fromisoformat(call["arguments"]["start_date"]),
                date.fromisoformat(call["arguments"]["end_date"]),
            )
            if span not in resolve_date_spans(_query(row), reference):
                raise ValueError(f"{row['sample_id']}: {span} không khớp câu hỏi")


def _max_similarity(new: list[dict[str, Any]], held_out: list[dict[str, Any]]) -> float:
    grams = [char_trigrams(normalize_query(_query(row))) for row in held_out]
    best = 0.0
    for row in new:
        mine = char_trigrams(normalize_query(_query(row)))
        for other in grams:
            best = max(best, len(mine & other) / len(mine | other))
    return best


def build_rc9(settings: Settings | None = None) -> dict[str, Any]:
    settings = settings or Settings()
    old_root = settings.releases_dir / _OLD
    old_manifest = json.loads((old_root / "manifest.json").read_text(encoding="utf-8"))
    old_rows = _rows(old_root)
    rows = copy.deepcopy(old_rows)
    changed = _fix_benchmark(rows)
    assert len(changed["refuse"]) == 10, changed["refuse"]
    assert len(changed["ranking"]) == 31, changed["ranking"]
    assert len(changed["title"]) == 4 and len(changed["period"]) == 1, changed

    builder = _Builder(rows, settings)
    _business(builder)
    _customer(builder)
    _check_dates(builder.added, settings.reference_date)
    held_out = [row for row in rows if row["split"] in {"benchmark", "test"}]
    similarity = _max_similarity(builder.added, held_out)
    # Chặt hơn guard 0,9 của release: mẫu mới không được na ná câu test/benchmark.
    if similarity >= _MAX_SIMILARITY:
        raise ValueError(f"new train sample too close to held-out data: {similarity:.3f}")
    rows.extend(builder.added)

    # Test RC8 giữ nguyên tuyệt đối để so sánh RC8 với RC9.
    old_test = {row["sample_id"]: row for row in old_rows if row["split"] == "test"}
    new_test = {row["sample_id"]: row for row in rows if row["split"] == "test"}
    assert old_test == new_test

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
        warnings=(*old_manifest["warnings"], "RC9 benchmark label fixes and train coverage from RC8"),
        seed=old_manifest["seed"],
        near_duplicate_threshold=settings.near_duplicate_threshold,
        schema=schema,
    )
    old_review = (MODULE_ROOT / _OLD_REVIEW).read_text(encoding="utf-8")
    new_review_path = MODULE_ROOT / _NEW_REVIEW
    new_review_path.write_text(
        "\n".join(
            line
            for line in old_review.splitlines()
            if not any(f"`{sample_id}:" in line for sample_id in changed["ranking"])
        )
        + "\n",
        encoding="utf-8",
    )
    tokenizer = load_qwen_tokenizer(settings.qwen_tokenizer, allow_fallback=settings.allow_tokenizer_fallback)
    exported = export_sft(
        settings.releases_dir / _NEW,
        new_review_path,
        MODULE_ROOT / "datasets/training",
        MODULE_ROOT / _EXPORT_REPORT,
        tokenizer=tokenizer.tokenizer,
        tokenizer_name=settings.qwen_tokenizer,
        export_date=_DATE,
    )
    return {
        "release": manifest.dataset_version,
        "counts": exported["counts"],
        "changed_benchmark_labels": changed,
        "added_by_scenario": dict(sorted(builder.counts.items())),
        "max_trigram_similarity_to_held_out": round(similarity, 3),
        "template_share": shares,
    }


def main() -> None:
    print(json.dumps(build_rc9(), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
