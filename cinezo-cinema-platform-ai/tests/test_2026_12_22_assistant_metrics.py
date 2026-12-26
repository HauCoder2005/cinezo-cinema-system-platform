import json

import httpx
import pytest
from fastapi import HTTPException
from test_2026_12_15_assistant_service import CAT, INTERNAL, USER, call, service

from cinezo_ai.assistant import metrics
from cinezo_ai.assistant.app import create_app
from cinezo_ai.assistant.tools import BackendToolExecutor
from cinezo_ai.llm import ToolCallRequest


def value(name, **labels):
    return metrics.REGISTRY.get_sample_value("cinezo_assistant_" + name, labels) or 0


def test_request_refuse_guard_and_inflight(tmp_path):
    assistant = service(tmp_path, [json.dumps(dict(behavior="refuse", refuse_reason="other_user_data"))])
    before = value("requests_total", role="CLIENT", agent="customer", outcome="refuse")
    assistant.chat("số điện thoại của anh Nam", USER)
    assert value("requests_total", role="CLIENT", agent="customer", outcome="refuse") == before + 1
    before = value("guard_triggered_total", guard="dialogue")
    assistant.chat("xin chào", USER)
    assert value("guard_triggered_total", guard="dialogue") == before + 1
    assert value("inflight_requests") == 0


@pytest.mark.parametrize(("code", "status"), [(200, "empty"), (400, "client_error"), (503, "server_error")])
def test_tool_http_status_and_duration(code, status):
    with httpx.Client(
        base_url="http://backend",
        transport=httpx.MockTransport(lambda request: httpx.Response(code, json={"data": []})),
    ) as client:
        executor = BackendToolExecutor(CAT, client)
        before = value("tool_calls_total", tool="search_movies", status=status)
        metrics.tool("search_movies", lambda: executor.execute(ToolCallRequest(name="search_movies"), USER))
    assert value("tool_calls_total", tool="search_movies", status=status) == before + 1
    assert value("tool_call_duration_seconds_count", tool="search_movies") > 0


def test_tool_ok_and_timeout_outcomes(tmp_path):
    assistant = service(tmp_path, [call("get_movie_details", {"movie_id": 101}), "invalid"])
    before = value("tool_calls_total", tool="get_movie_details", status="ok")
    assistant.chat("phim Đêm Gương Không Bóng", USER)
    assert value("tool_calls_total", tool="get_movie_details", status="ok") == before + 1

    def timeout(request):
        raise httpx.ReadTimeout("unavailable")

    with httpx.Client(base_url="http://backend", transport=httpx.MockTransport(timeout)) as client:
        assistant = service(tmp_path, [call("search_movies")])
        assistant.executor = BackendToolExecutor(CAT, client)
        before = value("requests_total", role="CLIENT", agent="customer", outcome="timeout")
        assistant.chat("phim hành động nào đang chiếu", USER)
        assert value("requests_total", role="CLIENT", agent="customer", outcome="timeout") == before + 1


def test_metrics_authentication_and_private_labels(tmp_path):
    app = create_app(service(tmp_path, []))
    route = next(route for route in app.routes if route.path == "/metrics")
    auth = route.dependant.dependencies[0].call
    for token in (None, "wrong"):
        with pytest.raises(HTTPException):
            auth(None, "Bearer " + token if token else None)
    auth(INTERNAL, None)
    auth(None, "Bearer " + INTERNAL)
    body = route.endpoint().body.decode()
    assert INTERNAL not in body
    for family in metrics.REGISTRY.collect():
        for sample in family.samples:
            assert set(sample.labels) <= {"role", "agent", "outcome", "tool", "guard", "status", "le"}
    before = value("guard_triggered_total", guard="other")
    metrics.guard("BK00000001 secret arbitrary text")
    assert value("guard_triggered_total", guard="other") == before + 1
    assert "BK00000001" not in route.endpoint().body.decode()


def test_unknown_tool_dropped_and_parse_failure(tmp_path):
    assistant = service(tmp_path, [call("invented_tool"), "invalid output"])
    before = value("guard_triggered_total", guard="dropped_hallucinated_tool")
    assistant.chat("phim hành động nào đang chiếu", USER)
    assert value("guard_triggered_total", guard="dropped_hallucinated_tool") == before + 1
    assistant = service(tmp_path, ["not json"])
    before = value("model_parse_failures_total")
    assistant.chat("phim hành động nào đang chiếu", USER)
    assert value("model_parse_failures_total") == before + 1


def test_model_token_counts_are_real_ids(monkeypatch):
    from threading import Lock
    from types import SimpleNamespace
    from unittest.mock import Mock

    import torch

    from cinezo_ai.assistant.model import LocalQwenClient

    client = LocalQwenClient.__new__(LocalQwenClient)
    client.lock = Lock()
    client.limit = 10
    inputs = SimpleNamespace(input_ids=torch.tensor([[1, 2, 3]]))

    class Inputs(dict):
        input_ids = inputs.input_ids

        def to(self, device):
            return self

    tokenizer = Mock(return_value=Inputs())
    tokenizer.apply_chat_template.return_value = "prompt"
    tokenizer.decode.return_value = "reply"
    client.tokenizer = tokenizer
    client.model = Mock(device="cpu")
    client.model.generate.return_value = torch.tensor([[1, 2, 3, 4, 5]])
    before_in, before_out = value("prompt_tokens_total"), value("generated_tokens_total")
    output = client.chat([], [])
    assert (output.prompt_tokens, output.completion_tokens) == (3, 2)
    assert value("prompt_tokens_total") == before_in + 3
    assert value("generated_tokens_total") == before_out + 2
