/** Server-side formatting for message text. Display formatting in the app lives in web/src/lib/format.ts. */
const TZ = "Asia/Kolkata";

export const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export const fmtDate = (d: Date, timeZone = TZ) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone }).format(d);

export const fmtDateTime = (d: Date, timeZone = TZ) =>
  new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone }).format(d);

/**
 * Next number in a "PREFIX-YEAR-00001" series. Counts existing rows, then steps
 * past any number already taken (imports and seeds can leave gaps).
 */
export async function nextNumber(prefix: string, count: (startsWith: string) => Promise<number>, exists: (number: string) => Promise<boolean>) {
  const stem = `${prefix}-${new Date().getFullYear()}-`;
  let n = (await count(stem)) + 1;
  for (let i = 0; i < 50; i++, n++) {
    const candidate = stem + String(n).padStart(5, "0");
    if (!(await exists(candidate))) return candidate;
  }
  return stem + Date.now().toString(36).toUpperCase();
}

/**
 * Lenient date parser for imports: ISO, 22.10.2026, 22/10/2026, 22-10-2026,
 * 22 Oct 2026 and Excel serial numbers. Day-first, as used in India.
 */
export function parseLooseDate(v: unknown): Date | null {
  if (v == null) return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  const s = String(v).trim();
  if (!s) return null;
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const d = new Date(Math.round((Number(s) - 25569) * 86400_000));
    return isNaN(d.getTime()) ? null : d;
  }
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(s);
  if (m) return build(+m[1], +m[2], +m[3], +(m[4] ?? 0), +(m[5] ?? 0));
  m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:[ ,T]+(\d{1,2}):(\d{2}))?/.exec(s);
  if (m) return build(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2], +m[1], +(m[4] ?? 0), +(m[5] ?? 0));
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function build(y: number, mo: number, d: number, h: number, mi: number) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  // Interpret as India time so "26.02.2027" stays on the 26th everywhere.
  const dt = new Date(Date.UTC(y, mo - 1, d, h, mi) - 330 * 60_000);
  return isNaN(dt.getTime()) ? null : dt;
}

/** "1,25,000/-", "Rs 50,000", "₹ 1.75L" → whole rupees. */
export function parseAmount(v: unknown): number | null {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v) : null;
  const s = String(v).toLowerCase().replace(/rs\.?|inr|₹|,|\/-|\s/g, "");
  if (!s) return null;
  const mult = s.endsWith("l") || s.endsWith("lakh") ? 100000 : s.endsWith("k") ? 1000 : s.endsWith("cr") ? 10000000 : 1;
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * mult) : null;
}
