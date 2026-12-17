"""Your tool: which of my agent runs used the most tokens, money or time?

The LangSmith query is written for you. You write the part the model sees.

Run:  uv run top_runs.py
"""

import asyncio
import os
from datetime import datetime, timedelta, timezone
from typing import Literal

from dotenv import load_dotenv
from langchain_core.tools import tool
from langsmith import Client

load_dotenv()


# ---------------------------------------------------------------- given to you


def fetch_runs(days: int, status: str, sort_by: str) -> list:
    """Get the top 10 agent runs from the last `days` days, ranked by `sort_by`.

    LangSmith can't sort by these fields, so we fetch every run and sort here.

    Each run has: id, name, start_time, status, total_tokens, total_cost,
    latency_seconds. Tokens and cost can be None when nothing was recorded.
    """

    async def query():
        client = Client()
        project = await client.aread_project(
            project_name=os.getenv("MONITORED_PROJECT", "lca-deepagents-development")
        )
        filters = {} if status == "any" else {"has_error": status == "error"}
        runs = client.runs.query(
            project_ids=[str(project.id)],
            min_start_time=datetime.now(timezone.utc) - timedelta(days=days),
            is_root=True,  # whole agent runs, not each step inside them
            include_subtree_usage=True,  # add up the tokens of those steps
            selects=[
                "ID", "NAME", "START_TIME", "STATUS",
                "TOTAL_TOKENS", "TOTAL_COST", "LATENCY_SECONDS",
            ],
            page_size=1000,
            **filters,
        )
        all_runs = [run async for run in runs]
        field = {"tokens": "total_tokens", "cost": "total_cost", "latency": "latency_seconds"}[sort_by]
        ranked = sorted(all_runs, key=lambda run: getattr(run, field) or 0, reverse=True)[:10]
        return ranked

    return asyncio.run(query())


# ---------------------------------------------------------------- your part


@tool
def top_runs(
    sort_by: Literal["tokens", "cost", "latency"] = "tokens",
    status: Literal["any", "success", "error"] = "any",
    days: int = 7,
) -> str:
    """List my top 10 agent runs, ranked by tokens, cost or latency, highest first.

    Use this when the user asks which runs used the most tokens, cost the most
    or took the longest. To look only at failed runs, set status to "error".
    Each line starts with the run ID in square brackets.

    Args:
        sort_by: What to rank by.
        status: Which runs to include.
        days: How many days back from now to look.
    """
    runs = fetch_runs(days, status, sort_by)

    def describe(run) -> str:
        # None means LangSmith has no figure, which is not the same as zero.
        tokens = "unknown" if run.total_tokens is None else run.total_tokens
        cost = "unknown" if run.total_cost is None else f"${run.total_cost:.4f}"
        latency = "unknown" if run.latency_seconds is None else f"{run.latency_seconds:.2f}s"
        return (
            f"[{run.id}] {run.name} ({run.status}) started {run.start_time.isoformat()}, "
            f"tokens: {tokens}, cost: {cost}, latency: {latency}"
        )

    return "\n".join(describe(run) for run in runs)


if __name__ == "__main__":
    print(top_runs.invoke({"sort_by": "tokens"}))
