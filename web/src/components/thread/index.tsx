"use client";

import { FormEvent, ReactNode, useState } from "react";
import { ArrowDown, LoaderCircle, SquarePen } from "lucide-react";
import { toast } from "sonner";
import { StickToBottom, useStickToBottomContext } from "use-stick-to-bottom";
import { LangGraphLogoSVG } from "../icons/langgraph";
import { Button } from "../ui/button";
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";
import { MarkdownText } from "./markdown-text";
import { ToolCalls } from "./messages/tool-calls";
import { type Message, useChat } from "@/hooks/use-chat";
import { cn } from "@/lib/utils";

const EXAMPLE_QUESTIONS = [
  "Why was my most expensive run this week so expensive?",
  "Which run used the most tokens?",
  "What was my slowest failed run?",
];

function ScrollArea(props: {
  content: ReactNode;
  footer: ReactNode;
  className?: string;
}) {
  const { scrollRef, contentRef } = useStickToBottomContext();
  return (
    <div
      ref={scrollRef}
      style={{ width: "100%", height: "100%" }}
      className={props.className}
    >
      <div
        ref={contentRef}
        className="mx-auto flex w-full max-w-3xl flex-col gap-4 pt-8 pb-16"
      >
        {props.content}
      </div>
      {props.footer}
    </div>
  );
}

function ScrollToBottom() {
  const { isAtBottom, scrollToBottom } = useStickToBottomContext();
  if (isAtBottom) return null;
  return (
    <Button
      variant="outline"
      className="animate-in fade-in-0 zoom-in-95 absolute bottom-full left-1/2 mb-4 -translate-x-1/2"
      onClick={() => scrollToBottom()}
    >
      <ArrowDown className="h-4 w-4" />
      Scroll to bottom
    </Button>
  );
}

/** Says what the agent is doing, because some answers take most of a minute. */
function Progress({ messages }: { messages: Message[] }) {
  const last = messages[messages.length - 1];
  const tools = last?.tool_calls.map((call) => call.name) ?? [];
  let text = "Thinking...";
  if (last?.type === "tool") text = "Reading the results...";
  else if (tools.includes("top_runs")) text = "Looking up your runs...";
  else if (tools.includes("get_run_details"))
    text = "Looking inside the run...";

  return (
    <div
      role="status"
      className="flex items-center gap-2 text-sm text-gray-500"
    >
      <LoaderCircle className="size-4 animate-spin" />
      {text}
    </div>
  );
}

function ChatMessage(props: {
  message: Message;
  messages: Message[];
  hideToolCalls: boolean;
}) {
  const { message, messages, hideToolCalls } = props;
  if (message.type === "human") {
    return (
      <p className="bg-muted ml-auto w-fit rounded-3xl px-4 py-2 whitespace-pre-wrap">
        {message.text}
      </p>
    );
  }
  // A tool's result is shown inside its tool call's line.
  if (message.type === "tool") return null;
  return (
    <div className="flex w-full flex-col gap-2">
      {message.text && <MarkdownText>{message.text}</MarkdownText>}
      {!hideToolCalls && message.tool_calls.length > 0 && (
        <ToolCalls
          toolCalls={message.tool_calls}
          messages={messages}
        />
      )}
    </div>
  );
}

export function Thread() {
  const [input, setInput] = useState("");
  const [hideToolCalls, setHideToolCalls] = useState(false);
  const { messages, isLoading, send, stop, reset } = useChat((message) =>
    toast.error(message, { closeButton: true }),
  );
  const chatStarted = messages.length > 0;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    send(input);
    setInput("");
  };

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden">
      {chatStarted && (
        <header className="relative z-10 flex items-center justify-between gap-3 p-2 pl-4">
          <div className="flex items-center gap-2">
            <LangGraphLogoSVG
              width={32}
              height={32}
            />
            <span className="text-xl font-semibold tracking-tight">
              Monitoring Agent
            </span>
          </div>
          <Button
            variant="ghost"
            onClick={reset}
          >
            <SquarePen className="size-5" />
            New chat
          </Button>
        </header>
      )}

      <StickToBottom className="relative flex-1 overflow-hidden">
        <ScrollArea
          className={cn(
            "absolute inset-0 overflow-y-scroll px-4",
            chatStarted
              ? "grid grid-rows-[1fr_auto]"
              : "mt-[25vh] flex flex-col items-stretch",
          )}
          content={
            <>
              {messages.map((message, index) => (
                <ChatMessage
                  key={message.id || index}
                  message={message}
                  messages={messages}
                  hideToolCalls={hideToolCalls}
                />
              ))}
              {isLoading && <Progress messages={messages} />}
            </>
          }
          footer={
            <div className="sticky bottom-0 flex flex-col items-center gap-8 bg-white pb-8">
              {!chatStarted && (
                <div className="flex items-center gap-3">
                  <LangGraphLogoSVG className="h-8 flex-shrink-0" />
                  <h1 className="text-2xl font-semibold tracking-tight">
                    Monitoring Agent
                  </h1>
                </div>
              )}

              <ScrollToBottom />

              <form
                onSubmit={handleSubmit}
                className="bg-muted relative z-10 mx-auto grid w-full max-w-3xl grid-rows-[1fr_auto] gap-2 rounded-2xl border shadow-xs"
              >
                <textarea
                  value={input}
                  maxLength={500}
                  aria-label="Your question"
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.shiftKey &&
                      !e.nativeEvent.isComposing
                    )
                      handleSubmit(e);
                  }}
                  placeholder="Ask about your agent runs..."
                  className="field-sizing-content max-h-40 resize-none border-none bg-transparent p-3.5 pb-0 shadow-none ring-0 outline-none focus:ring-0 focus:outline-none"
                />
                <div className="flex items-center gap-2 p-2 pt-4">
                  <Switch
                    id="hide-tool-calls"
                    checked={hideToolCalls}
                    onCheckedChange={setHideToolCalls}
                  />
                  <Label
                    htmlFor="hide-tool-calls"
                    className="text-sm text-gray-600"
                  >
                    Hide Tool Calls
                  </Label>
                  {isLoading ? (
                    <Button
                      key="stop"
                      type="button"
                      onClick={stop}
                      className="ml-auto"
                    >
                      Cancel
                    </Button>
                  ) : (
                    <Button
                      key="send"
                      type="submit"
                      className="ml-auto shadow-md"
                      disabled={!input.trim()}
                    >
                      Send
                    </Button>
                  )}
                </div>
              </form>

              {!chatStarted && (
                <div className="flex flex-wrap justify-center gap-2">
                  {EXAMPLE_QUESTIONS.map((question) => (
                    <Button
                      key={question}
                      variant="outline"
                      className="h-auto rounded-full whitespace-normal"
                      onClick={() => send(question)}
                    >
                      {question}
                    </Button>
                  ))}
                </div>
              )}

              {!chatStarted && (
                <p className="max-w-lg text-center text-xs text-gray-500">
                  This is a demo. Your questions aren&apos;t saved here, but an
                  outside AI provider processes them, so please don&apos;t
                  include anything private.
                </p>
              )}
            </div>
          }
        />
      </StickToBottom>
    </div>
  );
}
