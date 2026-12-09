/**
 * Quotation artwork — Tamil and Indian wedding motifs drawn as vectors.
 *
 * Every motif is drawn with a small set of primitives (`Prims`) so the same
 * code renders inside the PDF (@react-pdf/renderer) and as plain SVG for the
 * design thumbnails in the builder.
 *
 * Rule for every theme: artwork stays in the margins, corners and the top and
 * bottom edges. The text block (see `content` in themes.ts) is never covered.
 */
import type { ReactNode } from "react";
import type { QuoteTheme } from "./themes";

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Prims {
  G: any;
  Path: any;
  Circle: any;
  Rect: any;
  Line: any;
  Ellipse: any;
}
/** Plain SVG elements, for thumbnails in the browser. */
export const SVG_PRIMS: Prims = { G: "g", Path: "path", Circle: "circle", Rect: "rect", Line: "line", Ellipse: "ellipse" };

/** A4 in PDF points. */
export const W = 595.28;
export const H = 841.89;

// Traditional colours: rich and saturated, never washed out.
const C = {
  leaf: "#2b7a2f", leafLight: "#46a33e", leafDark: "#1d5a22", vein: "#c9eaa0",
  marigold: "#f59f00", marigoldPetal: "#ffc531", marigoldHeart: "#e8590c",
  brass: "#c9962a", brassLight: "#f0cd6e", brassDark: "#8a6216", brassMid: "#deb046",
  flame: "#f08c00", flameCore: "#ffe066",
  lotus: "#d6336c", lotusMid: "#ec5c91", lotusLight: "#f9a8c6", lotusDeep: "#a3174a",
  trunk: "#8d9b3c", trunkLine: "#5e6a22", banana: "#e5b622", bananaDark: "#c39412", vaazhaiPoo: "#7a1838",
};

const rad = (deg: number) => (deg * Math.PI) / 180;
const pt = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** A pointed leaf or petal starting at (x, y), `len` long and `w` wide, pointing along `deg`. */
function leaf(x: number, y: number, len: number, w: number, deg: number) {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  const at = (along: number, across: number) => pt(x + along * c - across * s, y + along * s + across * c);
  return `M ${at(0, 0)} C ${at(len * 0.3, -w)} ${at(len * 0.75, -w * 0.8)} ${at(len, 0)} C ${at(len * 0.75, w * 0.8)} ${at(len * 0.3, w)} ${at(0, 0)} Z`;
}

/** A long leaf that bends: from p0 through (near) p1 to p2, `w` wide at the middle. */
function curvedLeaf(p0: [number, number], p1: [number, number], p2: [number, number], w: number) {
  const dx = p2[0] - p0[0];
  const dy = p2[1] - p0[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  return `M ${pt(...p0)} Q ${pt(p1[0] + nx * w, p1[1] + ny * w)} ${pt(...p2)} Q ${pt(p1[0] - nx * w, p1[1] - ny * w)} ${pt(...p0)} Z`;
}

/** Point on a quadratic curve, plus the direction it is heading in degrees. */
function onCurve(p0: [number, number], p1: [number, number], p2: [number, number], t: number) {
  const x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0];
  const y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1];
  const dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
  const dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
  return { x, y, deg: (Math.atan2(dy, dx) * 180) / Math.PI };
}

// ─── Eucalyptus branch (Sage Arch) ───────────────────────────────────────────

function Branch({ P, p0, p1, p2, tones, count = 7, size = 46 }: { P: Prims; p0: [number, number]; p1: [number, number]; p2: [number, number]; tones: string[]; count?: number; size?: number }) {
  const leaves: ReactNode[] = [];
  for (let i = 0; i < count; i++) {
    const t = 0.16 + (i / count) * 0.84;
    const { x, y, deg } = onCurve(p0, p1, p2, t);
    const side = i % 2 ? 1 : -1;
    const len = size * (0.72 + ((i * 37) % 30) / 100) * (1 - t * 0.25);
    leaves.push(<P.Path key={i} d={leaf(x, y, len, len * 0.2, deg + side * (38 + ((i * 13) % 14)))} fill={tones[i % 2]} opacity={0.62 + ((i * 7) % 3) * 0.1} />);
  }
  const end = onCurve(p0, p1, p2, 1);
  return (
    <P.G>
      <P.Path d={`M ${pt(...p0)} Q ${pt(...p1)} ${pt(...p2)}`} stroke={tones[2]} strokeWidth={1.6} fill="none" />
      {leaves}
      <P.Path d={leaf(end.x, end.y, size * 0.7, size * 0.14, end.deg)} fill={tones[1]} opacity={0.75} />
    </P.G>
  );
}

// ─── Thoranam: mango leaves and marigolds on a rope ──────────────────────────

function Marigold({ P, x, y, r }: { P: Prims; x: number; y: number; r: number }) {
  return (
    <P.G>
      <P.Circle cx={x} cy={y} r={r} fill={C.marigold} />
      {Array.from({ length: 9 }, (_, k) => {
        const a = rad(k * 40);
        return <P.Circle key={k} cx={x + Math.cos(a) * r * 0.7} cy={y + Math.sin(a) * r * 0.7} r={r * 0.4} fill={C.marigoldPetal} />;
      })}
      <P.Circle cx={x} cy={y} r={r * 0.34} fill={C.marigoldHeart} />
    </P.G>
  );
}

function Thoranam({ P, x0, x1, y, rope, count = 15 }: { P: Prims; x0: number; x1: number; y: number; rope: string; count?: number }) {
  const step = (x1 - x0) / count;
  let d = `M ${pt(x0, y)}`;
  const leaves: ReactNode[] = [];
  const flowers: ReactNode[] = [];
  for (let k = 0; k < count; k++) {
    const xm = x0 + step * (k + 0.5);
    d += ` Q ${pt(xm, y + 8)} ${pt(x0 + step * (k + 1), y)}`;
    const tilt = k % 2 ? 5 : -5;
    leaves.push(
      <P.G key={`l${k}`}>
        <P.Path d={leaf(xm, y + 4, 36, 7, 90 + tilt)} fill={k % 2 ? C.leaf : C.leafLight} />
        <P.Line x1={xm} y1={y + 5} x2={xm + Math.cos(rad(90 + tilt)) * 31} y2={y + 4 + Math.sin(rad(90 + tilt)) * 31} stroke={C.vein} strokeWidth={0.7} />
      </P.G>,
    );
    if (k > 0) {
      const xj = x0 + step * k;
      flowers.push(
        <P.G key={`f${k}`}>
          <P.Line x1={xj} y1={y} x2={xj} y2={y + 10} stroke={rope} strokeWidth={0.8} />
          <Marigold P={P} x={xj} y={y + 16} r={6.5} />
        </P.G>,
      );
    }
  }
  return (
    <P.G>
      {leaves}
      <P.Path d={d} stroke={rope} strokeWidth={1.6} fill="none" />
      {flowers}
    </P.G>
  );
}

// ─── Vaazhai maram (banana tree) ─────────────────────────────────────────────

/** Banana tree standing at (x, y), about 160 × s tall. `flip` mirrors it for the right-hand side. */
function BananaTree({ P, x, y, s, flip }: { P: Prims; x: number; y: number; s: number; flip?: boolean }) {
  const leaves: [[number, number], [number, number], [number, number], number, string][] = [
    [[0, -95], [-18, -136], [-38, -112], 9, C.leaf],
    [[0, -95], [-9, -150], [-24, -160], 9, C.leafLight],
    [[0, -95], [6, -150], [14, -166], 8, C.leaf],
    [[0, -95], [22, -140], [40, -128], 9, C.leafLight],
    [[0, -95], [17, -112], [36, -98], 7, C.leafDark],
  ];
  return (
    <P.G transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${(flip ? -s : s).toFixed(3)}, ${s.toFixed(3)})`}>
      <P.Path d="M -7 0 L -4.5 -96 L 4.5 -96 L 8 0 Z" fill={C.trunk} />
      {[-18, -38, -58, -78].map((yy) => (
        <P.Path key={yy} d={`M -6 ${yy + 4} Q 0 ${yy - 2} 7 ${yy + 3}`} stroke={C.trunkLine} strokeWidth={1} fill="none" />
      ))}
      {leaves.map(([p0, p1, p2, w, fill], k) => (
        <P.G key={k}>
          <P.Path d={curvedLeaf(p0, p1, p2, w)} fill={fill} />
          <P.Path d={`M ${pt(...p0)} Q ${pt(...p1)} ${pt(...p2)}`} stroke={C.vein} strokeWidth={0.7} fill="none" opacity={0.8} />
        </P.G>
      ))}
      {/* Bunch of bananas and the hanging flower (vaazhai poo). */}
      <P.Path d="M 3 -94 Q 14 -86 17 -68" stroke={C.trunkLine} strokeWidth={1.8} fill="none" />
      {[[-88, 8], [-82, 10], [-76, 12]].map(([yy, xx], row) =>
        [-1, 0, 1].map((col) => <P.Path key={`${row}${col}`} d={leaf(xx + col * 3.2, yy, 10, 2.6, 160 - col * 25)} fill={(row + col) % 2 ? C.banana : C.bananaDark} />),
      )}
      <P.Path d={leaf(17, -70, 15, 5, 88)} fill={C.vaazhaiPoo} />
    </P.G>
  );
}

// ─── Kuthuvilakku (brass lamp) ───────────────────────────────────────────────

/** Five-wick brass lamp standing at (x, y), about 150 × s tall. */
function Kuthuvilakku({ P, x, y, s }: { P: Prims; x: number; y: number; s: number }) {
  return (
    <P.G transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${s.toFixed(3)}, ${s.toFixed(3)})`}>
      {/* soft glow behind the flames */}
      <P.Circle cx={0} cy={-112} r={34} fill={C.flameCore} opacity={0.16} />
      {/* foot */}
      <P.Path d="M -30 0 L 30 0 L 24 -8 L -24 -8 Z" fill={C.brassDark} />
      <P.Path d="M -23 -8 L 23 -8 L 16 -15 L -16 -15 Z" fill={C.brass} />
      <P.Path d="M -16 -15 Q 0 -32 16 -15 Z" fill={C.brassMid} />
      {/* stem */}
      <P.Rect x={-3.5} y={-96} width={7} height={70} fill={C.brass} />
      <P.Line x1={-1.4} y1={-94} x2={-1.4} y2={-28} stroke={C.brassLight} strokeWidth={1} />
      <P.Ellipse cx={0} cy={-46} rx={7.5} ry={3.6} fill={C.brassMid} stroke={C.brassDark} strokeWidth={0.6} />
      <P.Ellipse cx={0} cy={-72} rx={6.5} ry={3.2} fill={C.brassMid} stroke={C.brassDark} strokeWidth={0.6} />
      {/* oil bowl */}
      <P.Path d="M -32 -100 A 32 13 0 0 0 32 -100 Z" fill={C.brass} />
      <P.Ellipse cx={0} cy={-100} rx={32} ry={4.2} fill={C.brassLight} stroke={C.brassDark} strokeWidth={0.6} />
      {/* five flames */}
      {[-26, -13, 0, 13, 26].map((fx) => (
        <P.G key={fx}>
          <P.Path d={leaf(fx, -101, 15, 4.6, -90 + fx * 0.55)} fill={C.flame} />
          <P.Path d={leaf(fx, -101, 8.5, 2.4, -90 + fx * 0.55)} fill={C.flameCore} />
        </P.G>
      ))}
      {/* top: rod, knob and crest */}
      <P.Rect x={-2.5} y={-130} width={5} height={28} fill={C.brass} />
      <P.Ellipse cx={0} cy={-114} rx={5} ry={2.4} fill={C.brassMid} />
      <P.Path d="M -10 -128 Q 0 -143 10 -128 Z" fill={C.brassMid} />
      <P.Path d={leaf(0, -137, 17, 5.5, -90)} fill={C.brass} />
      <P.Circle cx={0} cy={-155} r={2.4} fill={C.brassLight} />
    </P.G>
  );
}

// ─── Thamarai (lotus) ────────────────────────────────────────────────────────

/** Open lotus on two pads, centred at (x, y) (the water line), about 50 × s tall. */
function Lotus({ P, x, y, s }: { P: Prims; x: number; y: number; s: number }) {
  return (
    <P.G transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${s.toFixed(3)}, ${s.toFixed(3)})`}>
      <P.Ellipse cx={-44} cy={-3} rx={28} ry={7.5} fill={C.leafDark} />
      <P.Ellipse cx={44} cy={-3} rx={28} ry={7.5} fill={C.leaf} />
      <P.Path d="M -44 -3 L -66 -6 M -44 -3 L -60 2 M 44 -3 L 66 -6 M 44 -3 L 60 2" stroke={C.vein} strokeWidth={0.7} fill="none" />
      {[-155, -135, -45, -25].map((deg) => <P.Path key={deg} d={leaf(0, -4, 34, 9, deg)} fill={C.lotusDeep} />)}
      {[-120, -100, -80, -60].map((deg) => <P.Path key={deg} d={leaf(0, -4, 42, 11, deg)} fill={C.lotusMid} />)}
      <P.Path d={leaf(0, -4, 48, 13, -90)} fill={C.lotusLight} />
      <P.Path d={leaf(0, -4, 30, 5, -90)} fill={C.lotusMid} opacity={0.6} />
      <P.Ellipse cx={0} cy={-4} rx={14} ry={4.5} fill={C.lotus} />
    </P.G>
  );
}

/** A closed lotus bud on a curved stem, rising from (x, y) towards `deg`. */
function LotusBud({ P, x, y, deg, len = 46 }: { P: Prims; x: number; y: number; deg: number; len?: number }) {
  const tx = x + Math.cos(rad(deg)) * len;
  const ty = y + Math.sin(rad(deg)) * len;
  const cx = x + Math.cos(rad(deg + 20)) * len * 0.55;
  const cy = y + Math.sin(rad(deg + 20)) * len * 0.55;
  return (
    <P.G>
      <P.Path d={`M ${pt(x, y)} Q ${pt(cx, cy)} ${pt(tx, ty)}`} stroke={C.leaf} strokeWidth={1.8} fill="none" />
      <P.Path d={leaf(tx, ty, 22, 7.5, deg)} fill={C.lotusMid} />
      <P.Path d={leaf(tx, ty, 22, 3, deg)} fill={C.lotusDeep} opacity={0.55} />
    </P.G>
  );
}

// ─── Kolam ───────────────────────────────────────────────────────────────────

/**
 * Sikku-style kolam on a triangle of dots in a corner. Each dot gets a diamond
 * around it; together the diamonds form continuous diagonal lines, and every
 * side facing outwards loops round instead of ending in a point.
 */
function KolamCorner({ P, x, y, sx, sy, color, d = 12, rows = 4 }: { P: Prims; x: number; y: number; sx: 1 | -1; sy: 1 | -1; color: string; d?: number; rows?: number }) {
  const dots: [number, number][] = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < rows - i; j++) dots.push([i, j]);
  const has = (i: number, j: number) => i >= 0 && j >= 0 && i + j < rows;
  const paths: string[] = [];
  for (const [i, j] of dots) {
    const cx = x + sx * i * d;
    const cy = y + sy * j * d;
    const h = d / 2;
    // top, right, bottom, left — in grid terms, so mirroring keeps the logic
    const verts: { p: [number, number]; out: boolean }[] = [
      { p: [cx, cy - h], out: !has(i, j - sy) },
      { p: [cx + h, cy], out: !has(i + sx, j) },
      { p: [cx, cy + h], out: !has(i, j + sy) },
      { p: [cx - h, cy], out: !has(i - sx, j) },
    ];
    let path = "";
    verts.forEach((v, k) => {
      const prev = verts[(k + 3) % 4].p;
      const next = verts[(k + 1) % 4].p;
      const a: [number, number] = [prev[0] + (v.p[0] - prev[0]) * 0.55, prev[1] + (v.p[1] - prev[1]) * 0.55];
      const b: [number, number] = [v.p[0] + (next[0] - v.p[0]) * 0.45, v.p[1] + (next[1] - v.p[1]) * 0.45];
      const bulge: [number, number] = [v.p[0] + (v.p[0] - cx) * 0.9, v.p[1] + (v.p[1] - cy) * 0.9];
      path += `${k === 0 ? "M" : "L"} ${pt(...a)} ${v.out ? `Q ${pt(...bulge)} ${pt(...b)}` : `L ${pt(...v.p)} L ${pt(...b)}`} `;
    });
    paths.push(path + "Z");
  }
  return (
    <P.G>
      {paths.map((p, k) => <P.Path key={k} d={p} stroke={color} strokeWidth={1.1} fill="none" />)}
      {dots.map(([i, j]) => <P.Circle key={`${i}-${j}`} cx={x + sx * i * d} cy={y + sy * j * d} r={1.6} fill={color} />)}
    </P.G>
  );
}

/** Pookolam — a flower rangoli in concentric rings. */
function Pookolam({ P, x, y, r }: { P: Prims; x: number; y: number; r: number }) {
  return (
    <P.G>
      {Array.from({ length: 16 }, (_, k) => <P.Path key={`g${k}`} d={leaf(x, y, r, r * 0.16, k * 22.5 + 11)} fill={C.leaf} />)}
      {Array.from({ length: 12 }, (_, k) => <P.Path key={`m${k}`} d={leaf(x, y, r * 0.78, r * 0.2, k * 30)} fill={C.lotus} />)}
      {Array.from({ length: 8 }, (_, k) => <P.Path key={`o${k}`} d={leaf(x, y, r * 0.52, r * 0.22, k * 45 + 22.5)} fill={C.marigold} />)}
      <P.Circle cx={x} cy={y} r={r * 0.2} fill={C.marigoldPetal} />
      <P.Circle cx={x} cy={y} r={r * 0.08} fill={C.marigoldHeart} />
    </P.G>
  );
}

// ─── Pattu saree border ──────────────────────────────────────────────────────

/** Mango (paisley) motif centred at (x, y). */
function Paisley({ P, x, y, s, deg, fill }: { P: Prims; x: number; y: number; s: number; deg: number; fill: string }) {
  return (
    <P.G transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${deg}) scale(${s.toFixed(3)}, ${s.toFixed(3)})`}>
      <P.Path d="M 0 8 C -8 8 -10 -1 -5 -6 C -1 -10 5 -10 7 -16 C 9 -9 8 -1 5 4 C 3 7 2 8 0 8 Z" fill={fill} />
      <P.Circle cx={-0.5} cy={1} r={2} fill={C.brassLight} />
    </P.G>
  );
}

/**
 * Kanjeevaram-style border: gold zari band with a contrasting stripe of mango
 * motifs, finished with a row of temple (koorainadu) triangles facing inwards.
 */
function PattuBand({ P, top, h, body, stripe, zari }: { P: Prims; top: boolean; h: number; body: string; stripe: string; zari: string }) {
  const y0 = top ? 0 : H - h;
  const edge = top ? h : H - h; // where the triangles start
  const dir = top ? 1 : -1;
  const motifs: ReactNode[] = [];
  for (let x = 30, k = 0; x < W - 20; x += 42, k++) motifs.push(<Paisley key={k} P={P} x={x} y={y0 + h / 2 + 1} s={0.95} deg={k % 2 ? 200 : 20} fill={zari} />);
  const temples: ReactNode[] = [];
  for (let x = 12, k = 0; x < W; x += 24, k++) {
    temples.push(
      <P.G key={k}>
        <P.Path d={`M ${pt(x - 11, edge)} L ${pt(x, edge + dir * 15)} L ${pt(x + 11, edge)} Z`} fill={zari} />
        <P.Path d={`M ${pt(x - 6, edge)} L ${pt(x, edge + dir * 8)} L ${pt(x + 6, edge)} Z`} fill={body} />
      </P.G>,
    );
  }
  return (
    <P.G>
      <P.Rect x={0} y={y0} width={W} height={h} fill={zari} />
      <P.Rect x={0} y={y0 + 9} width={W} height={h - 18} fill={stripe} />
      <P.Line x1={0} y1={y0 + 5} x2={W} y2={y0 + 5} stroke={body} strokeWidth={0.8} />
      <P.Line x1={0} y1={y0 + h - 5} x2={W} y2={y0 + h - 5} stroke={body} strokeWidth={0.8} />
      {motifs}
      {temples}
    </P.G>
  );
}

// ─── Other shoots ────────────────────────────────────────────────────────────

const BUNTING = ["#e8590c", "#f59f00", "#0ca678", "#1c7ed6", "#d6336c"];

function Bunting({ P, x0, x1, y, sag, string }: { P: Prims; x0: number; x1: number; y: number; sag: number; string: string }) {
  const p0: [number, number] = [x0, y];
  const p1: [number, number] = [(x0 + x1) / 2, y + sag * 2];
  const p2: [number, number] = [x1, y];
  const n = 13;
  const flags: ReactNode[] = [];
  for (let k = 0; k < n; k++) {
    const a = onCurve(p0, p1, p2, (k + 0.15) / n);
    const b = onCurve(p0, p1, p2, (k + 0.85) / n);
    const tip = [(a.x + b.x) / 2, (a.y + b.y) / 2 + 22];
    flags.push(<P.Path key={k} d={`M ${pt(a.x, a.y)} L ${pt(b.x, b.y)} L ${pt(tip[0], tip[1])} Z`} fill={BUNTING[k % BUNTING.length]} />);
  }
  return (
    <P.G>
      <P.Path d={`M ${pt(...p0)} Q ${pt(...p1)} ${pt(...p2)}`} stroke={string} strokeWidth={1.2} fill="none" />
      {flags}
    </P.G>
  );
}

function Balloon({ P, x, y, fill, string, tail }: { P: Prims; x: number; y: number; fill: string; string: string; tail: number }) {
  return (
    <P.G>
      <P.Path d={`M ${pt(x, y + 17)} Q ${pt(x - 8, y + 17 + tail * 0.35)} ${pt(x + 2, y + 17 + tail * 0.65)} Q ${pt(x + 8, y + 17 + tail * 0.85)} ${pt(x, y + 17 + tail)}`} stroke={string} strokeWidth={0.8} fill="none" />
      <P.Ellipse cx={x} cy={y} rx={12.5} ry={16} fill={fill} />
      <P.Path d={`M ${pt(x - 3, y + 18.5)} L ${pt(x + 3, y + 18.5)} L ${pt(x, y + 15)} Z`} fill={fill} />
      <P.Ellipse cx={x - 4.5} cy={y - 6} rx={2.6} ry={4.5} fill="#ffffff" opacity={0.45} />
    </P.G>
  );
}

function Star({ P, x, y, r, fill }: { P: Prims; x: number; y: number; r: number; fill: string }) {
  let d = "";
  for (let k = 0; k < 10; k++) {
    const rr = k % 2 ? r * 0.45 : r;
    const a = rad(-90 + k * 36);
    d += `${k ? "L" : "M"} ${pt(x + Math.cos(a) * rr, y + Math.sin(a) * rr)} `;
  }
  return <P.Path d={d + "Z"} fill={fill} />;
}

function Aperture({ P, x, y, r, color }: { P: Prims; x: number; y: number; r: number; color: string }) {
  return (
    <P.G>
      <P.Circle cx={x} cy={y} r={r} stroke={color} strokeWidth={1.4} fill="none" />
      {Array.from({ length: 6 }, (_, k) => {
        const a = rad(k * 60);
        const b = rad(k * 60 + 105);
        return <P.Line key={k} x1={x + Math.cos(a) * r} y1={y + Math.sin(a) * r} x2={x + Math.cos(b) * r * 0.42} y2={y + Math.sin(b) * r * 0.42} stroke={color} strokeWidth={1.1} />;
      })}
    </P.G>
  );
}

// ─── Panel and per-theme composition ─────────────────────────────────────────

function Panel({ P, t }: { P: Prims; t: QuoteTheme }) {
  const { shape, color, inset: i, border } = t.panel;
  const stroke = border ? { stroke: border, strokeWidth: 1.2 } : {};
  if (shape === "arch") {
    const r = (W - 2 * i) / 2;
    const bottom = H - i - 16;
    return <P.Path d={`M ${pt(i, bottom)} L ${pt(i, i + r)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${pt(W - i, i + r)} L ${pt(W - i, bottom)} Z`} fill={color} {...stroke} />;
  }
  if (shape === "rounded") return <P.Rect x={i} y={i} width={W - 2 * i} height={H - 2 * i} rx={18} fill={color} {...stroke} />;
  return <P.Rect x={i} y={i} width={W - 2 * i} height={H - 2 * i} fill={color} {...stroke} />;
}

function Ornament({ P, t }: { P: Prims; t: QuoteTheme }) {
  const [a, b, c] = t.tones;
  const i = t.panel.inset;
  switch (t.ornament) {
    case "leaves":
      return (
        <P.G>
          <Branch P={P} p0={[-12, 190]} p1={[120, 150]} p2={[268, 86]} tones={[a, b, c]} count={8} size={52} />
          <Branch P={P} p0={[14, 96]} p1={[52, 70]} p2={[84, 22]} tones={[b, a, c]} count={4} size={36} />
          {[[-126, 150], [-108, 122], [-146, 104], [-92, 92], [-160, 70]].map(([deg, len], k) => (
            <P.Path key={k} d={leaf(W + 14, H + 6 - k * 10, len, len * 0.19, deg)} fill={k % 2 ? b : a} opacity={0.86} />
          ))}
          <P.Path d={leaf(W - 30, H + 10, 110, 16, -100)} fill={a} opacity={0.95} />
        </P.G>
      );
    case "thoranam":
      return (
        <P.G>
          <Thoranam P={P} x0={i} x1={W - i} y={i} rope={a} />
          <BananaTree P={P} x={i + 18} y={H - i - 1} s={0.92} />
          <BananaTree P={P} x={W - i - 18} y={H - i - 1} s={0.92} flip />
        </P.G>
      );
    case "kuthuvilakku":
      return (
        <P.G>
          <P.Rect x={i + 8} y={i + 8} width={W - 2 * i - 16} height={H - 2 * i - 16} stroke={a} strokeWidth={0.7} fill="none" />
          <P.Rect x={i + 11} y={i + 11} width={W - 2 * i - 22} height={H - 2 * i - 22} stroke={a} strokeWidth={0.35} fill="none" />
          {/* five-dot kolam mark at the top */}
          {[[0, 0], [-7, 7], [7, 7], [0, 14], [0, 7]].map(([dx, dy], k) => <P.Circle key={k} cx={W / 2 + dx} cy={i + 26 + dy} r={k === 4 ? 2.4 : 1.8} fill={k === 4 ? b : a} />)}
          <Kuthuvilakku P={P} x={i + 34} y={H - i - 12} s={0.88} />
          <Kuthuvilakku P={P} x={W - i - 34} y={H - i - 12} s={0.88} />
        </P.G>
      );
    case "pattu":
      return (
        <P.G>
          <PattuBand P={P} top h={62} body={t.page} stripe={b} zari={a} />
          <PattuBand P={P} top={false} h={62} body={t.page} stripe={b} zari={a} />
          <P.Line x1={i - 7} y1={62} x2={i - 7} y2={H - 62} stroke={a} strokeWidth={1.2} />
          <P.Line x1={W - i + 7} y1={62} x2={W - i + 7} y2={H - 62} stroke={a} strokeWidth={1.2} />
        </P.G>
      );
    case "thamarai":
      return (
        <P.G>
          <Lotus P={P} x={W / 2} y={H - i - 10} s={0.9} />
          <LotusBud P={P} x={i + 10} y={i + 74} deg={-60} />
          <LotusBud P={P} x={W - i - 10} y={i + 74} deg={-120} />
        </P.G>
      );
    case "kolam":
      return (
        <P.G>
          <KolamCorner P={P} x={i + 16} y={i + 16} sx={1} sy={1} color={a} />
          <KolamCorner P={P} x={W - i - 16} y={i + 16} sx={-1} sy={1} color={a} />
          <KolamCorner P={P} x={i + 16} y={H - i - 16} sx={1} sy={-1} color={a} />
          <KolamCorner P={P} x={W - i - 16} y={H - i - 16} sx={-1} sy={-1} color={a} />
          <Pookolam P={P} x={W / 2} y={i + 30} r={22} />
        </P.G>
      );
    case "bunting":
      return (
        <P.G>
          <Bunting P={P} x0={i + 8} x1={W - i - 8} y={i + 10} sag={13} string={c} />
          <Balloon P={P} x={W - i - 44} y={H - i - 140} fill={BUNTING[0]} string={c} tail={92} />
          <Balloon P={P} x={W - i - 24} y={H - i - 118} fill={BUNTING[3]} string={c} tail={72} />
          <Balloon P={P} x={W - i - 52} y={H - i - 104} fill={BUNTING[2]} string={c} tail={60} />
          <Star P={P} x={i + 26} y={H - i - 70} r={6} fill={b} />
          <Star P={P} x={i + 42} y={H - i - 44} r={4} fill={BUNTING[4]} />
          <Star P={P} x={i + 20} y={H - i - 30} r={3.4} fill={BUNTING[3]} />
        </P.G>
      );
    case "aperture":
      return (
        <P.G>
          <P.Rect x={i + 10} y={i + 10} width={W - 2 * i - 20} height={H - 2 * i - 20} stroke={a} strokeWidth={0.8} fill="none" />
          <Aperture P={P} x={i + 34} y={i + 34} r={12} color={a} />
          <P.Rect x={W - i - 64} y={H - i - 22} width={44} height={3} fill={a} />
        </P.G>
      );
  }
}

/** The whole page artwork for a theme: background, panel and ornaments. */
export function ThemeArt({ P, t }: { P: Prims; t: QuoteTheme }) {
  return (
    <P.G>
      <P.Rect x={0} y={0} width={W} height={H} fill={t.page} />
      <Panel P={P} t={t} />
      <Ornament P={P} t={t} />
    </P.G>
  );
}
