from cinezo_ai.assistant.enums import ToolName

REVENUE = "/api/admin/dashboard/reports/revenue"
OCCUPANCY = "/api/admin/dashboard/reports/occupancy"

REPORT_PATHS: dict[str, str] = {
    ToolName.GET_PROMOTION_PERFORMANCE: "/api/admin/dashboard/reports/promotions",
    ToolName.FORECAST_REVENUE: "/api/admin/dashboard/reports/revenue-forecast",
    ToolName.PREDICT_OCCUPANCY: "/api/admin/dashboard/reports/occupancy-forecast",
    ToolName.GET_CONCESSION_PERFORMANCE: "/api/admin/dashboard/reports/concessions",
}
