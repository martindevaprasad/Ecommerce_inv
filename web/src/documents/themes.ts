import type { QuoteThemeKey } from "@shared/domain";

/**
 * Quotation designs. A theme is data, not code: colours, fonts, the shape of
 * the content panel and which ornament is drawn around it. Adding a theme is
 * one more entry here (plus its key in QUOTE_THEME_KEYS on the server).
 */
export type PanelShape = "arch" | "rounded" | "rect" | "none";
export type Ornament = "leaves" | "florals" | "deco" | "mandala" | "sun" | "waves" | "frame" | "bar";

export interface QuoteTheme {
  key: QuoteThemeKey;
  name: string;
  mood: string;
  /** Page background behind the panel. */
  page: string;
  panel: { shape: PanelShape; color: string; inset: number; border?: string };
  ink: string;
  muted: string;
  accent: string;
  rule: string;
  /** Colour of the closing note on the terms page. */
  note: string;
  ornament: Ornament;
  /** Ornament palette, strongest first. */
  tones: [string, string, string];
  fonts: { display: string; label: string; body: string; script: string };
  /** Letter spacing of the big title, in points. */
  titleTracking: number;
}

export const QUOTE_THEMES: Record<QuoteThemeKey, QuoteTheme> = {
  sage: {
    key: "sage", name: "Sage Arch", mood: "Soft green arch with eucalyptus leaves",
    page: "#5f6b54", panel: { shape: "arch", color: "#b9c9ab", inset: 30 },
    ink: "#1d2418", muted: "#3c4a33", accent: "#4a6332", rule: "#2a3323", note: "#f6f8f1",
    ornament: "leaves", tones: ["#4d7a4a", "#7d9b76", "#a8956b"],
    fonts: { display: "Marcellus", label: "Tenor Sans", body: "Poppins", script: "Great Vibes" }, titleTracking: 9,
  },
  blush: {
    key: "blush", name: "Blush Bloom", mood: "Rose and cream with painted blooms",
    page: "#c9a0a0", panel: { shape: "arch", color: "#fbf1ec", inset: 30 },
    ink: "#3d2428", muted: "#6b4a4f", accent: "#a8565f", rule: "#c08f93", note: "#8a4750",
    ornament: "florals", tones: ["#c9717c", "#e6b0aa", "#8f9f7e"],
    fonts: { display: "Italiana", label: "Tenor Sans", body: "Poppins", script: "Great Vibes" }, titleTracking: 8,
  },
  noir: {
    key: "noir", name: "Noir & Gold", mood: "Black tie, gold lines, art-deco corners",
    page: "#0e0e10", panel: { shape: "rect", color: "#17171a", inset: 26, border: "#c9a45c" },
    ink: "#f3ecdd", muted: "#b9ae97", accent: "#d4af6a", rule: "#8c7440", note: "#d4af6a",
    ornament: "deco", tones: ["#d4af6a", "#8c7440", "#4a3f26"],
    fonts: { display: "Marcellus", label: "Tenor Sans", body: "Poppins", script: "Great Vibes" }, titleTracking: 11,
  },
  ivory: {
    key: "ivory", name: "Ivory Classic", mood: "Timeless cream with a fine double frame",
    page: "#f6f1e7", panel: { shape: "none", color: "#f6f1e7", inset: 34 },
    ink: "#2b2622", muted: "#6a6058", accent: "#8a6a3b", rule: "#b9a889", note: "#8a6a3b",
    ornament: "frame", tones: ["#8a6a3b", "#b9a889", "#ded3bf"],
    fonts: { display: "DM Serif Display", label: "Tenor Sans", body: "Poppins", script: "Great Vibes" }, titleTracking: 6,
  },
  royal: {
    key: "royal", name: "Royal Maroon", mood: "Deep maroon and gold with mandala corners",
    page: "#4a1220", panel: { shape: "rounded", color: "#fbf3e4", inset: 32, border: "#c79a3e" },
    ink: "#3a1019", muted: "#6e3a44", accent: "#9a2238", rule: "#c79a3e", note: "#9a2238",
    ornament: "mandala", tones: ["#c79a3e", "#e3c47a", "#7a1d2e"],
    fonts: { display: "Marcellus", label: "Tenor Sans", body: "Poppins", script: "Great Vibes" }, titleTracking: 8,
  },
  terracotta: {
    key: "terracotta", name: "Terracotta Sun", mood: "Warm clay tones with a rising sun",
    page: "#b5654a", panel: { shape: "arch", color: "#f6e7d6", inset: 30 },
    ink: "#3b2118", muted: "#74493a", accent: "#b5532f", rule: "#c98d6c", note: "#a04a2b",
    ornament: "sun", tones: ["#d98a4e", "#e9b97c", "#8c3f24"],
    fonts: { display: "Italiana", label: "Tenor Sans", body: "Poppins", script: "Great Vibes" }, titleTracking: 9,
  },
  ocean: {
    key: "ocean", name: "Ocean Mist", mood: "Coastal blues for beach and destination shoots",
    page: "#2f5d73", panel: { shape: "rounded", color: "#eaf3f5", inset: 30 },
    ink: "#12303c", muted: "#3f6474", accent: "#1f6f8b", rule: "#7fb0bf", note: "#1f6f8b",
    ornament: "waves", tones: ["#2f7f98", "#7fb9c9", "#bfdde4"],
    fonts: { display: "Marcellus", label: "Tenor Sans", body: "Poppins", script: "Great Vibes" }, titleTracking: 9,
  },
  minimal: {
    key: "minimal", name: "Studio Minimal", mood: "Clean white for corporate and product work",
    page: "#ffffff", panel: { shape: "none", color: "#ffffff", inset: 40 },
    ink: "#16181d", muted: "#5b6170", accent: "#16181d", rule: "#d5d8df", note: "#5b6170",
    ornament: "bar", tones: ["#16181d", "#9aa1af", "#e7e9ee"],
    fonts: { display: "Poppins", label: "Poppins", body: "Poppins", script: "Great Vibes" }, titleTracking: 7,
  },
};

export const QUOTE_THEME_LIST = Object.values(QUOTE_THEMES);
export const themeOf = (key: string | null | undefined): QuoteTheme => QUOTE_THEMES[(key ?? "sage") as QuoteThemeKey] ?? QUOTE_THEMES.sage;

/** "Rs 1,25,000/-" — the way quotations are written in the trade. */
export const rupees = (n: number) => `Rs ${Math.round(n).toLocaleString("en-IN")}/-`;
