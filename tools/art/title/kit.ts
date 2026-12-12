/** Shared constants and small painters for the title-screen art. */
import { Canvas, type RGBA, bayer, fbm1D, hex, mix, Rng } from '../lib/canvas.ts';

export { Canvas, Rng, bayer, fbm1D, hex, mix };
export type Col = RGBA;

/** Every scene layer is LW x LH; the nominal 480x270 view sits at (OX, OY) inside it. */
export const LW = 720;
export const LH = 400;
export const OX = 120;
export const OY = 65;
export const VW = 480;
export const VH = 270;

/** Where the valley meets the sky. */
export const HORIZON = OY + 172;
/** The broken Gate ring on the horizon. */
export const GATE = { x: OX + 200, y: OY + 151, R: 45, r: 31 };
/** The campfire on the cliff. */
export const FIRE = { x: OX + 344, y: OY + 230 };
/** Banner pole: foot and top. */
export const POLE = { x: OX + 298, base: OY + 215, top: OY + 116 };

export const INK = hex('#0c0b1d');
export const NONE: Col = [0, 0, 0, 0];

export const cols = (...list: string[]): Col[] => list.map((s) => hex(s));
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => {
  const u = clamp(t);
  return u * u * (3 - 2 * u);
};
export const alpha = (c: Col, a: number): Col => [c[0], c[1], c[2], a];
export const layer = () => new Canvas(LW, LH);

/** Banded pick with a narrow dithered transition between neighbouring bands. */
export function bands<T>(list: T[], t: number, x: number, y: number, sharp = 4): T {
  const n = list.length;
  const p = clamp(t) * (n - 1);
  const k = Math.min(n - 1, Math.floor(p));
  const f = clamp((p - k - 0.5) * sharp + 0.5);
  return list[Math.min(n - 1, f > bayer(x, y) ? k + 1 : k)];
}

/** Height line across the layer, tileable over LW. Returns the top y for every column. */
export function line(seed: number, base: number, amp: number, cells: number, oct = 4, shape: (v: number) => number = (v) => v): number[] {
  const f = fbm1D(seed, LW, cells, oct);
  const raw = Array.from({ length: LW }, (_, x) => f(x));
  const lo = Math.min(...raw);
  const hi = Math.max(...raw);
  return raw.map((v) => Math.round(base - amp * shape((v - lo) / (hi - lo || 1))));
}

export const wrapX = (x: number) => ((Math.round(x) % LW) + LW) % LW;

export function smoothLine(top: number[], r: number): number[] {
  return top.map((_, x) => {
    let s = 0;
    for (let k = -r; k <= r; k++) s += top[wrapX(x + k)];
    return s / (2 * r + 1);
  });
}

/** Blend toward `haze` in flat steps (clean bands, dithered only between steps). */
export function hazed(col: Col, haze: Col, h: number, x: number, y: number, levels = 5): Col {
  if (h <= 0) return col;
  const idx = bands(
    Array.from({ length: levels + 1 }, (_, i) => i),
    h,
    x,
    y,
    4,
  );
  return idx === 0 ? col : mix(col, haze, idx / levels);
}

/** Tapered thick stroke (branches, poles). */
export function limb(c: Canvas, x0: number, y0: number, x1: number, y1: number, w0: number, w1: number, col: Col) {
  const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const w = lerp(w0, w1, t);
    const x = lerp(x0, x1, t);
    const y = lerp(y0, y1, t);
    if (w <= 1.2) c.set(x, y, col);
    else c.ellipse(x, y, w / 2 - 0.3, w / 2 - 0.3, col);
  }
}

/** Elliptical glow as banded alpha rings; drawn additively by the scene. */
export function glowSprite(w: number, h: number, col: Col, levels: number[], power = 1): Canvas {
  const g = new Canvas(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const d = Math.hypot((x + 0.5 - w / 2) / (w / 2), (y + 0.5 - h / 2) / (h / 2));
      if (d >= 1) continue;
      const a = bands(levels, Math.pow(1 - d, power), x, y, 3);
      if (a > 0) g.set(x, y, alpha(col, a));
    }
  return g;
}

/** Draw a prop on its own canvas, outline it, and return it (anchor decided by the caller). */
export function prop(w: number, h: number, paint: (c: Canvas) => void, outline: Col | null = INK): Canvas {
  const c = new Canvas(w, h);
  paint(c);
  if (outline) c.outline(outline);
  return c;
}

/** Blit with the sprite's bottom-centre at (x, y). */
export function stand(c: Canvas, s: Canvas, x: number, y: number, flipX = false) {
  c.blit(s, Math.round(x - s.w / 2), Math.round(y - s.h + 1), { flipX });
}

/** Scanline polygon fill. */
export function poly(c: Canvas, pts: [number, number][], col: Col) {
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) c.set(x, y, col);
  }
}

/** Stable per-pixel hash in 0..1. */
export const hash = (x: number, y: number, seed = 0) => {
  const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
