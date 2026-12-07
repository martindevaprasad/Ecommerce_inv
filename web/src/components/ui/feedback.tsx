import type { ReactNode } from "react";
import clsx from "clsx";
import { IconAlertTriangle } from "@tabler/icons-react";

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={clsx("animate-spin", className ?? "h-5 w-5")} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity=".2" strokeWidth="3" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={clsx(
        "relative overflow-hidden rounded-md bg-ink-100",
        "after:absolute after:inset-0 after:-translate-x-full after:animate-shimmer after:bg-gradient-to-r after:from-transparent after:via-ink-50/70 after:to-transparent",
        className,
      )}
    />
  );
}

export function SkeletonRows({ rows = 6, className }: { rows?: number; className?: string }) {
  return (
    <div className={clsx("space-y-4 p-5", className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-2.5 w-1/5" />
          </div>
          <Skeleton className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon, title, description, action, className }: { icon?: ReactNode; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={clsx("relative flex flex-col items-center justify-center overflow-hidden px-6 py-14 text-center", className)}>
      {icon && (
        <div className="relative mb-4">
          <div className="absolute -inset-6 rounded-full bg-[radial-gradient(circle,rgb(var(--brand-500)/0.12),transparent_70%)] teams:hidden" />
          <div className="relative flex h-12 w-12 items-center justify-center classic:rounded-xl classic:border classic:border-ink-200 classic:bg-surface classic:text-ink-500 classic:shadow-raised teams:rounded-full teams:bg-brand-50 teams:text-brand-700 [&>svg]:h-6 [&>svg]:w-6">{icon}</div>
        </div>
      )}
      <p className="text-sm font-semibold text-ink-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-ink-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="m-4 flex items-center gap-3 classic:rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13px] text-rose-700 teams:rounded-md">
      <IconAlertTriangle size={18} className="shrink-0" />
      <span className="flex-1">{(error as Error)?.message ?? "Something went wrong"}</span>
      {onRetry && (
        <button className="rounded-md px-2 py-1 font-medium hover:bg-rose-100" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function Progress({ value, className, tone = "brand" }: { value: number; className?: string; tone?: "brand" | "emerald" | "amber" | "rose" }) {
  const colors = { brand: "bg-brand-600", emerald: "bg-emerald-500", amber: "bg-amber-500", rose: "bg-rose-500" };
  return (
    <div className={clsx("h-1.5 overflow-hidden rounded-full bg-ink-100", className)}>
      <div className={clsx("h-full rounded-full transition-[width] duration-500", colors[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

/** Live status dot, optionally pulsing. */
export function Dot({ className, pulse }: { className?: string; pulse?: boolean }) {
  return (
    <span className="relative inline-flex h-2 w-2">
      {pulse && <span className={clsx("absolute inline-flex h-full w-full animate-ping rounded-full opacity-60", className)} />}
      <span className={clsx("relative inline-flex h-2 w-2 rounded-full", className)} />
    </span>
  );
}
