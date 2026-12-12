import csv
import re
from datetime import date, timedelta

import pytest
import yaml
from pydantic import ValidationError

from cinezo_data.adapters import ScenarioAdapter
from cinezo_data.business_time import DayPeriod
from cinezo_data.config import MODULE_ROOT, Settings
from cinezo_data.demo_catalog import CATALOG_DIR, MIGRATION, TABLES, DemoCatalog, Seat, generate_sql
from cinezo_data.models import ToolCatalogue
from cinezo_data.scenarios import load_scenarios, validate_scenarios


@pytest.fixture(scope="module")
def catalog() -> DemoCatalog:
    return DemoCatalog.load()


def test_migration_columns_and_required_fields() -> None:
    sql = (MODULE_ROOT.parent / MIGRATION).read_text(encoding="utf-8")
    for table in TABLES:
        match = re.search(rf"^CREATE TABLE {table} \(\n(.*?)^\);", sql, re.MULTILINE | re.DOTALL)
        assert match
        fields = {
            col: remainder
            for col, remainder in re.findall(
                r"^    (\w+) ((?:integer|varchar|smallint|numeric|text|date|timestamp).*)", match[1], re.M
            )
        }
        with (CATALOG_DIR / f"{table}.csv").open(encoding="utf-8", newline="") as stream:
            header = set(next(csv.reader(stream)))
        assert header <= fields.keys()
        assert {col for col, ddl in fields.items() if "NOT NULL" in ddl} <= header


def test_unique_ids(catalog: DemoCatalog) -> None:
    broken = catalog.model_copy(update={"cinema": (*catalog.cinema, catalog.cinema[0])})
    with pytest.raises(ValueError, match="duplicate ID"):
        broken.validate_rules()


def test_foreign_key(catalog: DemoCatalog) -> None:
    bad = catalog.room[0].model_copy(update={"cinema_id": 9000})
    broken = catalog.model_copy(update={"room": (bad, *catalog.room[1:])})
    with pytest.raises(ValueError, match="foreign key"):
        broken.validate_rules()


def test_invalid_enum() -> None:
    with pytest.raises(ValidationError):
        Seat.model_validate(
            {"id": 1, "room_id": 1, "seat_code": "A1", "seat_type": "SPECIAL", "extra_price": 0}
        )


def test_cleaning_buffer(catalog: DemoCatalog) -> None:
    previous, current = catalog.showtime[:2]
    start = previous.end_time + timedelta(minutes=14)
    duration = current.end_time - current.start_time
    changed = current.model_copy(update={"start_time": start, "end_time": start + duration})
    broken = catalog.model_copy(update={"showtime": (previous, changed, *catalog.showtime[2:])})
    with pytest.raises(ValueError, match="cleaning buffer"):
        broken.validate_rules()


def test_movie_release_date(catalog: DemoCatalog) -> None:
    movie = catalog.movie[0].model_copy(update={"release_date": date(2027, 1, 1), "status": "COMING_SOON"})
    broken = catalog.model_copy(update={"movie": (movie, *catalog.movie[1:])})
    with pytest.raises(ValueError, match="precedes movie release"):
        broken.validate_rules()


def test_weekend_coverage(catalog: DemoCatalog) -> None:
    periods: tuple[DayPeriod, ...] = ("morning", "afternoon", "evening", "late_night")
    genres = {movie.genre for movie in catalog.movie if movie.status == "NOW_SHOWING"}
    for day in (12, 13, 19, 20):
        assert all(
            catalog.has_show(genre, period, date(2026, 12, day)) for genre in genres for period in periods
        )


def test_sql_generation_is_deterministic() -> None:
    expected = (MODULE_ROOT / "demo/postgresql/catalog_v2.sql").read_text(encoding="utf-8")
    assert generate_sql() == generate_sql() == expected
    assert generate_sql(MODULE_ROOT / "demo/catalog/v1") == (
        MODULE_ROOT / "demo/postgresql/catalog_v1.sql"
    ).read_text(encoding="utf-8")


def test_v2_preserves_ids_and_removes_demo_names(catalog: DemoCatalog) -> None:
    previous = DemoCatalog.load(MODULE_ROOT / "demo/catalog/v1")
    for table in TABLES:
        assert set(catalog.index()[table]) == set(previous.index()[table])
    assert all("Demo" not in row.name for row in catalog.cinema)
    assert all("Demo" not in row.title + row.description for row in catalog.movie)
    assert len(catalog.cinema_alias) == 11


def test_all_scenario_calls_use_fixture(catalog: DemoCatalog) -> None:
    settings = Settings()
    tools = ToolCatalogue.model_validate(
        yaml.safe_load((settings.contracts_dir / "tools.yaml").read_text(encoding="utf-8"))
    )
    specs = load_scenarios(settings.scenarios_dir)
    validate_scenarios(specs, tools, settings)
    adapter = ScenarioAdapter(tuple(tools.tools), settings)
    for spec in specs:
        minimum = 3 if spec.target_split else 5
        assert len(spec.templates) >= minimum
        assert sum(template.isascii() for template in spec.templates) >= (1 if spec.target_split else 2)
        assert all(len(values) >= (1 if spec.target_split else 3) for values in spec.slots.values())
        rows = tuple(adapter.expand(spec))
        assert 5 <= len(rows) <= settings.max_variants_per_scenario, spec.scenario_id
        for sample in rows:
            catalog.validate_calls(sample.expected_calls, spec.auth_context.cinema_id)
            for calls in sample.alternative_calls:
                catalog.validate_calls(calls, spec.auth_context.cinema_id)
