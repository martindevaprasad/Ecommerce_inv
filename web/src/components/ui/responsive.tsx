/**
 * Content primitives that adapt between phone, tablet and desktop.
 * See README.md in this folder for usage.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import clsx from "clsx";
import { IconArrowDown, IconChevronRight } from "@tabler/icons-react";
import { useDevice } from "@/lib/device";
import { Button } from "./Button";
import { SkeletonRows, Spinner } from "./feedback";
import { Pagination, usePagination, type ServerPaging } from "./pagination";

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
 * columns (and without the desktop min-width) when it fits the screen, or
 * the card list when it does not (portrait tablets, narrow windows) — so a
 * tablet never has to scroll a table sideways. Phone: a card list rendered
 * by `card(row)`.
 *
 * `minWidth` must be a literal `xl:` class, e.g. "xl:min-w-[900px]".
 *
 * Rows are split into pages (25 by default, the reader can change it).
 * `pageSize={false}` shows everything. For server-paged lists pass
 * `server` and the pager fetches further chunks as the reader moves on.
 */
export function ResponsiveTable<T>({ rows, columns, rowKey, onRowClick, rowClassName, card, minWidth, tableClassName = "w-full text-sm", scrollClassName = "overflow-x-auto", pageSize = 25, server, noun, resetKey }: {
  rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; onRowClick?: (row: T) => void; rowClassName?: string;
  card: (row: T) => ReactNode; minWidth?: string; tableClassName?: string; scrollClassName?: string;
  pageSize?: number | false; server?: ServerPaging; noun?: string; resetKey?: unknown;
}) {
  const { isMobile, isDesktop } = useDevice();
  const paging = usePagination(rows, { pageSize: pageSize || 25, server, resetKey });
  // Width of the list when the table stopped fitting (null = the table fits).
  const [fellBackAt, setFellBackAt] = useState<number | null>(null);
  const shown = pageSize === false ? rows : paging.pageRows;
  const top = useRef<HTMLDivElement>(null);
  const firstPage = useRef(true);
  useEffect(() => {
    // Bring the top of the list back into view when the page changes.
    if (firstPage.current) return void (firstPage.current = false);
    const el = top.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [paging.page]);
  useLayoutEffect(() => {
    const el = top.current;
    if (isMobile || isDesktop || !el) return void setFellBackAt(null);
    const check = () => {
      const w = el.clientWidth;
      if (fellBackAt != null) {
        // Try the table again once there is clearly more room (rotation, wider window).
        if (w > fellBackAt + 48) setFellBackAt(null);
        return;
      }
      const sc = el.querySelector<HTMLElement>("[data-table-scroll]");
      if (sc && sc.scrollWidth > sc.clientWidth + 2) setFellBackAt(w);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [isMobile, isDesktop, fellBackAt, shown]);
  const footer = pageSize === false ? null : <Pagination state={paging} noun={noun} />;
  const body = paging.waiting && !shown.length ? <SkeletonRows rows={6} /> : null;
  if (isMobile || fellBackAt != null) {
    return (
      <div ref={top} className="scroll-mt-20">
        {body ?? (
          <ul className="divide-y divide-ink-100">
            {shown.map((r) => (
              <li key={rowKey(r)}>
                {onRowClick ? (
                  <button type="button" onClick={() => onRowClick(r)} className="block w-full px-4 py-3.5 text-left transition-colors active:bg-ink-100 md:px-5 md:hover:bg-ink-50">
                    {card(r)}
                  </button>
                ) : (
                  <div className="px-4 py-3.5 md:px-5">{card(r)}</div>
                )}
              </li>
            ))}
          </ul>
        )}
        {footer}
      </div>
    );
  }
  const vis = (c: Column<T>) => (c.priority === 3 ? "hidden xl:table-cell" : undefined);
  return (
    <div ref={top} className="scroll-mt-20">
      {body ?? (
        <div className={scrollClassName} data-table-scroll>
          <table className={clsx(tableClassName, minWidth)}>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.key} className={clsx("table-head", c.className, vis(c))}>{c.header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={rowKey(r)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={rowClassName}>
                  {columns.map((c) => (
                    <td key={c.key} className={clsx("table-cell", c.className, c.cellClassName, vis(c))}>{c.cell(r)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {footer}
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
  // Standalone cards get the full hover/press treatment; rows inside a list keep the quieter pressed state.
  const cls = clsx(!inset && "card block classic:!rounded-[20px] p-4 teams:!rounded-xl", (to || onClick) && clsx("group block w-full text-left", inset ? "pressable" : "card-interactive"), className);
  if (to) return <Link to={to} data-ripple className={cls}>{body}</Link>;
  if (onClick) return <button type="button" data-ripple onClick={onClick} className={cls}>{body}</button>;
  return <div className={cls}>{body}</div>;
}

// ─── StickyActionBar ────────────────────────────────────────────────────────

/**
 * Primary/secondary page actions. Phone: pinned to the bottom of the screen
 * (above the tab bar, if shown) with equal-width buttons; keep it to two or
 * three buttons and put the rest in a "More" menu. Tablet/desktop: an
 * ordinary right-aligned row in the page flow.
 *
 * Use one pinned bar per page. For a save button inside one of several cards
 * (a settings page) pass `pin={false}`: on phones it becomes a full-width
 * button at the end of its card instead.
 */
export function StickyActionBar({ children, className, pin = true }: { children: ReactNode; className?: string; pin?: boolean }) {
  const { isMobile } = useDevice();
  if (!isMobile) return <div className={clsx("flex items-center justify-end gap-2", className)}>{children}</div>;
  if (!pin) return <div className={clsx("flex gap-2 [&>*]:h-11 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:justify-center", className)}>{children}</div>;
  // Rendered at the end of <body> so it never leaves a gap inside the card it
  // is declared in. The page already keeps room at the bottom on phones
  // (AppShell pads the main area), so no spacer is needed.
  return createPortal(
    <>
      <div className="glass-blur fixed inset-x-0 bottom-[var(--tabbar-h,0px)] z-fab flex gap-2 !rounded-none !border-x-0 !border-b-0 px-[max(16px,env(safe-area-inset-left))] pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] [&>*]:h-12 [&>*]:min-w-0 [&>*]:flex-1 [&>*]:justify-center">
        {children}
      </div>
    </>,
    document.body,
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
