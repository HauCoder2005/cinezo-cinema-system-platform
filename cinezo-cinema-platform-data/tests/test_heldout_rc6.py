from collections import Counter

from cinezo_data.config import Settings
from cinezo_data.scenarios import load_scenarios


def test_rc6_heldout_scenarios_are_grouped_and_cover_roles() -> None:
    specs = [spec for spec in load_scenarios(Settings().scenarios_dir) if spec.target_split]
    counts = Counter((spec.agent, spec.target_split) for spec in specs)
    assert counts["customer", "test"] >= 6
    assert counts["business", "test"] >= 6
    assert counts["business", "validation"] >= 3
    for agent in ("customer", "business"):
        categories = {spec.category for spec in specs if spec.agent == agent and spec.target_split == "test"}
        assert {"single_tool", "multi_tool", "clarify", "out_of_scope", "numeric", "security"} <= categories
