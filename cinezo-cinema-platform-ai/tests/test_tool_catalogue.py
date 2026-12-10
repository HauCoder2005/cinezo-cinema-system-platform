"""AI chỉ đọc phần contract cần thiết từ catalogue do module data sở hữu."""

from pathlib import Path

from cinezo_ai.mock_tools import load_catalogue


def test_reads_real_tool_catalogue_without_data_import() -> None:
    path = Path(__file__).resolve().parents[2] / "cinezo-cinema-platform-data" / "contracts" / "tools.yaml"
    tools = load_catalogue(path)
    assert len(tools) == 17
    assert tools[0].name == "search_movies"
    assert tools[0].agent == "customer"
    assert tools[0].parameters["type"] == "object"
