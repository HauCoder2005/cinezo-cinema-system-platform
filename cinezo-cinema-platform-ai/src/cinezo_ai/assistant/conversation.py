"""Resolve short customer follow-ups from this request's named catalogue entities."""

import re
import unicodedata
from collections.abc import Sequence
from typing import Protocol

from cinezo_ai.assistant.guards import business_branch_hints, normalized_words
from cinezo_ai.assistant.routing import movie_matches
from cinezo_ai.assistant.tools.cinemas.directory import Branch


class Turn(Protocol):
    @property
    def role(self) -> str: ...

    @property
    def content(self) -> str: ...


def plain(text: str) -> str:
    return " ".join(normalized_words(text))


def followup(question: str) -> bool:
    text = plain(question)
    if re.search(r"\b(?:toi ten|ten toi|tai khoan|ve cua|phim nao|nhung phim)\b", text):
        return False
    return bool(
        re.search(r"\b(?:phim|rap|lich chieu|suat chieu) (?:do|nay|vua roi|tren)\b", text)
        or re.search(r"\b(?:thi sao|con ngay|con hom|con toi|con sang|con chieu)\b", text)
        or (
            len(text.split()) <= 12
            and re.search(r"\b(?:lich chieu|noi dung|chieu luc nao|bao gio chieu)\b", text)
        )
    )


def surface(text: str, phrases: Sequence[str]) -> tuple[int, int] | None:
    """Find folded tokens but keep positions in the original NFC Vietnamese string."""
    spans = list(re.finditer(r"[^\W_]+", text))
    words = [plain(match[0]) for match in spans]
    for phrase in phrases:
        wanted = phrase.split()
        for index in range(len(words) - len(wanted) + 1):
            if words[index : index + len(wanted)] == wanted:
                return spans[index].start(), spans[index + len(wanted) - 1].end()
    return None


def period(question: str) -> str | None:
    if date := re.search(r"\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}/\d{1,2}(?:/\d{4})?)\b", question):
        return date[0]
    phrases = (
        "toi ngay mai",
        "sang ngay mai",
        "chieu ngay mai",
        "toi hom nay",
        "sang hom nay",
        "chieu hom nay",
        "hom nay",
        "ngay mai",
        "ngay kia",
        "toi nay",
        "sang nay",
        "chieu nay",
        "toi mai",
        "sang mai",
        "chieu mai",
    )
    found = surface(question, phrases)
    return question[found[0] : found[1]] if found else None


def movie_mentions(question: str, movies: tuple[tuple[int, str], ...]) -> list[tuple[int, str]]:
    words = plain(question)
    if re.search(r"\b(?:toi ten|ten toi|tai khoan)\b", words):
        return []
    return movie_matches(question, movies)


def resolve(
    question: str, turns: Sequence[Turn], movies: tuple[tuple[int, str], ...], branches: tuple[Branch, ...]
) -> str:
    """Only user-named entities count; lists or instructions in assistant replies do not select one."""
    question = unicodedata.normalize("NFC", question)
    movie: str | None = None
    branch: str | None = None
    when: str | None = None
    showtime_context = False
    for turn in list(turns)[-10:-1]:
        if turn.role != "user":
            continue
        text = unicodedata.normalize("NFC", turn.content)
        text_plain = plain(text)
        if re.search(r"\b(?:lich chieu|suat chieu|chieu luc|may gio|bao gio chieu)\b", text_plain):
            showtime_context = True
        elif re.search(r"\b(?:noi dung|ke ve|tom tat|gioi thieu|thoi luong)\b", text_plain):
            showtime_context = False
        matches = movie_mentions(text, movies)
        if matches:
            movie = matches[0][1] if len(matches) == 1 else None
        elif "phim" in normalized_words(text) and not followup(text):
            movie = None
        mentioned, _ = business_branch_hints(text, branches)
        if mentioned:
            branch = (
                next((name for ident, name, _ in branches if ident in mentioned), None)
                if len(mentioned) == 1
                else None
            )
        elif "rap" in normalized_words(text) and not followup(text):
            branch = None
        if current_period := period(text):
            when = current_period

    current_movies = movie_mentions(question, movies)
    if current_movies:
        movie = current_movies[0][1] if len(current_movies) == 1 else None
    elif not surface(question, ("phim do", "phim nay", "phim vua roi", "phim tren")):
        words = normalized_words(question)
        if "phim" in words and words.index("phim") < len(words) - 1:
            movie = None
    current_branches, _ = business_branch_hints(question, branches)
    explicit_location = re.search(r"\b(?:o|tai)\b", plain(question))
    branch_reference = surface(question, ("rap do", "rap nay", "rap vua roi", "chi nhanh do"))
    if current_branches or (explicit_location and not branch_reference):
        branch = None

    result = question
    if (
        showtime_context
        and period(question)
        and not re.search(r"\b(?:lich chieu|suat chieu|chieu luc|may gio|bao gio chieu)\b", plain(question))
    ):
        result = "Lịch chiếu " + result
    if movie and not current_movies:
        reference = surface(result, ("bo phim do", "phim do", "phim nay", "phim vua roi", "phim tren"))
        if reference:
            result = result[: reference[0]] + "phim " + movie + result[reference[1] :]
        else:
            reference = surface(result, ("lich chieu do", "suat chieu do"))
            if reference:
                result = result[: reference[0]] + "lịch chiếu phim " + movie + result[reference[1] :]
            else:
                result += " — phim " + movie
    if branch:
        if branch_reference:
            reference = surface(result, ("rap do", "rap nay", "rap vua roi", "chi nhanh do"))
            if reference:
                result = result[: reference[0]] + branch + result[reference[1] :]
        else:
            result += " tại " + branch
    if when and not period(question) and re.search(r"\b(?:lich|chieu|suat|ghe|gia)\b", plain(question)):
        result += " " + when
    return result


def source_title(generated: str, question: str) -> str | None:
    """Keep an explicit query's spelling; never guess a Telex correction or invent a title."""
    text = unicodedata.normalize("NFC", question)
    folded = plain(generated)
    if folded and (found := surface(text, (folded,))):
        return text[found[0] : found[1]]
    quoted = [match[1] for match in re.finditer(r'["“«]([^"”»]+)["”»]', text)]
    if len(quoted) == 1 and "phim" in normalized_words(text):
        return quoted[0].strip()
    spans = list(re.finditer(r"[^\W_]+", text))
    words = [plain(match[0]) for match in spans]
    wanted = folded.split()
    if not wanted or len(wanted) > 12:
        return None
    candidates = set()
    for start in range(len(words) - len(wanted) + 1):
        source = words[start : start + len(wanted)]
        # The model sometimes emits the tone key after an otherwise exact word: Hữu -> huux.
        # Match only existing source tokens, rather than converting the user's input as Telex.
        if all(
            actual == predicted or any(predicted == actual + tone for tone in "sfrxj")
            for actual, predicted in zip(source, wanted, strict=True)
        ):
            candidates.add(text[spans[start].start() : spans[start + len(wanted) - 1].end()])
    return next(iter(candidates)) if len(candidates) == 1 else None
