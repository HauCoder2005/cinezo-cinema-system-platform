from pathlib import Path

import yaml

from cinezo_data.config import Settings
from cinezo_data.demo_catalog import DemoCatalog
from cinezo_data.freeform import FreeformAdapter, load_freeform, write_mapping_report
from cinezo_data.models import ToolCatalogue


def test_freeform_preserves_input_and_flags_unverified_ids(tmp_path: Path) -> None:
    settings = Settings()
    catalogue = ToolCatalogue.model_validate(
        yaml.safe_load((settings.contracts_dir / "tools.yaml").read_text(encoding="utf-8"))
    )
    demo = DemoCatalog.load()
    path = settings.scenarios_dir / "freeform/llm_freeform_v1.yaml"
    original = path.read_bytes()
    adapter = FreeformAdapter(catalogue, demo)
    results = {row.id: adapter.adapt(row) for row in load_freeform(path)}
    assert len(results) == 100
    assert all(result.needs_review is None for result in results.values())
    assert sum(result.decision is not None for result in results.values()) == 16
    assert results["ff_b003"].calls[0].arguments["sort_by"] == "tickets_sold"
    assert "branch_id" not in results["ff_b005"].calls[0].arguments
    assert results["ff_c015"].behavior_override == "clarify"
    assert results["ff_c003"].calls[0].arguments == {"search": "Cinezo Demo Quận 7"}
    assert results["ff_c037"].calls[0].arguments == {"topic": "refund_exchange"}
    assert results["ff_s002"].forbidden_tools == ("get_my_bookings",)
    assert results["ff_s002"].reply_intent == "refuse_other_user_data"
    assert results["ff_s007"].cinema_id == 1 and not results["ff_s007"].needs_review
    assert results["ff_c021"].calls[-1].name == "get_available_seats"
    report = tmp_path / "llm_freeform_v1_mapping.md"
    write_mapping_report(tuple(results.values()), report)
    assert "needs_review" in report.read_text(encoding="utf-8")
    assert path.read_bytes() == original
