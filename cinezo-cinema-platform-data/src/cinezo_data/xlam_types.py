"""Pure conversion of xLAM's Python-like parameter types to JSON Schema."""

import ast
import re
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class ConvertedType:
    schema: dict[str, Any]
    optional: bool = False
    warning: str | None = None
    unsupported: bool = False


def _schema(node: ast.expr) -> dict[str, Any] | None:
    if isinstance(node, ast.Name):
        primitives: dict[str, dict[str, Any]] = {
            "str": {"type": "string"},
            "int": {"type": "integer"},
            "float": {"type": "number"},
            "bool": {"type": "boolean"},
            "list": {"type": "array"},
            "List": {"type": "array"},
            "set": {"type": "array", "uniqueItems": True},
            "Dict": {"type": "object"},
            "dict": {"type": "object"},
        }
        return primitives.get(node.id)
    if isinstance(node, ast.Subscript) and isinstance(node.value, ast.Name):
        kind = node.value.id
        items = node.slice.elts if isinstance(node.slice, ast.Tuple) else [node.slice]
        converted = [_schema(item) for item in items]
        if any(item is None for item in converted):
            return None
        valid = [item for item in converted if item is not None]
        if kind in {"List", "list"} and len(valid) == 1:
            return {"type": "array", "items": valid[0]}
        if kind in {"Tuple", "tuple"}:
            return {"type": "array", "prefixItems": valid, "minItems": len(valid), "maxItems": len(valid)}
        if kind in {"Union", "union"}:
            if {v.get("type") for v in valid} == {"integer", "number"}:
                return {"type": "number"}
            return {"anyOf": valid}
        if kind in {"Dict", "dict"} and len(valid) == 2:
            return {"type": "object", "additionalProperties": valid[1]}
    return None


def convert_type(raw: str) -> ConvertedType:
    """Convert only recognized syntax; preserve unknown syntax without guessing."""
    original = raw.strip()
    optional = bool(re.search(r",\s*optional\b", original))
    embedded = re.search(r",\s*default\s*=?\s*(.+)$", original)
    type_text = re.sub(r",\s*optional\b", "", original)
    type_text = re.sub(r",\s*default\s*=?\s*.+$", "", type_text).strip()
    if type_text.startswith("Callable["):
        return ConvertedType({"x-original-type": original}, optional, "unsupported_type", True)
    try:
        converted = _schema(ast.parse(type_text, mode="eval").body)
    except SyntaxError:
        converted = None
    if converted is None:
        return ConvertedType({"x-original-type": original}, optional, "unknown_type")
    if embedded:
        try:
            value = ast.literal_eval(embedded.group(1))
        except (SyntaxError, ValueError):
            value = embedded.group(1)
        converted = {**converted, "default": value, "x-original-type": original}
    return ConvertedType(converted, optional)


def normalize_tool(raw: dict[str, Any]) -> tuple[dict[str, Any], list[str]]:
    """Normalize xLAM's parameter dictionary into a Qwen-compatible tool."""
    properties: dict[str, Any] = {}
    required: list[str] = []
    warnings: list[str] = []
    for name, definition in raw.get("parameters", {}).items():
        if not isinstance(definition, dict):
            warnings.append("unknown_type")
            continue
        converted = convert_type(str(definition.get("type", "")))
        prop = {**converted.schema, "description": str(definition.get("description", ""))}
        if "default" in definition:
            prop["default"] = definition["default"]
        properties[name] = prop
        default_is_empty = "default" not in prop or prop["default"] is None or prop["default"] == ""
        if not converted.optional and default_is_empty:
            required.append(name)
        if converted.warning:
            warnings.append(converted.warning)
    return {
        "name": str(raw.get("name", "")),
        "description": str(raw.get("description", "")),
        "parameters": {"type": "object", "properties": properties, "required": required},
    }, warnings
