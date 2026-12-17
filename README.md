# An agent that monitors your agents

A learning project that goes with lesson 1.5, "Tools", of LangChain Academy's *Introduction to Deep Agents*.

The goal is an agent that answers questions about your own LangSmith runs, such as: **"Which run used the most tokens last week?"**

## Status

- [x] `top_runs`: rank recent runs by tokens, cost or latency
- [x] Connect `top_runs` to a deep agent, with a terminal chat
- [ ] `list_projects`: let the agent choose which project to look at
- [ ] `get_run_details`: explain why one run was expensive
- [x] A web chat page, running locally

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

You need [uv](https://docs.astral.sh/uv/), a LangSmith API key, an OpenRouter API key and some agent runs from the past week.

```bash
uv sync
```

```bash
cp .env.example .env
```

Put your keys in `.env`. If your runs aren't in the course's project, set `MONITORED_PROJECT` too.

Chat with the agent:

```bash
uv run agent.py
```

Or call the tool directly, with no model involved:

```bash
uv run top_runs.py
```

## Chat in the browser

There are two parts. The LangGraph dev server runs the agent, and [Agent Chat UI](https://github.com/langchain-ai/agent-chat-ui) is a ready-made page that talks to it. `langgraph.json` tells the server where the agent is.

Start the server. Turning tracing off keeps these chats out of the results the agent reports on:

```bash
LANGSMITH_TRACING=false uv run langgraph dev --no-browser
```

In a second terminal, from a copy of Agent Chat UI where you've run `pnpm install`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:2024 NEXT_PUBLIC_ASSISTANT_ID=agent pnpm dev
```

Then open http://localhost:3000. The dev server has no login, so keep it on your own machine.

## What the agent can see

`top_runs` returns each run's ID, name, status, start time, tokens, cost and latency. It doesn't return prompts, answers or API keys. Deep Agents also adds file tools, which here work on an empty in-memory space and not on your disk.

Those run details are sent to the model provider, so check that you're happy with that before using real work data.
