"""Explicit empty/mock business results, never production measurements."""

from datetime import date, timedelta
from typing import Any

from cinezo_ai.assistant.enums import ToolName


def payload(name: str, args: dict[str, Any]) -> dict[str, Any]:
    branch = args.get("branch_id")
    if name == ToolName.GET_STAFF_ON_SHIFT:
        return dict(cinemaId=branch, date=args.get("date", date.today().isoformat()), totalStaff=0, shifts=[])
    period = dict(
        startDate=args.get("start_date", "2026-12-01"),
        endDate=args.get("end_date", "2026-12-14"),
        cinemaId=branch,
    )
    promotions = dict(
        **period,
        paidBookings=0,
        promotedBookings=0,
        promotionShare=0.0,
        totalDiscount=0.0,
        grossRevenue=0.0,
        netRevenue=0.0,
        promotions=[],
    )
    if name == ToolName.GET_PROMOTION_PERFORMANCE:
        return promotions
    if name == ToolName.FORECAST_REVENUE:
        days = [
            dict(
                date=(date.today() + timedelta(days=n + 1)).isoformat(),
                estimate=0.0,
                low=0.0,
                high=0.0,
                weeksUsed=0,
                insufficientHistory=True,
            )
            for n in range(args["horizon_days"])
        ]
        return dict(
            cinemaId=branch,
            method="same_weekday_mean_min_max_8_completed_weeks",
            weeksUsed=0,
            insufficientHistory=True,
            total=0.0,
            low=0.0,
            high=0.0,
            days=days,
        )
    if name == ToolName.PREDICT_OCCUPANCY:
        return dict(
            cinemaId=branch,
            movieId=args.get("movie_id"),
            date=args["date"],
            method="same_weekday_mean_min_max_8_completed_weeks",
            estimate=0.0,
            low=0.0,
            high=0.0,
            weeksUsed=0,
            insufficientHistory=True,
            scheduledCapacity=0,
            expectedTickets=0,
        )
    if name == ToolName.GET_LOW_OCCUPANCY_SHOWTIMES:
        return dict(**period, items=[])
    if name in {ToolName.RECOMMEND_SHOWTIME_CHANGES, ToolName.SUGGEST_PROMOTIONS}:
        return dict(
            cinemaId=branch,
            weeks=args.get("weeks", 8),
            items=[],
            pastPromotions=promotions if name == ToolName.SUGGEST_PROMOTIONS else None,
        )
    if name == ToolName.GET_CONCESSION_PERFORMANCE:
        return dict(**period, ticketOrders=0, ordersWithConcessions=0, attachRate=0.0, revenue=0.0, items=[])
    return {}
