"use client";

/* The design system's idea graph, "hub" layout (Constellation 2.0, IdeaGraph):
   the first point is the centre and the others sit around it. The geometry
   follows the design system's own component, so the drawing matches it. */

import { type CSSProperties, Fragment, useLayoutEffect, useState } from "react";

type Pt = { x: number; y: number };
type Line = "main" | "supporting" | "not-yet";
type Kind = "live" | "stop" | "maybe";
type Node = { label: string; kind: Kind; line?: Line };
type Placed = { node: Node; at: Pt; side: "above" | "below"; centre: boolean };
type Segment = { points: Pt[]; line: Line };

/** Polly in the centre, joined to the agents whose runs it reads.
    An example accountancy team, not the agents behind this demo. */
const NODES: Node[] = [
  { label: "Polly", kind: "live" },
  { label: "Invoice agent", kind: "stop", line: "main" },
  { label: "Bookkeeping agent", kind: "stop", line: "main" },
  { label: "SQL agent", kind: "stop" },
  { label: "Tax agent", kind: "stop" },
  { label: "Add an agent", kind: "maybe", line: "not-yet" },
];

const SUMMARY =
  "An example accountancy team: Polly in the centre, joined to the agents whose runs it reads. These are an invoice agent, a bookkeeping agent, a SQL agent and a tax agent, with room to add another.";

const WIDTH = 800;
const C: Pt = { x: 400, y: 300 };
const CENTRE_SCALE = 1.25;
const RADIUS: Record<Kind, number> = { live: 12, stop: 10, maybe: 9 };

const round = (v: number) => Math.round(v * 10) / 10;
const d = (pts: Pt[]) =>
  pts.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");

function hub() {
  const [centre, ...leaves] = NODES;
  const placed: Placed[] = [
    { node: centre, at: C, side: "above", centre: true },
  ];
  const lines = leaves.map((n) => n.line ?? "supporting");
  // At most two leaves carry the main line, which then runs through the centre.
  const mains = lines.flatMap((l, i) => (l === "main" ? [i] : [])).slice(0, 2);
  const rest = leaves.map((_, i) => i).filter((i) => !mains.includes(i));
  const angle = new Map<number, number>();
  angle.set(mains[0], mains.length === 2 ? -160 : -20);
  if (mains.length === 2) angle.set(mains[1], -20);
  const [from, span] = mains.length === 2 ? [15, 150] : [40, 160];
  rest.forEach((i, k) =>
    angle.set(
      i,
      rest.length === 1 ? 90 : from + (span * k) / (rest.length - 1),
    ),
  );
  leaves.forEach((node, i) => {
    const t = ((angle.get(i) ?? 0) * Math.PI) / 180;
    const at = {
      x: round(C.x + 300 * Math.cos(t)),
      y: round(C.y + 200 * Math.sin(t)),
    };
    placed.push({
      node,
      at,
      side: at.y < C.y ? "above" : "below",
      centre: false,
    });
  });
  const segments: Segment[] = rest.map((i) => ({
    points: [C, placed[i + 1].at],
    line: lines[i],
  }));
  segments.push({
    points: [placed[mains[0] + 1].at, C, placed[mains[1] + 1].at],
    line: "main",
  });
  // The centre's label goes on the side furthest from every line leaving it.
  const dirs = segments.flatMap((s) =>
    s.points.flatMap((p, i) =>
      p === C
        ? [s.points[i - 1], s.points[i + 1]].filter((q): q is Pt => !!q)
        : [],
    ),
  );
  const clearance = (sign: number) =>
    Math.min(
      180,
      ...dirs.map(
        (q) =>
          (Math.acos(
            (sign * (q.y - C.y)) / Math.hypot(q.x - C.x, q.y - C.y) || 0,
          ) *
            180) /
          Math.PI,
      ),
    );
  if (clearance(1) > clearance(-1)) placed[0].side = "below";
  // Crop to the points, with room for the labels and for the centre's larger label.
  const ys = placed.map((p) => p.at.y);
  let top = Math.min(...ys) - 64;
  let bottom = Math.max(...ys) + 76;
  const reach = RADIUS.live * CENTRE_SCALE + 140;
  if (placed[0].side === "above") top = Math.min(top, C.y - reach);
  else bottom = Math.max(bottom, C.y + reach);
  return { placed, segments, top, height: bottom - top };
}

function point({ node, at, centre }: Placed) {
  const r = (v: number) => round(v * (centre ? CENTRE_SCALE : 1));
  if (node.kind === "live")
    return (
      <>
        <circle
          className="ou-graph__pt-glow"
          cx={at.x}
          cy={at.y}
          r={r(15)}
        />
        <circle
          className="ou-graph__pt ou-graph__pt--live"
          cx={at.x}
          cy={at.y}
          r={r(12)}
        />
      </>
    );
  return (
    <circle
      className={`ou-graph__pt ou-graph__pt--${node.kind}`}
      cx={at.x}
      cy={at.y}
      r={r(RADIUS[node.kind])}
    />
  );
}

/** The main line draws once, then stays. With less motion asked for, it is simply there. */
function useDrawOnce() {
  const [phase, setPhase] = useState<"done" | "pending" | "run">("done");
  useLayoutEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setPhase("pending");
    const frame = requestAnimationFrame(() => setPhase("run"));
    return () => cancelAnimationFrame(frame);
  }, []);
  return [phase, () => setPhase("done")] as const;
}

const DRAWING = hub();

export function Hub() {
  const [phase, done] = useDrawOnce();
  const { placed, segments, top, height } = DRAWING;
  return (
    <div
      className="ou-graph ou-graph--hub"
      role="img"
      aria-label={SUMMARY}
      data-draw={phase}
      onAnimationEnd={(e) => {
        if ((e.target as Element).hasAttribute("data-draw-end")) done();
      }}
    >
      <div
        className="ou-graph__canvas"
        style={{ "--ou-graph-w": WIDTH } as CSSProperties}
      >
        <svg
          className="ou-graph__svg"
          viewBox={`0 ${top} ${WIDTH} ${height}`}
          aria-hidden="true"
          focusable="false"
        >
          {segments.map((s, i) =>
            s.line === "main" ? null : (
              <path
                key={i}
                className={`ou-graph__line ou-graph__line--${s.line}`}
                d={d(s.points)}
              />
            ),
          )}
          {segments.map((s, i) =>
            s.line === "main" ? (
              <g key={`m${i}`}>
                <path
                  className="ou-graph__glow ou-graph__draw"
                  pathLength={1}
                  d={d(s.points)}
                />
                <path
                  className="ou-graph__line ou-graph__line--main ou-graph__draw"
                  pathLength={1}
                  d={d(s.points)}
                  data-draw-end=""
                />
              </g>
            ) : null,
          )}
          {placed.map((p) => (
            <g
              key={p.node.label}
              className="ou-graph__node"
            >
              {point(p)}
            </g>
          ))}
        </svg>
        {placed.map((p) => {
          const left = round((p.at.x / WIDTH) * 100);
          // The centre point is larger, so its label hangs from its edge, not its middle.
          const lift = p.centre
            ? RADIUS.live * CENTRE_SCALE * (p.side === "above" ? 1 : -1)
            : 0;
          const style = {
            left: `${left}%`,
            top: `${((p.at.y - lift - top) / height) * 100}%`,
            // The CSS corrects the lift to the point's size in pixels.
            "--ou-graph-lift": p.centre ? round(lift) : undefined,
            // Keep the label inside the drawing near its edges.
            translate: `calc(max(0px, 50% - ${left}cqw) + min(0px, ${round(100 - left)}cqw - 50%)) 0`,
          } as CSSProperties;
          const classes = [
            "ou-graph__label",
            `ou-graph__label--${p.side}`,
            p.centre && "ou-graph__label--centre ou-graph__label--strong",
            p.node.kind === "maybe" && "ou-graph__label--muted",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <Fragment key={p.node.label}>
              <span
                className={classes}
                style={style}
              >
                <span className="ou-graph__name">{p.node.label}</span>
              </span>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
