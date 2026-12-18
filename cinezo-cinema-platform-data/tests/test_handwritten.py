import pytest
import yaml

from cinezo_data.config import Settings
from cinezo_data.demo_catalog import DemoCatalog
from cinezo_data.handwritten import (
    assert_handwritten_isolated,
    import_csv,
    read_handwritten,
    validate_handwritten,
)
from cinezo_data.models import ToolCatalogue


def test_handwritten_contract_and_examples() -> None:
    settings = Settings()
    catalogue = ToolCatalogue.model_validate(
        yaml.safe_load((settings.contracts_dir / "tools.yaml").read_text(encoding="utf-8"))
    )
    root = settings.scenarios_dir / "handwritten"
    rows = validate_handwritten(read_handwritten(root), catalogue, DemoCatalog.load())
    assert len(rows) == 10
    assert sum(row.category == "security" for row in rows) == 2
    assert import_csv(root / "TEMPLATE.csv")[0].id == "hw_example"
    assert_handwritten_isolated(rows, [("placeholder", "mot cau khong lien quan")], 0.9)
    with pytest.raises(ValueError, match=f"{rows[0].id}.*train_row"):
        assert_handwritten_isolated(rows, [("train_row", rows[0].question + "?")], 0.9)
