import { Fragment } from "react";
import type { ToolCall } from "@/hooks/use-chat";
import { Chevron, Point } from "./icons";

const NAMES: Record<string, string> = {
  top_runs: "Ranked the runs",
  get_run_details: "Listed the steps in one run",
  calculate: "Did a calculation",
};

function args(call: ToolCall) {
  return Object.entries(call.args).map(
    ([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`,
  );
}

/** The tools the agent used, as points joined by a line: each tool call is a step. */
function Steps(props: {
  calls: ToolCall[];
  results: Record<string, string>;
  running: boolean;
}) {
  const { calls, results, running } = props;
  return (
    <div className="ou-steps ou-steps--column ou-steps--sm">
      <ol
        className="ou-steps__list"
        aria-label="Tool calls"
        style={{ "--ou-steps-count": calls.length } as React.CSSProperties}
      >
        {calls.map((call, i) => {
          const done = call.id in results;
          const status = done ? "done" : running ? "now" : "not-started";
          const last = i === calls.length - 1;
          return (
            <li
              key={call.id || i}
              className={`ou-steps__item ou-steps__item--${status}`}
              aria-current={status === "now" ? "step" : undefined}
            >
              {!last && (
                <span
                  className={`ou-steps__line${done ? " ou-steps__line--done" : ""}`}
                  aria-hidden="true"
                />
              )}
              {/* The Thinking light below is the one that breathes. */}
              <Point
                status={status}
                still
              />
              <span className="ou-steps__text">
                <span className="ou-steps__label">
                  {NAMES[call.name] ?? call.name}
                  <span className="ou-visually-hidden">
                    {done
                      ? ", done"
                      : running
                        ? ", happening now"
                        : ", not finished"}
                  </span>
                </span>
                <span className="ou-steps__detail trace__args">
                  {[call.name, ...args(call)].map((part, j) => (
                    <Fragment key={j}>
                      {j > 0 && " · "}
                      <span>{part}</span>
                    </Fragment>
                  ))}
                </span>
                {done && (
                  <details className="trace__data">
                    <summary>Show the result</summary>
                    <pre>{results[call.id]}</pre>
                  </details>
                )}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** While the agent works, the steps are shown. Afterwards they fold away under the answer. */
export function Trace(props: {
  calls: ToolCall[];
  results: Record<string, string>;
  running: boolean;
}) {
  if (props.calls.length === 0) return null;
  if (props.running) return <Steps {...props} />;
  const n = props.calls.length;
  return (
    <details className="trace">
      <summary>
        <Chevron />
        {n} {n === 1 ? "tool call" : "tool calls"}
      </summary>
      <Steps {...props} />
    </details>
  );
}
