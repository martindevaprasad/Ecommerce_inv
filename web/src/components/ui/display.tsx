import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { IconArrowDownRight, IconArrowUpRight, IconChevronRight } from "@tabler/icons-react";
import { BOOKING_STATUS_LABEL, LEAD_STATUS_LABEL, type BookingStatus, type LeadStatus } from "@shared/domain";
import { initials } from "@/lib/format";
import { Sparkline } from "../charts";

export type Tone = "gray" | "brand" | "blue" | "green" | "amber" | "red" | "cyan" | "pink";

/** Soft pastel fills for tags and priorities. */
const soft: Record<Tone, string> = {
  gray: "bg-ink-100 text-ink-600",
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
  return (
    <span
      className={clsx(
        "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-medium",
        variant === "outline" ? "border border-ink-200 bg-surface/80 text-ink-700" : soft[tone],
        className,
      )}
    >
      {(dot || variant === "outline") && <span className={clsx("h-1.5 w-1.5 rounded-full", TONE_DOT[tone])} />}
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
  "from-violet-400 to-indigo-500", "from-sky-400 to-cyan-400", "from-emerald-400 to-teal-500", "from-amber-400 to-orange-400",
  "from-rose-400 to-pink-500", "from-fuchsia-400 to-purple-500", "from-blue-500 to-sky-400", "from-lime-400 to-emerald-500",
];

export function Avatar({ name, size = "md", className }: { name: string; size?: "xs" | "sm" | "md" | "lg" | "xl"; className?: string }) {
  const hash = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const s = { xs: "h-5 w-5 text-[9px]", sm: "h-8 w-8 text-[11px]", md: "h-10 w-10 text-xs", lg: "h-14 w-14 text-lg", xl: "h-20 w-20 text-2xl" }[size];
  return (
    <span title={name} className={clsx("inline-flex shrink-0 select-none items-center justify-center rounded-full bg-gradient-to-br font-semibold text-white ring-2 ring-surface", AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length], s, className)}>
      {initials(name)}
    </span>
  );
}

export function AvatarStack({ names, max = 3 }: { names: string[]; max?: number }) {
  return (
    <div className="flex -space-x-2">
      {names.slice(0, max).map((n) => <Avatar key={n} name={n} size="sm" />)}
      {names.length > max && <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-ink-100 text-[10.5px] font-semibold text-ink-600 ring-2 ring-surface">+{names.length - max}</span>}
    </div>
  );
}

/** Square "logo" tile — a stand-in for brand logos in list rows. */
export function LogoTile({ name, className }: { name: string; className?: string }) {
  const hash = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 3);
  return (
    <span className={clsx("inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[13px] font-bold text-white shadow-sm", AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length], className)}>
      {initials(name)}
    </span>
  );
}

export function Card({ title, description, action, icon, children, className, bodyClassName, footer }: { title?: ReactNode; description?: ReactNode; action?: ReactNode; icon?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string; footer?: ReactNode }) {
  return (
    <section className={clsx("card flex flex-col", className)}>
      {(title || action) && (
        <header className="flex items-start justify-between gap-3 px-4 pb-2 pt-5 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {icon && <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ink-200/80 bg-surface/80 text-ink-600 [&>svg]:h-[17px] [&>svg]:w-[17px]">{icon}</span>}
            <div className="min-w-0">
              {title && <h3 className="truncate text-[17px] font-medium">{title}</h3>}
              {description && <p className="truncate text-[12.5px] text-ink-500">{description}</p>}
            </div>
          </div>
          {action}
        </header>
      )}
      <div className={clsx("flex-1", bodyClassName ?? "px-4 pb-5 pt-3 sm:px-6 sm:pb-6")}>{children}</div>
      {footer && <footer className="border-t border-ink-100 px-4 py-3.5 sm:px-6">{footer}</footer>}
    </section>
  );
}

/** Round "open" button for card headers. */
export function CardLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="pill group h-8 shrink-0 hover:border-ink-300 hover:text-ink-900">
      {children}
      <IconChevronRight size={14} className="text-ink-400 transition group-hover:translate-x-0.5" />
    </Link>
  );
}

export function Delta({ value, invert, className }: { value: number | null | undefined; invert?: boolean; className?: string }) {
  if (value == null || !isFinite(value)) return null;
  const good = invert ? value <= 0 : value >= 0;
  return (
    <span className={clsx("inline-flex h-[22px] items-center gap-0.5 rounded-full px-2 text-[11px] font-semibold", good ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700", className)}>
      {value >= 0 ? <IconArrowUpRight size={12} /> : <IconArrowDownRight size={12} />}
      {value >= 0 ? "+" : "−"}
      {Math.abs(Math.round(value))}%
    </span>
  );
}

const STAT_ICON: Record<string, string> = {
  brand: "bg-brand-50 text-brand-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  sky: "bg-sky-50 text-sky-600",
  rose: "bg-rose-50 text-rose-600",
};
const STAT_LINE: Record<string, string> = { brand: "rgb(var(--brand-600))", emerald: "#10b981", amber: "#f59e0b", sky: "#0ea5e9", rose: "#f43f5e" };

/** KPI tile: value, change vs previous period and a sparkline trend. */
export function Stat({ label, value, icon, hint, tone = "brand", loading, delta, invertDelta, trend }: {
  label: string; value: ReactNode; icon?: ReactNode; hint?: ReactNode; tone?: "brand" | "emerald" | "amber" | "sky" | "rose";
  loading?: boolean; delta?: number | null; invertDelta?: boolean; trend?: number[];
}) {
  return (
    <div className="card group relative overflow-hidden p-5 transition duration-200 hover:-translate-y-0.5 hover:shadow-raised">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          {icon && <span className={clsx("flex h-8 w-8 shrink-0 items-center justify-center rounded-full [&>svg]:h-4 [&>svg]:w-4", STAT_ICON[tone])}>{icon}</span>}
          <p className="truncate text-[13px] text-ink-500">{label}</p>
        </div>
        {!loading && <Delta value={delta} invert={invertDelta} />}
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="font-display text-[30px] font-medium leading-none tracking-tight text-ink-900 tabular-nums">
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
          {c.to ? <Link to={c.to} className="rounded-full px-2 py-0.5 hover:bg-ink-100 hover:text-ink-800">{c.label}</Link> : <span className="max-w-[320px] truncate px-1 font-medium text-ink-800">{c.label}</span>}
        </Fragment>
      ))}
    </nav>
  );
}

export function PageHeader({ title, description, actions, children, icon }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="mb-5 md:mb-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          {icon && (
            <span className="glass hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-ink-700 shadow-card sm:flex [&>svg]:h-[22px] [&>svg]:w-[22px]">{icon}</span>
          )}
          <div className="min-w-0">
            <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] md:font-medium md:tracking-[-0.02em] sm:text-[30px]">{title}</h1>
            {description && <div className="mt-1 text-[13.5px] text-ink-500">{description}</div>}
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
      <dd className="text-right font-medium text-ink-900">{children}</dd>
    </div>
  );
}
