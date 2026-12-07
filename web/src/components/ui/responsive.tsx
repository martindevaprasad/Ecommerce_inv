/**
 * Content primitives that adapt between phone, tablet and desktop.
 * See README.md in this folder for usage.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { IconArrowDown, IconChevronRight } from "@tabler/icons-react";
import { useDevice } from "@/lib/device";
import { Button } from "./Button";
import { Spinner } from "./feedback";

// ─── ResponsiveTable ────────────────────────────────────────────────────────

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** 1 = always · 2 = tablet + desktop (default) · 3 = desktop only. */
  priority?: 1 | 2 | 3;
  /** Extra classes for both <th> and <td> (alignment, width). */
  className?: string;
  /** Classes for the <td> only. */
  cellClassName?: string;
}

/**
 * Desktop: the full table. Tablet: the same table without priority-3
 * columns (and without the desktop min-width, so it fits). Phone: a card
 * list rendered by `card(row)`.
 *
 * `minWidth` must be a literal `xl:` class, e.g. "xl:min-w-[900px]".
 */
export function ResponsiveTable<T>({ rows, columns, rowKey, onRowClick, rowClassName, card, minWidth, tableClassName = "w-full text-sm", scrollClassName = "overflow-x-auto" }: {
  rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; onRowClick?: (row: T) => void; rowClassName?: string;
  card: (row: T) => ReactNode; minWidth?: string; tableClassName?: string; scrollClassName?: string;
}) {
  const { isMobile } = useDevice();
  if (isMobile) {
    return (
      <ul className="divide-y divide-ink-100">
        {rows.map((r) => (
          <li key={rowKey(r)}>
            {onRowClick ? (
              <button type="button" onClick={() => onRowClick(r)} className="block w-full px-4 py-3.5 text-left transition-colors active:bg-ink-100">
                {card(r)}
              </button>
            ) : (
              <div className="px-4 py-3.5">{card(r)}</div>
            )}
          </li>
        ))}
      </ul>
    );
  }
  const vis = (c: Column<T>) => (c.priority === 3 ? "hidden xl:table-cell" : undefined);
  return (
    <div className={scrollClassName}>
      <table className={clsx(tableClassName, minWidth)}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={clsx("table-head", c.className, vis(c))}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={rowClassName}>
              {columns.map((c) => (
                <td key={c.key} className={clsx("table-cell", c.className, c.cellClassName, vis(c))}>{c.cell(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── MobileCard ─────────────────────────────────────────────────────────────

/**
 * Compact record layout for phones: leading avatar/icon, title + subtitle,
 * a top-right aside (amount, status) and optional extra lines below.
 * `inset` (default) renders flat for use inside a list; `inset={false}`
 * renders a standalone rounded card.
 */
export function MobileCard({ leading, title, subtitle, aside, children, to, onClick, chevron, inset = true, className }: {
  leading?: ReactNode; title: ReactNode; subtitle?: ReactNode; aside?: ReactNode; children?: ReactNode;
  to?: string; onClick?: () => void; chevron?: boolean; inset?: boolean; className?: string;
}) {
  const body = (
    <div className="flex items-start gap-3">
      {leading && <div className="shrink-0">{leading}</div>}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-medium leading-snug text-ink-900">{title}</p>
            {subtitle && <div className="mt-0.5 truncate text-[13px] text-ink-500">{subtitle}</div>}
          </div>
          {aside && <div className="shrink-0 text-right">{aside}</div>}
        </div>
        {children && <div className="mt-2">{children}</div>}
      </div>
      {chevron && <IconChevronRight size={17} className="mt-0.5 shrink-0 self-center text-ink-300" aria-hidden />}
    </div>
  );
  const cls = clsx(!inset && "card block classic:!rounded-[20px] p-4 teams:!rounded-xl", (to || onClick) && "pressable block w-full text-left", className);
  if (to) return <Link to={to} className={cls}>{body}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={cls}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

// ─── StickyActionBar ────────────────────────────────────────────────────────

/**
 * Primary/secondary page actions. Phone: pinned to the bottom of the screen
 * (above the tab bar, if shown) with equal-width buttons. Tablet/desktop:
 * an ordinary right-aligned row in the page flow.
 */
export function StickyActionBar({ children, className }: { children: ReactNode; className?: string }) {
  const { isMobile } = useDevice();
  if (!isMobile) return <div className={clsx("flex items-center justify-end gap-2", className)}>{children}</div>;
  return (
    <>
      <div className="h-20" aria-hidden />
      <div className="glass-blur fixed inset-x-0 bottom-[var(--tabbar-h,0px)] z-fab flex gap-2 !rounded-none !border-x-0 !border-b-0 px-[max(16px,env(safe-area-inset-left))] pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] [&>*]:h-12 [&>*]:flex-1 [&>*]:justify-center">
        {children}
      </div>
    </>
  );
}

// ─── Load more / infinite list ──────────────────────────────────────────────

/**
 * Footer for cursor-paginated lists. Shows the "Showing x of y" line and a
 * Load more button; on touch layouts it also loads the next page
 * automatically when scrolled into view (same fetchNextPage call).
 */
export function LoadMoreFooter({ shown, total, noun, hasNext, loading, onLoadMore, className = "flex items-center justify-between border-t border-ink-100 bg-ink-50/50 px-4 py-2.5 text-[12.5px] text-ink-500" }: { shown: number; total?: number; noun: string; hasNext?: boolean; loading?: boolean; onLoadMore: () => void; className?: string }) {
  const { isTouch, isMobile } = useDevice();
  const ref = useRef<HTMLDivElement>(null);
  const load = useRef(onLoadMore);
  load.current = onLoadMore;
  useEffect(() => {
    const el = ref.current;
    if (!(isTouch || isMobile) || !hasNext || loading || !el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && load.current(), { rootMargin: "400px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [isTouch, isMobile, hasNext, loading]);
  return (
    <div ref={ref} className={className}>
      <span>Showing <strong className="text-ink-800">{shown}</strong>{total != null && ` of ${total}`} {noun}</span>
      {hasNext && <Button size="sm" loading={loading} onClick={onLoadMore}>Load more</Button>}
    </div>
  );
}

// ─── Pull to refresh ────────────────────────────────────────────────────────

/** Pull down at the top of the page to refetch (touch layouts only). */
export function PullToRefresh({ onRefresh, children }: { onRefresh: () => Promise<unknown> | void; children: ReactNode }) {
  const { isTouch, isDesktop } = useDevice();
  const ref = useRef<HTMLDivElement>(null);
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const refresh = useRef(onRefresh);
  refresh.current = onRefresh;
  const enabled = isTouch && !isDesktop;
  const THRESHOLD = 72;

  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el) return;
    let startY: number | null = null;
    let startX = 0;
    let dist = 0;
    // A touch inside an inner scroller that isn't at its top (a kanban
    // column, a table) belongs to that scroller, not to pull-to-refresh.
    const innerScrolled = (t: EventTarget | null) => {
      for (let n = t as HTMLElement | null; n && n !== el; n = n.parentElement) if (n.scrollTop > 0) return true;
      return false;
    };
    const onStart = (e: TouchEvent) => {
      startY = window.scrollY <= 0 && !document.body.style.overflow && !innerScrolled(e.target) ? e.touches[0].clientY : null;
      startX = e.touches[0].clientX;
      dist = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (startY == null) return;
      const dy = e.touches[0].clientY - startY;
      // Sideways swipe (board, carousels): hand it back to the browser.
      if (!dist && Math.abs(e.touches[0].clientX - startX) > Math.abs(dy)) return void (startY = null);
      if (dy <= 0 || window.scrollY > 0) return void (dist && setPull((dist = 0)));
      e.preventDefault();
      dist = Math.min(120, dy * 0.5);
      setPull(dist);
    };
    const onEnd = async () => {
      if (startY == null) return;
      startY = null;
      if (dist >= THRESHOLD) {
        setBusy(true);
        setPull(THRESHOLD * 0.75);
        try {
          await refresh.current();
        } finally {
          setBusy(false);
          setPull(0);
        }
      } else setPull(0);
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("touchcancel", onEnd);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [enabled]);

  if (!enabled) return <>{children}</>;
  return (
    <div ref={ref}>
      <div className="flex items-end justify-center overflow-hidden text-ink-400 transition-[height] duration-200" style={{ height: pull, transitionDuration: busy || !pull ? undefined : "0ms" }} aria-hidden={!busy}>
        <span className="mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-surface classic:shadow-card teams:border teams:border-ink-200">
          {busy ? <Spinner className="h-4 w-4" /> : <IconArrowDown size={16} style={{ transform: `rotate(${pull >= THRESHOLD ? 180 : 0}deg)` }} className="transition-transform" />}
        </span>
      </div>
      {busy && <span className="sr-only" role="status">Refreshing</span>}
      {children}
    </div>
  );
}

/** Renders its children on phones only (not mounted elsewhere). */
export function MobileOnly({ children }: { children: ReactNode }) {
  return useDevice().isMobile ? <>{children}</> : null;
}
