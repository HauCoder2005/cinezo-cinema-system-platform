"""Check the role, branch scope and arguments chosen by the model before any request is sent."""

from typing import Any

from jsonschema import Draft202012Validator, FormatChecker  # type: ignore[import-untyped]

from cinezo_ai.assistant.enums import Agent, Role, ToolError, ToolName
from cinezo_ai.assistant.permissions import can_use_model_tools, is_employee
from cinezo_ai.assistant.tools.core.context import Context
from cinezo_ai.assistant.tools.core.definitions import PUBLIC_READ_TOOLS, definitions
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
    public_read = call.name in PUBLIC_READ_TOOLS
    if tool is None:
        error = ToolError.UNKNOWN_TOOL
    elif call.name == ToolName.GET_MY_BOOKINGS and context.role != Role.CLIENT:
        error = ToolError.CUSTOMER_ONLY
    elif (public_read and (not context.user_id_present or context.role not in tool.allowed_roles)) or (
        not public_read
        and not (context.routed_customer and context.agent == Agent.CUSTOMER and is_employee(context.role))
        and (context.role not in tool.allowed_roles or not can_use_model_tools(context.agent, context.role))
    ):
        error = ToolError.UNAUTHORIZED
    else:
        checked = coerce_call(call, tool.parameters)
        args = checked.arguments.copy()
        if context.agent == Agent.BUSINESS and context.role == Role.MANAGER and not public_read:
            if context.branch_id is None or ("branch_id" in args and args["branch_id"] != context.branch_id):
                return ToolResult(name=call.name, ok=False, error=ToolError.UNAUTHORIZED_BRANCH)
            args["branch_id"] = context.branch_id
        if not Draft202012Validator(tool.parameters, format_checker=FormatChecker()).is_valid(args):
            error = ToolError.INVALID_ARGUMENTS
        else:
            return ToolCallRequest(name=call.name, arguments=args)
    return ToolResult(name=call.name, ok=False, error=error)
