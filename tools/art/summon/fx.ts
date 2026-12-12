/** Light and motion for the summon. Everything white is meant to be tinted and added by the game. */
import { Canvas, Rng, hex } from '../lib/canvas.ts';
import { CH, CW, DAIS, GATE, clamp, ditherAlpha, white } from './lib.ts';

const LEVELS = [0, 18, 40, 68, 100, 140, 185, 230, 255];

/** Round glow: a hot core falling off in dithered steps. */
export function glow(size = 256): Canvas {
  const c = new Canvas(size, size);
  const mid = (size - 1) / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - mid, y - mid) / (size / 2);
      if (d >= 1) continue;
      const a = ditherAlpha(Math.pow(1 - d, 2.1) * 1.08, x, y, LEVELS);
      if (a) c.set(x, y, white(a));
    }
  return c;
}

/**
 * Column of light. Tiles vertically: the streaks run the full height and the
 * motes wrap, so the game can scroll it upward for a rising shimmer.
 */
export function beam(w = 64, h = 128): Canvas {
  const c = new Canvas(w, h);
  const rng = new Rng(9300);
  const streak = Array.from({ length: w }, () => rng.range(0.72, 1.12));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = Math.abs(x - (w - 1) / 2) / (w / 2);
      const body = u < 0.14 ? 1 : Math.pow(clamp(1 - (u - 0.14) / 0.86), 1.9) * 0.8;
      const a = ditherAlpha(body * streak[x], x, y, LEVELS);
      if (a) c.set(x, y, white(a));
    }
  // motes carried up the beam
  for (let i = 0; i < 34; i++) {
    const x = Math.round((w - 1) / 2 + rng.range(-1, 1) * rng.range(0, w * 0.4));
    const y = rng.int(0, h - 1);
    const len = rng.int(2, 6);
    for (let k = 0; k < len; k++) c.set(x, (y + k) % h, white(k < len / 2 ? 255 : 200));
  }
  return c;
}

/** Light pooled on the dais and spilling down its steps, as a full-scene layer. */
export function floorLight(): Canvas {
  const c = new Canvas(CW, CH);
  for (let y = DAIS.y - DAIS.ry - 4; y < CH; y++)
    for (let x = 0; x < CW; x++) {
      const nx = (x - DAIS.x) / (DAIS.rx * 1.5);
      const ny = (y - DAIS.y - 4) / (DAIS.ry * 2.6);
      const d = Math.hypot(nx, ny);
      if (d >= 1) continue;
      // brightest on the top surface, dimmer where it falls on the steps and the floor
      const onTop = ((x - DAIS.x) / DAIS.rx) ** 2 + ((y - DAIS.y) / DAIS.ry) ** 2 <= 1;
      const a = ditherAlpha(Math.pow(1 - d, 1.5) * (onTop ? 0.9 : 0.5), x, y, [0, 22, 48, 80, 118, 160]);
      if (a) c.set(x, y, white(a));
    }
  return c;
}

export const PORTAL = { size: 120, frames: 8, ms: 110 };

/** The veil inside the ring: a slow spiral of light, one loop over the strip. */
export function portal(): Canvas {
  const { size, frames } = PORTAL;
  const c = new Canvas(size * frames, size);
  const mid = (size - 1) / 2;
  const R = GATE.rIn + 0.5;
  for (let f = 0; f < frames; f++) {
    const phase = (f / frames) * Math.PI * 2;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const dx = x - mid;
        const dy = y - mid;
        const d = Math.hypot(dx, dy);
        if (d > R) continue;
        const u = d / R;
        const a = Math.atan2(dy, dx);
        // three arms winding inward, a finer counter-swirl, and a bright eye
        const arms = 0.5 + 0.5 * Math.sin(3 * a + 7.5 * Math.sqrt(u) - phase);
        const fine = 0.5 + 0.5 * Math.sin(5 * a - 11 * u + 2 * phase);
        const eye = Math.pow(clamp(1 - u / 0.34), 1.5);
        const rim = Math.pow(u, 5) * 0.5;
        const v = clamp(Math.pow(arms, 2) * (0.22 + 0.55 * u) * (0.7 + 0.3 * fine) + eye * 0.9 + rim * 0.8 + 0.03);
        const alpha = ditherAlpha(v, x, y, [0, 26, 56, 92, 136, 190, 255]);
        if (alpha) c.set(f * size + x, y, white(alpha));
      }
  }
  return c;
}

export const FLAME = { w: 28, h: 36, frames: 8, ms: 90 };
const FIRE = ['#8a2a12', '#d85a1e', '#ff9a3c', '#ffd27a', '#fff4c8'].map((s) => hex(s));

/** Brazier fire, anchored bottom-centre on the bowl's rim. Loops. */
export function flame(): Canvas {
  const { w, h, frames } = FLAME;
  const c = new Canvas(w * frames, h);
  const rng = new Rng(9350);
  const embers = Array.from({ length: 5 }, () => ({ x: rng.range(-7, 7), start: rng.float(), drift: rng.range(-3, 3), rise: rng.range(8, 13) }));
  for (let f = 0; f < frames; f++) {
    const p = (f / frames) * Math.PI * 2;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const v = (h - 1 - y) / 26; // 0 at the base, 1 at the usual tip
        if (v > 1.25) continue;
        const sway = Math.sin(v * 3.2 - p) * 2.6 * v + Math.sin(v * 7 - 2 * p + 1) * 0.9 * v;
        const lick = 1 + 0.16 * Math.sin(v * 9 - 3 * p) + 0.12 * Math.sin(x * 1.3 + 2 * p);
        const half = 9.4 * Math.pow(clamp(1 - v / (1.05 + 0.12 * Math.sin(p + 0.6))), 0.7) * lick * (v < 0.14 ? 0.8 + v * 1.43 : 1);
        if (half <= 0) continue;
        const u = Math.abs(x - (w - 1) / 2 - sway) / half;
        if (u > 1) continue;
        const heat = (1 - u) * (1 - v * 0.62) + 0.1 * Math.sin(v * 12 - 2 * p + x);
        const col = heat > 0.74 ? FIRE[4] : heat > 0.54 ? FIRE[3] : heat > 0.33 ? FIRE[2] : heat > 0.13 ? FIRE[1] : FIRE[0];
        c.set(f * w + x, y, col);
      }
    // tongues torn off the tip, and embers climbing
    const tip = Math.sin(p * 1 + 2) > 0.2;
    if (tip) {
      const ty = h - 30 - Math.round(2 + 2 * Math.sin(p));
      const tx = Math.round((w - 1) / 2 + Math.sin(1 - p) * 3);
      c.set(f * w + tx, ty, FIRE[2]);
      c.set(f * w + tx, ty + 1, FIRE[3]);
      c.set(f * w + tx + 1, ty + 1, FIRE[1]);
    }
    for (const e of embers) {
      const t = (f / frames + e.start) % 1;
      const ex = Math.round((w - 1) / 2 + e.x + e.drift * t);
      const ey = Math.round(h - 16 - t * (e.rise + 9));
      if (ey >= 0 && ex >= 0 && ex < w) c.set(f * w + ex, ey, t < 0.5 ? FIRE[3] : t < 0.8 ? FIRE[2] : FIRE[1]);
    }
  }
  return c;
}

export const BURST = { size: 128, frames: 8, ms: 55 };

/** The shard breaking: flash, a ring thrown outward, rays and flying splinters. Plays once. */
export function burst(): Canvas {
  const { size, frames } = BURST;
  const c = new Canvas(size * frames, size);
  const rng = new Rng(9360);
  const mid = (size - 1) / 2;
  const rays = Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * Math.PI * 2 + rng.range(-0.12, 0.12), len: rng.range(0.6, 1), wide: rng.chance(0.4) }));
  const bits = Array.from({ length: 18 }, () => ({ a: rng.range(0, Math.PI * 2), speed: rng.range(0.5, 1), size: rng.int(1, 3), spin: rng.chance(0.5) }));
  const LV = [0, 40, 90, 150, 205, 255];
  for (let f = 0; f < frames; f++) {
    const t = f / (frames - 1);
    const out = 1 - Math.pow(1 - t, 2.2); // fast, then easing
    const fade = 1 - Math.pow(t, 1.7);
    const ox = f * size;
    const put = (x: number, y: number, a: number) => {
      x = Math.round(x);
      y = Math.round(y);
      if (x < 0 || y < 0 || x >= size || y >= size) return;
      if (c.get(ox + x, y)[3] < a) c.set(ox + x, y, white(a));
    };
    const ringR = 6 + out * 54;
    const thick = 1 + (1 - t) * 5;
    const core = t < 0.5 ? 15 * (1 - t / 0.5) + 3 : 0;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const d = Math.hypot(x - mid, y - mid);
        let v = 0;
        if (d < core) v = 1;
        else if (core && d < core + 7) v = (1 - (d - core) / 7) * 0.8;
        const dr = Math.abs(d - ringR);
        if (dr < thick) v = Math.max(v, (1 - dr / thick) * fade * 1.15);
        else if (d < ringR) v = Math.max(v, Math.pow(d / ringR, 3) * 0.3 * fade);
        const a = ditherAlpha(v, x, y, LV);
        if (a) put(x, y, a);
      }
    for (const r of rays) {
      const r0 = ringR * 0.45 + 2;
      const r1 = Math.min(62, ringR * 0.6 + r.len * out * 34 + 6);
      for (let d = r0; d < r1; d += 0.5) {
        const k = (d - r0) / Math.max(1, r1 - r0);
        const a = LV[Math.max(0, Math.min(5, Math.round((1 - k * 0.7) * fade * 5)))];
        if (!a) continue;
        put(mid + Math.cos(r.a) * d, mid + Math.sin(r.a) * d, a);
        if (r.wide && k < 0.5) put(mid + Math.cos(r.a) * d - Math.sin(r.a), mid + Math.sin(r.a) * d + Math.cos(r.a), Math.round(a * 0.6));
      }
    }
    if (f > 0)
      for (const b of bits) {
        const d = 8 + out * b.speed * 52;
        const bx = mid + Math.cos(b.a) * d;
        const by = mid + Math.sin(b.a) * d + t * t * 6;
        const s = t > 0.75 ? 1 : b.size;
        const tall = b.spin ? f % 2 === 0 : true;
        for (let j = -s; j <= s; j++)
          for (let i = -s; i <= s; i++) if (Math.abs(i) * (tall ? 1.6 : 1) + Math.abs(j) * (tall ? 1 : 1.6) <= s) put(bx + i, by + j, t > 0.85 ? 150 : 255);
      }
  }
  return c;
}

export const SPARK = { size: 9, frames: 5, ms: 80 };

/** A twinkle: used for motes round the ring and on the results. Anchor in the middle. */
export function sparks(): Canvas {
  const { size, frames } = SPARK;
  const c = new Canvas(size * frames, size);
  const arm = [0, 1, 4, 2, 1];
  const diag = [0, 0, 1, 1, 0];
  for (let f = 0; f < frames; f++) {
    const cx = f * size + 4;
    c.set(cx, 4, white(255));
    for (let k = 1; k <= arm[f]; k++) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.set(cx + ox * k, 4 + oy * k, white(k === 1 ? 255 : k === 2 ? 200 : k === 3 ? 130 : 70));
    for (let k = 1; k <= diag[f]; k++) for (const [ox, oy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) c.set(cx + ox * k, 4 + oy * k, white(150));
  }
  return c;
}
