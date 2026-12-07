import { Children, forwardRef, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import clsx from "clsx";
import { IconCheck, IconChevronDown, IconSearch, IconX } from "@tabler/icons-react";
import { useDevice } from "@/lib/device";
import { BottomSheet } from "./overlay";

export function Field({ label, error, hint, children, className, required }: { label?: string; error?: string; hint?: string; children: ReactNode; className?: string; required?: boolean }) {
  return (
    <div className={className}>
      {label && (
        <label className="label">
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      {children}
      {error ? <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p> : hint ? <p className="mt-1.5 text-xs text-ink-500">{hint}</p> : null}
    </div>
  );
}

/** Mobile keyboard defaults per input type (any explicit prop wins). */
const TYPE_DEFAULTS: Record<string, InputHTMLAttributes<HTMLInputElement>> = {
  number: { inputMode: "decimal" },
  tel: { inputMode: "tel", autoComplete: "tel" },
  email: { inputMode: "email", autoCapitalize: "off", autoCorrect: "off", spellCheck: false },
  url: { inputMode: "url", autoCapitalize: "off", autoCorrect: "off", spellCheck: false },
};

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(function Input({ className, invalid, ...rest }, ref) {
  return <input ref={ref} aria-invalid={invalid || undefined} {...TYPE_DEFAULTS[rest.type ?? ""]} className={clsx("input", invalid && "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15", className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={clsx("input min-h-[88px] resize-y", className)} {...rest} />;
});

/**
 * Native select. On phones, lists with more than 6 options open a bottom
 * sheet picker instead (searchable past 15). The real <select> stays in the
 * DOM as the source of truth, so register()/value/onChange work unchanged.
 */
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  const { isMobile } = useDevice();
  const inner = useRef<HTMLSelectElement | null>(null);
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const usePicker = isMobile && Children.toArray(children).length > 6;
  const setRefs = (el: HTMLSelectElement | null) => {
    inner.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };
  // Mirror the selected text for the picker button's accessible name.
  useLayoutEffect(() => {
    if (usePicker) setLabel(inner.current?.selectedOptions[0]?.text ?? "");
  });
  return (
    <div className="relative">
      <select ref={setRefs} className={clsx("input cursor-pointer appearance-none pr-9", className)} {...rest} tabIndex={usePicker ? -1 : rest.tabIndex} aria-hidden={usePicker || undefined}>
        {children}
      </select>
      <IconChevronDown size={15} className="pointer-events-none absolute classic:right-3.5 top-1/2 -translate-y-1/2 classic:text-ink-400 teams:right-2.5 teams:text-ink-500" />
      {usePicker && (
        <>
          <button type="button" disabled={rest.disabled} onClick={() => setOpen(true)} className="absolute inset-0 classic:rounded-2xl disabled:cursor-not-allowed teams:rounded-md" aria-haspopup="listbox" aria-label={label || "Choose"} />
          {open && inner.current && <SelectSheet select={inner.current} onClose={() => setOpen(false)} onPicked={setLabel} />}
        </>
      )}
    </div>
  );
});

const nativeSelectValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;

function SelectSheet({ select, onClose, onPicked }: { select: HTMLSelectElement; onClose: () => void; onPicked: (label: string) => void }) {
  const options = [...select.options].map((o) => ({ value: o.value, label: o.text, disabled: o.disabled }));
  const [q, setQ] = useState("");
  const searchable = options.length > 15;
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : options;
  const pick = (o: (typeof options)[number]) => {
    // Set through the native setter and fire a real change event, so
    // React's onChange and react-hook-form both see it.
    nativeSelectValue.call(select, o.value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
    onPicked(o.label);
    onClose();
  };
  return (
    <BottomSheet open onClose={onClose} ariaLabel="Choose an option" expandable={options.length > 8}>
      {searchable && (
        <div className="sticky top-0 z-10 bg-surface px-2 pb-2">
          <SearchInput value={q} onChange={setQ} placeholder="Search…" />
        </div>
      )}
      <ul role="listbox" className="px-1">
        {shown.map((o) => {
          const selected = o.value === select.value;
          return (
            <li key={o.value} role="option" aria-selected={selected}>
              <button type="button" disabled={o.disabled} onClick={() => pick(o)} className={clsx("flex classic:min-h-[50px] w-full items-center gap-3 classic:rounded-xl px-3 text-left text-[15px] transition active:bg-ink-100 disabled:opacity-40 teams:min-h-[48px] teams:rounded-md", selected ? "font-semibold text-brand-700" : "text-ink-800")}>
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {selected && <IconCheck size={18} className="shrink-0 text-brand-600" />}
              </button>
            </li>
          );
        })}
        {!shown.length && <li className="px-3 py-8 text-center text-[14px] text-ink-500">No matches</li>}
      </ul>
    </BottomSheet>
  );
}

/** Pill search field. */
export function SearchInput({ value, onChange, placeholder = "Search…", className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={clsx("relative", className)}>
      <IconSearch size={16} className="pointer-events-none absolute classic:left-3.5 top-1/2 -translate-y-1/2 classic:text-ink-400 teams:left-2.5 teams:text-ink-500" />
      <input
        className="input classic:rounded-full classic:pl-10 classic:pr-9 teams:pl-8 teams:pr-8"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        enterKeyHint="search"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      />
      {value && (
        <button type="button" onClick={() => onChange("")} className="tap-target absolute classic:right-2.5 top-1/2 -translate-y-1/2 classic:rounded-full p-1 text-ink-400 hover:bg-ink-100 hover:text-ink-700 teams:right-1.5 teams:rounded" aria-label="Clear">
          <IconX size={13} />
        </button>
      )}
    </div>
  );
}

/** Pill segmented control — the standard filter pattern across list pages.
 *  Full width on phones (scrolls sideways if the options don't fit). */
export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode; count?: number }[]; className?: string }) {
  return (
    <div role="radiogroup" className={clsx("inline-flex classic:h-10 items-center classic:gap-0.5 classic:rounded-full classic:border classic:border-ink-200/80 classic:bg-ink-100/70 classic:p-1 max-md:no-scrollbar max-md:flex classic:max-md:h-11 max-md:w-full max-md:overflow-x-auto teams:h-8 teams:gap-1.5 teams:max-md:h-9", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            "flex h-full items-center gap-1.5 whitespace-nowrap rounded-full classic:px-3.5 classic:text-[12.5px] classic:font-medium classic:transition-all classic:active:scale-[0.97] classic:max-md:flex-1 max-md:justify-center classic:max-md:px-3 classic:max-md:text-[13px] teams:border teams:px-3 teams:text-[13px] teams:transition-colors teams:max-md:px-3.5 teams:max-md:text-[14px]",
            value === o.value ? "classic:bg-surface classic:text-ink-900 classic:shadow-[0_1px_3px_rgb(0_0_0/0.08)] classic:dark:bg-white/10 teams:border-brand-300 teams:bg-brand-50 teams:font-semibold teams:text-brand-700" : "classic:text-ink-500 classic:hover:text-ink-800 teams:border-ink-300 teams:bg-surface teams:text-ink-700 teams:hover:bg-ink-50 teams:hover:text-ink-900",
          )}
        >
          {o.label}
          {o.count != null && <span className={clsx("min-w-[20px] rounded-full px-1.5 text-center text-[10.5px] tabular-nums", value === o.value ? "classic:bg-ink-900 classic:text-ink-50 teams:bg-brand-600 teams:text-white" : "classic:bg-ink-200/70 classic:text-ink-500 teams:bg-ink-100 teams:text-ink-600")}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Horizontal bar of filters + actions above a data table. */
export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={clsx("mb-4 flex flex-wrap items-center gap-2", className)}>{children}</div>;
}
