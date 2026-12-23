"""Mock Tool Executor: trả kết quả giả lập đúng contract ``contracts/tools.yaml``.

Chỉ dùng cho đánh giá offline (profile research), không có trong runtime production.
"""

from __future__ import annotations

import csv
from pathlib import Path
from typing import TYPE_CHECKING, Any

import yaml
from pydantic import BaseModel, ConfigDict

from cinezo_ai.llm import ToolCallRequest

if TYPE_CHECKING:
    from cinezo_ai.assistant.tools import Context


class _Frozen(BaseModel):
    model_config = ConfigDict(frozen=True, extra="ignore")


class ToolDefinition(_Frozen):
    """Bản đọc của một tool trong catalogue (không import model của module data)."""

    name: str
    agent: str
    description: str
    parameters: dict[str, Any]
    allowed_roles: tuple[str, ...]


class ToolResult(_Frozen):
    name: str
    ok: bool
    payload: dict[str, Any] | None = None
    error: str | None = None


def load_catalogue(path: Path) -> tuple[ToolDefinition, ...]:
    """Đọc metadata tối thiểu của ``tools.yaml`` mà không import module data."""
    payload = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(payload, dict) or not isinstance(payload.get("tools"), list):
        raise ValueError("Invalid tools catalogue")
    return tuple(ToolDefinition.model_validate(item) for item in payload["tools"])


class MockToolExecutor:
    """Kiểm tool có trong catalogue, kiểm tham số theo JSON Schema, trả fixture giả lập."""

    def __init__(self, catalogue: tuple[ToolDefinition, ...], fixtures_dir: Path | None = None) -> None:
        self._catalogue = catalogue
        from cinezo_ai.assistant.settings import DATA

        root = fixtures_dir or DATA / "demo/catalog/v2"
        self.rows = {}
        for table in ("movie", "cinema", "cinema_alias", "room", "showtime", "seat", "combo", "product"):
            with (root / f"{table}.csv").open(encoding="utf-8-sig", newline="") as stream:
                self.rows[table] = list(csv.DictReader(stream))

    def execute(self, call: ToolCallRequest, context: Context | str) -> ToolResult:
        from cinezo_ai.assistant.tools import Context, result, validated

        if isinstance(context, str):
            context = Context(context, False)
        checked = validated(call, context, self._catalogue)
        if isinstance(checked, ToolResult):
            return checked
        if context.agent == "business":
            from cinezo_ai.assistant.business_mock import payload

            data = payload(checked.name, checked.arguments)
            if checked.name in {"get_marketing_brief", "draft_marketing_copy"}:
                from cinezo_ai.assistant.marketing import DraftRequest, fallback
                from cinezo_ai.assistant.tools.marketing.schemas import NOTICE, Brief

                row = next(
                    (r for r in self.rows["movie"] if int(r["id"]) == checked.arguments["movie_id"]), None
                )
                if row is None:
                    return ToolResult(name=checked.name, ok=False, error="not_found")
                brief = dict(
                    cinemaId=checked.arguments.get("branch_id"),
                    startDate=checked.arguments.get("start_date", "2026-12-01"),
                    endDate=checked.arguments.get("end_date", "2026-12-14"),
                    movie=dict(
                        movieId=int(row["id"]),
                        title=row["title"],
                        genres=row.get("genre"),
                        duration=int(row["duration_minutes"]),
                        rating=row.get("agerating"),
                        synopsis=row.get("description"),
                        releaseDate=row.get("release_date") or None,
                        status=row["status"],
                    ),
                    tickets=0,
                    netRevenue=0.0,
                    bestWindows=[],
                    activePromotions=[],
                    upcomingShowtimes=0,
                )
                data = brief
                if checked.name == "draft_marketing_copy":
                    request = DraftRequest(
                        brief=Brief.model_validate(brief),
                        channel=checked.arguments["channel"],
                        tone=checked.arguments.get("tone", "friendly"),
                    )
                    data = dict(brief=brief, drafts=fallback(request), notice=NOTICE, source="template")
            return ToolResult(
                name=checked.name,
                ok=bool(data),
                payload=data or None,
                error=None if data else "not_available",
            )
        if checked.name == "get_trending_movies":
            # Ranking is intentionally empty: static movie fixtures have no sales evidence.
            return ToolResult(name=checked.name, ok=True, payload={"data": []})
        if checked.name == "search_policy":
            return ToolResult(
                name=checked.name,
                ok=True,
                payload={
                    "version": "mock",
                    "topic": checked.arguments["topic"],
                    "status": "DRAFT",
                    "text": "DRAFT — cần liên hệ rạp để xác minh chính sách.",
                },
            )
        a, n = checked.arguments, checked.name

        def find(table: str, ident: Any) -> dict[str, str]:
            return next(row for row in self.rows[table] if row["id"] == str(ident))

        def movie(row: dict[str, str]) -> dict[str, Any]:
            return dict(
                id=int(row["id"]),
                title=row["title"],
                durationMinutes=int(row["duration_minutes"]),
                status=row["status"],
                description=row["description"],
            )

        def page(items: list[dict[str, Any]]) -> dict[str, Any]:
            size = a.get("per_page", 10)
            start = (a.get("page", 1) - 1) * size
            return {"data": items[start : start + size]}

        try:
            if n == "search_movies":
                return result(
                    n,
                    page(
                        [
                            movie(r)
                            for r in self.rows["movie"]
                            if a.get("title", "").casefold() in r["title"].casefold()
                            and all(r[k] == a[k] for k in ("genre", "status") if k in a)
                        ]
                    ),
                )
            if n == "get_movie_details":
                return result(n, {"data": movie(find("movie", a["movie_id"]))})
            if n == "search_cinemas":
                query = a.get("search", "").casefold()
                aliases = {
                    r["cinema_id"] for r in self.rows["cinema_alias"] if query in r["alias"].casefold()
                }
                return result(
                    n,
                    page(
                        [
                            dict(id=int(r["id"]), name=r["name"], address=r["address"])
                            for r in self.rows["cinema"]
                            if r["is_active"] == "1"
                            and (r["id"] in aliases or query in (r["name"] + " " + r["address"]).casefold())
                        ]
                    ),
                )
            if n == "search_showtimes":
                groups: dict[str, dict[str, Any]] = {}
                for r in self.rows["showtime"]:
                    room = find("room", r["room_id"])
                    if room["cinema_id"] != str(a["cinema_id"]) or not r["start_time"].startswith(a["date"]):
                        continue
                    mid = r["movie_id"]
                    if "movie_id" in a and mid != str(a["movie_id"]):
                        continue
                    group = groups.setdefault(
                        mid, dict(movieId=int(mid), movieTitle=find("movie", mid)["title"], showtimes=[])
                    )
                    group["showtimes"].append(
                        dict(id=int(r["id"]), startTime=r["start_time"], roomName=room["name"])
                    )
                return result(n, list(groups.values()))
            if n == "get_available_seats":
                room_id = find("showtime", a["showtime_id"])["room_id"]
                seats = [
                    dict(id=int(r["id"]), code=r["seat_code"], status="AVAILABLE")
                    for r in self.rows["seat"]
                    if r["room_id"] == room_id
                ]
                return result(n, {"rows": [{"seats": seats}]})
            if not context.user_id_present:
                return ToolResult(name=n, ok=False, error="unauthorized")
            if n == "get_my_bookings":
                return result(n, {"data": []})
            show = find("showtime", a["showtime_id"])
            chosen = [find("seat", sid) for sid in a["seat_ids"]]
            if any(s["room_id"] != show["room_id"] for s in chosen) or len(set(a["seat_ids"])) != len(chosen):
                return ToolResult(name=n, ok=False, error="invalid_arguments")
            if a.get("voucher_code"):
                return ToolResult(name=n, ok=False, error="not_available")
            base = int(show["base_price"]) * len(chosen)
            extra = sum(int(s["extra_price"]) for s in chosen)
            combos = sum(
                int(find("combo", c["comboId"])["price"]) * c["quantity"] for c in a.get("combos", [])
            )
            products = sum(
                int(find("product", c["productId"])["price"]) * c["quantity"] for c in a.get("products", [])
            )
            return result(
                n,
                dict(
                    basePrice=base,
                    seatExtraPrice=extra,
                    comboPrice=combos,
                    productPrice=products,
                    totalPrice=base + extra + combos + products,
                ),
            )
        except (StopIteration, ValueError):
            return ToolResult(name=n, ok=False, error="not_found")

    def movie_catalogue(self) -> tuple[tuple[int, str], ...]:
        return tuple(
            (int(row["id"]), row["title"])
            for row in self.rows["movie"]
            if row["status"] in {"NOW_SHOWING", "COMING_SOON"}
        )
