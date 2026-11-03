import { format, formatDistanceToNowStrict, isToday, isTomorrow, isYesterday } from "date-fns";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

export const money = (n: number | null | undefined) => (n == null ? "—" : inr.format(n));
export const moneyCompact = (n: number | null | undefined) => (n == null ? "—" : `₹${compact.format(n)}`);
export const num = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("en-IN"));

export const date = (d: string | Date | null | undefined, fmt = "d MMM yyyy") => (d ? format(new Date(d), fmt) : "—");
export const time = (d: string | Date) => format(new Date(d), "h:mm a");
export const dateTime = (d: string | Date) => format(new Date(d), "d MMM, h:mm a");
export const ago = (d: string | Date) => formatDistanceToNowStrict(new Date(d), { addSuffix: true });

export function relativeDay(d: string | Date) {
  const x = new Date(d);
  if (isToday(x)) return "Today";
  if (isTomorrow(x)) return "Tomorrow";
  if (isYesterday(x)) return "Yesterday";
  return format(x, "EEE, d MMM");
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

export const bytes = (n: number) => (n > 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.round(n / 1e6)} MB`);

/** For <input type="datetime-local"> */
export const toLocalInput = (d: Date) => format(d, "yyyy-MM-dd'T'HH:mm");
