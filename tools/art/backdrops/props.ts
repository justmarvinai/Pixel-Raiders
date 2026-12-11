/** Reusable scene props shared by several themes. */
import { Canvas, type Col, H, Rng, W, clamp, fbm1D, glow, hazeMix, lerp, pal, px, stampCanvas, wEllipse, wLine, wRect, wrap } from './lib.ts';

/** Sun or moon disc with flat stepped halo rings (outermost first). */
export function sunDisc(c: Canvas, cx: number, cy: number, r: number, core: Col, halos: Col[]) {
  halos.forEach((h, i) => {
    const rr = r + (halos.length - i) * r * 0.5;
    const tone: Col = [h[0], h[1], h[2], 150];
    for (let y = Math.floor(cy - rr); y <= cy + rr; y++)
      for (let x = Math.floor(cx - rr); x <= cx + rr; x++) if (Math.hypot(x - cx, y - cy) <= rr) px(c, x, y, tone);
  });
  wEllipse(c, cx, cy, r, r, core);
}

/** Diagonal light shafts falling from the top-left. */
export function rays(c: Canvas, rng: Rng, o: { count: number; col: Col; strength: number; slope?: number; yBot?: number; minW?: number; maxW?: number }) {
  const slope = o.slope ?? 0.45;
  const yBot = o.yBot ?? 175;
  for (let i = 0; i < o.count; i++) {
    const x0 = (i + rng.range(0.1, 0.9)) * (W / o.count) - yBot * slope * 0.5;
    const w = rng.int(o.minW ?? 12, o.maxW ?? 34);
    const s = o.strength * rng.range(0.6, 1);
    for (let y = 0; y < yBot; y++)
      for (let k = 0; k < w; k++) {
        const x = wrap(x0 + k + y * slope);
        const a = s * Math.sin((Math.PI * (k + 0.5)) / w) * (0.55 + 0.45 * (y / yBot));
        c.set(x, y, hazeMix(c.get(x, y), o.col, a, x, y, 4));
      }
  }
}

/** Mass hanging from the top edge (canopy, cave ceiling) with a ragged lower edge. */
export function hangingMass(c: Canvas, o: { seed: number; base: number; amp: number; cells: number; body: Col; edge: Col; edgeW?: number; spikes?: { every: number; len: number; rng: Rng } }) {
  const f = fbm1D(o.seed, W, o.cells, 4);
  const bottom = Array.from({ length: W }, (_, x) => Math.round(o.base + (f(x) - 0.5) * 2 * o.amp));
  if (o.spikes) {
    for (let x = o.spikes.rng.int(0, o.spikes.every); x < W; x += o.spikes.rng.int(Math.ceil(o.spikes.every / 2), o.spikes.every * 2)) {
      const len = o.spikes.len * o.spikes.rng.range(0.35, 1);
      const half = Math.max(2, Math.round(len * o.spikes.rng.range(0.14, 0.24)));
      for (let k = -half; k <= half; k++) {
        const xx = wrap(x + k);
        bottom[xx] = Math.max(bottom[xx], Math.round(o.base + len * Math.pow(1 - Math.abs(k) / (half + 1), 1.5)));
      }
    }
  }
  for (let x = 0; x < W; x++)
    for (let y = 0; y <= bottom[x]; y++) c.set(x, y, bottom[x] - y < (o.edgeW ?? 2) ? o.edge : o.body);
  return bottom;
}

/** Leaf clusters along a canopy edge. tones dark -> light. */
export function leafClusters(c: Canvas, rng: Rng, edge: number[], tones: Col[], every = 9, size = 6) {
  for (let x = 0; x < W; x += rng.int(Math.ceil(every / 2), every)) {
    const y = edge[x] + rng.int(-3, 2);
    const r = rng.range(size * 0.6, size * 1.2);
    wEllipse(c, x, y, r, r * 0.75, tones[0]);
    wEllipse(c, x - 1, y - 1, r * 0.75, r * 0.55, tones[1]);
    if (tones[2]) wEllipse(c, x - 2, y - 2, r * 0.4, r * 0.3, tones[2]);
  }
}

/** Vertical tree trunk running off the top of the canvas. tones: [outline, dark, mid, light]. */
export function trunk(c: Canvas, rng: Rng, x: number, w: number, y0: number, y1: number, tones: Col[], o: { moss?: Col[]; roots?: boolean; lean?: number } = {}) {
  const lean = o.lean ?? 0;
  for (let y = y0; y <= y1; y++) {
    const t = (y - y0) / Math.max(1, y1 - y0);
    const flare = o.roots ? Math.round(Math.pow(clamp((y - (y1 - 12)) / 12), 2) * w * 0.4) : 0;
    const sway = Math.round(lean * (1 - t) * 14 + Math.sin(y * 0.05 + x) * 1.2);
    const left = x - Math.floor(w / 2) - flare + sway;
    const width = w + flare * 2;
    for (let i = 0; i < width; i++) {
      const u = i / (width - 1 || 1);
      let col = u < 0.22 ? tones[3] : u < 0.62 ? tones[2] : tones[1];
      if (i === 0 || i === width - 1) col = tones[0];
      px(c, left + i, y, col);
    }
  }
  // bark: short vertical dashes
  for (let i = 0; i < ((y1 - y0) * w) / 26; i++) {
    const bx = x - Math.floor(w / 2) + rng.int(2, Math.max(2, w - 3));
    const by = rng.int(y0, y1 - 8);
    const len = rng.int(3, 8);
    for (let k = 0; k < len; k++) px(c, bx + Math.round(lean * (1 - (by + k - y0) / (y1 - y0)) * 14), by + k, tones[1]);
  }
  if (o.moss) {
    for (let i = 0; i < w / 3; i++) {
      const my = rng.int(y0 + 4, y1 - 14);
      const mw = rng.int(3, Math.max(4, Math.round(w * 0.5)));
      const mx = x - Math.floor(w / 2) + 1;
      wRect(c, mx, my, mw, 2, o.moss[0]);
      wRect(c, mx, my - 1, Math.max(1, mw - 2), 1, o.moss[1]);
      px(c, mx + mw, my + 1, o.moss[0]);
    }
  }
  if (o.roots) {
    for (const side of [-1, 1]) {
      const rx = x + side * (Math.floor(w / 2) + Math.round(w * 0.4));
      wLine(c, rx, y1 - 2, rx + side * rng.int(4, 9), y1 + 1, tones[side < 0 ? 3 : 1]);
      wLine(c, rx, y1 - 1, rx + side * rng.int(4, 9), y1 + 2, tones[0]);
    }
  }
}

/** Faceted crystal shard. ramp dark -> light (4). */
export function crystal(h: number, w: number, r: Col[], tilt = 0) {
  const t = new Canvas(w + Math.abs(Math.round(tilt * h)) + 4, h + 2);
  const off = tilt < 0 ? Math.abs(Math.round(tilt * h)) + 2 : 2;
  const tip = Math.max(3, Math.round(h * 0.28));
  for (let y = 0; y <= h; y++) {
    const fromTop = y;
    const shear = Math.round(tilt * (h - y));
    const half = fromTop < tip ? (w / 2) * (fromTop / tip) : w / 2 - (y > h - 2 ? 0.5 : 0);
    const cx = off + w / 2 + shear;
    for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) {
      const u = (x - (cx - half)) / (half * 2 || 1);
      let col = u < 0.3 ? r[2] : u < 0.55 ? r[3] : u < 0.8 ? r[1] : r[0];
      if (fromTop < tip && u < 0.5) col = r[3];
      if (fromTop < tip && u >= 0.5) col = r[1];
      t.set(x, y, col);
    }
  }
  t.outline(r[0]);
  return t;
}

/** A cluster of crystals with a dithered glow behind. Draws straight onto the layer. */
export function crystalCluster(c: Canvas, rng: Rng, x: number, base: number, size: number, r: Col[], glowCol?: Col) {
  if (glowCol) glow(c, x, base - size * 0.5, size * 1.5, glowCol, 0.55, 0.8);
  const n = rng.int(3, 5);
  const parts = Array.from({ length: n }, (_, i) => {
    const u = n === 1 ? 0 : i / (n - 1) - 0.5;
    return { u, h: Math.round(size * (1 - Math.abs(u) * 0.9) * rng.range(0.75, 1.1)), w: rng.int(4, 7) + Math.round(size / 12) };
  }).sort((a, b) => a.h - b.h);
  for (const p of parts) {
    const s = crystal(p.h, p.w, r, p.u * 0.55);
    c.blit(s, Math.round(x + p.u * size * 0.7 - s.w / 2 + (p.u * 0.55 * p.h) / 2), base - s.h + 1, { wrapX: true });
  }
}

/** Spiky height line for stalagmites: sparse tall spikes on a low rubble line. */
export function spikes(seed: number, base: number, rubble: number, every: number, len: number) {
  const rng = new Rng(seed);
  const f = fbm1D(seed + 5, W, 14, 3);
  const top = Array.from({ length: W }, (_, x) => base - f(x) * rubble);
  for (let x = rng.int(0, every); x < W; x += rng.int(Math.ceil(every / 2), every * 2)) {
    const l = len * rng.range(0.3, 1);
    const half = Math.max(2, Math.round(l * rng.range(0.16, 0.3)));
    for (let k = -half; k <= half; k++) {
      const xx = wrap(x + k);
      top[xx] = Math.min(top[xx], base - l * Math.pow(1 - Math.abs(k) / (half + 1), 1.4));
    }
  }
  return top.map(Math.round);
}

/** Reed / cattail clump. tones: [dark, mid, light], head colour optional. */
export function reeds(c: Canvas, rng: Rng, x: number, base: number, count: number, height: number, tones: Col[], head?: Col) {
  for (let i = 0; i < count; i++) {
    const bx = x + rng.int(-count, count);
    const h = Math.round(height * rng.range(0.55, 1));
    const lean = rng.range(-0.25, 0.25);
    const tone = tones[rng.int(0, tones.length - 1)];
    for (let k = 0; k < h; k++) px(c, bx + Math.round(lean * k), base - k, tone);
    if (head && rng.chance(0.45) && h > 6) {
      const hx = bx + Math.round(lean * h);
      wRect(c, hx, base - h - 3, 2, 4, head);
      px(c, hx, base - h - 4, tone);
    }
  }
}

/** Fern: fronds arcing out of one base point. */
export function fern(c: Canvas, rng: Rng, x: number, base: number, size: number, tones: Col[]) {
  const fronds = rng.int(4, 6);
  for (let i = 0; i < fronds; i++) {
    const dir = lerp(-1, 1, i / (fronds - 1)) + rng.range(-0.12, 0.12);
    const len = size * rng.range(0.7, 1.1);
    const tone = tones[i % tones.length];
    for (let k = 0; k <= len; k++) {
      const u = k / len;
      const fx = x + dir * k * 0.9;
      const fy = base - Math.sin(u * Math.PI * 0.62) * size * (1 - Math.abs(dir) * 0.35);
      px(c, fx, fy, tone);
      if (k % 2 === 0 && k > 1) {
        px(c, fx, fy - 1, tone);
        px(c, fx + (dir < 0 ? 1 : -1), fy + 1, tone);
      }
    }
  }
}

const MUSHROOM = ['..1111..', '.122221.', '12323221', '12222221', '.111111.', '...44...', '...45...', '..1451..'];
/** Small toadstool. cap ramp [outline, cap, spot/light], stem [.., stem, light]. */
export function mushroom(cap: Col[], stem: Col[]) {
  return stampCanvas(MUSHROOM, { ...pal([cap[0], cap[0], cap[1], cap[2], stem[0], stem[1]]) });
}

const CACTUS_A = [
  '.....111.....',
  '....13321....',
  '....13321....',
  '....13321.11.',
  '.11.13321.131',
  '131.13321.131',
  '131.13321.131',
  '131.133211231',
  '1321133222231',
  '1322233221111',
  '.111133321...',
  '....13321....',
  '....13321....',
  '....13321....',
  '....13321....',
  '....13321....',
  '....13321....',
  '....13321....',
];
const CACTUS_B = [
  '...111...',
  '..13321..',
  '..13321..',
  '..13321..',
  '..13321..',
  '..1332111',
  '..1332231',
  '1113322231',
  '1321332111',
  '1322332...',
  '.11133321.',
  '..13321..',
  '..13321..',
  '..13321..',
];
/** Saguaro cactus stamps. tones [outline-ish dark, dark, mid, light] mapped to 1,2,3 (+ flower). */
export function cactus(kind: 0 | 1, tones: Col[]) {
  return stampCanvas(kind ? CACTUS_B : CACTUS_A, pal([tones[0], tones[0], tones[1], tones[2]]));
}

/** Simple bush: three-tone blob cluster without a trunk. */
export function bush(rng: Rng, w: number, h: number, tones: Col[], outline?: Col) {
  const t = new Canvas(w + 6, h + 4);
  const n = Math.max(3, Math.round(w / 5));
  const blobs = Array.from({ length: n }, (_, i) => {
    const u = (i + 0.5) / n;
    return [3 + u * w, 2 + h - Math.sin(u * Math.PI) * h * 0.55 * rng.range(0.7, 1.1), Math.max(2.5, h * 0.5 * rng.range(0.8, 1.15))] as const;
  });
  for (const [x, y, r] of blobs) t.ellipse(x, y, r, r * 0.9, tones[0]);
  for (const [x, y, r] of blobs) t.ellipse(x - 1, y - 1.5, r * 0.75, r * 0.65, tones[1]);
  for (const [x, y, r] of blobs) if (r * 0.35 > 0.9) t.ellipse(x - 1.5, y - 2.5, r * 0.4, r * 0.3, tones[2]);
  for (let y = h + 2; y < t.h; y++) for (let x = 0; x < t.w; x++) t.set(x, y, [0, 0, 0, 0]);
  if (outline) t.outline(outline);
  return t;
}

/** Fill everything below a height line that is still empty: used to plug layer bottoms. */
export function plugBottom(c: Canvas, y0: number, col: Col) {
  for (let y = y0; y < H; y++) for (let x = 0; x < W; x++) if (c.get(x, y)[3] === 0) c.set(x, y, col);
}
