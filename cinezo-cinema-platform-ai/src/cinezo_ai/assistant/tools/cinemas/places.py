"""Place names as customers type them: "TP HCM", "sai gon", "Thành phố Hồ Chí Minh"."""

import re
import unicodedata
from collections.abc import Mapping
from typing import Any

ALIASES = {
    "hcmc": "ho chi minh",
    "hcm": "ho chi minh",
    "sai gon": "ho chi minh",
    "saigon": "ho chi minh",
    "hn": "ha noi",
    "hanoi": "ha noi",
    "danang": "da nang",
}
# Longest first, so "khu vuc" is removed before "khu".
LEADING = ("khu vuc", "minh o", "em o", "toi o", "tinh", "khu", "rap", "gan", "tai", "o")
TRAILING = ("nhe", "nha", "a", "di")
# Any of these means the customer asked something instead of naming a place.
NOT_A_PLACE = (
    "phim",
    "suat",
    "ghe",
    "bao nhieu",
    "may gio",
    "ngay mai",
    "hom nay",
    "toi nay",
    "nao",
    "o dau",
    "dau cung",
    "gi",
    "khong",
    "gan toi",
    "gan nha",
    "gan day",
)
MAX_WORDS = 7


def fold(text: str) -> str:
    """Lower case, no accents, single spaces: the form both sides are compared in."""
    plain = unicodedata.normalize("NFD", text.casefold().replace("đ", "d"))
    return " ".join(re.findall(r"[^\W_]+", "".join(c for c in plain if not unicodedata.combining(c))))


def has(phrase: str, text: str) -> bool:
    return f" {phrase} " in f" {text} "


def canonical(text: str) -> str:
    folded = re.sub(r"\b(?:quan|q) ?(\d+)\b", r"quan \1", fold(text).replace("tphcm", "tp hcm"))
    for alias, name in ALIASES.items():
        folded = re.sub(rf"\b{alias}\b", name, folded)
    # "Quận 1 HCM" and "Quận 1, TP. Hồ Chí Minh" must read the same.
    return " ".join(re.sub(r"\b(?:thanh pho|tp)\b", " ", folded).split())


def keyword(text: str) -> str:
    """The place itself: "ở Thành phố Hồ Chí Minh nhé" becomes "ho chi minh"."""
    place = canonical(text)
    while prefix := next((p for p in LEADING if place.startswith(p + " ")), None):
        place = place[len(prefix) + 1 :]
    while suffix := next((s for s in TRAILING if place.endswith(" " + s)), None):
        place = place[: -len(suffix) - 1]
    return place


def is_exact(text: str) -> bool:
    """Accented and without a nickname or city prefix: a second, looser search cannot find more."""
    return keyword(text) == fold(text) != " ".join(text.casefold().split())


def is_answer(text: str) -> bool:
    """A reply to "which area?" that names a place, not a new question."""
    place = keyword(text)
    return (
        bool(place) and len(place.split()) <= MAX_WORDS and not any(has(p, fold(text)) for p in NOT_A_PLACE)
    )


def matches(row: Mapping[str, Any], search: str) -> bool:
    place = keyword(search)
    return bool(place) and has(place, canonical(f"{row.get('name', '')} {row.get('address', '')}"))
