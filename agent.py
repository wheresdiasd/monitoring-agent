"""Chat with an agent that answers questions about your LangSmith runs.

Run:  uv run agent.py
"""

import os

from deepagents import create_deep_agent
from langchain_openai import ChatOpenAI

from run_details import get_run_details
from top_runs import top_runs

# The same free OpenRouter model as the course. It must support tool calling.
model = ChatOpenAI(
    model=os.getenv("MODEL", "nvidia/nemotron-3-ultra-550b-a55b:free"),
    base_url="https://openrouter.ai/api/v1",
    api_key=os.environ["OPENROUTER_API_KEY"],
    timeout=60,
    max_retries=2,
)

SYSTEM_PROMPT = """You answer questions about the user's LangSmith agent runs.

- Take every number from a tool result. Never estimate one.
- "unknown" means LangSmith has no figure. It does not mean zero or free.
- Runs with an unknown cost can't be ranked by cost, so say so when it matters.
- Keep answers short: the run's name, when it started, and the figure asked for.
- Write times like "15 Dec, 10:21 UTC". Leave out run IDs unless asked for one.
"""

agent = create_deep_agent(
    name="Monitor_Agent",
    model=model,
    tools=[top_runs, get_run_details],
    system_prompt=SYSTEM_PROMPT,
)


def chat() -> None:
    print("Ask about your runs. Press Enter on an empty line to quit.")
    messages = []
    while question := input("\nYou: ").strip():
        messages.append({"role": "user", "content": question})
        seen = len(messages)
        messages = agent.invoke({"messages": messages})["messages"]
        for message in messages[seen:]:
            for call in getattr(message, "tool_calls", None) or []:
                print(f"  -> {call['name']}({call['args']})")
        print(f"\nAgent: {messages[-1].text}")


if __name__ == "__main__":
    chat()
