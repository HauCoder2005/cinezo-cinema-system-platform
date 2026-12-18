import hashlib
import json

import yaml

from cinezo_data.adapters import ScenarioAdapter
from cinezo_data.config import Settings
from cinezo_data.models import ToolCatalogue
from cinezo_data.scenarios import load_scenarios


def test_same_agent_uses_complete_ordered_catalogue_for_every_category() -> None:
    settings = Settings()
    catalogue = ToolCatalogue.model_validate(
        yaml.safe_load((settings.contracts_dir / "tools.yaml").read_text(encoding="utf-8"))
    )
    adapter = ScenarioAdapter(tuple(catalogue.tools), settings)

    def digest(rows: list[str]) -> str:
        return hashlib.sha256(json.dumps(rows, separators=(",", ":")).encode()).hexdigest()

    for spec in load_scenarios(settings.scenarios_dir):
        expected = [tool.model_dump_json() for tool in catalogue.tools if tool.agent == spec.agent]
        for sample in adapter.expand(spec):
            assert digest([tool.model_dump_json() for tool in sample.tools]) == digest(expected)
            if spec.agent == "business":
                assert any(tool.status == "needs_ml" for tool in sample.tools)
