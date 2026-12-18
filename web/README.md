# Chat page

The browser chat for [Monitoring Agent](../README.md). It's a Next.js app that builds into plain files, which [`server.py`](../server.py) serves.

It started from LangChain's [Agent Chat UI](https://github.com/langchain-ai/agent-chat-ui) (MIT, see [LICENSE](LICENSE)). It has since been rewritten for this demo and styled with the OneUp Tech design system, Constellation 2.0. The design system's files are in [`src/oneup/`](src/oneup/README.md).

- [`use-chat.ts`](src/hooks/use-chat.ts) sends questions and reads the answers. The conversation lives only in the browser tab.
- [`chat.tsx`](src/components/chat.tsx) is the page: the design system's messages, composer and loading point.
- [`trace.tsx`](src/components/trace.tsx) shows each tool the agent used as a step, with a tick when it's done. Afterwards the steps fold away under the answer.
- Fonts are served by this site, not by Google, so visitors' browsers contact no one else.

To run it, see the [main README](../README.md#chat-in-the-browser).
