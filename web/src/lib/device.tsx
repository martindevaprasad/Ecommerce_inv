import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/**
 * Device classes used across the app:
 *   mobile  < 768px            (Tailwind: no prefix)
 *   tablet  768–1279px         (Tailwind: md: / lg:)
 *   desktop ≥ 1280px           (Tailwind: xl:)
 *
 * Prefer Tailwind breakpoints for show/hide and layout. Reach for this hook
 * only when the component tree itself must differ (sheet vs. popover,
 * bottom tabs vs. sidebar).
 */
export type Device = "mobile" | "tablet" | "desktop";

export interface DeviceInfo {
  device: Device;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isPortrait: boolean;
  /** Primary input is a finger (no hover). */
  isTouch: boolean;
}

const QUERIES = {
  tablet: "(min-width: 768px)",
  desktop: "(min-width: 1280px)",
  portrait: "(orientation: portrait)",
  touch: "(hover: none) and (pointer: coarse)",
} as const;

const DESKTOP: DeviceInfo = { device: "desktop", isMobile: false, isTablet: false, isDesktop: true, isPortrait: false, isTouch: false };

function read(): DeviceInfo {
  // This is a client-only SPA, so reading matchMedia in the initial state is
  // safe and avoids a first-frame layout flash. The guard keeps the module
  // importable from non-DOM contexts (tests, a future SSR pass), where it
  // falls back to the desktop layout.
  if (typeof window === "undefined" || !window.matchMedia) return DESKTOP;
  const m = (q: string) => window.matchMedia(q).matches;
  const device: Device = m(QUERIES.desktop) ? "desktop" : m(QUERIES.tablet) ? "tablet" : "mobile";
  return { device, isMobile: device === "mobile", isTablet: device === "tablet", isDesktop: device === "desktop", isPortrait: m(QUERIES.portrait), isTouch: m(QUERIES.touch) };
}

const same = (a: DeviceInfo, b: DeviceInfo) => a.device === b.device && a.isPortrait === b.isPortrait && a.isTouch === b.isTouch;

/** Live device info, driven by matchMedia listeners (no resize polling). */
export function useBreakpoint(): DeviceInfo {
  const [info, setInfo] = useState(read);
  useEffect(() => {
    const lists = Object.values(QUERIES).map((q) => window.matchMedia(q));
    const update = () => setInfo((prev) => {
      const next = read();
      return same(prev, next) ? prev : next;
    });
    lists.forEach((l) => l.addEventListener("change", update));
    update();
    return () => lists.forEach((l) => l.removeEventListener("change", update));
  }, []);
  return info;
}

/** On touch screens, keep a focused field visible once the on-screen
 *  keyboard has slid up (it shrinks the visual viewport, not the layout). */
function useKeyboardAwareFocus(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let t: ReturnType<typeof setTimeout>;
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLElement;
      if (!el.matches?.("input:not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select, [contenteditable=true]")) return;
      clearTimeout(t);
      t = setTimeout(() => el.scrollIntoView({ block: "center", behavior: "smooth" }), 320);
    };
    document.addEventListener("focusin", onFocus);
    return () => {
      clearTimeout(t);
      document.removeEventListener("focusin", onFocus);
    };
  }, [enabled]);
}

const DeviceContext = createContext<DeviceInfo | null>(null);

/** One set of media listeners for the whole app. */
export function DeviceProvider({ children }: { children: ReactNode }) {
  const info = useBreakpoint();
  useKeyboardAwareFocus(info.isTouch);
  return <DeviceContext.Provider value={info}>{children}</DeviceContext.Provider>;
}

export function useDevice(): DeviceInfo {
  const ctx = useContext(DeviceContext);
  // Outside the provider (portals rendered early, tests) fall back to a
  // one-off read rather than crashing.
  return ctx ?? read();
}
