/**
 * Photography icon set: every icon comes as an outline and a solid version
 * (e.g. `IconCamera` / `IconCameraFilled`), drawn on Tabler's 24px grid so
 * they sit next to @tabler/icons-react and take the same props
 * (`size`, `stroke`, `className`). Use the solid one for a selected or
 * hovered state, the Material way: `<HoverFill outline={IconCamera} solid={IconCameraFilled} />`.
 *
 * Solid icons are a filled silhouette with the details cut out through an
 * SVG mask, so they work on any background.
 */
import { forwardRef, useId, type ComponentType, type ReactNode, type SVGProps } from "react";
import clsx from "clsx";

export interface StudioIconProps extends Omit<SVGProps<SVGSVGElement>, "stroke" | "ref"> {
  size?: number | string;
  stroke?: number | string;
}
export type StudioIcon = ReturnType<typeof outlineIcon>;

const W = "#fff"; // mask: keep
const K = "#000"; // mask: cut out
/** Cut-out lines in a solid icon. */
const Cut = ({ d, w = 1.6 }: { d: string; w?: number }) => <path d={d} fill="none" stroke={K} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
/** Solid strokes (legs, handles) in a solid icon. */
const Ink = ({ d, w = 2 }: { d: string; w?: number }) => <path d={d} fill="none" stroke={W} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;

function outlineIcon(name: string, body: ReactNode) {
  const C = forwardRef<SVGSVGElement, StudioIconProps>(function StudioOutline({ size = 24, stroke = 2, className, ...rest }, ref) {
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" className={clsx("studio-icon", className)} aria-hidden {...rest}>
        {body}
      </svg>
    );
  });
  C.displayName = `Icon${name}`;
  return C;
}

function solidIcon(name: string, mask: ReactNode) {
  // `stroke` is accepted for drop-in compatibility with outline icons and ignored.
  const C = forwardRef<SVGSVGElement, StudioIconProps>(function StudioSolid({ size = 24, stroke: _stroke, className, ...rest }, ref) {
    const id = useId();
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" className={clsx("studio-icon studio-solid", className)} aria-hidden {...rest}>
        <mask id={id} maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
          {mask}
        </mask>
        <rect width="24" height="24" fill="currentColor" mask={`url(#${id})`} />
      </svg>
    );
  });
  C.displayName = `Icon${name}Filled`;
  return C;
}

// Shared geometry.
const CORNERS = "M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16";
const CAMERA = "M4.5 7.5h3l1.4-2.1a1 1 0 0 1 .83-.4h4.54a1 1 0 0 1 .83.4L16.5 7.5h3A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5V9a1.5 1.5 0 0 1 1.5-1.5z";
const CARD = "M7 3h7.5L19 7.5V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z";
const PANO = "M3 6.5c6 1.6 12 1.6 18 0v11c-6-1.6-12-1.6-18 0z";
const MOON = "M19.5 14.5A7.5 7.5 0 1 1 9.5 4.5a6 6 0 0 0 10 10z";
const SPARK = "M16.5 3.8l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z";
const FOLDER = "M3 7.5A1.5 1.5 0 0 1 4.5 6h4l2 2h9A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z";
const PINWHEEL = "M12 8l1.5 4M16 12l-4 1.5M12 16l-1.5-4M8 12l4-1.5";

// ─── Cameras and lenses ─────────────────────────────────────────────────────

export const IconCamera = outlineIcon("Camera", <><path d={CAMERA} /><circle cx="12" cy="13.5" r="3.5" /><path d="M18 10.5h.01" /></>);
export const IconCameraFilled = solidIcon("Camera", <><path d={CAMERA} fill={W} /><circle cx="12" cy="13.5" r="4.4" fill={K} /><circle cx="12" cy="13.5" r="3" fill={W} /><circle cx="18" cy="10.5" r=".9" fill={K} /></>);

export const IconLens = outlineIcon("Lens", <><rect x="6" y="3.5" width="12" height="17" rx="2" /><path d="M6 8h12M6 16h12M9.5 11v2M12 11v2M14.5 11v2" /></>);
export const IconLensFilled = solidIcon("Lens", <><rect x="6" y="3.5" width="12" height="17" rx="2" fill={W} /><Cut d="M6 8h12M6 16h12" w={1.4} /><Cut d="M9.5 11v2M12 11v2M14.5 11v2" w={1.3} /></>);

export const IconPhotoEdit = outlineIcon("PhotoEdit", <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="12" cy="12" r="4" /><path d={PINWHEEL} /></>);
export const IconPhotoEditFilled = solidIcon("PhotoEdit", <><rect x="3" y="5" width="18" height="14" rx="2" fill={W} /><circle cx="12" cy="12" r="4.8" fill={K} /><circle cx="12" cy="12" r="3.9" fill={W} /><Cut d={PINWHEEL} w={1.3} /></>);

// ─── Lighting and support ───────────────────────────────────────────────────

export const IconTripod = outlineIcon("Tripod", <><rect x="8.5" y="3" width="7" height="3.5" rx="1" /><path d="M12 6.5V11M12 11l-6 10M12 11l6 10M12 11v10" /></>);
export const IconTripodFilled = solidIcon("Tripod", <><rect x="8" y="2.5" width="8" height="4.5" rx="1.2" fill={W} /><Ink d="M12 6.5V11M12 11l-6 10M12 11l6 10M12 11v10" w={2.2} /><Cut d="M10.5 4.75h3" w={1.2} /></>);

export const IconFlash = outlineIcon("Flash", <><rect x="6" y="3" width="12" height="7" rx="1.5" /><path d="M9 6.5h6M10 10v3h4v-3" /><rect x="8" y="13" width="8" height="8" rx="1.5" /><path d="M12.5 15.3l-1.5 2.2h2l-1.5 2.2" /></>);
export const IconFlashFilled = solidIcon("Flash", <><rect x="6" y="3" width="12" height="7" rx="1.5" fill={W} /><rect x="10" y="9.5" width="4" height="4" fill={W} /><rect x="8" y="13" width="8" height="8" rx="1.5" fill={W} /><Cut d="M9 6.5h6" /><Cut d="M12.5 15.3l-1.5 2.2h2l-1.5 2.2" w={1.3} /></>);

export const IconSoftbox = outlineIcon("Softbox", <><path d="M5 4h14l-2 9H7z" /><path d="M9 7.5h6M12 13v8M8.5 21h7" /></>);
export const IconSoftboxFilled = solidIcon("Softbox", <><path d="M5 4h14l-2 9H7z" fill={W} stroke={W} strokeWidth={1.5} strokeLinejoin="round" /><Ink d="M12 13v8M8.5 21h7" /><Cut d="M9 7.5h6" w={1.4} /></>);

export const IconReflector = outlineIcon("Reflector", <><circle cx="12" cy="12" r="8.5" /><path d="M7.8 10a4.6 4.6 0 0 1 3.2-3.1" /></>);
export const IconReflectorFilled = solidIcon("Reflector", <><circle cx="12" cy="12" r="9.3" fill={W} /><Cut d="M7.8 10a4.6 4.6 0 0 1 3.2-3.1" w={1.7} /></>);

// ─── Kit ────────────────────────────────────────────────────────────────────

export const IconCameraBag = outlineIcon("CameraBag", <><path d="M9 8V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V8" /><rect x="3" y="8" width="18" height="12" rx="2.5" /><path d="M3 12.5h7.5M13.5 12.5H21" /><rect x="10.5" y="11" width="3" height="3" rx=".5" /></>);
export const IconCameraBagFilled = solidIcon("CameraBag", <><Ink d="M9 8V6.5A1.5 1.5 0 0 1 10.5 5h3A1.5 1.5 0 0 1 15 6.5V8" /><rect x="3" y="8" width="18" height="12" rx="2.5" fill={W} /><Cut d="M3 12.5h7.5M13.5 12.5H21" w={1.4} /><rect x="10.3" y="10.8" width="3.4" height="3.4" rx=".6" fill={K} /></>);

export const IconMemoryCard = outlineIcon("MemoryCard", <><path d={CARD} /><path d="M9 6.5v3M12 6.5v3M15 8v1.5" /></>);
export const IconMemoryCardFilled = solidIcon("MemoryCard", <><path d={CARD} fill={W} /><Cut d="M9 6.5v3M12 6.5v3M15 8v1.5" w={1.5} /></>);

export const IconBattery = outlineIcon("Battery", <><rect x="2.5" y="7" width="17" height="10" rx="2" /><path d="M21.5 10.5v3M11.5 9.5l-2 2.5h3l-2 2.5" /></>);
export const IconBatteryFilled = solidIcon("Battery", <><rect x="2.5" y="7" width="17" height="10" rx="2" fill={W} /><Ink d="M21.5 10.5v3" /><Cut d="M11.5 9.5l-2 2.5h3l-2 2.5" w={1.5} /></>);

// ─── Shots and modes ────────────────────────────────────────────────────────

export const IconPortrait = outlineIcon("Portrait", <><path d={CORNERS} /><circle cx="12" cy="10" r="2.5" /><path d="M7.5 17a4.5 4.5 0 0 1 9 0" /></>);
export const IconPortraitFilled = solidIcon("Portrait", <><Ink d={CORNERS} /><circle cx="12" cy="9.8" r="3" fill={W} /><path d="M7 17.5a5 5 0 0 1 10 0z" fill={W} /></>);

export const IconAutoFocus = outlineIcon("AutoFocus", <><path d={CORNERS} /><circle cx="12" cy="12" r="3" /><path d="M12 12h.01" /></>);
export const IconAutoFocusFilled = solidIcon("AutoFocus", <><Ink d={CORNERS} /><circle cx="12" cy="12" r="3.6" fill={W} /><circle cx="12" cy="12" r="1" fill={K} /></>);

export const IconPanorama = outlineIcon("Panorama", <><path d={PANO} /><path d="M6.5 15l3-3 2.5 2.5 1.5-1.5 3.5 3.5M15.5 9.5h.01" /></>);
export const IconPanoramaFilled = solidIcon("Panorama", <><path d={PANO} fill={W} stroke={W} strokeWidth={1.5} strokeLinejoin="round" /><Cut d="M6.5 15l3-3 2.5 2.5 1.5-1.5 3.5 3.5" /><circle cx="15.5" cy="9.5" r="1" fill={K} /></>);

export const IconLandscape = outlineIcon("Landscape", <><rect x="3" y="4.5" width="18" height="15" rx="2" /><path d="M3 16l5-5 4 4 2.5-2.5L21 19" /><circle cx="15.5" cy="8.5" r="1.5" /></>);
export const IconLandscapeFilled = solidIcon("Landscape", <><rect x="3" y="4.5" width="18" height="15" rx="2" fill={W} /><Cut d="M3 16l5-5 4 4 2.5-2.5L21 19" /><circle cx="15.5" cy="8.5" r="1.6" fill={K} /></>);

export const IconNightMode = outlineIcon("NightMode", <><path d={MOON} /><path d={SPARK} /></>);
export const IconNightModeFilled = solidIcon("NightMode", <><path d={MOON} fill={W} /><path d={SPARK} fill={W} stroke={W} strokeWidth={0.8} strokeLinejoin="round" /></>);

export const IconExport = outlineIcon("Export", <><path d={FOLDER} /><path d="M9 15.5c.5-2 2-3 5-3M12.5 10.5l2 2-2 2" /></>);
export const IconExportFilled = solidIcon("Export", <><path d={FOLDER} fill={W} /><Cut d="M9 15.5c.5-2 2-3 5-3M12.5 10.5l2 2-2 2" /></>);

/**
 * Outline at rest, solid while the nearest `group` is hovered (or when
 * `active`). Renders both glyphs as direct children so size utilities like
 * `[&>svg]:h-4` reach whichever one shows.
 */
type AnyIcon = ComponentType<{ size?: number | string; stroke?: number | string; className?: string }>;
export function HoverFill({ outline: O, solid: S, active, size, stroke, className }: { outline: AnyIcon; solid: AnyIcon; active?: boolean; size?: number; stroke?: number; className?: string }) {
  if (active) return <S size={size} className={className} />;
  return (
    <>
      <O size={size} stroke={stroke} className={clsx("group-hover:hidden", className)} />
      <S size={size} className={clsx("hidden group-hover:block", className)} />
    </>
  );
}
