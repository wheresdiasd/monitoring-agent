"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { type Message, type ToolCall, useChat } from "@/hooks/use-chat";
import { Answer } from "./answer";
import { Hub } from "./hub";
import { AgentGlyph, ArrowLeft, ArrowRight, Close, Danger } from "./icons";
import { Trace } from "./trace";

const EXAMPLES = [
  "Why was the most expensive run so expensive?",
  "Which run used the most tokens?",
  "What was the slowest failed run?",
];

type Turn = {
  question: Message;
  calls: ToolCall[];
  results: Record<string, string>;
  answer: string;
};

/** Group the messages into turns: a question, the tools used, and the answer. */
function toTurns(messages: Message[]): Turn[] {
  const turns: Turn[] = [];
  for (const m of messages) {
    if (m.type === "human") {
      turns.push({ question: m, calls: [], results: {}, answer: "" });
      continue;
    }
    const turn = turns.at(-1);
    if (!turn) continue;
    if (m.type === "ai") {
      turn.calls.push(...m.tool_calls);
      if (m.text) turn.answer = m.text;
    } else if (m.tool_call_id) {
      turn.results[m.tool_call_id] = m.text;
    }
  }
  return turns;
}

/** Words for what the agent is doing, because some answers take most of a minute. */
function progress(turn: Turn) {
  const waiting = turn.calls.filter((c) => !(c.id in turn.results));
  const name = waiting.at(-1)?.name;
  if (name === "top_runs") return "Ranking the runs";
  if (name === "get_run_details") return "Listing the steps in the run";
  if (name === "calculate") return "Doing a calculation";
  if (turn.calls.length > 0) return "Writing the answer";
  return "Choosing a tool";
}

function Composer(props: {
  busy: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
}) {
  const [text, setText] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (props.busy || !text.trim()) return;
    props.onSend(text);
    setText("");
  };
  return (
    <form
      className="ou-composer"
      onSubmit={submit}
    >
      <input
        className="ou-composer__input"
        type="text"
        value={text}
        maxLength={500}
        autoComplete="off"
        aria-label="Ask Polly about our agents"
        placeholder="Ask Polly about our agents"
        onChange={(e) => setText(e.target.value)}
      />
      {props.busy ? (
        <button
          type="button"
          className="ou-icon-btn ou-icon-btn--ghost"
          aria-label="Stop"
          onClick={props.onStop}
        >
          <Close />
        </button>
      ) : (
        <button
          type="submit"
          className="ou-icon-btn ou-icon-btn--primary"
          aria-label="Send"
          disabled={!text.trim()}
        >
          <ArrowRight />
        </button>
      )}
    </form>
  );
}

function AgentTurn({ turn, running }: { turn: Turn; running: boolean }) {
  const label = progress(turn);
  return (
    <div
      className={`ou-message ou-message--agent ou-message--appear agent-turn${running ? " agent-turn--working" : ""}`}
      aria-busy={running || undefined}
    >
      <span
        className="ou-message__avatar"
        aria-hidden="true"
      >
        <AgentGlyph />
      </span>
      <div className="ou-message__main">
        <span className="ou-message__author">Polly</span>
        <div className="ou-message__bubble">
          {running ? (
            <div className="turn">
              <Trace
                calls={turn.calls}
                results={turn.results}
                running
              />
              <div
                className="ou-thinking"
                role="status"
              >
                <span
                  className="ou-thinking__light"
                  aria-hidden="true"
                />
                <span className="ou-thinking__text">
                  <span
                    key={label}
                    className="ou-thinking__label"
                  >
                    {label}
                  </span>
                </span>
              </div>
            </div>
          ) : turn.answer ? (
            <Answer text={turn.answer} />
          ) : (
            <p className="turn__empty">Polly stopped before it answered.</p>
          )}
        </div>
        {!running && turn.calls.length > 0 && (
          <div className="ou-message__after">
            <Trace
              calls={turn.calls}
              results={turn.results}
              running={false}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export function Chat() {
  const { messages, isLoading, error, send, retry, stop, reset } = useChat();
  const turns = toTurns(messages);
  const started = turns.length > 0;
  const end = useRef<HTMLDivElement>(null);

  // Keep the newest part of the conversation in view.
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages, error]);

  return (
    <div className="page">
      <header className="bar">
        <div className="bar__name">
          {started && (
            <button
              type="button"
              className="ou-btn ou-btn--ghost ou-btn--sm"
              onClick={reset}
            >
              <ArrowLeft />
              Back
            </button>
          )}
          <span
            className="ou-logo ou-logo--l2"
            role="img"
            aria-label="OneUp Tech"
            style={{ fontSize: "24px" }}
          >
            <img
              className="ou-logo__mark"
              src="/oneup-heart.svg"
              alt=""
            />
            <span
              className="ou-logo__type"
              aria-hidden="true"
            >
              <span className="ou-logo__name">OneUp</span>
            </span>
          </span>
          <span className="bar__app">Polly</span>
        </div>
      </header>

      {!started ? (
        <main className="column intro">
          <div className="intro__text">
            <p className="ou-eyebrow-web ou-eyebrow--rule">Live demo</p>
            <h1 className="ou-headline-web">
              Meet <span className="ou-highlight">Polly.</span>
            </h1>
            <p className="ou-lead">
              Polly combines the runs of several AI agents and finds what you
              need to improve your workflows.
            </p>
            <Composer
              busy={isLoading}
              onSend={send}
              onStop={stop}
            />
            <div
              className="examples"
              aria-label="Example questions"
            >
              {EXAMPLES.map((q) => (
                <button
                  key={q}
                  type="button"
                  className="ou-btn ou-btn--ghost ou-btn--sm"
                  onClick={() => send(q)}
                >
                  {q}
                </button>
              ))}
            </div>
            <p className="ou-body-s intro__note">
              A free AI model answers, so it can take up to a minute. Questions
              aren&apos;t saved here, but please don&apos;t include anything
              private.
            </p>
          </div>
          <div className="intro__art">
            <Hub />
          </div>
        </main>
      ) : (
        <main className="column chat">
          <div
            className="ou-message-list ou-message-list--framed"
            role="log"
            aria-live="polite"
            aria-relevant="additions"
            aria-label="Conversation"
          >
            {turns.map((turn, i) => (
              <div
                className="turn-pair"
                key={turn.question.id}
              >
                <div className="ou-message ou-message--person ou-message--mine ou-message--appear">
                  <div className="ou-message__main">
                    <span className="ou-message__author">You</span>
                    <div className="ou-message__bubble">
                      {turn.question.text}
                    </div>
                  </div>
                </div>
                {(turn.calls.length > 0 ||
                  turn.answer ||
                  isLoading ||
                  !error) && (
                  <AgentTurn
                    turn={turn}
                    running={isLoading && i === turns.length - 1}
                  />
                )}
              </div>
            ))}
          </div>

          {error && (
            <div
              className="ou-alert ou-alert--danger"
              role="alert"
            >
              <div className="ou-alert__head">
                <span
                  className="ou-alert__icon"
                  aria-hidden="true"
                >
                  <Danger />
                </span>
                <h2 className="ou-alert__title">
                  <span className="ou-visually-hidden">Error: </span>Your
                  question wasn&apos;t answered
                </h2>
              </div>
              <div className="ou-alert__body">
                <p>{error}</p>
              </div>
              <div className="ou-alert__actions">
                <button
                  type="button"
                  className="ou-btn ou-btn--dark ou-btn--sm"
                  onClick={retry}
                >
                  Try again
                </button>
              </div>
            </div>
          )}

          <div
            className="composer-bar"
            ref={end}
          >
            <Composer
              busy={isLoading}
              onSend={send}
              onStop={stop}
            />
          </div>
        </main>
      )}
    </div>
  );
}
