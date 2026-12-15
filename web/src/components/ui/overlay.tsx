import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import clsx from "clsx";
import { useUiStyle } from "@/lib/store";
import { IconAlertTriangle, IconCheck, IconInfoCircle, IconX } from "@tabler/icons-react";
import { useToasts } from "@/lib/store";
import { useDevice } from "@/lib/device";

// ─── Overlay plumbing: stacking, Esc, scroll lock, focus trap ──────────────

const stack: number[] = [];
let seq = 0;
let locks = 0;

/** Registers an open overlay: Esc closes only the top-most one, and page
 *  scroll is locked while any overlay is open. */
function useOverlay(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const id = ++seq;
    stack.push(id);
    if (locks++ === 0) {
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
    }
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape" && stack[stack.length - 1] === id) closeRef.current();
    };
    window.addEventListener("keydown", h);
    return () => {
      window.removeEventListener("keydown", h);
      stack.splice(stack.indexOf(id), 1);
      if (--locks === 0) {
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
      }
    };
  }, [open]);
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Keeps Tab inside the dialog and hands focus back to the trigger on close. */
function useFocusTrap(ref: RefObject<HTMLElement>, active: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    const previous = document.activeElement as HTMLElement | null;
    // Leave an autoFocus field alone; otherwise focus the dialog itself (not
    // its first input, which would pop the phone keyboard uninvited).
    if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((x) => x.offsetParent !== null);
      if (!items.length) return e.preventDefault();
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === el)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    el.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("keydown", onKey);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [active, ref]);
}

/**
 * Drag a sheet down to dismiss it (attach to the handle / header only, so it
 * never fights with content scrolling). Optional expand/collapse steps.
 */
function useSheetDrag(panel: RefObject<HTMLElement>, onDismiss: () => void, steps?: { expand?: () => void; collapse?: () => boolean }) {
  const start = useRef<{ y: number; t: number } | null>(null);
  const delta = useRef(0);
  const onPointerDown = (e: ReactPointerEvent) => {
    if ((e.pointerType === "mouse" && e.button !== 0) || (e.target as HTMLElement).closest("button,a,input,select,textarea")) return;
    start.current = { y: e.clientY, t: performance.now() };
    delta.current = 0;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (panel.current) panel.current.style.transition = "none";
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (!start.current || !panel.current) return;
    const d = e.clientY - start.current.y;
    delta.current = d;
    panel.current.style.transform = `translateY(${d > 0 ? d : d / 4}px)`;
  };
  const end = () => {
    const p = panel.current;
    if (!start.current || !p) return;
    const d = delta.current;
    const velocity = d / Math.max(1, performance.now() - start.current.t);
    start.current = null;
    p.style.transition = "transform .26s cubic-bezier(.2,.9,.25,1)";
    p.style.transform = "";
    if (d < -60 && steps?.expand) return steps.expand();
    if (d > 110 || (d > 30 && velocity > 0.6)) {
      if (steps?.collapse?.()) return;
      p.style.transform = "translateY(100%)";
      setTimeout(onDismiss, 180);
    }
  };
  return { onPointerDown, onPointerMove, onPointerUp: end, onPointerCancel: end, style: { touchAction: "none" } as CSSProperties };
}

const Backdrop = ({ onClick }: { onClick: () => void }) => <div className="absolute inset-0 animate-fade-in classic:bg-zinc-950/50 classic:backdrop-blur-[3px] teams:bg-black/40" onClick={onClick} aria-hidden />;

const DragHandle = () => <div className="mx-auto mb-1 mt-2.5 h-[5px] w-10 shrink-0 rounded-full bg-ink-300/80" aria-hidden />;

const CloseButton = ({ onClick }: { onClick: () => void }) => (
  <button onClick={onClick} className="tap-target classic:rounded-lg p-1.5 classic:text-ink-400 transition hover:bg-ink-100 classic:hover:text-ink-700 classic:active:bg-ink-100 teams:rounded-md teams:text-ink-600 teams:hover:text-ink-900 teams:active:bg-ink-200" aria-label="Close">
    <IconX size={17} />
  </button>
);

/** Phone footers: equal-width, thumb-sized buttons above the home indicator. */
const footerClass =
  "flex justify-end gap-2 border-t border-ink-100 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] md:px-7 md:py-4 max-md:[&>*]:h-12 max-md:[&>*]:flex-1 max-md:[&>*]:justify-center";

// ─── Modal ─────────────────────────────────────────────────────────────────

/**
 * Centered dialog on tablet/desktop. On phones: a bottom sheet (drag the
 * handle down to dismiss), or a full-screen page for `size="lg" | "xl"`.
 */
export function Modal({ open, onClose, title, description, children, footer, size = "md", icon }: { open: boolean; onClose: () => void; title: ReactNode; description?: ReactNode; children: ReactNode; footer?: ReactNode; size?: "sm" | "md" | "lg" | "xl"; icon?: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const { isMobile } = useDevice();
  useOverlay(open, onClose);
  useFocusTrap(panel, open);
  const drag = useSheetDrag(panel, onClose);
  if (!open) return null;
  const w = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-2xl", xl: "max-w-4xl" }[size];
  const fullScreen = isMobile && (size === "lg" || size === "xl");
  const sheet = isMobile && !fullScreen;
  return createPortal(
    <div className="fixed inset-0 z-modal flex items-end justify-center md:items-center md:p-6">
      <Backdrop onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal
        aria-label={typeof title === "string" ? title : undefined}
        tabIndex={-1}
        className={clsx(
          "relative flex w-full flex-col overflow-hidden classic:border-ink-200/70 bg-surface classic:shadow-pop outline-none md:max-h-[92vh] md:animate-slide-up classic:md:rounded-[28px] md:border teams:border-ink-200 teams:shadow-dialog teams:md:rounded-xl",
          fullScreen ? "h-dvh animate-push-in" : "max-h-[92dvh] animate-sheet-up classic:rounded-t-[28px] border-t teams:rounded-t-3xl",
          w,
        )}
      >
        {sheet && (
          <div {...drag} className="shrink-0 cursor-grab">
            <DragHandle />
          </div>
        )}
        <header
          {...(sheet ? drag : {})}
          className={clsx(
            "flex shrink-0 items-start gap-3.5 px-5 pb-3 md:px-7 md:pb-4 md:pt-6",
            fullScreen ? "border-b border-ink-100 pt-[calc(env(safe-area-inset-top)+12px)]" : "pt-2",
          )}
        >
          {icon && <span className="flex h-10 w-10 shrink-0 items-center justify-center classic:rounded-full classic:border classic:border-ink-200 classic:bg-ink-50 classic:text-brand-600 [&>svg]:h-5 [&>svg]:w-5 teams:rounded-md teams:bg-brand-50 teams:text-brand-700">{icon}</span>}
          <div className="min-w-0 flex-1">
            <h2 className="classic:text-[19px] classic:font-medium teams:text-[20px] teams:font-semibold teams:leading-snug">{title}</h2>
            {description && <p className="mt-0.5 text-[13px] text-ink-500">{description}</p>}
          </div>
          <CloseButton onClick={onClose} />
        </header>
        <div className={clsx("flex-1 overflow-y-auto overscroll-contain px-5 pb-6 scrollbar-thin md:px-7", fullScreen && "pt-4 md:pt-0")}>{children}</div>
        {footer && <footer className={clsx(footerClass, "classic:md:rounded-b-[28px]")}>{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

// ─── Drawer ────────────────────────────────────────────────────────────────

/** Side panel on tablet/desktop; a full-screen pushed page on phones. */
export function Drawer({ open, onClose, title, subtitle, children, footer, width = "max-w-xl" }: { open: boolean; onClose: () => void; title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; width?: string }) {
  const panel = useRef<HTMLElement>(null);
  useOverlay(open, onClose);
  useFocusTrap(panel, open);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-modal">
      <Backdrop onClick={onClose} />
      <aside
        ref={panel}
        role="dialog"
        aria-modal
        aria-label={typeof title === "string" ? title : undefined}
        tabIndex={-1}
        className={clsx("absolute inset-y-0 right-0 flex w-full animate-slide-in-right flex-col border-l classic:border-ink-200/70 bg-surface classic:shadow-pop outline-none classic:md:inset-y-3 classic:md:right-3 classic:md:rounded-[28px] classic:md:border teams:border-ink-200 teams:shadow-dialog", width)}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-ink-100 px-5 pb-4 pt-[calc(env(safe-area-inset-top)+16px)] md:px-7 md:py-5">
          <div className="min-w-0">
            <h2 className="truncate text-[21px] font-medium">{title}</h2>
            {subtitle && <div className="mt-1 text-[13px] text-ink-500">{subtitle}</div>}
          </div>
          <CloseButton onClick={onClose} />
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain scrollbar-thin">{children}</div>
        {footer && <footer className={clsx(footerClass, "classic:md:rounded-b-[28px]")}>{footer}</footer>}
      </aside>
    </div>,
    document.body,
  );
}

// ─── Bottom sheet & action sheet ───────────────────────────────────────────

/**
 * Native-style bottom sheet: drag handle, swipe down to dismiss, backdrop,
 * focus trap. `expandable` starts at ~55% height and drags up to ~92%.
 * Centered card on tablet/desktop.
 */
export function BottomSheet({ open, onClose, title, description, children, footer, expandable, ariaLabel, bodyClassName }: {
  open: boolean; onClose: () => void; title?: ReactNode; description?: ReactNode; children: ReactNode; footer?: ReactNode;
  expandable?: boolean; ariaLabel?: string; bodyClassName?: string;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  useOverlay(open, onClose);
  useFocusTrap(panel, open);
  useEffect(() => {
    if (!open) setFull(false);
  }, [open]);
  const drag = useSheetDrag(panel, onClose, expandable ? { expand: () => setFull(true), collapse: () => (full ? (setFull(false), true) : false) } : undefined);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-sheet flex items-end justify-center md:items-center md:p-6">
      <Backdrop onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal
        aria-label={ariaLabel ?? (typeof title === "string" ? title : undefined)}
        tabIndex={-1}
        style={expandable ? { height: full ? "92dvh" : "55dvh" } : undefined}
        className="relative flex max-h-[92dvh] w-full animate-sheet-up flex-col overflow-hidden classic:rounded-t-[28px] border-t classic:border-ink-200/70 bg-surface classic:shadow-pop outline-none transition-[height] duration-300 md:max-w-lg md:animate-slide-up classic:md:rounded-[28px] md:border teams:rounded-t-3xl teams:border-ink-200 teams:shadow-dialog teams:md:rounded-xl"
      >
        <div {...drag} className="shrink-0 cursor-grab pb-1">
          <DragHandle />
          {title && (
            <div className="flex items-start gap-3 px-5 pb-2 pt-1.5">
              <div className="min-w-0 flex-1">
                <h2 className="text-[18px] font-semibold">{title}</h2>
                {description && <p className="mt-0.5 text-[13px] text-ink-500">{description}</p>}
              </div>
              <CloseButton onClick={onClose} />
            </div>
          )}
        </div>
        <div className={clsx("flex-1 overflow-y-auto overscroll-contain scrollbar-thin", bodyClassName ?? "px-2 pb-[calc(env(safe-area-inset-bottom)+12px)]")}>{children}</div>
        {footer && <footer className={clsx(footerClass, "classic:md:rounded-b-[28px]")}>{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

export interface SheetAction {
  label: ReactNode;
  icon?: ReactNode;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}

/** iOS-style action list with a separate Cancel button; replaces "…" menus. */
export function ActionSheet({ open, onClose, title, actions }: { open: boolean; onClose: () => void; title?: ReactNode; actions: SheetAction[] }) {
  const panel = useRef<HTMLDivElement>(null);
  useOverlay(open, onClose);
  useFocusTrap(panel, open);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-sheet flex items-end justify-center md:items-center">
      <Backdrop onClick={onClose} />
      <div ref={panel} role="dialog" aria-modal aria-label={typeof title === "string" ? title : "Actions"} tabIndex={-1} className="relative w-full max-w-md animate-sheet-up space-y-2 px-2 pb-[calc(env(safe-area-inset-bottom)+8px)] outline-none md:animate-slide-up">
        <div className="overflow-hidden classic:rounded-[18px] classic:bg-surface/95 shadow-pop classic:backdrop-blur-xl teams:rounded-xl teams:bg-surface">
          {title && <p className="border-b border-ink-100 px-4 py-3 text-center text-[13px] text-ink-500">{title}</p>}
          {actions.map((a, i) => (
            <button
              key={i}
              disabled={a.disabled}
              onClick={() => (onClose(), a.onClick())}
              className={clsx(
                "flex min-h-[56px] w-full items-center justify-center gap-2 border-ink-100 px-4 text-[17px] transition active:bg-ink-100 disabled:opacity-40 [&:not(:first-child)]:border-t",
                a.danger ? "text-rose-600" : "text-brand-600",
              )}
            >
              {a.icon}
              {a.label}
            </button>
          ))}
        </div>
        <button onClick={onClose} className="flex min-h-[56px] w-full items-center justify-center classic:rounded-[18px] bg-surface text-[17px] font-semibold text-ink-900 shadow-pop transition active:bg-ink-100 teams:rounded-xl">
          Cancel
        </button>
      </div>
    </div>,
    document.body,
  );
}

// ─── Menu ──────────────────────────────────────────────────────────────────

/** Click-to-open popover menu. On phones it opens as a bottom sheet. */
export function Menu({ trigger, children, align = "left", className, title }: { trigger: (open: boolean) => ReactNode; children: (close: () => void) => ReactNode; align?: "left" | "right"; className?: string; title?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { isMobile } = useDevice();
  const close = () => setOpen(false);
  useEffect(() => {
    if (!open || isMobile) return;
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", k);
    };
  }, [open, isMobile]);
  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen((o) => !o)}>{trigger(open)}</div>
      {isMobile ? (
        <BottomSheet open={open} onClose={close} title={title} ariaLabel={title ?? "Menu"}>
          {children(close)}
        </BottomSheet>
      ) : (
        open && (
          <div className={clsx("absolute z-40 mt-2 min-w-[232px] max-w-[calc(100vw-1.5rem)] animate-slide-up classic:rounded-2xl border classic:border-ink-200/80 classic:bg-surface/95 classic:p-1.5 shadow-pop classic:backdrop-blur-xl teams:rounded-md teams:border-ink-200 teams:bg-surface teams:p-1", align === "right" ? "right-0 origin-top-right" : "left-0 origin-top-left", className)}>
            {children(close)}
          </div>
        )
      )}
    </div>
  );
}

export function MenuItem({ children, onClick, active, icon, danger, shortcut }: { children: ReactNode; onClick?: () => void; active?: boolean; icon?: ReactNode; danger?: boolean; shortcut?: string }) {
  return (
    <button
      onClick={onClick}
      data-ripple
      className={clsx(
        "group flex w-full items-center gap-2.5 classic:rounded-xl px-2.5 classic:py-2 text-left classic:text-[13px] transition max-md:min-h-[50px] max-md:gap-3.5 max-md:px-3 max-md:text-[15px] teams:rounded teams:py-1.5 teams:text-[14px]",
        danger ? "text-rose-600 hover:bg-rose-50 active:bg-rose-50" : "text-ink-700 hover:bg-ink-100 hover:text-ink-900 active:bg-ink-100",
        active && "bg-brand-50 font-medium text-brand-700 hover:bg-brand-50",
      )}
    >
      {icon && <span className={clsx("flex min-w-4 shrink-0 justify-center max-md:min-w-5", danger ? "text-rose-500" : "text-ink-400 group-hover:text-ink-600")}>{icon}</span>}
      <span className="min-w-0 flex-1">{children}</span>
      {shortcut && <span className="kbd max-md:hidden">{shortcut}</span>}
      {active && <IconCheck size={15} className="text-brand-600" />}
    </button>
  );
}

export const MenuLabel = ({ children }: { children: ReactNode }) => <p className="eyebrow px-2.5 pb-1 pt-2 max-md:px-3">{children}</p>;
export const MenuSeparator = () => <div className="-mx-1.5 my-1.5 border-t border-ink-100 max-md:mx-1" />;

// ─── Toasts ────────────────────────────────────────────────────────────────

/** Bottom-right on tablet/desktop; full width above the tab bar on phones. */
export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-[calc(var(--tabbar-h,0px)+12px)] z-toast flex flex-col gap-2 md:inset-x-auto md:bottom-5 md:right-5 md:w-[380px] md:max-w-[calc(100vw-2.5rem)]"
    >
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto flex animate-slide-up items-start gap-3 classic:rounded-2xl border classic:border-ink-200/80 classic:bg-surface/95 classic:p-4 shadow-pop classic:backdrop-blur-xl teams:rounded-md teams:border-ink-200 teams:bg-surface teams:p-3">
          <span className={clsx("mt-px flex h-6 w-6 shrink-0 items-center justify-center rounded-full", t.tone === "success" ? "bg-emerald-50 text-emerald-600" : t.tone === "error" ? "bg-rose-50 text-rose-600" : "bg-sky-50 text-sky-600")}>
            {t.tone === "success" ? <IconCheck size={14} stroke={2.5} /> : t.tone === "error" ? <IconAlertTriangle size={14} /> : <IconInfoCircle size={14} />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold text-ink-900">{t.title}</p>
            {t.description && <p className="mt-0.5 text-[12.5px] text-ink-500">{t.description}</p>}
          </div>
          <button onClick={() => dismiss(t.id)} className="tap-target rounded p-0.5 text-ink-400 hover:bg-ink-100 hover:text-ink-700" aria-label="Dismiss">
            <IconX size={15} />
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}

// ─── Tabs & tooltip ────────────────────────────────────────────────────────

type TabsProps<T extends string> = { value: T; onChange: (v: T) => void; tabs: { value: T; label: ReactNode; count?: number }[] };

/** Tabs. Classic style: pills (a segmented control on phones for up to 3
 *  tabs). Teams style: underline tabs with a brand bar. */
export function Tabs<T extends string>(props: TabsProps<T>) {
  return useUiStyle() === "teams" ? <UnderlineTabs {...props} /> : <PillTabs {...props} />;
}

function PillTabs<T extends string>({ value, onChange, tabs }: TabsProps<T>) {
  const seg = tabs.length <= 3;
  return (
    <div
      role="tablist"
      className={clsx(
        "flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin",
        seg ? "max-md:gap-0.5 max-md:rounded-full max-md:border max-md:border-ink-200/80 max-md:bg-ink-100/70 max-md:p-1" : "max-md:no-scrollbar max-md:-mx-4 max-md:px-4",
      )}
    >
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={clsx(
            "flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[13px] font-medium transition active:scale-[0.97]",
            value === t.value ? "bg-ink-900 text-ink-50 shadow-[0_6px_14px_-6px_rgb(var(--ink-900)/0.5)]" : "glass text-ink-600 hover:text-ink-900",
            seg && "max-md:h-9 max-md:flex-1 max-md:justify-center max-md:px-2",
            seg && value !== t.value && "max-md:border-transparent max-md:bg-transparent",
          )}
        >
          {t.label}
          {t.count != null && <span className={clsx("rounded-full px-1.5 text-[10.5px] tabular-nums", value === t.value ? "bg-white/20" : "bg-ink-100 text-ink-500")}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

function UnderlineTabs<T extends string>({ value, onChange, tabs }: TabsProps<T>) {
  const seg = tabs.length <= 3;
  return (
    <div role="tablist" className={clsx("no-scrollbar flex gap-1 overflow-x-auto border-b border-ink-200", !seg && "max-md:-mx-4 max-md:px-4")}>
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={clsx(
            "relative flex h-10 shrink-0 items-center gap-2 whitespace-nowrap px-3 text-[14px] transition-colors max-md:h-11",
            "after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-full after:transition-colors",
            value === t.value ? "font-semibold text-ink-900 after:bg-brand-600" : "text-ink-600 hover:text-ink-900 hover:after:bg-ink-300",
            seg && "max-md:flex-1 max-md:justify-center",
          )}
        >
          {t.label}
          {t.count != null && <span className={clsx("rounded px-1.5 text-[11px] font-semibold tabular-nums", value === t.value ? "bg-brand-50 text-brand-700" : "bg-ink-100 text-ink-600")}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Hover tooltip for icon buttons (not shown on touch screens). */
export function Tooltip({ label, children, side = "bottom" }: { label: string; children: ReactNode; side?: "bottom" | "right" }) {
  return (
    <span className="group/tt relative inline-flex">
      {children}
      <span
        className={clsx(
          "pointer-events-none absolute z-50 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-[11.5px] font-medium text-white opacity-0 shadow-pop transition-opacity delay-300 group-hover/tt:opacity-100 touch:hidden max-md:hidden",
          side === "bottom" ? "left-1/2 top-full mt-2 -translate-x-1/2" : "left-full top-1/2 ml-3 -translate-y-1/2",
        )}
      >
        {label}
      </span>
    </span>
  );
}
