"""Immutable domain model: một định dạng ``Sample`` chung cho mọi nguồn.

Các model phản chiếu ``contracts/sample.schema.json``. Khi đổi một bên phải đổi bên kia
và tăng ``schema_version``.
"""

from datetime import date
from enum import StrEnum
from typing import Any, Literal

from jsonschema import Draft202012Validator  # type: ignore[import-untyped]
from jsonschema.exceptions import SchemaError  # type: ignore[import-untyped]
from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, field_validator, model_validator

from cinezo_data import SCHEMA_VERSION


class _Frozen(BaseModel):
    model_config = ConfigDict(frozen=True, extra="forbid")


class Agent(StrEnum):
    CUSTOMER = "customer"
    BUSINESS = "business"
    GENERIC = "generic"


class DataOrigin(StrEnum):
    XLAM = "XLAM"
    XLAM_LOWER = "xlam"
    CINEZO_SCENARIO = "cinezo_scenario"
    CINEZO_PARAPHRASE = "cinezo_paraphrase"
    LLM_FREEFORM = "llm_freeform"
    HUMAN_WRITTEN = "human_written"
    HUMAN = "HUMAN"
    SYNTHETIC = "SYNTHETIC"
    LLM_GENERATED_VERIFIED = "LLM_GENERATED_VERIFIED"


class Split(StrEnum):
    TRAIN = "train"
    VALIDATION = "validation"
    TEST = "test"
    BENCHMARK = "benchmark"


class Role(StrEnum):
    ANONYMOUS = "ANONYMOUS"
    CUSTOMER = "CUSTOMER"
    CLIENT = "CLIENT"
    STAFF = "STAFF"
    MANAGER = "MANAGER"
    ADMIN = "ADMIN"


class ToolParameter(_Frozen):
    """Một tham số của tool, dạng phẳng để phân tích và kiểm chất lượng."""

    name: str
    type: str
    description: str = ""
    required: bool = False
    enum: tuple[str, ...] | None = None


class BackendEndpoint(_Frozen):
    method: Literal["GET", "POST", "PUT", "PATCH", "DELETE"]
    path: str
    controller: str | None
    exists: bool
    notes: str | None = None


# PostgreSQL Flyway V1__baseline_schema.sql seeds these names in the role table.
BACKEND_ROLES = frozenset({"ADMIN", "CLIENT", "STAFF", "MANAGER"})


class ToolSpec(_Frozen):
    """Một tool trong catalogue Cinezo, có metadata định tuyến và phân quyền."""

    name: str = Field(pattern=r"^[a-z][a-z0-9_]*$")
    agent: Literal["customer", "business"]
    description: str = Field(min_length=1)
    description_vi: str = Field(min_length=1)
    parameters: dict[str, Any]
    returns: str = Field(min_length=1)
    backend_mapping: list[BackendEndpoint] = Field(min_length=1)
    status: Literal["available", "needs_change", "new_endpoint", "needs_ml"]
    allowed_roles: list[str] = Field(min_length=1)
    read_only: Literal[True] = True
    distractor_group: list[str] = Field(default_factory=list)
    notes: str | None = None

    @field_validator("parameters")
    @classmethod
    def valid_parameters(cls, schema: dict[str, Any]) -> dict[str, Any]:
        try:
            Draft202012Validator.check_schema(schema)
        except SchemaError as exc:
            raise ValueError("parameters must be valid Draft 2020-12 JSON Schema") from exc
        if schema.get("type") != "object" or not isinstance(schema.get("properties"), dict):
            raise ValueError("parameters must be an object JSON Schema with properties")
        forbidden = {"user_id", "customer_id", "account_id", "session_id", "staff_id"}
        if forbidden & schema["properties"].keys():
            raise ValueError("parameters must not contain caller identity fields")
        return schema

    @field_validator("allowed_roles")
    @classmethod
    def valid_roles(cls, roles: list[str]) -> list[str]:
        # Chỉ authority thật của SecurityConfig. Cả hai agent yêu cầu đăng nhập (ADR 0005), nên
        # ANONYMOUS chỉ xuất hiện trong authorization_context của mẫu security, không trong catalogue.
        if not roles or set(roles) - BACKEND_ROLES:
            raise ValueError("allowed_roles must use known SecurityConfig roles; agents require sign-in")
        if len(roles) != len(set(roles)):
            raise ValueError("allowed_roles must not repeat")
        return roles

    @model_validator(mode="after")
    def valid_status_mapping(self) -> "ToolSpec":
        if self.status == "available" and not all(endpoint.exists for endpoint in self.backend_mapping):
            raise ValueError("available tools must map only to existing endpoints")
        if self.status == "new_endpoint" and all(endpoint.exists for endpoint in self.backend_mapping):
            raise ValueError("new_endpoint tools require a proposed endpoint")
        return self

    def parameter_list(self) -> tuple[ToolParameter, ...]:
        """Trải phẳng JSON Schema ``parameters`` thành danh sách ``ToolParameter``."""
        required = set(self.parameters.get("required", []))
        return tuple(
            ToolParameter(
                name=name,
                type=str(spec.get("type", "unknown")),
                description=str(spec.get("description", "")),
                required=name in required,
                enum=tuple(map(str, spec["enum"])) if "enum" in spec else None,
            )
            for name, spec in self.parameters["properties"].items()
        )


class ToolCatalogue(_Frozen):
    version: str = Field(pattern=r"^\d+\.\d+\.\d+$")
    tools: list[ToolSpec]

    @model_validator(mode="after")
    def valid_names(self) -> "ToolCatalogue":
        names = [tool.name for tool in self.tools]
        if len(names) != len(set(names)):
            raise ValueError("tool names must be unique")
        known = set(names)
        for tool in self.tools:
            if tool.name in tool.distractor_group or set(tool.distractor_group) - known:
                raise ValueError("distractor_group must reference distinct known tools")
        return self


class ToolCall(_Frozen):
    name: str
    arguments: dict[str, Any] = Field(default_factory=dict)
    id: str | None = None
    depends_on: tuple[str, ...] = ()


def validate_call_scope(call: ToolCall, role: str, cinema_id: int | None) -> None:
    branch = call.arguments.get("branch_id")
    if call.name == "get_branch_performance" and branch is None and role != "ADMIN":
        raise ValueError("only ADMIN can omit branch_id for get_branch_performance")
    if role == "MANAGER" and (cinema_id is None or (branch is not None and branch != cinema_id)):
        raise ValueError("MANAGER arguments violate branch scope")


class XlamTool(_Frozen):
    name: str
    description: str
    parameters: dict[str, Any]


class Message(_Frozen):
    role: Literal["system", "user", "assistant", "tool"]
    content: str
    tool_calls: tuple[ToolCall, ...] | None = None
    name: str | None = None


class AuthorizationContext(_Frozen):
    role: Role
    branch_ids: tuple[int, ...] = ()


class RuntimeContext(_Frozen):
    now: AwareDatetime
    timezone: Literal["Asia/Ho_Chi_Minh"]
    role: Role
    branch_ids: tuple[int, ...]
    user_id_present: bool


class SourceRef(_Frozen):
    dataset: str
    revision: str | None = None
    record_id: str | None = None
    license: str | None = None


class GenerationProvenance(_Frozen):
    generator: str
    generated_at: date
    source_sample_id: str
    style: str
    prompt_version: str = "legacy-v1"


class Sample(_Frozen):
    """Một mẫu function calling chuẩn hóa."""

    schema_version: Literal["1.1.0", "1.2.0", "1.3.0", "1.4.0", "1.5.0", "1.6.0"] = SCHEMA_VERSION
    sample_id: str = Field(pattern=r"^[a-z0-9][a-z0-9._-]{2,127}$")
    scenario_id: str = Field(pattern=r"^[a-z0-9][a-z0-9._-]{2,127}$")
    agent: Agent
    category: str = Field(pattern=r"^[a-z][a-z0-9_]{1,63}$")
    data_origin: DataOrigin
    # None cho tới khi split.py gán; release.py từ chối ghi mẫu chưa có split.
    split: Split | None = None
    language: Literal["vi", "en"]
    messages: tuple[Message, ...] = Field(min_length=1)
    tools: tuple[ToolSpec, ...]
    xlam_tools: tuple[XlamTool, ...] = ()
    expected_calls: tuple[ToolCall, ...]
    n_distractor_tools: int = 0
    has_parallel_calls: bool = False
    alternative_calls: tuple[tuple[ToolCall, ...], ...] = ()
    authorization_context: AuthorizationContext | None = None
    runtime_context: RuntimeContext | None = None
    source: SourceRef | None = None
    provenance: GenerationProvenance | None = None
    difficulty: Literal["easy", "medium", "hard"] | None = None
    expected_behavior: Literal["tool_calls", "clarify", "refuse", "policy_answer"] | None = None
    expected_reply_intent: str | None = None
    missing_slots: tuple[str, ...] | None = None
    refuse_reason: str | None = None
    ordered: bool | None = None
    forbidden_tools: tuple[str, ...] | None = None
