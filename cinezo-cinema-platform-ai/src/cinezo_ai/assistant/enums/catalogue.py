from .base import TextEnum


class MovieStatus(TextEnum):
    NOW_SHOWING = "NOW_SHOWING"
    COMING_SOON = "COMING_SOON"
    ENDED = "ENDED"


class TimeSlot(TextEnum):
    MORNING = "MORNING"
    AFTERNOON = "AFTERNOON"
    EVENING = "EVENING"
    LATE = "LATE"


class PolicyStatus(TextEnum):
    DRAFT = "DRAFT"
    APPROVED = "APPROVED"
