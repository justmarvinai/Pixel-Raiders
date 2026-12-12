/**
 * Jagged cracks and the rift-light that leaks from them. Shared by the vault
 * backdrop and the summoning sanctum so the Gate's light looks the same everywhere.
 */
import { type Canvas, type Rng, hex, mix } from './canvas.ts';

/** Rift violet, dark -> light. */
export const RIFT = ['#3a1c78', '#7a3ff0', '#b07cff', '#e6d0ff'].map((s) => hex(s));

export interface Vein {
  x: number;
  y: number;
  /** 0 at the root, 1 at the tip */
  t: number;
  /** 1 for a main crack, less for a twig */
  w: number;
}

/** A jagged crack: a wobbling walk that throws off short twigs. */
export function crack(rng: Rng, x: number, y: number, angle: number, len: number, twigs = 0.06, w = 1): Vein[] {
  const out: Vein[] = [];
  let a = angle;
  let run = 0;
  for (let i = 0; i < len; i++) {
    if (run-- <= 0) {
      a = angle + rng.range(-0.8, 0.8);
      run = rng.int(3, 9);
    }
    x += Math.cos(a);
    y += Math.sin(a);
    out.push({ x, y, t: i / len, w });
    if (w === 1 && i > 5 && rng.chance(twigs)) {
      out.push(...crack(rng, x, y, angle + rng.pick([-1, 1]) * rng.range(0.6, 1.2), rng.int(7, Math.max(8, Math.round(len * 0.28))), 0, 0.55));
    }
  }
  return out;
}

/**
 * Rift-light leaking from cracks: flat halo bands on the opaque pixels that
 * are already there, then the bright line itself. `hot` is how far along each
 * crack the white-cyan core reaches; `wrapX` is for tileable layers.
 */
export function riftLight(c: Canvas, veins: Vein[], o: { reach?: number; hot?: number; power?: number; yMin?: number; yMax?: number; wrapX?: boolean } = {}) {
  const reach = o.reach ?? 14;
  const power = o.power ?? 1;
  const yMin = o.yMin ?? 0;
  const yMax = o.yMax ?? c.h - 1;
  const col = (x: number) => (o.wrapX ? ((Math.round(x) % c.w) + c.w) % c.w : Math.round(x));
  const dist = new Map<number, number>();
  for (const v of veins) {
    const r = Math.ceil(reach * v.w);
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const y = Math.round(v.y) + dy;
        const x = col(v.x + dx);
        if (y < yMin || y > yMax || x < 0 || x >= c.w) continue;
        const d = Math.hypot(dx, dy) / v.w;
        if (d > reach) continue;
        const key = y * c.w + x;
        if (d < (dist.get(key) ?? 99)) dist.set(key, d);
      }
  }
  for (const [key, d] of dist) {
    const x = key % c.w;
    const y = (key - x) / c.w;
    const here = c.get(x, y);
    if (here[3] < 255) continue;
    const k = d / reach;
    c.set(x, y, mix(here, k < 0.2 ? RIFT[1] : RIFT[0], (k < 0.2 ? 0.34 : k < 0.5 ? 0.3 : 0.14) * power));
  }
  for (const v of veins) {
    const y = Math.round(v.y);
    const x = col(v.x);
    if (y < yMin || y > yMax || c.get(x, y)[3] < 255) continue;
    const hot = (o.hot ?? 0) * v.w;
    c.set(x, y, v.t < hot ? hex('#e6fbff') : v.t < 0.5 ? RIFT[2] : v.t < 0.82 ? RIFT[1] : mix(RIFT[1], RIFT[0], 0.5));
    if (v.w === 1 && v.t < hot * 1.6) c.set(col(v.x + 1), y, v.t < hot * 0.7 ? hex('#7fe9f2') : RIFT[2]);
  }
}
