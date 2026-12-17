import { ChevronRight } from "lucide-react";
import type { Message, ToolCall } from "@/hooks/use-chat";

/** One small line per tool call. Click it to see what the tool returned. */
export function ToolCalls({
  toolCalls,
  messages,
}: {
  toolCalls: ToolCall[];
  messages: Message[];
}) {
  return (
    <div className="flex flex-col gap-1">
      {toolCalls.map((call) => {
        const result = messages.find((m) => m.tool_call_id === call.id);
        const args = Object.entries(call.args)
          .map(([name, value]) =>
            typeof value === "string"
              ? `${name}: ${value}`
              : `${name}: ${JSON.stringify(value)}`,
          )
          .join(", ");

        return (
          <details
            key={call.id}
            className="group/tool text-xs text-gray-500"
          >
            <summary className="flex w-fit max-w-full cursor-pointer list-none items-center gap-1 rounded py-1 hover:text-gray-800 [&::-webkit-details-marker]:hidden">
              <ChevronRight className="size-3 shrink-0 transition-transform group-open/tool:rotate-90" />
              <span className="truncate">
                <span className="font-medium">{call.name}</span> {args}
              </span>
            </summary>
            <pre className="mt-1 ml-4 max-h-48 overflow-y-auto rounded-md border bg-gray-50 p-2 break-words whitespace-pre-wrap">
              {result ? result.text : "Running..."}
            </pre>
          </details>
        );
      })}
    </div>
  );
}
