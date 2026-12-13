import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { IconChevronRight } from "@tabler/icons-react";

/** iOS-settings-style grouped section: optional header/footer, rounded inset card. */
export function ListGroup({ header, footer, children, className }: { header?: ReactNode; footer?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx("space-y-1.5", className)}>
      {header && <h3 className="px-4 font-sans classic:text-[12.5px] classic:font-medium classic:uppercase classic:tracking-[0.06em] classic:text-ink-400 teams:text-[13px] teams:font-semibold teams:text-ink-600">{header}</h3>}
      <div className="card overflow-hidden classic:!rounded-[18px] divide-y divide-ink-100 teams:!rounded-xl">{children}</div>
      {footer && <p className="px-4 text-[12.5px] text-ink-500">{footer}</p>}
    </section>
  );
}

/**
 * One row: leading icon/avatar, title + subtitle, trailing value and/or
 * chevron. Renders a Link with `to`, a button with `onClick`, else a div.
 * Always ≥ 52px tall with a pressed state.
 */
export function ListItem({ to, onClick, leading, title, subtitle, trailing, chevron, danger, active, className, ariaCurrent }: {
  to?: string; onClick?: () => void; leading?: ReactNode; title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode;
  chevron?: boolean; danger?: boolean; active?: boolean; className?: string; ariaCurrent?: boolean;
}) {
  const interactive = !!(to || onClick);
  const body = (
    <>
      {leading && <span className={clsx("flex shrink-0 items-center justify-center", danger ? "text-rose-500" : "text-ink-500")}>{leading}</span>}
      <span className="min-w-0 flex-1">
        <span className={clsx("block truncate text-[15px]", danger ? "text-rose-600" : "text-ink-900", active && "font-semibold")}>{title}</span>
        {subtitle && <span className="mt-0.5 block truncate text-[13px] text-ink-500">{subtitle}</span>}
      </span>
      {trailing != null && <span className="shrink-0 text-[14px] text-ink-500">{trailing}</span>}
      {(chevron ?? interactive) && !danger && <IconChevronRight size={17} className="shrink-0 text-ink-300" aria-hidden />}
    </>
  );
  const cls = clsx("flex min-h-[52px] w-full items-center gap-3.5 px-4 py-2.5 text-left", interactive && "transition-colors active:bg-ink-100 hover:bg-ink-50", active && "classic:bg-brand-50/60 teams:bg-brand-50", className);
  if (to) return <Link to={to} data-ripple className={cls} aria-current={ariaCurrent ? "page" : undefined}>{body}</Link>;
  if (onClick) return <button type="button" data-ripple onClick={onClick} className={cls}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

/** Tinted rounded icon used as a ListItem `leading`. */
export function ListIcon({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={clsx("flex h-8 w-8 items-center justify-center classic:rounded-[10px] bg-ink-100 text-ink-600 [&>svg]:h-[18px] [&>svg]:w-[18px] teams:rounded-md", className)}>{children}</span>;
}
