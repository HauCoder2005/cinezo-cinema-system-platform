from .base import TextEnum


class Channel(TextEnum):
    POSTER = "poster"
    FACEBOOK = "facebook"
    SMS = "sms"


class Tone(TextEnum):
    FRIENDLY = "friendly"
    EXCITING = "exciting"
    PREMIUM = "premium"


class DraftSource(TextEnum):
    MODEL = "model"
    TEMPLATE = "template"
