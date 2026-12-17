import { AIMessage } from "@langchain/langgraph-sdk";
import { ChevronRight } from "lucide-react";
import { useStreamContext } from "@/providers/Stream";
import { getContentString } from "../utils";

/** One small line per tool call. Click it to see what the tool returned. */
export function ToolCalls({
  toolCalls,
}: {
  toolCalls: AIMessage["tool_calls"];
}) {
  const { messages } = useStreamContext();

  return (
    <div className="flex flex-col gap-1">
      {toolCalls?.map((call, index) => {
        const result = messages.find(
          (m) => m.type === "tool" && m.tool_call_id === call.id,
        );
        const args = Object.entries(call.args ?? {})
          .map(([name, value]) =>
            typeof value === "string"
              ? `${name}: ${value}`
              : `${name}: ${JSON.stringify(value)}`,
          )
          .join(", ");

        return (
          <details
            key={call.id ?? index}
            className="group/tool text-xs text-gray-500"
          >
            <summary className="flex w-fit max-w-full cursor-pointer list-none items-center gap-1 rounded py-1 hover:text-gray-800 [&::-webkit-details-marker]:hidden">
              <ChevronRight className="size-3 shrink-0 transition-transform group-open/tool:rotate-90" />
              <span className="truncate">
                <span className="font-medium">{call.name}</span> {args}
              </span>
            </summary>
            <pre className="mt-1 ml-4 max-h-48 overflow-y-auto rounded-md border bg-gray-50 p-2 break-words whitespace-pre-wrap">
              {result ? getContentString(result.content) : "Running..."}
            </pre>
          </details>
        );
      })}
    </div>
  );
}
