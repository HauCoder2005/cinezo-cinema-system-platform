"""Check the role, branch scope and arguments chosen by the model before any request is sent."""

from typing import Any

from jsonschema import Draft202012Validator, FormatChecker  # type: ignore[import-untyped]

from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.definitions import definitions
from cinezo_ai.eval_first_turn import _parameter_value
from cinezo_ai.llm import ToolCallRequest
from cinezo_ai.mock_tools import ToolDefinition, ToolResult


def coerce_call(call: ToolCallRequest, parameters: dict[str, Any]) -> ToolCallRequest:
    props = parameters.get("properties", {})
    return ToolCallRequest(
        name=call.name,
        arguments={
            k: _parameter_value(v, props.get(k, {})) if isinstance(v, str) else v
            for k, v in call.arguments.items()
        },
    )


def validated(
    call: ToolCallRequest, context: Context, catalogue: tuple[ToolDefinition, ...]
) -> ToolCallRequest | ToolResult:
    tool = next(
        (t for t in (*catalogue, *definitions()) if t.name == call.name and t.agent == context.agent), None
    )
    error = None
    if tool is None:
        error = "unknown_tool"
    elif call.name == "get_my_bookings" and context.role != "CLIENT":
        error = "customer_only"
    elif not (
        context.routed_customer
        and context.agent == "customer"
        and context.role in {"STAFF", "MANAGER", "ADMIN"}
    ) and (
        context.role not in tool.allowed_roles
        or (context.agent, context.role)
        not in {
            ("customer", "CLIENT"),
            ("business", "ADMIN"),
            ("business", "MANAGER"),
        }
    ):
        error = "unauthorized"
    else:
        checked = coerce_call(call, tool.parameters)
        args = checked.arguments.copy()
        if context.agent == "business" and context.role == "MANAGER":
            if context.branch_id is None or ("branch_id" in args and args["branch_id"] != context.branch_id):
                return ToolResult(name=call.name, ok=False, error="unauthorized_branch")
            args["branch_id"] = context.branch_id
        if not Draft202012Validator(tool.parameters, format_checker=FormatChecker()).is_valid(args):
            error = "invalid_arguments"
        else:
            return ToolCallRequest(name=call.name, arguments=args)
    return ToolResult(name=call.name, ok=False, error=error)
