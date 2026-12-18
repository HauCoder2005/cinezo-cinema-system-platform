"""Freeze only RC9 tool definitions and prompt templates, never training examples."""

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def export(data: Path, destination: Path) -> None:
    tools = {}
    for agent in ("customer", "business"):
        with (data / f"datasets/training/2026-12-15-rc9-first-turn/{agent}/train.jsonl").open() as stream:
            tools[agent] = json.loads(next(stream))["tools"]
    payload = {
        "format_version": 1,
        "tools": tools,
        "templates": {
            "customer": (data / "contracts/system_prompts/customer.v1.md").read_text().strip(),
            "business": (data / "contracts/system_prompts/2026-12-13-business-v2.md").read_text().strip(),
        },
    }
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n")


if __name__ == "__main__":
    export(
        ROOT.parent / "cinezo-cinema-platform-data",
        ROOT / "configs/serving/2026-12-18-rc9-serving-contract.json",
    )
