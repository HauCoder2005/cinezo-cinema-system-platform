"""Rename the model's arguments to the backend's query names."""

from collections.abc import Mapping
from typing import Any


def rename(args: Mapping[str, Any], names: Mapping[str, str]) -> dict[str, Any]:
    return {names.get(key, key): value for key, value in args.items()}
