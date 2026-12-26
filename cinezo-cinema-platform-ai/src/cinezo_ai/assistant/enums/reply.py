from .base import TextEnum


class Behavior(TextEnum):
    TOOL = "tool"
    CHAT = "chat"
    CLARIFY = "clarify"
    REFUSE = "refuse"
