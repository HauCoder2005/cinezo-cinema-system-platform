"""Deterministic checks that never substitute a model-selected tool or argument."""

import csv
import re
import unicodedata
from functools import cache

from cinezo_ai.assistant.enums import MovieStatus
from cinezo_ai.assistant.settings import DATA
from cinezo_ai.assistant.tools.cinemas import places


def normalized_words(text: str) -> list[str]:
    plain = "".join(
        char
        for char in unicodedata.normalize("NFD", text.casefold().replace("đ", "d"))
        if not unicodedata.combining(char)
    )
    return re.findall(r"[^\W_]+", plain)


def cinema_name(text: str) -> str:
    words = " ".join(
        word
        for word in normalized_words(text)
        if word
        not in {
            "cinezo",
            "rap",
            "chi",
            "nhanh",
            "cum",
        }
    )
    return re.sub(r"\b(?:quan|q)\s*(\d+)\b", r"q\1", words)


def contains_phrase(phrase: str, text: str) -> bool:
    return bool(phrase) and f" {phrase} " in f" {text} "


@cache
def cinema_aliases() -> tuple[tuple[str, str], ...]:
    path = DATA / "demo/catalog/v2/cinema_alias.csv"
    if not path.is_file():
        return ()
    with path.open(encoding="utf-8-sig", newline="") as stream:
        return tuple((row["cinema_id"], cinema_name(row["alias"])) for row in csv.DictReader(stream))


def cinema_grounded(search: str, question: str) -> bool:
    requested, source = cinema_name(search), cinema_name(question)
    if contains_phrase(requested, source):
        return True
    place = places.keyword(search)
    if place and places.has(place, places.canonical(question)):
        return True
    identities = {ident for ident, alias in cinema_aliases() if alias == requested and alias}
    return any(ident in identities and contains_phrase(alias, source) for ident, alias in cinema_aliases())


def title_grounded(title: str, question: str) -> bool:
    words, source = normalized_words(title), set(normalized_words(question))
    return bool(words) and sum(word in source for word in words) * 2 >= len(words)


def asks_for_seats(question: str) -> bool:
    words = " ".join(normalized_words(question))
    return any(contains_phrase(phrase, words) for phrase in ("ghe", "cho ngoi", "cho trong", "con cho"))


def business_branch_hints(
    question: str,
    catalogue: tuple[tuple[int, str, tuple[str, ...]], ...] | None = None,
) -> tuple[set[int], str | None]:
    """Directory aliases identify intent; trusted context remains the authority."""
    from cinezo_ai.assistant.prompt import branch_catalogue
    from cinezo_ai.assistant.routing import has_keywords

    catalogue = branch_catalogue() if catalogue is None else catalogue
    plain = " ".join(normalized_words(question))
    canonical = cinema_name(question)
    mentioned = {
        ident
        for ident, name, aliases in catalogue
        if any(contains_phrase(cinema_name(alias), canonical) for alias in (name, *aliases))
    }
    explicit = {int(value) for value in re.findall(r"\b(?:chi nhanh|rap)\s+(?:id\s+)?(\d+)\b", plain)}
    if mentioned:
        search = next(
            aliases[0] if aliases else name for ident, name, aliases in catalogue if ident in mentioned
        )
        return mentioned | explicit, search
    if explicit:
        return explicit, None
    if has_keywords(question, "chain_scope"):
        return set(), None
    match = re.search(
        r"\b(?:(?:rap|chi nhanh|cinezo)\s+|(?=quan\s+\d))(.+?)"
        r"(?=\b(?:tu|trong|hom|thang|tuan|ngay|nam|quy|ky|doanh|toi)\b|$)",
        plain,
    )
    return set(), match[1].strip() if match and match[1].strip() else None


CUSTOMER_GUIDANCE = (
    "Mình tra cứu được phim đang chiếu, rạp, suất chiếu, ghế trống, giá vé và vé bạn đã đặt. "
    'Bạn thử hỏi kiểu: "Phim nào đang chiếu?", "Rạp Nguyễn Huệ tối nay chiếu gì?".'
)


def movie_listing_status(question: str) -> str | None:
    """Chain-wide "which movies are showing" needs no cinema; one named cinema still does."""
    words = " ".join(normalized_words(question))
    needs_context = (
        "rap",
        "chi nhanh",
        "cinezo",
        "quan",
        "o",
        "suat",
        "ghe",
        "ve",
        "gia",
        "toi nay",
        "mai",
        "luc",
    )
    if any(contains_phrase(p, words) for p in needs_context):
        return None
    if re.search(r"\bphim (?:nao|gi) (?:hien )?(?:dang|duoc) (?:duoc )?chieu\b|\bphim dang chieu\b", words):
        return MovieStatus.NOW_SHOWING
    if re.search(r"\bphim (?:nao |gi )?sap (?:duoc )?(?:chieu|ra mat|ra rap)\b", words):
        return MovieStatus.COMING_SOON
    return None


def unsupported_customer_clarify(slots: frozenset[str], question: str) -> bool:
    words = set(normalized_words(question))
    return "confirmation" in slots or (
        "booking_reference" in slots and not words & {"ve", "ma", "dat", "booking"}
    )
