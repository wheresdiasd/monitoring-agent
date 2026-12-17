# Monitoring Agent

![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![Deep Agents](https://img.shields.io/badge/LangChain-Deep%20Agents-1C3C3C)
![LangSmith](https://img.shields.io/badge/data-LangSmith-1C3C3C)

**An AI agent that monitors your other AI agents.** Ask it in plain English which runs used the most tokens, cost the most or took the longest, and why. It looks up the answer in [LangSmith](https://www.langchain.com/langsmith), where those runs are recorded.

![The chat page: the agent uses two tools to explain why a run was expensive](docs/chat.png)

## What you can ask

| Question | What the agent calls |
|---|---|
| What was my most expensive run this week? | `top_runs(sort_by="cost", days=7)` |
| What was my slowest failed run? | `top_runs(sort_by="latency", status="error", days=7)` |
| Which run used the most tokens? | `top_runs(sort_by="tokens", days=7)` |
| Why was my most expensive run so expensive? | `top_runs(sort_by="cost", days=7)`, then `get_run_details(run_id=...)` |

Nobody tells the agent which arguments to use. It works them out from each tool's name, description and allowed values.

## How it works

```mermaid
flowchart LR
    You([You]) --> UI[Chat page<br/>or terminal]
    UI --> Agent[Deep agent]
    Agent <--> Model[Language model]
    Agent <--> Top[top_runs]
    Agent <--> Details[get_run_details]
    Top <--> LS[(LangSmith)]
    Details <--> LS
```

1. The model reads your question and the tools' descriptions, then chooses a tool and its arguments.
2. `top_runs` fetches the matching runs from LangSmith.
3. Python ranks them and keeps the top 10.
4. If you asked why, the model passes a run ID to `get_run_details`, which lists the steps inside that run.
5. The model turns the results into an answer.

The model only decides what to look up and how to word the answer. Fetching, filtering and ranking are ordinary code, so the ranking never depends on the model's arithmetic.

## Built with

| Part | Technology |
|---|---|
| Languages | Python 3.11+ for the agent, TypeScript for the chat page |
| Agent | [Deep Agents](https://docs.langchain.com/oss/python/deepagents/overview), LangChain's agent framework |
| Model | GLM-5.3, free on [OpenRouter](https://openrouter.ai). One setting switches it to Claude, OpenAI or another model |
| Data | LangSmith Python SDK |
| Server | LangGraph dev server |
| Chat page | React, TypeScript and Next.js, based on LangChain's [Agent Chat UI](https://github.com/langchain-ai/agent-chat-ui) |
| Packages | [uv](https://docs.astral.sh/uv/) and [pnpm](https://pnpm.io) |

## Design decisions

**Limited choices for the model.** `sort_by` accepts only `tokens`, `cost` or `latency`, so the model can't ask for a metric that doesn't exist.

**Sorting in code.** LangSmith's run query returns the newest runs first and can't sort by tokens. Asking it for 10 runs would give the 10 *latest*, not the 10 *largest*. The tool fetches the whole period, then ranks it.

**Small results.** Everything a tool returns takes up space in the model's context, so the tool returns 10 short lines and not the raw data.

**"Unknown" is not zero.** LangSmith has no cost for some runs. An early version showed those as `$0.0000`, which the model would have read as free. They now say `unknown`.

**Filter by status, rank by metric.** Keeping these separate lets them combine, as in "the most expensive failed runs".

**Tools that work together.** Each line from `top_runs` starts with the run's ID, which is exactly what `get_run_details` needs. That lets the agent answer a question that takes two steps.

**General context, not scripted answers.** The instructions explain how any agent run works and how to weigh possible causes. They don't tell the model what to look for in a particular question.

**A model chosen by testing.** I asked several models the same "why" questions about real runs, with the same tools and instructions, and checked whether each one named the main cause of an expensive run:

| Model | Named the main cause | Time per answer | Price |
|---|---|---|---|
| **GLM-5.3** | 3 of 3 | 15–39 s | Free |
| Claude Haiku 4.5 | 4 of 4 | 4–7 s | About $0.02 |
| Nemotron 3 Ultra | 0 of 4 | 16–38 s | Free |

It's a small test on one run, so it's a guide and not a benchmark. GLM-5.3 is the default because it was accurate and free. Haiku is the better choice when speed matters.

**Error types, not error messages.** For failed runs, `get_run_details` returns only the type, such as `KeyboardInterrupt`. Full messages can contain file paths and other private details.

## Project structure

| File | What it does |
|---|---|
| [`top_runs.py`](top_runs.py) | Tool: ranks recent runs by tokens, cost or latency |
| [`run_details.py`](run_details.py) | Tool: lists the model and tool calls inside one run |
| [`calculate.py`](calculate.py) | Tool: basic arithmetic, for the model to use when it wants to |
| [`agent.py`](agent.py) | The agent: model, tools and instructions, plus a terminal chat |
| [`web/`](web) | The chat page |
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

Put your keys in `.env`. To use another model, change `MODEL` there too. Then set `MONITORED_PROJECT` to the LangSmith project you want to ask about.

### Chat in the terminal

```bash
uv run agent.py
```

### Chat in the browser

Start the agent server. Turning tracing off keeps these chats out of the results the agent reports on:

```bash
LANGSMITH_TRACING=false uv run langgraph dev --no-browser
```

In a second terminal, start the chat page. This needs Node.js and pnpm:

```bash
cd web
pnpm install
NEXT_PUBLIC_API_URL=http://localhost:2024 NEXT_PUBLIC_ASSISTANT_ID=agent pnpm dev
```

Then open http://localhost:3000.

### Run `top_runs` without a model

```bash
uv run top_runs.py
```

## Security and privacy

- **Keys** stay in `.env`, which git ignores. The tools never return them.
- **Files:** Deep Agents includes file tools, but here they work on an empty in-memory space, not on your disk. The agent can't run commands.
- **What the model provider receives:** your questions, plus run IDs, names, statuses, start times, tokens, costs and latencies. For the steps inside a run, it also gets tool names, model names and error types. The tools don't return the prompts or answers from your runs.
- **Local use only:** the dev server has no login, so don't expose it to the internet.

## Known limits

- Runs with an unknown cost go to the bottom when ranking by cost, so "most expensive" means "most expensive with a known price".
- `top_runs` lists the highest values only, so it can't reliably answer "which run was cheapest?"
- The agent reads one LangSmith project at a time.
- For runs with more than 30 steps, `get_run_details` shows only the failed, most expensive and slowest ones.

## Roadmap

- [x] Rank runs by tokens, cost or latency
- [x] Chat in the terminal and the browser
- [x] Explain *why* a run was expensive, slow or failed
- [ ] `list_projects`: compare runs across projects
- [ ] Tests
- [ ] Public demo, with a limit on questions per visitor

## Background

This started as the custom tool homework from lesson 1.5 of LangChain Academy's [Introduction to Deep Agents](https://academy.langchain.com/courses/foundation-introduction-to-deepagents).
