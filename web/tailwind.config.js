/** @type {import('tailwindcss').Config} */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      // Device classes: mobile = default (<768), tablet = md/lg (768–1279),
      // desktop = xl (≥1280). `tablet`/`desktop` are readable aliases.
      // Orientation / touch are plugin variants below, not screens: raw
      // screens would switch off Tailwind's `max-*` variants.
      screens: {
        tablet: "768px",
        desktop: "1280px",
      },
      zIndex: { header: "30", fab: "35", nav: "40", sheet: "50", modal: "50", palette: "55", toast: "60" },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["'Inter Tight'", "Inter", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
      fontSize: {
        "2xs": ["11px", "16px"],
      },
      colors: {
        // Brand scale follows the organization's colour (lib/theme.ts).
        brand: { 50: v("brand-50"), 100: v("brand-100"), 200: v("brand-200"), 300: v("brand-300"), 500: v("brand-500"), 600: v("brand-600"), 700: v("brand-700") },
        // Neutral scale is theme-aware: it inverts in dark mode, so
        // `text-ink-900` is always "strongest text" and `bg-ink-50` the canvas.
        ink: Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((k) => [k, v(`ink-${k}`)])),
        surface: v("surface"),
        canvas: v("canvas"),
      },
      boxShadow: {
        card: "var(--shadow-soft)",
        raised: "0 1px 2px rgb(20 18 50 / 0.05), 0 16px 32px -16px rgb(20 18 50 / 0.22)",
        pop: "0 0 0 1px rgb(0 0 0 / 0.04), 0 16px 40px -12px rgb(0 0 0 / 0.25), 0 4px 12px -6px rgb(0 0 0 / 0.1)",
        glow: "0 0 0 1px rgb(var(--brand-600) / 0.25), 0 8px 24px -8px rgb(var(--brand-600) / 0.45)",
        inset: "inset 0 1px 0 0 rgb(255 255 255 / 0.12)",
      },
      borderRadius: { xl: "0.75rem", "2xl": "1rem" },
      keyframes: {
        "fade-in": { from: { opacity: 0 }, to: { opacity: 1 } },
        "slide-up": { from: { opacity: 0, transform: "translateY(6px) scale(.99)" }, to: { opacity: 1, transform: "none" } },
        "slide-in-right": { from: { transform: "translateX(100%)" }, to: { transform: "none" } },
        "slide-in-left": { from: { transform: "translateX(-100%)" }, to: { transform: "none" } },
        "sheet-up": { from: { transform: "translateY(100%)" }, to: { transform: "none" } },
        "push-in": { from: { opacity: 0, transform: "translateX(24px)" }, to: { opacity: 1, transform: "none" } },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        "pulse-dot": { "0%,100%": { opacity: 1 }, "50%": { opacity: 0.35 } },
      },
      animation: {
        "fade-in": "fade-in .15s ease-out",
        "slide-up": "slide-up .18s cubic-bezier(.2,.8,.2,1)",
        "slide-in-right": "slide-in-right .28s cubic-bezier(.2,.8,.2,1)",
        "slide-in-left": "slide-in-left .25s cubic-bezier(.2,.8,.2,1)",
        "sheet-up": "sheet-up .32s cubic-bezier(.2,.9,.25,1)",
        "push-in": "push-in .24s cubic-bezier(.2,.8,.2,1)",
        shimmer: "shimmer 1.4s infinite",
        "pulse-dot": "pulse-dot 2s ease-in-out infinite",
      },
    },
  },
  plugins: [
    // Safe-area (notch / home indicator) padding. Needs viewport-fit=cover.
    ({ addUtilities }) =>
      addUtilities({
        ".pt-safe": { paddingTop: "env(safe-area-inset-top)" },
        ".pb-safe": { paddingBottom: "env(safe-area-inset-bottom)" },
        ".pl-safe": { paddingLeft: "env(safe-area-inset-left)" },
        ".pr-safe": { paddingRight: "env(safe-area-inset-right)" },
        ".px-safe": { paddingLeft: "env(safe-area-inset-left)", paddingRight: "env(safe-area-inset-right)" },
      }),
    ({ addVariant }) => {
      addVariant("portrait", "@media (orientation: portrait)");
      addVariant("landscape", "@media (orientation: landscape)");
      addVariant("touch", "@media (hover: none) and (pointer: coarse)");
    },
  ],
};
