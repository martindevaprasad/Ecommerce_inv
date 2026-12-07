import clsx from "clsx";

export const PRODUCT_NAME = "Bokeh";
export const TAGLINE = "Your studio, in sharp focus.";

const BLADES = "M6.84 4.62L15.81 9.8M15.81 3.85L15.81 14.2M20.97 11.22L12 16.4M17.16 19.38L8.19 14.2M8.19 20.15L8.19 9.8M3.03 12.78L12 7.6";

/** The Bokeh mark: a round, outlined camera shutter. Inherits `currentColor`. */
export function BokehMark({ size = 24, className, strokeWidth = 1.7 }: { size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <circle cx="12" cy="12" r="10" />
      <path d={BLADES} />
    </svg>
  );
}

/** Mark + wordmark lockup. */
export function BokehLogo({ size = 28, className, tagline }: { size?: number; className?: string; tagline?: boolean }) {
  return (
    <span className={clsx("inline-flex items-center gap-2.5", className)}>
      <BokehMark size={size} className="shrink-0 text-brand-600" />
      <span className="leading-none">
        <span className="block font-display font-semibold tracking-tight text-ink-900" style={{ fontSize: Math.round(size * 0.68) }}>{PRODUCT_NAME}</span>
        {tagline && <span className="mt-1 block text-[11.5px] text-ink-500">{TAGLINE}</span>}
      </span>
    </span>
  );
}
