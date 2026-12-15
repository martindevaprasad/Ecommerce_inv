import type { CSSProperties } from "react";
import clsx from "clsx";

export const PRODUCT_NAME = "Kromac";
export const TAGLINE = "Your studio, in sharp focus.";

/**
 * The Kromac mark: a disc moving to the right, leaving a trail of thinner
 * slices behind it. Based on the Material Symbols "motion_mode" glyph
 * (Apache 2.0), split into its four parts (trail → head) so each can light
 * up on its own. 48-unit grid.
 */
const PARTS = [
  "M10 10.4V37.6q-.85-.92-1.6-1.94T7 33.55V14.45q.65-1.08 1.4-2.11T10 10.4Z",
  "M17 5.8V42.2q-1.05-.42-2.05-.93T13 40.1V7.9q.95-.66 1.95-1.17T17 5.8Z",
  "M24 43.5q-1 0-2-.1t-2-.3V4.9q1-.2 2-.3t2-.1q.55 0 1.03.02T26 4.6V43.4q-.48.05-.97.08T24 43.5Z",
  "M29 42.85V5.15q6.3 1.65 10.4 6.83T43.5 24T39.4 36.03T29 42.85Z",
];
/** Resting brightness while animated: the trail is dimmer than the head. */
const REST = [0.35, 0.55, 0.8, 1];

export type BokehMotion = "static" | "glow" | "loading";
// Written out in full so Tailwind keeps the classes (see index.css).
const MOTION_CLASS: Record<BokehMotion, string | undefined> = { static: undefined, glow: "bokeh-glow", loading: "bokeh-loading" };

/**
 * Inherits `currentColor`.
 *  - `static`: plain mark.
 *  - `glow`: light runs through the slices from the trail to the head, like
 *    a passing beam; in dark mode the mark also glows softly.
 *  - `loading`: the same, faster and with a deeper dim (loaders).
 * Reduced motion shows the plain mark.
 */
export function BokehMark({ size = 24, className, motion = "static", label }: { size?: number; className?: string; motion?: BokehMotion; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="4 4 40 40"
      fill="currentColor"
      className={clsx(MOTION_CLASS[motion], className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {PARTS.map((d, i) => (
        <path key={i} className="bokeh-part" d={d} style={motion === "static" ? undefined : ({ "--o": REST[i], "--i": i } as CSSProperties)} />
      ))}
    </svg>
  );
}

/** Mark + wordmark lockup. */
export function BokehLogo({ size = 28, className, tagline, motion }: { size?: number; className?: string; tagline?: boolean; motion?: BokehMotion }) {
  return (
    <span className={clsx("inline-flex items-center gap-2.5", className)}>
      <BokehMark size={size} motion={motion} className="shrink-0 text-brand-600" />
      <span className="leading-none">
        <span className="block font-display font-semibold tracking-tight text-ink-900" style={{ fontSize: Math.round(size * 0.68) }}>{PRODUCT_NAME}</span>
        {tagline && <span className="mt-1 block text-[11.5px] text-ink-500">{TAGLINE}</span>}
      </span>
    </span>
  );
}
