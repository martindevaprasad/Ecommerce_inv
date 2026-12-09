import type { QuoteThemeKey } from "@shared/domain";

/**
 * Quotation designs. A theme is data, not code: colours, fonts, the shape of
 * the content panel, which artwork is drawn (art.tsx) and — most important —
 * the margins of the text block, so artwork never sits on the quotation
 * content or the terms. Adding a theme is one more entry here, plus its key
 * in QUOTE_THEME_KEYS on the server.
 */
export type PanelShape = "arch" | "rounded" | "rect" | "none";
export type Ornament = "leaves" | "thoranam" | "kuthuvilakku" | "pattu" | "thamarai" | "kolam" | "bunting" | "aperture";
export type ThemeGroup = "wedding" | "other";

export interface QuoteTheme {
  key: QuoteThemeKey;
  name: string;
  mood: string;
  group: ThemeGroup;
  /** Page background behind the panel. */
  page: string;
  panel: { shape: PanelShape; color: string; inset: number; border?: string };
  /** Distance of the text block from the page edges, in points. Artwork stays outside it. */
  content: { top: number; side: number; bottom: number };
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

const FONTS = { label: "Tenor Sans", body: "Poppins", script: "Great Vibes" };

export const QUOTE_THEMES: Record<QuoteThemeKey, QuoteTheme> = {
  sage: {
    key: "sage", name: "Sage Arch", mood: "Soft green arch with eucalyptus leaves — the default", group: "wedding",
    page: "#5f6b54", panel: { shape: "arch", color: "#b9c9ab", inset: 30 }, content: { top: 122, side: 74, bottom: 82 },
    ink: "#1d2418", muted: "#3c4a33", accent: "#4a6332", rule: "#2a3323", note: "#3c4a33",
    ornament: "leaves", tones: ["#4d7a4a", "#7d9b76", "#a8956b"],
    fonts: { display: "Marcellus", ...FONTS }, titleTracking: 9,
  },
  thoranam: {
    key: "thoranam", name: "Thoranam", mood: "Mango-leaf thoranam with marigolds and vaazhai maram at the entrance", group: "wedding",
    page: "#6e1423", panel: { shape: "rect", color: "#fdf3df", inset: 26, border: "#c8962e" }, content: { top: 104, side: 90, bottom: 66 },
    ink: "#2b160e", muted: "#5e3b26", accent: "#8c1c2c", rule: "#c8962e", note: "#8c1c2c",
    ornament: "thoranam", tones: ["#a8761e", "#2b7a2f", "#f59f00"],
    fonts: { display: "Marcellus", ...FONTS }, titleTracking: 9,
  },
  kuthuvilakku: {
    key: "kuthuvilakku", name: "Kuthuvilakku", mood: "Kumkum red and brass, with lit kuthuvilakku lamps", group: "wedding",
    page: "#7d0d12", panel: { shape: "rect", color: "#fff4e0", inset: 26, border: "#c9962a" }, content: { top: 92, side: 92, bottom: 62 },
    ink: "#2a1208", muted: "#5f3418", accent: "#9b1b1f", rule: "#c9962a", note: "#9b1b1f",
    ornament: "kuthuvilakku", tones: ["#b8861f", "#d6336c", "#c9962a"],
    fonts: { display: "DM Serif Display", ...FONTS }, titleTracking: 6,
  },
  pattu: {
    key: "pattu", name: "Pattu Saree", mood: "Kanjeevaram silk border — zari gold, mango motifs and temple triangles", group: "wedding",
    page: "#8d0f4f", panel: { shape: "rect", color: "#fff8ec", inset: 24 }, content: { top: 104, side: 72, bottom: 96 },
    ink: "#2c0d1c", muted: "#5e2a43", accent: "#8d0f4f", rule: "#c9971c", note: "#8d0f4f",
    ornament: "pattu", tones: ["#c9971c", "#0b6b3a", "#8d0f4f"],
    fonts: { display: "Marcellus", ...FONTS }, titleTracking: 9,
  },
  thamarai: {
    key: "thamarai", name: "Thamarai", mood: "Temple-tank teal with a blooming lotus and buds", group: "wedding",
    page: "#0e5a55", panel: { shape: "rounded", color: "#fffaf0", inset: 28, border: "#c79a3e" }, content: { top: 100, side: 78, bottom: 92 },
    ink: "#13302d", muted: "#3c5a55", accent: "#a3174a", rule: "#c79a3e", note: "#a3174a",
    ornament: "thamarai", tones: ["#d6336c", "#2b7a2f", "#c79a3e"],
    fonts: { display: "DM Serif Display", ...FONTS }, titleTracking: 6,
  },
  kolam: {
    key: "kolam", name: "Kolam", mood: "Sikku kolam corners and a pookolam, on a kaavi red frame", group: "wedding",
    page: "#9c3a1c", panel: { shape: "rect", color: "#fdf6e9", inset: 26 }, content: { top: 102, side: 78, bottom: 92 },
    ink: "#2d160c", muted: "#61392a", accent: "#9c3a1c", rule: "#d29a5a", note: "#9c3a1c",
    ornament: "kolam", tones: ["#9c3a1c", "#f59f00", "#2b7a2f"],
    fonts: { display: "Marcellus", ...FONTS }, titleTracking: 9,
  },
  kids: {
    key: "kids", name: "Little Moments", mood: "Bunting and balloons for newborn, birthday and family shoots", group: "other",
    page: "#1f4e79", panel: { shape: "rounded", color: "#fffdf6", inset: 26 }, content: { top: 104, side: 86, bottom: 66 },
    ink: "#17263a", muted: "#45556b", accent: "#d9480f", rule: "#f2b84b", note: "#1f4e79",
    ornament: "bunting", tones: ["#1f4e79", "#f59f00", "#5c6b80"],
    fonts: { display: "Poppins", ...FONTS, label: "Poppins" }, titleTracking: 7,
  },
  studio: {
    key: "studio", name: "Studio Classic", mood: "Charcoal and gold for corporate, product, fashion and events", group: "other",
    page: "#1d2329", panel: { shape: "rect", color: "#ffffff", inset: 26 }, content: { top: 92, side: 74, bottom: 70 },
    ink: "#15191e", muted: "#4f5864", accent: "#a67c1a", rule: "#d9c38f", note: "#4f5864",
    ornament: "aperture", tones: ["#b8901f", "#d9c38f", "#4f5864"],
    fonts: { display: "Poppins", ...FONTS }, titleTracking: 8,
  },
};

export const QUOTE_THEME_LIST = Object.values(QUOTE_THEMES);
export const THEME_GROUPS: { key: ThemeGroup; label: string }[] = [
  { key: "wedding", label: "Weddings & traditional" },
  { key: "other", label: "Other shoots" },
];
export const themeOf = (key: string | null | undefined): QuoteTheme => QUOTE_THEMES[(key ?? "sage") as QuoteThemeKey] ?? QUOTE_THEMES.sage;

/** "Rs 1,25,000/-" — the way quotations are written in the trade. */
export const rupees = (n: number) => `Rs ${Math.round(n).toLocaleString("en-IN")}/-`;
