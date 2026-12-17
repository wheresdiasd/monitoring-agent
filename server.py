"""The public web server: serves the chat page and answers questions.

It does as little as possible, because anyone can reach it. Chats aren't stored:
the page sends the conversation with each question.

Run:  uv run uvicorn server:app
"""

import os

# Turn automatic recording off, so visitors' text can't end up in LangSmith.
# private_tracer() below is the only exception, and it hides the text.
os.environ["LANGSMITH_TRACING"] = os.environ["LANGCHAIN_TRACING_V2"] = "false"

import asyncio
import ipaddress
import json
import logging
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from langchain_core.tracers import LangChainTracer
from langsmith import Client
from pydantic import BaseModel, Field

from agent import agent

DAILY_LIMIT = int(os.getenv("DAILY_LIMIT", "50"))
VISITOR_LIMIT = int(os.getenv("VISITOR_LIMIT", "10"))
# Where to record this demo's own runs. Empty means don't record them.
DEMO_PROJECT = os.getenv("DEMO_PROJECT", "")
MAX_QUESTION = 500  # characters
MAX_BODY = 100_000  # bytes
TIMEOUT = 150  # seconds

log = logging.getLogger("uvicorn.error")
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
busy = asyncio.Semaphore(3)  # answers being written at the same time


class ChatMessage(BaseModel):
    # Only plain text from these two. Accepting tool results or system messages
    # would let a visitor forge data or rewrite the agent's instructions.
    role: Literal["user", "assistant"]
    text: str = Field(min_length=1, max_length=10_000)


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=10)


# ---------------------------------------------------------------- limits

questions: Counter = Counter()  # visitor -> questions today, plus "everyone"
counted_day = None


def count_question(visitor: str) -> None:
    """Count one question, or refuse it if a daily limit has been reached."""
    global counted_day
    today = datetime.now(timezone.utc).date()
    if today != counted_day:
        questions.clear()
        counted_day = today
    if questions["everyone"] >= DAILY_LIMIT:
        raise HTTPException(429, "This demo has reached its limit for today. Please try tomorrow.")
    if questions[visitor] >= VISITOR_LIMIT:
        raise HTTPException(429, f"You've used your {VISITOR_LIMIT} questions for today. Thank you!")
    questions["everyone"] += 1
    questions[visitor] += 1


def visitor_id(request: Request) -> str:
    """The visitor's address. Cloudflare passes on the real one in a header."""
    address = request.headers.get("cf-connecting-ip") or request.client.host
    try:
        ip = ipaddress.ip_address(address)
    except ValueError:
        return "unknown"
    # One IPv6 connection has a huge block of addresses, so count the block.
    return str(ipaddress.ip_network(f"{ip}/64", strict=False)) if ip.version == 6 else str(ip)


# ---------------------------------------------------------------- answering


def to_page(message) -> dict:
    """Only the parts of a message that the page shows."""
    return {
        "id": message.id or "",
        "type": message.type,
        "text": str(message.text),
        "tool_calls": [
            {"id": call["id"], "name": call["name"], "args": call["args"]}
            for call in getattr(message, "tool_calls", None) or []
        ],
        "tool_call_id": getattr(message, "tool_call_id", None),
    }


class PrivateClient(Client):
    """Sends runs to LangSmith without any text a visitor wrote or read.

    Hiding inputs and outputs isn't enough: an error message can quote the
    question. This is the last step before sending, so every run passes here.
    """

    def __init__(self):
        super().__init__(hide_inputs=True, hide_outputs=True)

    def create_run(self, *args, **kwargs):
        super().create_run(*args, **error_type_only(kwargs))

    def update_run(self, *args, **kwargs):
        super().update_run(*args, **error_type_only(kwargs))


def error_type_only(run: dict) -> dict:
    """Turn "ValueError('...')" into "ValueError()"."""
    if run.get("error"):
        kind = re.match(r"[\w.]+(?=\()", run["error"])
        run["error"] = f"{kind.group() if kind else 'HiddenError'}()"
    return run


def private_tracer() -> list:
    """Record each run's steps, times and tokens in LangSmith, but not its text."""
    if not DEMO_PROJECT:
        return []
    return [LangChainTracer(project_name=DEMO_PROJECT, client=PrivateClient())]


TRACER = private_tracer()


async def run_agent(history: list[dict], updates: asyncio.Queue) -> None:
    """Put the new messages in the queue after every step, then None at the end."""
    try:
        async with busy, asyncio.timeout(TIMEOUT):
            steps = agent.astream(
                {"messages": history},
                {"recursion_limit": 25, "callbacks": TRACER},
                stream_mode="values",
            )
            async for state in steps:
                new = state["messages"][len(history) :]
                await updates.put({"messages": [to_page(m) for m in new]})
    except TimeoutError:
        await updates.put({"error": "The answer took too long. Please try again."})
    except Exception as e:
        # The details could contain private data, so they stay out of the reply.
        log.error("Agent failed: %s", type(e).__name__)
        await updates.put({"error": "The agent couldn't answer. Please try again in a minute."})
    await updates.put(None)


async def stream_answer(history: list[dict]):
    """One JSON object per line. Empty lines keep a slow connection open."""
    updates: asyncio.Queue = asyncio.Queue()
    task = asyncio.create_task(run_agent(history, updates))
    try:
        while True:
            try:
                update = await asyncio.wait_for(updates.get(), timeout=15)
            except TimeoutError:
                yield "\n"
                continue
            if update is None:
                return
            yield json.dumps(update) + "\n"
    finally:
        task.cancel()  # stops the work if the visitor leaves


@app.post("/api/chat")
async def chat(body: ChatRequest, request: Request) -> StreamingResponse:
    last = body.messages[-1]
    if last.role != "user" or not last.text.strip():
        raise HTTPException(400, "Please ask a question.")
    if len(last.text) > MAX_QUESTION:
        raise HTTPException(400, f"Please keep questions under {MAX_QUESTION} characters.")
    if busy.locked():
        raise HTTPException(503, "The demo is busy. Please try again in a minute.")
    count_question(visitor_id(request))
    history = [{"role": m.role, "content": m.text} for m in body.messages]
    return StreamingResponse(stream_answer(history), media_type="application/x-ndjson")


@app.get("/health")
async def health() -> dict:
    return {"ok": True}


@app.middleware("http")
async def protect(request: Request, call_next):
    if request.method == "POST":
        size = request.headers.get("content-length", "")
        if not size.isdigit() or int(size) > MAX_BODY:
            return JSONResponse({"detail": "That request is too large."}, 413)
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; script-src 'self' 'unsafe-inline'; "
        "style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'"
    )
    return response


PAGE = Path(__file__).parent / "web" / "out"
if PAGE.exists():
    app.mount("/", StaticFiles(directory=PAGE, html=True))
