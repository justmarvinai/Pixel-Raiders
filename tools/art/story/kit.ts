/** Shared size, painters and compositing for the prologue story panels. */
import { Canvas, Rng, bayer, fbm1D, hex, mix, type RGBA } from '../lib/canvas.ts';
import { alpha, bands, clamp, cols, glowSprite, hash, hazed, lerp, limb, poly, smooth } from '../title/kit.ts';
import { noise2D } from '../summon/lib.ts';

export { Canvas, Rng, alpha, bands, bayer, clamp, cols, fbm1D, hash, hazed, hex, lerp, limb, mix, poly, smooth };
export type Col = RGBA;

/** Every layer is W x H; the game shows a VIEW-wide window of it at SCALE. */
export const W = 528;
export const H = 270;
export const VIEW = 480;
export const SCALE = 4;
/** How far the window travels over a layer with factor 1 during a panel. */
export const SLIDE = 48;

export const LAYERS = ['back', 'mid', 'front', 'glow'] as const;
export type LayerName = (typeof LAYERS)[number];
export const FACTOR: Record<LayerName, number> = { back: 0.25, mid: 0.5, front: 1, glow: 0.5 };

/** One panel: `back` is opaque, the rest transparent; `glow` is screen-blended on top. */
export interface Panel {
  back: Canvas;
  mid?: Canvas;
  front?: Canvas;
  glow?: Canvas;
  /** A still panel: the window does not slide (every factor 0). */
  still?: boolean;
}

export const NONE: Col = [0, 0, 0, 0];

/** Rift-light, the one colour every panel shares: violet dark -> white-hot. */
export const RIFT = cols('#3a1c78', '#7a3ff0', '#b07cff', '#e6d0ff', '#ffffff');
/** The teal of the rift's threads and crystals, dark -> light. */
export const TEAL = cols('#2a9ab8', '#4fd6d0', '#8ff0ea', '#e8fffb');
export const layer = () => new Canvas(W, H);

/** Where a layer's centre sits so that a subject on it is centred mid-slide. */
export const centreOn = (name: LayerName) => VIEW / 2 + (SLIDE * FACTOR[name]) / 2;

/** Height line across the layer: the top y for every column. */
export function profile(seed: number, base: number, amp: number, cells: number, oct = 4, shape: (v: number) => number = (v) => v): number[] {
  const f = fbm1D(seed, W, cells, oct);
  const raw = Array.from({ length: W }, (_, x) => f(x));
  const lo = Math.min(...raw);
  const hi = Math.max(...raw);
  return raw.map((v) => Math.round(base - amp * shape((v - lo) / (hi - lo || 1))));
}

/** Banded vertical sky. `at` maps a pixel to 0 (top colour) .. 1 (last colour). */
export function paintSky(c: Canvas, ramp: Col[], at: (x: number, y: number) => number, sharp = 4.5) {
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) c.set(x, y, bands(ramp, at(x, y), x, y, sharp));
}

/**
 * Long cloud: dark crown, body, lit belly (pal: crown, body, belly, rim).
 * The same shape language as the title sky.
 */
export function cloud(c: Canvas, cx: number, base: number, w: number, h: number, rng: Rng, pal: Col[]) {
  const CW = Math.ceil(w) + 12;
  const CH = Math.ceil(h) + 6;
  const m = new Uint8Array(CW * CH);
  const mid = CH - 4;
  const lumps = Math.max(3, Math.round(w / Math.max(6, h * 1.4)));
  for (let i = 0; i < lumps; i++) {
    const u = i / (lumps - 1);
    const env = Math.pow(Math.sin(Math.PI * (0.05 + 0.9 * u)), 0.9);
    const lh = Math.max(1, h * env * rng.range(0.45, 1));
    const lw = (w / lumps) * rng.range(0.9, 1.7);
    const lx = 6 + u * w + rng.range(-2, 2);
    const drop = Math.min(3, 0.6 + lh * 0.22);
    for (let y = 0; y < CH; y++)
      for (let x = 0; x < CW; x++) {
        const nx = (x - lx) / lw;
        const ny = y <= mid ? (y - mid) / lh : (y - mid) / drop;
        if (nx * nx + ny * ny <= 1) m[y * CW + x] = 1;
      }
  }
  for (let x = 0; x < CW; x++) {
    let top = -1;
    let bottom = -1;
    for (let y = 0; y < CH; y++)
      if (m[y * CW + x]) {
        if (top < 0) top = y;
        bottom = y;
      }
    if (top < 0) continue;
    const colH = bottom - top + 1;
    for (let y = top; y <= bottom; y++) {
      const up = bottom - y;
      const px = Math.round(cx - w / 2 - 6 + x);
      const py = Math.round(base - mid + y);
      let col = pal[1];
      if (up === 0 && colH > 1) col = pal[3];
      else if (up <= Math.max(1, colH * 0.22)) col = pal[2];
      else if (up <= colH * 0.36 && bayer(px, py) > 0.5) col = pal[2];
      else if (y - top < colH * 0.3 || (y - top < colH * 0.45 && bayer(px, py) > 0.5)) col = pal[0];
      if (colH === 1) col = pal[2];
      c.blend(px, py, col);
    }
  }
}

/** Light the edges of a silhouette that face (dx, dy): opaque pixels whose neighbour that way is empty. */
export function rim(c: Canvas, col: Col, dx: number, dy: number, only?: (here: Col) => boolean) {
  const src = c.clone();
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      const here = src.get(x, y);
      if (here[3] < 255 || src.get(x + dx, y + dy)[3] > 0) continue;
      if (only && !only(here)) continue;
      c.set(x, y, col);
    }
  return c;
}

/**
 * A cluster of rift crystals growing up from (x, base), or hanging from it
 * with `hang`. Returns the tip of the tallest, where its glow belongs.
 */
export function crystals(c: Canvas, x: number, base: number, size: number, seed: number, hang = false): [number, number] {
  const rng = new Rng(seed);
  const n = Math.max(2, Math.round(size / 3));
  const tip: [number, number] = [x, base];
  for (let i = 0; i < n; i++) {
    const lean = rng.range(-0.6, 0.6) * (i === 0 ? 0.3 : 1);
    const len = size * (i === 0 ? 1 : rng.range(0.45, 0.8));
    const w = Math.max(1.5, size * 0.22 * (i === 0 ? 1 : 0.8));
    const ox = x + rng.range(-size * 0.25, size * 0.25);
    const dx = Math.sin(lean);
    const dy = -Math.cos(lean) * (hang ? -1 : 1);
    for (let s = 0; s <= len; s++) {
      const u = s / len;
      const half = (u > 0.7 ? (1 - u) / 0.3 : 1) * (w / 2);
      const cx = ox + dx * s;
      const cy = base + dy * s;
      for (let k = -Math.ceil(half); k <= Math.ceil(half); k++) {
        if (Math.abs(k) > half + 0.2) continue;
        const col = u > 0.94 ? TEAL[3] : k > 0 ? TEAL[0] : k === 0 ? TEAL[2] : TEAL[1];
        c.set(cx + k * Math.cos(lean), cy + k * Math.sin(lean), col);
      }
      if (i === 0) {
        tip[0] = cx;
        tip[1] = cy;
      }
    }
  }
  return tip;
}

/** Stamp ASCII art onto a new canvas (see Canvas.stamp). */
export function sprite(rows: readonly string[], palette: Record<string, Col | string>): Canvas {
  const c = new Canvas(Math.max(...rows.map((r) => r.length)), rows.length);
  return c.stamp(rows, palette);
}

/** Blit with the sprite's bottom-centre at (x, y). */
export function standAt(c: Canvas, s: Canvas, x: number, y: number, flipX = false) {
  c.blit(s, Math.round(x - s.w / 2), Math.round(y - s.h + 1), { flipX });
}

/** Screen-blend `src` onto `dst` (how the game draws the glow layer). */
export function screen(dst: Canvas, src: Canvas, dx = 0, dy = 0) {
  for (let y = 0; y < dst.h; y++)
    for (let x = 0; x < dst.w; x++) {
      const s = src.get(x - dx, y - dy);
      if (!s[3]) continue;
      const d = dst.get(x, y);
      const a = s[3] / 255;
      const out: Col = [0, 1, 2].map((k) => {
        const dk = d[k] / 255;
        return Math.round(255 * (dk + a * (s[k] / 255) * (1 - dk)));
      }) as unknown as Col;
      dst.set(x, y, [out[0], out[1], out[2], 255]);
    }
}

/** Flatten a panel as the game shows it, `t` = 0 at the start of the slide and 1 at the end. */
export function flatten(p: Panel, t: number): Canvas {
  const out = new Canvas(VIEW, H);
  for (const name of LAYERS) {
    const src = p[name];
    if (!src) continue;
    const dx = -Math.round(p.still ? 0 : SLIDE * FACTOR[name] * t);
    if (name === 'glow') screen(out, src, dx, 0);
    else out.blit(src, dx, 0);
  }
  return out;
}

/** Flat banded glow ellipse painted straight onto a glow layer. */
export function glowAt(c: Canvas, x: number, y: number, rx: number, ry: number, col: Col, levels: number[], power = 1.4) {
  const g = glowSprite(Math.round(rx * 2), Math.round(ry * 2), col, levels, power);
  c.blit(g, Math.round(x - g.w / 2), Math.round(y - g.h / 2));
}

/** Pick from a ramp by a 0..1 value without dithering. */
export const step = (ramp: Col[], t: number) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(clamp(t) * ramp.length)))];

/** Rotate (x, y) about (cx, cy) by `a` radians. */
export function turn(x: number, y: number, cx: number, cy: number, a: number): [number, number] {
  const s = Math.sin(a);
  const k = Math.cos(a);
  return [cx + (x - cx) * k - (y - cy) * s, cy + (x - cx) * s + (y - cy) * k];
}

/** A mask of round blobs (x, y, r), ragged at the edge. */
export function blobs(list: [number, number, number][], squash = 0.8, seed = 1): Canvas {
  const m = layer();
  for (const [cx, cy, r] of list)
    for (let y = Math.floor(cy - r * squash - 1); y <= cy + r * squash + 1; y++)
      for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
        const d = Math.hypot((x - cx) / r, (y - cy) / (r * squash)) + (hash(x >> 1, y >> 1, seed) - 0.5) * 0.3;
        if (d <= 1) m.set(x, y, [255, 255, 255, 255]);
      }
  return m;
}

/**
 * Shade a silhouette mass by how deep each pixel lies behind the edge that
 * faces the light: bright where the light comes through, dark at the heart.
 * `light` points toward the light, or gives that direction per pixel (a point
 * light); tones dark -> light. `power` scales how bright the pixel can get.
 */
export function shadeMass(
  c: Canvas,
  mask: Canvas,
  tones: Col[],
  light: [number, number] | ((x: number, y: number) => [number, number]),
  depth = 8,
  seed = 1,
  grain = 0.12,
  power: (x: number, y: number) => number = () => 1,
) {
  for (let y = 0; y < mask.h; y++)
    for (let x = 0; x < mask.w; x++) {
      if (!mask.get(x, y)[3]) continue;
      const [ax, ay] = typeof light === 'function' ? light(x, y) : light;
      const n = Math.hypot(ax, ay) || 1;
      let k = 1;
      while (k <= depth && mask.get(Math.round(x + (ax / n) * k), Math.round(y + (ay / n) * k))[3]) k++;
      const t = (1 - (k - 1) / depth) * power(x, y) + (hash(x, y, seed) - 0.5) * grain;
      c.set(x, y, bands(tones, t, x, y, 3));
    }
}

/** Fractal 2D value noise, 0..1: `octaves` layers from `cell` pixels down. */
export function fbm2D(seed: number, cell: number, octaves: number): (x: number, y: number) => number {
  const layers = Array.from({ length: octaves }, (_, i) => noise2D(seed + i * 101, Math.max(1, cell / 2 ** i)));
  return (x, y) => {
    let v = 0;
    let sum = 0;
    let a = 1;
    for (const n of layers) {
      v += n(x, y) * a;
      sum += a;
      a *= 0.5;
    }
    return v / sum;
  };
}
