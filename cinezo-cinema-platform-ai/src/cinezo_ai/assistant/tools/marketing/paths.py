from cinezo_ai.assistant.enums import ToolName

BRIEF = "/api/admin/marketing/brief"
DRAFTS = "/api/admin/marketing/drafts"

MARKETING_PATHS: dict[str, str] = {ToolName.GET_MARKETING_BRIEF: BRIEF, ToolName.DRAFT_MARKETING_COPY: DRAFTS}
