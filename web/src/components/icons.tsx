/* Icons drawn as the design system draws them: 24 grid, a fine 1.5 line, round ends.
   18px by default, 16px in small places, 20px at most. */

type Size = "sm" | "md" | "lg";
const PX: Record<Size, number> = { sm: 16, md: 18, lg: 20 };

function Line({ d, size = "md" }: { d: string; size?: Size }) {
  return (
    <svg
      className={`ou-icon ou-icon--${size}`}
      width={PX[size]}
      height={PX[size]}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={d} />
    </svg>
  );
}

export const ArrowLeft = () => <Line d="M19 12H5M11 6l-6 6 6 6" />;
export const ArrowRight = () => <Line d="M5 12h14M13 6l6 6-6 6" />;
export const Close = () => <Line d="m6 6 12 12M18 6 6 18" />;
export const Chevron = () => (
  <Line
    d="m9 6 6 6-6 6"
    size="sm"
  />
);
export const Danger = () => (
  <Line
    d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7.4V13M12 16.4v.1"
    size="lg"
  />
);

/** The agent's glyph: three joined points, 18px inside the 32px avatar. */
export const AgentGlyph = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    overflow="visible"
    aria-hidden="true"
    focusable="false"
  >
    <path
      d="M3.75 17 L12 6.5 L20.25 13.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    />
    <circle
      cx="3.75"
      cy="17"
      r="2.25"
      fill="currentColor"
    />
    <circle
      cx="12"
      cy="6.5"
      r="2.25"
      fill="currentColor"
    />
    <circle
      cx="20.25"
      cy="13.5"
      r="2.25"
      fill="currentColor"
    />
  </svg>
);

/** A status point. The word beside it says the status; the shape is decoration. */
/** One light breathes at a time, so a point beside another light passes `still`. */
export function Point({
  status,
  still = false,
}: {
  status: "done" | "now" | "not-started";
  still?: boolean;
}) {
  return (
    <svg
      className={`ou-point ou-point--${status} ou-steps__point${still ? " ou-point--still" : ""}`}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {status === "done" && (
        <>
          <circle
            className="ou-point__core"
            cx="12"
            cy="12"
            r="9.5"
          />
          <path
            className="ou-point__tick"
            d="M8 12.3l2.8 2.7 5.2-5.8"
          />
        </>
      )}
      {status === "now" && (
        <>
          <circle
            className="ou-point__halo"
            cx="12"
            cy="12"
            r="10"
          />
          <circle
            className="ou-point__core"
            cx="12"
            cy="12"
            r="6.5"
          />
        </>
      )}
      {status === "not-started" && (
        <circle
          className="ou-point__dash"
          cx="12"
          cy="12"
          r="8.5"
          pathLength="48"
        />
      )}
    </svg>
  );
}
