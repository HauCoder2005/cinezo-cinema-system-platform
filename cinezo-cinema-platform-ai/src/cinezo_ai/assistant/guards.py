"""Deterministic checks that never substitute a model-selected tool or argument."""

import csv
import re
import unicodedata
from functools import cache

from cinezo_ai.assistant.settings import DATA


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
    with (DATA / "demo/catalog/v2/cinema_alias.csv").open(encoding="utf-8-sig", newline="") as stream:
        return tuple((row["cinema_id"], cinema_name(row["alias"])) for row in csv.DictReader(stream))


def cinema_grounded(search: str, question: str) -> bool:
    requested, source = cinema_name(search), cinema_name(question)
    if contains_phrase(requested, source):
        return True
    identities = {ident for ident, alias in cinema_aliases() if alias == requested and alias}
    return any(ident in identities and contains_phrase(alias, source) for ident, alias in cinema_aliases())


def title_grounded(title: str, question: str) -> bool:
    words, source = normalized_words(title), set(normalized_words(question))
    return bool(words) and sum(word in source for word in words) * 2 >= len(words)


def asks_for_seats(question: str) -> bool:
    words = " ".join(normalized_words(question))
    return any(contains_phrase(phrase, words) for phrase in ("ghe", "cho ngoi", "cho trong", "con cho"))
