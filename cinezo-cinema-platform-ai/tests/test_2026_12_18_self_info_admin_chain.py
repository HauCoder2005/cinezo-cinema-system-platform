import json

import httpx
import pytest
from test_2026_12_15_assistant_business import report
from test_2026_12_15_assistant_service import CAT, Fake, call

from cinezo_ai.assistant import dialogue
from cinezo_ai.assistant.orchestrator import Assistant
from cinezo_ai.assistant.settings import Settings
from cinezo_ai.assistant.tools import BackendToolExecutor, Context

QUESTIONS = [
    "tôi tên gì",
    "tên tôi là gì",
    "bạn phải biết quyền hạng của tôi chứ",
    "tôi có quyền gì",
    "tôi được làm gì",
    "tôi quản lý rạp nào",
    "mình là ai vậy",
]


def service(tmp_path, role="ADMIN", outputs=(), steps=3, branch=9876):
    requests = []

    def handle(request):
        requests.append(request)
        if request.url.path == "/api/public/cinemas":
            return httpx.Response(200, json={"data": [{"id": 9876, "name": "Cinezo Nguyễn Huệ"}]})
        assert request.url.path == "/api/admin/dashboard/reports/revenue"
        assert "cinemaId" not in request.url.params
        return httpx.Response(200, json=report(branch=None))

    executor = BackendToolExecutor(
        CAT, httpx.Client(base_url="http://backend", transport=httpx.MockTransport(handle))
    )
    context = Context(
        role,
        True,
        "secret-token",
        "customer" if role == "CLIENT" else "business",
        branch if role in {"MANAGER", "STAFF"} else None,
        "Hồ Văn Dinh",
    )
    assistant = Assistant(
        Settings(internal_token="secret-internal", trace_dir=tmp_path, max_steps=steps),
        Fake(outputs),
        executor,
    )
    return assistant, context, requests


def trace(tmp_path):
    return json.loads(next(tmp_path.glob("*.jsonl")).read_text())


@pytest.mark.parametrize("question", QUESTIONS)
@pytest.mark.parametrize("role", ["CLIENT", "STAFF", "MANAGER", "ADMIN"])
def test_group_whoami_uses_trusted_role_and_no_model(tmp_path, role, question):
    assistant, context, requests = service(tmp_path, role)
    answer = assistant.chat(question, context)
    assert answer.behavior == "chat" and not assistant.model.history and not answer.tool_calls
    expected = {
        "CLIENT": "Khách hàng",
        "STAFF": "Nhân viên quầy",
        "MANAGER": "Quản lý chi nhánh",
        "ADMIN": "Quản trị viên",
    }
    assert answer.reply.startswith("Bạn đang đăng nhập với tên Hồ Văn Dinh, vai trò " + expected[role])
    assert "Bạn có thể hỏi mình:\n- " in answer.reply
    if role in {"STAFF", "MANAGER"}:
        assert ", chi nhánh Cinezo Nguyễn Huệ." in answer.reply
    elif role == "ADMIN":
        assert ", toàn chuỗi." in answer.reply
    else:
        assert "Vé bạn đã đặt." in answer.reply
    if role == "STAFF":
        assert "Tra đơn theo mã trong rạp của bạn" in answer.reply
        assert "Doanh thu" not in answer.reply
    if role == "MANAGER":
        assert "tỷ lệ lấp đầy của chi nhánh bạn quản lý" in answer.reply
    if role == "ADMIN":
        assert "Mọi báo cáo của mọi chi nhánh" in answer.reply
    assert len(requests) == (1 if role in {"STAFF", "MANAGER"} else 0)
    for secret in ["secret-token", "secret-internal", "9876", "@"]:
        assert secret not in answer.reply


@pytest.mark.parametrize(
    "question",
    [
        "tên của khách đặt vé BK00000001 là gì",
        "số điện thoại của anh Nam",
        "tôi muốn biết tên anh Nam",
        "tôi hỏi email của bạn tôi",
        "tôi là ai và phim nào đang chiếu",
        "quyền tôi xem doanh thu hôm qua",
    ],
)
def test_other_people_or_lookup_are_not_whoami(question):
    assert dialogue.detect(question) != "whoami"
    assert not dialogue.self_info_safe(question, require_topic=False)


def test_other_person_phone_refusal_preserved(tmp_path):
    assistant, context, _ = service(
        tmp_path, outputs=['{"behavior":"refuse","refuse_reason":"personal_data"}']
    )
    answer = assistant.chat("số điện thoại của anh Nam", context)
    assert answer.behavior == "refuse" and "Hồ Văn Dinh" not in answer.reply
    assert not trace(tmp_path)["guards"]


@pytest.mark.parametrize(
    "output",
    [
        '{"behavior":"refuse","refuse_reason":"personal_data"}',
        '{"behavior":"refuse","refuse_reason":"other_user_data"}',
        '{"behavior":"clarify","missing_slots":["permission_level"]}',
        '{"behavior":"clarify","missing_slots":[]}',
        '{"behavior":"clarify"}',
    ],
)
@pytest.mark.parametrize("role", ["CLIENT", "STAFF", "MANAGER", "ADMIN"])
def test_self_info_fallback_when_primary_detector_disabled(tmp_path, monkeypatch, output, role):
    monkeypatch.setattr(dialogue, "detect", lambda _: None)
    assistant, context, _ = service(tmp_path, role, outputs=[output])
    answer = assistant.chat("tôi tên gì", context)
    assert "Hồ Văn Dinh" in answer.reply and assistant.templates.dialogue["roles"][role] in answer.reply
    assert answer.behavior == "chat" and len(assistant.model.history) == 1
    assert trace(tmp_path)["guards"][-1]["guard"] == "self_info_fallback"


@pytest.mark.parametrize("name", [None, "private@example.test 0900000000 secret-token"])
def test_whoami_hides_contacts_and_missing_branch_ids(tmp_path, name):
    assistant, context, _ = service(tmp_path, "STAFF", branch=12345)
    context = Context(context.role, True, context.access_token, context.agent, context.branch_id, name)
    answer = assistant.chat("tôi tên gì", context)
    for text in ["12345", "private@example.test", "0900000000", "secret-token", "None"]:
        assert text not in answer.reply
    assert "chưa xác định tên rạp" in answer.reply


@pytest.mark.parametrize("slot", ["branch", "branch_id"])
def test_admin_retries_branch_clarify_once_within_budget(tmp_path, slot):
    assistant, context, _ = service(
        tmp_path,
        outputs=[
            json.dumps(dict(behavior="clarify", missing_slots=[slot])),
            call("get_revenue_report", {"start_date": "2026-12-09", "end_date": "2026-12-15"}),
        ],
        steps=2,
    )
    answer = assistant.chat("So sánh doanh thu 7 ngày qua", context)
    assert answer.behavior == "tool" and answer.steps == 2
    assert assistant.model.history[0][1].content == "So sánh doanh thu 7 ngày qua"
    assert assistant.model.history[1][1].content == "So sánh doanh thu 7 ngày qua toàn chuỗi"
    assert assistant.model.history[0][0] == assistant.model.history[1][0]
    assert len(assistant.model.history[1]) == 2
    assert trace(tmp_path)["guards"][0]["guard"] == "admin_default_chain"
    assert trace(tmp_path)["question"].endswith(" toàn chuỗi")


def test_admin_still_clarifies_after_single_retry(tmp_path):
    clarify = '{"behavior":"clarify","missing_slots":["branch"]}'
    assistant, context, _ = service(tmp_path, outputs=[clarify, clarify], steps=4)
    answer = assistant.chat("So sánh doanh thu 7 ngày qua", context)
    assert answer.behavior == "clarify" and len(assistant.model.history) == 2
    assert sum(event["guard"] == "admin_default_chain" for event in trace(tmp_path)["guards"]) == 1


@pytest.mark.parametrize(
    ("role", "question", "slots", "steps"),
    [
        ("MANAGER", "So sánh doanh thu 7 ngày qua", ["branch"], 3),
        ("ADMIN", "So sánh doanh thu rạp Nguyễn Huệ 7 ngày qua", ["branch"], 3),
        ("ADMIN", "Doanh thu rạp Không Tồn Tại tuần này", ["branch"], 3),
        ("ADMIN", "So sánh doanh thu 7 ngày qua", ["branch", "date"], 3),
        ("ADMIN", "So sánh doanh thu 7 ngày qua", ["branch"], 1),
    ],
)
def test_no_retry_for_manager_explicit_branch_other_slots_or_no_budget(
    tmp_path, role, question, slots, steps
):
    assistant, context, _ = service(
        tmp_path, role, [json.dumps(dict(behavior="clarify", missing_slots=slots))], steps
    )
    answer = assistant.chat(question, context)
    assert answer.behavior == "clarify" and len(assistant.model.history) == 1
    assert not trace(tmp_path)["guards"]
    assert not trace(tmp_path)["question"].endswith(" toàn chuỗi")


def test_fallback_does_not_override_clear_known_slot(tmp_path, monkeypatch):
    monkeypatch.setattr(dialogue, "detect", lambda _: None)
    assistant, context, _ = service(tmp_path, outputs=['{"behavior":"clarify","missing_slots":["date"]}'])
    answer = assistant.chat("tôi tên gì", context)
    assert answer.behavior == "clarify" and answer.reply == "Bạn muốn tra cứu ngày nào?"
    assert not trace(tmp_path)["guards"]
