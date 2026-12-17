# Monitoring Agent

![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![Deep Agents](https://img.shields.io/badge/LangChain-Deep%20Agents-1C3C3C)
![LangSmith](https://img.shields.io/badge/data-LangSmith-1C3C3C)

**An AI agent that monitors your other AI agents.** Ask it in plain English which runs used the most tokens, cost the most or took the longest. It looks up the answer in [LangSmith](https://www.langchain.com/langsmith), where those runs are recorded.

![The chat page: a question, the tool call the agent chose, the data it got back, and its answer](docs/chat.png)

## What you can ask

| Question | What the agent calls |
|---|---|
| What was my most expensive run this week? | `top_runs(sort_by="cost", days=7)` |
| What was my slowest failed run? | `top_runs(sort_by="latency", status="error", days=7)` |
| Which run used the most tokens? | `top_runs(sort_by="tokens", days=7)` |

Nobody tells the agent which arguments to use. It works them out from the tool's name, description and allowed values.

## How it works

```mermaid
flowchart LR
    You([You]) --> UI[Chat page<br/>or terminal]
    UI --> Agent[Deep agent]
    Agent <--> Model[Language model<br/>via OpenRouter]
    Agent <--> Tool[top_runs]
    Tool <--> LS[(LangSmith)]
```

1. The model reads your question and the tool's description, then chooses the arguments.
2. `top_runs` fetches the matching runs from LangSmith.
3. Python ranks them and keeps the top 10.
4. The model turns those 10 lines into an answer.

The model only makes the flexible decisions in steps 1 and 4. Fetching, filtering and ranking are ordinary code, so the ranking never depends on the model's arithmetic.

## Built with

| Part | Technology |
|---|---|
| Language | Python 3.11+ |
| Agent | [Deep Agents](https://docs.langchain.com/oss/python/deepagents/overview), LangChain's agent framework |
| Model | NVIDIA Nemotron 3 Ultra, a free model on [OpenRouter](https://openrouter.ai) |
| Data | LangSmith Python SDK |
| Server | LangGraph dev server |
| Chat page | [Agent Chat UI](https://github.com/langchain-ai/agent-chat-ui), LangChain's ready-made page (Next.js) |
| Packages | [uv](https://docs.astral.sh/uv/) |

## Design decisions

**Limited choices for the model.** `sort_by` accepts only `tokens`, `cost` or `latency`, so the model can't ask for a metric that doesn't exist.

**Sorting in code.** LangSmith's run query returns the newest runs first and can't sort by tokens. Asking it for 10 runs would give the 10 *latest*, not the 10 *largest*. The tool fetches the whole period, then ranks it.

**Small results.** Everything a tool returns takes up space in the model's context, so the tool returns 10 short lines and not the raw data.

**"Unknown" is not zero.** LangSmith has no cost for some runs. An early version showed those as `$0.0000`, which the model would have read as free. They now say `unknown`.

**Filter by status, rank by metric.** Keeping these separate lets them combine, as in "the most expensive failed runs".

## Project structure

| File | What it does |
|---|---|
| [`top_runs.py`](top_runs.py) | The tool: fetches, ranks and describes runs |
| [`agent.py`](agent.py) | The agent: model, tool and instructions, plus a terminal chat |
| [`langgraph.json`](langgraph.json) | Tells the LangGraph server where the agent is |
| [`.env.example`](.env.example) | The settings you need |

## Getting started

You need [uv](https://docs.astral.sh/uv/), a LangSmith API key, an OpenRouter API key and some agent runs recorded in LangSmith.

```bash
git clone https://github.com/wheresdiasd/monitoring-agent.git
cd monitoring-agent
uv sync
cp .env.example .env
```

Put your keys in `.env`, and set `MONITORED_PROJECT` to the LangSmith project you want to ask about.

### Chat in the terminal

```bash
uv run agent.py
```

### Chat in the browser

Start the agent server. Turning tracing off keeps these chats out of the results the agent reports on:

```bash
LANGSMITH_TRACING=false uv run langgraph dev --no-browser
```

In a second terminal, start the chat page:

```bash
git clone https://github.com/langchain-ai/agent-chat-ui.git
cd agent-chat-ui
pnpm install
NEXT_PUBLIC_API_URL=http://localhost:2024 NEXT_PUBLIC_ASSISTANT_ID=agent pnpm dev
```

Then open http://localhost:3000.

### Run the tool without a model

```bash
uv run top_runs.py
```

## Security and privacy

- **Keys** stay in `.env`, which git ignores. The tool never returns them.
- **Files:** Deep Agents includes file tools, but here they work on an empty in-memory space, not on your disk. The agent can't run commands.
- **What the model provider receives:** your questions, and each run's ID, name, status, start time, tokens, cost and latency. `top_runs` doesn't return prompts or answers.
- **Local use only:** the dev server has no login, so don't expose it to the internet.

## Known limits

- Runs with an unknown cost go to the bottom when ranking by cost, so "most expensive" means "most expensive with a known price".
- The tool lists the highest values only, so it can't reliably answer "which run was cheapest?"
- It reads one LangSmith project at a time.

## Roadmap

- [x] Rank runs by tokens, cost or latency
- [x] Chat in the terminal and the browser
- [ ] `get_run_details`: explain *why* a run was expensive
- [ ] `list_projects`: compare runs across projects
- [ ] Tests
- [ ] Public demo, with a limit on questions per visitor

## Background

This started as the custom tool homework from lesson 1.5 of LangChain Academy's [Introduction to Deep Agents](https://academy.langchain.com/courses/foundation-introduction-to-deepagents).
