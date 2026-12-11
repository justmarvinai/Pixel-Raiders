/**
 * Tiny pixel-art toolkit for the code-drawn art generators.
 * Everything is integer pixels, no anti-aliasing.
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

export type RGBA = readonly [number, number, number, number];

export const CLEAR: RGBA = [0, 0, 0, 0];

/** '#rgb', '#rrggbb' or '#rrggbbaa' -> RGBA */
export function hex(s: string, alpha = 255): RGBA {
  let h = s.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) : alpha;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
}

export function mix(a: RGBA, b: RGBA, t: number): RGBA {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
    Math.round(a[3] + (b[3] - a[3]) * t),
  ];
}

export const withAlpha = (c: RGBA, a: number): RGBA => [c[0], c[1], c[2], a];
export const lighten = (c: RGBA, t: number) => mix(c, [255, 255, 255, c[3]], t);
export const darken = (c: RGBA, t: number) => mix(c, [0, 0, 0, c[3]], t);

/** Build an n-step ramp through the given colour stops. */
export function ramp(stops: (RGBA | string)[], n: number): RGBA[] {
  const cs = stops.map((s) => (typeof s === 'string' ? hex(s) : s));
  if (n === 1) return [cs[0]];
  return Array.from({ length: n }, (_, i) => {
    const p = (i / (n - 1)) * (cs.length - 1);
    const k = Math.min(cs.length - 2, Math.floor(p));
    return mix(cs[k], cs[k + 1], p - k);
  });
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither threshold in (0,1) for a pixel. */
export const bayer = (x: number, y: number) => (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

/** Pick a ramp colour for t in [0,1] with ordered dithering between neighbours. */
export function ditherPick(colors: RGBA[], t: number, x: number, y: number): RGBA {
  const p = Math.max(0, Math.min(1, t)) * (colors.length - 1);
  const k = Math.floor(p);
  return colors[Math.min(colors.length - 1, p - k > bayer(x, y) ? k + 1 : k)];
}

/** Deterministic RNG (mulberry32). */
export class Rng {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  float() {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) {
    return a + this.float() * (b - a);
  }
  int(a: number, b: number) {
    return Math.floor(this.range(a, b + 1));
  }
  chance(p: number) {
    return this.float() < p;
  }
  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.float() * items.length)];
  }
}

/** Periodic 1D value noise: seamless over `period`. Returns 0..1. */
export function noise1D(seed: number, period: number) {
  const rng = new Rng(seed);
  const v = Array.from({ length: period }, () => rng.float());
  return (x: number) => {
    const xx = ((x % period) + period) % period;
    const i = Math.floor(xx);
    const f = xx - i;
    const u = f * f * (3 - 2 * f);
    return v[i] * (1 - u) + v[(i + 1) % period] * u;
  };
}

/** Sum of octaves of periodic noise; tileable over `width`. Returns ~0..1. */
export function fbm1D(seed: number, width: number, baseCells: number, octaves = 4) {
  const layers = Array.from({ length: octaves }, (_, o) => noise1D(seed + o * 101, baseCells * 2 ** o));
  return (x: number) => {
    let sum = 0;
    let amp = 1;
    let total = 0;
    layers.forEach((n, o) => {
      sum += n((x / width) * baseCells * 2 ** o) * amp;
      total += amp;
      amp *= 0.5;
    });
    return sum / total;
  };
}

export class Canvas {
  readonly data: Uint8ClampedArray;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.data = new Uint8ClampedArray(w * h * 4);
  }

  inside(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x: number, y: number): RGBA {
    if (!this.inside(x, y)) return CLEAR;
    const i = (y * this.w + x) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  /** Overwrite a pixel (no blending). */
  set(x: number, y: number, c: RGBA) {
    x = Math.round(x);
    y = Math.round(y);
    if (!this.inside(x, y)) return;
    const i = (y * this.w + x) * 4;
    this.data[i] = c[0];
    this.data[i + 1] = c[1];
    this.data[i + 2] = c[2];
    this.data[i + 3] = c[3];
  }

  /** Alpha-blend a pixel over what is there. */
  blend(x: number, y: number, c: RGBA) {
    x = Math.round(x);
    y = Math.round(y);
    if (!this.inside(x, y) || c[3] === 0) return;
    if (c[3] === 255) return this.set(x, y, c);
    const i = (y * this.w + x) * 4;
    const a = c[3] / 255;
    const da = this.data[i + 3] / 255;
    const oa = a + da * (1 - a);
    if (oa === 0) return;
    for (let k = 0; k < 3; k++) this.data[i + k] = (c[k] * a + this.data[i + k] * da * (1 - a)) / oa;
    this.data[i + 3] = oa * 255;
  }

  /** x wraps around the canvas width: for horizontally tileable layers. */
  setWrap(x: number, y: number, c: RGBA) {
    this.blend(((Math.round(x) % this.w) + this.w) % this.w, y, c);
  }

  fill(c: RGBA) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.set(x, y, c);
    return this;
  }

  rect(x: number, y: number, w: number, h: number, c: RGBA) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.blend(x + i, y + j, c);
    return this;
  }

  frame(x: number, y: number, w: number, h: number, c: RGBA) {
    this.rect(x, y, w, 1, c).rect(x, y + h - 1, w, 1, c);
    this.rect(x, y + 1, 1, h - 2, c).rect(x + w - 1, y + 1, 1, h - 2, c);
    return this;
  }

  line(x0: number, y0: number, x1: number, y1: number, c: RGBA) {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.blend(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
    return this;
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGBA) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / (rx || 1);
        const ny = (y - cy) / (ry || 1);
        if (nx * nx + ny * ny <= 1) this.blend(x, y, c);
      }
    return this;
  }

  circle(cx: number, cy: number, r: number, c: RGBA) {
    return this.ellipse(cx, cy, r, r, c);
  }

  /** Draw another canvas onto this one with alpha blending. */
  blit(src: Canvas, dx: number, dy: number, opts: { flipX?: boolean; wrapX?: boolean; map?: (c: RGBA, x: number, y: number) => RGBA } = {}) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        let c = src.get(opts.flipX ? src.w - 1 - x : x, y);
        if (c[3] === 0) continue;
        if (opts.map) c = opts.map(c, x, y);
        if (opts.wrapX) this.setWrap(dx + x, dy + y, c);
        else this.blend(dx + x, dy + y, c);
      }
    return this;
  }

  /**
   * Stamp ASCII pixel art. Each char maps to a colour via `palette`;
   * space and '.' are transparent.
   */
  stamp(rows: readonly string[], palette: Record<string, RGBA | string>, dx = 0, dy = 0, flipX = false) {
    rows.forEach((row, y) => {
      [...row].forEach((ch, x) => {
        if (ch === ' ' || ch === '.') return;
        const p = palette[ch];
        if (!p) throw new Error(`stamp: no palette entry for '${ch}'`);
        this.blend(dx + (flipX ? row.length - 1 - x : x), dy + y, typeof p === 'string' ? hex(p) : p);
      });
    });
    return this;
  }

  /** Add a 1px outline around all opaque pixels (4- or 8-connected). */
  outline(c: RGBA, diagonal = false) {
    const src = this.clone();
    const n = diagonal
      ? [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]
      : [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (src.get(x, y)[3] !== 0) continue;
        if (n.some(([ox, oy]) => src.get(x + ox, y + oy)[3] > 127)) this.set(x, y, c);
      }
    return this;
  }

  map(fn: (c: RGBA, x: number, y: number) => RGBA) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) this.set(x, y, fn(this.get(x, y), x, y));
    return this;
  }

  clone() {
    const c = new Canvas(this.w, this.h);
    c.data.set(this.data);
    return c;
  }

  crop(x: number, y: number, w: number, h: number) {
    const c = new Canvas(w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(i, j, this.get(x + i, y + j));
    return c;
  }

  /** Nearest-neighbour integer upscale. */
  scaled(n: number) {
    const c = new Canvas(this.w * n, this.h * n);
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) c.set(x, y, this.get(Math.floor(x / n), Math.floor(y / n)));
    return c;
  }

  save(file: string) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const png = new PNG({ width: this.w, height: this.h });
    png.data = Buffer.from(this.data.buffer, this.data.byteOffset, this.data.byteLength);
    fs.writeFileSync(file, PNG.sync.write(png));
  }

  static load(file: string) {
    const png = PNG.sync.read(fs.readFileSync(file));
    const c = new Canvas(png.width, png.height);
    c.data.set(png.data);
    return c;
  }
}

/** Lay canvases out in a grid on a dark background for quick visual review. */
export function contactSheet(items: { label?: string; canvas: Canvas }[], opts: { scale?: number; cols?: number; pad?: number; bg?: RGBA } = {}) {
  const scale = opts.scale ?? 4;
  const pad = opts.pad ?? 4;
  const cols = opts.cols ?? 8;
  const cw = Math.max(...items.map((i) => i.canvas.w)) * scale + pad * 2;
  const ch = Math.max(...items.map((i) => i.canvas.h)) * scale + pad * 2;
  const sheet = new Canvas(cols * cw, Math.ceil(items.length / cols) * ch).fill(opts.bg ?? hex('#1b2040'));
  items.forEach((it, i) => sheet.blit(it.canvas.scaled(scale), (i % cols) * cw + pad, Math.floor(i / cols) * ch + pad));
  return sheet;
}
