import json

import httpx
import pytest
from pydantic import ValidationError
from test_2026_12_15_assistant_service import CAT, Fake

from cinezo_ai.assistant.app import Request, create_app
from cinezo_ai.assistant.dialogue import config, detect
from cinezo_ai.assistant.orchestrator import Assistant
from cinezo_ai.assistant.settings import Settings
from cinezo_ai.assistant.tools import BackendToolExecutor, Context


def assistant(tmp_path, role, status=200, rows=None, outputs=()):
    seen = []

    def handle(request):
        seen.append(request)
        assert request.url.path == "/api/public/cinemas"
        assert "authorization" not in request.headers
        return httpx.Response(
            status,
            json={
                "data": rows
                if rows is not None
                else [{"id": 1, "name": "Cinezo Nguyễn Huệ"}, {"id": 2, "name": "Cinezo Hai Bà Trưng"}]
            },
        )

    executor = BackendToolExecutor(
        CAT, httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle))
    )
    executor.execute = lambda *_: pytest.fail("intent called a tool")
    model = Fake(outputs)
    service = Assistant(
        Settings(internal_token="private-internal", trace_dir=tmp_path, max_steps=1), model, executor
    )
    context = Context(
        role,
        True,
        "private-token",
        "customer" if role == "CLIENT" else "business",
        1 if role == "MANAGER" else None,
        "Hồ Văn Dinh",
    )
    return service, context, seen


@pytest.mark.parametrize("role", ["CLIENT", "MANAGER", "ADMIN"])
@pytest.mark.parametrize(
    ("question", "intent"),
    [
        ("xin chào", "greeting"),
        ("chào bạn", "greeting"),
        ("cảm ơn", "thanks"),
        ("bạn làm được gì", "about_bot"),
        ("TẠM BIỆT!!!", "bye"),
        ("đổi mật khẩu", "account_change"),
    ],
)
def test_role_dialogue_no_model_or_tool(tmp_path, role, question, intent):
    service, context, seen = assistant(tmp_path, role)
    answer = service.chat(question, context)
    assert answer.behavior == "chat" and answer.steps == 0 and not answer.tool_calls
    assert not service.model.history and not seen
    if intent in {"greeting", "about_bot"}:
        suggestions = {
            "CLIENT": "Phim nào đang chiếu",
            "MANAGER": "Khung giờ nào vắng khách",
            "ADMIN": "Tối ưu lịch chiếu toàn chuỗi",
        }
        assert suggestions[role] in answer.reply and "Popo" in answer.reply
        assert answer.reply.count('"') == 6
    if intent == "account_change":
        assert (
            answer.reply
            == "Mình không thay đổi được thông tin tài khoản. Bạn vào trang Tài khoản để cập nhật nhé."
        )
    trace = json.loads(next(tmp_path.glob("*.jsonl")).read_text())
    assert trace["intent"] == intent and not trace["steps"] and not trace["calls"]
    assert not trace["messages"]
    assert "Hồ Văn Dinh" not in answer.reply


@pytest.mark.parametrize("role", ["CLIENT", "MANAGER", "ADMIN"])
def test_greeting_with_lookup_still_calls_model_without_display_name(tmp_path, role):
    service, context, _ = assistant(
        tmp_path, role, outputs=['{"behavior":"clarify","missing_slots":["date"]}']
    )
    answer = service.chat("chào bạn, rạp Nguyễn Huệ chiếu gì?", context)
    assert len(service.model.history) == 1 and answer.behavior == "clarify"
    assert "Hồ Văn Dinh" not in str(service.model.history)


@pytest.mark.parametrize(
    ("role", "expected"),
    [("CLIENT", "Khách hàng"), ("MANAGER", "Cinezo Nguyễn Huệ"), ("ADMIN", "toàn chuỗi")],
)
def test_whoami_from_context(tmp_path, role, expected):
    service, context, seen = assistant(tmp_path, role)
    answer = service.chat("tôi là ai", context)
    assert expected in answer.reply and "Hồ Văn Dinh" in answer.reply
    assert "private-token" not in answer.reply and "@" not in answer.reply
    assert len(seen) == (1 if role == "MANAGER" else 0)
    assert answer.behavior == "chat" and not answer.tool_calls and not service.model.history


@pytest.mark.parametrize("status", [200, 503])
def test_whoami_manager_missing_catalogue_falls_back(tmp_path, status):
    service, context, _ = assistant(tmp_path, "MANAGER", status=status, rows=[])
    answer = service.chat("chi nhánh của tôi là gì", context)
    assert "chưa xác định tên rạp" in answer.reply and "#1" not in answer.reply and answer.steps == 0


@pytest.mark.parametrize("name", [None, "", "client@example.test +84985973208 private-token"])
def test_whoami_omits_personal_contacts_and_token(tmp_path, name):
    service, context, _ = assistant(tmp_path, "CLIENT")
    context = Context(context.role, True, context.access_token, display_name=name)
    answer = service.chat("quyền của tôi", context)
    assert "Khách hàng" in answer.reply
    for secret in ["client@example.test", "84985973208", "private-token"]:
        assert secret not in answer.reply


def test_configured_phrases_and_lookup_residual():
    for intent, phrases in config()["intents"].items():
        for phrase in phrases:
            assert detect(phrase) == intent
    for question in [
        "chào bạn, phim nào đang chiếu?",
        "cảm ơn, doanh thu tháng này?",
        "hướng dẫn tra cứu vé",
        "hiện tại chiếu phim nào?",
        "xin chào doanh thu toàn chuỗi",
    ]:
        assert detect(question) is None
    assert detect("Xin chao, ban oi!") == "greeting"


@pytest.mark.parametrize("role", ["CLIENT", "STAFF", "MANAGER", "ADMIN"])
@pytest.mark.parametrize("name", ["Popo", "Zobot"])
@pytest.mark.parametrize(
    ("question", "intent"),
    [
        ("chào {}", "greeting"),
        ("cảm ơn {}", "thanks"),
        ("{} làm được gì", "about_bot"),
        ("{} là ai", "about_bot"),
        ("chao {}", "greeting"),
        ("cam on {}", "thanks"),
        ("{} lam duoc gi", "about_bot"),
        ("{} la ai", "about_bot"),
    ],
)
def test_popo_and_legacy_name_without_model(tmp_path, role, name, question, intent):
    question = question.format(name)
    assert detect(question) == intent
    service, context, seen = assistant(tmp_path, role)
    answer = service.chat(question, context)
    assert not service.model.history and not seen and not answer.tool_calls
    assert answer.steps == 0 and answer.behavior == "chat"
    if intent in {"greeting", "about_bot"}:
        assert "Popo" in answer.reply and "Zobot" not in answer.reply


def test_last_user_overrides_old_clarify(tmp_path):
    service, _, _ = assistant(tmp_path, "CLIENT")
    endpoint = next(route.endpoint for route in create_app(service).routes if route.path == "/v1/chat")
    answer = endpoint(
        Request(
            agent="customer",
            role="CLIENT",
            user_id_present=True,
            display_name="Tên phiên",
            messages=[
                {"role": "user", "content": "Phim nào chiếu?"},
                {"role": "assistant", "content": "Bạn muốn tra cứu ngày nào?"},
                {"role": "user", "content": "xin chào"},
            ],
        )
    )
    assert answer.behavior == "chat" and not service.model.history


def test_display_name_request_bound_and_context(tmp_path):
    service, _, _ = assistant(tmp_path, "CLIENT")
    endpoint = next(route.endpoint for route in create_app(service).routes if route.path == "/v1/chat")
    body = dict(
        agent="customer",
        role="CLIENT",
        user_id_present=True,
        messages=[{"role": "user", "content": "tài khoản của tôi"}],
    )
    assert "Tên phiên" in endpoint(Request(**body, display_name="Tên phiên")).reply
    Request(**body, display_name="a" * 80)
    with pytest.raises(ValidationError):
        Request(**body, display_name="a" * 81)
