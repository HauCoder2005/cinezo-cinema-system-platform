"""Specification: mỗi rule chất lượng là một đối tượng nhỏ, test riêng, thêm/bớt qua danh sách."""

import json
import re
from collections import Counter
from collections.abc import Callable, Iterable, Mapping, Sequence
from typing import Any, Literal, Protocol

from jsonschema import Draft202012Validator  # type: ignore[import-untyped]
from pydantic import BaseModel, ConfigDict

from cinezo_data.models import Sample
from cinezo_data.split import normalize_query


class RuleResult(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    rule: str
    sample_id: str
    passed: bool
    message: str = ""


class QualityRule(Protocol):
    @property
    def name(self) -> str: ...

    def check(self, sample: Sample) -> RuleResult:
        """Đánh giá một mẫu, không sửa mẫu."""
        ...


# Decimal prices, dates, times, screen formats and alphanumeric seat labels are valid user text.
_ENTITY_ID = re.compile(
    r"\b(?:rap|chi nhanh|phong|phim|suat(?: chieu)?|ghe|combo)"
    r"\s+(?:(?:so|id|ma|demo|thu)\s+)*#?\s*\d+"
    r"(?![\w\d]|[:/.-]\d|\s*(?:gio\b|phut\b|dong\b|ve\b))"
    r"|\b(?:id|ma (?:rap|chi nhanh|phong|phim|suat|ghe|combo))\s*[:#=]?\s*\d+\b"
    r"|\b(?:cinema|branch|room|movie|showtime|seat|combo)[_ ]ids?\s*[:#=]?\s*\d+\b"
)


class NoEntityIdInQuery:
    name = "no_entity_id_in_query"

    @staticmethod
    def find(text: str) -> str | None:
        match = _ENTITY_ID.search(normalize_query(text))
        return match[0] if match else None

    def check(self, sample: Sample) -> RuleResult:
        match = self.find(sample.messages[-1].content)
        return RuleResult(
            rule=self.name, sample_id=sample.sample_id, passed=match is None, message=match or ""
        )


def suffix_distribution(samples: Iterable[Sample]) -> dict[str, tuple[int, Counter[str]]]:
    distribution: dict[str, tuple[int, Counter[str]]] = {}
    for row in samples:
        agent = row.agent.value
        total, counts = distribution.get(agent, (0, Counter()))
        words = re.findall(r"\b\w+\b", normalize_query(row.messages[-1].content))
        if len(words) >= 3:
            counts[" ".join(words[-3:])] += 1
        distribution[agent] = total + 1, counts
    return distribution


def assert_suffix_diversity(samples: Iterable[Sample], maximum: float = 0.15) -> None:
    for agent, (total, counts) in suffix_distribution(samples).items():
        if counts:
            phrase, count = counts.most_common(1)[0]
            if count / total > maximum:
                raise ValueError(f"suffix_diversity: {agent}: {phrase} ({count}/{total})")


class JsonFieldsParseable:
    """Raw-record specification, evaluated before a Sample can exist."""

    name = "json_parseable"

    def check(self, record: Mapping[str, Any]) -> RuleResult:
        try:
            tools = json.loads(str(record["tools"]))
            answers = json.loads(str(record["answers"]))
            passed = isinstance(tools, list) and isinstance(answers, list)
        except (KeyError, TypeError, ValueError):
            passed = False
        return RuleResult(rule=self.name, sample_id=f"xlam.{record.get('id', 'unknown')}", passed=passed)


class ExpectedToolsAvailable:
    """Mọi ``expected_calls[*].name`` phải có trong ``sample.tools``."""

    name = "expected_tools_available"

    def check(self, sample: Sample) -> RuleResult:
        names = {tool.name for tool in sample.xlam_tools or sample.tools}
        missing = sorted({call.name for call in sample.expected_calls} - names)
        return RuleResult(
            rule=self.name, sample_id=sample.sample_id, passed=not missing, message=", ".join(missing)
        )


class RequiredArgumentsPresent:
    """Mỗi expected call phải có đủ tham số ``required`` theo JSON Schema của tool."""

    name = "required_arguments_present"

    def check(self, sample: Sample) -> RuleResult:
        tools = {tool.name: tool for tool in sample.xlam_tools or sample.tools}
        missing = [
            f"{call.name}.{name}"
            for call in sample.expected_calls
            if (tool := tools.get(call.name))
            for name in tool.parameters.get("required", [])
            if name not in call.arguments
        ]
        return RuleResult(
            rule=self.name, sample_id=sample.sample_id, passed=not missing, message=", ".join(missing)
        )


class LastMessageIsUser:
    """Hội thoại đầu vào phải kết thúc bằng lượt ``user`` khác rỗng."""

    name = "last_message_is_user"

    def check(self, sample: Sample) -> RuleResult:
        passed = bool(
            sample.messages and sample.messages[-1].role == "user" and sample.messages[-1].content.strip()
        )
        return RuleResult(rule=self.name, sample_id=sample.sample_id, passed=passed)


class ArgumentsKnown:
    name = "arguments_known"

    def check(self, sample: Sample) -> RuleResult:
        tools = {tool.name: tool for tool in sample.xlam_tools or sample.tools}
        unknown = [
            f"{call.name}.{name}"
            for call in sample.expected_calls
            if (tool := tools.get(call.name))
            for name in call.arguments
            if name not in tool.parameters.get("properties", {})
        ]
        return RuleResult(
            rule=self.name, sample_id=sample.sample_id, passed=not unknown, message=", ".join(unknown)
        )


class ArgumentTypesMatch:
    name = "argument_types_match"

    def check(self, sample: Sample) -> RuleResult:
        tools = {tool.name: tool for tool in sample.xlam_tools or sample.tools}
        bad: list[str] = []
        for call in sample.expected_calls:
            tool = tools.get(call.name)
            if tool is None:
                continue
            props = tool.parameters.get("properties", {})
            for name, value in call.arguments.items():
                if (
                    name in props
                    and "type" in props[name]
                    and not Draft202012Validator(props[name]).is_valid(value)
                ):
                    bad.append(f"{call.name}.{name}")
        return RuleResult(rule=self.name, sample_id=sample.sample_id, passed=not bad, message=", ".join(bad))


_NUMBER_TEXT = re.compile(r"[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?")


def _default_kind(prop: Mapping[str, Any]) -> Literal["empty", "stringified", "mismatch"]:
    """Phân loại một default KHÔNG hợp lệ theo schema của tham số.

    - ``empty``: ``None`` ở mọi kiểu, hoặc ``""`` ở tham số không phải string.
    - ``stringified``: số bọc trong chuỗi (``'250'`` cho ``int``) mà bỏ ngoặc thì hợp lệ.
    - ``mismatch``: còn lại, sai kiểu thật (``0.7`` cho ``int``, ``'0.5'`` cho ``int``).
    Chỉ phân loại, không ép kiểu: adapter giữ nguyên giá trị gốc.
    """
    value = prop["default"]
    if value is None or (value == "" and prop.get("type") != "string"):
        return "empty"
    if (
        isinstance(value, str)
        and prop.get("type") in {"integer", "number"}
        and _NUMBER_TEXT.fullmatch(value.strip())
    ):
        number = float(value)
        unwrapped: float | int = (
            int(number) if number.is_integer() and "." not in value and "e" not in value.lower() else number
        )
        if Draft202012Validator(prop).is_valid(unwrapped):
            return "stringified"
    return "mismatch"


def _invalid_defaults(sample: Sample, kind: str) -> list[str]:
    return [
        f"{tool.name}.{name}"
        for tool in sample.xlam_tools
        for name, prop in tool.parameters.get("properties", {}).items()
        if "default" in prop
        and "type" in prop
        and not Draft202012Validator(prop).is_valid(prop["default"])
        and _default_kind(prop) == kind
    ]


class EmptyDefault:
    """INFO: default rỗng (``None``/``""``) ở tham số không phải string (xLAM: "không có default")."""

    name = "empty_default"

    def check(self, sample: Sample) -> RuleResult:
        bad = _invalid_defaults(sample, "empty")
        return RuleResult(rule=self.name, sample_id=sample.sample_id, passed=not bad, message=", ".join(bad))


class StringifiedDefault:
    """INFO: default số bọc trong chuỗi (``'250'`` cho ``int``); giữ nguyên giá trị, không ép kiểu."""

    name = "stringified_default"

    def check(self, sample: Sample) -> RuleResult:
        bad = _invalid_defaults(sample, "stringified")
        return RuleResult(rule=self.name, sample_id=sample.sample_id, passed=not bad, message=", ".join(bad))


class DefaultTypeMismatch:
    """WARNING: default sai kiểu thật (ví dụ ``0.7`` cho ``int``), không phải rỗng hay số bọc chuỗi."""

    name = "default_type_mismatch"

    def check(self, sample: Sample) -> RuleResult:
        bad = _invalid_defaults(sample, "mismatch")
        return RuleResult(rule=self.name, sample_id=sample.sample_id, passed=not bad, message=", ".join(bad))


class MeaningfulDescriptions:
    name = "meaningful_descriptions"

    def check(self, sample: Sample) -> RuleResult:
        bad = [
            tool.name
            for tool in sample.xlam_tools
            if len(tool.description.split()) < 3
            or tool.description.strip().lower() in {"python", "java", "javascript"}
        ]
        return RuleResult(rule=self.name, sample_id=sample.sample_id, passed=not bad, message=", ".join(bad))


class KnownTypes:
    name = "known_types"

    def check(self, sample: Sample) -> RuleResult:
        bad = [
            f"{tool.name}.{name}"
            for tool in sample.xlam_tools
            for name, prop in tool.parameters.get("properties", {}).items()
            if "x-original-type" in prop
            and "type" not in prop
            and not str(prop["x-original-type"]).startswith("Callable[")
        ]
        return RuleResult(rule=self.name, sample_id=sample.sample_id, passed=not bad, message=", ".join(bad))


class UniqueQuery:
    """Giữ bản xuất hiện đầu tiên (``id`` nhỏ nhất) của mỗi query; các bản lặp sau là ERROR.

    Không phụ thuộc thứ tự duyệt: chỉ mục ``query → id nhỏ nhất`` được tính trước trên toàn bộ bản ghi
    thô, kể cả bản ghi không parse được.
    """

    name = "unique_query"

    def __init__(self, first_id_by_query: Mapping[str, int]) -> None:
        self._first_id_by_query = first_id_by_query

    @classmethod
    def from_records(cls, records: Iterable[tuple[int, str]]) -> "UniqueQuery":
        first: dict[str, int] = {}
        for record_id, query in records:
            if query not in first or record_id < first[query]:
                first[query] = record_id
        return cls(first)

    def check(self, sample: Sample) -> RuleResult:
        query = sample.messages[-1].content
        record_id = sample.source.record_id if sample.source else None
        first = self._first_id_by_query.get(query)
        passed = bool(query.strip()) and record_id is not None and first == int(record_id)
        message = "" if passed else f"first_id={first}"
        return RuleResult(rule=self.name, sample_id=sample.sample_id, passed=passed, message=message)


class MaxCalls:
    """Mẫu có nhiều hơn ``max_calls`` lời gọi: giữ trong processed, gắn cờ ``exclude_from_mix``."""

    name = "max_calls"

    def __init__(self, max_calls: int) -> None:
        self.max_calls = max_calls

    def check(self, sample: Sample) -> RuleResult:
        count = len(sample.expected_calls)
        return RuleResult(
            rule=self.name, sample_id=sample.sample_id, passed=count <= self.max_calls, message=str(count)
        )


def _parameter_parts(name: str) -> tuple[str, ...]:
    """Split snake_case and camelCase without substring matching."""
    separated = re.sub(r"([A-Z]+)([A-Z][a-z])", r"\1_\2", name)
    separated = re.sub(r"([a-z0-9])([A-Z])", r"\1_\2", separated)
    return tuple(part for part in separated.lower().split("_") if part)


def sensitive_parameter_matches(
    sample: Sample, segments: Sequence[str], exact_names: Sequence[str], allowlist: Sequence[str] = ()
) -> tuple[tuple[str, str], ...]:
    """Return tool and parameter names that match a complete sensitive segment or name."""
    sensitive_segments = {item.lower() for item in segments}
    sensitive_exact = {item.lower() for item in exact_names}
    allowed_names = set(allowlist)
    matches: list[tuple[str, str]] = []
    for tool in sample.xlam_tools:
        for name in tool.parameters.get("properties", {}):
            parts = _parameter_parts(name)
            canonical = "_".join(parts)
            if canonical in allowed_names:
                continue
            if canonical in sensitive_exact or sensitive_segments.intersection(parts):
                matches.append((tool.name, name))
    return tuple(matches)


class SensitiveCredentials:
    """FLAG: keep a sample but exclude tools that expose credential-shaped parameters from mixing."""

    name = "sensitive_credentials"

    def __init__(
        self, segments: Sequence[str], exact_names: Sequence[str], allowlist: Sequence[str] = ()
    ) -> None:
        self.segments = tuple(segments)
        self.exact_names = tuple(exact_names)
        self.allowlist = tuple(allowlist)

    def check(self, sample: Sample) -> RuleResult:
        matches = sensitive_parameter_matches(sample, self.segments, self.exact_names, self.allowlist)
        return RuleResult(
            rule=self.name,
            sample_id=sample.sample_id,
            passed=not matches,
            message=", ".join(f"{tool}.{parameter}" for tool, parameter in matches),
        )


class TokenBudget:
    name = "token_budget"

    def __init__(self, max_tokens: int, token_counter: Callable[[Sample], int] | None = None) -> None:
        self.max_tokens = max_tokens
        self.token_counter = token_counter

    def check(self, sample: Sample) -> RuleResult:
        if self.token_counter is None:
            return RuleResult(
                rule=self.name,
                sample_id=sample.sample_id,
                passed=True,
                message="not_evaluated: tokenizer unavailable",
            )
        count = self.token_counter(sample)
        return self.check_count(sample.sample_id, count)

    def check_count(self, sample_id: str, count: int) -> RuleResult:
        """Evaluate a count already produced by the tokenizer for this sample."""
        return RuleResult(
            rule=self.name, sample_id=sample_id, passed=count <= self.max_tokens, message=str(count)
        )


def run_rules(samples: Iterable[Sample], rules: Sequence[QualityRule]) -> list[RuleResult]:
    """Chạy mọi rule trên mọi mẫu, trả toàn bộ kết quả (kể cả passed) để báo cáo."""
    return [rule.check(sample) for sample in samples for rule in rules]
