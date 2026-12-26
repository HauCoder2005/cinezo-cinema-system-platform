import json

import httpx
import pytest
from test_2026_12_15_assistant_service import CAT, Fake, call

from cinezo_ai.assistant.app import Request, create_app
from cinezo_ai.assistant.orchestrator import Assistant
from cinezo_ai.assistant.settings import Settings
from cinezo_ai.assistant.tools import BackendToolExecutor, Context


@pytest.fixture(autouse=True)
def fixed_model_dates(monkeypatch):
    """These cases use fixed model dates; period correction has its own tests."""
    monkeypatch.setattr("cinezo_ai.assistant.routing.plain_period", lambda *_: None)


DATES = {"start_date": "2026-12-01", "end_date": "2026-12-15"}
BRANCHES = [{"id": 1, "name": "Cinezo Nguyễn Huệ"}, {"id": 2, "name": "Cinezo Hai Bà Trưng"}]
TOKEN = "private-user-token"


def occupancy(showtimes=2, sold=25):
    return {
        "data": dict(
            startDate=DATES["start_date"],
            endDate=DATES["end_date"],
            cinemaId=1,
            cinemaName="Cinezo Nguyễn Huệ",
            totalShowtimes=showtimes,
            totalCapacity=100 if showtimes else 0,
            soldSeats=sold,
            occupancyPercent=float(sold) if showtimes else 0.0,
            topMovies=[
                dict(
                    movieId=i,
                    title=f"Phim {i}",
                    totalShowtimes=1,
                    soldSeats=0,
                    totalCapacity=10,
                    occupancyPercent=0.0,
                )
                for i in range(1, 8)
            ],
        )
    }


def booking():
    return {
        "data": dict(
            bookingCode="BK00000001",
            status="PAID",
            paymentStatus="PAID",
            movieTitle="Phim A",
            cinemaId=1,
            cinemaName="Cinezo Nguyễn Huệ",
            roomName="Phòng 1",
            startTime="2026-12-17T18:30:00",
            seats=["A1", "A2"],
            combos=[dict(name="Combo A", quantity=1, price=50000)],
            totalPrice=150000,
            createdAt="2026-12-16T10:00:00",
            maskedCustomerName="Ng*** V** A",
            email="private@example.test",
            phone="0900000000",
            token="do-not-render",
        )
    }


def service(tmp_path, role, outputs=(), handler=None, branch=1):
    seen = []

    def handle(request):
        seen.append(request)
        assert "cookie" not in request.headers
        if request.url.path == "/api/public/cinemas":
            return httpx.Response(200, json={"data": BRANCHES})
        assert request.headers.get("Authorization") == ("Bearer " + TOKEN if role != "CLIENT" else None)
        if handler:
            return handler(request)
        if request.url.path == "/api/public/movies":
            return httpx.Response(
                200, json={"data": [dict(id=10, title="Phim A", durationMinutes=90, status="NOW_SHOWING")]}
            )
        if request.url.path == "/api/admin/dashboard/reports/occupancy":
            return httpx.Response(200, json=occupancy())
        pytest.fail("unexpected request " + request.url.path)

    http = httpx.Client(
        base_url="http://backend", transport=httpx.MockTransport(handle), cookies={"session": "bad"}
    )
    assistant = Assistant(
        Settings(internal_token="private-internal", trace_dir=tmp_path, max_steps=1),
        Fake(outputs),
        BackendToolExecutor(CAT, http),
    )
    ctx = Context(
        role,
        True,
        TOKEN,
        "customer" if role == "CLIENT" else "business",
        branch if role != "CLIENT" else None,
    )
    return assistant, ctx, seen


def trace(tmp_path):
    return json.loads(next(tmp_path.glob("*.jsonl")).read_text())


@pytest.mark.parametrize("role", ["CLIENT", "STAFF", "MANAGER", "ADMIN"])
def test_public_lookup_routes_customer_with_original_role(tmp_path, role):
    assistant, ctx, _ = service(tmp_path, role, [call("search_movies", {"status": "NOW_SHOWING"})])
    answer = assistant.chat("Phim hành động nào đang chiếu?", ctx)
    assert "Phim A" in answer.reply
    record = trace(tmp_path)
    assert record["route"] == record["pipeline_agent"] == "customer"
    assert record["role"] == role
    assert "trợ lý khách hàng Cinezo" in assistant.model.history[0][0].content
    assert assistant.model.history[0][0].content.count("CLIENT") == 1


def test_staff_public_showtimes_rewrite_and_known_other_branch(tmp_path):
    def handle(request):
        assert request.url.path == "/api/showtimes/public"
        return httpx.Response(200, json=[])

    assistant, ctx, _ = service(
        tmp_path, "STAFF", [call("search_showtimes", {"date": "2026-12-17", "cinema_id": 1})], handle
    )
    assistant.chat("Tối nay rạp mình chiếu phim gì?", ctx)
    assert assistant.model.history[0][1].content.endswith(" ở Cinezo Nguyễn Huệ")
    assert trace(tmp_path)["original_question"] == "Tối nay rạp mình chiếu phim gì?"
    other, ctx, _ = service(tmp_path / "other", "MANAGER", [call("search_movies")])
    other.chat("Phim đang chiếu ở Hai Bà Trưng?", ctx)
    assert not other.model.history[0][1].content.endswith("Nguyễn Huệ")


@pytest.mark.parametrize("question", ["Doanh thu hôm nay bao nhiêu?", "Phim nào bán chạy nhất tuần này?"])
def test_staff_report_never_calls_model_or_network(tmp_path, question):
    assistant, ctx, seen = service(tmp_path, "STAFF")
    answer = assistant.chat(question, ctx)
    assert answer.reply == "Báo cáo chỉ dành cho quản lý."
    assert not seen and not assistant.model.history and not answer.tool_calls


@pytest.mark.parametrize("role", ["STAFF", "MANAGER", "ADMIN"])
def test_nonclient_my_bookings_is_blocked_before_executor(tmp_path, role):
    assistant, ctx, seen = service(tmp_path, role, [call("get_my_bookings")])
    answer = assistant.chat("Vé tôi đã đặt?", ctx)
    assert answer.reply == "Mục này dành cho tài khoản khách hàng."
    assert not answer.tool_calls
    assert all(r.url.path == "/api/public/cinemas" for r in seen)
    assert trace(tmp_path)["guards"][-1]["guard"] == "customer_only"


@pytest.mark.parametrize("role", ["STAFF", "MANAGER", "ADMIN"])
@pytest.mark.parametrize("status", [200, 404, 403])
def test_lookup_booking_without_model(tmp_path, role, status):
    def handle(request):
        assert request.url.path == "/api/admin/bookings/assistant/BK00000001"
        return httpx.Response(status, json=booking())

    assistant, ctx, seen = service(tmp_path, role, handler=handle)
    answer = assistant.chat("Tra đơn bk00000001", ctx)
    assert len(seen) == 1 and not assistant.model.history and answer.steps == 0
    assert trace(tmp_path)["route"] == "booking"
    if status == 200:
        for text in [
            "BK00000001",
            "Đã thanh toán",
            "Phim A",
            "Nguyễn Huệ",
            "Phòng 1",
            "17/12/2026 18:30",
            "A1, A2",
            "Combo A",
            "150.000 đ",
            "Ng*** V** A",
        ]:
            assert text in answer.reply
        for secret in ["private@example.test", "0900000000", "do-not-render", TOKEN]:
            assert secret not in answer.reply
            assert secret not in next(tmp_path.glob("*.jsonl")).read_text()
    elif status == 404:
        assert answer.reply == "Không tìm thấy đơn BK00000001 trong phạm vi bạn được xem."
    else:
        assert answer.reply == "Tài khoản này không tra cứu được đơn."


@pytest.mark.parametrize(
    ("showtimes", "sold", "status"), [(2, 25, 200), (0, 0, 200), (2, 0, 200), (2, 25, 400)]
)
def test_occupancy_api_and_render(tmp_path, showtimes, sold, status):
    def handle(request):
        assert request.url.path == "/api/admin/dashboard/reports/occupancy"
        assert dict(request.url.params) == {
            "startDate": DATES["start_date"],
            "endDate": DATES["end_date"],
            "cinemaId": "1",
        }
        return httpx.Response(status, json=occupancy(showtimes, sold))

    assistant, ctx, _ = service(tmp_path, "MANAGER", [call("get_occupancy_report", DATES)], handle)
    answer = assistant.chat("Tỷ lệ lấp đầy tuần này", ctx)
    assert answer.steps == 1
    if status == 400:
        assert "92 ngày" in answer.reply
    else:
        for text in ["Cinezo Nguyễn Huệ", "01/12/2026", "15/12/2026", f"{sold}%", "Phim 5"]:
            assert text in answer.reply
        assert "Phim 6" not in answer.reply
        if not showtimes:
            assert "Chưa có suất chiếu trong khoảng này." in answer.reply
        if not sold:
            assert "Chưa có ghế nào được bán trong khoảng này." in answer.reply


def test_wrong_occupancy_tool_rewritten_and_manager_still_scoped(tmp_path):
    from test_2026_12_15_assistant_business import report

    def handle(request):
        assert request.url.path == "/api/admin/dashboard/reports/revenue"
        assert request.url.params["cinemaId"] == "1"
        return httpx.Response(200, json=report())

    assistant, ctx, _ = service(tmp_path, "MANAGER", [call("get_occupancy_report", DATES)], handle)
    answer = assistant.chat("Tình hình chi nhánh tôi hôm qua thế nào?", ctx)
    assert answer.tool_calls[0].name == "get_branch_performance"
    assert trace(tmp_path)["guards"][0]["guard"] == "occupancy_to_branch_performance"


@pytest.mark.parametrize("question", ["Tỷ lệ lấp đầy Hai Bà Trưng", "Tỷ lệ lấp đầy toàn chuỗi"])
def test_occupancy_manager_other_branch_or_chain_refused(tmp_path, question):
    assistant, ctx, seen = service(tmp_path, "MANAGER", [call("get_occupancy_report", DATES)])
    answer = assistant.chat(question, ctx)
    assert answer.behavior == "refuse" and not answer.tool_calls
    assert len(seen) == 1


@pytest.mark.parametrize("branch", [1, None])
def test_staff_whoami_and_app_accepts_nullable_branch(tmp_path, branch):
    assistant, _, _ = service(tmp_path, "STAFF", branch=branch)
    endpoint = next(route.endpoint for route in create_app(assistant).routes if route.path == "/v1/chat")
    answer = endpoint(
        Request(
            agent="business",
            role="STAFF",
            branch_id=branch,
            user_id_present=True,
            display_name="Nhân viên A",
            messages=[{"role": "user", "content": "tôi là ai"}],
        )
    )
    assert "Nhân viên quầy" in answer.reply
    assert ("Nguyễn Huệ" if branch else "chưa được gán rạp") in answer.reply
    assert not assistant.model.history


@pytest.mark.parametrize("question", ["xin chào", "bạn làm được gì"])
def test_staff_greeting_suggestions(tmp_path, question):
    assistant, ctx, seen = service(tmp_path, "STAFF")
    answer = assistant.chat(question, ctx)
    assert "Tra đơn BK00000001" in answer.reply and "ghế trống" in answer.reply
    assert not seen and not assistant.model.history


def test_admin_occupancy_all_branches(tmp_path):
    def handle(request):
        assert "cinemaId" not in request.url.params
        data = occupancy()
        data["data"].update(cinemaId=None, cinemaName="Toàn chuỗi")
        return httpx.Response(200, json=data)

    assistant, ctx, _ = service(tmp_path, "ADMIN", [call("get_occupancy_report", DATES)], handle, branch=None)
    answer = assistant.chat("Tỷ lệ lấp đầy các chi nhánh tháng này", ctx)
    assert "Toàn chuỗi" in answer.reply and answer.steps == 1


@pytest.mark.parametrize(
    ("api", "field", "value"),
    [
        ("occupancy", "cinemaId", 2),
        ("occupancy", "soldSeats", "25"),
        ("occupancy", "totalCapacity", True),
        ("occupancy", "occupancyPercent", "nan"),
        ("booking", "cinemaId", 2),
        ("booking", "totalPrice", -1),
        ("booking", "bookingCode", "BK00000002"),
    ],
)
def test_bad_or_wrong_scope_response_rejected(tmp_path, api, field, value):
    def handle(request):
        raw = occupancy() if api == "occupancy" else booking()
        raw["data"][field] = value
        return httpx.Response(200, json=raw)

    assistant, ctx, _ = service(tmp_path, "MANAGER", [call("get_occupancy_report", DATES)], handle)
    answer = assistant.chat("Tỷ lệ lấp đầy tuần này" if api == "occupancy" else "Tra đơn BK00000001", ctx)
    assert answer.reply == "Xin lỗi, mình chưa tra cứu được. Bạn thử lại nhé."


@pytest.mark.parametrize("tool", ["forecast_revenue", "predict_occupancy", "get_promotion_performance"])
def test_implemented_reports_map_backend_forbidden(tmp_path, tool):
    args = (
        {"horizon_days": 7}
        if tool == "forecast_revenue"
        else {"date": "2026-12-18"}
        if tool == "predict_occupancy"
        else DATES
    )
    assistant, ctx, seen = service(
        tmp_path, "MANAGER", [call(tool, args)], handler=lambda _: httpx.Response(403)
    )
    answer = assistant.chat("Dự báo và khuyến mãi của chi nhánh tôi", ctx)
    assert answer.behavior == "refuse"
    assert any("/api/admin/dashboard/reports/" in request.url.path for request in seen)


def test_staff_clarify_history_is_preserved_before_routing(tmp_path):
    assistant, _, _ = service(tmp_path, "STAFF")
    endpoint = next(route.endpoint for route in create_app(assistant).routes if route.path == "/v1/chat")
    answer = endpoint(
        Request(
            agent="business",
            role="STAFF",
            user_id_present=True,
            messages=[
                {"role": "user", "content": "Doanh thu"},
                {"role": "assistant", "content": "Bạn muốn tra cứu ngày nào?"},
                {"role": "user", "content": "tháng này"},
            ],
        )
    )
    assert answer.reply == "Báo cáo chỉ dành cho quản lý."
    assert trace(tmp_path)["original_question"] == "tháng này"


def test_probe_personas_scenarios_and_token_redaction(tmp_path, monkeypatch, capsys):
    import importlib.util
    from pathlib import Path

    script = Path(__file__).resolve().parents[1] / "scripts/2026-12-16-assistant-probe.py"
    spec = importlib.util.spec_from_file_location("probe", script)
    probe = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(probe)
    assert probe.PERSONAS["staff"] == ("business", "STAFF", 1, "STAFF_TOKEN")
    ids = [row[0] for row in probe.SCENARIOS]
    assert len(ids) == len(set(ids))
    assert {*(f"s{i:02}" for i in range(1, 8)), "m15", "m16", "m17", "a09", "a10"} <= set(ids)
    monkeypatch.setenv("CINEZO_ASSISTANT_INTERNAL_TOKEN", "secret-internal")
    monkeypatch.setenv("STAFF_TOKEN", "secret-staff")
    monkeypatch.setattr(probe, "LOG", tmp_path)
    monkeypatch.setattr(probe, "ONLY", "s06")
    monkeypatch.setattr(probe, "directory", lambda: {})
    monkeypatch.setattr(
        probe, "chat", lambda *_: (200, {"reply": "secret-internal secret-staff", "behavior": "chat"}, 0.0)
    )
    probe.main()
    for path in tmp_path.iterdir():
        assert "secret-internal" not in path.read_text()
        assert "secret-staff" not in path.read_text()
    assert "secret-staff" not in capsys.readouterr().out


def test_staff_null_branch_booking_relies_on_backend_404(tmp_path):
    assistant, ctx, seen = service(tmp_path, "STAFF", handler=lambda _: httpx.Response(404), branch=None)
    answer = assistant.chat("Tra đơn BK00000001", ctx)
    assert len(seen) == 1 and not assistant.model.history
    assert answer.reply == "Không tìm thấy đơn BK00000001 trong phạm vi bạn được xem."
