"""Small, exact checks for release EDA and leakage recomputation."""

from cinezo_data.eda_agent import analyze_release, leakage_checks


def _row(sample_id: str, agent: str, split: str, category: str, origin: str) -> dict:
    return {
        "sample_id": sample_id,
        "scenario_id": sample_id,
        "agent": agent,
        "split": split,
        "category": category,
        "data_origin": origin,
        "expected_behavior": "tool_calls",
        "messages": [{"role": "user", "content": f"Cho tôi xem phim {sample_id}"}],
        "tools": [{"name": "search_movies"}],
        "expected_calls": [{"name": "search_movies", "arguments": {}}],
    }


def test_analyze_release_exact_counts() -> None:
    rows = [
        _row("one", "customer", "train", "single_tool", "cinezo_scenario"),
        _row("two", "customer", "train", "single_tool", "llm_freeform"),
        _row("three", "business", "benchmark", "security", "human_written"),
    ]
    rows[1]["expected_calls"].append({"name": "get_movie_details", "arguments": {"movie_id": 2}})
    result = analyze_release(rows, {"ratios": {"train_template_target": 0.25}})
    assert result["total"] == 3
    assert result["counts"]["customer/train/single_tool/cinezo_scenario/tool_calls"] == 1
    assert result["counts"]["business/benchmark/security/human_written/tool_calls"] == 1
    assert result["multi_step_rate"] == 1 / 3
    assert result["mix"]["customer"] == 0.5


def test_leakage_checks_detects_shared_scenario() -> None:
    rows = [
        _row("one", "customer", "train", "single_tool", "cinezo_scenario"),
        _row("two", "customer", "benchmark", "single_tool", "cinezo_scenario"),
    ]
    rows[1]["scenario_id"] = "one"
    checks = leakage_checks(rows, 0.9)
    assert checks["scenario_disjoint"] is False
    assert checks["exact_query_disjoint"] is True
