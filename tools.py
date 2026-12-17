"""The tools the agent sees. Each one answers a question an analyst would ask."""

import json
from statistics import mean
from typing import Literal

from langchain_core.tools import tool

import client
from client import MonitoringError


@tool
def list_metrics() -> str:
    """List the available metrics (name, unit, meaning) and user segments.

    Call this first if you are not sure of an exact metric or segment name.
    """
    try:
        return json.dumps(client.get_metrics())
    except MonitoringError as e:
        return f"Error: {e}"


@tool
def list_alerts(status: Literal["open", "resolved", "all"] = "open") -> str:
    """List monitoring alerts with severity, title and start time.

    Use this to learn what is already known to be wrong. An alert tells you
    that something happened, not why.
    """
    try:
        return json.dumps(client.get_alerts(status))
    except MonitoringError as e:
        return f"Error: {e}"


@tool
def query_metric(metric: str, hours: int = 24, segment: str = "all") -> str:
    """Get hourly values of one metric, oldest first, plus min, max and average.

    Use this to see the shape of a trend or find when a change started. To
    measure how much something changed, use compare_metric instead.

    Args:
        metric: Exact metric name from list_metrics.
        hours: How many hours back from now, 1 to 48.
        segment: "all", or one segment name from list_metrics.
    """
    if not 1 <= hours <= 48:
        return "Error: hours must be between 1 and 48."
    try:
        data = client.get_series(metric, hours, segment)
    except MonitoringError as e:
        return f"Error: {e}"
    values = [p["value"] for p in data["points"]]
    if not values:
        return "No data for that time range."
    data["summary"] = {"min": min(values), "max": max(values), "avg": round(mean(values), 2)}
    return json.dumps(data)


@tool
def compare_metric(metric: str, hours: int = 6, segment: str = "all") -> str:
    """Compare a metric's average over the last N hours with the N hours before.

    Use this to check whether something changed and by how much. Call it once
    per segment to find which users are affected.

    Args:
        metric: Exact metric name from list_metrics.
        hours: Length of each window in hours, 1 to 84.
        segment: "all", or one segment name from list_metrics.
    """
    if not 1 <= hours <= 84:
        return "Error: hours must be between 1 and 84."
    try:
        data = client.get_series(metric, hours * 2, segment)
    except MonitoringError as e:
        return f"Error: {e}"
    values = [p["value"] for p in data["points"]]
    if len(values) < hours * 2:
        return "Error: not enough data to compare. Try fewer hours."
    before, recent = mean(values[:hours]), mean(values[hours:])
    return json.dumps(
        {
            "metric": metric,
            "unit": data["unit"],
            "segment": segment,
            "window_hours": hours,
            "before": round(before, 2),
            "recent": round(recent, 2),
            "change_pct": round((recent - before) / before * 100, 1) if before else None,
        }
    )


MONITORING_TOOLS = [list_metrics, list_alerts, query_metric, compare_metric]
