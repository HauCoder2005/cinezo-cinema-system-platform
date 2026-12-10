"""Phân loại hàm xLAM (Strategy): ``api_like`` (truy vấn dữ liệu/dịch vụ) và ``compute_like`` (tính toán).

Mục đích: ưu tiên mẫu ``api_like`` khi trộn xLAM với dữ liệu Cinezo, vì tool Cinezo đều là truy vấn
backend. Bản đầu dựa trên luật; có thể thay bằng Strategy khác (ví dụ model) mà không sửa pipeline.
"""

import re
from collections.abc import Iterable
from enum import StrEnum
from typing import Protocol

from cinezo_data.models import Sample, XlamTool


class FunctionCategory(StrEnum):
    API_LIKE = "api_like"
    COMPUTE_LIKE = "compute_like"


class FunctionCategorizer(Protocol):
    @property
    def name(self) -> str: ...

    def categorize(self, tool: XlamTool) -> FunctionCategory:
        """Phân loại một hàm theo tên và mô tả; không I/O, không trạng thái."""
        ...


_API_NAME_VERBS = frozenset(
    {
        "get", "search", "list", "fetch", "retrieve", "query", "lookup", "find", "browse", "download",
        "autocomplete", "top", "latest", "trending", "v1", "v2", "v3", "api",
    }
)  # fmt: skip
_COMPUTE_NAME_VERBS = frozenset(
    {
        "calculate", "calc", "compute", "is", "are", "has", "can", "count", "sort", "reverse", "merge",
        "convert", "solve", "simulate", "estimate", "predict", "generate", "validate", "check", "split",
        "flatten", "remove", "format", "encode", "decode",
    }
)  # fmt: skip
_COMPUTE_TERMS = frozenset(
    {
        "area", "average", "mean", "median", "std", "deviation", "variance", "factorial", "fibonacci",
        "prime", "sum", "gcd", "lcm", "velocity", "probability", "distance", "matrix", "integral",
        "derivative", "palindrome", "anagram", "parentheses", "power", "square", "cube", "binary",
        "permutation", "permutations", "interest", "growth", "polynomial", "equation", "angle",
        "density", "frequency", "vowels", "subarray", "subsequence", "substring", "intervals",
        "investment", "triangle", "circle", "rectangle", "percentage", "temperature", "string",
    }
)  # fmt: skip
_API_NAME_TERMS = frozenset(
    {"list", "info", "details", "detail", "data", "search", "profile", "stats", "statistics", "news",
     "history", "quotes", "prices", "feed", "trending", "latest"}
)  # fmt: skip
# Mô tả nhắc tới dịch vụ/nguồn dữ liệu bên ngoài là tín hiệu mạnh nhất của api_like.
_API_DESCRIPTION = re.compile(
    r"\b(api|rapidapi|endpoint|service|server|database|platform|website|portal)\b", re.IGNORECASE
)
_API_DESCRIPTION_VERBS = frozenset(
    {"fetch", "fetches", "retrieve", "retrieves", "get", "gets", "search", "searches", "query", "queries",
     "list", "lists", "download", "downloads", "look", "looks", "lookup"}
)  # fmt: skip
_COMPUTE_DESCRIPTION_VERBS = frozenset(
    {"calculate", "calculates", "compute", "computes", "check", "checks", "determine", "determines",
     "count", "counts", "sort", "sorts", "reverse", "reverses", "merge", "merges", "convert",
     "converts", "solve", "solves", "simulate", "simulates", "estimate", "estimates", "find", "finds",
     "generate", "generates", "validate", "validates", "split", "splits", "remove", "removes"}
)  # fmt: skip


def _name_tokens(name: str) -> list[str]:
    spaced = re.sub(r"(?<=[a-z0-9])(?=[A-Z])", "_", name)
    return [token for token in re.split(r"[^A-Za-z0-9]+", spaced.lower()) if token]


class RuleBasedCategorizer:
    """Cộng điểm theo tín hiệu; hòa điểm nghiêng về ``compute_like`` (không ưu tiên nhầm khi trộn).

    - Mô tả nhắc API/dịch vụ/nguồn dữ liệu: +3 api (tín hiệu quyết định so với hai tín hiệu compute).
    - Động từ đầu mô tả: fetch/retrieve/get/search… +1 api; calculate/check/find… +1 compute.
    - Token đầu của tên: get/search/list… +1 api; calculate/is/sort… +1 compute.
    - Token sau của tên là thuật ngữ dữ liệu (list/info/details…): +1 api.
    - Tên chứa thuật ngữ toán/khoa học/chuỗi: +1 compute.
    """

    name = "rule_based_v1"

    def categorize(self, tool: XlamTool) -> FunctionCategory:
        tokens = _name_tokens(tool.name)
        words = re.findall(r"[a-z]+", tool.description.lower())
        api = compute = 0
        if _API_DESCRIPTION.search(tool.description):
            api += 3
        if words and words[0] in _API_DESCRIPTION_VERBS:
            api += 1
        if words and words[0] in _COMPUTE_DESCRIPTION_VERBS:
            compute += 1
        if tokens and tokens[0] in _API_NAME_VERBS:
            api += 1
        if tokens and tokens[0] in _COMPUTE_NAME_VERBS:
            compute += 1
        if _API_NAME_TERMS.intersection(tokens[1:]):
            api += 1
        if _COMPUTE_TERMS.intersection(tokens):
            compute += 1
        return FunctionCategory.API_LIKE if api > compute else FunctionCategory.COMPUTE_LIKE


def categorize_sample(sample: Sample, categorizer: FunctionCategorizer) -> FunctionCategory:
    """Mẫu là ``api_like`` nếu ít nhất một hàm được gọi là ``api_like``; tool không được gọi bị bỏ qua."""
    tools = {tool.name: tool for tool in sample.xlam_tools}
    called: Iterable[XlamTool] = (tools[call.name] for call in sample.expected_calls if call.name in tools)
    categories = {categorizer.categorize(tool) for tool in called}
    return (
        FunctionCategory.API_LIKE
        if FunctionCategory.API_LIKE in categories
        else FunctionCategory.COMPUTE_LIKE
    )
