/** Shared geometry, palette and small helpers for the summoning sanctum art. */
import { type Canvas, type RGBA, Rng, bayer, hex, mix } from '../lib/canvas.ts';

/** The summon screen is a 1920x1080 takeover drawn at 3x. */
export const CW = 640;
export const CH = 360;

/** The great ring: centre and radii of its opening and outer edge. */
export const GATE = { x: 320, y: 158, rIn: 58, rOut: 80 };
/** Top surface of the dais (an ellipse seen from the front). */
export const DAIS = { x: 320, y: 270, rx: 160, ry: 28 };
/** The rune circle inlaid in the dais top. */
export const RUNES = { x: 320, y: 270, rx: 138, ry: 24 };
/** Where a shard hovers before it breaks: inside the ring, above the dais. */
export const SHARD_FLOAT = { x: 320, y: 168 };
/** Rim of each brazier's bowl; the fire sits just above. */
export const BRAZIERS = [
  { x: 84, y: 262 },
  { x: 556, y: 262 },
];

export type Col = RGBA;
export const cols = (...list: string[]): Col[] => list.map((s) => hex(s));
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const INK = hex('#0b0d1a');
export const WHITE = hex('#ffffff');
export const white = (alpha: number): Col => [255, 255, 255, Math.round(clamp(alpha, 0, 255))];

/** Fill a polygon (even-odd rule, sampled at pixel centres). */
export function fillPoly(c: Canvas, pts: readonly (readonly [number, number])[], col: Col) {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if (yi > y + 0.01 !== yj > y + 0.01 && x + 0.01 < ((xj - xi) * (y + 0.01 - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) c.set(x, y, col);
    }
}

/** Seamless-enough 2D value noise for skies and stone (0..1). */
export function noise2D(seed: number, cell: number) {
  const hash = (x: number, y: number) => new Rng((x * 73856093) ^ (y * 19349663) ^ seed).float();
  const cache = new Map<number, number>();
  const at = (x: number, y: number) => {
    const key = x * 4099 + y;
    let v = cache.get(key);
    if (v === undefined) cache.set(key, (v = hash(x, y)));
    return v;
  };
  return (x: number, y: number) => {
    const gx = x / cell;
    const gy = y / cell;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(at(x0, y0), at(x0 + 1, y0), u), lerp(at(x0, y0 + 1), at(x0 + 1, y0 + 1), u), v);
  };
}

/** Blend toward `tone` in `levels` flat steps, dithering only between steps. */
export function stepMix(col: Col, tone: Col, amount: number, x: number, y: number, levels = 4): Col {
  if (amount <= 0) return col;
  const p = clamp(amount) * levels;
  const k = Math.floor(p);
  const idx = Math.min(levels, clamp((p - k - 0.5) * 3 + 0.5) > bayer(x, y) ? k + 1 : k);
  return idx === 0 ? col : mix(col, tone, idx / levels);
}

/** Quantise a 0..1 value to `levels` alpha steps with ordered dithering between neighbours. */
export function ditherAlpha(v: number, x: number, y: number, levels: number[]): number {
  const p = clamp(v) * (levels.length - 1);
  const k = Math.floor(p);
  return levels[Math.min(levels.length - 1, p - k > bayer(x, y) ? k + 1 : k)];
}

/**
 * Rune strokes in a glyph's own frame: `t` runs along the baseline and `r`
 * up the glyph, both about -4..4. Twelve glyphs, used on the ring and the floor.
 */
export const GLYPHS: readonly (readonly [number, number, number, number])[][] = [
  [[0, -4, 0, 4], [0, -4, 3, -1], [3, -1, 0, 1]],
  [[0, -4, 0, 4], [-3, -1, 3, 1]],
  [[-3, 4, 0, -4], [0, -4, 3, 4]],
  [[-3, -4, 3, 4], [3, -4, -3, 4]],
  [[0, -4, 3, 0], [3, 0, 0, 4], [0, 4, -3, 0], [-3, 0, 0, -4]],
  [[-2, -4, -2, 4], [2, -4, 2, 4], [-2, 0, 2, 0]],
  [[0, -4, 0, 4], [-3, -1, 0, -4], [0, -4, 3, -1]],
  [[-2, 4, -2, -4], [-2, -4, 3, -4], [-2, 0, 2, 0]],
  [[0, -4, 0, 4], [-3, 1, 0, 4], [0, 4, 3, 1]],
  [[-3, -4, 2, -1], [2, -1, -2, 1], [-2, 1, 3, 4]],
  [[-3, -4, -3, 4], [-3, -4, 3, 4], [3, 4, 3, -4]],
  [[0, -4, 0, 4], [-3, -3, 3, -3], [-3, 3, 3, 3]],
];
