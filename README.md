# Build a monitoring agent: custom tools for Deep Agents

A hands-on companion to lesson 1.5, "Tools", of LangChain Academy's *Introduction to Deep Agents*. The lesson builds one tool, `read_sql`. Here you build four that work together, so an agent can answer: **"Is checkout healthy right now? If not, who is affected?"**

Steps 1 and 2 need no API key and no LLM.

## The idea to hold on to

The model never runs your code. It reads a description of each tool and replies with a request such as "call `compare_metric` with `metric=error_rate`". The agent runtime runs the function and sends the result back as text. Then the model decides what to do next.

So a tool has two audiences: Python runs the body, and the model reads the name, docstring, arguments and returned text. Most tool problems are in the part the model reads.

## The files

| File | What it does |
|---|---|
| `mock_api.py` | A fake monitoring API with one planted incident |
| `client.py` | Makes the HTTP calls and turns failures into clear messages |
| `tools.py` | The four tools the model sees |
| `step1_…`, `step2_…`, `step3_…` | The scripts you run, in order |
| `test_tools.py` | Tests for the tools, with no LLM |
| `top_runs.py` | Your own tool, with gaps to fill in: which of my agent runs used the most tokens, money or time? It reads real LangSmith data, so it needs `LANGSMITH_API_KEY` |

`client.py` and `tools.py` are separate because they change for different reasons. A new vendor changes the client. A model misusing a tool changes the tool.

## Setup

Run every command from the root of this repo.

```bash
uv sync
```

## Step 1: See what the model sees

```bash
uv run step1_inspect_tool.py
```

This prints the name, description and arguments of `compare_metric`. That is all the model has to go on. Now open `tools.py` and find where each part comes from:

- The **name** is the function name.
- The **description** is the docstring.
- The **arguments** are the type hints and defaults.

Notice that the docstrings say *when* to use a tool, and not only what it does. The one for `query_metric` even points elsewhere: "To measure how much something changed, use compare_metric instead." With one tool, the model has nothing to choose between. With four, that sentence is how it chooses.

**Check yourself:** `list_alerts` uses `Literal["open", "resolved", "all"]`, but `metric` is a plain `str`. Why not a `Literal` there too?

<details><summary>Answer</summary>

The alert statuses are fixed, so listing them stops the model from inventing one. Metric names belong to the API and can change, so the model looks them up with `list_metrics`.

</details>

## Step 2: Be the model

Start the API and leave it running:

```bash
uv run mock_api.py
```

In a second terminal, in the same folder:

```bash
uv run step2_call_tools.py
```

The script calls the tools in the order a good analyst would:

1. `list_alerts` says the checkout error rate is above its threshold.
2. `compare_metric` runs once per segment. Overall errors are up about 210%, but `mobile_safari` is up about 690% and the other segments are flat.
3. A deliberate mistake, `metric="errors"`, returns `Error: Unknown metric 'errors'. Valid: error_rate, …`.

Three design choices to find in `tools.py`:

**Tools match questions, not endpoints.** The API has no "compare" endpoint. `compare_metric` fetches the data and does the arithmetic in Python, because models are unreliable at averaging long lists of numbers.

**Results stay small.** Everything a tool returns goes into the model's context, and you pay for it again on each later model call. That is why `query_metric` stops at 48 points and includes a summary.

**Errors are instructions.** As in the lesson's `read_sql`, errors are returned as text instead of raised. The unknown-metric message lists the valid names, so the model can correct itself. The bad-key message says not to retry, because retrying cannot help.

## Step 3: Hand the tools to an agent

Copy the example settings, then put your Anthropic key in `.env`:

```bash
cp .env.example .env
```

With `mock_api.py` still running:

```bash
uv run step3_agent.py
```

Lines starting with `->` are the model's requests, and lines starting with `<-` are the results. Compare its path with yours from Step 2. It can differ between runs, because the model chooses the path.

Then try questions that need different tools:

```bash
uv run step3_agent.py "When exactly did the checkout errors start?"
```

```bash
uv run step3_agent.py "Is the problem caused by slow pages?"
```

The second one is a useful test. Page load time barely moved, so a good answer says slow pages are not supported by the data. It should not invent another cause.

In `step3_agent.py`, the system prompt holds rules for the whole investigation, such as "never estimate a number". Guidance about one tool belongs in that tool's docstring, so it travels with the tool.

Your tools are added to the built-in ones (`read_file`, `write_file`, `task` and others). They don't replace them.

## Step 4: Break it on purpose

Change one thing at a time, rerun Step 3, and undo it:

1. Replace the `compare_metric` docstring with `"""Compare."""`. Does the agent still pick it, and does it still check each segment?
2. In `client.py`, change the 400/404 branch to raise `MonitoringError("Bad request.")`. Ask about "errors" and see whether the agent recovers.
3. Stop `mock_api.py`. The agent should report that it can't reach the data, not make up numbers.

After undoing your changes, confirm everything works again:

```bash
uv run pytest
```

## Exercises

**1. Write your own tool.** Finding the affected users takes one `compare_metric` call per segment. Write `compare_segments(metric, hours)`, which checks them all in one call, and add it to `MONITORING_TOOLS`.

<details><summary>One solution</summary>

```python
@tool
def compare_segments(metric: str, hours: int = 6) -> str:
    """Compare a metric's recent change across every user segment in one call.

    Use this to find which users are affected by a change.

    Args:
        metric: Exact metric name from list_metrics.
        hours: Length of each window in hours, 1 to 84.
    """
    try:
        segments = client.get_metrics()["segments"]
    except MonitoringError as e:
        return f"Error: {e}"
    return "\n".join(
        compare_metric.invoke({"metric": metric, "hours": hours, "segment": s}) for s in segments
    )
```

The trade-off: fewer model calls, but one more tool to choose from. Update the `compare_metric` docstring too, since it still tells the model to call it once per segment.

</details>

**2. Test it.** Add a test to `test_tools.py` that checks your tool singles out `mobile_safari`.

**3. Add an action.** Every tool so far only reads. Write `acknowledge_alert(alert_id)`, which can just return a message. Before using a tool like this for real, a person should approve each call. `create_deep_agent` has an `interrupt_on` setting for that, covered in lesson 1.8.

## Moving to Quantum Metric

`mock_api.py` is **not** Quantum Metric's API. I found no public documentation for a Quantum Metric data API, so the endpoints here are invented. Before connecting it, ask your Quantum Metric admin or account team:

- Does our plan include API access to metrics and alerts, and where is the documentation?
- How does it authenticate, and can we have a **read-only** credential?
- What are the rate limits and the longest time range per request?
- Can responses include personal data or session replays? If so, are we allowed to send them to an LLM provider?

Then:

1. Set `MONITORING_BASE_URL` and `MONITORING_API_KEY` in `.env`.
2. In `client.py`, change the paths, authentication and error handling, and convert responses to the shape the tools expect. For example, `get_series` must return `unit` and `points`, oldest first, with one `value` per hour.
3. Update the limits in `tools.py` (48 and 84 hours) if the vendor's differ.

The same steps work for another monitoring API, such as Datadog or Grafana.
