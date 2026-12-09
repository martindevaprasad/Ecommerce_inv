import type { QuoteThemeKey } from "@shared/domain";

/**
 * Quotation designs. A theme is data, not code: colours, fonts, the shape of
 * the content panel, which artwork is drawn (art.tsx) and — most important —
 * the margins of the text block, so artwork never sits on the quotation
 * content or the terms. Adding a theme is one more entry here, plus its key
 * in QUOTE_THEME_KEYS on the server.
 */
export type PanelShape = "arch" | "mihrab" | "rounded" | "rect" | "none";
export type Ornament =
  | "leaves" | "thoranam" | "kuthuvilakku" | "pattu" | "thamarai" | "kolam" | "gopuram" | "malligai" | "kalasam" | "mehendi"
  | "bells" | "dove" | "nikah" | "qandeel" | "valaikaapu" | "confetti" | "lights" | "bunting" | "aperture";
export type ThemeGroup = "tamil" | "hindu" | "christian" | "muslim" | "events";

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
    key: "sage", name: "Sage Arch", mood: "Soft green arch with eucalyptus leaves — the default", group: "hindu",
    page: "#5f6b54", panel: { shape: "arch", color: "#b9c9ab", inset: 30 }, content: { top: 122, side: 74, bottom: 82 },
    ink: "#1d2418", muted: "#3c4a33", accent: "#4a6332", rule: "#2a3323", note: "#3c4a33",
    ornament: "leaves", tones: ["#4d7a4a", "#7d9b76", "#a8956b"],
    fonts: { display: "Marcellus", ...FONTS }, titleTracking: 9,
  },
  thoranam: {
    key: "thoranam", name: "Thoranam", mood: "Mango-leaf thoranam with marigolds and vaazhai maram at the entrance", group: "tamil",
    page: "#6e1423", panel: { shape: "rect", color: "#fdf3df", inset: 26, border: "#c8962e" }, content: { top: 104, side: 90, bottom: 66 },
    ink: "#2b160e", muted: "#5e3b26", accent: "#8c1c2c", rule: "#c8962e", note: "#8c1c2c",
    ornament: "thoranam", tones: ["#a8761e", "#2b7a2f", "#f59f00"],
    fonts: { display: "Marcellus", ...FONTS }, titleTracking: 9,
  },
  kuthuvilakku: {
    key: "kuthuvilakku", name: "Kuthuvilakku", mood: "Kumkum red and brass, with lit kuthuvilakku lamps", group: "tamil",
    page: "#7d0d12", panel: { shape: "rect", color: "#fff4e0", inset: 26, border: "#c9962a" }, content: { top: 92, side: 92, bottom: 62 },
    ink: "#2a1208", muted: "#5f3418", accent: "#9b1b1f", rule: "#c9962a", note: "#9b1b1f",
    ornament: "kuthuvilakku", tones: ["#b8861f", "#d6336c", "#c9962a"],
    fonts: { display: "DM Serif Display", ...FONTS }, titleTracking: 6,
  },
  pattu: {
    key: "pattu", name: "Pattu Saree", mood: "Kanjeevaram silk border — zari gold, mango motifs and temple triangles", group: "tamil",
    page: "#8d0f4f", panel: { shape: "rect", color: "#fff8ec", inset: 24 }, content: { top: 104, side: 72, bottom: 96 },
    ink: "#2c0d1c", muted: "#5e2a43", accent: "#8d0f4f", rule: "#c9971c", note: "#8d0f4f",
    ornament: "pattu", tones: ["#c9971c", "#0b6b3a", "#8d0f4f"],
    fonts: { display: "Marcellus", ...FONTS }, titleTracking: 9,
  },
  thamarai: {
    key: "thamarai", name: "Thamarai", mood: "Temple-tank teal with a blooming lotus and buds", group: "hindu",
    page: "#0e5a55", panel: { shape: "rounded", color: "#fffaf0", inset: 28, border: "#c79a3e" }, content: { top: 100, side: 78, bottom: 92 },
    ink: "#13302d", muted: "#3c5a55", accent: "#a3174a", rule: "#c79a3e", note: "#a3174a",
    ornament: "thamarai", tones: ["#d6336c", "#2b7a2f", "#c79a3e"],
    fonts: { display: "DM Serif Display", ...FONTS }, titleTracking: 6,
  },
  kolam: {
    key: "kolam", name: "Kolam", mood: "Sikku kolam corners and a pookolam, on a kaavi red frame", group: "tamil",
    page: "#9c3a1c", panel: { shape: "rect", color: "#fdf6e9", inset: 26 }, content: { top: 102, side: 78, bottom: 92 },
    ink: "#2d160c", muted: "#61392a", accent: "#9c3a1c", rule: "#d29a5a", note: "#9c3a1c",
    ornament: "kolam", tones: ["#9c3a1c", "#f59f00", "#2b7a2f"],
    fonts: { display: "Marcellus", ...FONTS }, titleTracking: 9,
  },
  gopuram: {
    key: "gopuram", name: "Gopuram", mood: "Temple gopuram, brass temple bells and agal vilakku", group: "tamil",
    page: "#3f1d5c", panel: { shape: "rect", color: "#fff6e5", inset: 26, border: "#c9962a" }, content: { top: 124, side: 80, bottom: 62 },
    ink: "#2a1533", muted: "#5a3a5e", accent: "#6b2a7a", rule: "#c9962a", note: "#6b2a7a",
    ornament: "gopuram", tones: ["#c9962a", "#e8590c", "#6b2a7a"],
    fonts: { display: "Marcellus", ...FONTS }, titleTracking: 9,
  },
  malligai: {
    key: "malligai", name: "Malligai", mood: "Jasmine strings with roses and kanakambaram, on manjal gold", group: "tamil",
    page: "#b7791f", panel: { shape: "rect", color: "#fffaf0", inset: 26 }, content: { top: 100, side: 80, bottom: 62 },
    ink: "#2b1a0c", muted: "#5c4126", accent: "#a61e4d", rule: "#d9a441", note: "#a61e4d",
    ornament: "malligai", tones: ["#d9a441", "#7c9a5e", "#a61e4d"],
    fonts: { display: "DM Serif Display", ...FONTS }, titleTracking: 6,
  },
  kalasam: {
    key: "kalasam", name: "Kalasam", mood: "Poorna kalasam with mango leaves and coconut, and a row of diyas", group: "hindu",
    page: "#c2410c", panel: { shape: "rect", color: "#fff7e8", inset: 26 }, content: { top: 116, side: 80, bottom: 66 },
    ink: "#2d1508", muted: "#653619", accent: "#b03a0a", rule: "#d6a03c", note: "#b03a0a",
    ornament: "kalasam", tones: ["#c9962a", "#2b7a2f", "#b03a0a"],
    fonts: { display: "Marcellus", ...FONTS }, titleTracking: 9,
  },
  mehendi: {
    key: "mehendi", name: "Mehendi", mood: "Henna paisleys and vines in the corners, on mehendi green", group: "hindu",
    page: "#4d5e1a", panel: { shape: "rect", color: "#fffbea", inset: 26 }, content: { top: 98, side: 82, bottom: 86 },
    ink: "#2a1a0a", muted: "#5c3d1e", accent: "#8a3b12", rule: "#c08a4a", note: "#8a3b12",
    ornament: "mehendi", tones: ["#8a3b12", "#4d5e1a", "#c08a4a"],
    fonts: { display: "DM Serif Display", ...FONTS }, titleTracking: 6,
  },
  bells: {
    key: "bells", name: "Wedding Bells", mood: "Church wedding: cross, wedding bells and white lilies in royal blue and gold", group: "christian",
    page: "#1f3b73", panel: { shape: "rect", color: "#fffdf7", inset: 26, border: "#c9a227" }, content: { top: 104, side: 88, bottom: 76 },
    ink: "#16213a", muted: "#44506b", accent: "#1f3b73", rule: "#c9a227", note: "#1f3b73",
    ornament: "bells", tones: ["#c9a227", "#1f3b73", "#e9ecef"],
    fonts: { display: "Italiana", ...FONTS }, titleTracking: 9,
  },
  dove: {
    key: "dove", name: "Grace", mood: "A pair of doves with wedding rings and olive branches", group: "christian",
    page: "#3d2b56", panel: { shape: "rounded", color: "#fffdf8", inset: 26, border: "#b8963e" }, content: { top: 104, side: 80, bottom: 64 },
    ink: "#1f1830", muted: "#4d4361", accent: "#5a3d80", rule: "#b8963e", note: "#5a3d80",
    ornament: "dove", tones: ["#b8963e", "#7a6c95", "#5f7a2e"],
    fonts: { display: "Italiana", ...FONTS }, titleTracking: 9,
  },
  nikah: {
    key: "nikah", name: "Nikah", mood: "Emerald and gold mihrab arch with a crescent and eight-point stars", group: "muslim",
    page: "#065f46", panel: { shape: "mihrab", color: "#fffbf0", inset: 26, border: "#c9a227" }, content: { top: 124, side: 82, bottom: 92 },
    ink: "#0f2a22", muted: "#3d5a50", accent: "#0b6e50", rule: "#c9a227", note: "#0b6e50",
    ornament: "nikah", tones: ["#c9a227", "#0b6e50", "#f3e3a6"],
    fonts: { display: "Marcellus", ...FONTS }, titleTracking: 9,
  },
  qandeel: {
    key: "qandeel", name: "Qandeel", mood: "Hanging lanterns under a crescent moon, on deep wine", group: "muslim",
    page: "#4a1033", panel: { shape: "rect", color: "#fff9ef", inset: 26 }, content: { top: 98, side: 88, bottom: 62 },
    ink: "#2a0f1e", muted: "#5c3348", accent: "#7a1c4d", rule: "#c9a227", note: "#7a1c4d",
    ornament: "qandeel", tones: ["#c9a227", "#7a1c4d", "#ffd43b"],
    fonts: { display: "Marcellus", ...FONTS }, titleTracking: 9,
  },
  valaikaapu: {
    key: "valaikaapu", name: "Valaikaapu", mood: "Glass bangles and a marigold garland, for valaikaapu and seemantham", group: "events",
    page: "#be185d", panel: { shape: "rounded", color: "#fff8f0", inset: 26 }, content: { top: 94, side: 88, bottom: 88 },
    ink: "#2d0f1d", muted: "#5e2e44", accent: "#a3124f", rule: "#e0a526", note: "#a3124f",
    ornament: "valaikaapu", tones: ["#e0a526", "#2b7a2f", "#a3124f"],
    fonts: { display: "DM Serif Display", ...FONTS }, titleTracking: 6,
  },
  confetti: {
    key: "confetti", name: "Confetti", mood: "Confetti and streamers for birthdays, parties and puberty functions", group: "events",
    page: "#e8590c", panel: { shape: "rounded", color: "#fffaf2", inset: 26 }, content: { top: 96, side: 80, bottom: 72 },
    ink: "#2b1a10", muted: "#5e4433", accent: "#d9480f", rule: "#f2b84b", note: "#d9480f",
    ornament: "confetti", tones: ["#d9480f", "#f59f00", "#1c7ed6"],
    fonts: { display: "Poppins", ...FONTS, label: "Poppins" }, titleTracking: 7,
  },
  lights: {
    key: "lights", name: "Fairy Lights", mood: "Warm string lights for receptions, sangeet and corporate events", group: "events",
    page: "#0b1d33", panel: { shape: "rect", color: "#fffaf0", inset: 26 }, content: { top: 92, side: 80, bottom: 62 },
    ink: "#15202e", muted: "#46546a", accent: "#b7791f", rule: "#e3c27a", note: "#46546a",
    ornament: "lights", tones: ["#ffd43b", "#495057", "#b7791f"],
    fonts: { display: "Julius Sans One", ...FONTS }, titleTracking: 8,
  },
  kids: {
    key: "kids", name: "Little Moments", mood: "Bunting and balloons for newborn, birthday and family shoots", group: "events",
    page: "#1f4e79", panel: { shape: "rounded", color: "#fffdf6", inset: 26 }, content: { top: 104, side: 86, bottom: 66 },
    ink: "#17263a", muted: "#45556b", accent: "#d9480f", rule: "#f2b84b", note: "#1f4e79",
    ornament: "bunting", tones: ["#1f4e79", "#f59f00", "#5c6b80"],
    fonts: { display: "Poppins", ...FONTS, label: "Poppins" }, titleTracking: 7,
  },
  studio: {
    key: "studio", name: "Studio Classic", mood: "Charcoal and gold for corporate, product, fashion and events", group: "events",
    page: "#1d2329", panel: { shape: "rect", color: "#ffffff", inset: 26 }, content: { top: 92, side: 74, bottom: 70 },
    ink: "#15191e", muted: "#4f5864", accent: "#a67c1a", rule: "#d9c38f", note: "#4f5864",
    ornament: "aperture", tones: ["#b8901f", "#d9c38f", "#4f5864"],
    fonts: { display: "Poppins", ...FONTS }, titleTracking: 8,
  },
};

export const QUOTE_THEME_LIST = Object.values(QUOTE_THEMES);
export const THEME_GROUPS: { key: ThemeGroup; label: string }[] = [
  { key: "tamil", label: "Tamil wedding" },
  { key: "hindu", label: "Hindu & Indian" },
  { key: "christian", label: "Christian" },
  { key: "muslim", label: "Muslim" },
  { key: "events", label: "Events & other shoots" },
];
export const themeOf = (key: string | null | undefined): QuoteTheme => QUOTE_THEMES[(key ?? "sage") as QuoteThemeKey] ?? QUOTE_THEMES.sage;

/** "Rs 1,25,000/-" — the way quotations are written in the trade. */
export const rupees = (n: number) => `Rs ${Math.round(n).toLocaleString("en-IN")}/-`;
