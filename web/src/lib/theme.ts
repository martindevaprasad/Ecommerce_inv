/**
 * Applies an organization's brand colour to the `brand-*` Tailwind scale,
 * with separate tints for light and dark themes (picked in index.css).
 */
export function applyBrand(hex: string) {
  const rgb = hexToRgb(hex) ?? [124, 58, 237];
  const mix = (t: number, target: number[]) => rgb.map((c, i) => Math.round(c + (target[i] - c) * t));
  const white = [255, 255, 255];
  const dark = [18, 18, 22];
  const light: Record<string, number[]> = { 50: mix(0.93, white), 100: mix(0.85, white), 200: mix(0.7, white), 300: mix(0.5, white), 500: mix(0.12, white), 600: rgb, 700: mix(0.2, [0, 0, 0]) };
  const darkScale: Record<string, number[]> = { 50: mix(0.84, dark), 100: mix(0.74, dark), 200: mix(0.55, dark), 300: mix(0.35, dark), 500: mix(0.15, white), 600: mix(0.08, white), 700: mix(0.55, white) };
  const root = document.documentElement;
  for (const k of Object.keys(light)) {
    root.style.setProperty(`--brand-${k}-l`, light[k].join(" "));
    root.style.setProperty(`--brand-${k}-d`, darkScale[k].join(" "));
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", hex);
}

function hexToRgb(hex: string): number[] | null {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : null;
}

export type ThemePref = "light" | "dark" | "system";

export function applyTheme(pref: ThemePref) {
  const dark = pref === "dark" || (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}
