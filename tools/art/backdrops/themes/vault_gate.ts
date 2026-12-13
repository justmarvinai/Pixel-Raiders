/**
 * The Sealed Door: the Vault of Echoes seen from outside on a winter night.
 * The colossal carved Door in the mountain face leaks rift-light between two
 * braziers; stone knights kneel in the snow along the old causeway.
 * Prologue, chamber I.
 */
import {
  type Col, Canvas, H, HORIZON, Rng, W, blotches, boulder, clamp, cols, depth, fbm1D, fillRidge, glow, hazeMix, heights, hex, layer, lerp, mist, mix,
  place, px, scatter, spread, vGradient, wEllipse, wRect, wrap,
} from '../lib.ts';
import { type Vein, RIFT, crack, riftLight } from '../../lib/rift.ts';
import { FIRE, FLAME, IRON, banner, brazier, firelight, flame, slab } from './vault.ts';
import type { Theme } from '../theme.ts';

const SEED = 7800;
type Haze = { col: Col; from: number; to: number; max: number };

// ------------------------------------------------------------------ palette

/** Night sky, zenith -> horizon. */
const SKY = cols('#05061a', '#08091f', '#0b0d26', '#10122e', '#151737', '#1b1d41', '#22234b', '#2a2a55', '#33315f');
/** The night air that distant things fade into. */
const NIGHT = hex('#363864');
/** Mountain rock: outline, dark, body, lit, rim, moonlit edge. */
const CLIFF = cols('#0f1322', '#151a2b', '#1c2235', '#252c41', '#313950', '#47516e');
/** Dressed stone of the portal. */
const PORTAL = cols('#0d1020', '#151a2c', '#1f2539', '#2a3148', '#3a435e', '#56617f');
/** The Door's leaves: carved stone a little lighter than the mountain, so the relief reads. */
const LEAF = cols('#0b0d19', '#161a2a', '#20263a', '#2b3249', '#3b4460', '#525d7e', '#6d79a0');
/** Snow by moonlight, shade -> lit. */
const SNOW = cols('#3b4370', '#4f5884', '#67719b', '#828cb3', '#a0a9cc', '#c3cae4');
/** Weathered statue stone: outline, dark, body, lit, rim, highlight. */
const STATUE = cols('#0c0f19', '#212738', '#323a51', '#47516c', '#62708e', '#8693b1');

/** The Door: static, right of centre, above where the enemies stand; its lintel is out of view. */
const DOOR = { x: 412, half: 50, sill: 156 };
/** The broken-ring crest carved across both leaves. */
const CREST = { x: 412, y: 104, r: 24 };

// ---------------------------------------------------------------- helpers

/** Runes, 3x5: a full stave with twigs. */
const GLYPHS = [
  ['.1.', '.11', '.1.', '.11', '.1.'],
  ['1.1', '.1.', '.1.', '.1.', '.1.'],
  ['.1.', '1.1', '.1.', '.1.', '.1.'],
  ['.1.', '.11', '.1.', '11.', '.1.'],
  ['11.', '.1.', '.1.', '.1.', '.11'],
  ['.1.', '11.', '.1.', '11.', '.1.'],
  ['1.1', '.1.', '.1.', '.1.', '1.1'],
];

/** Deterministic per-column noise in [0, 1). */
const hash = (x: number, salt = 0) => (Math.imul(wrap(x) + salt * 7919, 2654435761) >>> 0) / 4294967296;

const hazed = (col: Col, hz: Haze, x: number, y: number) => hazeMix(col, hz.col, clamp((y - hz.from) / (hz.to - hz.from)) * hz.max, x, y);

/** Linear interpolation along a polyline of [x, y] points. */
function polyY(pts: [number, number][], x: number) {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    if (x <= x1) return lerp(y0, y1, clamp((x - x0) / Math.max(1, x1 - x0)));
  }
  return pts[pts.length - 1][1];
}

/** Place a sprite, hazing it toward its foot like the land it stands on. */
function placeHazed(c: Canvas, s: Canvas, x: number, baseY: number, hz: Haze) {
  const x0 = Math.round(x - s.w / 2);
  const y0 = Math.round(baseY - s.h + 1);
  c.blit(s, x0, y0, { wrapX: true, map: (col, sx, sy) => hazed(col, hz, wrap(x0 + sx), y0 + sy) });
}

/**
 * Snow on every upward-facing surface of a sprite: thick on flat tops, one
 * pixel on gentle slopes, none on steep ones; brightest toward the lit left.
 */
function snowTops(t: Canvas, snow: Col[], thick = 2, pillow = true) {
  const src = t.clone();
  const solid = (x: number, y: number) => src.get(x, y)[3] > 0;
  const surface = (x: number, y: number) => solid(x, y) && !solid(x, y - 1);
  /** Height step to the neighbouring surface (4 = a drop). */
  const step = (x: number, y: number) => {
    for (let k = 0; k <= 3; k++) {
      if (surface(x, y - k)) return k;
      if (surface(x, y + k)) return k;
    }
    return 4;
  };
  /** Width of the level stretch of surface a pixel sits on. */
  const run = (x: number, y: number) => {
    let a = x;
    let b = x;
    while (surface(a - 1, y)) a--;
    while (surface(b + 1, y)) b++;
    return b - a + 1;
  };
  for (let y = 0; y < t.h; y++)
    for (let x = 0; x < t.w; x++) {
      if (!surface(x, y)) continue;
      const slope = (step(x - 1, y) + step(x + 1, y)) / 2;
      const d = slope <= 1 ? thick : slope <= 2 ? 1 : 0;
      if (!d) continue;
      const lit = x < t.w * 0.55;
      for (let k = 0; k < d && solid(x, y + k); k++) t.set(x, y + k, k === 0 ? snow[lit ? 5 : 4] : k === d - 1 ? snow[3] : snow[4]);
      if (pillow && slope <= 0.5 && d >= thick && y > 0 && run(x, y) >= 3) t.set(x, y - 1, snow[lit ? 5 : 4]);
    }
  return t;
}

/** Boulder with snow loaded on top. */
function snowBoulder(rng: Rng, w: number, h: number, rock: Col[], line: Col, snow: Col[]) {
  const b = boulder(rng, w, h, rock);
  const t = new Canvas(b.w + 2, b.h + 3).blit(b, 1, 3);
  snowTops(t, snow, 3);
  return t.outline(line);
}

// ------------------------------------------------------------------- parts

/**
 * Sprite built from overlapping shapes, back to front. Each pixel is shaded
 * across the narrower run of its own shape (lit on the left and on top), and
 * a shape throws a thin shadow on the one behind it, down and to the right.
 */
class Parts {
  readonly id: Int16Array;
  constructor(
    readonly w: number,
    readonly h: number,
  ) {
    this.id = new Int16Array(w * h).fill(-1);
  }
  at(x: number, y: number) {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1 : this.id[y * this.w + x];
  }
  set(x: number, y: number, k: number) {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.id[y * this.w + x] = k;
  }
  clear(x: number, y: number) {
    this.set(x, y, -1);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, k: number) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) this.set(x, y, k);
    return this;
  }
  rect(x: number, y: number, w: number, h: number, k: number) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, k);
    return this;
  }
  /** Filled polygon (even-odd scanline). */
  poly(pts: [number, number][], k: number) {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i];
        const [x1, y1] = pts[(i + 1) % pts.length];
        if ((y0 <= y + 0.5 && y1 > y + 0.5) || (y1 <= y + 0.5 && y0 > y + 0.5)) xs.push(x0 + ((y + 0.5 - y0) / (y1 - y0)) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) this.set(x, y, k);
    }
    return this;
  }
  /** Thick stroke between two points. */
  limb(x0: number, y0: number, x1: number, y1: number, r: number, k: number) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
    for (let i = 0; i <= n; i++) this.ellipse(lerp(x0, x1, i / n), lerp(y0, y1, i / n), r, r, k);
    return this;
  }
  /** r: [outline, dark, body, lit, rim, highlight]. `tone` lets a shape sit darker (-) or lighter (+). */
  shade(r: Col[], tone: Record<number, number> = {}) {
    const { w, h } = this;
    const out = new Canvas(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const k = this.at(x, y);
        if (k < 0) continue;
        let a = x;
        let b = x;
        while (this.at(a - 1, y) === k) a--;
        while (this.at(b + 1, y) === k) b++;
        let p = y;
        let q = y;
        while (this.at(x, p - 1) === k) p--;
        while (this.at(x, q + 1) === k) q++;
        const across = b - a <= q - p;
        const len = across ? b - a + 1 : q - p + 1;
        const s = across ? (x - a) / Math.max(1, len - 1) : (y - p) / Math.max(1, len - 1);
        let v = len >= 3 ? (s < 0.3 ? 3 : s < 0.68 ? 2 : 1) : len === 2 && s > 0 ? 1 : 2;
        if (this.at(x, y - 1) !== k && x - a < (b - a) * 0.7) v = Math.max(v, 4);
        if (this.at(x - 1, y) < 0 && b - a >= 2) v = Math.max(v, 4);
        // shadow thrown by a shape in front, down and to the right of it
        if (this.at(x - 1, y) > k || this.at(x, y - 1) > k) v = 1;
        v = clamp(v + (tone[k] ?? 0), 1, 5);
        out.set(x, y, r[v]);
      }
    return out.outline(r[0]);
  }
}

// ---------------------------------------------------------------------- sky

/** Curtains of rift-light high over the open sky: a bright hem, fine rays fading upward. */
function aurora(c: Canvas, x0: number, x1: number, hem: (x: number) => number, power: number, seed: number) {
  const ray = fbm1D(seed, W, 160, 2);
  const fold = fbm1D(seed + 1, W, 20, 2);
  const len = fbm1D(seed + 2, W, 96, 2);
  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / (x1 - x0);
    const env = Math.pow(Math.sin(u * Math.PI), 0.8) * power;
    const xx = wrap(x);
    const s = env * (0.2 + 0.8 * Math.pow(ray(xx), 1.6)) * (0.55 + 0.7 * fold(xx));
    const L = Math.round((10 + 36 * len(xx)) * (0.6 + 0.4 * env));
    const y0 = Math.round(hem(x));
    for (let k = 0; k < L; k++) {
      const t = k / L;
      const a = Math.min(0.6, s * (t < 0.1 ? 0.6 : t < 0.4 ? 0.34 : t < 0.7 ? 0.18 : 0.08));
      if (a < 0.03) continue;
      const tone = k === 0 ? RIFT[3] : t < 0.4 ? RIFT[2] : RIFT[1];
      c.set(xx, y0 - k, mix(c.get(xx, y0 - k), tone, a));
    }
  }
}

/** Outline of the mountain the Door is cut into. */
function massifTop() {
  const left: [number, number][] = [[150, 178], [168, 164], [184, 158], [200, 146], [220, 138], [236, 124], [250, 112], [262, 98], [276, 86], [290, 68], [300, 50], [310, 28], [318, 0]];
  const right: [number, number][] = [[600, 0], [630, 34], [664, 66], [704, 104], [742, 142], [776, 178]];
  const jag = fbm1D(SEED + 4, W, 70, 2);
  return Array.from({ length: W }, (_, x) => {
    if (x < left[0][0] || x > right[right.length - 1][0]) return 999;
    const y = x <= 318 ? polyY(left, x) : x >= 600 ? polyY(right, x) : 0;
    return Math.round(y + (jag(x) - 0.5) * 9);
  });
}

/**
 * Sheer mountain face under a height line: tall angular facets of rock, a
 * dark crack on the shaded side of each and a lit bevel on the other; some
 * facets hold snow along their upper edge.
 */
function cliffFace(c: Canvas, top: number[], rng: Rng, hz: Haze) {
  const seeds = Array.from({ length: 300 }, () => ({ x: rng.range(130, 800), y: rng.range(-30, 190), k: rng.pick([1, 2, 2, 2, 3, 3]), snow: rng.chance(0.4) }));
  const owner = new Int16Array(W * H).fill(-1);
  for (let x = 0; x < W; x++)
    for (let y = Math.max(0, top[x]); y < HORIZON + 4; y++) {
      let best = -1;
      let bd = Infinity;
      seeds.forEach((s, i) => {
        const dx = x - s.x;
        if (Math.abs(dx) > 70) return;
        const dy = (y - s.y) * 0.4 + dx * 0.3;
        const d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      owner[y * W + x] = best;
    }
  const own = (x: number, y: number) => (y < 0 || y >= H ? -1 : owner[y * W + wrap(x)]);
  for (let x = 0; x < W; x++) {
    const lit = top[wrap(x + 2)] - top[wrap(x - 2)] <= 0;
    for (let y = Math.max(0, top[x]); y < HORIZON + 4; y++) {
      const i = own(x, y);
      const s = seeds[i];
      let col = CLIFF[s.k];
      const right = own(x + 1, y);
      if (right !== i && right >= 0 && (i * 7 + right * 3) % 5 < 3) col = CLIFF[0];
      if (own(x, y - 1) !== i && own(x, y - 1) >= 0) col = s.snow ? SNOW[2] : CLIFF[Math.min(5, s.k + 1)];
      else if (s.snow && own(x, y - 2) !== i && own(x, y - 2) >= 0) col = SNOW[0];
      const d = y - top[x];
      if (d === 0) col = lit ? SNOW[3] : CLIFF[4];
      else if (d === 1 && lit) col = SNOW[1];
      c.set(x, y, hazed(col, hz, x, y));
    }
  }
}

/** Square pillar flanking the Door: fluted, ringed with carved drums. */
function jamb(c: Canvas, x0: number, w: number, base: number) {
  for (let y = 0; y < base - 8; y++)
    for (let i = 0; i < w; i++) {
      const v = (i + 0.5) / w;
      let col = v < 0.16 ? PORTAL[4] : v < 0.55 ? PORTAL[3] : v < 0.86 ? PORTAL[2] : PORTAL[1];
      const ring = (base - y) % 26;
      if (i > 2 && i < w - 3 && i % 4 === 1 && ring > 2) col = v < 0.5 ? PORTAL[2] : PORTAL[1];
      if (ring === 0) col = PORTAL[1];
      else if (ring === 1 && v < 0.86) col = PORTAL[4];
      if (i === w - 1) col = PORTAL[0];
      c.set(x0 + i, y, col);
    }
  slab(c, x0 + w / 2, base - 8, w + 4, 3, PORTAL.slice(1));
  slab(c, x0 + w / 2, base - 5, w + 8, 5, PORTAL.slice(1));
}

/** Raised bands across both leaves, [top, bottom) rows: two carved friezes and the bottom rail. */
const BANDS: [number, number][] = [[63, 71], [137, 145], [151, 156]];

/**
 * The two stone leaves: a raised border round each, friezes carved with
 * runes, recessed fields between them and iron strap hinges.
 */
function leaves(c: Canvas) {
  const { x: cx, half, sill } = DOOR;
  const raised = (lx: number, y: number) => lx < 5 || lx >= half - 3 || BANDS.some(([a, b]) => y >= a && y < b);
  for (let y = 0; y < sill; y++)
    for (let x = cx - half; x <= cx + half; x++) {
      if (x === cx) continue;
      const lx = x < cx ? x - (cx - half) : x - cx - 1;
      let col: Col;
      if (raised(lx, y)) {
        col = LEAF[3];
        if (!raised(lx, y - 1) || lx === 0) col = LEAF[5];
        else if (!raised(lx, y + 1) || lx === half - 1 || !raised(lx + 1, y)) col = LEAF[1];
      } else {
        col = LEAF[2];
        if (raised(lx, y - 1) || raised(lx - 1, y)) col = LEAF[0];
        else if (raised(lx, y - 2) || raised(lx - 2, y)) col = LEAF[1];
        else if (raised(lx, y + 1) || raised(lx + 1, y)) col = LEAF[4];
      }
      c.set(x, y, col);
    }
  // runes cut along the friezes
  for (const [a] of BANDS.slice(0, 2))
    for (let x = cx - half + 8; x < cx + half - 7; x += 6) {
      if (Math.abs(x + 1 - cx) < 4) continue;
      GLYPHS[Math.floor(hash(x, a) * GLYPHS.length)].forEach((row, ry) =>
        [...row].forEach((ch, rx) => {
          if (ch === '1') c.set(x + rx, a + 2 + ry, LEAF[1]);
        }),
      );
    }
  // iron bands across both leaves, just clear of the ring, riveted
  for (const y of [76, 130])
    for (let x = cx - half + 1; x < cx + half; x++) {
      if (Math.abs(x - cx) < 2) continue;
      c.set(x, y - 1, IRON[3]);
      c.set(x, y, IRON[2]);
      c.set(x, y + 1, IRON[0]);
      c.set(x, y + 2, mix(c.get(x, y + 2), LEAF[0], 0.5));
      if ((x - cx + 64) % 7 === 3) c.set(x, y, hex('#7a8098'));
    }
}

/** The Gate's broken ring raised in relief across the seam, a shard of light at its heart. */
function crest(c: Canvas) {
  const { x: cx, y: cy, r } = CREST;
  const T = 6;
  for (let y = cy - r - 3; y <= cy + r + 3; y++)
    for (let x = cx - r - 3; x <= cx + r + 3; x++) {
      if (x === cx) continue;
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      const up = dx + dy < 0;
      // the break at the upper right, with ragged ends
      const rag = ((Math.round(d) * 7) % 3) * 0.06;
      const gap = a > -1.25 + rag && a < -0.45 - rag;
      if (gap) continue;
      if (d > r + 0.5) {
        // the ring's shadow on the field, down and to the right
        if (!up && d < r + 2.5) c.set(x, y, mix(c.get(x, y), LEAF[0], 0.7));
        continue;
      }
      if (d < r - T + 0.5) {
        if (up && d > r - T - 2) c.set(x, y, mix(c.get(x, y), LEAF[0], 0.7));
        continue;
      }
      let col = up ? LEAF[5] : LEAF[4];
      if (d > r - 1) col = up ? LEAF[6] : LEAF[1];
      else if (d < r - T + 1.5) col = up ? LEAF[1] : LEAF[5];
      c.set(x, y, col);
    }
  // the shard: a crystal kite set into the seam
  for (let y = cy - 13; y <= cy + 17; y++) {
    const hw = y < cy - 3 ? ((y - (cy - 13)) / 10) * 7 : ((cy + 17 - y) / 20) * 7;
    for (let x = Math.round(cx - hw) - 1; x <= Math.round(cx + hw) + 1; x++) {
      const e = Math.abs(x - cx) - hw;
      if (e > 1.2) continue;
      c.set(x, y, e > 0.2 ? LEAF[0] : x < cx - hw * 0.45 ? RIFT[2] : x < cx ? RIFT[3] : x > cx + hw * 0.5 ? RIFT[1] : RIFT[2]);
    }
  }
}

/** The steps up to the threshold, snow on every tread. */
function steps(c: Canvas) {
  const { x: cx, sill } = DOOR;
  [[0, 98], [4, 110], [8, 124], [12, 140]].forEach(([dy, hw]) => {
    const y0 = sill + dy;
    for (let y = y0; y < y0 + 4; y++)
      for (let x = cx - hw; x <= cx + hw; x++) {
        const u = (x - (cx - hw)) / (hw * 2);
        let col = y === y0 ? SNOW[u < 0.5 ? 4 : 3] : y === y0 + 1 ? SNOW[2] : u < 0.1 ? PORTAL[4] : u > 0.95 ? PORTAL[1] : PORTAL[2];
        if (y === y0 + 3) col = PORTAL[1];
        c.set(x, y, col);
      }
  });
}

/** Tall fire bowl on a stone pedestal, on the top step. */
function fireBowl(c: Canvas, x: number, base: number) {
  slab(c, x, base - 3, 12, 3, PORTAL.slice(1));
  for (let y = base - 22; y < base - 3; y++)
    for (let i = 0; i < 6; i++) c.set(x - 3 + i, y, i === 0 ? PORTAL[4] : i < 3 ? PORTAL[3] : i === 5 ? PORTAL[0] : PORTAL[2]);
  slab(c, x, base - 24, 10, 2, PORTAL.slice(1));
  wRect(c, x - 8, base - 30, 17, 1, IRON[3]);
  wRect(c, x - 7, base - 29, 15, 2, IRON[2]);
  wRect(c, x - 6, base - 27, 13, 1, IRON[1]);
  wRect(c, x - 4, base - 26, 9, 2, IRON[1]);
  for (const i of [-6, -3, 1, 4, 7]) px(c, x + i, base - 30, FIRE[1]);
}

function sky() {
  const c = layer();
  vGradient(c, 40, 174, SKY);
  const rng = new Rng(SEED + 1);
  // stars, thinning toward the horizon
  for (let i = 0; i < 120; i++) {
    const x = rng.int(0, W - 1);
    const y = Math.round(42 + Math.pow(rng.float(), 1.5) * 106);
    const big = rng.chance(0.07);
    px(c, x, y, big ? hex('#eef0ff') : rng.pick(cols('#4f5590', '#7a80bc', '#b9bfee')));
    if (big) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) px(c, x + dx, y + dy, hex('#5c629e'));
  }
  // rift-light hanging over the range like an aurora
  aurora(c, -70, 330, (x) => 86 + x * 0.05 + Math.sin(x / 21) * 4 + Math.sin(x / 7.7) * 1.5, 1, SEED + 2);
  aurora(c, 20, 250, (x) => 70 + Math.sin(x / 30 + 1) * 5, 0.55, SEED + 3);
  // the far range, almost lost in the night
  const range = heights(SEED + 5, 168, 40, 6, 4, (v) => Math.pow(v, 1.5));
  fillRidge(c, range, {
    light: hex('#454b7c'),
    shade: hex('#383d6c'),
    rim: hex('#5f679a'),
    facet: 5,
    skew: 0.6,
    snow: { y: 146, light: hex('#565d90'), shade: hex('#42477a'), jag: 2 },
    haze: { col: NIGHT, from: 130, to: 170, max: 0.85 },
    bottom: 176,
  });
  // the mountain and the Door cut into it
  const hz: Haze = { col: NIGHT, from: 112, to: 176, max: 0.7 };
  cliffFace(c, massifTop(), rng, hz);
  const { x: cx, half, sill } = DOOR;
  const R0 = cx - half - 30;
  const R1 = cx + half + 30;
  // the portal: smooth dressed stone in great courses, its reveals cut into the rock
  for (let y = 0; y < sill; y++)
    for (let x = R0; x <= R1; x++) {
      const row = Math.floor(y / 13);
      const bx = (x - R0 + (row % 2) * 16) % 32;
      let col = PORTAL[2];
      if (y % 13 === 0 || bx === 0) col = mix(PORTAL[2], PORTAL[0], 0.5);
      else if (y % 13 === 1 || bx === 1) col = mix(PORTAL[2], PORTAL[4], 0.35);
      if (x < R0 + 4) col = x === R0 ? PORTAL[0] : PORTAL[1];
      else if (x > R1 - 4) col = x === R1 ? PORTAL[2] : PORTAL[4];
      c.set(x, y, col);
    }
  jamb(c, cx - half - 19, 18, sill);
  jamb(c, cx + half + 2, 18, sill);
  leaves(c);
  crest(c);
  steps(c);
  const bowls = [cx - half - 10, cx + half + 11];
  for (const x of bowls) fireBowl(c, x, sill + 1);
  // mist at the foot of the mountain
  for (let y = 112; y < 178; y++) for (let x = 0; x < W; x++) if (x >= R0 - 4 && x <= R1 + 4) c.set(x, y, hazed(c.get(x, y), hz, x, y));
  // rift-light: the seam, the gaps around the leaves and under them, cracks racing out
  // faint at the edges of the leaves, pooling under them
  const edges: Vein[] = [];
  for (const x of [cx - half - 1, cx + half + 1]) for (let y = 46; y < sill; y++) if (hash(y >> 2, x) < 0.3 || y > sill - 16) edges.push({ x, y, t: 0.9, w: 1 });
  for (let x = cx - half; x <= cx + half; x++) edges.push({ x, y: sill - 1, t: 0.6, w: 1 });
  riftLight(c, edges, { reach: 4, power: 0.55, yMin: 40, yMax: 174 });
  const veins: Vein[] = [];
  for (let y = 46; y < sill; y++) veins.push({ x: cx, y, t: clamp(Math.abs(y - CREST.y) / 70), w: 1 });
  const arms: [number, number, number][] = [
    [-8, Math.PI + 0.55, 26],
    [9, Math.PI - 0.35, 30],
    [-11, -0.5, 24],
    [12, 0.4, 32],
  ];
  for (const [oy, angle, len] of arms) veins.push(...crack(rng, cx, CREST.y + oy, angle, len, 0.04));
  for (const [x, y, angle, len] of [[cx + half + 20, 112, -0.7, 26]] as const) veins.push(...crack(rng, x, y, angle, len, 0.06).map((v) => ({ ...v, t: 0.4 + v.t * 0.6 })));
  riftLight(c, veins, { reach: 10, hot: 0.16, yMin: 40, yMax: 174, wrapX: true });
  glow(c, CREST.x, CREST.y + 2, 12, RIFT[1], 0.4, 1.4);
  // the braziers
  for (const x of bowls) {
    firelight(c, x, sill - 36, 22, 0.85);
    flame(c, x, sill - 30, FLAME);
    glow(c, x, sill - 35, 9, FIRE[2], 0.55);
  }
  return c;
}

// ---------------------------------------------------------------------- far

function far() {
  const c = layer();
  const hz: Haze = { col: NIGHT, from: 116, to: 174, max: 0.8 };
  // sharp peaks either side of a long saddle, which lies where the Door looks over the range
  const g = fbm1D(SEED + 11, W, 48, 3);
  const top = heights(SEED + 12, 174, 16, 9, 3);
  const peaks: [number, number, number][] = [[30, 126, 64], [128, 106, 84], [228, 132, 56], [650, 112, 92], [776, 98, 104], [890, 124, 70]];
  for (const [x0, y0, hw] of peaks)
    for (let k = -hw; k <= hw; k++) {
      const u = Math.abs(k) / hw;
      const x = wrap(x0 + k);
      top[x] = Math.min(top[x], Math.round(y0 + (174 - y0) * Math.pow(u, 0.8) + (g(x) - 0.5) * 12 * Math.sqrt(u)));
    }
  // snow down to their shoulders, with rock ribs showing through
  const cap = fbm1D(SEED + 13, W, 30, 2);
  const snowLit = hex('#7d86b4');
  const snowShade = hex('#5a6399');
  fillRidge(c, top, {
    light: hex('#3e4572'),
    shade: hex('#2f3563'),
    rim: hex('#a3abd2'),
    facet: 4,
    skew: 0.55,
    bottom: 178,
    tex: (x, _y, d, lit) => {
      if (d === 0) return null;
      const deep = 5 + cap(x) * 18 + (lit ? 3 : 0);
      if (d < deep || (hash(x, 3) < 0.18 && d < deep + 3 + hash(x, 4) * 12)) return lit ? snowLit : snowShade;
      return null;
    },
    haze: hz,
  });
  mist(c, 168, 6, hex('#474b7a'), SEED + 14, 0.6);
  return c;
}

// ---------------------------------------------------------------------- mid

/**
 * A ruined stretch of the vault's outer wall with a square tower: coursed
 * stone, merlons where it still stands, a breach, crumbling ends.
 */
function ruin(rng: Rng, w: number, h: number, towerAt: number, r: Col[], snow: Col[]) {
  const m = new Canvas(w, h);
  const ON: Col = [255, 255, 255, 255];
  const on = (x: number, y: number) => m.get(x, y)[3] > 0;
  const rag = fbm1D(rng.int(1, 1e6), 512, 14, 3);
  const breach = Math.round(rng.range(0.55, 0.8) * w);
  for (let x = 0; x < w; x++) {
    const u = x / (w - 1);
    const end = Math.max(0, 1 - Math.min(u, 1 - u) * 6);
    const gap = Math.max(0, 1 - Math.abs(x - breach) / 12);
    let top = h - 24 + Math.round(end * end * 20 + gap * 14 + (end > 0 || gap > 0 ? rag(x * 4) * 5 : 0));
    if (end === 0 && gap === 0 && x % 9 >= 5) top += 3;
    for (let y = top; y < h; y++) m.set(x, y, ON);
  }
  const TW = 18;
  for (let i = 0; i < TW; i++) for (let y = h - 50 + Math.round(Math.max(0, i - 5) * 0.7) + ((i * 7) % 3); y < h; y++) m.set(towerAt + i, y, ON);
  const t = new Canvas(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!on(x, y)) continue;
      const i = x - towerAt;
      let col: Col;
      if (i >= 0 && i < TW) {
        // the tower's lit front and its shaded flank
        col = i < 2 ? r[3] : i < 12 ? r[2] : r[1];
        if ((h - y) % 8 === 0) col = i < 12 ? r[1] : r[0];
        if (i === 12 || i === TW - 1) col = r[0];
      } else {
        col = r[2];
        if ((h - y) % 6 === 0 || (x + (Math.floor((h - y) / 6) % 2) * 6) % 12 === 0) col = r[1];
        if (i === -1 || i === TW) col = r[0];
      }
      if (!on(x, y - 1)) col = r[4];
      else if (!on(x - 1, y)) col = r[3];
      else if (!on(x + 1, y)) col = r[1];
      t.set(x, y, col);
    }
  for (const y of [h - 40, h - 26]) for (let j = 0; j < 4; j++) t.set(towerAt + 6, y + j, r[0]);
  return snowTops(t, snow, 2, false).outline(r[0]);
}

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  const base = HORIZON + 4;
  const hz: Haze = { col: NIGHT, from: 128, to: 176, max: 0.6 };
  const r = cols('#0e1120', '#1a1f31', '#262d43', '#343d57', '#4a5574');
  const snow = cols('#3d4570', '#4f5884', '#626c97', '#7781ab', '#8f99bf', '#a7b0d2');
  // what is left of the outer walls, kept to the sides of the approach
  placeHazed(c, ruin(rng, 190, 60, 36, r, snow), 120, base, hz);
  placeHazed(c, ruin(rng, 210, 60, 150, r, snow), 800, base, hz);
  for (const [x, w, h] of [[300, 24, 10], [268, 14, 7], [640, 20, 9]] as const) placeHazed(c, snowBoulder(rng, w, h, r, r[0], snow), x, base - 2, hz);
  // rock and drifts along the foot
  const rocks = heights(SEED + 21, 172, 22, 10, 3);
  const line = fbm1D(SEED + 23, W, 30, 2);
  fillRidge(c, rocks, {
    light: hex('#2f3753'),
    shade: hex('#232941'),
    rim: hex('#8f99bf'),
    facet: 4,
    skew: 0.8,
    tex: (x, y, _d, lit) => (y < 158 + Math.round(line(x) * 4) + (lit ? 3 : -2) ? hex(lit ? '#8690b8' : '#626c97') : null),
    haze: hz,
    bottom: 178,
  });
  mist(c, 170, 5, hex('#4a4e7c'), SEED + 22, 0.5);
  return c;
}

// --------------------------------------------------------------------- near

/**
 * Kneeling stone knight in profile on a plinth: the far knee down, the near
 * one raised, both hands on the pommel of a sword planted before it. Built
 * facing left; `right` mirrors the shapes before shading, so the light still
 * comes from the left.
 */
function knight(o: { right?: boolean; snapped?: boolean } = {}) {
  const w = 50;
  const h = 86;
  const T = 72; // plinth top
  const p = new Parts(w, h);
  const X = (x: number) => (o.right ? w - 1 - x : x);
  const poly = (pts: [number, number][], k: number) => p.poly(pts.map(([x, y]) => [o.right ? w - x : x, y] as [number, number]), k);
  const ell = (x: number, y: number, rx: number, ry: number, k: number) => p.ellipse(X(x), y, rx, ry, k);
  const limb = (x0: number, y0: number, x1: number, y1: number, r: number, k: number) => p.limb(X(x0), y0, X(x1), y1, r, k);
  // far leg, knee on the stone, shin trailing behind
  limb(27, 50, 26, 68, 4.4, 1);
  limb(26, 69, 40, 70, 3, 1);
  ell(42, 69, 2, 2.5, 1);
  // cloak falling down the back onto the plinth
  poly([[29, 24], [35, 27], [39, 44], [46, T], [30, T], [31, 50]], 2);
  // body
  poly([[19, 28], [31, 25], [33, 50], [21, 51]], 3);
  poly([[20, 47], [33, 47], [32, 56], [19, 54]], 4);
  // near leg: thigh forward, shin down, foot flat
  limb(28, 51, 15, 47, 5.2, 5);
  limb(14, 48, 14, 68, 3.6, 6);
  poly([[8, 68], [17, 67], [18, T], [7, T]], 7);
  // near arm reaching to the pommel, the pauldron over the shoulder
  limb(26, 30, 20, 40, 3, 8);
  limb(20, 40, 10, 34, 2.6, 9);
  ell(25.5, 28, 6.5, 4.8, 10);
  poly([[16, 13], [27, 12], [27, 25], [17, 25]], 11);
  ell(21.5, 13.5, 5.5, 4, 11);
  // the sword: blade, guard, hands round the grip, pommel
  for (let y = 39; y < T; y++) {
    if (o.snapped && y > 47 && y < 62) continue;
    const hw = y > T - 4 ? 0.5 : 1;
    for (let x = Math.round(6 - hw); x <= Math.round(6 + hw); x++) p.set(X(x), y, 12);
  }
  poly([[2, 37], [11, 37], [11, 39], [2, 39]], 13);
  ell(8, 33, 3.4, 3, 14);
  ell(7.5, 29, 1.7, 1.7, 15);
  const fig = p.shade(STATUE, { 1: -1, 2: -1, 4: -1, 12: 1, 13: 1 });
  // visor slit and breaths
  for (let x = 16; x <= 21; x++) fig.set(X(x), 18, STATUE[0]);
  fig.set(X(17), 21, STATUE[1]);
  fig.set(X(19), 21, STATUE[1]);
  // cloak folds
  for (const fx of [36, 40]) for (let y = 40; y < T - 1; y++) if (p.at(X(fx + Math.round((y - 40) * 0.2)), y) === 2) fig.set(X(fx + Math.round((y - 40) * 0.2)), y, STATUE[1]);
  // the plinth
  const out = new Canvas(w, h);
  const tier = (y0: number, pw: number, ph: number) => {
    const x0 = Math.round(w / 2 - pw / 2);
    for (let j = 0; j < ph; j++)
      for (let i = 0; i < pw; i++) out.set(x0 + i, y0 + j, j === 0 ? STATUE[i < pw - 2 ? 4 : 2] : i === 0 ? STATUE[3] : i >= pw - 2 ? STATUE[1] : STATUE[2]);
  };
  tier(T, 44, 4);
  tier(T + 4, 38, 6);
  tier(T + 10, 46, 4);
  out.outline(STATUE[0]);
  out.blit(fig, 0, 0);
  return snowTops(out, SNOW, 3);
}

/** Rune obelisk: a tapering shaft with a pyramidion, rift runes glowing down its face. */
function obelisk(rng: Rng, h: number) {
  const t = new Canvas(24, h + 4);
  const cx = 12;
  const tip = 9;
  for (let y = 0; y < h; y++) {
    const hw = y < tip ? 1 + (y / tip) * 5 : lerp(6, 8, (y - tip) / (h - tip));
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      const v = (x - (cx - hw)) / (hw * 2);
      let col = y < tip ? (v < 0.5 ? STATUE[4] : STATUE[2]) : v < 0.2 ? STATUE[3] : v < 0.7 ? STATUE[2] : STATUE[1];
      if (y === tip) col = STATUE[1];
      t.set(x, y + 2, col);
    }
  }
  for (let k = 0; k < 6; k++) {
    const g = GLYPHS[rng.int(0, GLYPHS.length - 1)];
    g.forEach((row, ry) =>
      [...row].forEach((ch, rx) => {
        if (ch !== '1') return;
        const y = tip + 6 + k * 8 + ry + 2;
        t.set(cx - 1 + rx + 1, y + 1, RIFT[0]);
        t.set(cx - 1 + rx, y, RIFT[2]);
      }),
    );
  }
  snowTops(t, SNOW, 2);
  return t.outline(STATUE[0]);
}

/** A tall standard: iron pole, the vault's banner hung from its crossbar. */
function standard(c: Canvas, rng: Rng, x: number, base: number, top: number, w: number, h: number) {
  for (let y = top - 12; y < base; y++) {
    px(c, x, y, IRON[3]);
    px(c, x + 1, y, IRON[1]);
  }
  px(c, x, top - 14, IRON[3]);
  px(c, x, top - 13, IRON[3]);
  px(c, x + 1, top - 13, IRON[2]);
  const cloth = layer();
  banner(cloth, rng, x + 0.5, top, w, h);
  c.blit(cloth.crop(0, top - 3, W, H - top + 3), 0, top - 3, { wrapX: true });
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 2;
  // two knights keep watch across the approach, a rune stone between them
  const fires = [196, 846];
  for (const x of fires) firelight(c, x, base - 26, 40, 0.9);
  place(c, knight({ right: true }), 120, base);
  standard(c, rng, 238, base, 96, 22, 50);
  place(c, obelisk(rng, 70), 520, base);
  place(c, knight({ snapped: true }), 760, base);
  standard(c, rng, 668, base, 104, 20, 44);
  for (const x of fires) brazier(c, x, base - 1);
  // rubble half buried in the snow
  const rock = cols('#0c0f19', '#212738', '#323a51', '#47516c');
  for (const [x, w, h] of [[30, 26, 10], [330, 18, 8], [430, 30, 12], [566, 14, 7], [920, 22, 9]] as const) place(c, snowBoulder(rng, w, h, rock, STATUE[0], SNOW), x, base + 1);
  // snow drifted against everything
  const drift = heights(SEED + 31, base - 3, 5, 14, 3);
  fillRidge(c, drift, { light: SNOW[4], shade: SNOW[3], rim: SNOW[5], facet: 4, skew: 1.6, bottom: base + 4 });
  return c;
}

// ------------------------------------------------------------------- ground

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  const ramp = cols('#7b829b', '#727992', '#69708a', '#606780', '#575e77');
  const FROST = hex('#b4bcd8');
  const SHADE = hex('#3d4259');
  const LIT = hex('#a7afca');
  const JOINT = hex('#2b3044');
  // flagstones of the causeway: courses deepen toward the viewer, slabs uneven and worn
  const N = 10;
  const rows = Array.from({ length: N + 1 }, (_, k) => Math.round(HORIZON + (H - HORIZON) * Math.pow(k / N, 1.45) + (k > 0 && k < N ? rng.range(-1, 1) * k * 0.3 : 0)));
  const joints: [number, number, number][] = [];
  for (let k = 0; k < N; k++) {
    const y0 = rows[k];
    const y1 = rows[k + 1];
    const d = depth((y0 + y1) / 2);
    const p = d * (ramp.length - 1);
    const base = mix(ramp[Math.floor(p)], ramp[Math.min(ramp.length - 1, Math.floor(p) + 1)], p - Math.floor(p));
    // slab widths vary; scaled so the course closes exactly on the wrap
    const widths: number[] = [];
    for (let sum = 0; sum < W; ) {
      const sw = lerp(26, 66, d) * rng.range(0.6, 1.45);
      widths.push(sw);
      sum += sw;
    }
    const scale = W / widths.reduce((a, b) => a + b, 0);
    let at = rng.range(0, W);
    for (const sw of widths) {
      const xa = Math.round(at);
      const xb = Math.round(at + sw * scale);
      at += sw * scale;
      joints.push([xa, xb, y0]);
      const v = rng.range(-1, 1);
      const tone = v > 0 ? mix(base, LIT, v * 0.2) : mix(base, SHADE, -v * 0.24);
      const rime = rng.range(0.15, 0.35);
      for (let y = y0; y < y1; y++)
        for (let x = xa; x < xb; x++) {
          const corner = (y === y0 + 1 || y === y1 - 1) && (x === xa + 1 || x === xb - 1);
          let col = tone;
          if (y === y0 || x === xa) col = mix(tone, JOINT, 0.6);
          else if (corner) col = mix(tone, JOINT, 0.3);
          else if (y === y0 + 1) col = mix(tone, FROST, rime);
          else if (x === xa + 1) col = mix(tone, LIT, 0.14);
          else if (y === y1 - 1 || x === xb - 1) col = mix(tone, SHADE, 0.14);
          c.set(wrap(x), y, col);
        }
    }
  }
  // frost and old stains
  blotches(c, rng, 60, hex('#a9b1cc'), hex('#4a5068'), 0.12);
  // hairline cracks with a frosted lower lip
  scatter(rng, 30, HORIZON + 8, H - 4, (x, y, d) => {
    const len = Math.round(lerp(6, 24, d) * rng.range(0.6, 1.2));
    let yy = y;
    for (let k = 0; k < len; k++) {
      if (rng.chance(0.3)) yy += rng.chance(0.5) ? 1 : -1;
      const xx = wrap(x + k);
      if (yy <= HORIZON + 3 || yy >= H - 1) continue;
      c.set(xx, yy, mix(c.get(xx, yy), JOINT, 0.55));
      c.set(xx, yy + 1, mix(c.get(xx, yy + 1), FROST, 0.25));
    }
  });
  // snow lodged along the joints in clumps, a lit crest on each
  for (const [xa, xb, y] of joints) {
    if (y <= HORIZON + 2 || !rng.chance(0.55)) continue;
    const d = depth(y);
    const len = Math.round(Math.min(xb - xa, lerp(6, 22, d) * rng.range(0.5, 1.2)));
    const x0 = rng.chance(0.5) ? xa : xb - len;
    const th = d > 0.5 ? 2 : 1;
    for (let i = 0; i < len; i++) {
      const u = i / Math.max(1, len - 1);
      const t = Math.round(th * Math.sin(u * Math.PI) + 0.4);
      for (let j = 0; j < t; j++) c.set(wrap(x0 + i), y - j, j === t - 1 ? SNOW[5] : SNOW[4]);
      if (t) c.set(wrap(x0 + i), y + 1, mix(c.get(wrap(x0 + i), y + 1), SNOW[3], 0.5));
    }
  }
  // grit and chips of stone
  scatter(rng, 50, HORIZON + 6, H - 3, (x, y, d) => {
    px(c, x, y, hex('#a3abc4'));
    px(c, x + 1, y, JOINT);
    if (d > 0.4 && rng.chance(0.4)) {
      px(c, x, y - 1, SNOW[5]);
      px(c, x + 1, y - 1, hex('#8e95ad'));
      px(c, x + 2, y, JOINT);
    }
  });
  // rift-light seeping up through a crack or two
  for (const [x, y, angle, len] of [[620, 186, 0.12, 44], [760, 300, -0.1, 56]]) {
    const veins = crack(rng, x, y, angle, len, 0.07).map((v) => ({ ...v, y: y + (v.y - y) * 0.45, t: 0.4 + v.t * 0.6 }));
    riftLight(c, veins, { reach: 6, hot: 0, power: 0.7, yMin: HORIZON + 4, wrapX: true });
  }
  // a few stones fallen from the walls, along the edges of the causeway
  const rock = cols('#2a3045', '#3b4259', '#4f5772', '#68708c');
  for (const [x, y, w, h] of [[90, 180, 10, 5], [352, 183, 7, 4], [700, 178, 12, 6], [236, 312, 22, 9], [585, 316, 16, 7], [905, 309, 26, 10]] as const) {
    wEllipse(c, x + 2, y + 1, w * 0.6, 1.5, mix(ramp[4], SHADE, 0.5));
    place(c, snowBoulder(rng, w, h, rock, hex('#1d2131'), SNOW), x, y + 1);
  }
  // snow banked against the step behind, and drifting in along the near edge
  const bank = fbm1D(SEED + 44, W, 24, 3);
  const near = fbm1D(SEED + 45, W, 16, 3);
  for (let x = 0; x < W; x++) {
    const t = Math.round(1 + bank(x) * 7);
    for (let j = 0; j < t; j++) c.set(x, 170 + j, j === t - 1 ? mix(SNOW[3], c.get(x, 170 + j), 0.4) : j === 0 ? SNOW[3] : SNOW[4]);
    const n = Math.round(Math.max(0, near(x) - 0.42) * 30);
    for (let j = 0; j < n; j++) {
      const y = H - 1 - j;
      c.set(x, y, j === n - 1 ? SNOW[5] : j === n - 2 ? SNOW[4] : mix(SNOW[3], SNOW[4], 0.5));
    }
  }
  // the edge of the terrace behind: a step of big blocks under drifted snow
  const lip = heights(SEED + 43, 164, 3, 18, 3);
  for (let x = 0; x < W; x++) {
    const joint = (x + 13) % 38 === 0;
    for (let y = lip[x]; y < 170; y++) {
      let col: Col;
      if (y < 165) col = y === lip[x] ? SNOW[5] : SNOW[4];
      else col = joint ? hex('#1c2030') : y === 165 ? hex('#4a5068') : hex('#343a50');
      c.set(x, y, col);
    }
    c.set(x, 170, mix(c.get(x, 170), hex('#1a1d2b'), 0.45));
  }
  return c;
}

// --------------------------------------------------------------------- fore

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const rock = cols('#080a14', '#10131f', '#1a1f30', '#283048');
  const snow = cols('#222844', '#2e3556', '#3d466a', '#505a80', '#646f96', '#7a85ab');
  for (const x of spread(rng, 6, 0.35, 30)) {
    const w = rng.int(22, 46);
    place(c, snowBoulder(rng, w, rng.int(9, 16), rock, hex('#04050a'), snow), x, H + 2);
    // a low drift banked against its lee side
    const cx = x + w * 0.55;
    const hw = w * rng.range(0.7, 1);
    const ht = rng.range(4, 7);
    for (let dx = -Math.floor(hw); dx <= hw; dx++) {
      const u = dx / hw;
      const top = Math.round(H - ht * (1 - u * u));
      for (let y = top; y < H; y++) c.set(wrap(Math.round(cx + dx)), y, y === top ? snow[u < 0.2 ? 4 : 3] : y === top + 1 ? snow[2] : snow[1]);
    }
  }
  return c;
}

export const vaultGate: Theme = {
  id: 'vault_gate',
  name: 'The Sealed Door',
  ambient: '#e4e8f6',
  shadow: '#1a1d2e',
  particles: 'ambient/snowfall',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
