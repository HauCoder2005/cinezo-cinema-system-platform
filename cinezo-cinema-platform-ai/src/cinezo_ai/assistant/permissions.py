"""Pure access rules; chat admission and model tool access intentionally differ for staff."""

from cinezo_ai.assistant.enums import Agent, Role

MANAGEMENT = frozenset({Role.ADMIN, Role.MANAGER})
EMPLOYEES = MANAGEMENT | {Role.STAFF}


def is_management(role: Role) -> bool:
    return role in MANAGEMENT


def is_employee(role: Role) -> bool:
    return role in EMPLOYEES


def can_chat(agent: Agent, role: Role) -> bool:
    return (agent == Agent.CUSTOMER and role == Role.CLIENT) or (
        agent == Agent.BUSINESS and is_employee(role)
    )


def can_use_model_tools(agent: Agent, role: Role) -> bool:
    return (agent == Agent.CUSTOMER and role == Role.CLIENT) or (
        agent == Agent.BUSINESS and is_management(role)
    )
