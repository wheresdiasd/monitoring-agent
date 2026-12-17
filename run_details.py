"""A tool that explains one agent run: why was it expensive or slow, or why did it fail?"""

import asyncio
import os
import re
from datetime import datetime, timedelta, timezone
from uuid import UUID

from dotenv import load_dotenv
from langchain_core.tools import tool
from langsmith import Client

load_dotenv()


def fetch_trace(run_id: str) -> list:
    """Get a root run and every step inside it, oldest first. Empty if there is no such run."""

    async def query():
        client = Client()
        project = await client.aread_project(
            project_name=os.getenv("MONITORED_PROJECT", "lca-deepagents-development")
        )
        runs = client.runs.query(
            project_ids=[str(project.id)],
            trace_id=run_id,  # a root run's ID is also the ID of its whole trace
            # The default is 1 day ago. The API refuses a range over 401 days.
            min_start_time=datetime.now(timezone.utc) - timedelta(days=400),
            include_subtree_usage=True,  # gives the root run its totals
            selects=[
                "ID", "IS_ROOT", "NAME", "RUN_TYPE", "STATUS", "START_TIME",
                "LATENCY_SECONDS", "PROMPT_TOKENS", "COMPLETION_TOKENS",
                "TOTAL_TOKENS", "TOTAL_COST", "METADATA", "ERROR_PREVIEW",
            ],
            page_size=1000,
        )
        return sorted([run async for run in runs], key=lambda run: run.start_time)

    return asyncio.run(query())


def pick_steps(steps: list) -> list:
    """Keep at most 30 steps: the first 10 failed, 10 most expensive and 10 slowest."""
    if len(steps) <= 30:
        return steps
    failed = [step for step in steps if step.error_preview][:10]
    # Free models have no cost, so tokens decide between them.
    costly = sorted(steps, key=lambda s: (s.total_cost or 0, s.total_tokens or 0), reverse=True)[:10]
    slow = sorted(steps, key=lambda s: s.latency_seconds or 0, reverse=True)[:10]
    keep = {step.id for step in failed + costly + slow}
    return [step for step in steps if step.id in keep]


def describe(run, with_usage: bool = True) -> str:
    """One line about a run or step. None means LangSmith has no figure, which is not zero."""
    parts = [f"{run.name} ({run.run_type}, {run.status})"]
    model = (run.metadata or {}).get("ls_model_name")
    if model:
        parts.append(f"model: {model}")
    if with_usage:
        cost = "unknown" if run.total_cost is None else f"${run.total_cost:.6f}"
        prompt = "unknown" if run.prompt_tokens is None else run.prompt_tokens
        completion = "unknown" if run.completion_tokens is None else run.completion_tokens
        parts.append(f"prompt tokens: {prompt}, completion tokens: {completion}, cost: {cost}")
    latency = "unknown" if run.latency_seconds is None else f"{run.latency_seconds:.3f}s"
    parts.append(f"latency: {latency}")
    if run.error_preview:
        # Only the error's type, as in "ValueError('...')". The message can quote private data.
        error_type = re.match(r"[\w.]+(?=\()", run.error_preview)
        parts.append(f"error type: {error_type.group() if error_type else 'unknown'}")
    return ", ".join(parts)


@tool
def get_run_details(run_id: str) -> str:
    """Show what happened inside one agent run, to explain why it was expensive, slow or failed.

    Use this after top_runs, when the user asks why a run cost so much, took so
    long or failed. Returns the run's totals, then its model and tool calls in
    time order, with status, model, tokens, cost, latency and error type. Long
    runs show only the failed, most expensive and slowest calls. A tool's latency
    includes any calls made inside it. Prompts, answers, tool arguments and error
    messages are never included.

    Args:
        run_id: The ID in square brackets at the start of a top_runs line.
    """
    try:
        trace_id = str(UUID(run_id))
    except ValueError:
        return f"'{run_id}' is not a valid run ID. Call top_runs and copy an ID from its results."

    trace = fetch_trace(trace_id)
    root = next((run for run in trace if run.is_root), None)
    if root is None:
        return f"No run found with ID {run_id}. Call top_runs and copy an ID from its results."

    steps = [run for run in trace if run.run_type in ("llm", "tool")]
    shown = pick_steps(steps)
    lines = [f"Totals: {describe(root)}", f"Model and tool calls: {len(steps)}"]
    # No usage on tool lines: a subagent's tokens are already on its own model calls.
    lines += [describe(step, with_usage=step.run_type == "llm") for step in shown]
    if len(shown) < len(steps):
        lines.append(f"{len(steps) - len(shown)} other calls were left out.")
    return "\n".join(lines)
