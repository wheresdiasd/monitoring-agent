"""Talks HTTP to the monitoring API. Knows nothing about agents.

This is the only file to change when you move to a real vendor.
"""

import os
from pathlib import Path

import httpx
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env")


class MonitoringError(Exception):
    """A failure whose message is safe and useful to show to the model."""


def _get(path: str, **params) -> dict:
    base_url = os.getenv("MONITORING_BASE_URL", "http://127.0.0.1:8787")
    api_key = os.getenv("MONITORING_API_KEY", "demo-key")
    try:
        response = httpx.get(
            f"{base_url}{path}",
            params=params,
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=10,
        )
    except httpx.TimeoutException:
        raise MonitoringError("The monitoring API timed out. Try a shorter time range.")
    except httpx.TransportError:
        raise MonitoringError("The monitoring API is unreachable. Do not retry; tell the user.")

    if response.status_code in (401, 403):
        raise MonitoringError("Access denied. Do not retry; ask the user to check the API key.")
    if response.status_code == 429:
        raise MonitoringError("Rate limited. Make fewer calls.")
    if response.status_code in (400, 404):
        # The caller's mistake: pass on the API's explanation so it can be corrected.
        try:
            detail = response.json()["error"]
        except (ValueError, KeyError, TypeError):
            detail = "The request was rejected."
        raise MonitoringError(detail)
    if not response.is_success:
        raise MonitoringError(f"The monitoring API failed (HTTP {response.status_code}).")
    return response.json()


def get_metrics() -> dict:
    return _get("/v1/metrics")


def get_series(metric: str, hours: int, segment: str) -> dict:
    return _get(f"/v1/metrics/{metric}", hours=hours, segment=segment)


def get_alerts(status: str) -> dict:
    return _get("/v1/alerts", status=status)
