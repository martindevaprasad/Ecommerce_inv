import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, type CSSProperties, type ReactNode } from "react";
import clsx from "clsx";
import { animate, utils } from "animejs";

export const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Deterministic pseudo-random, so the artwork is identical on every render. */
function rng(seed: number) {
  let s = seed * 9301 + 49297;
  return () => ((s = (s * 9301 + 49297) % 233280), s / 233280);
}

// ─── Photo frames ────────────────────────────────────────────────────────────
// Stand-ins for real photographs: a graded "scene" of light, out-of-focus
// highlights and a line motif. Pass `src` to show an actual picture instead.

export type Tone = "gold" | "ember" | "rose" | "blush" | "ivory" | "dusk" | "violet" | "noir";
export type Motif = "rings" | "heart" | "camera" | "message" | "bell" | "rupee" | "sliders" | "gift" | "sun" | "moon" | "star" | "portrait" | "bottle" | "building" | "arch";

const TONES: Record<Tone, { bg: string; lights: string[]; ink: string }> = {
  gold: { bg: "radial-gradient(120% 90% at 70% 15%, #ffe2a8 0%, #e9a857 32%, #9b4f22 68%, #2b140c 100%)", lights: ["#fff3cf", "#ffd98a", "#ffb866"], ink: "#fff" },
  ember: { bg: "radial-gradient(110% 90% at 25% 20%, #ffc79a 0%, #f07f4c 35%, #8a2f2a 70%, #220d14 100%)", lights: ["#ffe1c2", "#ffad7a", "#ff8a6b"], ink: "#fff" },
  rose: { bg: "radial-gradient(120% 100% at 65% 10%, #ffe1ea 0%, #f5a3bd 38%, #9c4a78 72%, #2a1230 100%)", lights: ["#fff0f5", "#ffc2d6", "#f9a8d4"], ink: "#fff" },
  blush: { bg: "radial-gradient(120% 100% at 30% 15%, #fff1ea 0%, #ffd0c2 40%, #e79aa0 72%, #7d4257 100%)", lights: ["#ffffff", "#ffe3d6", "#ffc9c9"], ink: "#4a2231" },
  ivory: { bg: "radial-gradient(120% 100% at 60% 10%, #fffdf6 0%, #f4ead6 45%, #d8c3a0 78%, #8f7754 100%)", lights: ["#ffffff", "#fff4d9", "#f3ddb0"], ink: "#4d3d24" },
  dusk: { bg: "radial-gradient(120% 100% at 70% 15%, #c9c2ff 0%, #7b6fe0 36%, #36307f 70%, #100e2c 100%)", lights: ["#ece9ff", "#b7adff", "#ffc9a6"], ink: "#fff" },
  violet: { bg: "radial-gradient(120% 100% at 30% 10%, #e3d4ff 0%, #a678f5 36%, #5b2bb8 70%, #1a0b3d 100%)", lights: ["#f4ecff", "#d2b6ff", "#ffd29e"], ink: "#fff" },
  noir: { bg: "radial-gradient(120% 100% at 60% 15%, #e9e9ee 0%, #9a9aa6 38%, #3d3d48 72%, #0c0c11 100%)", lights: ["#ffffff", "#d6d6de", "#b3b3bf"], ink: "#fff" },
};

const MOTIFS: Record<Motif, ReactNode> = {
  rings: <><circle cx="46" cy="64" r="22" /><circle cx="74" cy="64" r="22" /><path d="M46 42l-6-10h12zM40 32l6-6 6 6" /></>,
  heart: <path d="M60 92C28 70 22 52 30 40c8-11 24-9 30 3 6-12 22-14 30-3 8 12 2 30-30 52z" />,
  camera: <><rect x="22" y="42" width="76" height="50" rx="10" /><path d="M44 42l6-12h20l6 12" /><circle cx="60" cy="67" r="16" /><circle cx="60" cy="67" r="7" /></>,
  message: <><path d="M24 34h72a8 8 0 018 8v36a8 8 0 01-8 8H56l-18 14V86H24a8 8 0 01-8-8V42a8 8 0 018-8z" /><path d="M36 54h48M36 68h30" /></>,
  bell: <><path d="M36 82V58a24 24 0 0148 0v24l8 8H28z" /><path d="M52 96a8 8 0 0016 0M60 28v6" /></>,
  rupee: <><circle cx="60" cy="60" r="36" /><path d="M46 44h28M46 54h28M50 44c18 0 18 20 0 20h-4l22 18" /></>,
  sliders: <><path d="M26 40h68M26 60h68M26 80h68" /><circle cx="46" cy="40" r="7" /><circle cx="76" cy="60" r="7" /><circle cx="54" cy="80" r="7" /></>,
  gift: <><rect x="26" y="52" width="68" height="44" rx="6" /><path d="M20 40h80v12H20zM60 40v56M60 40c-18-22-34 0-14 0M60 40c18-22 34 0 14 0" /></>,
  sun: <><circle cx="60" cy="60" r="18" /><path d="M60 22v10M60 88v10M22 60h10M88 60h10M33 33l7 7M80 80l7 7M87 33l-7 7M40 80l-7 7" /></>,
  moon: <><path d="M78 76a32 32 0 01-34-46 34 34 0 1034 46z" /><path d="M82 34l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" /></>,
  star: <path d="M60 24l10 24 26 2-20 17 6 26-22-14-22 14 6-26-20-17 26-2z" />,
  portrait: <><ellipse cx="60" cy="60" rx="38" ry="44" /><circle cx="60" cy="50" r="13" /><path d="M36 92c4-18 44-18 48 0" /></>,
  bottle: <><path d="M52 24h16v14c8 6 10 12 10 22v32a6 6 0 01-6 6H48a6 6 0 01-6-6V60c0-10 2-16 10-22z" /><path d="M42 66h36M24 100h72" /></>,
  building: <><path d="M30 96V34h36v62M66 54h24v42M22 96h76" /><path d="M40 46h6M52 46h6M40 60h6M52 60h6M40 74h6M52 74h6M75 66h6M75 80h6" /></>,
  arch: <><path d="M28 96V58a32 32 0 0164 0v38" /><path d="M20 96h80M50 96V78a6 6 0 0112 0M62 96V80a5 5 0 0110 0v16" /><circle cx="56" cy="68" r="5" /><circle cx="67" cy="71" r="4" /></>,
};

export function Frame({ tone, motif, no, exif, label, className, style, seed = 1, src, alt = "", develop, children }: {
  tone: Tone; motif?: Motif; no?: string; exif?: string; label?: string; className?: string; style?: CSSProperties; seed?: number;
  /** A real photograph to use instead of the drawn scene. */
  src?: string; alt?: string;
  /** Black-and-white until hovered, like a print coming up in the tray. */
  develop?: boolean; children?: ReactNode;
}) {
  const t = TONES[tone];
  const lights = useMemo(() => {
    const r = rng(seed + tone.length * 7);
    return Array.from({ length: 9 }, (_, i) => ({ x: r() * 100, y: r() * 85, d: 14 + r() * 34, c: t.lights[i % t.lights.length], o: 0.25 + r() * 0.45 }));
  }, [seed, tone, t]);
  return (
    <div className={clsx("mk-frame mk-grain", develop && "mk-develop", className)} style={style}>
      <div className="mk-frame-art absolute inset-0" style={{ background: t.bg }}>
        {src ? (
          <img src={src} alt={alt} className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <>
            {lights.map((l, i) => (
              <span key={i} className="absolute rounded-full" style={{ left: `${l.x}%`, top: `${l.y}%`, width: `${l.d}%`, aspectRatio: "1", background: l.c, opacity: l.o, filter: "blur(10px)", transform: "translate(-50%,-50%)" }} />
            ))}
            {motif && (
              <svg viewBox="0 0 120 120" className="absolute left-1/2 top-1/2 h-[46%] w-[46%] -translate-x-1/2 -translate-y-1/2" fill="none" stroke={t.ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" aria-hidden>
                {MOTIFS[motif]}
              </svg>
            )}
          </>
        )}
      </div>
      {(no || exif || label) && (
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/55 to-transparent p-3 pt-10 text-white">
          <span className="min-w-0">
            {label && <span className="block truncate text-[15px] font-semibold leading-tight">{label}</span>}
            {exif && <span className="mk-mono block truncate opacity-80">{exif}</span>}
          </span>
          {no && <span className="mk-mono shrink-0 rounded bg-black/40 px-1.5 py-0.5">{no}</span>}
        </div>
      )}
      {children}
    </div>
  );
}

// ─── Bokeh light field ───────────────────────────────────────────────────────

const LIGHT_COLORS = ["#ffd98a", "#ffb866", "#f9a8d4", "#c4b5fd", "#fff3cf", "#fda4af", "#a78bfa"];

/** Drifting out-of-focus lights. Their blur follows the `--dof` CSS variable
 *  set on an ancestor (0 = stopped down and sharp, 1 = wide open). */
export function BokehField({ count = 22, className, seed = 3 }: { count?: number; className?: string; seed?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const lights = useMemo(() => {
    const r = rng(seed);
    return Array.from({ length: count }, (_, i) => ({ x: r() * 100, y: r() * 100, d: 46 + r() * 150, c: LIGHT_COLORS[i % LIGHT_COLORS.length], o: 0.12 + r() * 0.28 }));
  }, [count, seed]);

  useEffect(() => {
    if (!ref.current || reducedMotion()) return;
    const els = ref.current.querySelectorAll("i");
    const anims = Array.from(els).map((el) =>
      animate(el, {
        translateX: () => utils.random(-46, 46),
        translateY: () => utils.random(-38, 38),
        opacity: [{ to: utils.random(0.35, 0.7, 2) }, { to: 1 }],
        duration: () => utils.random(5200, 9800),
        delay: () => utils.random(0, 1800),
        ease: "inOutSine",
        loop: true,
        alternate: true,
      }),
    );
    return () => anims.forEach((a) => a.revert());
  }, [lights]);

  return (
    <div ref={ref} aria-hidden className={clsx("mk-bokeh pointer-events-none absolute inset-0 overflow-hidden", className)}>
      {lights.map((l, i) => (
        <i key={i} style={{ left: `${l.x}%`, top: `${l.y}%`, width: l.d, height: l.d, marginLeft: -l.d / 2, marginTop: -l.d / 2, color: l.c, opacity: l.o }}>
          <b />
        </i>
      ))}
    </div>
  );
}

// ─── The lens ────────────────────────────────────────────────────────────────

export const F_STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16];
export const SHUTTER = ["1/8000", "1/4000", "1/2000", "1/1000", "1/500", "1/250", "1/125", "1/60"];
const BLADES = 8;
const C = 200; // centre of the 400×400 viewBox
const RIM = 152; // where the blades meet the barrel

/** Iris opening radius for a (fractional) index into F_STOPS. */
const opening = (i: number) => 134 * Math.pow(1.4 / (1.4 * Math.pow(2, i / 2)), 0.72);

function bladePoints(i: number) {
  const r = opening(i);
  const twist = (i * 9 * Math.PI) / 180;
  const pt = (rad: number, a: number) => `${(C + rad * Math.cos(a)).toFixed(1)},${(C + rad * Math.sin(a)).toFixed(1)}`;
  const step = (Math.PI * 2) / BLADES;
  const hole: string[] = [];
  const blades: string[] = [];
  for (let k = 0; k < BLADES; k++) {
    const a0 = k * step + twist, a1 = (k + 1) * step + twist;
    hole.push(pt(r, a0));
    blades.push([pt(r, a0), pt(r, a1), pt(RIM, a1 - 1.05), pt(RIM, a0 - 1.05)].join(" "));
  }
  return { hole: hole.join(" "), blades };
}

export interface LensHandle {
  /** Set the aperture: 0 = f/1.4 (wide open) … 7 = f/16. Fractions allowed. */
  setAperture: (i: number) => void;
}

/** A drawn prime lens whose iris really opens and closes. */
export const Lens = forwardRef<LensHandle, { className?: string }>(function Lens({ className }, ref) {
  const root = useRef<SVGSVGElement>(null);
  const initial = useMemo(() => bladePoints(7), []);

  useImperativeHandle(ref, () => ({
    setAperture(i) {
      const svg = root.current;
      if (!svg) return;
      const { hole, blades } = bladePoints(Math.max(0, Math.min(7, i)));
      svg.querySelector("#mk-iris-hole polygon")?.setAttribute("points", hole);
      svg.querySelectorAll<SVGPolygonElement>("[data-blade]").forEach((el, k) => el.setAttribute("points", blades[k]));
    },
  }));

  // The engraved ring turns slowly, like a lens being focused.
  useEffect(() => {
    const ring = root.current?.querySelector("[data-ring]");
    if (!ring || reducedMotion()) return;
    const a = animate(ring, { rotate: 360, duration: 90000, ease: "linear", loop: true });
    return () => void a.revert();
  }, []);

  const scene = useMemo(() => {
    const r = rng(11);
    return Array.from({ length: 14 }, (_, i) => ({ x: 70 + r() * 260, y: 70 + r() * 260, d: 16 + r() * 46, c: LIGHT_COLORS[i % 5], o: 0.35 + r() * 0.5 }));
  }, []);

  return (
    <svg ref={root} viewBox="0 0 400 400" className={className} role="img" aria-label="Camera lens with an adjustable aperture">
      <defs>
        <radialGradient id="mk-barrel" cx="50%" cy="50%" r="50%">
          <stop offset="0.72" stopColor="#0c0b12" />
          <stop offset="0.86" stopColor="#2a2836" />
          <stop offset="0.93" stopColor="#15141d" />
          <stop offset="1" stopColor="#3a3848" />
        </radialGradient>
        <radialGradient id="mk-scene" cx="50%" cy="42%" r="60%">
          <stop offset="0" stopColor="#ffe6b0" />
          <stop offset="0.45" stopColor="#e58a4a" />
          <stop offset="1" stopColor="#3a1630" />
        </radialGradient>
        <radialGradient id="mk-glass" cx="35%" cy="28%" r="80%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="0.35" stopColor="#b79cff" stopOpacity="0.1" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="mk-blade" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#24222e" />
          <stop offset="1" stopColor="#0f0e15" />
        </linearGradient>
        <clipPath id="mk-iris-hole"><polygon points={initial.hole} /></clipPath>
        <clipPath id="mk-front"><circle cx={C} cy={C} r={RIM} /></clipPath>
        <path id="mk-ring-text" d={`M ${C} ${C} m -172 0 a 172 172 0 1 1 344 0 a 172 172 0 1 1 -344 0`} />
        <filter id="mk-soft"><feGaussianBlur stdDeviation="5" /></filter>
      </defs>

      {/* barrel */}
      <circle cx={C} cy={C} r="198" fill="url(#mk-barrel)" />
      <circle cx={C} cy={C} r="190" fill="none" stroke="#fff" strokeOpacity="0.14" strokeWidth="9" strokeDasharray="2 6" />
      <circle cx={C} cy={C} r="198" fill="none" stroke="#fff" strokeOpacity="0.22" />
      <g data-ring style={{ transformOrigin: "200px 200px" }}>
        <text fill="#fff" fillOpacity="0.62" fontSize="10.5" letterSpacing="3.2" fontFamily="'JetBrains Mono', monospace">
          <textPath href="#mk-ring-text">BOKEH · 85MM · 1:1.4 · Ø77 · WEDDINGS · PORTRAITS · STORIES · BOKEH · 85MM · 1:1.4 · Ø77 · MADE FOR STUDIOS ·</textPath>
        </text>
      </g>
      <circle cx={C} cy={C} r="160" fill="#07060b" stroke="#fff" strokeOpacity="0.16" />

      {/* what the lens sees, through the iris */}
      <g clipPath="url(#mk-iris-hole)">
        <circle cx={C} cy={C} r={RIM} fill="url(#mk-scene)" />
        <g filter="url(#mk-soft)">
          {scene.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.d / 2} fill={s.c} opacity={s.o} />)}
        </g>
      </g>

      {/* iris blades */}
      <g clipPath="url(#mk-front)">
        {initial.blades.map((p, k) => <polygon key={k} data-blade points={p} fill="url(#mk-blade)" stroke="#4a4660" strokeWidth="0.8" strokeLinejoin="round" />)}
      </g>

      {/* front glass */}
      <circle cx={C} cy={C} r={RIM} fill="url(#mk-glass)" pointerEvents="none" />
      <path d={`M ${C - 118} ${C - 54} A 130 130 0 0 1 ${C - 28} ${C - 126}`} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx={C + 62} cy={C + 84} rx="26" ry="9" fill="#c4b5fd" opacity="0.14" transform={`rotate(-38 ${C + 62} ${C + 84})`} />
      <circle cx={C} cy={C} r={RIM} fill="none" stroke="#000" strokeOpacity="0.6" strokeWidth="3" />
    </svg>
  );
});
