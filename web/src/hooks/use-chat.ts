import { useRef, useState } from "react";

export type ToolCall = {
  id: string;
  name: string;
  args: Record<string, unknown>;
};

export type Message = {
  id: string;
  type: "human" | "ai" | "tool";
  text: string;
  tool_calls: ToolCall[];
  tool_call_id?: string | null;
};

/** Read the reply one line at a time. Each line is a JSON object. */
async function* readLines(response: Response) {
  const reader = response
    .body!.pipeThrough(new TextDecoderStream())
    .getReader();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) return;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop()!;
    for (const line of lines) if (line) yield JSON.parse(line);
  }
}

/** The conversation lives only here, in the visitor's browser tab. */
export function useChat(onError: (message: string) => void) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const request = useRef<AbortController | null>(null);

  const send = async (text: string) => {
    if (!text.trim() || isLoading) return;
    const question: Message = {
      id: crypto.randomUUID(),
      type: "human",
      text,
      tool_calls: [],
    };
    const conversation = [...messages, question];
    setMessages(conversation);
    setIsLoading(true);
    const controller = new AbortController();
    request.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // The server accepts plain text only, and the last few messages are enough.
        body: JSON.stringify({
          messages: conversation
            .filter((m) => m.type !== "tool" && m.text)
            .slice(-9)
            .map((m) => ({
              role: m.type === "human" ? "user" : "assistant",
              text: m.text.slice(0, 10_000),
            })),
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const { detail } = await response
          .json()
          .catch(() => ({ detail: null }));
        throw new Error(
          typeof detail === "string"
            ? detail
            : "The server refused that question.",
        );
      }
      for await (const update of readLines(response)) {
        if (update.error) throw new Error(update.error);
        setMessages([...conversation, ...update.messages]);
      }
    } catch (error) {
      if (!controller.signal.aborted) onError((error as Error).message);
    } finally {
      // A newer chat may have started in the meantime.
      if (request.current === controller) setIsLoading(false);
    }
  };

  const stop = () => {
    request.current?.abort();
    setIsLoading(false);
  };

  const reset = () => {
    stop();
    request.current = null;
    setMessages([]);
  };

  return { messages, isLoading, send, stop, reset };
}
