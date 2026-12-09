/**
 * Page-by-page navigation for tables, card lists and grids.
 *
 * `usePagination` slices rows that are already loaded. For lists the server
 * hands out in chunks (cursor pagination), pass `server`: moving to a page
 * past the loaded rows asks for the next chunk, and the page count comes
 * from the server's total. `Pagination` is the footer: numbered pages and a
 * rows-per-page choice on tablet and desktop, a compact thumb-sized pager on
 * phones.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { useDevice } from "@/lib/device";
import { Spinner } from "./feedback";

export const PAGE_SIZES = [10, 25, 50, 100] as const;
const STORE = "bokeh.pageSize";

export interface ServerPaging {
  /** Rows on the server for the current filters, when known. */
  total?: number;
  hasNext?: boolean;
  loading?: boolean;
  onLoadMore: () => void;
}

function storedSize(fallback: number) {
  try {
    const n = Number(localStorage.getItem(STORE));
    return (PAGE_SIZES as readonly number[]).includes(n) ? n : fallback;
  } catch {
    return fallback;
  }
}

export interface PaginationState<T> {
  pageRows: T[];
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  /** Index of the first row on this page (0-based). */
  start: number;
  /** Waiting for the server to send rows for this page. */
  waiting: boolean;
  setPage: (p: number) => void;
  setPageSize: (n: number) => void;
}

/**
 * `resetKey`: change it (e.g. the filter string) to jump back to page 1.
 * `pageSize` is the default; the reader's choice is remembered across lists
 * (`remember={false}` for fixed-size pages such as card grids).
 */
export function usePagination<T>(rows: T[], { pageSize: initial = 25, server, resetKey, remember = true }: { pageSize?: number; server?: ServerPaging; resetKey?: unknown; remember?: boolean } = {}): PaginationState<T> {
  const [pageSize, setSize] = useState(() => (remember ? storedSize(initial) : initial));
  const [page, setPage] = useState(0);
  const total = server?.total ?? (server?.hasNext ? rows.length + 1 : rows.length);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(page, pageCount - 1);
  const start = current * pageSize;
  const needMore = !!server?.hasNext && rows.length < Math.min(total, start + pageSize);

  // Reset to the first page when the filters change.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    setPage(0);
  }, [resetKey]);

  // Ask the server for the next chunk until this page is filled.
  const load = useRef(server?.onLoadMore);
  load.current = server?.onLoadMore;
  useEffect(() => {
    if (needMore && !server?.loading) load.current?.();
  }, [needMore, server?.loading, rows.length]);

  const pageRows = useMemo(() => rows.slice(start, start + pageSize), [rows, start, pageSize]);
  return {
    pageRows,
    page: current,
    pageCount,
    pageSize,
    total,
    start,
    waiting: needMore,
    setPage: (p) => setPage(Math.max(0, Math.min(p, pageCount - 1))),
    setPageSize: (n) => {
      try {
        localStorage.setItem(STORE, String(n));
      } catch {
        /* private mode: keep it for this list only */
      }
      // Keep the first visible row on screen.
      setPage(Math.floor(start / n));
      setSize(n);
    },
  };
}

/** Page numbers with gaps: 1 … 4 5 6 … 12 */
function pageList(page: number, count: number): (number | "gap")[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i);
  const set = new Set([0, count - 1, page - 1, page, page + 1].filter((p) => p >= 0 && p < count));
  if (page <= 2) [1, 2, 3].forEach((p) => set.add(p));
  if (page >= count - 3) [count - 4, count - 3, count - 2].forEach((p) => set.add(p));
  const sorted = [...set].sort((a, b) => a - b);
  const out: (number | "gap")[] = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

const navBtn =
  "tap-target inline-flex shrink-0 items-center justify-center rounded-lg text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-900 disabled:pointer-events-none disabled:opacity-35";

export function Pagination<T>({ state, noun = "rows", className, sizes = true }: { state: PaginationState<T>; noun?: string; className?: string; sizes?: boolean }) {
  const { isMobile } = useDevice();
  const { page, pageCount, pageSize, total, start, pageRows, waiting, setPage, setPageSize } = state;
  if (total <= PAGE_SIZES[0] && pageCount <= 1) {
    // Short list: just say how many there are.
    return total ? <div className={clsx("border-t border-ink-100 px-4 py-2.5 text-[12.5px] text-ink-500", className)}>{total} {noun}</div> : null;
  }
  const from = total ? start + 1 : 0;
  const to = start + pageRows.length;
  const range = (
    <span className="tabular-nums">
      <strong className="font-medium text-ink-800">{from}–{waiting ? "…" : to}</strong> of {total}
      <span className="max-sm:hidden"> {noun}</span>
    </span>
  );

  if (isMobile) {
    return (
      <nav aria-label="Pages" className={clsx("flex items-center justify-between gap-3 border-t border-ink-100 px-4 py-2.5 text-[13px] text-ink-500", className)}>
        {range}
        <div className="flex items-center gap-1">
          <button type="button" className={clsx(navBtn, "h-10 w-10")} onClick={() => setPage(page - 1)} disabled={page === 0} aria-label="Previous page">
            <IconChevronLeft size={19} />
          </button>
          <span className="min-w-[56px] text-center tabular-nums text-ink-700" aria-live="polite">
            {waiting ? <Spinner className="mx-auto h-4 w-4" /> : `${page + 1} / ${pageCount}`}
          </span>
          <button type="button" className={clsx(navBtn, "h-10 w-10")} onClick={() => setPage(page + 1)} disabled={page >= pageCount - 1} aria-label="Next page">
            <IconChevronRight size={19} />
          </button>
        </div>
      </nav>
    );
  }

  return (
    <nav aria-label="Pages" className={clsx("flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ink-100 bg-ink-50/40 px-4 py-2 text-[12.5px] text-ink-500", className)}>
      {range}
      {waiting && <Spinner className="h-3.5 w-3.5" />}
      {sizes && (
        <label className="flex items-center gap-1.5 max-lg:hidden">
          Rows
          <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="h-7 rounded-md border border-ink-200 bg-surface px-1.5 text-[12.5px] text-ink-800 outline-none focus:border-brand-400">
            {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      )}
      <div className="ml-auto flex items-center gap-0.5">
        <button type="button" className={clsx(navBtn, "h-8 w-8")} onClick={() => setPage(page - 1)} disabled={page === 0} aria-label="Previous page">
          <IconChevronLeft size={16} />
        </button>
        {pageList(page, pageCount).map((p, i) =>
          p === "gap" ? (
            <span key={`g${i}`} className="w-6 text-center text-ink-400">…</span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => setPage(p)}
              aria-current={p === page ? "page" : undefined}
              className={clsx("tap-target h-8 min-w-[32px] rounded-lg px-2 tabular-nums transition-colors", p === page ? "bg-ink-900 font-semibold text-ink-50 teams:bg-brand-600 teams:text-white" : "text-ink-600 hover:bg-ink-100 hover:text-ink-900")}
            >
              {p + 1}
            </button>
          ),
        )}
        <button type="button" className={clsx(navBtn, "h-8 w-8")} onClick={() => setPage(page + 1)} disabled={page >= pageCount - 1} aria-label="Next page">
          <IconChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}
