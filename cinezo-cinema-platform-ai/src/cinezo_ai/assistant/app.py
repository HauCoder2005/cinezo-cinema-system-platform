import secrets
from collections.abc import AsyncIterator, Iterator
from contextlib import asynccontextmanager, contextmanager
from datetime import datetime
from typing import Annotated, Literal
from zoneinfo import ZoneInfo

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Response
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest
from pydantic import BaseModel, Field, SecretStr

from cinezo_ai.assistant import conversation, metrics, prompt
from cinezo_ai.assistant.enums import Agent, Role, parse_enum
from cinezo_ai.assistant.marketing import DraftRequest, generate
from cinezo_ai.assistant.model import LocalQwenClient
from cinezo_ai.assistant.orchestrator import Answer, Assistant
from cinezo_ai.assistant.permissions import can_chat
from cinezo_ai.assistant.settings import CONFIG, Settings
from cinezo_ai.assistant.tools import BackendToolExecutor, Context, Executor
from cinezo_ai.llm import ChatMessage
from cinezo_ai.mock_tools import MockToolExecutor, ToolDefinition
from cinezo_ai.reply_renderer import ReplyTemplates


def warm_up(client: LocalQwenClient, settings: Settings) -> None:
    """Compile GPU kernels before /health passes: the first customer must not wait, and a broken GPU
    runtime must stop startup instead of answering 500."""
    system = prompt.system(
        datetime.now(ZoneInfo(settings.timezone)), settings.timezone, True, settings.serving_contract
    )
    client.chat(
        [system, ChatMessage(role="user", content="Phim nào đang chiếu?")],
        prompt.tools(Agent.CUSTOMER, settings.serving_contract),
    )


@contextmanager
def runtime(settings: Settings) -> Iterator[Assistant]:
    catalogue = tuple(
        ToolDefinition(
            name=tool["name"],
            agent=agent,
            description=tool["description"],
            parameters=tool["parameters"],
            allowed_roles=(Role.CLIENT,) if agent == Agent.CUSTOMER else (Role.ADMIN, Role.MANAGER),
        )
        for agent in (Agent.CUSTOMER, Agent.BUSINESS)
        for tool in prompt.tools(agent, settings.serving_contract)
    )
    with httpx.Client(
        base_url=settings.backend_url, timeout=settings.http_timeout_s, trust_env=False
    ) as http:
        executor: Executor
        if settings.executor == "mock":
            executor = MockToolExecutor(catalogue)
        else:
            executor = BackendToolExecutor(catalogue, http, draft_timeout_s=settings.draft_timeout_s)
        try:
            client = LocalQwenClient(settings)
            warm_up(client, settings)
            yield Assistant(settings, client, executor)
        finally:
            metrics.model_loaded.set(0)


class Turn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1)


class Request(BaseModel):
    agent: str
    role: str
    user_id_present: bool
    access_token: SecretStr | None = None
    branch_id: int | None = Field(default=None, ge=1)
    display_name: str | None = Field(default=None, max_length=80)
    messages: list[Turn] = Field(min_length=1)


def customer_question(turns: list[Turn], clarifications: set[str]) -> tuple[str, str]:
    last = next(index for index in range(len(turns) - 1, -1, -1) if turns[index].role == "user")
    original = turns[last].content
    parts = [original]
    for _ in range(2):
        if (
            last < 2
            or turns[last - 1].role != "assistant"
            or turns[last - 1].content not in clarifications
            or turns[last - 2].role != "user"
        ):
            break
        last -= 2
        parts.insert(0, turns[last].content)
    return original, " ".join(parts)


def create_app(service: Assistant | None = None) -> FastAPI:
    active = service

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        nonlocal active
        if service:
            yield
        else:
            with runtime(Settings()) as loaded:
                active = loaded
                try:
                    yield
                finally:
                    active = None

    api = FastAPI(lifespan=lifespan)

    def authorize(x_cinezo_internal_token: Annotated[str | None, Header()] = None) -> None:
        if not active or not secrets.compare_digest(
            (x_cinezo_internal_token or "").encode(),
            active.settings.internal_token.get_secret_value().encode(),
        ):
            raise HTTPException(401, "Không có quyền truy cập")

    def authorize_metrics(
        x_cinezo_internal_token: Annotated[str | None, Header()] = None,
        authorization: Annotated[str | None, Header()] = None,
    ) -> None:
        token = x_cinezo_internal_token
        if token is None and authorization and authorization.startswith("Bearer "):
            token = authorization.removeprefix("Bearer ")
        authorize(token)

    @api.get("/metrics", dependencies=[Depends(authorize_metrics)])
    def prometheus_metrics() -> Response:
        return Response(generate_latest(metrics.REGISTRY), headers={"Content-Type": CONTENT_TYPE_LATEST})

    @api.get("/health", dependencies=[Depends(authorize)])
    def health() -> dict[str, bool | str | None]:
        return {"loaded": active is not None, "executor": active.settings.executor if active else None}

    @api.post("/warmup", dependencies=[Depends(authorize)])
    def warmup() -> dict[str, bool]:
        return {"loaded": active is not None}

    @api.post("/v1/marketing/draft", dependencies=[Depends(authorize)])
    def marketing_draft(body: DraftRequest) -> dict[str, object]:
        if not active:
            raise HTTPException(503, "Chưa sẵn sàng")
        try:
            with metrics.generation_duration.time():
                drafts = generate(body, active.model, mock=active.settings.executor == "mock")
            return drafts
        except ValueError as exc:
            raise HTTPException(422, "Brief không hợp lệ") from exc

    @api.post("/v1/chat", dependencies=[Depends(authorize)])
    def chat(body: Request) -> Answer:
        try:
            agent = parse_enum(Agent, body.agent)
            role = parse_enum(Role, body.role)
        except ValueError as exc:
            raise HTTPException(501, "chưa bật") from exc
        if not can_chat(agent, role):
            raise HTTPException(501, "chưa bật")
        if agent == Agent.BUSINESS and role == Role.MANAGER and body.branch_id is None:
            raise HTTPException(422, "Quản lý chưa được gán rạp")
        question = next((t.content for t in reversed(body.messages) if t.role == "user"), None)
        if not question or not question.strip():
            raise HTTPException(422, "Thiếu câu hỏi")
        if not active:
            raise HTTPException(503, "Chưa sẵn sàng")
        original = question
        period_override = None
        area_answer = None
        if agent in {Agent.CUSTOMER, Agent.BUSINESS}:
            templates = ReplyTemplates.load(CONFIG / "reply_templates.yaml")
            clarifications = {
                text
                for key, text in templates.slot_combinations.items()
                if "confirmation" not in key.split("+")
            } | {templates.fallbacks["clarify_generic"]}
            clarifications |= {
                turn.content
                for turn in body.messages
                if turn.role == "assistant" and turn.content.startswith("Bạn muốn dùng phim nào?")
            }
            period_clarifications = {
                templates.tool_results[k] for k in ("clarify_report_period", "clarify_weeks")
            }
            clarifications |= period_clarifications
            clarifications.add(templates.tool_results["clarify_staff_branch"])
            last_user = max(i for i, turn in enumerate(body.messages) if turn.role == "user")
            if (
                last_user > 0
                and body.messages[last_user - 1].role == "assistant"
                and body.messages[last_user - 1].content in period_clarifications
            ):
                period_override = original
            if last_user > 0 and body.messages[last_user - 1].content == templates.slot_combinations["area"]:
                area_answer = original
            original, question = customer_question(body.messages, clarifications)
            if (
                agent == Agent.CUSTOMER
                and question == original
                and last_user >= 2
                and conversation.followup(original)
            ):
                movies = getattr(active.executor, "movie_catalogue", None)
                branches = getattr(active.executor, "branch_catalogue", None)
                if movies and branches:
                    question = conversation.resolve(
                        original, body.messages[: last_user + 1], movies(), branches()
                    )
        if original != question:
            metrics.guard("context_stitch")
        extra = {"original_question": original} if original != question else {}
        return active.chat(
            question,
            Context(
                role,
                body.user_id_present,
                body.access_token.get_secret_value() if body.access_token else None,
                agent,
                body.branch_id,
                body.display_name,
                period_override=period_override,
                area_answer=area_answer,
            ),
            **extra,
        )

    return api


app = create_app()
