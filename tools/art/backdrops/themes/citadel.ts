/** Skyreach Citadel: marble ruins high above a sea of clouds at golden hour. */
import {
  type Col, Canvas, H, HORIZON, Rng, W, boulder, clamp, cols, depth, fbm1D, glow, hex, layer, lerp, mix, pal, place, px, scatter, spread,
  stampCanvas, vGradient, wEllipse, wRect, wrap,
} from '../lib.ts';
import { sunDisc } from '../props.ts';
import type { Theme } from '../theme.ts';

const SEED = 10100;

// zenith -> horizon: deep blue through lavender and rose into gold
const SKY = cols('#1c3370', '#24428a', '#30549e', '#4469b0', '#6080bc', '#8494c4', '#a99fc2', '#cdaab4', '#e9b9a2', '#f8c98f', '#ffd79a', '#ffe3ae');
const SUN_X = 432;
const SUN_Y = 127;
const SUNLIGHT = hex('#fff1c8');
// marble, dark -> light, per depth plane: plum shadows, warm ivory lights, flatter with distance
const MARBLE = cols('#6b5266', '#a0838e', '#cbb3ae', '#ebdacb', '#fff6e8');
const MID = cols('#b09cb4', '#c4b2c2', '#d6c6cc', '#e5d6d6', '#f0e2de');
const FAR = cols('#c0b0c8', '#d3c3d0', '#e5d6d8', '#f4e6e2');
const GOLD = cols('#6a4216', '#a86c20', '#dc9f36', '#f7d265', '#fff1b4');
const MID_GOLD = cols('#bc9a7c', '#d0ad88', '#e2c49a', '#f1dab6');
const FAR_GOLD = cols('#dab48c', '#ebca9c', '#fae4bc');
const CLOTH = cols('#464f88', '#5662a0', '#6a78b6', '#8794c8');
const FIRE = cols('#b8431a', '#f07c28', '#ffb449', '#ffe08a', '#fffbe2');
const MOSS = cols('#5b7046', '#7b9354', '#a5b86c');
const LINE = hex('#56405a');

const FLAME = ['...2...', '...2...', '..232..', '..2321.', '.12331.', '.13431.', '1234321', '.12321.'];
const FLAME_SMALL = ['..2..', '.232.', '12331', '.121.'];

// ---------------------------------------------------------------- helpers

const same = (a: Col, b: Col) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const CLEAR: Col = [0, 0, 0, 0];

/** Wrap-aware 1px outline around everything opaque on a layer. */
function outlineWrap(c: Canvas, col: Col) {
  const src = c.clone();
  const solid = (x: number, y: number) => y >= 0 && y < H && src.get(wrap(x), y)[3] > 127;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (src.get(x, y)[3] !== 0) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) c.set(x, y, col);
    }
}

/** Horizontal moulding: lit top edge, face shaded left to right, shadowed underside. t: 5 tones. */
function slab(c: Canvas, x: number, y: number, w: number, h: number, t: Col[]) {
  const x0 = Math.round(x - w / 2);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const v = (i + 0.5) / w;
      let k = v < 0.1 ? 4 : v < 0.55 ? 3 : v < 0.85 ? 2 : 1;
      if (j === 0) k = Math.min(4, k + 1);
      else if (j === h - 1 && h > 2) k = Math.max(0, k - 1);
      px(c, x0 + i, y + j, t[k]);
    }
}

/**
 * One row of a cloud sea seen from above: overlapping puffs lit from the upper
 * left and rimmed with sunlight, merging into a shadowed mass below.
 * t: [deep, shadow, body, lit, rim]
 */
function cloudRow(c: Canvas, rng: Rng, y: number, rMin: number, rMax: number, t: Col[], o: { squash?: number; bottom?: number; heaps?: number; from?: number; to?: number } = {}) {
  const squash = o.squash ?? 0.5;
  const bottom = o.bottom ?? 186;
  const from = o.from ?? 0;
  const to = o.to ?? W;
  const puffs: [number, number, number][] = [];
  for (let x = from + rng.range(0, rMin); x < to; ) {
    const r = rMin * Math.pow(rMax / rMin, Math.pow(rng.float(), 1.5));
    const heap = rng.chance(o.heaps ?? 0.15) ? rng.range(0.5, 1.1) : 0;
    puffs.push([x, y + r * squash * (rng.range(-0.15, 0.35) - heap), r]);
    x += r * rng.range(0.75, 1.25);
  }
  puffs.sort((a, b) => a[1] + a[2] * squash - (b[1] + b[2] * squash));
  const tmp = layer();
  if (o.from == null) for (let x = 0; x < W; x++) for (let yy = y + 1; yy < bottom; yy++) tmp.set(x, yy, t[1]);
  for (const [cx, cy, r] of puffs) {
    const ry = r * squash;
    for (let yy = Math.floor(cy - ry); yy <= Math.min(bottom - 1, cy + ry); yy++)
      for (let xx = Math.floor(cx - r); xx <= Math.ceil(cx + r); xx++) {
        const nx = (xx - cx) / r;
        const ny = (yy - cy) / ry;
        const q = nx * nx + ny * ny;
        if (q > 1) continue;
        const lum = -0.5 * nx - 0.75 * ny + 0.45 * Math.sqrt(1 - q);
        tmp.set(wrap(xx), yy, t[lum > 0.78 ? 3 : lum > 0.3 ? 2 : lum > -0.12 ? 1 : 0]);
      }
  }
  const src = tmp.clone();
  for (let yy = 1; yy < bottom; yy++)
    for (let x = 0; x < W; x++) {
      const p = src.get(x, yy);
      if (p[3] && !src.get(x, yy - 1)[3] && !same(p, t[0])) tmp.set(x, yy, t[4]);
    }
  c.blit(tmp, 0, 0);
}

// -------------------------------------------------------------------- sky

/**
 * Flat-bottomed cloud bank of a few low domes, lit from beneath by the low sun:
 * a bright rim along the base, cool shadowed tops. t: [top, body, underside, rim].
 */
function sunsetCloud(c: Canvas, rng: Rng, cx: number, y: number, w: number, h: number, t: Col[]) {
  const domes = Array.from({ length: Math.max(2, Math.round(w / 16)) }, () => ({ u: rng.range(0.15, 0.85) * w, hw: rng.range(0.12, 0.3) * w, h: h * rng.range(0.5, 1) }));
  for (let i = 0; i < w; i++) {
    const tail = Math.min(i, w - 1 - i) < w * 0.12 ? 1 : 2;
    let th = rng.chance(0.85) ? tail : 0;
    for (const d of domes) {
      const q = (i - d.u) / d.hw;
      if (q * q < 1) th = Math.max(th, Math.round(d.h * Math.sqrt(1 - q * q)));
    }
    for (let j = 0; j < th; j++) px(c, cx - w / 2 + i, y - j, j === 0 ? t[3] : j === 1 ? t[2] : j >= th - 2 && th > 4 ? t[0] : t[1]);
  }
}

function sky() {
  const c = layer();
  vGradient(c, 48, 166, SKY);
  const rng = new Rng(SEED + 1);
  // faint rays fanning out of the low sun (kept off the top rows, which the renderer extends upward)
  const rays = Array.from({ length: 18 }, (_, i) => ({ a: (i / 18) * Math.PI * 2 + rng.range(-0.08, 0.08), w: rng.range(0.022, 0.05) }));
  for (let y = 44; y < 170; y++)
    for (let x = SUN_X - 220; x <= SUN_X + 220; x++) {
      const d = Math.hypot(x - SUN_X, y - SUN_Y);
      if (d > 220 || d < 14) continue;
      const a = Math.atan2(y - SUN_Y, x - SUN_X);
      if (!rays.some((r) => Math.abs(((a - r.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < r.w)) continue;
      c.set(x, y, mix(c.get(x, y), SUNLIGHT, d < 60 ? 0.18 : d < 120 ? 0.11 : 0.05));
    }
  // cloud banks lit from beneath: violet up high, rose and gold nearer the sun
  const high = cols('#3a4f94', '#4e64a6', '#a487b2', '#e3aeb0');
  const midc = cols('#8288ba', '#9d98c2', '#e2aaab', '#ffd0a6');
  const low = cols('#c9a0ae', '#dab0b0', '#ffcd9a', '#fff0c4');
  for (const x of spread(rng, 5, 0.35, 40)) sunsetCloud(c, rng, x, rng.int(70, 84), rng.int(60, 120), rng.int(5, 8), high);
  for (const x of spread(rng, 5, 0.4, 130)) sunsetCloud(c, rng, x, rng.int(96, 110), rng.int(40, 90), rng.int(4, 6), midc);
  for (const x of spread(rng, 6, 0.45, 20)) {
    if (Math.abs(x - SUN_X) < 70) continue;
    sunsetCloud(c, rng, x, rng.int(122, 132), rng.int(30, 70), rng.int(3, 4), low);
  }
  sunDisc(c, SUN_X, SUN_Y, 13, hex('#fffdf2'), cols('#ffcf7e', '#ffdc9a', '#ffe9bc'));
  return c;
}

// -------------------------------------------------------------------- far

/** Slender distant tower: a corbelled top storey under an overhanging gilded cone. */
function spire(c: Canvas, x: number, base: number, h: number, w: number) {
  const top = base - h;
  const x0 = Math.round(x - w / 2);
  const mid = x0 + Math.floor(w / 2);
  for (let y = top; y < base; y++) for (let i = 0; i < w; i++) px(c, x0 + i, y, i === 0 ? FAR[3] : i < w / 2 ? FAR[2] : i === w - 1 ? FAR[0] : FAR[1]);
  for (let y = top; y < top + 5; y++) {
    px(c, x0 - 1, y, FAR[3]);
    px(c, x0 + w, y, FAR[0]);
  }
  wRect(c, x0, top + 5, w, 1, FAR[0]);
  px(c, mid, top + 2, FAR[0]);
  for (let y = top + 11; y < base - 6; y += 10) px(c, mid, y, FAR[0]);
  const half0 = w / 2 + 2;
  const rh = Math.round(w * 2.4) + 2;
  for (let j = 0; j < rh; j++) {
    const half = half0 * (1 - j / rh);
    for (let i = Math.round(x - half); i < Math.round(x + half); i++) px(c, i, top - 1 - j, j === 0 ? FAR_GOLD[0] : i < x ? FAR_GOLD[1] : FAR_GOLD[0]);
  }
  wRect(c, Math.round(x - 0.5), top - rh - 3, 1, 3, FAR_GOLD[2]);
}

/** A sister keep far off on its own pinnacle: curtain wall, tall keep, flanking towers. */
function farKeep(c: Canvas, x: number, base: number) {
  const rock = cols('#b6a4c2', '#c9b6c8', '#dec8cc');
  for (let y = base - 12; y < 186; y++) {
    const half = 24 + (y - base + 12) * 0.8 + Math.sin(y * 0.9) * 1.2;
    for (let xx = Math.round(x - half); xx <= Math.round(x + half); xx++) {
      const u = (xx - (x - half)) / (2 * half);
      px(c, xx, y, u < 0.42 ? rock[2] : u < 0.78 ? rock[1] : rock[0]);
    }
  }
  spire(c, x - 20, base - 18, 40, 6);
  spire(c, x + 27, base - 16, 30, 4);
  // curtain wall with merlons
  for (let i = 0; i < 44; i++) {
    const v = i / 43;
    for (let y = base - (i % 4 < 2 ? 24 : 22); y < base - 12; y++) px(c, x - 22 + i, y, v < 0.3 ? FAR[3] : v < 0.75 ? FAR[2] : FAR[1]);
  }
  // the keep
  for (let y = base - 58; y < base - 22; y++) for (let i = 0; i < 14; i++) px(c, x - 7 + i, y, i < 3 ? FAR[3] : i < 9 ? FAR[2] : FAR[1]);
  for (const [dx, dy] of [[-1, -50], [-1, -40], [3, -45]]) wRect(c, x + dx, base + dy, 1, 3, FAR[0]);
  for (let i = 0; i < 16; i += 3) wRect(c, x - 8 + i, base - 60, 2, 2, FAR[2]);
  wRect(c, x - 8, base - 58, 16, 1, FAR[0]);
  for (let j = 0; j < 22; j++) {
    const half = 7 * (1 - j / 22);
    for (let i = Math.round(x - half); i < Math.round(x + half); i++) px(c, i, base - 59 - j, i < x ? FAR_GOLD[1] : FAR_GOLD[0]);
  }
  wRect(c, x, base - 84, 1, 4, FAR_GOLD[2]);
  spire(c, x + 15, base - 18, 52, 6);
}

/** Floating rock island: a grassy cap over hanging, faceted chunks of rock. */
function island(c: Canvas, rng: Rng, cx: number, top: number, w: number, deep: number, deco?: (x0: number, top: number) => void) {
  const rock = cols('#9b8db0', '#b2a1bc', '#cfb7bf', '#e8cec6');
  const grass = cols('#8f9f88', '#a9b791', '#c8d0a0');
  const x0 = Math.round(cx - w / 2);
  const n = fbm1D(rng.int(1, 1 << 20), 160, 16, 3);
  const chunks = [{ x: w * rng.range(0.42, 0.58), d: deep, hw: w * rng.range(0.3, 0.38) }];
  for (let k = rng.int(2, 4); k > 0; k--) chunks.push({ x: w * rng.range(0.12, 0.88), d: deep * rng.range(0.25, 0.6), hw: w * rng.range(0.1, 0.2) });
  const bottom: number[] = [];
  const owner: number[] = [];
  for (let i = 0; i < w; i++) {
    let b = top + 5 + n(i) * 2;
    let own = -1;
    chunks.forEach((ch, k) => {
      const t = 1 - Math.abs(i + 0.5 - ch.x) / ch.hw;
      if (t <= 0) return;
      const yb = top + 5 + ch.d * Math.pow(t, 1.25) * (0.85 + 0.3 * n(i + 40));
      if (yb > b) {
        b = yb;
        own = k;
      }
    });
    bottom.push(Math.round(b));
    owner.push(own);
  }
  for (let i = 0; i < w; i++) {
    const u = (i + 0.5) / w;
    const t0 = top - Math.round(Math.pow(Math.sin(u * Math.PI), 0.5) * 2);
    for (let y = t0; y <= bottom[i]; y++) {
      const d = y - t0;
      let col: Col;
      if (d < 2) col = u < 0.6 ? grass[2] : grass[1];
      else if (d === 2) col = grass[0];
      else if (d < 7) col = u < 0.08 ? rock[3] : u < 0.6 ? rock[3] : rock[2];
      else {
        const ch = chunks[owner[i]];
        const lit = ch ? i + 0.5 < ch.x - (y - t0) * 0.08 : u < 0.4;
        col = lit ? rock[2] : rock[1];
        if ((y + Math.round(i * 0.15)) % 7 === 0 && (i * 3 + y) % 7 > 1) col = lit ? rock[1] : rock[0];
      }
      if (y === bottom[i] && d > 6) col = rock[0];
      px(c, x0 + i, y, col);
    }
  }
  // roots and grass trailing over the rim
  for (let i = 2; i < w - 2; i += rng.int(3, 7)) {
    const len = rng.int(1, Math.min(7, bottom[i] - top - 4));
    for (let k = 0; k < len; k++) px(c, x0 + i + (k > 3 ? 1 : 0), top + 3 + k, k < 2 ? grass[1] : rock[0]);
  }
  deco?.(x0, top);
}

/** Tiny ruined temple for the top of a far island. */
function tinyTemple(c: Canvas, x: number, y: number) {
  for (const dx of [0, 5, 10, 15]) {
    if (dx === 15) {
      wRect(c, x + dx, y - 5, 2, 5, FAR[2]);
      continue;
    }
    wRect(c, x + dx, y - 9, 1, 9, FAR[3]);
    wRect(c, x + dx + 1, y - 9, 1, 9, FAR[1]);
  }
  wRect(c, x - 1, y - 11, 14, 2, FAR[3]);
  wRect(c, x - 1, y - 10, 14, 1, FAR[1]);
  for (let j = 0; j < 3; j++) wRect(c, x + j * 2, y - 12 - j, 12 - j * 4, 1, FAR[j === 0 ? 2 : 3]);
}

function farTree(c: Canvas, x: number, y: number, r: number) {
  wRect(c, x, y - r, 1, r, hex('#9a8aa0'));
  wEllipse(c, x, y - r - 1, r * 0.9, r * 0.75, hex('#93a58c'));
  wEllipse(c, x - 1, y - r - 2, r * 0.55, r * 0.45, hex('#b3c29a'));
}

/** Small outpost on a rock needle rising out of the clouds: two towers and a wall. */
function outpost(c: Canvas, x: number, base: number) {
  const rock = cols('#b6a4c2', '#c9b6c8', '#dec8cc');
  for (let y = base - 6; y < 186; y++) {
    const half = 9 + (y - base + 6) * 0.7 + Math.sin(y * 1.3) * 1;
    for (let xx = Math.round(x - half); xx <= Math.round(x + half); xx++) {
      const u = (xx - (x - half)) / (2 * half);
      px(c, xx, y, u < 0.4 ? rock[2] : u < 0.78 ? rock[1] : rock[0]);
    }
  }
  for (let i = 0; i < 18; i++) for (let y = base - (i % 4 < 2 ? 14 : 12); y < base - 5; y++) px(c, x - 9 + i, y, i < 5 ? FAR[3] : i < 13 ? FAR[2] : FAR[1]);
  spire(c, x - 7, base - 10, 34, 5);
  spire(c, x + 7, base - 10, 22, 4);
}

/** Thin waterfall arcing off an island's rim and breaking into spray above the clouds. */
function waterfall(c: Canvas, x: number, y0: number, y1: number) {
  const water = cols('#c6cce8', '#e2e5f6', '#fbfaff');
  for (let y = y0; y < y1; y++) {
    const k = y - y0;
    if (y1 - y < 9 && (y * 2 + k) % 3 === 0) continue;
    const dx = Math.min(3, Math.round(Math.sqrt(k) * 1.2));
    px(c, x + dx, y, water[2]);
    px(c, x + dx + 1, y, water[1]);
    if (k > 6 && k % 6 !== 0) px(c, x + dx + 2, y, water[0]);
  }
  wEllipse(c, x + 4, y1 + 1, 6, 2, water[1]);
  wEllipse(c, x + 3, y1, 3, 1.2, water[2]);
}

function far() {
  const c = layer();
  const rng = new Rng(SEED + 10);
  farKeep(c, 566, 146);
  outpost(c, 98, 146);
  spire(c, 812, 148, 44, 4);
  island(c, rng, 250, 92, 72, 40, (x0, top) => {
    tinyTemple(c, x0 + 14, top);
    farTree(c, x0 + 52, top, 4);
    farTree(c, x0 + 58, top, 3);
  });
  island(c, rng, 714, 112, 44, 24, (x0, top) => {
    spire(c, x0 + 26, top - 1, 18, 4);
    waterfall(c, x0 + 41, top - 1, 145);
  });
  island(c, rng, 908, 78, 30, 18, (x0, top) => farTree(c, x0 + 12, top, 4));
  island(c, rng, 338, 126, 18, 9);
  cloudRow(c, rng, 141, 4, 10, cols('#d3b6c5', '#dfc2c9', '#ecd2cf', '#f8e1d2', '#fff4dc'), { squash: 0.45 });
  cloudRow(c, rng, 149, 6, 15, cols('#c1a3be', '#d4b5c3', '#e7c8c8', '#f6dacc', '#fff1d6'), { squash: 0.5 });
  return c;
}

// -------------------------------------------------------------------- mid

/** Rocky spur rising out of the clouds for a structure to stand on. */
function spur(c: Canvas, rng: Rng, x: number, w: number, top: number) {
  const r = cols('#9c8cab', '#b2a0b6', '#cdb6bb', '#e2c9c1');
  const n = fbm1D(rng.int(1, 1 << 20), 200, 20, 3);
  for (let y = top; y < 186; y++) {
    const d = y - top;
    const half = w / 2 + 2 + d * 0.45;
    const l = Math.round(x - half - n(y) * 5);
    const rr = Math.round(x + half + n(y + 90) * 5);
    for (let xx = l; xx <= rr; xx++) {
      const u = (xx - l) / Math.max(1, rr - l);
      let col = d === 0 ? r[3] : u < 0.12 ? r[3] : u < 0.55 ? r[2] : u < 0.88 ? r[1] : r[0];
      if (d > 1 && (y + Math.round(u * 7)) % 6 === 0) col = u < 0.55 ? r[1] : r[0];
      px(c, xx, y, col);
    }
  }
}

/** Arched window slit. */
function slit(c: Canvas, x: number, y: number) {
  wRect(c, x, y + 1, 2, 5, MID[0]);
  px(c, x, y, MID[0]);
  wRect(c, x - 1, y + 6, 4, 1, MID_GOLD[2]);
}

function tower(c: Canvas, x: number, w: number, base: number, top: number, roof: 'cone' | 'dome') {
  const t = MID;
  const g = MID_GOLD;
  const x0 = Math.round(x - w / 2);
  for (let y = top; y < base; y++)
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w;
      let k = u < 0.15 ? 4 : u < 0.5 ? 3 : u < 0.8 ? 2 : 1;
      if ((y - top) % 10 === 9 && k > 1) k -= 1;
      px(c, x0 + i, y, t[k]);
    }
  for (const by of [top + 4, top + Math.round((base - top) * 0.55)]) for (let i = 0; i < w; i++) px(c, x0 + i, by, g[i < w * 0.45 ? 2 : 1]);
  for (let y = top + 9; y < base - 12; y += 17) slit(c, x - 1, y);
  // gallery: projecting cornice and a crenellated parapet
  slab(c, x, top - 3, w + 6, 3, t);
  for (let i = 0; i < w + 4; i++) {
    const merlon = i % 4 < 2;
    for (let j = merlon ? 0 : 2; j < 5; j++) px(c, x0 - 2 + i, top - 8 + j, t[i < 2 ? 4 : i > w + 1 ? 1 : 3]);
  }
  const ry = top - 8;
  if (roof === 'cone') {
    const rh = Math.round(w * 1.6);
    for (let j = 0; j < rh; j++) {
      const half = (w / 2 + 1) * (1 - j / rh);
      for (let xx = Math.round(x - half); xx < Math.round(x + half); xx++) {
        const u = (xx - (x - half)) / (2 * half || 1);
        let col = u < 0.3 ? g[3] : u < 0.62 ? g[2] : g[1];
        if (j % 4 === 3) col = u < 0.62 ? g[1] : g[0];
        px(c, xx, ry - 1 - j, col);
      }
    }
    wRect(c, Math.round(x - 0.5), ry - rh - 6, 1, 6, g[3]);
    px(c, Math.round(x - 0.5), ry - rh - 3, g[2]);
  } else {
    const rx = w / 2 + 1;
    const rh = Math.round(w * 0.55);
    for (let j = 0; j <= rh; j++) {
      const half = rx * Math.sqrt(1 - Math.pow(j / (rh + 0.5), 2));
      for (let xx = Math.round(x - half); xx < Math.round(x + half); xx++) {
        const u = (xx - (x - half)) / (2 * half || 1);
        let col = u < 0.28 ? g[3] : u < 0.6 ? g[2] : g[1];
        if (Math.round(xx - x + 0.5) % 4 === 0 && j < rh - 1) col = g[1];
        px(c, xx, ry - j, col);
      }
    }
    wRect(c, Math.round(x - 2), ry - rh - 3, 4, 3, t[3]);
    wRect(c, Math.round(x - 0.5), ry - rh - 8, 1, 5, g[3]);
  }
}

/** Long banner hanging from a gilded rod, swallow-tailed, with a sun emblem. */
function banner(c: Canvas, x: number, top: number, w: number, h: number, sway = 2) {
  const x0 = Math.round(x - w / 2);
  for (let i = 0; i < w; i++) {
    const notch = Math.max(0, w / 3 - Math.abs(i - (w - 1) / 2)) * 1.6;
    const len = Math.round(h - notch);
    const fold = Math.sin((i / w) * Math.PI * 2 + 0.8);
    for (let j = 0; j < len; j++) {
      const dx = Math.round(sway * Math.pow(j / h, 2));
      let col = fold > 0.5 ? CLOTH[3] : fold > -0.3 ? CLOTH[2] : CLOTH[1];
      if (i === 0 || i === w - 1) col = MID_GOLD[i === 0 ? 3 : 1];
      if (j === 2) col = MID_GOLD[2];
      if (j === len - 1) col = CLOTH[0];
      px(c, x0 + i + dx, top + j, col);
    }
  }
  const ey = top + Math.round(h * 0.28);
  const ex = x - 0.5 + Math.round(sway * Math.pow(0.28, 2));
  wEllipse(c, ex, ey, 1.6, 1.6, MID_GOLD[3]);
  for (const [dx, dy] of [[0, -3], [0, 3], [-3, 0], [3, 0]]) px(c, ex + dx, ey + dy, MID_GOLD[2]);
  wRect(c, x0 - 2, top - 1, w + 4, 1, MID_GOLD[3]);
  px(c, x0 - 3, top - 1, MID_GOLD[1]);
  px(c, x0 + w + 2, top - 1, MID_GOLD[1]);
}

/** Arched bridge, its middle span fallen away; the rubble still hangs in the air. */
function bridge(c: Canvas, rng: Rng, x0: number, x1: number, deck: number, gap: [number, number]) {
  const t = MID;
  const S = 30;
  const PW = 6;
  const r = (S - PW) / 2;
  const crown = deck + 7;
  const bite = (dist: number, seed: number) => (dist >= 0 && dist < 8 ? ((dist * 5 + seed) % 4) * 3 + (8 - dist) : 0);
  for (let x = x0; x < x1; x++) {
    if (x >= gap[0] && x < gap[1]) continue;
    const k = (((x - x0) % S) + S) % S;
    const xc = x - k + PW + r - 0.5;
    const cut = bite(gap[0] - 1 - x, 1) || bite(x - gap[1], 3);
    for (let y = deck - 4; y < 186; y++) {
      let col: Col | null = null;
      if (y === deck - 4) col = t[4];
      else if (y < deck) col = (x - x0) % 3 === 0 ? t[3] : null;
      else if (y === deck) col = t[4];
      else if (y < deck + 4) col = t[3];
      else if (y === deck + 4) col = t[1];
      else if (k < PW) col = k === 0 ? t[4] : k === PW - 1 ? t[1] : t[3];
      else {
        const yi = crown + r - Math.sqrt(Math.max(0, r * r - (x - xc) * (x - xc)));
        if (y < yi - 2) col = t[3];
        else if (y < yi) col = t[2];
        else if (y < yi + 1) col = t[1];
      }
      if (!col) continue;
      if (cut && (y < deck - 4 + cut || y > deck + 6 + cut * 2)) continue;
      px(c, x, y, col);
    }
  }
  // blocks crumbling off the broken ends, still hanging in the air
  for (let i = 0; i < 4; i++) {
    const bx = i % 2 ? gap[1] + rng.int(-1, 6) : gap[0] - rng.int(4, 9);
    const by = deck + 8 + i * 7 + rng.int(0, 4);
    const s = rng.int(3, 4);
    wRect(c, bx, by, s, s, t[2]);
    wRect(c, bx, by, s - 1, 1, t[4]);
    wRect(c, bx + s - 1, by + 1, 1, s - 1, t[0]);
    wRect(c, bx, by + s - 1, s, 1, t[0]);
  }
}

/** Two tiers of arches, the upper tier broken away to the right. */
function arcade(c: Canvas, x0: number, x1: number, base: number, top: number) {
  const t = MID;
  const span = 14;
  for (let x = x0; x < x1; x++) {
    const u = (x - x0) / (x1 - x0);
    const jag = Math.round(top + Math.max(0, u - 0.45) * 60 + ((x * 7) % 5));
    const k = (x - x0) % span;
    for (let y = jag; y < 186; y++) {
      const lower = y >= base - 26;
      const ys = lower ? base - 12 : base - 38;
      const r = lower ? 5 : 4;
      const dx = x - (x - k + span / 2);
      const open = Math.abs(dx) < r && (y > ys || Math.hypot(dx, y - ys) < r) && y < (lower ? 186 : base - 28);
      if (open) continue;
      let col = k < 2 ? t[4] : k < 9 ? t[3] : t[2];
      if (y === base - 27 || y === base - 53) col = t[4];
      else if (y === base - 26 || y === base - 52) col = t[1];
      if (dx > 0 && Math.abs(dx) < r + 1 && Math.abs(dx) >= r - 0.5 && y > ys - r) col = t[1];
      if (y === jag) col = t[4];
      px(c, x, y, col);
    }
  }
}

/** Round temple: stepped base, a ring of columns, a gilded dome. */
function rotunda(c: Canvas, x: number, base: number) {
  const t = MID;
  const g = MID_GOLD;
  slab(c, x, base - 3, 62, 4, t);
  slab(c, x, base - 6, 56, 3, t);
  wRect(c, x - 22, base - 36, 44, 30, t[0]);
  for (let i = 0; i < 7; i++) {
    const cx = Math.round(x - 24 + i * 8);
    for (let y = base - 36; y < base - 6; y++) {
      px(c, cx, y, t[4]);
      px(c, cx + 1, y, t[3]);
      px(c, cx + 2, y, t[2]);
    }
  }
  slab(c, x, base - 40, 58, 4, t);
  for (let i = 0; i < 54; i += 3) px(c, x - 27 + i, base - 38, g[2]);
  slab(c, x, base - 43, 52, 3, t);
  const rx = 22;
  const rh = 18;
  for (let j = 0; j <= rh; j++) {
    const half = rx * Math.sqrt(1 - Math.pow(j / (rh + 0.5), 2));
    for (let xx = Math.round(x - half); xx < Math.round(x + half); xx++) {
      const u = (xx - (x - half)) / (2 * half || 1);
      let col = u < 0.25 ? g[3] : u < 0.6 ? g[2] : g[1];
      if (Math.round(xx - x + 0.5) % 5 === 0 && j < rh - 1) col = u < 0.6 ? g[1] : g[0];
      px(c, xx, base - 44 - j, col);
    }
  }
  wRect(c, x - 3, base - 44 - rh - 4, 6, 4, t[3]);
  wRect(c, x - 3, base - 44 - rh - 4, 2, 4, t[4]);
  wRect(c, x, base - 44 - rh - 10, 1, 6, g[3]);
}

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  spur(c, rng, 120, 60, 144);
  spur(c, rng, 300, 24, 140);
  spur(c, rng, 575, 28, 142);
  spur(c, rng, 760, 100, 146);
  spur(c, rng, 905, 20, 138);
  rotunda(c, 120, 145);
  bridge(c, rng, 310, 566, 100, [394, 468]);
  tower(c, 300, 20, 141, 70, 'cone');
  tower(c, 575, 24, 143, 90, 'dome');
  arcade(c, 706, 818, 147, 100);
  tower(c, 905, 14, 139, 60, 'cone');
  banner(c, 316, 76, 6, 46);
  banner(c, 590, 96, 6, 34);
  banner(c, 893, 68, 5, 40, 3);
  cloudRow(c, rng, 157, 8, 22, cols('#ae95b5', '#c4a9bf', '#dcbdc4', '#f2d4cb', '#fff0d6'), { squash: 0.5, heaps: 0.25 });
  return c;
}

// ------------------------------------------------------------------- near

/** Winged guardian on a pedestal: robed, hands on a gilded sword, wings raised. */
function guardian(brokenWing = false) {
  const M = MARBLE;
  const s = new Canvas(31, 64);
  const cx = 15;
  const ped = 47;
  for (const side of [-1, 1]) {
    const lift = side < 0 ? 1 : 0;
    for (let r = 0; r <= 31; r++) {
      if (brokenWing && side > 0 && r < 9 + ((r * 3) % 4)) continue;
      const y = r + 1;
      const dIn = r <= 14 ? 13 - r * 0.7 : 3.2;
      const dOut = r <= 2 ? 13 + r * 0.35 : r <= 17 ? 13.7 : 13.7 - (r - 17) * 0.75 - ((r - 17) % 3 === 2 ? 1 : 0);
      if (dOut < dIn) continue;
      for (let d = Math.round(dIn); d <= Math.round(dOut); d++) {
        let k: number;
        if (r <= 15 && d - dIn < 1.5) k = 3;
        else if (r <= 18 && d - dIn < 4.5) k = 2;
        else k = Math.round(d + r * 0.55) % 3 === 0 ? 1 : 2;
        if (d >= dOut - 0.5) k = Math.max(0, k - 1);
        s.set(cx + side * d, y, M[Math.min(4, k + lift)]);
      }
    }
  }
  for (let a = Math.PI * 0.95; a <= Math.PI * 2.05; a += 0.04) s.set(cx + Math.round(Math.cos(a) * 5), 9 + Math.round(Math.sin(a) * 5), a < Math.PI * 1.5 ? GOLD[3] : GOLD[2]);
  // the body on its own canvas so a fine line separates it from the wings
  const b = new Canvas(31, 64);
  for (let y = 13; y < ped; y++) {
    const hw = y < 15 ? 3 + (y - 13) : y < 24 ? 4.6 - (y - 15) * 0.1 : 3.7 + (y - 24) * 0.11 + (y > ped - 3 ? 0.8 : 0);
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      const u = (x - (cx - hw)) / (2 * hw);
      let k = u < 0.2 ? 4 : u < 0.5 ? 3 : u < 0.8 ? 2 : 1;
      if (y > 27 && (x - cx + 30) % 3 === 0 && k > 1) k -= 1;
      b.set(x, y, M[k]);
    }
  }
  for (let y = 5; y <= 12; y++)
    for (let x = cx - 3; x <= cx + 3; x++) {
      const dx = (x - cx) / 2.6;
      const dy = (y - 8.5) / 3.3;
      if (dx * dx + dy * dy <= 1) b.set(x, y, M[x < cx ? 4 : x === cx ? 3 : 2]);
    }
  b.line(cx - 4, 15, cx - 1, 21, M[4]);
  b.line(cx - 3, 15, cx, 21, M[3]);
  b.line(cx + 4, 15, cx + 1, 21, M[2]);
  b.line(cx + 3, 15, cx, 21, M[2]);
  b.set(cx, 19, GOLD[3]);
  b.rect(cx - 1, 20, 3, 2, M[3]);
  b.set(cx + 1, 20, M[2]);
  b.rect(cx - 3, 22, 7, 1, GOLD[2]);
  b.rect(cx - 3, 22, 3, 1, GOLD[3]);
  for (let y = 23; y < ped - 1; y++) {
    b.set(cx, y, GOLD[4]);
    b.set(cx + 1, y, GOLD[2]);
  }
  b.set(cx, ped - 1, GOLD[3]);
  b.outline(M[1]);
  s.blit(b, 0, 0);
  slab(s, cx + 0.5, ped, 23, 3, M);
  for (let y = ped + 3; y < ped + 13; y++)
    for (let i = 0; i < 19; i++) {
      const v = (i + 0.5) / 19;
      s.set(cx - 9 + i, y, M[v < 0.12 ? 4 : v < 0.6 ? 3 : v < 0.9 ? 2 : 1]);
    }
  s.frame(cx - 6, ped + 5, 13, 6, GOLD[2]);
  s.rect(cx - 6, ped + 5, 13, 1, GOLD[3]);
  slab(s, cx + 0.5, ped + 13, 23, 4, M);
  return s;
}

/** Fluted Ionic column: plinth, shaft, gilded necking and scrolled capital (or a broken top). */
function column(c: Canvas, rng: Rng, x: number, w: number, top: number, base: number, broken = false) {
  const x0 = Math.round(x - w / 2);
  const bot = base - 10;
  const flute = (i: number) => Math.floor((Math.asin(clamp(((i + 0.5) / w) * 2 - 1, -1, 1)) / Math.PI + 0.5) * 7);
  const steps = [0, 3, 1, 6, 4, 8, 5, 2];
  for (let i = 0; i < w; i++) {
    const v = (i + 0.5) / w;
    const jag = broken ? top + Math.round(i * 0.4) + steps[Math.floor(i / 3) % steps.length] : top;
    for (let y = jag; y < bot; y++) {
      let k = v < 0.1 ? 4 : v < 0.4 ? 3 : v < 0.72 ? 2 : v < 0.93 ? 1 : 2;
      if (flute(i) !== flute(i + 1)) k = Math.max(0, k - 1);
      if (broken && y === jag) k = Math.min(4, k + 1);
      px(c, x0 + i, y, MARBLE[k]);
    }
  }
  // chips and a hairline crack, where the shaft is tall enough for them
  const lo = broken ? top + 14 : top + 10;
  for (let n = 0; n < 3 && bot - lo > 16; n++) {
    const y = rng.int(lo, bot - 6);
    const left = rng.chance(0.5);
    for (let j = 0; j < 3; j++) for (let i = 0; i <= (j === 1 ? 1 : 0); i++) c.set(wrap(left ? x0 + i : x0 + w - 1 - i), y + j, CLEAR);
  }
  if (bot - lo > 40) {
    let kx = x0 + rng.int(4, w - 5);
    for (let y = rng.int(lo, bot - 30), n = 0; n < 18; n++, y++) {
      px(c, kx, y, MARBLE[1]);
      if (rng.chance(0.35)) kx += rng.chance(0.5) ? 1 : -1;
    }
  }
  slab(c, x, bot, w + 4, 3, MARBLE);
  wRect(c, x0 - 1, bot + 3, w + 2, 1, GOLD[2]);
  slab(c, x, bot + 4, w + 8, 2, MARBLE);
  slab(c, x, base - 4, w + 12, 5, MARBLE);
  if (broken) return;
  wRect(c, x0, top - 2, w, 2, GOLD[2]);
  wRect(c, x0, top - 2, Math.round(w * 0.4), 1, GOLD[3]);
  slab(c, x, top - 5, w + 6, 3, MARBLE);
  for (let i = 1; i < w + 4; i += 3) px(c, x0 - 2 + i, top - 4, GOLD[3]);
  for (const side of [-1, 1]) {
    const vx = side < 0 ? x0 - 3 : x0 + w + 2;
    wEllipse(c, vx, top - 4, 2.6, 2.6, MARBLE[side < 0 ? 3 : 2]);
    px(c, vx, top - 4, MARBLE[1]);
    px(c, vx + 1, top - 3, MARBLE[1]);
  }
  slab(c, x, top - 9, w + 12, 3, MARBLE);
}

/** Entablature resting on columns: architrave, gilded frieze and cornice, broken at one end. */
function entablature(c: Canvas, x0: number, x1: number, y: number, rng: Rng) {
  const jag = Array.from({ length: 10 }, () => rng.int(0, 6));
  for (let x = x0; x < x1; x++) {
    const toEnd = x1 - 1 - x;
    const cut = toEnd < 10 ? jag[toEnd] + (10 - toEnd) : 0;
    for (let j = 0; j < 14; j++) {
      if (cut && j < cut) continue;
      const v = (x - x0) / (x1 - x0);
      let col = MARBLE[v < 0.05 ? 4 : 3];
      if (j === 0 || j === 4) col = MARBLE[4];
      else if (j === 3 || j === 13) col = MARBLE[1];
      else if (j >= 5 && j <= 7) col = j === 6 ? ((x - x0) % 6 < 3 ? GOLD[3] : GOLD[2]) : MARBLE[2];
      else if (j === 9 && (x - x0) % 4 === 0) col = MARBLE[1];
      px(c, x, y + j, col);
    }
  }
}

/** Terrace balustrade: plinth, vase balusters and a rail, broken in places. */
function balustrade(c: Canvas, rng: Rng, base: number, gaps: [number, number][]) {
  const M = MARBLE;
  const BAL = ['.444.', '..3..', '.332.', '33321', '43321', '.332.', '..3..', '..3..', '.332.', '43321'];
  const inGap = (x: number) => gaps.some(([a, b]) => x >= a && x < b);
  const top = base - 16;
  for (let x = 0; x < W; x++) {
    const g = inGap(x);
    for (let y = base - 3; y <= base; y++) {
      if (g && y < base - 1 && (x * 7 + y) % 5 < 3) continue;
      px(c, x, y, y === base - 3 ? M[4] : y === base ? M[1] : M[3]);
    }
  }
  for (let x = 2; x < W; x += 10) {
    const broken = inGap(x) || inGap(x + 4);
    if (broken && rng.chance(0.6)) continue;
    const cut = broken ? rng.int(3, 8) : 0;
    BAL.forEach((row, j) => {
      if (j < cut) return;
      [...row].forEach((ch, i) => {
        if (ch !== '.') px(c, x + i, top + 3 + j, M[Number(ch)]);
      });
    });
  }
  for (let x = 0; x < W; x++) {
    if (inGap(x)) continue;
    px(c, x, top, M[4]);
    px(c, x, top + 1, M[3]);
    px(c, x, top + 2, M[1]);
  }
  for (let x = 30; x < W; x += 120) {
    if (inGap(x) || inGap(x + 8)) continue;
    for (let y = top - 2; y < base - 3; y++) for (let i = 0; i < 9; i++) px(c, x + i, y, M[i < 2 ? 4 : i < 6 ? 3 : 2]);
    slab(c, x + 4.5, top - 4, 11, 2, M);
    wEllipse(c, x + 4, top - 7, 2, 2, GOLD[2]);
    px(c, x + 3, top - 8, GOLD[4]);
    px(c, x + 4, top - 10, GOLD[3]);
  }
}

/** Gilded brazier bowl on a slender marble stand. Returns the flame anchor. */
function brazier(c: Canvas, x: number, base: number): [number, number] {
  slab(c, x, base - 3, 13, 4, MARBLE);
  for (let y = base - 22; y < base - 3; y++) {
    px(c, x - 1, y, MARBLE[4]);
    px(c, x, y, MARBLE[3]);
    px(c, x + 1, y, MARBLE[1]);
  }
  slab(c, x, base - 12, 7, 2, MARBLE);
  slab(c, x, base - 24, 7, 2, MARBLE);
  [17, 15, 13, 11, 7].forEach((w, j) => {
    for (let i = 0; i < w; i++) {
      const v = (i + 0.5) / w;
      px(c, x - Math.floor(w / 2) + i, base - 29 + j, j === 0 ? (v < 0.6 ? GOLD[4] : GOLD[3]) : GOLD[v < 0.25 ? 3 : v < 0.65 ? 2 : 1]);
    }
  });
  for (const i of [-6, -3, 0, 3, 6]) px(c, x + i, base - 30, FIRE[1]);
  return [x, base - 30];
}

/** A column drum lying on its side, its round end towards the light. */
function drum(c: Canvas, x: number, base: number, w: number, h: number, t: Col[]) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const v = (j + 0.5) / h;
      let k = v < 0.15 ? 4 : v < 0.45 ? 3 : v < 0.8 ? 2 : 1;
      if (j % 4 === 2 && i > 3) k = Math.max(1, k - 1);
      px(c, x + i, base - h + 1 + j, t[k]);
    }
  wEllipse(c, x, base - h / 2 + 0.5, h * 0.22, h / 2 - 0.5, t[3]);
  wEllipse(c, x - 0.5, base - h / 2, h * 0.12, h * 0.3, t[4]);
}

/** Ivy climbing a column: a wandering stem with paired leaves. */
function ivy(c: Canvas, rng: Rng, x: number, y0: number, y1: number) {
  let vx = x;
  for (let y = y1; y > y0; y--) {
    if (rng.chance(0.3)) vx += rng.chance(0.5) ? 1 : -1;
    px(c, vx, y, MOSS[0]);
    if (y % 3 === 0) {
      const side = (y / 3) % 2 ? 1 : -1;
      px(c, vx + side, y, MOSS[1]);
      px(c, vx + side * 2, y - 1, MOSS[2]);
      px(c, vx + side, y - 1, MOSS[1]);
    }
  }
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 5;
  balustrade(c, rng, base, [[196, 236], [520, 552], [806, 846]]);
  column(c, rng, 46, 18, 84, base);
  column(c, rng, 118, 18, 84, base);
  entablature(c, 24, 150, 61, rng);
  column(c, rng, 376, 18, 118, base, true);
  column(c, rng, 650, 20, 146, base, true);
  column(c, rng, 760, 18, 70, base);
  column(c, rng, 906, 18, 100, base, true);
  place(c, guardian(), 236, base + 1);
  place(c, guardian(true), 518, base + 1);
  drum(c, 680, base + 1, 24, 13, MARBLE);
  const fires = [brazier(c, 300, base + 1), brazier(c, 584, base + 1), brazier(c, 846, base + 1)];
  for (const x of [40, 116, 372, 652, 760, 904]) for (let k = 0; k < 7; k++) px(c, x - 10 + rng.int(0, 20), base - rng.int(0, 7), MOSS[rng.int(0, 2)]);
  ivy(c, rng, 370, 132, base - 6);
  ivy(c, rng, 902, 116, base - 6);
  ivy(c, rng, 112, 128, base - 6);
  outlineWrap(c, LINE);
  for (const [x, y] of fires) {
    glow(c, x, y - 5, 20, FIRE[2], 0.6);
    place(c, stampCanvas(FLAME, pal(FIRE)), x, y);
    place(c, stampCanvas(FLAME_SMALL, pal(FIRE)), x - 5, y + 1);
    place(c, stampCanvas(FLAME_SMALL, pal(FIRE)), x + 5, y + 1);
  }
  return c;
}

// ----------------------------------------------------------------- ground

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  const ramp = cols('#ecd8c7', '#e3cebd', '#d9c2b2', '#cdb5a6', '#c1a89b');
  const ROSE = hex('#c7a3a3');
  const JOINT = hex('#987a86');
  const LIP = hex('#fff6ea');
  const VEIN = hex('#b4959e');
  const N = 12;
  const rows = Array.from({ length: N + 1 }, (_, k) => Math.round(HORIZON + (H - HORIZON) * Math.pow(k / N, 1.4)));
  // an aligned grid of slabs (a floor, not a wall): small ones in the border band at
  // the back, large ones in the field, every course sharing its joints
  const width = (k: number) => (k < 2 ? 24 : 48);
  for (let k = 0; k < N; k++) {
    const y0 = rows[k];
    const y1 = rows[k + 1];
    const tone = ramp[Math.min(ramp.length - 1, Math.round(depth((y0 + y1) / 2) * (ramp.length - 1)))];
    const tw = width(k);
    for (let i = 0; i < W / tw; i++) {
      const xa = i * tw + 6;
      let slabTone = (i + k) % 2 ? mix(tone, ROSE, 0.16) : tone;
      if (rng.chance(0.3)) slabTone = mix(slabTone, LIP, 0.14);
      const joint = mix(slabTone, JOINT, 0.3);
      const lip = mix(slabTone, LIP, 0.25);
      for (let y = y0; y < y1; y++)
        for (let x = xa; x < xa + tw; x++) c.set(wrap(x), y, y === y0 || x === xa ? joint : y === y0 + 1 || x === xa + 1 ? lip : slabTone);
      // a marble vein wandering across some slabs
      if (rng.chance(0.35) && y1 - y0 > 6) {
        const vein = mix(slabTone, VEIN, 0.28);
        let vy = rng.int(y0 + 2, y1 - 2);
        for (let x = xa + 2 + rng.int(0, 10); x < xa + tw - 1; x++) {
          if (rng.chance(0.3)) vy = clamp(vy + (rng.chance(0.5) ? 1 : -1), y0 + 2, y1 - 2);
          c.set(wrap(x), vy, vein);
          if (rng.chance(0.05)) break;
        }
      }
    }
  }
  // small rose cabochons at every other corner where four slabs of the field meet
  const CAB = cols('#caa09f', '#a57f89');
  for (let k = 3; k < N - 1; k++) {
    const y = rows[k];
    const d = depth(y);
    const rx = Math.round(lerp(1.5, 3, d));
    const ry = Math.max(1, Math.round(lerp(0.6, 1.4, d)));
    for (let x = 6 + (k % 2) * 48; x < W; x += 96)
      for (let j = -ry; j <= ry; j++) {
        const half = Math.round(rx * (1 - Math.abs(j) / (ry + 1)));
        for (let i = -half; i <= half; i++) c.set(wrap(x + i), y + j, j < 0 || (j === 0 && i < 0) ? CAB[0] : CAB[1]);
      }
  }
  // gold inlay framing the field: a double line at the back, a single one at the front
  const inlay = (y: number) => {
    for (let x = 0; x < W; x++) {
      c.set(x, y, GOLD[3]);
      c.set(x, y + 1, mix(c.get(x, y + 1), GOLD[1], 0.45));
    }
  };
  inlay(rows[1]);
  inlay(rows[2]);
  inlay(rows[N - 1]);
  for (let x = 30; x < W; x += 120) {
    const yc = Math.round((rows[1] + rows[2]) / 2) + 1;
    for (let j = -2; j <= 2; j++) for (let i = -(2 - Math.abs(j)) * 2; i <= (2 - Math.abs(j)) * 2; i++) c.set(wrap(x + i), yc + j, j < 0 || (j === 0 && i < 0) ? GOLD[3] : GOLD[2]);
  }
  // hairline cracks with a lit lower lip
  scatter(rng, 14, HORIZON + 10, H - 4, (x, y, d) => {
    const len = Math.round(lerp(6, 24, d) * rng.range(0.6, 1.2));
    let yy = y;
    for (let k = 0; k < len; k++) {
      if (rng.chance(0.3)) yy += rng.chance(0.5) ? 1 : -1;
      const xx = wrap(x + k);
      c.set(xx, yy, mix(c.get(xx, yy), JOINT, 0.5));
      c.set(xx, yy + 1, mix(c.get(xx, yy + 1), LIP, 0.35));
    }
  });
  // tufts of moss gathered in the corners of the slabs, thickest along the edges of the field
  for (let k = 1; k < N; k++) {
    const edge = k <= 2 || k >= N - 1;
    for (let x = 6; x < W; x += width(k)) {
      if (!rng.chance(edge ? 0.4 : 0.04)) continue;
      const y = rows[k];
      const big = depth(y) > 0.5;
      for (let i = -1; i <= (big ? 3 : 2); i++) px(c, x + i, y, MOSS[i === 0 ? 0 : 1]);
      px(c, x + 1, y - 1, MOSS[2]);
      if (big) {
        px(c, x - 1, y - 1, MOSS[1]);
        px(c, x, y + 1, MOSS[0]);
        px(c, x + 2, y - 1, MOSS[2]);
      }
    }
  }
  // a few slabs shattered where something heavy came down
  for (const [k, i] of [[1, 9], [5, 4], [8, 13], [10, 7]]) {
    const y0 = rows[k];
    const y1 = rows[k + 1];
    const tw = width(k);
    const xa = i * tw + 6;
    const cx = xa + Math.round(tw * rng.range(0.35, 0.65));
    const cy = Math.round((y0 + y1) / 2);
    for (let a = 0; a < 5; a++) {
      const ang = (a / 5) * Math.PI * 2 + rng.range(-0.3, 0.3);
      for (let r = 1; r < tw; r++) {
        const x = Math.round(cx + Math.cos(ang) * r);
        const y = Math.round(cy + Math.sin(ang) * r * 0.35);
        if (x <= xa || x >= xa + tw || y <= y0 || y >= y1) break;
        c.set(wrap(x), y, mix(c.get(wrap(x), y), JOINT, 0.55));
        c.set(wrap(x), y + 1, mix(c.get(wrap(x), y + 1), LIP, 0.3));
      }
    }
    for (let n = 0; n < 4; n++) {
      const x = cx + rng.int(-tw / 3, tw / 3);
      const y = cy + rng.int(-1, 2);
      px(c, x, y, MARBLE[4]);
      px(c, x + 1, y, MARBLE[2]);
    }
  }
  // feathers shed by the guardians' kin
  scatter(rng, 12, rows[2] + 4, H - 6, (x, y, d) => {
    const len = d > 0.5 ? 4 : 3;
    for (let i = 0; i < len; i++) px(c, x + i, y - (i > len - 2 ? 1 : 0), i === 0 ? GOLD[2] : hex('#fffaf2'));
    if (d > 0.5) px(c, x + 1, y + 1, hex('#d9c6c6'));
  });
  scatter(rng, 30, HORIZON + 3, rows[2], (x, y) => {
    px(c, x, y, MARBLE[4]);
    px(c, x + 1, y, MARBLE[1]);
  });
  for (let x = 0; x < W; x++) c.set(x, HORIZON, MARBLE[4]);
  return c;
}

// ------------------------------------------------------------------- fore

/** Base of a broken column, cut off by the bottom edge: plinth, fluted shaft, jagged break. */
function stump(c: Canvas, x: number, w: number, h: number, t: Col[]) {
  const x0 = Math.round(x - w / 2);
  const jag = [0, 2, 1, 4, 3, 6, 4, 7, 5, 3];
  for (let i = 0; i < w; i++) {
    const v = (i + 0.5) / w;
    const top = H - h + jag[Math.floor((i / w) * jag.length)];
    for (let y = top; y < H - 5; y++) {
      let k = v < 0.15 ? 3 : v < 0.5 ? 2 : v < 0.85 ? 1 : 0;
      if (i % 4 === 3 && k > 0) k -= 1;
      if (y === top) k = 4;
      px(c, x0 + i, y, t[k]);
    }
  }
  slab(c, x, H - 7, w + 6, 2, t);
  slab(c, x, H - 5, w + 12, 5, t);
}

/** Cut stone block; `dentils` adds the tooth moulding of a cornice under its top edge. */
function block(c: Canvas, x0: number, y0: number, w: number, h: number, t: Col[], dentils = false) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let k = i < 2 ? 3 : i > w - 3 ? 1 : 2;
      if (j === 0) k = 4;
      else if (j === h - 1) k = 0;
      else if (dentils && j === 3 && i % 4 < 2) k = 1;
      px(c, x0 + i, y0 + j, t[k]);
    }
}

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const dark = cols('#1f1622', '#2f2232', '#433244', '#5a4558', '#6e566a');
  const line = hex('#140d16');
  stump(c, 130, 20, 26, dark);
  block(c, 398, H - 12, 30, 12, dark, true);
  block(c, 426, H - 8, 15, 8, dark);
  block(c, 405, H - 17, 13, 6, dark);
  drum(c, 700, H, 34, 13, dark);
  stump(c, 560, 26, 15, dark);
  for (const [dx, w, h] of [[0, 26, 11], [-14, 14, 7], [16, 12, 6]]) place(c, boulder(rng, w, h, dark, line), 880 + dx, H + 1);
  for (const x of [96, 172, 452, 662, 748, 900]) place(c, boulder(rng, rng.int(10, 22), rng.int(5, 9), dark, line), x + rng.int(-6, 6), H + 1);
  for (const x of spread(rng, 6, 0.45, 70)) {
    for (let k = 0; k < 8; k++) {
      const bx = x + rng.int(-6, 6);
      const hgt = rng.int(3, 9);
      const lean = rng.range(-0.3, 0.3);
      for (let j = 0; j < hgt; j++) px(c, bx + Math.round(j * lean), H - 1 - j, j > hgt - 3 ? hex('#3c4a34') : hex('#26301f'));
    }
  }
  return c;
}

export const citadel: Theme = {
  id: 'citadel',
  name: 'Skyreach Citadel',
  ambient: '#fff4e0',
  shadow: '#6e5060',
  particles: 'ambient/sunbeams',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
