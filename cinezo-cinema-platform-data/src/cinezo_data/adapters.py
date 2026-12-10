"""Adapter: mỗi nguồn một adapter đưa bản ghi thô về ``Sample``."""

import json
from collections.abc import Iterator
from typing import Protocol

from pydantic import BaseModel, ConfigDict

from cinezo_data.models import Sample, SourceRef, ToolCall, ToolSpec, XlamTool
from cinezo_data.sources import RawRecord
from cinezo_data.xlam_types import normalize_tool


class AdaptResult(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")

    sample: Sample | None
    errors: tuple[str, ...] = ()
    warnings: tuple[str, ...] = ()
    dropped_unsupported_distractors: tuple[str, ...] = ()


class SampleAdapter(Protocol):
    """Chuyển một bản ghi thô thành 0..n ``Sample`` (một kịch bản có thể sinh nhiều mẫu)."""

    def adapt(self, record: RawRecord) -> Iterator[Sample]:
        """Chuẩn hóa ``record``. Bản ghi không chuyển được phải báo lỗi, không bỏ qua im lặng."""
        ...


class XlamAdapter:
    """Bản ghi xLAM (``query``, ``tools``, ``answers`` dạng chuỗi JSON) → ``Sample``.

    Mỗi bản ghi là một ``scenario_id`` riêng; ``agent = generic``, ``data_origin = XLAM``.
    """

    def __init__(self, source_revision: str | None) -> None:
        self._source_revision = source_revision

    def adapt(self, record: RawRecord) -> Iterator[Sample]:
        """Parse ``tools``/``answers`` và tạo đúng một ``Sample``."""
        result = self.parse(record)
        if result.sample is not None:
            yield result.sample

    def parse(self, record: RawRecord) -> AdaptResult:
        """Return a result with error names so malformed JSON never aborts the scan."""
        try:
            raw_tools = json.loads(str(record["tools"]))
            raw_answers = json.loads(str(record["answers"]))
            if not isinstance(raw_tools, list) or not isinstance(raw_answers, list):
                return AdaptResult(sample=None, errors=("json_structure",))
            calls = tuple(ToolCall.model_validate(call) for call in raw_answers)
            names = {call.name for call in calls}
            tools: list[XlamTool] = []
            warnings: list[str] = []
            dropped: list[str] = []
            for raw_tool in raw_tools:
                if not isinstance(raw_tool, dict):
                    return AdaptResult(sample=None, errors=("json_structure",))
                normalized, current_warnings = normalize_tool(raw_tool)
                if "unsupported_type" in current_warnings and normalized["name"] not in names:
                    dropped.append(normalized["name"])
                    continue
                tools.append(XlamTool.model_validate(normalized))
                warnings.extend(current_warnings)
            sample = Sample.model_validate(
                dict(
                    schema_version="1.1.0",
                    sample_id=f"xlam.{record['id']}",
                    scenario_id=f"xlam.{record['id']}",
                    agent="generic",
                    category="xlam_function_call",
                    data_origin="xlam",
                    language="en",
                    messages=({"role": "user", "content": str(record["query"])},),
                    tools=(),
                    xlam_tools=tuple(tools),
                    expected_calls=calls,
                    n_distractor_tools=sum(tool.name not in names for tool in tools),
                    has_parallel_calls=len(calls) > 1,
                    source=SourceRef(
                        dataset="Salesforce/xlam-function-calling-60k",
                        revision=self._source_revision,
                        record_id=str(record["id"]),
                    ),
                )
            )
            return AdaptResult(
                sample=sample,
                warnings=tuple(sorted(set(warnings))),
                dropped_unsupported_distractors=tuple(dropped),
            )
        except json.JSONDecodeError:
            return AdaptResult(sample=None, errors=("json_parse",))
        except (AttributeError, KeyError, TypeError, ValueError):
            return AdaptResult(sample=None, errors=("json_structure",))


class ScenarioAdapter:
    """Kịch bản YAML Cinezo (templates × slots) → nhiều ``Sample`` cùng ``scenario_id``.

    Tool được tra theo tên trong catalogue ``contracts/tools.yaml``.
    """

    def __init__(self, catalogue: tuple[ToolSpec, ...]) -> None:
        self._catalogue = catalogue

    def adapt(self, record: RawRecord) -> Iterator[Sample]:
        """Nhân từng template với mọi tổ hợp slot, thay giá trị vào ``expected_calls``."""
        raise NotImplementedError
