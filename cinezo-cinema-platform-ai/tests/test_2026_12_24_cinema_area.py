"""ngày 24/12: Zobot hỏi lại "khu vực nào" dù khách đã trả lời."""

import json

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import SecretStr
from test_2026_12_15_assistant_service import CAT, INTERNAL, Fake, call

from cinezo_ai.assistant.app import create_app
from cinezo_ai.assistant.enums import Role
from cinezo_ai.assistant.orchestrator import Assistant
from cinezo_ai.assistant.settings import Settings
from cinezo_ai.assistant.tools import BackendToolExecutor, Context
from cinezo_ai.assistant.tools.cinemas import places
from cinezo_ai.llm import ToolCallRequest

ASK = "Bạn muốn tìm rạp ở khu vực nào?"
ASK_AGAIN = '{"behavior":"clarify","missing_slots":["area"]}'
CINEMAS = [
    (1, "Cinezo Nguyễn Huệ", "42 Nguyễn Huệ, Phường Sài Gòn, TP. Hồ Chí Minh"),
    (2, "Cinezo Landmark 81", "720A Điện Biên Phủ, Phường Thạnh Mỹ Tây, TP. Hồ Chí Minh"),
    (4, "Cinezo Hà Nội", "18 Tràng Tiền, Phường Hoàn Kiếm, Hà Nội"),
    (5, "Cinezo Đà Nẵng", "26 Bạch Đằng, Phường Hải Châu, Đà Nẵng"),
]


def backend(request: httpx.Request) -> httpx.Response:
    """Same comparison as CinemaService.matchSearch: plain lower-case contains."""
    assert request.url.path == "/api/public/cinemas"
    search = request.url.params.get("search", "").lower()
    rows = [
        dict(id=ident, name=name, address=address)
        for ident, name, address in CINEMAS
        if search in name.lower() or search in address.lower()
    ]
    return httpx.Response(200, json={"data": rows, "meta": {"total": len(rows)}})


def talk(tmp_path, turns, outputs=(), *, agent="customer", role="CLIENT", branch=None):
    http = httpx.Client(base_url="http://backend", transport=httpx.MockTransport(backend))
    model = Fake(list(outputs))
    settings = Settings(internal_token=SecretStr(INTERNAL), trace_dir=tmp_path, trace_content=True)
    app = create_app(Assistant(settings, model, BackendToolExecutor(CAT, http)))
    roles = ("user", "assistant")
    body = dict(
        agent=agent,
        role=role,
        user_id_present=True,
        access_token="customer-access",
        branch_id=branch,
        messages=[dict(role=roles[i % 2], content=text) for i, text in enumerate(turns)],
    )
    response = TestClient(app).post("/v1/chat", json=body, headers={"X-Cinezo-Internal-Token": INTERNAL})
    assert response.status_code == 200, response.text
    return response.json(), model


def test_reported_conversation(tmp_path):
    first = ["Có rạp nào gần tôi không?", ASK, "Thành Phố Hồ Chí MInh"]
    answer, model = talk(tmp_path, first)
    assert "Cinezo Nguyễn Huệ — 42 Nguyễn Huệ" in answer["reply"]
    assert "Landmark 81" in answer["reply"] and "Hà Nội" not in answer["reply"]
    assert model.history == []
    answer, _ = talk(tmp_path, [*first, ASK, "Đà Nẵng"])
    assert (
        answer["reply"].startswith("Cinezo Đà Nẵng — 26 Bạch Đằng") and "Hồ Chí Minh" not in answer["reply"]
    )


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("tphcm", {1, 2}),
        ("TP.HCM", {1, 2}),
        ("ở sài gòn nhé", {1, 2}),
        ("ho chi minh", {1, 2}),
        ("da nang", {5}),
        ("khu vực Hà Nội", {4}),
        ("HN", {4}),
        ("Hải Châu", {5}),
        ("rạp Nguyễn Huệ", {1}),
        ("Phường Sài Gòn, TP HCM", {1}),
    ],
)
def test_places_as_customers_type_them(tmp_path, text, expected):
    answer, _ = talk(tmp_path, ["Rạp nào gần chỗ tôi?", ASK, text])
    names = {ident for ident, name, _ in CINEMAS if name + " — " in answer["reply"]}
    if text.startswith("Phường"):
        assert expected <= names
    else:
        assert names == expected


def test_area_without_a_cinema_lists_what_exists(tmp_path):
    answer, _ = talk(tmp_path, ["Rạp nào gần chỗ tôi?", ASK, "Cần Thơ"])
    assert 'chưa có rạp khớp "Cần Thơ"' in answer["reply"] and "Cinezo Hà Nội" in answer["reply"]
    assert ASK not in answer["reply"]


@pytest.mark.parametrize("text", ["ở đâu cũng được", "mình không biết"])
def test_never_asks_the_same_area_question_twice(tmp_path, text):
    answer, _ = talk(tmp_path, ["Rạp nào gần chỗ tôi?", ASK, text], [ASK_AGAIN])
    assert all(name in answer["reply"] for _, name, _ in CINEMAS)


def test_a_new_question_after_the_area_question_still_reaches_the_model(tmp_path):
    answer, model = talk(
        tmp_path,
        ["Rạp nào gần chỗ tôi?", ASK, "Có phim nào hay không"],
        ['{"behavior":"clarify","missing_slots":["movie"]}'],
    )
    assert "phim nào" in answer["reply"] and len(model.history) == 1


def test_first_question_still_asks_for_the_area(tmp_path):
    answer, _ = talk(tmp_path, ["Rạp nào gần chỗ tôi?"], [ASK_AGAIN])
    assert answer["reply"] == ASK


def test_model_search_with_a_city_nickname_finds_cinemas(tmp_path):
    outputs = [call("search_cinemas", {"search": "Hồ Chí Minh"}), "xong"]
    answer, _ = talk(tmp_path, ["Có rạp nào ở TP HCM không?"], outputs)
    assert "Nguyễn Huệ" in answer["reply"] and "chi nhánh nào" not in answer["reply"]


def test_staff_get_the_same_answer(tmp_path):
    turns = ["Rạp nào gần chỗ tôi?", ASK, "Đà Nẵng"]
    answer, _ = talk(tmp_path, turns, agent="business", role="MANAGER", branch=1)
    assert answer["reply"].startswith("Cinezo Đà Nẵng")


def test_search_that_already_matches_makes_one_request():
    seen = []

    def record(request):
        seen.append(request)
        return backend(request)

    http = httpx.Client(base_url="http://backend", transport=httpx.MockTransport(record))
    found = BackendToolExecutor(CAT, http).execute(
        ToolCallRequest(name="search_cinemas", arguments={"search": "Hà Nội"}), Context(Role.CLIENT, False)
    )
    assert [r["id"] for r in found.payload["data"]] == [4] and len(seen) == 1


@pytest.mark.parametrize("text", ["Thủ Dầu Một", "Nguyễn Đình Chiểu", "Hoàng Mai", "Gia Lâm", "Quận 1"])
def test_real_place_names_are_not_mistaken_for_questions(text):
    assert places.is_answer(text)


def test_district_numbers_are_whole():
    assert places.matches(dict(name="Cinezo", address="1 Lê Lợi, Quận 1, TP. Hồ Chí Minh"), "q1 hcm")
    assert not places.matches(dict(name="Cinezo", address="1 Lê Lợi, Quận 10"), "Quận 1")


def test_trace_marks_the_route(tmp_path):
    talk(tmp_path, ["Rạp nào gần chỗ tôi?", ASK, "Đà Nẵng"])
    record = json.loads(next(tmp_path.glob("*.jsonl")).read_text().splitlines()[-1])
    assert record["route"] == "cinema_area"
    assert record["original_question"] == "Đà Nẵng"
