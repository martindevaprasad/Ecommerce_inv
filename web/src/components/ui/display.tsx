import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { IconArrowDownRight, IconArrowUpRight, IconChevronRight } from "@tabler/icons-react";
import { BOOKING_STATUS_LABEL, LEAD_STATUS_LABEL, type BookingStatus, type LeadStatus } from "@shared/domain";
import { initials } from "@/lib/format";
import { useUiStyle } from "@/lib/store";
import { Sparkline } from "../charts";

export type Tone = "gray" | "brand" | "blue" | "green" | "amber" | "red" | "cyan" | "pink";

/** Soft pastel fills for tags and priorities. */
const soft: Record<Tone, string> = {
  gray: "bg-ink-100 classic:text-ink-600 teams:text-ink-700",
  brand: "bg-brand-50 text-brand-700",
  blue: "bg-sky-50 text-sky-700",
  green: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  red: "bg-rose-50 text-rose-700",
  cyan: "bg-cyan-50 text-cyan-700",
  pink: "bg-pink-50 text-pink-700",
};
export const TONE_DOT: Record<Tone, string> = {
  gray: "bg-ink-400", brand: "bg-brand-500", blue: "bg-sky-500", green: "bg-emerald-500", amber: "bg-amber-500", red: "bg-rose-500", cyan: "bg-cyan-500", pink: "bg-pink-500",
};

/**
 * `soft` — pastel pill (tags, priority). `outline` — neutral pill with a
 * coloured dot (statuses), as used in tables.
 */
export function Badge({ tone = "gray", children, dot, className, variant = "soft" }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string; variant?: "soft" | "outline" }) {
  // Classic: statuses are neutral pills with a coloured dot.
  // Teams: every badge is a rectangular tinted tag, read by its fill.
  const outline = variant === "outline" && useUiStyle() !== "teams";
  return (
    <span
      className={clsx(
        "inline-flex h-6 items-center gap-1.5 whitespace-nowrap classic:rounded-full classic:px-2.5 classic:text-[11.5px] classic:font-medium teams:rounded teams:px-2 teams:text-[12px] teams:font-semibold",
        outline ? "border border-ink-200 bg-surface/80 text-ink-700" : soft[tone],
        className,
      )}
    >
      {(outline || (dot && variant !== "outline")) && <span className={clsx("h-1.5 w-1.5 rounded-full", TONE_DOT[tone])} />}
      {children}
    </span>
  );
}

export const BOOKING_TONE: Record<BookingStatus, Tone> = {
  DRAFT: "gray", TENTATIVE: "amber", QUOTED: "cyan", CONFIRMED: "blue", SCHEDULED: "brand", IN_PROGRESS: "pink",
  EDITING: "amber", AWAITING_SELECTION: "cyan", CLIENT_REVIEW: "cyan", DELIVERED: "green", COMPLETED: "green", CANCELLED: "red",
};
export const LEAD_TONE: Record<LeadStatus, Tone> = {
  NEW: "blue", CONTACTED: "cyan", QUALIFIED: "brand", CONSULTATION: "pink", QUOTED: "amber", NEGOTIATION: "amber", WON: "green", LOST: "red",
};
const GENERIC_TONE: Record<string, Tone> = {
  PAID: "green", PARTIAL: "amber", ISSUED: "blue", OVERDUE: "red", VOID: "gray", DRAFT: "gray",
  PROCESSING: "amber", PROOFING: "cyan", PUBLISHED: "green", ARCHIVED: "gray",
  TODO: "gray", IN_PROGRESS: "blue", DONE: "green",
  HIGH: "red", MEDIUM: "amber", LOW: "green",
  SENT: "blue", ACCEPTED: "green", REJECTED: "red", ACTIVE: "green", SUSPENDED: "red",
  EXPIRED: "amber", PENDING: "amber", FAILED: "red", SKIPPED: "gray",
};
const PRIORITY = new Set(["HIGH", "MEDIUM", "LOW"]);
const pretty = (s: string) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, " ");

export function BookingStatusBadge({ status }: { status: string }) {
  return <Badge variant="outline" tone={BOOKING_TONE[status as BookingStatus] ?? "gray"}>{BOOKING_STATUS_LABEL[status as BookingStatus] ?? status}</Badge>;
}
export function LeadStatusBadge({ status }: { status: string }) {
  return <Badge variant="outline" tone={LEAD_TONE[status as LeadStatus] ?? "gray"}>{LEAD_STATUS_LABEL[status as LeadStatus] ?? status}</Badge>;
}
/** Statuses render as outline pills; priorities as pastel "High priority" pills. */
export function StatusBadge({ status, dot = true }: { status: string; dot?: boolean }) {
  const tone = GENERIC_TONE[status] ?? "gray";
  if (PRIORITY.has(status)) return <Badge tone={tone}>{pretty(status)}{dot ? "" : " priority"}</Badge>;
  return <Badge variant="outline" tone={tone}>{pretty(status)}</Badge>;
}

const AVATAR_GRADIENTS = [
  "classic:from-violet-400 classic:to-indigo-500 teams:bg-indigo-600 teams:text-white", "classic:from-sky-400 classic:to-cyan-400 teams:bg-sky-700 teams:text-white", "classic:from-emerald-400 classic:to-teal-500 teams:bg-teal-700 teams:text-white", "classic:from-amber-400 classic:to-orange-400 teams:bg-amber-700 teams:text-white",
  "classic:from-rose-400 classic:to-pink-500 teams:bg-rose-700 teams:text-white", "classic:from-fuchsia-400 classic:to-purple-500 teams:bg-purple-700 teams:text-white", "classic:from-blue-500 classic:to-sky-400 teams:bg-blue-700 teams:text-white", "classic:from-lime-400 classic:to-emerald-500 teams:bg-emerald-700 teams:text-white",
];

export function Avatar({ name, size = "md", className }: { name: string; size?: "xs" | "sm" | "md" | "lg" | "xl"; className?: string }) {
  const hash = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const s = { xs: "h-5 w-5 text-[9px]", sm: "h-8 w-8 text-[11px]", md: "h-10 w-10 text-xs", lg: "h-14 w-14 text-lg", xl: "h-20 w-20 text-2xl" }[size];
  return (
    <span title={name} className={clsx("inline-flex shrink-0 select-none items-center justify-center rounded-full classic:bg-gradient-to-br font-semibold classic:text-white classic:ring-2 classic:ring-surface", AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length], s, className)}>
      {initials(name)}
    </span>
  );
}

export function AvatarStack({ names, max = 3 }: { names: string[]; max?: number }) {
  return (
    <div className="flex -space-x-2">
      {names.slice(0, max).map((n) => <Avatar key={n} name={n} size="sm" className="ring-2 ring-surface" />)}
      {names.length > max && <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-ink-100 text-[10.5px] font-semibold classic:text-ink-600 teams:text-ink-700 ring-2 ring-surface">+{names.length - max}</span>}
    </div>
  );
}

/** Square "logo" tile — a stand-in for brand logos in list rows. */
export function LogoTile({ name, className }: { name: string; className?: string }) {
  const hash = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 3);
  return (
    <span className={clsx("inline-flex h-10 w-10 shrink-0 items-center justify-center classic:rounded-full classic:bg-gradient-to-br text-[13px] classic:font-bold classic:text-white classic:shadow-sm teams:rounded-md teams:font-semibold", AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length], className)}>
      {initials(name)}
    </span>
  );
}

export function Card({ title, description, action, icon, children, className, bodyClassName, footer }: { title?: ReactNode; description?: ReactNode; action?: ReactNode; icon?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string; footer?: ReactNode }) {
  return (
    <section className={clsx("card flex flex-col", className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 px-4 classic:pb-2 classic:pt-5 classic:sm:px-6 teams:pb-1 teams:pt-4 teams:sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            {icon && <span className="flex h-9 w-9 shrink-0 items-center justify-center classic:rounded-full classic:border classic:border-ink-200/80 classic:bg-surface/80 classic:text-ink-600 [&>svg]:h-[17px] [&>svg]:w-[17px] teams:rounded-md teams:bg-brand-50 teams:text-brand-700">{icon}</span>}
            <div className="min-w-0">
              {title && <h3 className="truncate classic:text-[17px] classic:font-medium teams:text-[16px] teams:font-semibold">{title}</h3>}
              {description && <p className="truncate text-[12.5px] text-ink-500">{description}</p>}
            </div>
          </div>
          {action}
        </header>
      )}
      <div className={clsx("flex-1", bodyClassName ?? "px-4 classic:pb-5 pt-3 classic:sm:px-6 classic:sm:pb-6 teams:pb-4 teams:sm:px-5 teams:sm:pb-5")}>{children}</div>
      {footer && <footer className="border-t classic:border-ink-100 px-4 classic:py-3.5 classic:sm:px-6 teams:border-ink-200 teams:py-3 teams:sm:px-5">{footer}</footer>}
    </section>
  );
}

/** Round "open" button for card headers. */
export function CardLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="classic:pill group classic:h-8 shrink-0 classic:hover:border-ink-300 classic:hover:text-ink-900 teams:inline-flex teams:h-7 teams:items-center teams:gap-1 teams:rounded-md teams:px-2 teams:text-[13px] teams:font-semibold teams:text-brand-700 teams:hover:bg-brand-50">
      {children}
      <IconChevronRight size={14} className="classic:text-ink-400 transition group-hover:translate-x-0.5" />
    </Link>
  );
}

export function Delta({ value, invert, className }: { value: number | null | undefined; invert?: boolean; className?: string }) {
  if (value == null || !isFinite(value)) return null;
  const good = invert ? value <= 0 : value >= 0;
  return (
    <span className={clsx("inline-flex h-[22px] items-center gap-0.5 classic:rounded-full classic:px-2 classic:text-[11px] font-semibold teams:rounded teams:px-1.5 teams:text-[11.5px]", good ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700", className)}>
      {value >= 0 ? <IconArrowUpRight size={12} /> : <IconArrowDownRight size={12} />}
      {value >= 0 ? "+" : "−"}
      {Math.abs(Math.round(value))}%
    </span>
  );
}

export type ShapeTone = "brand" | "emerald" | "amber" | "sky" | "rose" | "pink" | "ink";

/** [shape fill, glyph colour] at rest, then on hover of the surrounding `group`. */
const SHAPE_TONE: Record<ShapeTone, { rest: [string, string]; live: [string, string] }> = {
  brand: { rest: ["bg-brand-100", "text-brand-700"], live: ["group-hover:bg-brand-600", "group-hover:text-white"] },
  emerald: { rest: ["bg-emerald-100", "text-emerald-700"], live: ["group-hover:bg-emerald-500", "group-hover:text-white"] },
  amber: { rest: ["bg-amber-100", "text-amber-700"], live: ["group-hover:bg-amber-500", "group-hover:text-white"] },
  sky: { rest: ["bg-sky-100", "text-sky-700"], live: ["group-hover:bg-sky-500", "group-hover:text-white"] },
  rose: { rest: ["bg-rose-100", "text-rose-700"], live: ["group-hover:bg-rose-500", "group-hover:text-white"] },
  pink: { rest: ["bg-pink-100", "text-pink-700"], live: ["group-hover:bg-pink-500", "group-hover:text-white"] },
  ink: { rest: ["bg-ink-100", "text-ink-700"], live: ["group-hover:bg-ink-900", "group-hover:text-ink-50"] },
};
const SHAPE_SIZE = { sm: "h-8 w-8 [&>svg]:h-4 [&>svg]:w-4", md: "h-10 w-10 [&>svg]:h-5 [&>svg]:w-5", lg: "h-12 w-12 [&>svg]:h-6 [&>svg]:w-6" };

/**
 * Icon on a Material 3 expressive shape (a soft "cookie" square). With
 * `live`, hovering the nearest `group` ancestor fills the shape with the
 * tone and gives it a quarter turn, the way M3 cards answer the pointer.
 * The Teams style draws a plain rounded square instead.
 */
export function IconShape({ children, tone = "brand", size = "md", live = true, className }: { children: ReactNode; tone?: ShapeTone; size?: keyof typeof SHAPE_SIZE; live?: boolean; className?: string }) {
  const t = SHAPE_TONE[tone];
  return (
    <span aria-hidden className={clsx("icon-shape", SHAPE_SIZE[size], t.rest[1], live && t.live[1], className)}>
      <span className={clsx("icon-shape-bg", t.rest[0], live && clsx("is-live", t.live[0]))} />
      {children}
    </span>
  );
}
const STAT_LINE: Record<string, string> = { brand: "rgb(var(--brand-600))", emerald: "#10b981", amber: "#f59e0b", sky: "#0ea5e9", rose: "#f43f5e" };

/** KPI tile: value, change vs previous period and a sparkline trend. */
export function Stat({ label, value, icon, hint, tone = "brand", loading, delta, invertDelta, trend }: {
  label: string; value: ReactNode; icon?: ReactNode; hint?: ReactNode; tone?: "brand" | "emerald" | "amber" | "sky" | "rose";
  loading?: boolean; delta?: number | null; invertDelta?: boolean; trend?: number[];
}) {
  return (
    <div className="card group relative overflow-hidden classic:p-5 classic:transition classic:duration-200 classic:[transition-timing-function:var(--ease-emph)] classic:hover:-translate-y-0.5 classic:hover:shadow-raised teams:p-4 teams:transition-shadow teams:hover:shadow-raised">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon && <IconShape tone={tone} size="sm">{icon}</IconShape>}
          <p className="truncate text-[13px] classic:text-ink-500 teams:font-semibold teams:text-ink-600">{label}</p>
        </div>
        {!loading && <Delta value={delta} invert={invertDelta} />}
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="font-display classic:text-[30px] classic:font-medium leading-none tracking-tight text-ink-900 tabular-nums teams:text-[28px] teams:font-semibold">
            {loading ? <span className="inline-block h-[30px] w-24 animate-pulse rounded-lg bg-ink-100" /> : value}
          </div>
          {hint && <p className="mt-2 truncate text-[12px] text-ink-400">{hint}</p>}
        </div>
        {trend && trend.length > 1 && !loading && <Sparkline data={trend} color={STAT_LINE[tone]} className="h-11 w-24 shrink-0" />}
      </div>
    </div>
  );
}

export interface Crumb {
  label: string;
  to?: string;
}

export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav className="flex items-center gap-1 text-[13px] text-ink-500" aria-label="Breadcrumb">
      {items.map((c, i) => (
        <Fragment key={i}>
          {i > 0 && <IconChevronRight size={13} className="text-ink-300" />}
          {c.to ? <Link to={c.to} className="classic:rounded-full classic:px-2 py-0.5 hover:bg-ink-100 classic:hover:text-ink-800 teams:rounded teams:px-1.5 teams:hover:text-ink-900">{c.label}</Link> : <span className="max-w-[320px] truncate px-1 classic:font-medium classic:text-ink-800 teams:font-semibold teams:text-ink-900">{c.label}</span>}
        </Fragment>
      ))}
    </nav>
  );
}

export function PageHeader({ title, description, actions, children, icon }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="classic:mb-5 classic:md:mb-7 teams:mb-4 teams:md:mb-5">
      <div className="flex flex-wrap classic:items-end justify-between classic:gap-4 teams:items-center teams:gap-3">
        <div className="flex min-w-0 items-center classic:gap-4 teams:gap-3">
          {icon && (
            <span className="classic:glass hidden classic:h-12 classic:w-12 shrink-0 items-center justify-center classic:rounded-2xl classic:text-ink-700 classic:shadow-card sm:flex classic:[&>svg]:h-[22px] classic:[&>svg]:w-[22px] teams:h-9 teams:w-9 teams:rounded-md teams:bg-brand-600 teams:text-white teams:[&>svg]:h-5 teams:[&>svg]:w-5">{icon}</span>
          )}
          <div className="min-w-0">
            <h1 className="classic:text-[28px] font-semibold leading-tight classic:tracking-[-0.025em] classic:md:font-medium classic:md:tracking-[-0.02em] classic:sm:text-[30px] teams:text-[22px] teams:tracking-[-0.01em] teams:md:text-[20px]">{title}</h1>
            {description && <div className="classic:mt-1 classic:text-[13.5px] text-ink-500 teams:mt-0.5 teams:text-[13px]">{description}</div>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function KeyValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 text-[13px]">
      <dt className="text-ink-500">{label}</dt>
      <dd className="text-right classic:font-medium text-ink-900 teams:font-semibold">{children}</dd>
    </div>
  );
}
