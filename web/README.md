# Chat page

The browser chat for [Monitoring Agent](../README.md). It's a Next.js app that talks to the LangGraph server.

It's based on LangChain's [Agent Chat UI](https://github.com/langchain-ai/agent-chat-ui) (MIT, see [LICENSE](LICENSE)), from the version in the [Deep Agents course repo](https://github.com/langchain-ai/lca-deepagents).

Changes from the original:

- Each tool call and its result are one small line that expands when clicked
- Example questions on a new chat
- A labelled "New chat" button
- No file upload and no link to the original project
- The closed side panel can no longer be scrolled into view

To run it, see the [main README](../README.md#chat-in-the-browser).
