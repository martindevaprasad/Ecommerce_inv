/**
 * Material-style press ripple for any element marked `data-ripple`.
 *
 * One delegated listener for the whole app, so components only add the
 * attribute. The ripple is a short-lived layer appended on pointer-down and
 * removed once it has faded, so React's own children are never touched.
 * Skipped in the Teams (Fluent) interface style and for reduced motion.
 */
export function installRipple() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  document.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 || reduce.matches) return;
      if (document.documentElement.dataset.ui === "teams") return;
      const host = (e.target as Element | null)?.closest?.<HTMLElement>("[data-ripple]");
      if (!host || host.matches(":disabled, [aria-disabled='true']")) return;

      const rect = host.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      // Radius that reaches the farthest corner from the press point.
      const r = Math.hypot(Math.max(x, rect.width - x), Math.max(y, rect.height - y));

      const layer = document.createElement("span");
      layer.className = "ripple-layer";
      layer.setAttribute("aria-hidden", "true");
      const dot = document.createElement("span");
      dot.style.cssText = `left:${x - r}px;top:${y - r}px;width:${r * 2}px;height:${r * 2}px`;
      layer.appendChild(dot);
      host.appendChild(layer);

      const started = performance.now();
      const release = () => {
        window.removeEventListener("pointerup", release);
        window.removeEventListener("pointercancel", release);
        // Let the wave reach most of its size before it fades.
        const wait = Math.max(0, 200 - (performance.now() - started));
        window.setTimeout(() => {
          layer.classList.add("is-out");
          window.setTimeout(() => layer.remove(), 320);
        }, wait);
      };
      window.addEventListener("pointerup", release);
      window.addEventListener("pointercancel", release);
    },
    { passive: true },
  );
}
