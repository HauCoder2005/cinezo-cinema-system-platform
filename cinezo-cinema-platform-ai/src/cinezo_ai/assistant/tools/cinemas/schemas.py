from typing import Any

from cinezo_ai.assistant.tools.core.parsing import project, records


def cinemas(raw: Any) -> dict[str, Any]:
    return {"data": [project(row, ("id", "name", "address")) for row in records(raw["data"])[:20]]}
