"""Runs the real tools against the real mock API. No LLM key needed."""

import json
import threading
from http.server import ThreadingHTTPServer

import pytest
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage

from mock_api import Handler
from step3_agent import build_agent
from tools import compare_metric, list_alerts, list_metrics, query_metric


@pytest.fixture(autouse=True)
def api(monkeypatch):
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    monkeypatch.setenv("MONITORING_BASE_URL", f"http://127.0.0.1:{server.server_port}")
    monkeypatch.setenv("MONITORING_API_KEY", "demo-key")
    yield
    server.shutdown()
    server.server_close()


def test_incident_is_only_visible_in_mobile_safari():
    def change(segment):
        return json.loads(compare_metric.invoke({"metric": "error_rate", "segment": segment}))[
            "change_pct"
        ]

    assert change("mobile_safari") > 500
    assert abs(change("mobile_chrome")) < 10
    assert abs(change("desktop")) < 10


def test_query_metric_returns_points_and_summary():
    data = json.loads(query_metric.invoke({"metric": "page_load_ms", "hours": 12}))
    assert len(data["points"]) == 12
    assert data["summary"]["min"] <= data["summary"]["avg"] <= data["summary"]["max"]


def test_alerts_default_to_open():
    alerts = json.loads(list_alerts.invoke({}))["alerts"]
    assert [a["id"] for a in alerts] == ["AL-102"]


def test_wrong_metric_name_tells_the_model_the_valid_ones():
    result = compare_metric.invoke({"metric": "errors"})
    assert result.startswith("Error:") and "error_rate" in result


def test_out_of_range_hours_is_an_error_not_a_crash():
    assert query_metric.invoke({"metric": "error_rate", "hours": 500}).startswith("Error:")


def test_bad_key_does_not_leak_the_key(monkeypatch):
    monkeypatch.setenv("MONITORING_API_KEY", "wrong-secret")
    result = list_metrics.invoke({})
    assert "Access denied" in result and "wrong-secret" not in result


def test_unreachable_api_is_an_error_not_a_crash(monkeypatch):
    monkeypatch.setenv("MONITORING_BASE_URL", "http://127.0.0.1:1")
    assert "unreachable" in list_metrics.invoke({})


def test_agent_runs_our_tool_when_the_model_asks():
    class ScriptedModel(GenericFakeChatModel):
        def bind_tools(self, tools, **kwargs):
            return self

    call = {"name": "compare_metric", "args": {"metric": "error_rate"}, "id": "1"}
    model = ScriptedModel(
        messages=iter([AIMessage(content="", tool_calls=[call]), AIMessage(content="Done.")])
    )
    result = build_agent(model).invoke({"messages": [{"role": "user", "content": "Healthy?"}]})
    tool_messages = [m for m in result["messages"] if m.type == "tool"]
    assert json.loads(tool_messages[0].text)["metric"] == "error_rate"
    assert result["messages"][-1].text == "Done."
