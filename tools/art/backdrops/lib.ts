/**
 * Shared builders for parallax backdrops.
 * Everything here draws with x-wrapping so layers tile seamlessly.
 */
import { Canvas, type RGBA, bayer, fbm1D, hex, mix, Rng } from '../lib/canvas.ts';

export const W = 960;
export const H = 320;
/** Top of the walkable ground plane. */
export const HORIZON = 170;

export type Col = RGBA;
/** hex list -> colours */
export const cols = (...list: string[]): Col[] => list.map((s) => hex(s));
export const wrap = (x: number) => ((Math.round(x) % W) + W) % W;
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 at the horizon, 1 at the bottom edge. */
export const depth = (y: number) => clamp((y - HORIZON) / (H - 1 - HORIZON));

export const layer = () => new Canvas(W, H);

// ------------------------------------------------------------ primitives

/** Opaque/blended pixel with x wrap. */
export function px(c: Canvas, x: number, y: number, col: Col) {
  c.setWrap(x, Math.round(y), col);
}

export function wRect(c: Canvas, x: number, y: number, w: number, h: number, col: Col) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(c, x + i, y + j, col);
}

export function wEllipse(c: Canvas, cx: number, cy: number, rx: number, ry: number, col: Col) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x - cx) / (rx || 1);
      const ny = (y - cy) / (ry || 1);
      if (nx * nx + ny * ny <= 1) px(c, x, y, col);
    }
}

export function wLine(c: Canvas, x0: number, y0: number, x1: number, y1: number, col: Col) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) px(c, Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), col);
}

/** Blit a small canvas with x wrap. `anchor` bottom-centre by default. */
export function place(c: Canvas, s: Canvas, x: number, baseY: number, flipX = false) {
  c.blit(s, Math.round(x - s.w / 2), Math.round(baseY - s.h + 1), { wrapX: true, flipX });
}

/**
 * Palette for ASCII stamps: digits 0-7 index ramp A, a-h ramp B, A-H ramp C.
 * Index 0 is the darkest (outline) tone by convention.
 */
export function pal(a: Col[], b: Col[] = [], c: Col[] = []): Record<string, Col> {
  const out: Record<string, Col> = {};
  a.forEach((col, i) => (out[String(i)] = col));
  b.forEach((col, i) => (out[String.fromCharCode(97 + i)] = col));
  c.forEach((col, i) => (out[String.fromCharCode(65 + i)] = col));
  return out;
}

export function stampCanvas(rows: readonly string[], palette: Record<string, Col>) {
  const w = Math.max(...rows.map((r) => r.length));
  return new Canvas(w, rows.length).stamp(rows, palette);
}

// -------------------------------------------------------------- gradients

/**
 * Banded vertical gradient with ordered dithering only in the transition
 * zone between neighbouring bands (keeps bands clean, pixel-art style).
 */
export function vGradient(c: Canvas, y0: number, y1: number, bands: Col[], sharp = 4.5) {
  const n = bands.length;
  for (let y = 0; y < c.h; y++) {
    const t = clamp((y - y0) / Math.max(1, y1 - y0));
    const p = t * (n - 1);
    const k = Math.min(n - 1, Math.floor(p));
    const f = clamp((p - k - 0.5) * sharp + 0.5);
    for (let x = 0; x < c.w; x++) c.set(x, y, bands[Math.min(n - 1, f > bayer(x, y) ? k + 1 : k)]);
  }
}

/**
 * Radial glow as three flat translucent discs with crisp edges (no stipple),
 * for crystals, lanterns and fires.
 */
export function glow(c: Canvas, cx: number, cy: number, r: number, col: Col, strength = 1, squash = 1) {
  const steps: [number, number][] = [[1, 46], [0.66, 62], [0.36, 84]];
  for (const [k, a] of steps) {
    const rr = r * k;
    const tone: Col = [col[0], col[1], col[2], Math.round(a * strength)];
    for (let y = Math.floor(cy - rr * squash); y <= cy + rr * squash; y++)
      for (let x = Math.floor(cx - rr); x <= cx + rr; x++) {
        if (Math.hypot(x - cx, (y - cy) / squash) <= rr) px(c, x, y, tone);
      }
  }
}

/**
 * Flat mist band with crisp wavy edges: a faint outer body and a denser core
 * (two alpha steps, no stipple). Tileable.
 */
export function mist(c: Canvas, yMid: number, half: number, col: Col, seed: number, strength = 0.8, cells = 6) {
  const f = fbm1D(seed, W, cells, 3);
  const g = fbm1D(seed + 311, W, cells + 2, 3);
  const outer: Col = [col[0], col[1], col[2], Math.round(120 * strength)];
  const core: Col = [col[0], col[1], col[2], Math.round(215 * strength)];
  for (let x = 0; x < W; x++) {
    const thick = half * (0.5 + f(x) * 0.9);
    const yc = yMid + (g(x) - 0.5) * half * 0.8;
    for (let y = Math.floor(yc - thick); y <= yc + thick; y++) {
      const d = Math.abs(y - yc) / thick;
      c.blend(x, y, d < 0.5 ? core : outer);
    }
  }
}

/**
 * Atmospheric haze: blend toward `haze` in a few flat steps, dithering only
 * in the narrow zone between steps (clean bands instead of noisy stipple).
 */
export function hazeMix(col: Col, haze: Col, h: number, x: number, y: number, levels = 5): Col {
  if (h <= 0) return col;
  const p = clamp(h) * levels;
  const k = Math.floor(p);
  const f = clamp((p - k - 0.5) * 4 + 0.5);
  const idx = Math.min(levels, f > bayer(x, y) ? k + 1 : k);
  return idx === 0 ? col : mix(col, haze, idx / levels);
}

// ---------------------------------------------------------------- terrain

/** Tileable height line: returns the top y for every column. */
export function heights(seed: number, base: number, amp: number, cells: number, oct = 4, shape: (v: number) => number = (v) => v): number[] {
  const f = fbm1D(seed, W, cells, oct);
  const raw = Array.from({ length: W }, (_, x) => f(x));
  const lo = Math.min(...raw);
  const hi = Math.max(...raw);
  return raw.map((v) => Math.round(base - amp * shape((v - lo) / (hi - lo || 1))));
}

function smooth(top: number[], r: number) {
  return top.map((_, x) => {
    let s = 0;
    for (let k = -r; k <= r; k++) s += top[wrap(x + k)];
    return s / (2 * r + 1);
  });
}

export interface RidgeStyle {
  /** lit face */
  light: Col;
  /** shadowed face */
  shade: Col;
  /** 1px highlight along lit crests */
  rim?: Col;
  /** how far the light/shadow boundary leans right per pixel of depth */
  skew?: number;
  /** smoothing radius for facet detection (bigger = larger facets) */
  facet?: number;
  /** fill down to this y (exclusive) */
  bottom?: number;
  /** dithered haze toward the base */
  haze?: { col: Col; from: number; to: number; max?: number };
  /** snow line: pixels above this y use snow colours */
  snow?: { y: number; light: Col; shade: Col; jag?: number };
  /** texture hook: return a colour to override, or null */
  tex?: (x: number, y: number, d: number, lit: boolean) => Col | null;
}

/**
 * Fill a silhouette under a height line with faceted light/shadow:
 * right-facing slopes are in shadow and the boundary runs diagonally
 * down-right from each crest (light from the top-left).
 */
export function fillRidge(c: Canvas, top: number[], s: RidgeStyle) {
  const sm = smooth(top, s.facet ?? 5);
  const facing = sm.map((_, x) => sm[wrap(x + 2)] - sm[wrap(x - 2)] <= 0); // true = rising to the right = lit
  const skew = s.skew ?? 0.7;
  const bottom = s.bottom ?? HORIZON + 6;
  const jag = s.snow?.jag ?? 0;
  for (let x = 0; x < W; x++) {
    for (let y = top[x]; y < bottom; y++) {
      const d = y - top[x];
      const lit = facing[wrap(x - Math.floor(d * skew))];
      let col = lit ? s.light : s.shade;
      if (s.snow) {
        const line = s.snow.y + ((x * 7 + Math.floor(x / 3) * 5) % (jag * 2 + 1)) - jag + (lit ? 3 : -2);
        if (y < line) col = lit ? s.snow.light : s.snow.shade;
      }
      if (s.rim && d === 0 && lit) col = s.rim;
      const t = s.tex?.(x, y, d, lit);
      if (t) col = t;
      if (s.haze) col = hazeMix(col, s.haze.col, clamp((y - s.haze.from) / (s.haze.to - s.haze.from)) * (s.haze.max ?? 1), x, y);
      c.set(x, y, col);
    }
  }
}

/** Soft rolling silhouette (hills, canopy mass): rim light on top, darker base. */
export function fillHills(c: Canvas, top: number[], o: { rim: Col; body: Col; low: Col; bottom?: number; rimW?: number; lowFrom?: number; haze?: RidgeStyle['haze'] }) {
  const bottom = o.bottom ?? HORIZON + 6;
  const sm = smooth(top, 3);
  for (let x = 0; x < W; x++) {
    const lit = sm[wrap(x + 2)] - sm[wrap(x - 2)] <= 0.3;
    for (let y = top[x]; y < bottom; y++) {
      const d = y - top[x];
      let col = o.body;
      if (d < (o.rimW ?? 2) + (lit ? 1 : -1)) col = o.rim;
      else if (o.lowFrom != null && (d - o.lowFrom) / 10 > bayer(x, y)) col = o.low;
      if (o.haze) col = hazeMix(col, o.haze.col, clamp((y - o.haze.from) / (o.haze.to - o.haze.from)) * (o.haze.max ?? 1), x, y);
      c.set(x, y, col);
    }
  }
}

// ------------------------------------------------------------------ props

/** Fluffy cumulus: lit top-left, shaded flat base. */
export function cloud(c: Canvas, cx: number, baseY: number, w: number, h: number, tones: Col[], rng: Rng) {
  const t = new Canvas(Math.ceil(w + 12), Math.ceil(h + 10));
  const puffs: [number, number, number][] = [];
  const n = Math.max(3, Math.round(w / 9));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const arch = Math.sin(u * Math.PI);
    const r = Math.max(2.5, h * (0.3 + 0.38 * arch) * rng.range(0.8, 1.15));
    puffs.push([6 + u * w, 5 + h - r * 0.7 - arch * h * 0.22 * rng.range(0.6, 1.2), r]);
  }
  const base = 5 + h;
  const draw = (dx: number, dy: number, shrink: number, col: Col) => {
    for (const [x, y, r] of puffs) if (r - shrink > 0.8) t.ellipse(x + dx, y + dy, r - shrink, (r - shrink) * 0.92, col);
  };
  draw(0, 0, 0, tones[2]);
  draw(-1, -2, 1.5, tones[1]);
  draw(-2, -4, 3.6, tones[0]);
  // flat base
  for (let y = base - 1; y < t.h; y++) for (let x = 0; x < t.w; x++) t.set(x, y, [0, 0, 0, 0]);
  for (let x = 0; x < t.w; x++) if (t.get(x, base - 2)[3]) t.set(x, base - 2, tones[2]);
  c.blit(t, Math.round(cx - t.w / 2), Math.round(baseY - base), { wrapX: true });
}

/** Long flat stratus streak. */
export function streak(c: Canvas, cx: number, y: number, w: number, hgt: number, light: Col, under: Col) {
  for (let i = -w / 2; i <= w / 2; i++) {
    const e = 1 - Math.abs(i) / (w / 2);
    const th = Math.max(1, Math.round(hgt * Math.sqrt(e)));
    for (let j = 0; j < th; j++) px(c, cx + i, y + j - Math.floor(th / 2), j === th - 1 && th > 1 ? under : light);
  }
}

export interface TreeStyle {
  /** canopy tones dark -> light (4) */
  leaf: Col[];
  /** trunk tones dark -> light (3) */
  trunk: Col[];
  outline?: Col;
}

/** Round-canopy broadleaf tree. Returns a small canvas (anchor bottom-centre). */
export function leafTree(rng: Rng, o: { r: number; trunkH: number; trunkW?: number; style: TreeStyle; squash?: number }) {
  const { r, trunkH, style } = o;
  const tw = o.trunkW ?? Math.max(2, Math.round(r / 4.5));
  const sq = o.squash ?? 0.85;
  const w = Math.ceil(r * 2.6) + 6;
  const ch = Math.ceil(r * 2 * sq) + 6;
  const t = new Canvas(w, ch + trunkH + 2);
  const cx = w / 2;
  const cy = 3 + r * sq;
  // trunk
  const tx = Math.round(cx - tw / 2);
  const ty = Math.round(cy + r * sq * 0.35);
  for (let y = ty; y < t.h - 1; y++) {
    const flare = y > t.h - 4 ? 1 : 0;
    for (let x = -flare; x < tw + flare; x++) {
      const col = x <= 0 ? style.trunk[2] : x >= tw - 1 ? style.trunk[0] : style.trunk[1];
      t.set(tx + x, y, col);
    }
  }
  // branches peeking into the canopy
  t.line(tx, ty + 2, tx - Math.round(r * 0.35), ty - Math.round(r * 0.3), style.trunk[1]);
  t.line(tx + tw - 1, ty + 3, tx + tw + Math.round(r * 0.3), ty - Math.round(r * 0.25), style.trunk[0]);
  // canopy blobs
  const blobs: [number, number, number][] = [[cx, cy, r * 0.72]];
  const n = 5 + Math.round(r / 5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const rr = r * rng.range(0.36, 0.52);
    blobs.push([cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.52 * sq, rr]);
  }
  const pass = (dx: number, dy: number, k: number, col: Col, onlyTop = false) => {
    for (const [x, y, rr] of blobs) {
      if (onlyTop && (y > cy + r * 0.1 || x > cx + r * 0.25)) continue;
      const q = rr * k;
      if (q > 0.9) t.ellipse(x + dx, y + dy, q, q * sq, col);
    }
  };
  pass(0, 0, 1, style.leaf[0]);
  pass(-1, -1.5, 0.9, style.leaf[1]);
  pass(-1.5, -2.5, 0.68, style.leaf[2]);
  pass(-2, -3.5, 0.36, style.leaf[3], true);
  // leaf flecks: small arcs of the neighbouring tone
  for (let i = 0; i < r * 2.2; i++) {
    const x = Math.round(rng.range(4, w - 4));
    const y = Math.round(rng.range(4, ch - 2));
    const here = t.get(x, y);
    const idx = style.leaf.findIndex((l) => l[0] === here[0] && l[1] === here[1] && l[2] === here[2]);
    if (idx < 0) continue;
    const to = style.leaf[rng.chance(0.5) ? Math.max(0, idx - 1) : Math.min(3, idx + 1)];
    t.set(x, y, to);
    if (t.get(x + 1, y)[3]) t.set(x + 1, y, to);
    if (rng.chance(0.5) && t.get(x + 2, y + 1)[3]) t.set(x + 2, y + 1, to);
  }
  if (style.outline) t.outline(style.outline);
  return t;
}

/** Conifer made of stacked tiers. */
export function pineTree(o: { h: number; w: number; leaf: Col[]; trunk: Col; outline?: Col }) {
  const { h, w } = o;
  const t = new Canvas(w + 4, h + 3);
  const cx = Math.floor(t.w / 2);
  const tiers = Math.max(3, Math.round(h / 7));
  t.rect(cx - 1, h - 2, 2, 4, o.trunk);
  for (let i = tiers - 1; i >= 0; i--) {
    const u = i / (tiers - 1 || 1);
    const tierW = Math.max(2, Math.round(lerp(w * 0.22, w, u)));
    const y0 = Math.round(lerp(1, h - 9, u));
    const th = Math.round(h / tiers) + 4;
    for (let y = 0; y < th; y++) {
      const half = Math.round((tierW / 2) * (y / (th - 1)));
      for (let x = -half; x <= half; x++) {
        const col = x < -half * 0.2 ? o.leaf[2] : x > half * 0.45 ? o.leaf[0] : o.leaf[1];
        t.set(cx + x, y0 + y, y === th - 1 ? o.leaf[0] : col);
      }
    }
  }
  if (o.outline) t.outline(o.outline);
  return t;
}

/** Faceted boulder. tones dark -> light (4). */
export function boulder(rng: Rng, w: number, h: number, tones: Col[], outline?: Col) {
  const t = new Canvas(w + 4, h + 3);
  const cx = t.w / 2;
  const top = Array.from({ length: t.w }, (_, x) => {
    const u = (x - 2) / (w - 1 || 1);
    if (u < 0 || u > 1) return 999;
    const dome = Math.pow(Math.sin(u * Math.PI), 0.55);
    return Math.round(h + 1 - dome * h * (0.82 + 0.18 * Math.sin(u * 9 + w)));
  });
  const peak = cx + rng.range(-w * 0.15, w * 0.1);
  for (let x = 0; x < t.w; x++)
    for (let y = top[x]; y <= h + 1; y++) {
      const d = y - top[x];
      const side = x - peak - d * 0.55;
      let col = side < -w * 0.12 ? tones[2] : side < w * 0.12 ? tones[1] : tones[0];
      if (d <= 1 && x < peak + 2) col = tones[3];
      if (y >= h) col = tones[0];
      t.set(x, y, col);
    }
  // a crack
  let kx = Math.round(peak + rng.range(-2, 2));
  for (let y = top[Math.min(t.w - 1, Math.max(0, kx))] + 2; y < h - 1; y += 1) {
    if (t.get(kx, y)[3]) t.set(kx, y, tones[0]);
    if (rng.chance(0.5)) kx += rng.chance(0.5) ? 1 : -1;
    if (rng.chance(0.25)) break;
  }
  if (outline) t.outline(outline);
  return t;
}

// ------------------------------------------------------------ ground plane

export interface GroundStyle {
  seed: number;
  /** base tones from the horizon to the bottom edge */
  ramp: Col[];
  /** low-contrast blotches: [lighter tone, darker tone] mixed over the base by this amount */
  blotch?: { light: Col; dark: Col; count: number; amount?: number };
}

/** Fill the walkable plane with a calm depth gradient plus flat blotches. */
export function groundBase(c: Canvas, g: GroundStyle) {
  const rng = new Rng(g.seed);
  for (let y = HORIZON; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = depth(y) * (g.ramp.length - 1);
      const k = Math.min(g.ramp.length - 1, Math.floor(p));
      const f = clamp((p - k - 0.5) * 2.6 + 0.5);
      c.set(x, y, g.ramp[Math.min(g.ramp.length - 1, f > bayer(x, y) ? k + 1 : k)]);
    }
  if (g.blotch) blotches(c, rng, g.blotch.count, g.blotch.light, g.blotch.dark, g.blotch.amount ?? 0.35);
}

/**
 * Flat low-contrast elliptical patches on the plane, flatter and smaller
 * toward the horizon. `ok` limits where they may appear.
 */
export function blotches(c: Canvas, rng: Rng, count: number, light: Col, dark: Col, amount = 0.35, ok: (x: number, y: number) => boolean = () => true, y0 = HORIZON + 4, y1 = H - 2) {
  for (let i = 0; i < count; i++) {
    const y = y0 + Math.pow(rng.float(), 0.8) * (y1 - y0);
    const d = depth(y);
    const rx = lerp(7, 34, d) * rng.range(0.6, 1.3);
    const ry = Math.max(1, rx * lerp(0.14, 0.26, d));
    const tone = rng.chance(0.5) ? light : dark;
    const cx = rng.range(0, W);
    for (let yy = Math.floor(y - ry); yy <= y + ry; yy++) {
      if (yy < HORIZON + 1 || yy >= H) continue;
      for (let xx = Math.floor(cx - rx); xx <= cx + rx; xx++) {
        const nx = (xx - cx) / rx;
        const ny = (yy - y) / ry;
        if (nx * nx + ny * ny > 1 || !ok(wrap(xx), yy)) continue;
        c.set(wrap(xx), yy, mix(c.get(wrap(xx), yy), tone, amount));
      }
    }
  }
}

export interface PathStyle {
  seed: number;
  /** centre line and half height at the top/bottom edge (logical y) */
  top: number;
  bottom: number;
  wobble?: number;
  /** tones from the far edge to the near edge */
  ramp: Col[];
  /** darker lip along the far edge and lighter lip along the near edge */
  lipDark: Col;
  lipLight?: Col;
  /** dither the edges into the surrounding ground */
  ragged?: number;
}

/** A wide trail across the plane. Returns the edge lines for placing details. */
export function path(c: Canvas, p: PathStyle) {
  const wob = p.wobble ?? 5;
  const a = fbm1D(p.seed, W, 5, 3);
  const b = fbm1D(p.seed + 77, W, 4, 3);
  const top = Array.from({ length: W }, (_, x) => Math.round(p.top + (a(x) - 0.5) * 2 * wob));
  const bot = Array.from({ length: W }, (_, x) => Math.round(p.bottom + (b(x) - 0.5) * 2 * wob * 1.4));
  const rag = p.ragged ?? 2;
  for (let x = 0; x < W; x++) {
    for (let y = top[x] - rag; y <= bot[x] + rag; y++) {
      const edge = Math.min(y - top[x], bot[x] - y);
      if (edge < 0 && (edge + rag + 1) / (rag + 1) <= bayer(x * 3, y)) continue;
      if (edge < 0 && (x * 13 + y * 7) % 5 < 2) continue;
      const t = clamp((y - top[x]) / Math.max(1, bot[x] - top[x]));
      const pp = t * (p.ramp.length - 1);
      const k = Math.min(p.ramp.length - 1, Math.floor(pp));
      const f = clamp((pp - k - 0.5) * 2.4 + 0.5);
      let col = p.ramp[Math.min(p.ramp.length - 1, f > bayer(x, y) ? k + 1 : k)];
      if (edge === 0 && y === top[x]) col = p.lipDark;
      if (edge === 0 && y === bot[x] && p.lipLight) col = p.lipLight;
      c.set(x, y, col);
    }
  }
  return { top, bot };
}

/** Scatter helper: calls fn with a random point on the plane, biased by depth. */
export function scatter(rng: Rng, count: number, y0: number, y1: number, fn: (x: number, y: number, d: number) => void) {
  for (let i = 0; i < count; i++) {
    const y = Math.round(rng.range(y0, y1));
    fn(Math.round(rng.range(0, W)), y, depth(y));
  }
}

/** Evenly spread x positions with jitter, wrapping-safe (for landmark placement). */
export function spread(rng: Rng, count: number, jitter = 0.35, offset = 0) {
  const step = W / count;
  return Array.from({ length: count }, (_, i) => Math.round(offset + (i + 0.5 + rng.range(-jitter, jitter)) * step));
}

/** Grass tuft drawn directly: blades fan upward from (x, y). */
export function tuft(c: Canvas, x: number, y: number, size: number, tones: Col[], rng: Rng) {
  const blades = 2 + Math.round(size);
  for (let i = 0; i < blades; i++) {
    const lean = (i - (blades - 1) / 2) * 0.7 + rng.range(-0.3, 0.3);
    const len = Math.max(1, Math.round(size * rng.range(0.9, 1.9)));
    const col = tones[Math.min(tones.length - 1, i % tones.length)];
    for (let k = 0; k < len; k++) px(c, x + Math.round(lean * (k / Math.max(1, len - 1)) * (1 + size * 0.3)), y - k, col);
  }
}

export { Canvas, Rng, hex, mix, bayer, fbm1D };
