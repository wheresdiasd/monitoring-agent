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


def fetch_runs(days: int, status: str) -> list:
    """Get every agent run from the last `days` days. LangSmith can't sort them.

    Each run has: id, name, start_time, status, total_tokens, total_cost,
    latency_seconds. Tokens and cost can be None when nothing was recorded.
    """

    async def query():
        client = Client()
        project = await client.aread_project(
            project_name=os.getenv("LANGSMITH_PROJECT", "default")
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
        return [run async for run in runs]

    return asyncio.run(query())


# ---------------------------------------------------------------- your part


@tool
def top_runs(
    sort_by: str = "tokens",  # TODO 1: allow only tokens, cost or latency
    status: Literal["any", "success", "error"] = "any",
    days: int = 7,
) -> str:
    """TODO 2: say what this returns, and when the model should use it."""
    runs = fetch_runs(days, status)

    # TODO 3: sort runs by the chosen metric, biggest first, and keep 10.

    # TODO 4: return one line of text per run. Which facts does the model need
    # to answer "which run used the most tokens?" and to look that run up later?
    raise NotImplementedError("Fill in TODO 3 and TODO 4")


if __name__ == "__main__":
    print(top_runs.invoke({"sort_by": "tokens"}))
