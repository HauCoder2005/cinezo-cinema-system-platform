"""Explicit empty/mock business results, never production measurements."""

from datetime import date, timedelta
from typing import Any


def payload(name: str, args: dict[str, Any]) -> dict[str, Any]:
    branch = args.get("branch_id")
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
    if name == "get_promotion_performance":
        return promotions
    if name == "forecast_revenue":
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
    if name == "predict_occupancy":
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
    if name == "get_low_occupancy_showtimes":
        return dict(**period, items=[])
    if name in {"recommend_showtime_changes", "suggest_promotions"}:
        return dict(
            cinemaId=branch,
            weeks=args.get("weeks", 8),
            items=[],
            pastPromotions=promotions if name == "suggest_promotions" else None,
        )
    if name == "get_concession_performance":
        return dict(**period, ticketOrders=0, ordersWithConcessions=0, attachRate=0.0, revenue=0.0, items=[])
    return {}
