"""A small fake monitoring API, so you can learn without a vendor account.

It contains one planted incident: for the last 6 hours, checkout has been
failing for mobile_safari users only. Your agent's job is to find that.

This is NOT Quantum Metric's API. The endpoints are invented for teaching.

Run:  uv run mock_api.py
"""

import json
import random
from datetime import UTC, datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

API_KEY = "demo-key"
MAX_HOURS = 168
INCIDENT_HOURS = 6

# name: (unit, description, normal value, value for mobile_safari in the incident)
METRICS = {
    "error_rate": ("%", "Share of checkout sessions that hit an error", 1.2, 9.5),
    "conversion_rate": ("%", "Share of checkout sessions that end in an order", 3.4, 1.1),
    "rage_click_rate": ("%", "Share of checkout sessions with repeated frustrated clicks", 0.8, 5.0),
    "page_load_ms": ("ms", "Median checkout page load time", 1800, 1850),
}
# Share of traffic per segment, used to compute "all".
SEGMENTS = {"mobile_safari": 0.3, "mobile_chrome": 0.3, "desktop": 0.4}


def value_at(metric: str, segment: str, hours_ago: int) -> float:
    if segment == "all":
        return sum(value_at(metric, s, hours_ago) * w for s, w in SEGMENTS.items())
    _, _, normal, broken = METRICS[metric]
    in_incident = segment == "mobile_safari" and hours_ago < INCIDENT_HOURS
    # Seeding makes the "random" noise identical on every request.
    noise = random.Random(f"{metric}-{segment}-{hours_ago}").uniform(0.95, 1.05)
    return (broken if in_incident else normal) * noise


def route(path: str, params: dict[str, str]) -> tuple[int, dict]:
    now = datetime.now(UTC).replace(minute=0, second=0, microsecond=0)

    if path == "/v1/metrics":
        return 200, {
            "metrics": [
                {"name": n, "unit": m[0], "description": m[1]} for n, m in METRICS.items()
            ],
            "segments": ["all", *SEGMENTS],
        }

    if path.startswith("/v1/metrics/"):
        metric = path.removeprefix("/v1/metrics/")
        segment = params.get("segment", "all")
        hours = params.get("hours", "24")
        if metric not in METRICS:
            return 404, {"error": f"Unknown metric '{metric}'. Valid: {', '.join(METRICS)}"}
        if segment != "all" and segment not in SEGMENTS:
            return 400, {"error": f"Unknown segment '{segment}'. Valid: all, {', '.join(SEGMENTS)}"}
        if not hours.isdigit() or not 1 <= int(hours) <= MAX_HOURS:
            return 400, {"error": f"hours must be between 1 and {MAX_HOURS}"}
        return 200, {
            "metric": metric,
            "unit": METRICS[metric][0],
            "segment": segment,
            "points": [
                {
                    "time": (now - timedelta(hours=h)).isoformat(),
                    "value": round(value_at(metric, segment, h), 2),
                }
                for h in reversed(range(int(hours)))
            ],
        }

    if path == "/v1/alerts":
        alerts = [
            {
                "id": "AL-102",
                "status": "open",
                "severity": "high",
                "title": "Checkout error_rate above threshold",
                "started_at": (now - timedelta(hours=INCIDENT_HOURS - 1)).isoformat(),
            },
            {
                "id": "AL-097",
                "status": "resolved",
                "severity": "low",
                "title": "page_load_ms briefly above 2500 ms",
                "started_at": (now - timedelta(hours=60)).isoformat(),
            },
        ]
        status = params.get("status", "open")
        if status != "all":
            alerts = [a for a in alerts if a["status"] == status]
        return 200, {"alerts": alerts}

    return 404, {"error": "Not found"}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.headers.get("Authorization") != f"Bearer {API_KEY}":
            status, body = 401, {"error": "Invalid API key"}
        else:
            url = urlparse(self.path)
            params = {k: v[0] for k, v in parse_qs(url.query).items()}
            status, body = route(url.path, params)
        payload = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)


if __name__ == "__main__":
    print("Mock monitoring API on http://127.0.0.1:8787 (Ctrl+C to stop)")
    try:
        ThreadingHTTPServer(("127.0.0.1", 8787), Handler).serve_forever()
    except KeyboardInterrupt:
        pass
