import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { IconAlertTriangle, IconCheck, IconInfoCircle, IconX } from "@tabler/icons-react";
import { useToasts } from "@/lib/store";

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", h);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
}

const Backdrop = ({ onClick }: { onClick: () => void }) => <div className="absolute inset-0 animate-fade-in bg-zinc-950/50 backdrop-blur-[3px]" onClick={onClick} />;

const CloseButton = ({ onClick }: { onClick: () => void }) => (
  <button onClick={onClick} className="rounded-lg p-1.5 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700" aria-label="Close">
    <IconX size={17} />
  </button>
);

export function Modal({ open, onClose, title, description, children, footer, size = "md", icon }: { open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; children: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg" | "xl"; icon?: ReactNode }) {
  useEscape(open, onClose);
  if (!open) return null;
  const w = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" }[size];
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <Backdrop onClick={onClose} />
      <div role="dialog" aria-modal className={clsx("relative flex max-h-[92vh] w-full animate-slide-up flex-col overflow-hidden rounded-t-[28px] border border-ink-200/70 bg-surface shadow-pop sm:rounded-[28px]", w)}>
        <header className="flex items-start gap-3.5 px-7 pb-4 pt-6">
          {icon && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-ink-200 bg-ink-50 text-brand-600 [&>svg]:h-5 [&>svg]:w-5">{icon}</span>}
          <div className="min-w-0 flex-1">
            <h2 className="text-[19px] font-medium">{title}</h2>
            {description && <p className="mt-0.5 text-[13px] text-ink-500">{description}</p>}
          </div>
          <CloseButton onClick={onClose} />
        </header>
        <div className="flex-1 overflow-y-auto px-7 pb-6 scrollbar-thin">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-ink-100 px-7 py-4">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

export function Drawer({ open, onClose, title, subtitle, children, footer, width = "max-w-xl" }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; width?: string }) {
  useEscape(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50">
      <Backdrop onClick={onClose} />
      <aside className={clsx("absolute inset-y-0 right-0 flex w-full animate-slide-in-right flex-col border-l border-ink-200/70 bg-surface shadow-pop sm:inset-y-3 sm:right-3 sm:rounded-[28px] sm:border", width)}>
        <header className="flex items-start justify-between gap-4 border-b border-ink-100 px-7 py-5">
          <div className="min-w-0">
            <h2 className="truncate text-[21px] font-medium">{title}</h2>
            {subtitle && <div className="mt-1 text-[13px] text-ink-500">{subtitle}</div>}
          </div>
          <CloseButton onClick={onClose} />
        </header>
        <div className="flex-1 overflow-y-auto scrollbar-thin">{children}</div>
        {footer && <footer className="flex justify-end gap-2 border-t border-ink-100 px-7 py-4 sm:rounded-b-[28px]">{footer}</footer>}
      </aside>
    </div>,
    document.body,
  );
}

/** Click-to-open popover menu. */
export function Menu({ trigger, children, align = "left", className }: { trigger: (open: boolean) => ReactNode; children: (close: () => void) => ReactNode; align?: "left" | "right"; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen((o) => !o)}>{trigger(open)}</div>
      {open && (
        <div className={clsx("absolute z-40 mt-2 min-w-[232px] animate-slide-up rounded-2xl border border-ink-200/80 bg-surface/95 p-1.5 shadow-pop backdrop-blur-xl", align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left", className)}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ children, onClick, active, icon, danger, shortcut }: { children: ReactNode; onClick?: () => void; active?: boolean; icon?: ReactNode; danger?: boolean; shortcut?: string }) {
  return (
    <button
      onClick={onClick}
      className={clsx(
        "group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] transition",
        danger ? "text-rose-600 hover:bg-rose-50" : "text-ink-700 hover:bg-ink-100 hover:text-ink-900",
        active && "bg-brand-50 font-medium text-brand-700 hover:bg-brand-50",
      )}
    >
      {icon && <span className={clsx("flex w-4 justify-center", danger ? "text-rose-500" : "text-ink-400 group-hover:text-ink-600")}>{icon}</span>}
      <span className="min-w-0 flex-1">{children}</span>
      {shortcut && <span className="kbd">{shortcut}</span>}
      {active && <IconCheck size={15} className="text-brand-600" />}
    </button>
  );
}

export const MenuLabel = ({ children }: { children: ReactNode }) => <p className="eyebrow px-2.5 pb-1 pt-2">{children}</p>;
export const MenuSeparator = () => <div className="-mx-1.5 my-1.5 border-t border-ink-100" />;

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return createPortal(
    <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-[380px] max-w-[calc(100vw-2.5rem)] flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto flex animate-slide-up items-start gap-3 rounded-2xl border border-ink-200/80 bg-surface/95 p-4 shadow-pop backdrop-blur-xl">
          <span className={clsx("mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full", t.tone === "success" ? "bg-emerald-50 text-emerald-600" : t.tone === "error" ? "bg-rose-50 text-rose-600" : "bg-sky-50 text-sky-600")}>
            {t.tone === "success" ? <IconCheck size={14} stroke={2.5} /> : t.tone === "error" ? <IconAlertTriangle size={14} /> : <IconInfoCircle size={14} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-ink-900">{t.title}</p>
            {t.description && <p className="mt-0.5 text-[12.5px] text-ink-500">{t.description}</p>}
          </div>
          <button onClick={() => dismiss(t.id)} className="rounded p-0.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700" aria-label="Dismiss">
            <IconX size={15} />
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { value: T; label: ReactNode; count?: number }[] }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
      {tabs.map((t) => (
        <button
          key={t.value}
          onClick={() => onChange(t.value)}
          className={clsx(
            "flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[13px] font-medium transition",
            value === t.value ? "bg-ink-900 text-ink-50 shadow-[0_6px_14px_-6px_rgb(var(--ink-900)/0.5)]" : "glass text-ink-600 hover:text-ink-900",
          )}
        >
          {t.label}
          {t.count != null && <span className={clsx("rounded-full px-1.5 text-[10.5px] tabular-nums", value === t.value ? "bg-white/20" : "bg-ink-100 text-ink-500")}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Hover tooltip for icon buttons. */
export function Tooltip({ label, children, side = "bottom" }: { label: string; children: ReactNode; side?: "bottom" | "right" }) {
  return (
    <span className="group/tt relative inline-flex">
      {children}
      <span
        className={clsx(
          "pointer-events-none absolute z-50 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-[11.5px] font-medium text-white opacity-0 shadow-pop transition-opacity delay-300 group-hover/tt:opacity-100",
          side === "bottom" ? "left-1/2 top-full mt-2 -translate-x-1/2" : "left-full top-1/2 ml-3 -translate-y-1/2",
        )}
      >
        {label}
      </span>
    </span>
  );
}
