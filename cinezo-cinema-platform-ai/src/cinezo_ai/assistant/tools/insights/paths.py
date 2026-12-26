from cinezo_ai.assistant.enums import ToolName

INSIGHT_PATHS: dict[str, str] = {
    ToolName.GET_LOW_OCCUPANCY_SHOWTIMES: "/api/admin/dashboard/insights/low-occupancy",
    ToolName.RECOMMEND_SHOWTIME_CHANGES: "/api/admin/dashboard/insights/showtime-recommendations",
    ToolName.SUGGEST_PROMOTIONS: "/api/admin/dashboard/insights/promotion-suggestions",
}
