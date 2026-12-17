# Chat page

The browser chat for [Monitoring Agent](../README.md). It's a Next.js app that builds into plain files, which [`server.py`](../server.py) serves.

It started from LangChain's [Agent Chat UI](https://github.com/langchain-ai/agent-chat-ui) (MIT, see [LICENSE](LICENSE)), from the version in the [Deep Agents course repo](https://github.com/langchain-ai/lca-deepagents). Since then it has been cut down to what this demo needs:

- [`use-chat.ts`](src/hooks/use-chat.ts) sends questions and reads the answers. The conversation lives only in the browser tab.
- Each tool call and its result are one small line that expands when clicked.
- Progress messages show what the agent is doing.
- There's no chat history, file upload, or connection to a LangGraph server.

To run it, see the [main README](../README.md#chat-in-the-browser).
