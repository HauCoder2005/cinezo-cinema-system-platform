import secrets
from collections.abc import AsyncIterator, Iterator
from contextlib import asynccontextmanager, contextmanager
from typing import Annotated, Literal

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field, SecretStr

from cinezo_ai.assistant import prompt
from cinezo_ai.assistant.model import LocalQwenClient
from cinezo_ai.assistant.orchestrator import Answer, Assistant
from cinezo_ai.assistant.settings import CONFIG, Settings
from cinezo_ai.assistant.tools import BackendToolExecutor, Context, Executor
from cinezo_ai.mock_tools import MockToolExecutor, ToolDefinition
from cinezo_ai.reply_renderer import ReplyTemplates


@contextmanager
def runtime(settings: Settings) -> Iterator[Assistant]:
    catalogue = tuple(
        ToolDefinition(
            name=tool["name"],
            agent=agent,
            description=tool["description"],
            parameters=tool["parameters"],
            allowed_roles=("CLIENT",) if agent == "customer" else ("ADMIN", "MANAGER"),
        )
        for agent in ("customer", "business")
        for tool in prompt.tools(agent, settings.serving_contract)
    )
    with httpx.Client(
        base_url=settings.backend_url, timeout=settings.http_timeout_s, trust_env=False
    ) as http:
        executor: Executor
        if settings.executor == "mock":
            executor = MockToolExecutor(catalogue)
        else:
            executor = BackendToolExecutor(catalogue, http)
        yield Assistant(settings, LocalQwenClient(settings), executor)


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

    @api.get("/health", dependencies=[Depends(authorize)])
    def health() -> dict[str, bool | str | None]:
        return {"loaded": active is not None, "executor": active.settings.executor if active else None}

    @api.post("/warmup", dependencies=[Depends(authorize)])
    def warmup() -> dict[str, bool]:
        return {"loaded": active is not None}

    @api.post("/v1/chat", dependencies=[Depends(authorize)])
    def chat(body: Request) -> Answer:
        if (body.agent, body.role) not in {
            ("customer", "CLIENT"),
            ("business", "ADMIN"),
            ("business", "MANAGER"),
            ("business", "STAFF"),
        }:
            raise HTTPException(501, "chưa bật")
        if body.agent == "business" and body.role == "MANAGER" and body.branch_id is None:
            raise HTTPException(422, "Quản lý chưa được gán rạp")
        question = next((t.content for t in reversed(body.messages) if t.role == "user"), None)
        if not question or not question.strip():
            raise HTTPException(422, "Thiếu câu hỏi")
        if not active:
            raise HTTPException(503, "Chưa sẵn sàng")
        original = question
        if body.agent in {"customer", "business"}:
            templates = ReplyTemplates.load(CONFIG / "reply_templates.yaml")
            clarifications = {
                text
                for key, text in templates.slot_combinations.items()
                if "confirmation" not in key.split("+")
            } | {templates.fallbacks["clarify_generic"]}
            original, question = customer_question(body.messages, clarifications)
        extra = {"original_question": original} if original != question else {}
        return active.chat(
            question,
            Context(
                body.role,
                body.user_id_present,
                body.access_token.get_secret_value() if body.access_token else None,
                body.agent,
                body.branch_id,
                body.display_name,
            ),
            **extra,
        )

    return api


app = create_app()
