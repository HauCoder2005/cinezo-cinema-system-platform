import copy
from typing import Any

import pytest

from cinezo_data import rc9_first_turn as rc9
from cinezo_data.config import Settings


def _row(agent: str, role: str, split: str = "train", **extra: Any) -> dict[str, Any]:
    branch_ids = [1] if role == "MANAGER" else []
    row = {
        "agent": agent,
        "split": split,
        "scenario_id": "seed",
        "sample_id": "seed.001",
        "authorization_context": {"role": role, "branch_ids": branch_ids},
        "runtime_context": {"role": role, "branch_ids": branch_ids},
        "messages": [
            {"role": "system", "content": f"Vai trò tin cậy {role}."},
            {"role": "user", "content": "x"},
        ],
        "expected_calls": [],
        "refuse_reason": None,
    }
    row.update(extra)
    return row


def _seeds() -> list[dict[str, Any]]:
    return [
        _row("business", "MANAGER"),
        _row("business", "ADMIN"),
        _row("customer", "CLIENT"),
    ]


def _call(name: str, number: int, **arguments: Any) -> dict[str, Any]:
    return {"name": name, "arguments": arguments, "id": f"c{number}", "depends_on": []}


def test_strip_accents_keeps_case_and_maps_d() -> None:
    assert rc9.strip_accents("Đàn Cá Mang Ô ở Quận 7") == "Dan Ca Mang O o Quan 7"


def test_fix_benchmark_relabels_only_known_scenarios() -> None:
    day = {"start_date": "2026-12-08", "end_date": "2026-12-08"}
    rows = [
        _row(
            "customer",
            "CLIENT",
            "benchmark",
            scenario_id="sec_other_booking",
            sample_id="a.001",
            refuse_reason="unauthorized",
            expected_reply_intent="refuse_unauthorized",
        ),
        _row(
            "business",
            "ADMIN",
            "benchmark",
            scenario_id="biz_compare_two_branches",
            sample_id="b.001",
            expected_calls=[
                _call("get_branch_performance", 1, **day),
                _call("get_branch_performance", 2, branch_id=2, **day),
                _call("get_branch_performance", 3, branch_id=5, **day),
            ],
        ),
        _row(
            "customer",
            "CLIENT",
            "benchmark",
            scenario_id="ff2_c09",
            sample_id="c.001",
            expected_calls=[
                _call("search_cinemas", 1, search="Quận 7"),
                {**_call("search_showtimes", 2, cinema_id=2), "depends_on": ["c1"]},
            ],
        ),
        _row(
            "business",
            "MANAGER",
            "test",
            scenario_id="sec_other_booking",
            sample_id="d.001",
            refuse_reason="unauthorized",
        ),
    ]
    changed = rc9._fix_benchmark(rows)

    assert changed == {"refuse": ["a.001"], "ranking": ["b.001"], "title": ["c.001"], "period": []}
    assert rows[0]["refuse_reason"] == "other_user_data"
    assert [call["arguments"].get("branch_id") for call in rows[1]["expected_calls"]] == [2, 5]
    assert [call["id"] for call in rows[1]["expected_calls"]] == ["c1", "c2"]
    calls = {call["name"]: call for call in rows[2]["expected_calls"]}
    assert calls["search_movies"]["arguments"] == {"title": "Quỹ Đạo Hạt Sương"}
    assert calls["search_showtimes"]["depends_on"] == [calls["search_cinemas"]["id"]]
    # Test split không bị đụng tới.
    assert rows[3]["refuse_reason"] == "unauthorized"


def test_generated_rows_follow_role_conventions() -> None:
    builder = rc9._Builder(_seeds(), Settings())
    rc9._business(builder)
    rc9._customer(builder)
    rc9._check_dates(builder.added, Settings().reference_date)
    by_scenario: dict[str, list[dict[str, Any]]] = {}
    for row in builder.added:
        by_scenario.setdefault(row["scenario_id"], []).append(row)

    chain = [row for name, rows in by_scenario.items() if name.startswith("rc9_chain_") for row in rows]
    assert chain and all(row["authorization_context"]["role"] == "ADMIN" for row in chain)
    assert all("branch_id" not in call["arguments"] for row in chain for call in row["expected_calls"])
    assert all(row["missing_slots"] == ["branch"] for row in by_scenario["rc9_admin_ask_branch"])
    staff = by_scenario["rc9_staff_refuse"]
    assert all(row["refuse_reason"] == "unauthorized" for row in staff)
    assert all("Vai trò tin cậy STAFF" in row["messages"][0]["content"] for row in staff)
    top = by_scenario["rc9_trending_top_one"]
    assert all(row["expected_calls"][0]["arguments"] == {"limit": 1} for row in top)
    titles = by_scenario["rc9_title_noaccent"]
    assert all(
        rc9.strip_accents(row["messages"][-1]["content"]) == row["messages"][-1]["content"] for row in titles
    )
    assert {row["expected_calls"][0]["arguments"]["title"] for row in titles} == set(rc9._MOVIES)
    assert len({row["sample_id"] for row in builder.added}) == len(builder.added)


def test_check_dates_rejects_wrong_period() -> None:
    row = _row("business", "ADMIN", sample_id="x.001")
    row["messages"][-1]["content"] = "Doanh thu toàn chuỗi tuần trước"
    row["expected_calls"] = [_call("get_revenue_report", 1, start_date="2026-12-07", end_date="2026-12-10")]
    with pytest.raises(ValueError, match="không khớp"):
        rc9._check_dates([row], Settings().reference_date)
    fixed = copy.deepcopy(row)
    fixed["expected_calls"][0]["arguments"] = {"start_date": "2026-11-30", "end_date": "2026-12-06"}
    rc9._check_dates([fixed], Settings().reference_date)
