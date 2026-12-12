"""Versioned demo catalog loaded from the same CSV used by SQL generation."""

import csv
import hashlib
import json
from collections import Counter, defaultdict
from collections.abc import Iterable, Mapping
from datetime import date, datetime, timedelta
from decimal import Decimal
from itertools import pairwise
from pathlib import Path
from typing import Any, Literal

from pydantic import PositiveInt

from cinezo_data.business_time import DayPeriod, day_period_matches
from cinezo_data.config import MODULE_ROOT
from cinezo_data.models import ToolCall, _Frozen

CATALOG_DIR = MODULE_ROOT / "demo/catalog/v2"
MIGRATION = (
    "cinezo-cinema-platform-backend/src/main/resources/db/migration/postgresql/V1__baseline_schema.sql"
)
TABLE_ARGUMENTS = {
    "cinema_id": "cinema",
    "branch_id": "cinema",
    "movie_id": "movie",
    "showtime_id": "showtime",
    "seat_ids": "seat",
    "comboId": "combo",
    "productId": "product",
}
Genre = Literal[
    "HORROR",
    "ANIMATION",
    "ACTION",
    "COMEDY",
    "ROMANCE",
    "SCI_FI",
    "DRAMA",
    "THRILLER",
    "FANTASY",
    "ADVENTURE",
    "CRIME",
    "WAR",
    "FAMILY",
    "MUSIC",
    "DOCUMENTARY",
    "MYSTERY",
]


class Entity(_Frozen):
    id: PositiveInt


class Cinema(Entity):
    name: str
    address: str
    is_active: Literal[0, 1]


class Room(Entity):
    cinema_id: PositiveInt
    name: str
    type: Literal["2D", "3D", "IMAX"]
    total_seats: PositiveInt
    status: Literal[0, 1]


class Seat(Entity):
    room_id: PositiveInt
    seat_code: str
    seat_type: Literal["STANDARD", "VIP", "COUPLE"]
    extra_price: Decimal


class Movie(Entity):
    title: str
    duration_minutes: PositiveInt
    genre: Genre
    agerating: Literal["P", "K", "T13", "T16", "T18"]
    release_date: date
    status: Literal["NOW_SHOWING", "COMING_SOON", "ENDED"]
    description: str


class Showtime(Entity):
    movie_id: PositiveInt
    room_id: PositiveInt
    start_time: datetime
    end_time: datetime
    base_price: Decimal
    status: Literal["SCHEDULED", "CANCELLED", "COMPLETED"]


class Product(Entity):
    name: str
    price: Decimal
    stock: int
    is_active: Literal[0, 1]


class Combo(Entity):
    name: str
    price: Decimal
    is_active: Literal[0, 1]


class ComboItem(Entity):
    combo_id: PositiveInt
    product_id: PositiveInt
    quantity: PositiveInt


class Voucher(Entity):
    code: str
    discount_type: Literal["AMOUNT", "PERCENT"]
    discount_value: Decimal
    min_order_amount: Decimal
    start_at: datetime
    end_at: datetime
    usage_limit: int
    used_count: int


TABLES: dict[str, type[Entity]] = {
    "cinema": Cinema,
    "room": Room,
    "seat": Seat,
    "movie": Movie,
    "showtime": Showtime,
    "product": Product,
    "combo": Combo,
    "combo_item": ComboItem,
    "voucher": Voucher,
}


def _manifest(path: Path) -> dict[str, Any]:
    version = path.name
    return {
        "version": f"catalog-{version}",
        "created_on": "2026-12-11" if version == "v1" else "2026-12-12",
        "schema_source": MIGRATION,
        "files": {
            file.name: hashlib.sha256(file.read_bytes()).hexdigest()
            for file in (
                [path / f"{table}.csv" for table in TABLES] if version == "v1" else sorted(path.glob("*.csv"))
            )
        },
    }


class DemoCatalog(_Frozen):
    version: str
    sha256: str
    cinema: tuple[Cinema, ...]
    room: tuple[Room, ...]
    seat: tuple[Seat, ...]
    movie: tuple[Movie, ...]
    showtime: tuple[Showtime, ...]
    product: tuple[Product, ...]
    combo: tuple[Combo, ...]
    combo_item: tuple[ComboItem, ...]
    voucher: tuple[Voucher, ...]
    cinema_alias: tuple[tuple[int, str], ...] = ()

    @classmethod
    def load(cls, path: Path = CATALOG_DIR) -> "DemoCatalog":
        manifest = (path / "manifest.json").read_bytes()
        if json.loads(manifest) != _manifest(path):
            raise ValueError("catalog manifest does not match CSV hashes and schema source")
        rows = {}
        for name, model in TABLES.items():
            with (path / f"{name}.csv").open(encoding="utf-8", newline="") as stream:
                reader = csv.DictReader(stream)
                if set(reader.fieldnames or ()) != model.model_fields.keys():
                    raise ValueError(f"unexpected columns in {name}")
                rows[name] = [
                    model.model_validate(
                        {
                            key: int(value)
                            if key in {"status", "is_active"} and value in {"0", "1"}
                            else value
                            for key, value in row.items()
                        }
                    )
                    for row in reader
                ]
        aliases: tuple[tuple[int, str], ...] = ()
        if (path / "cinema_alias.csv").is_file():
            with (path / "cinema_alias.csv").open(encoding="utf-8", newline="") as stream:
                reader = csv.DictReader(stream)
                if reader.fieldnames != ["cinema_id", "alias"]:
                    raise ValueError("unexpected cinema alias columns")
                aliases = tuple((int(row["cinema_id"]), row["alias"]) for row in reader)
        catalog = cls.model_validate(
            {
                **rows,
                "version": f"catalog-{path.name}",
                "sha256": hashlib.sha256(manifest).hexdigest(),
                "cinema_alias": aliases,
            }
        )
        catalog.validate_rules()
        return catalog

    def index(self) -> dict[str, dict[int, Any]]:
        return {name: {row.id: row for row in getattr(self, name)} for name in TABLES}

    def validate_rules(self) -> None:
        index = self.index()
        for name, by_id in index.items():
            if len(by_id) != len(getattr(self, name)):
                raise ValueError(f"duplicate ID in {name}")
        links = (
            ("room", "cinema_id", "cinema"),
            ("seat", "room_id", "room"),
            ("showtime", "room_id", "room"),
            ("showtime", "movie_id", "movie"),
            ("combo_item", "combo_id", "combo"),
            ("combo_item", "product_id", "product"),
        )
        for child, key, parent in links:
            if any(getattr(row, key) not in index[parent] for row in getattr(self, child)):
                raise ValueError(f"invalid foreign key {child}.{key}")
        if len({(row.room_id, row.seat_code) for row in self.seat}) != len(self.seat):
            raise ValueError("duplicate seat code in room")
        if len({row.code for row in self.voucher}) != len(self.voucher):
            raise ValueError("duplicate voucher code")
        if any(cid not in index["cinema"] or not alias.strip() for cid, alias in self.cinema_alias):
            raise ValueError("invalid cinema alias")
        normalized = [alias.casefold() for _, alias in self.cinema_alias]
        if len(normalized) != len(set(normalized)):
            raise ValueError("duplicate cinema alias")
        capacity = Counter(seat.room_id for seat in self.seat)
        if any(capacity[room.id] != room.total_seats for room in self.room):
            raise ValueError("seat count differs from room capacity")
        per_room: dict[int, list[Showtime]] = defaultdict(list)
        for show in self.showtime:
            movie = index["movie"][show.movie_id]
            if show.start_time.tzinfo or show.end_time.tzinfo:
                raise ValueError("showtimes require local cinema wall time")
            if show.end_time != show.start_time + timedelta(minutes=movie.duration_minutes):
                raise ValueError("showtime end does not match movie duration")
            if show.start_time.date() < movie.release_date:
                raise ValueError("showtime precedes movie release")
            if show.status != "CANCELLED":
                per_room[show.room_id].append(show)
        for shows in per_room.values():
            ordered = sorted(shows, key=lambda show: show.start_time)
            for previous, current in pairwise(ordered):
                if previous.end_time + timedelta(minutes=15) > current.start_time:
                    raise ValueError("overlapping showtimes including cleaning buffer")

    def has_show(self, genre: str, period: DayPeriod, day: date) -> bool:
        by_id = {movie.id: movie.genre for movie in self.movie}
        return any(
            show.start_time.date() == day
            and by_id[show.movie_id] == genre
            and day_period_matches(show.start_time.time(), period)
            and show.status != "CANCELLED"
            for show in self.showtime
        )

    def validate_calls(self, calls: Iterable[ToolCall], cinema_id: int | None = None) -> None:
        index = self.index()
        vouchers = {row.code for row in self.voucher}

        def validate(arguments: Mapping[str, Any]) -> None:
            for key, value in arguments.items():
                if table := TABLE_ARGUMENTS.get(key):
                    values = value if isinstance(value, list) else [value]
                    if any(type(i) is not int or i not in index[table] for i in values):
                        raise ValueError(f"ID absent from demo catalog {table}: {key}={value}")
                elif key in {"voucher_code", "promotion_code"} and value not in vouchers:
                    raise ValueError(f"unknown demo voucher: {value}")
                elif isinstance(value, Mapping):
                    validate(value)
                elif isinstance(value, list):
                    for element in value:
                        if isinstance(element, Mapping):
                            validate(element)

        if cinema_id is not None:
            validate({"cinema_id": cinema_id})
        for call in calls:
            validate(call.arguments)
            if call.name == "calculate_booking_price":
                show = index["showtime"][call.arguments["showtime_id"]]
                if any(index["seat"][seat].room_id != show.room_id for seat in call.arguments["seat_ids"]):
                    raise ValueError("booking price seat belongs to a different room")


def generate_sql(path: Path = CATALOG_DIR) -> str:
    lines = [
        f"-- Generated from demo/catalog/{path.name}. Run on a dedicated demo database only.",
        "BEGIN;",
    ]
    for table in TABLES:
        with (path / f"{table}.csv").open(encoding="utf-8", newline="") as stream:
            reader = csv.reader(stream)
            columns = ", ".join(next(reader))
            values = [", ".join("'" + value.replace("'", "''") + "'" for value in row) for row in reader]
        lines.append(f"INSERT INTO {table} ({columns}) OVERRIDING SYSTEM VALUE VALUES")
        lines.append(",\n".join(f"  ({row})" for row in values) + ";")
        lines.append(
            f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), (SELECT max(id) FROM {table}));"
        )
    return "\n".join([*lines, "COMMIT;", ""])


def write_catalog_artifacts() -> None:
    (CATALOG_DIR / "manifest.json").write_text(
        json.dumps(_manifest(CATALOG_DIR), ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    DemoCatalog.load()
    (MODULE_ROOT / f"demo/postgresql/catalog_{CATALOG_DIR.name}.sql").write_text(
        generate_sql(), encoding="utf-8"
    )


if __name__ == "__main__":
    write_catalog_artifacts()
