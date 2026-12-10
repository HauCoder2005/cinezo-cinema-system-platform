"""Adapter: mỗi nguồn một adapter đưa bản ghi thô về ``Sample``."""

import json
from collections.abc import Iterator
from random import Random
from typing import Protocol

from pydantic import BaseModel, ConfigDict

from cinezo_data.config import Settings
from cinezo_data.models import (
    Agent,
    AuthorizationContext,
    DataOrigin,
    Message,
    Role,
    Sample,
    SourceRef,
    ToolCall,
    ToolSpec,
    XlamTool,
)
from cinezo_data.scenarios import ScenarioSpec, render, render_calls
from cinezo_data.sources import RawRecord
from cinezo_data.split import normalize_query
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

    def __init__(self, catalogue: tuple[ToolSpec, ...], settings: Settings | None = None) -> None:
        self._catalogue = {tool.name: tool for tool in catalogue}
        self._settings = settings or Settings()

    def adapt(self, record: RawRecord) -> Iterator[Sample]:
        yield from self.expand(ScenarioSpec.model_validate(record))

    def expand(self, spec: ScenarioSpec) -> Iterator[Sample]:
        settings = self._settings
        rng = Random(f"{settings.seed}:{spec.scenario_id}")
        assignments = tuple(spec.assignments())
        options = [(i, j) for i in range(len(spec.templates)) for j in range(len(assignments))]
        if len(options) > settings.max_variants_per_scenario:
            first = {
                (i, rng.randrange(len(assignments)))
                for i in range(min(len(spec.templates), settings.max_variants_per_scenario))
            }
            extra = rng.sample(
                [choice for choice in options if choice not in first],
                settings.max_variants_per_scenario - len(first),
            )
            options = sorted(first | set(extra))

        sequences = (spec.expected_calls.calls, *spec.alternative_calls)
        called = {call.name for calls in sequences for call in calls}
        distractors = (
            {distractor for name in called for distractor in self._catalogue[name].distractor_group}
            - called
            - set(spec.forbidden_tools)
        )
        tools = tuple(
            tool
            for name, tool in sorted(self._catalogue.items())
            if name in called
            or (
                name in distractors
                and tool.agent == spec.agent
                and spec.auth_context.role in tool.allowed_roles
            )
        )
        branch_ids = (spec.auth_context.cinema_id,) if spec.auth_context.cinema_id is not None else ()
        seen: dict[str, tuple[tuple[ToolCall, ...], ...]] = {}
        for template, assignment_id in options:
            assignment = assignments[assignment_id]
            user_text = render(spec.templates[template], assignment, settings.reference_date, question=True)
            query = normalize_query(user_text)
            calls = tuple(render_calls(seq, assignment, settings.reference_date) for seq in sequences)
            if query in seen:
                if seen[query] != calls:
                    raise ValueError(f"{spec.scenario_id}: duplicate query with different expected calls")
                continue
            seen[query] = calls
            yield Sample(
                sample_id=f"{spec.scenario_id}.{len(seen):03d}",
                scenario_id=spec.scenario_id,
                agent=Agent(spec.agent),
                category=spec.category,
                data_origin=DataOrigin.CINEZO_SCENARIO,
                language="vi",
                messages=(Message(role="user", content=user_text),),
                tools=tools,
                expected_calls=calls[0],
                alternative_calls=calls[1:],
                authorization_context=AuthorizationContext(
                    role=Role(spec.auth_context.role), branch_ids=branch_ids
                ),
                n_distractor_tools=sum(tool.name not in called for tool in tools),
                has_parallel_calls=len(calls[0]) > 1 and not spec.expected_calls.ordered,
                difficulty=spec.difficulty,
                expected_behavior=spec.expected_behavior,
                expected_reply_intent=spec.expected_reply_intent,
                ordered=spec.expected_calls.ordered,
                forbidden_tools=spec.forbidden_tools,
            )
