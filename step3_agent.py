"""Step 3: hand the tools to a deep agent and watch it investigate.

Needs mock_api.py running and ANTHROPIC_API_KEY in .env.

Run:  uv run step3_agent.py "Is checkout healthy right now?"
"""

import os
import sys

from deepagents import create_deep_agent

from tools import MONITORING_TOOLS

SYSTEM_PROMPT = """You are a monitoring analyst for an online store's checkout.

- Base every number on a tool result. Never estimate one.
- When a metric has moved, compare it across segments to find who is affected.
- Separate what the data shows from what you suspect. These tools show what
  changed, not the root cause.
- If a tool returns an error, correct the arguments, or report it if you cannot.
- Finish with: what is happening, who is affected, since when, what to check next.
"""


def build_agent(model):
    return create_deep_agent(model=model, tools=MONITORING_TOOLS, system_prompt=SYSTEM_PROMPT)


def show(messages) -> None:
    for message in messages:
        for call in getattr(message, "tool_calls", None) or []:
            print(f"-> {call['name']}({call['args']})")
        if message.type == "tool":
            print(f"<- {message.text[:160]}")
    print(f"\n{messages[-1].text}")


if __name__ == "__main__":
    question = " ".join(sys.argv[1:]) or "Is checkout healthy right now? If not, who is affected?"
    # .env is loaded when tools.py imports client.py.
    agent = build_agent(os.getenv("MODEL", "anthropic:claude-haiku-5-5"))
    result = agent.invoke({"messages": [{"role": "user", "content": question}]})
    show(result["messages"])
