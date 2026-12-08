import { Circle, G, Line, Path, Rect, Svg, View } from "@react-pdf/renderer";
import type { ReactNode } from "react";
import type { QuoteTheme } from "./themes";

/** A4 in PDF points. */
export const W = 595.28;
export const H = 841.89;

const rad = (deg: number) => (deg * Math.PI) / 180;
const pt = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;

/** A pointed leaf starting at (x, y), `len` long and `w` wide, pointing along `deg`. */
function leaf(x: number, y: number, len: number, w: number, deg: number) {
  const c = Math.cos(rad(deg));
  const s = Math.sin(rad(deg));
  const at = (along: number, across: number) => pt(x + along * c - across * s, y + along * s + across * c);
  return `M ${at(0, 0)} C ${at(len * 0.3, -w)} ${at(len * 0.75, -w * 0.8)} ${at(len, 0)} C ${at(len * 0.75, w * 0.8)} ${at(len * 0.3, w)} ${at(0, 0)} Z`;
}

/** Point on a quadratic curve, plus the direction it is heading in degrees. */
function onCurve(p0: [number, number], p1: [number, number], p2: [number, number], t: number) {
  const x = (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0];
  const y = (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1];
  const dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
  const dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
  return { x, y, deg: (Math.atan2(dy, dx) * 180) / Math.PI };
}

function Branch({ p0, p1, p2, tones, count = 7, size = 46 }: { p0: [number, number]; p1: [number, number]; p2: [number, number]; tones: string[]; count?: number; size?: number }) {
  const leaves: ReactNode[] = [];
  for (let i = 0; i < count; i++) {
    const t = 0.16 + (i / count) * 0.84;
    const { x, y, deg } = onCurve(p0, p1, p2, t);
    const side = i % 2 ? 1 : -1;
    const len = size * (0.72 + ((i * 37) % 30) / 100) * (1 - t * 0.25);
    leaves.push(<Path key={i} d={leaf(x, y, len, len * 0.2, deg + side * (38 + ((i * 13) % 14)))} fill={tones[i % 2]} opacity={0.62 + ((i * 7) % 3) * 0.1} />);
  }
  const end = onCurve(p0, p1, p2, 1);
  return (
    <G>
      <Path d={`M ${pt(...p0)} Q ${pt(...p1)} ${pt(...p2)}`} stroke={tones[2]} strokeWidth={1.6} fill="none" />
      {leaves}
      <Path d={leaf(end.x, end.y, size * 0.7, size * 0.14, end.deg)} fill={tones[1]} opacity={0.75} />
    </G>
  );
}

function Flower({ x, y, r, petal, centre }: { x: number; y: number; r: number; petal: string; centre: string }) {
  return (
    <G>
      {[0, 72, 144, 216, 288].map((a) => (
        <Path key={a} d={leaf(x, y, r, r * 0.42, a - 90)} fill={petal} opacity={0.85} />
      ))}
      <Circle cx={x} cy={y} r={r * 0.16} fill={centre} />
    </G>
  );
}

/** Half-medallion of scalloped rings, opening downwards (flip = upwards). */
function Medallion({ cx, cy, r, tones, flip }: { cx: number; cy: number; r: number; tones: string[]; flip?: boolean }) {
  const dir = flip ? -1 : 1;
  const arc = (rr: number) => `M ${pt(cx - rr, cy)} A ${rr} ${rr} 0 0 ${flip ? 1 : 0} ${pt(cx + rr, cy)}`;
  const petals: ReactNode[] = [];
  for (let i = 0; i <= 12; i++) {
    const a = rad(180 * (i / 12));
    petals.push(<Circle key={i} cx={cx - Math.cos(a) * r * 0.82} cy={cy + dir * Math.sin(a) * r * 0.82} r={r * 0.085} fill="none" stroke={tones[0]} strokeWidth={0.9} />);
  }
  for (let i = 0; i < 8; i++) {
    const deg = flip ? -(11.25 + i * 22.5) : 11.25 + i * 22.5;
    petals.push(<Path key={`p${i}`} d={leaf(cx - Math.cos(rad(Math.abs(deg))) * r * 0.2, cy + dir * Math.sin(rad(Math.abs(deg))) * r * 0.2, r * 0.42, r * 0.07, flip ? 180 + Math.abs(deg) : 180 - Math.abs(deg))} fill={tones[1]} opacity={0.7} />);
  }
  return (
    <G>
      <Path d={arc(r)} stroke={tones[0]} strokeWidth={1.2} fill="none" />
      <Path d={arc(r * 0.66)} stroke={tones[0]} strokeWidth={0.8} fill="none" />
      <Path d={arc(r * 0.2)} stroke={tones[0]} strokeWidth={0.8} fill={tones[1]} />
      {petals}
    </G>
  );
}

function ornament(t: QuoteTheme) {
  const [a, b, c] = t.tones;
  const i = t.panel.inset;
  switch (t.ornament) {
    case "leaves":
      return (
        <G>
          <Branch p0={[-12, 190]} p1={[120, 150]} p2={[268, 86]} tones={[a, b, c]} count={8} size={52} />
          <Branch p0={[14, 96]} p1={[52, 70]} p2={[84, 22]} tones={[b, a, c]} count={4} size={36} />
          {[[-126, 150], [-108, 122], [-146, 104], [-92, 92], [-160, 70]].map(([deg, len], k) => (
            <Path key={k} d={leaf(W + 14, H + 6 - k * 10, len, len * 0.19, deg)} fill={k % 2 ? b : a} opacity={0.86} />
          ))}
          <Path d={leaf(W - 30, H + 10, 110, 16, -100)} fill={a} opacity={0.95} />
        </G>
      );
    case "florals":
      return (
        <G>
          <Branch p0={[-10, 170]} p1={[70, 120]} p2={[150, 96]} tones={[c, c, c]} count={5} size={34} />
          <Flower x={62} y={74} r={40} petal={b} centre={a} />
          <Flower x={122} y={40} r={26} petal={a} centre={b} />
          <Flower x={28} y={132} r={22} petal={a} centre={b} />
          <Branch p0={[W + 10, H - 170]} p1={[W - 60, H - 120]} p2={[W - 150, H - 96]} tones={[c, c, c]} count={5} size={34} />
          <Flower x={W - 62} y={H - 70} r={42} petal={b} centre={a} />
          <Flower x={W - 128} y={H - 36} r={26} petal={a} centre={b} />
          <Flower x={W - 26} y={H - 134} r={22} petal={a} centre={b} />
        </G>
      );
    case "deco": {
      const fan = (cx: number, cy: number, sx: number, sy: number) => (
        <G key={`${cx}-${cy}`}>
          {[26, 44, 62].map((r) => (
            <Path key={r} d={`M ${pt(cx + sx * r, cy)} A ${r} ${r} 0 0 ${sx * sy > 0 ? 1 : 0} ${pt(cx, cy + sy * r)}`} stroke={a} strokeWidth={0.9} fill="none" />
          ))}
          {[15, 45, 75].map((deg) => (
            <Line key={deg} x1={cx} y1={cy} x2={cx + sx * Math.cos(rad(deg)) * 74} y2={cy + sy * Math.sin(rad(deg)) * 74} stroke={b} strokeWidth={0.6} />
          ))}
        </G>
      );
      return (
        <G>
          <Rect x={i + 7} y={i + 7} width={W - 2 * i - 14} height={H - 2 * i - 14} stroke={b} strokeWidth={0.6} fill="none" />
          {fan(i + 7, i + 7, 1, 1)}
          {fan(W - i - 7, i + 7, -1, 1)}
          {fan(i + 7, H - i - 7, 1, -1)}
          {fan(W - i - 7, H - i - 7, -1, -1)}
        </G>
      );
    }
    case "mandala":
      return (
        <G>
          <Rect x={i + 8} y={i + 8} width={W - 2 * i - 16} height={H - 2 * i - 16} rx={20} stroke={a} strokeWidth={0.7} fill="none" />
          <Medallion cx={W / 2} cy={i + 8} r={54} tones={[a, b, c]} />
          <Medallion cx={W / 2} cy={H - i - 8} r={54} tones={[a, b, c]} flip />
        </G>
      );
    case "sun":
      return (
        <G>
          {[88, 68, 48, 28].map((r, k) => (
            <Circle key={r} cx={W - i - 92} cy={H - i - 16} r={r} fill={k % 2 ? b : a} opacity={0.26 + k * 0.12} />
          ))}
          <Rect x={0} y={H - i - 16} width={W} height={i + 16} fill={t.page} />
          {[0, 1, 2, 3, 4, 5, 6].map((k) => {
            const deg = 200 + k * 22;
            return <Line key={k} x1={76 + Math.cos(rad(deg)) * 22} y1={150 + Math.sin(rad(deg)) * 22} x2={76 + Math.cos(rad(deg)) * 42} y2={150 + Math.sin(rad(deg)) * 42} stroke={a} strokeWidth={1.4} />;
          })}
          <Circle cx={76} cy={150} r={13} fill={a} opacity={0.85} />
        </G>
      );
    case "waves": {
      const wave = (y: number, amp: number, fill: string, opacity: number) => {
        const x0 = i;
        const x1 = W - i;
        const step = (x1 - x0) / 4;
        let d = `M ${pt(x0, y)}`;
        for (let k = 0; k < 4; k++) d += ` Q ${pt(x0 + step * (k + 0.5), y + (k % 2 ? amp : -amp))} ${pt(x0 + step * (k + 1), y)}`;
        return <Path key={y} d={`${d} L ${pt(x1, H - i - 26)} Q ${pt(x1, H - i)} ${pt(x1 - 26, H - i)} L ${pt(x0 + 26, H - i)} Q ${pt(x0, H - i)} ${pt(x0, H - i - 26)} Z`} fill={fill} opacity={opacity} />;
      };
      return (
        <G>
          {wave(H - i - 92, 20, c, 0.9)}
          {wave(H - i - 62, 16, b, 0.75)}
          {wave(H - i - 34, 12, a, 0.7)}
          <Circle cx={W - i - 62} cy={i + 64} r={22} fill="none" stroke={b} strokeWidth={1} />
          <Circle cx={W - i - 62} cy={i + 64} r={13} fill={c} />
        </G>
      );
    }
    case "frame": {
      const diamond = (cx: number, cy: number, r = 5) => <Path key={`${cx}-${cy}`} d={`M ${pt(cx, cy - r)} L ${pt(cx + r, cy)} L ${pt(cx, cy + r)} L ${pt(cx - r, cy)} Z`} fill={a} />;
      return (
        <G>
          <Rect x={i} y={i} width={W - 2 * i} height={H - 2 * i} stroke={a} strokeWidth={1.1} fill="none" />
          <Rect x={i + 6} y={i + 6} width={W - 2 * i - 12} height={H - 2 * i - 12} stroke={b} strokeWidth={0.6} fill="none" />
          {diamond(i, i)}
          {diamond(W - i, i)}
          {diamond(i, H - i)}
          {diamond(W - i, H - i)}
          {diamond(W / 2, i, 4)}
          {diamond(W / 2, H - i, 4)}
        </G>
      );
    }
    case "bar":
      return (
        <G>
          <Rect x={0} y={0} width={10} height={H} fill={a} />
          <Rect x={i} y={i + 4} width={64} height={3} fill={a} />
          <Line x1={i} y1={H - i} x2={W - i} y2={H - i} stroke={c} strokeWidth={1} />
        </G>
      );
  }
}

function panel(t: QuoteTheme) {
  const { shape, color, inset: i, border } = t.panel;
  const stroke = border ? { stroke: border, strokeWidth: 1.2 } : {};
  if (shape === "arch") {
    const r = (W - 2 * i) / 2;
    const top = i;
    const bottom = H - i - 16;
    return <Path d={`M ${pt(i, bottom)} L ${pt(i, top + r)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${pt(W - i, top + r)} L ${pt(W - i, bottom)} Z`} fill={color} {...stroke} />;
  }
  if (shape === "rounded") return <Rect x={i} y={i} width={W - 2 * i} height={H - 2 * i} rx={26} fill={color} {...stroke} />;
  if (shape === "rect") return <Rect x={i} y={i} width={W - 2 * i} height={H - 2 * i} fill={color} {...stroke} />;
  return null;
}

/** Full-page artwork, repeated on every page of the document. */
export function Backdrop({ theme }: { theme: QuoteTheme }) {
  return (
    <View fixed style={{ position: "absolute", top: 0, left: 0, width: W, height: H }}>
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <Rect x={0} y={0} width={W} height={H} fill={theme.page} />
        {panel(theme)}
        {ornament(theme)}
      </Svg>
    </View>
  );
}
