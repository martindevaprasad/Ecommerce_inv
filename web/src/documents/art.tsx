/**
 * Quotation artwork — Tamil, Hindu, Christian, Muslim and event motifs drawn as vectors.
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

function Star({ P, x, y, r, fill, n = 5, inner = 0.45 }: { P: Prims; x: number; y: number; r: number; fill: string; n?: number; inner?: number }) {
  let d = "";
  for (let k = 0; k < n * 2; k++) {
    const rr = k % 2 ? r * inner : r;
    const a = rad(-90 + (k * 180) / n);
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

const tf = (x: number, y: number, sx: number, sy = sx, deg = 0) => `translate(${x.toFixed(1)}, ${y.toFixed(1)})${deg ? ` rotate(${deg})` : ""} scale(${sx.toFixed(3)}, ${sy.toFixed(3)})`;

// ─── Gopuram (temple tower) ──────────────────────────────────────────────────

/** Temple tower standing at (x, y), about 86 × s tall: gateway, five tiers, barrel roof and kalasams. */
function Gopuram({ P, x, y, s }: { P: Prims; x: number; y: number; s: number }) {
  const tiers: ReactNode[] = [];
  for (let k = 0; k < 5; k++) {
    const w = 80 - k * 13;
    const top = -16 - (k + 1) * 10;
    const niches = Math.max(2, 6 - k);
    tiers.push(
      <P.G key={k}>
        <P.Rect x={-w / 2} y={top} width={w} height={10} fill={k % 2 ? C.brassMid : C.brass} />
        <P.Rect x={-w / 2 - 2} y={top} width={w + 4} height={1.8} fill={C.brassDark} />
        {Array.from({ length: niches }, (_, n) => {
          const nx = -w / 2 + ((n + 0.5) * w) / niches;
          return <P.Path key={n} d={`M ${pt(nx - 2, top + 9)} L ${pt(nx - 2, top + 5)} Q ${pt(nx, top + 2.6)} ${pt(nx + 2, top + 5)} L ${pt(nx + 2, top + 9)} Z`} fill={C.brassDark} opacity={0.55} />;
        })}
      </P.G>,
    );
  }
  return (
    <P.G transform={tf(x, y, s)}>
      <P.Rect x={-46} y={-16} width={92} height={16} fill={C.brass} />
      <P.Rect x={-48} y={-16} width={96} height={2} fill={C.brassDark} />
      <P.Path d="M -8 0 L -8 -8 Q 0 -15 8 -8 L 8 0 Z" fill="#5a1d0a" />
      {tiers}
      <P.Path d="M -16 -66 L 16 -66 Q 19 -79 0 -81 Q -19 -79 -16 -66 Z" fill={C.brassMid} stroke={C.brassDark} strokeWidth={0.8} />
      {[-10, 0, 10].map((kx) => (
        <P.G key={kx}>
          <P.Circle cx={kx} cy={-83} r={2.3} fill={C.marigoldHeart} />
          <P.Line x1={kx} y1={-85} x2={kx} y2={-90} stroke={C.marigoldHeart} strokeWidth={1.2} />
        </P.G>
      ))}
    </P.G>
  );
}

/** Bell hanging from (x, y), about 42 × s tall. Used for temple bells and church wedding bells. */
function Bell({ P, x, y, s, deg = 0, body, rim }: { P: Prims; x: number; y: number; s: number; deg?: number; body: string; rim: string }) {
  return (
    <P.G transform={tf(x, y, s, s, deg)}>
      <P.Circle cx={0} cy={-2} r={2.6} fill="none" stroke={rim} strokeWidth={1.4} />
      <P.Path d="M -4 0 C -12 2 -13 18 -14 27 Q -16 31 -20 33 L 20 33 Q 16 31 14 27 C 13 18 12 2 4 0 Z" fill={body} />
      <P.Path d="M -6 5 C -9 11 -10 18 -10.5 26" stroke="#ffffff" strokeWidth={1.4} fill="none" opacity={0.45} />
      <P.Rect x={-21} y={32} width={42} height={4} rx={2} fill={rim} />
      <P.Circle cx={0} cy={39.5} r={3.6} fill={rim} />
    </P.G>
  );
}

// ─── Malligai (jasmine strings) ──────────────────────────────────────────────

const JASMINE = { bud: "#ffffff", outline: "#7c9a5e", thread: "#6b8e4e", rose: "#c2255c", roseLight: "#f06595", kanakambaram: "#fd7e14" };

function Rose({ P, x, y, r, fill = JASMINE.rose }: { P: Prims; x: number; y: number; r: number; fill?: string }) {
  return (
    <P.G>
      <P.Circle cx={x} cy={y} r={r} fill={fill} />
      <P.Circle cx={x - r * 0.15} cy={y - r * 0.1} r={r * 0.55} fill={JASMINE.roseLight} opacity={0.75} />
      <P.Circle cx={x} cy={y} r={r * 0.22} fill={fill} />
    </P.G>
  );
}

/** A string of jasmine buds along a quadratic curve, with a rose every few buds. */
function JasmineString({ P, p0, p1, p2, n, tassel }: { P: Prims; p0: [number, number]; p1: [number, number]; p2: [number, number]; n: number; tassel?: boolean }) {
  const buds: ReactNode[] = [];
  for (let k = 0; k <= n; k++) {
    const { x, y, deg } = onCurve(p0, p1, p2, k / n);
    if (k % 7 === 3) {
      buds.push(<Rose key={k} P={P} x={x} y={y} r={3.6} fill={k % 14 === 3 ? JASMINE.rose : JASMINE.kanakambaram} />);
      continue;
    }
    buds.push(
      <P.G key={k}>
        <P.Path d={leaf(x, y, 7.5, 2.5, deg + 68)} fill={JASMINE.bud} stroke={JASMINE.outline} strokeWidth={0.5} />
        <P.Path d={leaf(x, y, 7.5, 2.5, deg - 112)} fill={JASMINE.bud} stroke={JASMINE.outline} strokeWidth={0.5} />
      </P.G>,
    );
  }
  const end = onCurve(p0, p1, p2, 1);
  return (
    <P.G>
      <P.Path d={`M ${pt(...p0)} Q ${pt(...p1)} ${pt(...p2)}`} stroke={JASMINE.thread} strokeWidth={0.7} fill="none" />
      {buds}
      {tassel && (
        <P.G>
          {[-24, 0, 24].map((dd) => <P.Path key={dd} d={leaf(end.x, end.y + 3, 10, 2.6, 90 + dd)} fill={JASMINE.bud} stroke={JASMINE.outline} strokeWidth={0.5} />)}
          <Rose P={P} x={end.x} y={end.y + 2} r={4.4} />
        </P.G>
      )}
    </P.G>
  );
}

// ─── Kalasam and agal vilakku ────────────────────────────────────────────────

/** Brass kalasam with mango leaves and a coconut, standing at (x, y), about 72 × s tall. */
function Kalasam({ P, x, y, s }: { P: Prims; x: number; y: number; s: number }) {
  return (
    <P.G transform={tf(x, y, s)}>
      {[-150, -125, -100, -80, -55, -30].map((deg, k) => <P.Path key={deg} d={leaf(0, -47, 28, 6, deg)} fill={k % 2 ? C.leafLight : C.leaf} />)}
      <P.Rect x={-10} y={-5} width={20} height={5} fill={C.brassDark} />
      <P.Path d="M -15 -5 C -27 -14 -27 -36 -12 -42 L -8 -46 L 8 -46 L 12 -42 C 27 -36 27 -14 15 -5 Z" fill={C.brass} />
      <P.Path d="M -16 -34 C -10 -38 10 -38 16 -34" stroke={C.brassLight} strokeWidth={1.4} fill="none" />
      <P.Path d="M -22 -22 Q 0 -16 22 -22" stroke="#c92a2a" strokeWidth={2} fill="none" />
      {[-12, 0, 12].map((dx) => <P.Circle key={dx} cx={dx} cy={-19 + Math.abs(dx) * 0.12} r={1.6} fill="#ffd43b" />)}
      <P.Ellipse cx={0} cy={-46.5} rx={10.5} ry={2.6} fill={C.brassLight} stroke={C.brassDark} strokeWidth={0.6} />
      <P.Ellipse cx={0} cy={-58} rx={9} ry={11} fill="#8b5a2b" />
      <P.Path d="M -4 -67 Q 0 -74 4 -67" stroke="#5c3a1a" strokeWidth={1.4} fill="none" />
      <P.Circle cx={0} cy={-58} r={2} fill="#c92a2a" />
    </P.G>
  );
}

/** Clay oil lamp (agal vilakku) at (x, y), about 22 × s tall with its flame. */
function Diya({ P, x, y, s }: { P: Prims; x: number; y: number; s: number }) {
  return (
    <P.G transform={tf(x, y, s)}>
      <P.Circle cx={13} cy={-12} r={9} fill={C.flameCore} opacity={0.22} />
      <P.Path d="M -12 -4 Q -10 4 0 4 Q 10 4 12 -4 L 17 -7 L 11 -6 Q 0 -3 -12 -4 Z" fill="#b5541c" />
      <P.Ellipse cx={-0.5} cy={-4.4} rx={11.5} ry={2.2} fill="#7a3510" />
      <P.Path d={leaf(14.5, -7, 13, 3.6, -84)} fill={C.flame} />
      <P.Path d={leaf(14.5, -7, 7.5, 1.9, -84)} fill={C.flameCore} />
    </P.G>
  );
}

// ─── Mehendi ─────────────────────────────────────────────────────────────────

const PAISLEY_D = "M 0 8 C -8 8 -10 -1 -5 -6 C -1 -10 5 -10 7 -16 C 9 -9 8 -1 5 4 C 3 7 2 8 0 8 Z";

/** Henna corner: quarter rings, a paisley and vines with leaves running along both edges. Drawn for the top-left corner; sx/sy mirror it. */
function MehendiCorner({ P, x, y, sx, sy, s, color }: { P: Prims; x: number; y: number; sx: 1 | -1; sy: 1 | -1; s: number; color: string }) {
  const vine = (
    <P.G>
      <P.Path d="M 58 7 Q 76 1 94 8 Q 112 15 130 8 Q 140 4 148 7" stroke={color} strokeWidth={1} fill="none" />
      {[[70, 4, -40], [88, 6, 30], [106, 12, -35], [122, 10, 35]].map(([lx, ly, dd], k) => (
        <P.Path key={k} d={leaf(lx, ly, 10, 3.4, dd + (k % 2 ? 0 : -10))} fill="none" stroke={color} strokeWidth={0.8} />
      ))}
      {[154, 160, 165].map((dx, k) => <P.Circle key={dx} cx={dx} cy={7} r={1.4 - k * 0.3} fill={color} />)}
    </P.G>
  );
  return (
    <P.G transform={tf(x, y, sx * s, sy * s)}>
      <P.Path d="M 26 0 A 26 26 0 0 1 0 26" stroke={color} strokeWidth={1.3} fill="none" />
      <P.Path d="M 34 0 A 34 34 0 0 1 0 34" stroke={color} strokeWidth={0.7} fill="none" />
      <P.Path d="M 0 0 L 18 0 A 18 18 0 0 1 0 18 Z" fill={color} />
      {Array.from({ length: 7 }, (_, k) => <P.Circle key={k} cx={Math.cos(rad(k * 15)) * 41} cy={Math.sin(rad(k * 15)) * 41} r={1.6} fill={color} />)}
      <P.G transform="translate(52, 52) rotate(111) scale(2.7, 2.7)">
        <P.Path d={PAISLEY_D} fill="none" stroke={color} strokeWidth={0.42} />
      </P.G>
      <P.G transform="translate(52, 52) rotate(111) scale(1.6, 1.6)">
        <P.Path d={PAISLEY_D} fill="none" stroke={color} strokeWidth={0.6} />
      </P.G>
      <P.Circle cx={52} cy={52} r={2.2} fill={color} />
      {vine}
      <P.G transform="rotate(90) scale(1, -1)">{vine}</P.G>
    </P.G>
  );
}

// ─── Christian: bells, cross, lilies, doves ──────────────────────────────────

function WeddingBells({ P, x, y, s, body, rim, ribbon }: { P: Prims; x: number; y: number; s: number; body: string; rim: string; ribbon: string }) {
  return (
    <P.G>
      <Bell P={P} x={x - 6 * s} y={y} s={s} deg={18} body={body} rim={rim} />
      <Bell P={P} x={x + 6 * s} y={y} s={s} deg={-18} body={body} rim={rim} />
      <P.Path d={leaf(x, y - 3, 17 * s, 6.5 * s, 205)} fill={ribbon} />
      <P.Path d={leaf(x, y - 3, 17 * s, 6.5 * s, -25)} fill={ribbon} />
      <P.Path d={leaf(x, y - 3, 22 * s, 3 * s, 112)} fill={ribbon} />
      <P.Path d={leaf(x, y - 3, 22 * s, 3 * s, 68)} fill={ribbon} />
      <P.Circle cx={x} cy={y - 3} r={3.4 * s} fill={ribbon} />
    </P.G>
  );
}

function Cross({ P, x, y, h, fill }: { P: Prims; x: number; y: number; h: number; fill: string }) {
  return (
    <P.G>
      <P.Rect x={x - h * 0.075} y={y} width={h * 0.15} height={h} fill={fill} />
      <P.Rect x={x - h * 0.3} y={y + h * 0.24} width={h * 0.6} height={h * 0.15} fill={fill} />
    </P.G>
  );
}

/** Open white lily seen from the front. */
function Lily({ P, x, y, r, outline }: { P: Prims; x: number; y: number; r: number; outline: string }) {
  return (
    <P.G>
      {Array.from({ length: 6 }, (_, k) => <P.Path key={k} d={leaf(x, y, r, r * 0.3, k * 60 - 90)} fill="#ffffff" stroke={outline} strokeWidth={0.7} />)}
      {Array.from({ length: 6 }, (_, k) => <P.Path key={`v${k}`} d={leaf(x, y, r * 0.6, r * 0.06, k * 60 - 90)} fill="#f3d9a4" />)}
      {Array.from({ length: 5 }, (_, k) => {
        const a = rad(k * 72 - 60);
        return (
          <P.G key={`s${k}`}>
            <P.Line x1={x} y1={y} x2={x + Math.cos(a) * r * 0.45} y2={y + Math.sin(a) * r * 0.45} stroke="#9c6b1a" strokeWidth={0.6} />
            <P.Circle cx={x + Math.cos(a) * r * 0.45} cy={y + Math.sin(a) * r * 0.45} r={r * 0.06} fill="#9c4a1a" />
          </P.G>
        );
      })}
      <P.Circle cx={x} cy={y} r={r * 0.1} fill="#a9c46c" />
    </P.G>
  );
}

/** Two lilies on a stem with leaves, rising from a bottom corner at (x, y). `sx` -1 mirrors it for the right. */
function LilySpray({ P, x, y, sx, outline }: { P: Prims; x: number; y: number; sx: 1 | -1; outline: string }) {
  return (
    <P.G transform={tf(x, y, sx, 1)}>
      <P.Path d="M 0 0 Q 10 -26 30 -42" stroke={C.leaf} strokeWidth={1.4} fill="none" />
      <P.Path d="M 6 -14 Q 4 -36 10 -52" stroke={C.leaf} strokeWidth={1.2} fill="none" />
      <P.Path d={curvedLeaf([0, 0], [26, -10], [52, -8], 5)} fill={C.leafLight} />
      <P.Path d={curvedLeaf([2, -2], [-2, -26], [6, -42], 4)} fill={C.leaf} />
      <Lily P={P} x={30} y={-46} r={15} outline={outline} />
      <Lily P={P} x={10} y={-58} r={11} outline={outline} />
    </P.G>
  );
}

/** Dove facing right, centred at (x, y), about 60 × s wide. `flip` faces it left. */
function Dove({ P, x, y, s, flip, outline }: { P: Prims; x: number; y: number; s: number; flip?: boolean; outline: string }) {
  const style = { fill: "#ffffff", stroke: outline, strokeWidth: 0.9 };
  return (
    <P.G transform={tf(x, y, flip ? -s : s, s)}>
      <P.Path d="M -20 0 L -34 -8 L -31 2 L -34 10 Z" {...style} />
      <P.Path d="M -22 0 C -10 -10 10 -10 18 -4 C 24 -2 24 4 18 6 C 6 12 -12 10 -22 0 Z" {...style} />
      <P.Path d="M -8 -4 C -6 -26 8 -36 24 -34 C 13 -26 9 -14 7 -4 Z" {...style} />
      <P.Path d="M -2 -10 C 2 -20 8 -26 16 -29" stroke={outline} strokeWidth={0.6} fill="none" />
      <P.Circle cx={20} cy={-7} r={6} {...style} />
      <P.Path d="M 25.5 -8.5 L 31 -6.2 L 25.5 -4.6 Z" fill="#e8a33d" />
      <P.Circle cx={21.5} cy={-8.2} r={0.9} fill="#2b2b2b" />
    </P.G>
  );
}

function Rings({ P, x, y, r, color }: { P: Prims; x: number; y: number; r: number; color: string }) {
  return (
    <P.G>
      <P.Circle cx={x - r * 0.55} cy={y} r={r} stroke={color} strokeWidth={r * 0.24} fill="none" />
      <P.Circle cx={x + r * 0.55} cy={y} r={r} stroke={color} strokeWidth={r * 0.24} fill="none" />
      <P.Path d={`M ${pt(x + r * 0.55, y - r * 1.5)} L ${pt(x + r * 0.85, y - r * 1.18)} L ${pt(x + r * 0.55, y - r * 0.98)} L ${pt(x + r * 0.25, y - r * 1.18)} Z`} fill="#e7f5ff" stroke={color} strokeWidth={0.5} />
    </P.G>
  );
}

// ─── Muslim: crescent, eight-point stars, lanterns ───────────────────────────

/** Crescent moon of radius r centred at (x, y), opening to the right, tilted by `deg`. */
function Crescent({ P, x, y, r, deg = -20, fill }: { P: Prims; x: number; y: number; r: number; deg?: number; fill: string }) {
  const p1 = pt(r * 0.5, -r * 0.866);
  const p2 = pt(r * 0.5, r * 0.866);
  const R = (r * 0.901).toFixed(2);
  return (
    <P.G transform={tf(x, y, 1, 1, deg)}>
      <P.Path d={`M ${p1} A ${r} ${r} 0 1 0 ${p2} A ${R} ${R} 0 1 1 ${p1} Z`} fill={fill} />
    </P.G>
  );
}

/** Rub el Hizb style star: two overlapping squares with a ring inside. */
function OctoStar({ P, x, y, r, fill, hole }: { P: Prims; x: number; y: number; r: number; fill: string; hole: string }) {
  const sq = (off: number) => Array.from({ length: 4 }, (_, k) => `${k ? "L" : "M"} ${pt(x + Math.cos(rad(off + k * 90)) * r, y + Math.sin(rad(off + k * 90)) * r)}`).join(" ") + " Z";
  return (
    <P.G>
      <P.Path d={sq(0)} fill={fill} />
      <P.Path d={sq(45)} fill={fill} />
      <P.Circle cx={x} cy={y} r={r * 0.42} fill={hole} />
      <P.Circle cx={x} cy={y} r={r * 0.2} fill={fill} />
    </P.G>
  );
}

/** Hanging lantern (fanoos) on a chain from (x, top) down to (x, y), about 44 × s tall below that. */
function Lantern({ P, x, y, top, s, metal, glow }: { P: Prims; x: number; y: number; top: number; s: number; metal: string; glow: string }) {
  return (
    <P.G>
      <P.Line x1={x} y1={top} x2={x} y2={y - 8 * s} stroke={metal} strokeWidth={0.8} />
      <P.G transform={tf(x, y, s)}>
        <P.Circle cx={0} cy={16} r={20} fill={glow} opacity={0.18} />
        <P.Circle cx={0} cy={-8} r={2.2} fill="none" stroke={metal} strokeWidth={1.1} />
        <P.Path d="M -3 -6 L 3 -6 L 7 0 L -7 0 Z" fill={metal} />
        <P.Path d="M -9 1 L 9 1 L 11.5 14 L 9 29 L -9 29 L -11.5 14 Z" fill={metal} />
        <P.Path d="M -6 4 L -1.5 4 L -1.5 26 L -6 26 L -8 14 Z" fill={glow} />
        <P.Path d="M 1.5 4 L 6 4 L 8 14 L 6 26 L 1.5 26 Z" fill={glow} />
        <P.Path d="M -9 29 L 9 29 L 4 35 L -4 35 Z" fill={metal} />
        <P.Path d={leaf(0, 35, 9, 1.8, 90)} fill={metal} />
      </P.G>
    </P.G>
  );
}

// ─── Events: bangles, confetti, fairy lights ─────────────────────────────────

const BANGLES = ["#2b8a3e", "#c92a2a", "#e0a526", "#2b8a3e", "#d6336c", "#e0a526", "#2b8a3e", "#c92a2a"];

/** A stack of glass bangles (valayal), tilted by `deg`. */
function Bangles({ P, x, y, deg }: { P: Prims; x: number; y: number; deg: number }) {
  return (
    <P.G transform={tf(x, y, 1, 1, deg)}>
      {BANGLES.map((c, k) => (
        <P.G key={k}>
          <P.Ellipse cx={0} cy={k * 3.6} rx={20} ry={6.5} fill="none" stroke={c} strokeWidth={2.6} />
          <P.Circle cx={-11} cy={k * 3.6 + 5} r={0.9} fill="#ffffff" opacity={0.7} />
        </P.G>
      ))}
    </P.G>
  );
}

function MarigoldSwag({ P, x0, x1, y, sag, count, rope }: { P: Prims; x0: number; x1: number; y: number; sag: number; count: number; rope: string }) {
  const p0: [number, number] = [x0, y];
  const p1: [number, number] = [(x0 + x1) / 2, y + sag * 2];
  const p2: [number, number] = [x1, y];
  return (
    <P.G>
      <P.Path d={`M ${pt(...p0)} Q ${pt(...p1)} ${pt(...p2)}`} stroke={rope} strokeWidth={1} fill="none" />
      {Array.from({ length: count }, (_, k) => {
        const { x, y: yy, deg } = onCurve(p0, p1, p2, (k + 0.5) / count);
        return (
          <P.G key={k}>
            {k % 2 === 0 && <P.Path d={leaf(x, yy, 13, 3.4, deg + 90)} fill={C.leaf} />}
            {k % 3 === 1 ? <Rose P={P} x={x} y={yy} r={5} /> : <Marigold P={P} x={x} y={yy} r={5.6} />}
          </P.G>
        );
      })}
    </P.G>
  );
}

const CONFETTI = ["#e8590c", "#f59f00", "#0ca678", "#1c7ed6", "#d6336c", "#7048e8"];

/** Confetti scattered in a box, the same every time (seeded). */
function Confetti({ P, x, y, w, h, n, seed }: { P: Prims; x: number; y: number; w: number; h: number; n: number; seed: number }) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bits: ReactNode[] = [];
  for (let k = 0; k < n; k++) {
    const cx = x + rnd() * w;
    const cy = y + rnd() * h;
    const fill = CONFETTI[k % CONFETTI.length];
    const kind = k % 3;
    const a = rnd() * 180;
    if (kind === 0) bits.push(<P.Circle key={k} cx={cx} cy={cy} r={1.6 + rnd() * 1.4} fill={fill} />);
    else if (kind === 1) bits.push(<P.Line key={k} x1={cx} y1={cy} x2={cx + Math.cos(rad(a)) * 6} y2={cy + Math.sin(rad(a)) * 6} stroke={fill} strokeWidth={2.4} />);
    else bits.push(<P.Path key={k} d={`M ${pt(cx, cy - 3)} L ${pt(cx + 3, cy + 2.4)} L ${pt(cx - 3, cy + 2.4)} Z`} fill={fill} />);
  }
  return <P.G>{bits}</P.G>;
}

/** A curly ribbon streamer from (x, y) heading right (dir 1) or left (dir -1). */
function Streamer({ P, x, y, dir, color }: { P: Prims; x: number; y: number; dir: 1 | -1; color: string }) {
  let d = `M ${pt(x, y)}`;
  for (let k = 0; k < 4; k++) {
    const bx = x + dir * (k * 16);
    d += ` Q ${pt(bx + dir * 4, y + 14 + k * 5)} ${pt(bx + dir * 10, y + 6 + k * 5)} Q ${pt(bx + dir * 14, y - 2 + k * 5)} ${pt(bx + dir * 16, y + 8 + k * 5)}`;
  }
  return <P.Path d={d} stroke={color} strokeWidth={1.6} fill="none" />;
}

function Bulb({ P, x, y, glow }: { P: Prims; x: number; y: number; glow: string }) {
  return (
    <P.G>
      <P.Circle cx={x} cy={y + 4} r={7.5} fill={glow} opacity={0.28} />
      <P.Rect x={x - 1.6} y={y - 1} width={3.2} height={2.6} fill="#495057" />
      <P.Ellipse cx={x} cy={y + 4.6} rx={2.8} ry={3.8} fill="#ffb100" />
      <P.Ellipse cx={x - 0.8} cy={y + 3.6} rx={0.9} ry={1.6} fill="#fff3bf" />
    </P.G>
  );
}

/** Fairy lights draped in swags from x0 to x1. */
function LightSwags({ P, x0, x1, y, sag, swags, per, wire, glow }: { P: Prims; x0: number; x1: number; y: number; sag: number; swags: number; per: number; wire: string; glow: string }) {
  const step = (x1 - x0) / swags;
  const parts: ReactNode[] = [];
  for (let k = 0; k < swags; k++) {
    const p0: [number, number] = [x0 + k * step, y];
    const p1: [number, number] = [x0 + (k + 0.5) * step, y + sag * 2];
    const p2: [number, number] = [x0 + (k + 1) * step, y];
    parts.push(<P.Path key={`w${k}`} d={`M ${pt(...p0)} Q ${pt(...p1)} ${pt(...p2)}`} stroke={wire} strokeWidth={0.9} fill="none" />);
    for (let b = 0; b < per; b++) {
      const at = onCurve(p0, p1, p2, (b + 0.5) / per);
      parts.push(<Bulb key={`b${k}-${b}`} P={P} x={at.x} y={at.y} glow={glow} />);
    }
  }
  return <P.G>{parts}</P.G>;
}

/** Pointed (mihrab) arch outline at the given inset; `spring` is where the sides start to curve. */
function mihrab(i: number, spring: number, bottom = H - i) {
  return `M ${pt(i, bottom)} L ${pt(i, i + spring)} C ${pt(i, i + spring * 0.45)} ${pt(W / 2 - 70, i + 40)} ${pt(W / 2, i)} C ${pt(W / 2 + 70, i + 40)} ${pt(W - i, i + spring * 0.45)} ${pt(W - i, i + spring)} L ${pt(W - i, bottom)} Z`;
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
  if (shape === "mihrab") return <P.Path d={mihrab(i, 150)} fill={color} {...stroke} />;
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
    case "gopuram":
      return (
        <P.G>
          <P.Rect x={i + 8} y={i + 8} width={W - 2 * i - 16} height={H - 2 * i - 16} stroke={a} strokeWidth={0.8} fill="none" />
          <Gopuram P={P} x={W / 2} y={i + 78} s={0.76} />
          {[i + 30, W - i - 30].map((bx) => (
            <P.G key={bx}>
              <P.Line x1={bx} y1={i} x2={bx} y2={i + 26} stroke={C.brassDark} strokeWidth={0.8} />
              <Bell P={P} x={bx} y={i + 28} s={0.5} body={C.brass} rim={C.brassDark} />
            </P.G>
          ))}
          {[-1, 1].map((d) => <Diya key={d} P={P} x={W / 2 + d * 26 - 6} y={H - i - 16} s={0.85} />)}
        </P.G>
      );
    case "malligai":
      return (
        <P.G>
          <JasmineString P={P} p0={[i + 4, i + 6]} p1={[W / 2, i + 64]} p2={[W - i - 4, i + 6]} n={46} />
          <JasmineString P={P} p0={[i + 14, i + 8]} p1={[i + 17, i + 120]} p2={[i + 14, i + 230]} n={24} tassel />
          <JasmineString P={P} p0={[W - i - 14, i + 8]} p1={[W - i - 17, i + 120]} p2={[W - i - 14, i + 230]} n={24} tassel />
          <P.Line x1={i + 30} y1={H - i - 14} x2={W - i - 30} y2={H - i - 14} stroke={a} strokeWidth={0.8} />
          <Rose P={P} x={W / 2} y={H - i - 14} r={4.6} />
        </P.G>
      );
    case "kalasam":
      return (
        <P.G>
          <P.Rect x={i + 8} y={i + 8} width={W - 2 * i - 16} height={H - 2 * i - 16} stroke={a} strokeWidth={0.8} fill="none" />
          <Kalasam P={P} x={W / 2} y={i + 78} s={0.88} />
          {[-2, -1, 0, 1, 2].map((d) => <Diya key={d} P={P} x={W / 2 + d * 40 - 6} y={H - i - 16} s={0.9} />)}
        </P.G>
      );
    case "mehendi":
      return (
        <P.G>
          <MehendiCorner P={P} x={i + 6} y={i + 6} sx={1} sy={1} s={0.82} color={a} />
          <MehendiCorner P={P} x={W - i - 6} y={i + 6} sx={-1} sy={1} s={0.82} color={a} />
          <MehendiCorner P={P} x={i + 6} y={H - i - 6} sx={1} sy={-1} s={0.82} color={a} />
          <MehendiCorner P={P} x={W - i - 6} y={H - i - 6} sx={-1} sy={-1} s={0.82} color={a} />
        </P.G>
      );
    case "bells":
      return (
        <P.G>
          <P.Rect x={i + 8} y={i + 8} width={W - 2 * i - 16} height={H - 2 * i - 16} stroke={a} strokeWidth={0.7} fill="none" />
          <Cross P={P} x={W / 2} y={i + 12} h={20} fill={a} />
          <WeddingBells P={P} x={W / 2} y={i + 42} s={0.62} body={a} rim={C.brassDark} ribbon={c} />
          <LilySpray P={P} x={i + 12} y={H - i - 10} sx={1} outline={a} />
          <LilySpray P={P} x={W - i - 12} y={H - i - 10} sx={-1} outline={a} />
        </P.G>
      );
    case "dove":
      return (
        <P.G>
          <Dove P={P} x={W / 2 - 40} y={i + 54} s={0.9} outline={t.accent} />
          <Dove P={P} x={W / 2 + 40} y={i + 54} s={0.9} flip outline={t.accent} />
          <Rings P={P} x={W / 2} y={i + 58} r={7} color={a} />
          <Branch P={P} p0={[W / 2 - 4, H - i - 16]} p1={[W / 2 - 60, H - i - 8]} p2={[W / 2 - 120, H - i - 22]} tones={[c, "#8aa04a", "#6b5a2e"]} count={8} size={18} />
          <Branch P={P} p0={[W / 2 + 4, H - i - 16]} p1={[W / 2 + 60, H - i - 8]} p2={[W / 2 + 120, H - i - 22]} tones={[c, "#8aa04a", "#6b5a2e"]} count={8} size={18} />
        </P.G>
      );
    case "nikah":
      return (
        <P.G>
          <P.Path d={mihrab(i + 9, 141)} stroke={a} strokeWidth={0.7} fill="none" />
          <Crescent P={P} x={W / 2 - 3} y={i + 58} r={15} fill={a} />
          <Star P={P} x={W / 2 + 7} y={i + 53} r={5.2} n={5} fill={a} />
          {[[1, 1], [-1, 1]].map(([sx]) =>
            [[0, 0], [1, 0], [0, 1], [2, 0], [1, 1], [0, 2]].map(([gx, gy], k) => (
              <OctoStar key={`${sx}-${k}`} P={P} x={(sx > 0 ? i + 24 : W - i - 24) + sx * gx * 20} y={H - i - 24 - gy * 20} r={k < 1 ? 8 : 6} fill={a} hole={t.panel.color} />
            )),
          )}
        </P.G>
      );
    case "qandeel":
      return (
        <P.G>
          <P.Rect x={i + 8} y={i + 8} width={W - 2 * i - 16} height={H - 2 * i - 16} stroke={a} strokeWidth={0.7} fill="none" />
          <Lantern P={P} x={i + 22} y={i + 40} top={i} s={0.85} metal={a} glow={c} />
          <Lantern P={P} x={i + 46} y={i + 74} top={i} s={0.85} metal={a} glow={c} />
          <Lantern P={P} x={W - i - 22} y={i + 40} top={i} s={0.85} metal={a} glow={c} />
          <Lantern P={P} x={W - i - 46} y={i + 74} top={i} s={0.85} metal={a} glow={c} />
          <Crescent P={P} x={W / 2 - 2} y={i + 32} r={11} fill={a} />
          {[[-34, 22, 3.2], [30, 18, 2.6], [46, 34, 2], [-50, 36, 2.2]].map(([dx, dy, r], k) => <Star key={k} P={P} x={W / 2 + dx} y={i + dy} r={r} fill={a} />)}
          {Array.from({ length: Math.floor((W - 2 * i - 60) / 26) + 1 }, (_, k) => <OctoStar key={k} P={P} x={i + 30 + k * 26} y={H - i - 18} r={4.6} fill={a} hole={t.panel.color} />)}
        </P.G>
      );
    case "valaikaapu":
      return (
        <P.G>
          <MarigoldSwag P={P} x0={i + 8} x1={W - i - 8} y={i + 8} sag={14} count={19} rope={b} />
          <Bangles P={P} x={i + 44} y={H - i - 54} deg={-22} />
          <Bangles P={P} x={W - i - 44} y={H - i - 54} deg={22} />
        </P.G>
      );
    case "confetti":
      return (
        <P.G>
          <Confetti P={P} x={i + 10} y={i + 8} w={W - 2 * i - 20} h={44} n={46} seed={7} />
          <Streamer P={P} x={i + 10} y={i + 14} dir={1} color={CONFETTI[4]} />
          <Streamer P={P} x={W - i - 10} y={i + 14} dir={-1} color={CONFETTI[3]} />
          <Confetti P={P} x={i + 10} y={H - i - 40} w={70} h={30} n={14} seed={11} />
          <Confetti P={P} x={W - i - 80} y={H - i - 40} w={70} h={30} n={14} seed={23} />
        </P.G>
      );
    case "lights":
      return (
        <P.G>
          <LightSwags P={P} x0={i + 2} x1={W - i - 2} y={i + 2} sag={12} swags={3} per={6} wire={b} glow={a} />
          {[i + 12, W - i - 12].map((lx) => (
            <P.G key={lx}>
              <P.Path d={`M ${pt(lx, i + 2)} Q ${pt(lx + (lx < W / 2 ? 6 : -6), i + 110)} ${pt(lx, i + 220)}`} stroke={b} strokeWidth={0.9} fill="none" />
              {Array.from({ length: 8 }, (_, k) => <Bulb key={k} P={P} x={lx + (lx < W / 2 ? 3 : -3) * Math.sin((k / 8) * Math.PI)} y={i + 26 + k * 26} glow={a} />)}
            </P.G>
          ))}        </P.G>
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
