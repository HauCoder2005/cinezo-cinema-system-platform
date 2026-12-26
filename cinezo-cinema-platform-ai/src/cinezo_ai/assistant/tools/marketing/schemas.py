"""Public movie facts and the exact shape of each advertising draft."""

from pydantic import BaseModel, ConfigDict, Field, NonNegativeInt, PositiveInt

from cinezo_ai.assistant.enums import Channel
from cinezo_ai.assistant.tools.core.parsing import ReadData
from cinezo_ai.assistant.tools.insights.schemas import Window

NOTICE = "Bản nháp — cần duyệt trước khi đăng"


class MovieFacts(ReadData):
    movieId: PositiveInt
    title: str
    genres: str | None
    duration: PositiveInt
    rating: str | None
    synopsis: str | None
    releaseDate: str | None
    status: str


class ActivePromotion(ReadData):
    code: str
    description: str | None
    discountType: str
    discountValue: float = Field(ge=0, allow_inf_nan=False)


class Brief(ReadData):
    revenueBasis: str = "NET_ORDER_INCLUDING_CONCESSIONS"
    cinemaId: PositiveInt | None
    startDate: str
    endDate: str
    movie: MovieFacts
    tickets: NonNegativeInt
    netRevenue: float = Field(ge=0, allow_inf_nan=False)
    bestWindows: list[Window]
    activePromotions: list[ActivePromotion]
    upcomingShowtimes: NonNegativeInt


class Poster(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    headline: str = Field(min_length=1, max_length=60)
    subline: str = Field(min_length=1, max_length=90)
    cta: str = Field(min_length=1, max_length=30)
    layout_hint: str = Field(min_length=1, max_length=120)


class Facebook(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    headline: str = Field(min_length=1, max_length=100)
    tagline: str = Field(min_length=1, max_length=150)
    body: str = Field(min_length=1, max_length=1000)
    call_to_action: str = Field(min_length=1, max_length=60)
    hashtags: list[str] = Field(max_length=5)


class Sms(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    text: str = Field(min_length=1, max_length=160)


MODELS: dict[str, type[BaseModel]] = {Channel.POSTER: Poster, Channel.FACEBOOK: Facebook, Channel.SMS: Sms}
