import { useId, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";

/** Smooth path through points (Catmull-Rom → cubic Bézier). */
function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const t = 0.18;
    d += ` C${p1[0] + (p2[0] - p0[0]) * t},${p1[1] + (p2[1] - p0[1]) * t} ${p2[0] - (p3[0] - p1[0]) * t},${p2[1] - (p3[1] - p1[1]) * t} ${p2[0]},${p2[1]}`;
  }
  return d;
}

export function Sparkline({ data, color = "rgb(var(--brand-600))", className }: { data: number[]; color?: string; className?: string }) {
  const id = useId();
  const max = Math.max(...data, 1);
  const min = Math.min(...data, 0);
  const pts = data.map((v, i) => [(i / (data.length - 1)) * 100, 36 - ((v - min) / (max - min || 1)) * 32] as [number, number]);
  const line = smoothPath(pts);
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className={className}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L100,40 L0,40 Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="1.75" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </svg>
  );
}

/** Multi-series smooth area chart with crosshair tooltip. */
export function AreaChart({ data, series, format, height = 240 }: { data: { label: string; [k: string]: number | string }[]; series: { key: string; label: string; color: string; dashed?: boolean }[]; format: (n: number) => string; height?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const uid = useId();
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0))) * 1.12;
  const W = 600;
  const H = 200;
  const x = (i: number) => (data.length === 1 ? W / 2 : (i / (data.length - 1)) * W);
  const y = (v: number) => H - (v / max) * H;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);

  const onMove = (e: { clientX: number }) => {
    const r = ref.current!.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-4">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5 text-xs font-medium text-ink-600">
            <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <div className="flex gap-3">
        <div className="flex flex-col justify-between pb-6 text-right text-[10.5px] tabular-nums text-ink-400" style={{ height }}>
          {[...ticks].reverse().map((t) => <span key={t} className="leading-none">{format(t)}</span>)}
        </div>
        <div className="relative flex-1">
          <div ref={ref} className="relative cursor-crosshair" style={{ height: height - 24 }} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
            <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
              {ticks.map((t) => <div key={t} className="border-t border-dashed border-ink-200/80" />)}
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
              <defs>
                {series.map((s) => (
                  <linearGradient key={s.key} id={`${uid}-${s.key}`} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor={s.color} stopOpacity="0.22" />
                    <stop offset="100%" stopColor={s.color} stopOpacity="0" />
                  </linearGradient>
                ))}
              </defs>
              {series.map((s) => {
                const pts = data.map((d, i) => [x(i), y(Number(d[s.key]) || 0)] as [number, number]);
                const line = smoothPath(pts);
                return (
                  <g key={s.key}>
                    {!s.dashed && <path d={`${line} L${W},${H} L0,${H} Z`} fill={`url(#${uid}-${s.key})`} />}
                    <path d={line} fill="none" stroke={s.color} strokeWidth="2" strokeDasharray={s.dashed ? "5 5" : undefined} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
                  </g>
                );
              })}
            </svg>
            {hover !== null && (
              <>
                <div className="pointer-events-none absolute inset-y-0 w-px bg-ink-300" style={{ left: `${(x(hover) / W) * 100}%` }} />
                {series.map((s) => (
                  <span
                    key={s.key}
                    className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface shadow"
                    style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(Number(data[hover][s.key]) || 0) / H) * 100}%`, background: s.color }}
                  />
                ))}
                <div
                  className={clsx("pointer-events-none absolute top-0 z-10 min-w-[150px] rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-white shadow-pop", hover > data.length / 2 ? "-translate-x-[calc(100%+12px)]" : "translate-x-3")}
                  style={{ left: `${(x(hover) / W) * 100}%` }}
                >
                  <p className="mb-1 font-semibold">{data[hover].label}</p>
                  {series.map((s) => (
                    <p key={s.key} className="flex items-center justify-between gap-4 text-zinc-300">
                      <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />{s.label}</span>
                      <span className="font-medium tabular-nums text-white">{format(Number(data[hover][s.key]) || 0)}</span>
                    </p>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-ink-500">
            {data.map((d, i) => <span key={d.label} className={clsx(hover === i && "font-semibold text-ink-900")}>{d.label}</span>)}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Rounded "pill" bars; the highlighted bar (latest by default) gets a brand
 * gradient + glow, the others stay quiet. Hover any bar for its value.
 */
export function PillBars({ data, format, highlight, height = 220, sub }: { data: { label: string; value: number }[]; format: (n: number) => string; highlight?: number; height?: number; sub?: (i: number) => string }) {
  const [hover, setHover] = useState<number | null>(null);
  const hi = highlight ?? data.length - 1;
  const max = Math.max(1, ...data.map((d) => d.value)) * 1.1;
  const ticks = [1, 0.75, 0.5, 0.25].map((t) => t * max);
  const active = hover ?? hi;
  return (
    <div className="flex gap-3">
      <div className="flex flex-col justify-between pb-7 text-right text-[10.5px] tabular-nums text-ink-400" style={{ height }}>
        {ticks.map((t) => <span key={t}>{format(t)}</span>)}
        <span />
      </div>
      <div className="relative flex flex-1 items-end gap-2" style={{ height }}>
        <div className="pointer-events-none absolute inset-x-0 top-0 bottom-7 flex flex-col justify-between">
          {ticks.map((t) => <div key={t} className="border-t border-dashed border-ink-200/70" />)}
          <div />
        </div>
        {data.map((d, i) => {
          const on = i === active;
          return (
            <div key={d.label} className="relative flex h-full flex-1 flex-col items-center justify-end gap-2" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <div className="relative flex w-full flex-1 items-end justify-center">
                <div
                  className={clsx(
                    "w-full max-w-[34px] rounded-full transition-all duration-300",
                    on ? "bg-gradient-to-t from-brand-600 to-brand-500 shadow-[0_10px_30px_-6px_rgb(var(--brand-600)/0.7)]" : "bg-gradient-to-t from-ink-200/90 to-ink-100/70",
                  )}
                  style={{ height: `${Math.max(4, (d.value / max) * 100)}%` }}
                />
                {on && (
                  <div className="pointer-events-none absolute z-10 whitespace-nowrap rounded-xl border border-ink-200/80 bg-surface/95 px-3 py-2 shadow-pop backdrop-blur" style={{ bottom: `calc(${(d.value / max) * 100}% + 10px)` }}>
                    <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-900"><span className="h-1.5 w-1.5 rounded-full bg-brand-500" />{format(d.value)}</p>
                    <p className="text-[11px] text-ink-500">{sub ? sub(i) : d.label}</p>
                  </div>
                )}
              </div>
              <span className={clsx("h-5 text-[11.5px]", on ? "font-semibold text-ink-900" : "text-ink-400")}>{d.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Tall rounded columns with the value printed inside; the leading column is
 * brand-filled with a hatched inset, the rest are pale.
 */
export function ColumnBars({ items, format = (n: number) => `${n}%`, height = 190, marker }: { items: { label: string; value: number }[]; format?: (n: number) => string; height?: number; marker?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div>
      <div className="relative flex items-end gap-2.5" style={{ height }}>
        {marker && items[0] && (
          <div className="pointer-events-none absolute inset-x-0 z-[1] flex items-center" style={{ bottom: `${(items[0].value / max) * 100 - 14}%` }}>
            <div className="flex-1 border-t border-dashed border-ink-400" />
            <span className="rounded-md bg-ink-900 px-2 py-1 text-[11px] font-medium text-ink-50">{marker}</span>
          </div>
        )}
        {items.map((it, i) => (
          <div
            key={it.label}
            title={it.label}
            className={clsx("relative flex-1 overflow-hidden rounded-2xl p-2.5", i === 0 ? "bg-brand-600 text-white" : "bg-brand-50 text-ink-800")}
            style={{ height: `${Math.max(22, (it.value / max) * 100)}%` }}
          >
            <span className="relative z-[1] text-[15px] font-medium">{format(it.value)}</span>
            {i === 0 && <div className="bg-hatch absolute inset-x-1.5 bottom-1.5 top-9 rounded-xl border border-white/40" />}
          </div>
        ))}
      </div>
      <div className="mt-2.5 flex gap-2.5">
        {items.map((it) => <span key={it.label} className="flex-1 truncate text-center text-[11.5px] text-ink-500">{it.label}</span>)}
      </div>
    </div>
  );
}

/** Horizontal bar list — rankings and breakdowns. */
export function BarList({ items, format = String, className }: { items: { label: string; value: number; sub?: string; color?: string }[]; format?: (n: number) => string; className?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className={clsx("space-y-1", className)}>
      {items.map((it) => (
        <li key={it.label} className="relative flex h-8 items-center justify-between gap-3 overflow-hidden rounded-md px-2.5 text-[13px]">
          <div className={clsx("absolute inset-y-0 left-0 rounded-md opacity-[0.14]", it.color ?? "bg-brand-500")} style={{ width: `${(it.value / max) * 100}%` }} />
          <span className="relative truncate text-ink-700">{it.label}</span>
          <span className="relative shrink-0 font-semibold tabular-nums text-ink-900">
            {format(it.value)}
            {it.sub && <span className="ml-1.5 text-[11px] font-normal text-ink-400">{it.sub}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Stage funnel with drop-off between steps. */
export function Funnel({ steps, format = String }: { steps: { label: string; value: number; sub?: string }[]; format?: (n: number) => string }) {
  const max = Math.max(1, ...steps.map((s) => s.value));
  return (
    <ol className="space-y-1.5">
      {steps.map((s, i) => (
        <li key={s.label} className="grid grid-cols-[110px_1fr_auto] items-center gap-3 text-[13px]">
          <span className="truncate text-ink-600">{s.label}</span>
          <div className="h-7 overflow-hidden rounded-md bg-ink-100/70">
            <div
              className="flex h-full items-center rounded-md bg-gradient-to-r from-brand-600 to-brand-500 px-2 text-[11px] font-semibold text-white transition-[width] duration-700"
              style={{ width: `${Math.max(6, (s.value / max) * 100)}%`, opacity: 1 - i * 0.09 }}
            >
              {s.value > 0 && format(s.value)}
            </div>
          </div>
          <span className="w-16 text-right text-[11.5px] tabular-nums text-ink-500">{s.sub}</span>
        </li>
      ))}
    </ol>
  );
}

/** Segmented ring for share-of-total. */
export function Donut({ segments, size = 128, label }: { segments: { value: number; color: string }[]; size?: number; label?: ReactNode }) {
  const total = segments.reduce((s, x) => s + x.value, 0) || 1;
  const r = 40;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="-rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="rgb(var(--ink-100))" strokeWidth="11" />
        {segments.map((s, i) => {
          const len = (s.value / total) * c;
          const el = <circle key={i} cx="50" cy="50" r={r} fill="none" stroke={s.color} strokeWidth="11" strokeDasharray={`${Math.max(0, len - 1.5)} ${c - len + 1.5}`} strokeDashoffset={-offset} strokeLinecap="butt" />;
          offset += len;
          return el;
        })}
      </svg>
      {label && <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{label}</div>}
    </div>
  );
}

/** Grouped bars (kept for compact month comparisons). */
export function BarChart({ data, series, format }: { data: { label: string; [k: string]: number | string }[]; series: { key: string; label: string; className: string }[]; format: (n: number) => string }) {
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)));
  return (
    <div className="flex h-48 items-end gap-3">
      {data.map((d) => (
        <div key={d.label} className="flex flex-1 flex-col items-center gap-2">
          <div className="flex h-40 w-full items-end justify-center gap-1">
            {series.map((s) => (
              <div key={s.key} title={`${s.label}: ${format(Number(d[s.key]) || 0)}`} className={clsx("w-full max-w-[18px] rounded-t", s.className)} style={{ height: `${((Number(d[s.key]) || 0) / max) * 100}%`, minHeight: 2 }} />
            ))}
          </div>
          <span className="text-[11px] text-ink-500">{d.label}</span>
        </div>
      ))}
    </div>
  );
}
