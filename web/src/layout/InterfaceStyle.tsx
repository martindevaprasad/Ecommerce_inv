import clsx from "clsx";
import { useWorkspace } from "@/lib/store";
import { UI_STYLES } from "@/lib/theme";

/**
 * Picks the interface style (classic / Teams). Saved per browser in the
 * workspace store. `compact` is the two-button toggle used in menus; the
 * full version (Settings) shows a small preview and description per style.
 */
export function InterfaceStylePicker({ compact, className }: { compact?: boolean; className?: string }) {
  const { uiStyle, setUiStyle } = useWorkspace();
  if (compact)
    return (
      <div role="radiogroup" aria-label="Interface style" className={clsx("grid grid-cols-2 gap-1", className)}>
        {UI_STYLES.map((s) => (
          <button
            key={s.value}
            role="radio"
            aria-checked={uiStyle === s.value}
            onClick={() => setUiStyle(s.value)}
            className={clsx(
              "flex h-8 items-center justify-center rounded-md border text-[12.5px] transition-colors max-md:h-10 max-md:text-[14px]",
              uiStyle === s.value ? "border-brand-300 bg-brand-50 font-semibold text-brand-700" : "border-ink-200 text-ink-600 hover:bg-ink-50",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>
    );
  return (
    <div role="radiogroup" aria-label="Interface style" className={clsx("grid gap-3 sm:grid-cols-2", className)}>
      {UI_STYLES.map((s) => {
        const on = uiStyle === s.value;
        return (
          <button
            key={s.value}
            role="radio"
            aria-checked={on}
            onClick={() => setUiStyle(s.value)}
            className={clsx("rounded-xl border p-3 text-left transition-colors", on ? "border-brand-500 bg-brand-50/60 ring-2 ring-brand-500/20" : "border-ink-200 hover:border-ink-300 hover:bg-ink-50")}
          >
            <StylePreview teams={s.value === "teams"} />
            <span className="mt-3 flex items-center gap-2">
              <span className={clsx("flex h-4 w-4 items-center justify-center rounded-full border-2", on ? "border-brand-600" : "border-ink-300")}>{on && <span className="h-2 w-2 rounded-full bg-brand-600" />}</span>
              <span className="text-[14px] font-semibold text-ink-900">{s.label}</span>
              {s.value === "classic" && <span className="rounded bg-ink-100 px-1.5 py-0.5 text-[11px] font-medium text-ink-600">Default</span>}
            </span>
            <span className="mt-1 block text-[12.5px] leading-snug text-ink-500">{s.description}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Tiny fixed-colour sketch of each shell, so it reads the same in any theme. */
function StylePreview({ teams }: { teams: boolean }) {
  return teams ? (
    <span aria-hidden className="block h-[84px] overflow-hidden rounded-md border border-[#d1d1d1] bg-[#f5f5f5]">
      <span className="flex h-3.5 items-center justify-center border-b border-[#d1d1d1] bg-[#ebebeb]"><span className="h-1.5 w-16 rounded-sm bg-white" /></span>
      <span className="flex h-full">
        <span className="flex w-5 flex-col items-center gap-1.5 border-r border-[#d1d1d1] bg-[#ebebeb] pt-1.5">
          <span className="h-2 w-2 rounded-sm bg-[#5b5fc7]" /><span className="h-2 w-2 rounded-sm bg-[#bdbdbd]" /><span className="h-2 w-2 rounded-sm bg-[#bdbdbd]" />
        </span>
        <span className="flex-1 space-y-1.5 p-2">
          <span className="flex gap-1.5"><span className="h-2.5 w-10 rounded-sm bg-[#5b5fc7]" /><span className="h-2.5 w-8 rounded-sm border border-[#c4c4c4] bg-white" /></span>
          <span className="block h-9 rounded-[3px] border border-[#d1d1d1] bg-white" />
        </span>
      </span>
    </span>
  ) : (
    <span aria-hidden className="flex h-[84px] gap-1.5 overflow-hidden rounded-md border border-[#e5e4ec] bg-[linear-gradient(135deg,#ffe9dc,#ece8ff_55%,#ffe3ee)] p-1.5">
      <span className="flex w-9 flex-col gap-1.5 rounded-lg bg-white/80 p-1.5">
        <span className="h-2 w-2 rounded-full bg-[#12121a]" /><span className="h-1.5 w-full rounded-full bg-white shadow-sm" /><span className="h-1.5 w-full rounded-full bg-[#d0cfda]" /><span className="h-1.5 w-full rounded-full bg-[#d0cfda]" />
      </span>
      <span className="flex-1 space-y-1.5">
        <span className="flex justify-end gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-white/90" /><span className="h-2.5 w-9 rounded-full bg-[#12121a]" /></span>
        <span className="block h-[52px] rounded-lg bg-white/80" />
      </span>
    </span>
  );
}
