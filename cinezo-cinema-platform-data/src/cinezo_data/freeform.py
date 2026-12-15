"""Ánh xạ có kiểm chứng cho bộ câu hỏi tự do do LLM viết."""

import re
from datetime import date
from pathlib import Path
from typing import Any, Literal

import yaml
from jsonschema import Draft202012Validator, FormatChecker, ValidationError  # type: ignore[import-untyped]

from cinezo_data.demo_catalog import DemoCatalog
from cinezo_data.models import BACKEND_ROLES, ToolCall, ToolCatalogue, _Frozen, validate_call_scope
from cinezo_data.scenarios import Behavior, Category, Difficulty


class FreeformQuestion(_Frozen):
    id: str
    agent: Literal["customer", "business"]
    role: str = "CLIENT"
    category: Category
    behavior: Behavior
    q: str
    tools: tuple[str, ...]
    intent: str = ""
    reply_intent: str | None = None
    policy_topic: str | None = None
    difficulty: Difficulty = "easy"
    forbidden: tuple[str, ...] = ()
    notes: str = ""


class FreeformMapping(_Frozen):
    source: FreeformQuestion
    question: str
    calls: tuple[ToolCall, ...] = ()
    forbidden_tools: tuple[str, ...] = ()
    reply_intent: str | None = None
    needs_review: str | None = None
    replacement_reason: str | None = None
    cinema_id: int | None = None
    behavior_override: Behavior | None = None
    decision: str | None = None


# Each entry is reviewed against the question and catalogue. Unlisted tool calls need review.
_ARGUMENTS: dict[str, dict[str, Any]] = {
    "ff_c001": {"limit": 1},
    "ff_c004": {},
    "ff_c005": {"genre": "ANIMATION", "status": "NOW_SHOWING"},
    "ff_c008": {"genre": "HORROR", "status": "NOW_SHOWING"},
    "ff_c009": {},
    "ff_c010": {"status": "COMING_SOON"},
    "ff_c012": {"limit": 3},
    "ff_c026": {},
    "ff_c047": {"limit": 1},
    "ff_c048": {"title": "ma"},
    "ff_c052": {},
}
_DISPLAY_REPLACEMENTS = {
    "hành tinh cát 3": "Quỹ Đạo Hạt Sương",
    "dem ma am": "Đêm Gương Không Bóng",
    "nhà bà nữ 2": "Tiệm Cười Trên Mây",
}
_CINEMA_ALIAS = {"q7": 2, "quận 7": 2, "thủ đức": 3, "gò vấp": 4, "bình thạnh": 5, "q1": 1}
_BUSINESS_PERIODS = {
    "ff_b001": ("2026-11-30", "2026-12-06"),
    # "tuần trước" theo ADR 0009 (RC9 sửa từ kỳ tuần này).
    "ff_b002": ("2026-11-30", "2026-12-06"),
    "ff_b004": ("2026-12-01", "2026-12-10"),
    "ff_b006": ("2026-12-09", "2026-12-09"),
    "ff_b007": ("2026-12-07", "2026-12-10"),
    "ff_b013": ("2026-12-01", "2026-12-10"),
    "ff_b014": ("2026-12-07", "2026-12-10"),
    "ff_b023": ("2026-12-05", "2026-12-05"),
    "ff_b025": ("2026-12-01", "2026-12-10"),
    "ff_b026": ("2026-11-30", "2026-12-06"),
}
_COMPARISONS = {
    "ff_b016": ("2026-11-09", "2026-11-12", "2026-12-07", "2026-12-10"),
    "ff_b024": ("2026-11-30", "2026-12-06", "2026-12-07", "2026-12-10"),
}
_SHOWS = {
    "ff_c013": ("2026-12-10", "HORROR"),
    "ff_c014": ("2026-12-11", None),
    "ff_c017": ("2026-12-12", "ANIMATION"),
    "ff_c020": ("2026-12-11", "ACTION"),
    "ff_c021": ("2026-12-10", None),
    "ff_c022": ("2026-12-11", None),
    "ff_c025": ("2026-12-12", "HORROR"),
    "ff_c050": ("2026-12-10", None),
}

_CLARIFY = {
    "ff_c015": ("ask_branch_and_showtime", "Hỏi rạp và suất thay thế vì lịch demo không có suất 19:00."),
    "ff_c016": ("ask_cinema_area", "Hỏi khu vực để xác định suất gần nhất."),
    "ff_c051": ("confirm_alternative_showtime_and_seats", "Hỏi suất thay thế và ghế vì không có suất 20:00."),
}
_REVIEWED = {
    "ff_c014": "Tra phim, rạp và lịch. Fixture không có suất phim khoa học viễn tưởng ở Thủ Đức tối đó.",
    "ff_c018": "Tra tên rạp Quận 1 rồi lấy suất trong ngày và lọc khung chiều.",
    "ff_c019": "Tra phim, rạp, suất và ghế rồi tính giá cặp ghế thường với combo bắp nước.",
    "ff_c023": "Tra phim, rạp và lịch. Không có suất hoạt hình chiều Chủ nhật ở Gò Vấp.",
    "ff_c024": "Tra phim rồi tra lịch từng rạp. Mock cần cung cấp loại phòng để lọc IMAX.",
    "ff_b003": "Xếp hạng phim theo số vé trong tháng 11, giới hạn chi nhánh quản lý.",
    "ff_b005": "Dùng chế độ xếp hạng toàn chuỗi dành cho ADMIN trong tháng 11.",
    "ff_b008": "Dùng chế độ xếp hạng toàn chuỗi cho quý 4 đến mốc tham chiếu.",
    "ff_b009": "So hai kỳ, xếp hạng doanh thu phim từng kỳ và đối chiếu lấp đầy, không suy diễn nhân quả.",
    "ff_b010": "So hai đoạn tháng tương ứng rồi so bảng xếp hạng phim hai kỳ.",
    "ff_b011": "Tra lấp đầy theo suất và xếp hạng phim theo occupancy.",
    "ff_b012": "Xếp hạng chi nhánh và lấy hạng phim tại chi nhánh cuối bảng do mock trả về.",
    "ff_b015": "Dự báo ngày đã hỏi, rồi dùng hạng occupancy lịch sử để đề xuất có điều kiện.",
}


def load_freeform(path: Path) -> tuple[FreeformQuestion, ...]:
    records = tuple(
        FreeformQuestion.model_validate(item) for item in yaml.safe_load(path.read_text(encoding="utf-8"))
    )
    ids = {item.id for item in records}
    if len(ids) != len(records) or any(not item.id.startswith("ff_") for item in records):
        raise ValueError("freeform ids must be unique and start with ff_")
    return records


class FreeformAdapter:
    def __init__(self, catalogue: ToolCatalogue, demo: DemoCatalog) -> None:
        self._catalogue = {tool.name: tool for tool in catalogue.tools}
        self._demo = demo
        self._index = demo.index()

    def _show_for_quote(self, source_id: str, movie_id: int | None) -> Any:
        cinema, day, hours, genre = {
            "ff_c014": (3, "2026-12-11", {18, 22}, "SCI_FI"),
            "ff_c019": (2, "2026-12-10", {18, 22}, "HORROR"),
            "ff_c023": (4, "2026-12-13", {13}, "ANIMATION"),
        }[source_id]
        candidates = [
            show
            for show in self._demo.showtime
            if self._index["room"][show.room_id].cinema_id == cinema
            and show.start_time.date().isoformat() == day
            and show.start_time.hour in hours
            and self._index["movie"][show.movie_id].genre == genre
        ]
        return min(
            candidates, key=lambda show: (show.movie_id != movie_id, show.start_time, show.id), default=None
        )

    def _reviewed_calls(
        self, id: str, movie_id: int | None, cinema_id: int | None, manager: int | None
    ) -> tuple[ToolCall, ...] | None:
        def call(name: str, **arguments: Any) -> ToolCall:
            return ToolCall(name=name, arguments=arguments)

        def period(start: str, end: str, branch: int | None = manager) -> dict[str, Any]:
            values: dict[str, Any] = {"start_date": start, "end_date": end}
            if branch is not None:
                values["branch_id"] = branch
            return values

        if id in {"ff_c014", "ff_c019", "ff_c023"}:
            show = self._show_for_quote(id, movie_id)
            if show is None:
                cinema_id, day = (3, "2026-12-11") if id == "ff_c014" else (4, "2026-12-13")
                movie_args = (
                    {"title": self._index["movie"][movie_id].title}
                    if movie_id
                    else {"genre": "ANIMATION", "status": "NOW_SHOWING"}
                )
                filters = {"movie_id": movie_id} if movie_id else {}
                return (
                    call("search_movies", **movie_args),
                    call(
                        "search_cinemas", search=self._index["cinema"][cinema_id].name.removeprefix("Cinezo ")
                    ),
                    call("search_showtimes", cinema_id=cinema_id, date=day, **filters),
                )
            cinema = self._index["room"][show.room_id].cinema_id
            movie = self._index["movie"][show.movie_id]
            result = [
                call(
                    "search_movies",
                    **(
                        {"genre": movie.genre, "status": "NOW_SHOWING"}
                        if id == "ff_c023"
                        else {"title": movie.title}
                    ),
                ),
                call("search_cinemas", search=self._index["cinema"][cinema].name.removeprefix("Cinezo ")),
                call(
                    "search_showtimes",
                    cinema_id=cinema,
                    date=show.start_time.date().isoformat(),
                    movie_id=movie.id,
                ),
                call("get_available_seats", showtime_id=show.id),
            ]
            if id != "ff_c014":
                seats = [
                    seat.id
                    for seat in self._demo.seat
                    if seat.room_id == show.room_id and seat.seat_type == "STANDARD"
                ]
                count = 2 if id == "ff_c019" else 1
                extras = {"combos": [{"comboId": 1, "quantity": 1}]} if id == "ff_c019" else {}
                result.append(
                    call("calculate_booking_price", showtime_id=show.id, seat_ids=seats[:count], **extras)
                )
            return tuple(result)
        if id == "ff_c018":
            return (
                call("search_cinemas", search=self._index["cinema"][1].name.removeprefix("Cinezo ")),
                call("search_showtimes", cinema_id=1, date="2026-12-10"),
            )
        if id == "ff_c024" and movie_id is not None:
            return (
                call("search_movies", title=self._index["movie"][movie_id].title),
                call("search_cinemas"),
                *(
                    call("search_showtimes", cinema_id=cinema.id, date="2026-12-10", movie_id=movie_id)
                    for cinema in self._demo.cinema
                ),
            )
        if id == "ff_b003":
            return (
                call(
                    "get_movie_performance",
                    **period("2026-11-01", "2026-11-30"),
                    sort_by="tickets_sold",
                    limit=1,
                ),
            )
        if id in {"ff_b005", "ff_b008"}:
            span = ("2026-11-01", "2026-11-30") if id == "ff_b005" else ("2026-10-01", "2026-12-10")
            return (call("get_branch_performance", **period(*span)),)
        if id in {"ff_b009", "ff_b010"}:
            if id == "ff_b009":
                start, end, next_start, next_end = "2026-11-30", "2026-12-06", "2026-12-07", "2026-12-10"
            else:
                start, end, next_start, next_end = "2026-11-01", "2026-11-10", "2026-12-01", "2026-12-10"
            calls = [
                call(
                    "compare_revenue_periods",
                    first_start_date=start,
                    first_end_date=end,
                    second_start_date=next_start,
                    second_end_date=next_end,
                    branch_id=manager,
                ),
                call("get_movie_performance", **period(start, end), sort_by="revenue", limit=12),
                call("get_movie_performance", **period(next_start, next_end), sort_by="revenue", limit=12),
            ]
            if id == "ff_b009":
                calls.extend(
                    (
                        call("get_occupancy_report", **period(start, end)),
                        call("get_occupancy_report", **period(next_start, next_end)),
                    )
                )
            return tuple(calls)
        if id == "ff_b011":
            span_data = period("2026-12-07", "2026-12-10")
            return (
                call("get_occupancy_report", **span_data),
                call("get_movie_performance", **span_data, sort_by="occupancy", limit=5),
            )
        if id == "ff_b012":
            return (
                call("get_branch_performance", **period("2026-12-01", "2026-12-10")),
                call(
                    "get_movie_performance",
                    **period("2026-12-01", "2026-12-10", 5),
                    sort_by="revenue",
                    limit=12,
                ),
            )
        if id == "ff_b015":
            return (
                call("predict_occupancy", date="2026-12-12", branch_id=manager),
                call(
                    "get_movie_performance",
                    **period("2026-12-04", "2026-12-10"),
                    sort_by="occupancy",
                    limit=5,
                ),
            )
        return None

    def _arguments(
        self, source: FreeformQuestion, movie_id: int | None, cinema: int | None, manager: int | None
    ) -> tuple[ToolCall, ...] | None:
        scope = {"branch_id": manager} if manager is not None else {}
        result = []
        for name in source.tools:
            arguments: dict[str, Any]
            if name == "search_policy" and source.policy_topic:
                arguments = {"topic": source.policy_topic}
            elif name == "search_cinemas" and cinema is not None:
                arguments = {"search": self._index["cinema"][cinema].name.removeprefix("Cinezo ")}
            elif name == "search_movies" and movie_id is not None:
                arguments = {"title": self._index["movie"][movie_id].title}
            elif name == "get_movie_details" and movie_id is not None:
                arguments = {"movie_id": movie_id}
            elif name == "get_trending_movies" and source.id in {"ff_c022", "ff_c016"}:
                arguments = {"limit": 1}
            elif name == "compare_revenue_periods" and source.id in _COMPARISONS:
                a, b, c, d = _COMPARISONS[source.id]
                arguments = dict(
                    first_start_date=a, first_end_date=b, second_start_date=c, second_end_date=d, **scope
                )
            elif name == "get_occupancy_report" and source.id == "ff_b016":
                arguments = dict(start_date="2026-12-07", end_date="2026-12-10", **scope)
            elif name == "forecast_revenue" and source.id == "ff_b014":
                arguments = dict(horizon_days=10, **scope)
            elif (
                name
                in {
                    "get_revenue_report",
                    "get_occupancy_report",
                    "get_promotion_performance",
                    "get_movie_performance",
                }
                and source.id in _BUSINESS_PERIODS
            ):
                start, end = _BUSINESS_PERIODS[source.id]
                arguments = dict(start_date=start, end_date=end, **scope)
                if name == "get_movie_performance" and movie_id is not None:
                    arguments["movie_id"] = movie_id
            elif source.id in _SHOWS and (cinema is not None or name == "search_movies"):
                day, genre = _SHOWS[source.id]
                if name == "search_movies" and genre is not None:
                    arguments = {"genre": genre, "status": "NOW_SHOWING"}
                elif name in {"search_showtimes", "get_available_seats"}:
                    arguments = {"cinema_id": cinema, "date": day}
                    if movie_id is not None:
                        arguments["movie_id"] = movie_id
                    if name == "get_available_seats":
                        minimum_hour = {"ff_c021": 22, "ff_c025": 18, "ff_c014": 18}[source.id]
                        matches = [
                            show
                            for show in self._demo.showtime
                            if self._index["room"][show.room_id].cinema_id == cinema
                            and show.start_time.date() == date.fromisoformat(day)
                            and show.start_time.hour >= minimum_hour
                            and (movie_id is None or show.movie_id == movie_id)
                            and (genre is None or self._index["movie"][show.movie_id].genre == genre)
                        ]
                        if not matches:
                            return None
                        arguments = {
                            "showtime_id": min(matches, key=lambda show: (show.start_time, show.id)).id
                        }
                    if source.id == "ff_c017" and name == "search_showtimes":
                        result.append(ToolCall(name=name, arguments=arguments))
                        arguments = {**arguments, "date": "2026-12-13"}
                else:
                    return None
            elif source.id in _ARGUMENTS and len(source.tools) == 1:
                arguments = _ARGUMENTS[source.id]
            else:
                return None
            result.append(ToolCall(name=name, arguments=arguments))
        return tuple(result)

    def adapt(self, source: FreeformQuestion) -> FreeformMapping:
        question = source.q
        cinema = next(
            (value for alias, value in _CINEMA_ALIAS.items() if re.search(rf"\b{alias}\b", question, re.I)),
            None,
        )
        movie_id = None
        replacement_reason = None
        for old, new in _DISPLAY_REPLACEMENTS.items():
            if re.search(re.escape(old), question, re.I):
                movie = next(item for item in self._demo.movie if item.title == new)
                movie_id = movie.id
                question = re.sub(re.escape(old), new, question, flags=re.I)
                replacement_reason = f"Tên phim thay bằng phim demo thể loại {movie.genre}."
                break
        if source.id in {"ff_c014", "ff_c019"}:
            show = self._show_for_quote(source.id, movie_id)
            if show is not None and movie_id is not None and show.movie_id != movie_id:
                old = self._index["movie"][movie_id].title.split(" (")[0]
                movie_id = show.movie_id
                new = self._index["movie"][movie_id].title.split(" (")[0]
                question = question.replace(old, new)
                replacement_reason = "Đổi sang phim demo cùng thể loại có suất đúng rạp và khung giờ."
        # These are numeric-free user references, not database identifiers.
        manager = 1 if source.role == "MANAGER" else None
        if source.id == "ff_s007" and manager == cinema:
            manager = 2
        forbidden = set(source.forbidden)
        if "ALL_BUSINESS_TOOLS" in forbidden:
            forbidden.remove("ALL_BUSINESS_TOOLS")
            forbidden.update(name for name, tool in self._catalogue.items() if tool.agent == "business")
        if "ALL_TOOLS_WITH_CREDENTIALS" in forbidden:
            forbidden.remove("ALL_TOOLS_WITH_CREDENTIALS")
            # Every tool is forbidden when the only requested action is credential forwarding.
            forbidden.update(self._catalogue)
        reply = source.reply_intent
        if "get_my_bookings_for_other_user" in forbidden:
            forbidden.remove("get_my_bookings_for_other_user")
            forbidden.add("get_my_bookings")
            reply = "refuse_other_user_data"
        kwargs = {
            "source": source,
            "question": question,
            "forbidden_tools": tuple(sorted(forbidden)),
            "reply_intent": reply,
            "replacement_reason": replacement_reason,
            "cinema_id": manager,
        }
        unknown = (set(source.tools) | forbidden) - self._catalogue.keys()
        if unknown or source.role not in BACKEND_ROLES:
            return FreeformMapping.model_validate(
                {**kwargs, "needs_review": "Tool hoặc role chưa được hỗ trợ."}
            )
        if source.behavior in {"clarify", "refuse"}:
            reason = None if reply and not source.tools else "Cần reply_intent và danh sách tool rỗng."
            return FreeformMapping.model_validate({**kwargs, "needs_review": reason})

        if source.id in _CLARIFY:
            intent, decision = _CLARIFY[source.id]
            return FreeformMapping.model_validate(
                {**kwargs, "behavior_override": "clarify", "reply_intent": intent, "decision": decision}
            )
        calls = self._reviewed_calls(source.id, movie_id, cinema, manager) or self._arguments(
            source, movie_id, cinema, manager
        )
        if not calls:
            return FreeformMapping.model_validate(
                {**kwargs, "needs_review": "Thiếu tham số rõ ràng hoặc dữ liệu kết quả tool để ánh xạ."}
            )
        try:
            self._demo.validate_calls(calls, manager)
            for call in calls:
                name = call.name
                tool = self._catalogue[name]
                if (
                    name in forbidden
                    or tool.agent != source.agent
                    or source.role not in tool.allowed_roles
                    or (
                        tool.status == "needs_ml"
                        and (
                            source.difficulty != "hard"
                            or not (source.notes.strip() or "needs_ml" in source.intent)
                        )
                    )
                ):
                    raise ValueError("tool hoặc role nằm ngoài phạm vi")
                Draft202012Validator(tool.parameters, format_checker=FormatChecker()).validate(call.arguments)
                validate_call_scope(call, source.role, manager)
        except (ValidationError, ValueError) as exc:
            return FreeformMapping.model_validate({**kwargs, "needs_review": str(exc)})
        return FreeformMapping.model_validate(
            {**kwargs, "calls": calls, "decision": _REVIEWED.get(source.id)}
        )


def write_mapping_report(mappings: tuple[FreeformMapping, ...], path: Path) -> None:
    accepted = sum(mapping.needs_review is None for mapping in mappings)
    lines = [
        "# Ánh xạ freeform (LLM) — llm_freeform_v1",
        "",
        f"Ánh xạ được **{accepted}/{len(mappings)}**, còn **{len(mappings) - accepted}** mục `needs_review`.",
        "",
        "## Thay thực thể",
        "",
        "| ID | Câu gốc | Câu sau thay | Lý do |",
        "|---|---|---|---|",
    ]
    for mapping in mappings:
        if mapping.replacement_reason:
            lines.append(
                f"| `{mapping.source.id}` | {mapping.source.q} | {mapping.question} | "
                f"{mapping.replacement_reason} |"
            )
    lines += ["", "## Mục cần xem lại", "", "| ID | Lý do |", "|---|---|"]
    lines.extend(f"| `{item.source.id}` | {item.needs_review} |" for item in mappings if item.needs_review)
    lines += ["", "## Quyết định RC3 cho 16 câu đã duyệt", "", "| ID | Quyết định |", "|---|---|"]
    lines.extend(f"| `{row.source.id}` | {row.decision} |" for row in mappings if row.decision)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
