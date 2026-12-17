# An agent that monitors your agents

A learning project that goes with lesson 1.5, "Tools", of LangChain Academy's *Introduction to Deep Agents*.

The goal is an agent that answers questions about your own LangSmith runs, such as: **"Which run used the most tokens last week?"**

## Status

- [ ] `top_runs`: rank recent runs by tokens, cost or latency
- [ ] Connect `top_runs` to a deep agent
- [ ] `get_run_details`: explain why one run was expensive

## The design of `top_runs`

| Choice | Why |
|---|---|
| `sort_by` is limited to tokens, cost or latency | The model can't ask for a metric that doesn't exist |
| `status` is a filter, not a sort option | The two combine, as in "the most expensive failed runs" |
| Sorting happens in Python | LangSmith's run query returns the newest runs first and can't sort by tokens |
| It returns 10 lines at most | Everything a tool returns takes up space in the model's context |
| Each line includes the run ID | `get_run_details` will need it |

It looks at root runs only, meaning whole agent runs, and includes the tokens used by the steps inside them.

## Run it

You need [uv](https://docs.astral.sh/uv/), a LangSmith API key and some agent runs from the past week.

```bash
uv sync
```

```bash
cp .env.example .env
```

Put your keys in `.env`, then fill in the four TODOs in `top_runs.py` and run it:

```bash
uv run top_runs.py
```

The output contains real details from your LangSmith account, so check it before sharing it.
