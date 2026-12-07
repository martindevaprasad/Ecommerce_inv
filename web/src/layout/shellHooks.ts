import { useEffect, useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

/** Push → start at the top; back/forward → restore where the user was. */
export function useScrollRestoration() {
  const location = useLocation();
  const navType = useNavigationType();
  const positions = useRef(new Map<string, number>());
  const lastPath = useRef(location.pathname);
  useEffect(() => {
    const save = () => positions.current.set(location.key, window.scrollY);
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [location.key]);
  useLayoutEffect(() => {
    if (lastPath.current === location.pathname) return; // only query params changed
    lastPath.current = location.pathname;
    if (navType === "POP") {
      const y = positions.current.get(location.key) ?? 0;
      // Lazily-loaded pages need a frame (or two) to reach their height.
      requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y)));
    } else window.scrollTo(0, 0);
  }, [location, navType]);
}

/** Native-style slide on touch layouts: in from the right on push, from the
 *  left on back. Animates in place — never remounts the page. */
export function usePageTransition(ref: React.RefObject<HTMLElement>, enabled: boolean) {
  const { pathname } = useLocation();
  const navType = useNavigationType();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    const el = ref.current;
    if (!enabled || !el || !el.animate || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const from = navType === "POP" ? -18 : 24;
    el.animate([{ opacity: 0.4, transform: `translateX(${from}px)` }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(.2,.8,.2,1)" });
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
}
