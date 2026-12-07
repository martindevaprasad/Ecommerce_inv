import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { IconArrowRight, IconCalendarEvent, IconSearch, IconTargetArrow, IconUser } from "@tabler/icons-react";
import { api } from "@/lib/api";
import { useCan } from "@/lib/session";
import { useDebounced } from "@/lib/hooks";
import { BookingStatusBadge, LeadStatusBadge, Spinner } from "@/components/ui";
import { NAV } from "./nav";

interface SearchResult {
  customers: { id: string; name: string; email: string | null; phone: string | null }[];
  bookings: { id: string; number: string; title: string; status: string }[];
  leads: { id: string; name: string; status: string; eventType: string }[];
}

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const can = useCan();
  const inputRef = useRef<HTMLInputElement>(null);
  const term = useDebounced(q.trim(), 200);

  const { data, isFetching } = useQuery({
    queryKey: ["search", term],
    queryFn: () => api.get<{ data: SearchResult }>("/search", { q: term }).then((r) => r.data),
    enabled: open && term.length >= 2,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (open) {
      setQ("");
      setActive(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const items = useMemo(() => {
    const out: { key: string; group: string; icon: JSX.Element; label: string; sub?: string; badge?: JSX.Element; to: string }[] = [];
    if (term.length < 2) {
      NAV.flatMap((g) => g.items)
        .filter((i) => can(i.perm))
        .forEach((i) => out.push({ key: i.to, group: "Go to", icon: <i.icon size={17} />, label: i.label, to: i.to }));
      return out;
    }
    data?.customers.forEach((c) => out.push({ key: c.id, group: "Customers", icon: <IconUser size={17} />, label: c.name, sub: c.phone ?? c.email ?? "", to: `/customers/${c.id}` }));
    data?.bookings.forEach((b) => out.push({ key: b.id, group: "Bookings", icon: <IconCalendarEvent size={17} />, label: b.title, sub: b.number, badge: <BookingStatusBadge status={b.status} />, to: `/bookings/${b.id}` }));
    data?.leads.forEach((l) => out.push({ key: l.id, group: "Leads", icon: <IconTargetArrow size={17} />, label: l.name, sub: l.eventType, badge: <LeadStatusBadge status={l.status} />, to: `/leads?lead=${l.id}` }));
    return out;
  }, [term, data, can]);

  useEffect(() => setActive(0), [items.length]);

  if (!open) return null;
  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  let lastGroup = "";
  return createPortal(
    <div className="fixed inset-0 z-palette flex items-start justify-center md:px-4 md:pt-[12vh]" role="dialog" aria-modal aria-label="Search">
      <div className="absolute inset-0 animate-fade-in classic:bg-zinc-950/50 classic:backdrop-blur-[3px] teams:bg-black/40" onClick={onClose} />
      <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-surface pt-safe classic:shadow-pop animate-push-in md:block md:h-auto md:max-w-[620px] md:animate-slide-up classic:md:rounded-2xl md:border md:border-ink-200 md:pt-0 teams:shadow-dialog teams:md:rounded-xl">
        <div className="flex shrink-0 items-center gap-3 classic:border-b classic:border-ink-100 px-4 teams:border-b-2 teams:border-brand-600">
          <IconSearch size={18} className="text-ink-400" />
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "ArrowDown") (e.preventDefault(), setActive((a) => Math.min(a + 1, items.length - 1)));
              if (e.key === "ArrowUp") (e.preventDefault(), setActive((a) => Math.max(a - 1, 0)));
              if (e.key === "Enter" && items[active]) go(items[active].to);
            }}
            placeholder="Search by name, phone, booking number…"
            aria-label="Search"
            enterKeyHint="go"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="classic:h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-ink-400 teams:h-12"
          />
          {isFetching && <Spinner className="h-4 w-4 text-ink-400" />}
          <button onClick={onClose} className="tap-target -mr-1 px-1 text-[16px] text-brand-600 active:opacity-60 md:hidden">Cancel</button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain p-2 pb-[calc(env(safe-area-inset-bottom)+8px)] scrollbar-thin md:max-h-[50vh] md:pb-2">
          {items.length === 0 && term.length >= 2 && !isFetching && <p className="px-3 py-8 text-center text-sm text-ink-500">No results for “{term}”</p>}
          {items.map((it, idx) => {
            const header = it.group !== lastGroup ? ((lastGroup = it.group), <p key={`h-${it.group}`} className="eyebrow px-3 pb-1.5 pt-3">{it.group}</p>) : null;
            return (
              <div key={it.key}>
                {header}
                <button
                  onMouseEnter={() => setActive(idx)}
                  onClick={() => go(it.to)}
                  className={clsx("flex w-full items-center gap-3 classic:rounded-lg px-3 py-2 text-left transition-colors active:bg-ink-100 max-md:min-h-[52px] teams:rounded-md", idx === active ? "bg-ink-100" : "")}
                >
                  <span className={clsx("flex h-8 w-8 items-center justify-center classic:rounded-lg classic:border teams:rounded-md", idx === active ? "classic:border-brand-200 bg-brand-50 classic:text-brand-600 teams:text-brand-700" : "classic:border-ink-200 classic:bg-surface classic:text-ink-400 teams:bg-ink-100 teams:text-ink-600")}>{it.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm classic:font-medium text-ink-900 teams:font-semibold">{it.label}</span>
                    {it.sub && <span className="block truncate text-xs text-ink-500">{it.sub}</span>}
                  </span>
                  {it.badge}
                  {idx === active && <IconArrowRight size={16} className="text-brand-500" />}
                </button>
              </div>
            );
          })}
        </div>
        <div className="hidden items-center gap-4 border-t classic:border-ink-100 classic:bg-ink-50/70 px-4 py-2.5 text-[11.5px] text-ink-500 md:flex teams:border-ink-200 teams:bg-ink-50">
          <span className="flex items-center gap-1.5"><span className="kbd">↑</span><span className="kbd">↓</span> navigate</span>
          <span className="flex items-center gap-1.5"><span className="kbd">↵</span> open</span>
          <span className="flex items-center gap-1.5"><span className="kbd">esc</span> close</span>
          <span className="ml-auto">Search across customers, bookings & leads</span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
