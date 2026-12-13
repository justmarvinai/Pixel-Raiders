/** Frostspire Tundra: pale winter sky, needle ice peaks, snow-laden spruce and wind-packed snow. */
import {
  Canvas, type Col, H, HORIZON, Rng, W, boulder, clamp, cols, fbm1D, fillRidge, glow, groundBase, hazeMix, heights, hex, layer, lerp, mist, mix,
  place, px, scatter, spread, stampCanvas, streak, vGradient, wEllipse, wrap,
} from '../lib.ts';
import { sunDisc } from '../props.ts';
import type { Theme } from '../theme.ts';

const SEED = 6600;

/** Snow: deep blue-violet shade -> sunlit white. */
const SNOW = cols('#767eb0', '#98a3ce', '#b8c5e3', '#d3dff0', '#e8eff8', '#f8fbff');
/** Snow seen in shadow (foreground). */
const SNOW_DARK = cols('#353f68', '#4a5682', '#616e9c', '#7a88b4', '#94a2ca', '#adbadc');
/** Glacial ice: outline -> glint. */
const ICE = cols('#24467a', '#3d6fa6', '#629ecd', '#98c9e7', '#cdeefa', '#f3fdff');
/** Slate with violet-shifted shadows, dark -> light. */
const ROCK = cols('#2b304e', '#434b70', '#5f6a92', '#858fb2');
const ROCK_LINE = hex('#181c33');
/** Weathered wood, dark -> light. */
const WOOD = cols('#2a2229', '#4b3e40', '#6f5e57', '#988675');
const WOOD_LINE = hex('#17121a');
const STRAW = cols('#7a684a', '#a08a5c', '#c8b37c');
const SUN = { x: 430, y: 104 };

// ---------------------------------------------------------------- helpers

/** Deterministic per-column noise in [0, 1). */
const hash = (x: number, salt = 0) => (Math.imul(wrap(x) + salt * 7919, 2654435761) >>> 0) / 4294967296;

/** First opaque row of every column of a sprite (-1 where empty). */
function columnTops(t: Canvas) {
  return Array.from({ length: t.w }, (_, x) => {
    for (let y = 0; y < t.h; y++) if (t.get(x, y)[3] > 0) return y;
    return -1;
  });
}

/** Copy a sprite into a larger canvas with `top` empty rows above and `side` columns each side. */
function pad(t: Canvas, top: number, side = 1) {
  return new Canvas(t.w + side * 2, t.h + top).blit(t, side, top);
}

/** Blit a sprite so that its column `ax` lands on x and its bottom row on `base` (x wraps). */
function placeAt(c: Canvas, s: Canvas, x: number, base: number, ax: number) {
  c.blit(s, Math.round(x - ax), Math.round(base - s.h + 1), { wrapX: true });
}

/**
 * Load snow on the upper surface of a sprite: thick on flat tops, thin on
 * slopes, brightest towards the lit left, with a shaded lower row.
 */
function snowCap(t: Canvas, rng: Rng, thick: number, snow: Col[] = SNOW, pillow = true) {
  const top = columnTops(t);
  const xs = top.flatMap((y, x) => (y >= 0 ? [x] : []));
  if (!xs.length) return t;
  const x0 = xs[0];
  const x1 = xs[xs.length - 1];
  for (let x = x0; x <= x1; x++) {
    const y0 = top[x];
    if (y0 < 0) continue;
    const l = x > x0 && top[x - 1] >= 0 ? top[x - 1] : y0 + 3;
    const r = x < x1 && top[x + 1] >= 0 ? top[x + 1] : y0 + 3;
    const slope = Math.abs(r - l) / 2;
    const d = Math.round(thick - slope * 1.3 + rng.range(-0.45, 0.45));
    if (d <= 0) continue;
    const u = (x - x0) / Math.max(1, x1 - x0);
    for (let k = 0; k < d; k++) {
      if (!t.get(x, y0 + k)[3]) break;
      let col = k === 0 ? snow[u < 0.55 ? 5 : 4] : snow[u < 0.4 ? 4 : 3];
      if (k === d - 1 && d > 1) col = snow[2];
      t.set(x, y0 + k, col);
    }
    if (pillow && slope <= 0.5 && d >= thick && y0 > 0) t.set(x, y0 - 1, snow[u < 0.55 ? 5 : 4]);
  }
  return t;
}

interface PineStyle {
  /** needles dark -> light (4) */
  leaf: Col[];
  /** snow dark -> light (6) */
  snow: Col[];
  /** [dark, light] */
  trunk: Col[];
  line?: Col;
}

/**
 * Spruce bowed under snow: tiers flare out with drooping tips; each tier
 * carries a band of snow under the tier above (thicker on the lit left).
 */
function snowPine(rng: Rng, h: number, w: number, s: PineStyle, load = 2) {
  const t = new Canvas(w + 8, h + 6);
  const id = new Int8Array(t.w * t.h).fill(-1);
  const cx = Math.floor(t.w / 2);
  const tiers = Math.max(3, Math.round(h / 9));
  const top = 2;
  const crown = top + h - Math.max(2, Math.round(h * 0.09));
  for (let y = crown - 3; y <= top + h + 1; y++) {
    t.set(cx - 1, y, s.trunk[1]);
    t.set(cx, y, s.trunk[0]);
  }
  // tier bottoms, spaced a little wider towards the base
  const first = Math.max(4, Math.round((crown - top) * 0.2));
  const wts = Array.from({ length: tiers - 1 }, (_, i) => 0.8 + 0.4 * (i / Math.max(1, tiers - 2)));
  const sum = wts.reduce((a, b) => a + b, 0);
  const bots = [top + first];
  let acc = 0;
  for (const wt of wts) {
    acc += wt;
    bots.push(Math.round(top + first + ((crown - top - first) * acc) / sum));
  }
  const hws: number[] = [];
  for (let i = tiers - 1; i >= 0; i--) {
    const yB = bots[i];
    const hw = lerp(w * 0.2, w / 2, i / (tiers - 1)) * (i === tiers - 1 ? 1 : rng.range(0.92, 1.04));
    hws[i] = hw;
    // each side of a tier gets its own reach and sag
    const side = [hw * rng.range(0.88, 1.06), hw * rng.range(0.88, 1.06)];
    const sag = side.map((r) => Math.max(1, Math.round(r * rng.range(0.15, 0.3))));
    const yA = i === 0 ? top : Math.min(bots[i - 1] - 2, yB - Math.round(hw / rng.range(0.85, 1.05)));
    for (let y = yA; y <= yB + Math.max(...sag); y++) {
      const k = clamp((Math.min(y, yB) - yA) / Math.max(1, yB - yA));
      for (let x = -Math.ceil(Math.max(...side)); x <= Math.ceil(Math.max(...side)); x++) {
        const r = side[x < 0 ? 0 : 1];
        if (Math.abs(x) > r * Math.pow(k, 0.9) + 0.3) continue;
        const bottom = yB + Math.round(sag[x < 0 ? 0 : 1] * Math.pow(Math.abs(x) / Math.max(1, r), 2));
        if (y > bottom) continue;
        const v = x / Math.max(1, hw);
        let col = v < -0.35 ? s.leaf[3] : v < 0.25 ? s.leaf[2] : s.leaf[1];
        if (y === bottom) col = s.leaf[0];
        t.set(cx + x, y, col);
        id[y * t.w + cx + x] = i;
      }
    }
  }
  // snow: the top rows of every tier's visible band
  const tierAt = (x: number, y: number) => (x < 0 || y < 0 || x >= t.w || y >= t.h ? -1 : id[y * t.w + x]);
  const salt = rng.int(0, 96);
  for (let y = 0; y < t.h; y++)
    for (let x = 0; x < t.w; x++) {
      const i = tierAt(x, y);
      if (i < 0) continue;
      const v = (x - cx) / Math.max(1, hws[i]);
      const lit = v < 0.1;
      // bare patches on the shaded side where the needles show through
      if (v > 0.3 && i > 0 && Math.floor((x + salt + i * 11) / 3) % 3 === 0) continue;
      const depth = Math.max(1, load + (v < -0.3 ? 1 : 0) - (v > 0.5 ? 1 : 0) + ((x * 7 + i * 5) % 4 === 0 ? 1 : 0));
      let d = 1;
      while (d <= depth && tierAt(x, y - d) === i) d++;
      if (d > depth) continue;
      const col = d === 1 ? s.snow[lit ? 5 : 4] : d === depth ? s.snow[lit ? 3 : 2] : s.snow[lit ? 4 : 3];
      t.set(x, y, col);
    }
  // flakes caught in the needles on the lit side
  for (let n = 0; n < (h * w) / 45; n++) {
    const x = rng.int(cx - Math.round(w / 2), cx);
    const y = rng.int(top + 4, crown - 2);
    const here = t.get(x, y);
    if (s.leaf.slice(1).some((l) => l[0] === here[0] && l[1] === here[1] && l[2] === here[2])) t.set(x, y, s.snow[3]);
  }
  if (s.line) t.outline(s.line);
  return t;
}

/**
 * A leaning ice shard: lit left face with a glint line, a bright ridge, the
 * shaded right face with striations, and a pointed or snapped-off top.
 * Returns the sprite and the column of its base centre.
 */
function shard(rng: Rng, h: number, w: number, tilt: number, r: Col[], broken = false) {
  const lean = Math.ceil(Math.abs(tilt) * h);
  const t = new Canvas(w + lean + 6, h + 7);
  const apex = rng.range(0.3, 0.45);
  const tipLen = broken ? 0 : Math.max(3, Math.round(w * rng.range(1, 1.6)));
  const y0 = 4;
  const yB = y0 + h;
  const baseLeft = 3 + (tilt < 0 ? lean : 0);
  const ridge = Math.max(1, Math.round(apex * w));
  const crack = rng.int(Math.round(h * 0.3), Math.round(h * 0.7));
  for (let y = y0; y <= yB; y++) {
    const left = baseLeft + Math.round(tilt * (yB - y));
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w;
      const rise = u < apex ? (apex - u) / apex : (u - apex) / (1 - apex);
      const yTop = y0 + (broken ? (i * 7 + 3) % 3 : Math.round(rise * tipLen));
      if (y < yTop) continue;
      const inTip = !broken && y < y0 + tipLen;
      let col: Col;
      if (i < ridge) col = inTip ? r[5] : i === 1 ? r[5] : r[4];
      else if (i === ridge) col = inTip ? r[4] : r[5];
      else col = inTip ? r[3] : u > 0.78 ? r[2] : r[3];
      if (!inTip && i > ridge + 1 && (i - ridge) % 3 === 0 && (y + i * 7) % 17 > 3) col = r[2];
      if (!inTip && i < ridge && i > 1 && (y + i * 5) % 13 === 0) col = r[3];
      if (Math.abs(y - (crack + (i - ridge))) < 1 && i > ridge) col = r[4];
      if (y >= yB - 1) col = r[2];
      t.set(left + i, y, col);
    }
  }
  if (broken) snowCap(t, rng, 2, SNOW, true);
  t.outline(r[0]);
  return { t, ax: baseLeft + w / 2 };
}

/** Snow mound with a lit crest, drawn straight onto the layer. */
function mound(c: Canvas, x: number, y: number, rx: number, ry: number, snow: Col[] = SNOW) {
  wEllipse(c, x, y, rx, ry, snow[3]);
  wEllipse(c, x - rx * 0.12, y - ry * 0.25, rx * 0.82, ry * 0.72, snow[4]);
  wEllipse(c, x - rx * 0.3, y - ry * 0.55, rx * 0.42, Math.max(1, ry * 0.3), snow[5]);
}

/** A fan of ice shards breaking out of a snow mound. */
function iceSpires(c: Canvas, rng: Rng, x: number, base: number, size: number, r: Col[] = ICE) {
  const parts: [number, number, number, number, boolean][] = [
    [0, 1, 0.2, 0.05, false],
    [-0.3, 0.66, 0.17, -0.22, false],
    [0.27, 0.78, 0.18, 0.2, false],
    [-0.52, 0.36, 0.15, -0.45, true],
    [0.52, 0.42, 0.14, 0.42, false],
    [0.1, 0.32, 0.15, 0.12, true],
  ];
  for (const [dx, hk, wk, tilt, broken] of parts) {
    const h = Math.round(size * hk * rng.range(0.9, 1.08));
    const w = Math.max(4, Math.round(size * wk));
    const s = shard(rng, h, w, tilt, r, broken);
    placeAt(c, s.t, x + dx * size, base + 3, s.ax);
  }
  mound(c, x, base + 1, size * 0.72, size * 0.12 + 2);
  // a glint on the tallest shard, just under its tip on the lit edge
  let gx = x;
  let gy = H;
  for (let xx = Math.round(x - size * 0.2); xx <= x + size * 0.2; xx++)
    for (let y = 0; y < gy; y++)
      if (c.get(wrap(xx), y)[3]) {
        gx = xx;
        gy = y;
        break;
      }
  const ly = gy + Math.round(size * 0.18);
  let lx = gx;
  while (lx > gx - 12 && c.get(wrap(lx - 1), ly)[3]) lx--;
  glint(c, lx, ly, r[5]);
}

/** Four-point sparkle: white core, arms in the glint colour. */
function glint(c: Canvas, x: number, y: number, col: Col) {
  px(c, x, y, hex('#ffffff'));
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) px(c, x + dx, y + dy, col);
  for (const [dx, dy] of [[0, 2], [0, -2]]) px(c, x + dx, y + dy, [col[0], col[1], col[2], 150]);
}

const RUNES = [
  ['1.1', '11.', '1..', '1..', '1..'],
  ['.1.', '1.1', '.1.', '1.1', '.1.'],
  ['1..', '1.1', '11.', '1.1', '1..'],
  ['1.1', '1.1', '.1.', '.1.', '.1.'],
];

/** Half-buried runestone with faintly glowing frost runes. */
function runestone(c: Canvas, rng: Rng, x: number, base: number) {
  const w = 17;
  const h = 40;
  const t = new Canvas(w + 10, h + 8);
  const lean = 0.07;
  const at = (i: number, y: number) => 4 + i + Math.round((h - y) * lean);
  for (let y = 0; y <= h; y++) {
    const round = y < 6 ? Math.round(Math.pow((6 - y) / 6, 1.6) * 6) : 0;
    for (let i = 0; i < w; i++) {
      if (i < round || w - 1 - i < Math.round(round * 0.7)) continue;
      const u = i / (w - 1);
      let col = u < 0.24 ? ROCK[3] : u < 0.72 ? ROCK[2] : ROCK[1];
      if ((y * 3 + i * 5) % 17 === 0 && u > 0.2) col = ROCK[1];
      if (y > 2 && y < h - 2 && (i === 0 || (i === 1 && y % 4 === 0))) col = ROCK[3];
      t.set(at(i, y), 4 + y, col);
    }
  }
  const glyph = hex('#a8eeff');
  const groove = hex('#3a6f9c');
  RUNES.forEach((rows, g) => {
    const gy = 9 + g * 7;
    rows.forEach((row, ry) =>
      [...row].forEach((ch, rx) => {
        if (ch !== '1') return;
        const y = gy + ry;
        t.set(at(6 + rx, y) + 1, 4 + y, groove);
        t.set(at(6 + rx, y), 4 + y, glyph);
      }),
    );
  });
  snowCap(t, rng, 3);
  t.outline(ROCK_LINE);
  place(c, t, x, base + 2);
  glow(c, x - 1, base - 20, 13, hex('#9fe4ff'), 0.28, 1.6);
}

/** One palisade stake: pointed, or snapped with a jagged top. Optional lean. */
function stake(rng: Rng, h: number, broken: boolean, lean = 0) {
  const w = 5;
  const off = Math.ceil(Math.abs(lean) * h);
  const t = new Canvas(w + off + 4, h + 7);
  const sx = (y: number) => 2 + (lean < 0 ? off : 0) + Math.round(lean * (h - y));
  for (let y = 0; y <= h; y++) {
    for (let i = 0; i < w; i++) {
      if (!broken && y < 3 && (i < 2 - y || i > 2 + y)) continue;
      if (broken && y < 3 && (i * 7 + 2) % 4 > y) continue;
      let col = i === 0 ? WOOD[3] : i === w - 1 ? WOOD[0] : i === w - 2 ? WOOD[1] : WOOD[2];
      if ((y * 5 + i * 3) % 13 === 0 && i > 0 && i < w - 1) col = WOOD[1];
      t.set(sx(y) + i, 4 + y, col);
    }
  }
  if (broken) snowCap(t, rng, 2, SNOW, true);
  else {
    t.set(sx(0) + 2, 4, SNOW[5]);
    t.set(sx(1) + 1, 5, SNOW[5]);
    t.set(sx(1) + 2, 5, SNOW[4]);
  }
  // snow plastered on the windward side
  const y1 = rng.int(4, Math.max(5, h - 8));
  const len = rng.int(3, 8);
  for (let y = y1; y < Math.min(h, y1 + len); y++) {
    t.set(sx(y), 4 + y, SNOW[5]);
    if (y > y1 && y < y1 + len - 1 && rng.chance(0.5)) t.set(sx(y) + 1, 4 + y, SNOW[4]);
  }
  t.outline(WOOD_LINE);
  return { t, top: [sx(0) + 2, 4] as const };
}

const RAVEN = ['..11..', '.1121.', '1111..', '.1111.', '..111.', '..1.1.'];

/** Old broken palisade: leaning and snapped stakes, a sagging rail, drifted snow. */
function palisade(c: Canvas, rng: Rng, x0: number, n: number, base: number) {
  const gap = [Math.round(n * 0.55), Math.round(n * 0.55) + 1];
  let perched = false;
  for (let i = 0; i < n; i++) {
    if (gap.includes(i)) continue;
    const broken = i === 1 || i === n - 1 || rng.chance(0.3);
    const h = broken ? rng.int(10, 20) : rng.int(26, 33);
    const lean = rng.range(-0.08, 0.08) + (i > gap[1] ? 0.1 : 0);
    const st = stake(rng, h, broken, lean);
    const x = x0 + i * 7 + 3;
    place(c, st.t, x, base + 3);
    // a raven keeping watch on the first snapped stake tall enough to be seen
    if (broken && h >= 14 && !perched) {
      perched = true;
      const tx = Math.round(x - st.t.w / 2) + st.top[0];
      const ty = base + 3 - st.t.h + 1 + st.top[1];
      c.blit(stampCanvas(RAVEN, { 1: hex('#141120'), 2: hex('#3a3552') }), tx - 3, ty - RAVEN.length - 1, { wrapX: true });
    }
  }
  // rail lashed across the front, snapped at the gap and sagging
  const railY = base - 17;
  const gx = x0 + gap[0] * 7;
  for (let x = x0 - 2; x < gx + 2; x++) {
    px(c, x, railY - 1, WOOD_LINE);
    px(c, x, railY, SNOW[5]);
    px(c, x, railY + 1, WOOD[2]);
    px(c, x, railY + 2, WOOD[1]);
    px(c, x, railY + 3, WOOD_LINE);
  }
  for (let k = 0; k <= 12; k++) {
    const x = gx + 2 + k;
    const y = railY + Math.round(k * 0.9);
    px(c, x, y - 1, WOOD_LINE);
    px(c, x, y, WOOD[3]);
    px(c, x, y + 1, WOOD[1]);
    px(c, x, y + 2, WOOD_LINE);
  }
  for (let i = 0; i < n; i += 2) mound(c, x0 + i * 7 + rng.int(0, 6), base - 2, rng.int(8, 13), rng.int(4, 6));
  // the stake that fell out of the gap, lying on the drift
  const fx = x0 + (gap[1] + 1) * 7 - 2;
  for (let k = 0; k < 18; k++) {
    const x = fx - k;
    const y = base - 7 - Math.round(k * 0.18);
    px(c, x, y - 2, WOOD_LINE);
    px(c, x, y - 1, k < 15 ? SNOW[5] : WOOD[3]);
    px(c, x, y, WOOD[2]);
    px(c, x, y + 1, WOOD[1]);
    px(c, x, y + 2, WOOD_LINE);
  }
}

/** Boulder with a snow cap loaded on top. */
function snowBoulder(rng: Rng, w: number, h: number, rock: Col[], line: Col, snow: Col[] = SNOW, thick = 3) {
  const t = snowCap(pad(boulder(rng, w, h, rock), 3, 1), rng, thick, snow);
  t.outline(line);
  return t;
}

// ------------------------------------------------------------------ layers

/** Thin crisp ring: the 22-degree ice halo, warm on its inner edge, with a sun dog either side. */
function halo(c: Canvas, cx: number, cy: number, r: number) {
  const outer: Col = [244, 248, 252, 62];
  const inner: Col = [244, 220, 200, 50];
  for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++)
    for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (Math.abs(d - r) <= 0.7) px(c, x, y, outer);
      else if (d < r - 0.7 && d >= r - 1.7) px(c, x, y, inner);
    }
  for (const s of [-1, 1]) {
    const x = cx + s * r;
    for (let j = -1; j <= 1; j++) {
      px(c, x, cy + j, [255, 250, 236, 190]);
      px(c, x - s, cy + j, [246, 206, 182, 140]);
    }
    for (let k = 1; k <= 5; k++) px(c, x + s * k, cy, [240, 245, 251, k < 3 ? 120 : 64]);
  }
}

function sky() {
  const c = layer();
  vGradient(c, 34, 166, cols('#4b6995', '#5a78a3', '#6c8ab2', '#819ec1', '#98b2cf', '#b0c5dd', '#c8d8e9', '#dbe6f1', '#e9eff6'));
  const rng = new Rng(SEED + 1);
  // low pale bands behind the peaks
  for (const x of spread(rng, 5, 0.4, 40)) streak(c, x, rng.int(132, 150), rng.int(120, 220), rng.int(3, 5), hex('#e3ebf4'), hex('#c3d2e5'));
  halo(c, SUN.x, SUN.y, 34);
  sunDisc(c, SUN.x, SUN.y, 8, hex('#fffcef'), cols('#c3d2e5', '#d6e1ee', '#e9eff6'));
  // high thin cirrus, translucent so the sky shows through
  for (const x of spread(rng, 7, 0.45)) {
    if (Math.abs(x - SUN.x) < 56) continue;
    const y = rng.int(62, 114);
    const w = rng.int(70, 160);
    streak(c, x, y, w, rng.int(3, 4), hex('#eef3f9', 140), hex('#9fb3d2', 90));
    if (rng.chance(0.7)) streak(c, x + rng.int(-34, 34), y + rng.int(4, 6), Math.round(w * rng.range(0.35, 0.65)), 2, hex('#eef3f9', 110), hex('#9fb3d2', 70));
  }
  return c;
}

interface Needle {
  x: number;
  tipY: number;
  /** half width at the base of the tip */
  hw: number;
  /** tip height */
  th: number;
}

/** Top edge of a needle at column offset k: a pointed tip over a column that widens in ledges. */
function needleTop(n: Needle, k: number) {
  const a = Math.abs(k);
  const th = n.th * (k < 0 ? 0.88 : 1.12);
  if (a <= n.hw) return n.tipY + th * Math.pow(a / n.hw, 0.85);
  for (let dy = 0; dy < 140; dy++) if (n.hw + Math.floor(dy / 9) * 1.5 + dy * 0.06 >= a) return n.tipY + th + dy;
  return 999;
}

/**
 * Frostspire massifs on a height line: broad jagged shoulders, and clusters
 * of needle spires to be drawn over them with `fillNeedles`.
 */
function frostspires(line: number[], rng: Rng, seed: number, base: number, massifs: [number, number][]) {
  const g = fbm1D(seed, W, 48, 2);
  const needles: Needle[] = [];
  const mains: number[] = [];
  for (const [cx, size] of massifs) {
    const half = Math.round(104 * size);
    for (let k = -half; k <= half; k++) {
      const xx = wrap(cx + k);
      line[xx] = Math.min(line[xx], Math.round(base - 52 * size * Math.pow(1 - Math.abs(k) / (half + 1), 1.25) + (g(xx) - 0.5) * 9 * size));
    }
    const n = rng.int(4, 6);
    for (let i = 0; i < n; i++) {
      const main = i === 0;
      const hw = Math.max(2.5, (main ? rng.range(7, 8.5) : rng.range(3.5, 6)) * size);
      if (main) mains.push(needles.length);
      needles.push({
        x: Math.round(cx + (main ? rng.int(-6, 6) : (i % 2 ? -1 : 1) * rng.int(12, 46) * size)),
        tipY: Math.round(base - (main ? 98 : rng.range(58, 84)) * size),
        hw,
        th: hw * rng.range(1.6, 2.3),
      });
    }
  }
  const peaks = mains.map((i) => needles[i]);
  return { line, needles: needles.sort((a, b) => a.tipY - b.tipY), peaks };
}

interface NeedleStyle {
  lit: Col;
  shade: Col;
  rim: Col;
  /** flute lines on the lit and the shaded face */
  flute?: [Col, Col];
  haze: { col: Col; from: number; to: number; max: number };
}

/**
 * Ice needles, tallest first: the face left of the apex is lit, the right one
 * shaded; vertical flutes; each needle runs down into the shoulder line.
 */
function fillNeedles(c: Canvas, needles: Needle[], floor: number[], s: NeedleStyle) {
  for (const n of needles) {
    const reach = Math.ceil(n.hw * 5);
    for (let k = -reach; k <= reach; k++) {
      const x = wrap(n.x + k);
      const y0 = Math.round(needleTop(n, k));
      for (let y = y0; y <= floor[x] + 1; y++) {
        const d = y - y0;
        const lit = k + d * 0.06 < 0.5;
        let col = lit ? s.lit : s.shade;
        if (d === 0 && lit) col = s.rim;
        // snow resting on the ledges where the column steps out
        if (d === 0 && !lit && Math.abs(y0 - needleTop(n, k - 1)) <= 1) col = s.lit;
        const m = ((k % 3) + 3) % 3;
        if (s.flute && d > 2 && y > n.tipY + 4 && (y + k * 7) % 19 > 3) {
          if (lit && m === 1 && k < -1) col = s.flute[0];
          if (!lit && m === 2 && k > 1) col = s.flute[1];
        }
        c.set(x, y, hazeMix(col, s.haze.col, clamp((y - s.haze.from) / (s.haze.to - s.haze.from)) * s.haze.max, x, y));
      }
    }
  }
}

/** Spindrift: snow torn off a summit, streaming downwind in two flat translucent steps. */
function spindrift(c: Canvas, x: number, y: number, len: number, col: Col) {
  for (let k = 0; k < len; k++) {
    const u = k / len;
    const th = Math.max(1, Math.round(3.4 * Math.sqrt(1 - u)) - (k < 3 ? 1 : 0));
    const yc = y + Math.round(u * 6 + Math.sin(k * 0.33) * 0.8);
    const a = u < 0.45 ? 150 : 84;
    for (let j = 0; j < th; j++) px(c, x + k, yc + j - (th >> 1), [col[0], col[1], col[2], j === 0 ? a : Math.round(a * 0.7)]);
  }
}

function far() {
  const c = layer();
  const rng = new Rng(SEED + 10);
  const haze = { col: hex('#dce6f1'), from: 128, to: 174, max: 0.94 };
  // back rank: pale and hazy, the needle motif repeated in miniature
  const back = frostspires(heights(SEED + 11, 166, 46, 8, 4, (v) => Math.pow(v, 1.5)), rng, SEED + 12, 168, [[372, 0.64], [930, 0.58]]);
  fillRidge(c, back.line, { light: hex('#e6edf6'), shade: hex('#c6d2e8'), rim: hex('#f4f8fc'), facet: 7, skew: 0.55, haze });
  fillNeedles(c, back.needles, back.line, { lit: hex('#eaf1f8'), shade: hex('#c2cfe8'), rim: hex('#f6f9fc'), haze });
  // the Frostspires
  const front = frostspires(heights(SEED + 13, 176, 16, 13, 4), rng, SEED + 14, 176, [[150, 1], [600, 0.94], [838, 0.7]]);
  // snow cap following the ridges, with gullies streaking down the faces
  const cap = fbm1D(SEED + 16, W, 30, 2);
  const snowLit = hex('#e9f0f8');
  const snowShade = hex('#bccbe6');
  fillRidge(c, front.line, {
    light: hex('#a5b5d6'),
    shade: hex('#8f9ec9'),
    rim: hex('#f4f8fc'),
    facet: 6,
    skew: 0.5,
    tex: (x, _y, d, lit) => {
      if (d === 0) return null;
      const depth = 4 + cap(x) * 16 + (lit ? 3 : 0);
      if (d < depth || (hash(x, 1) < 0.16 && d < depth + 2 + hash(x, 2) * 12)) return lit ? snowLit : snowShade;
      return null;
    },
    haze: { ...haze, from: 140 },
  });
  fillNeedles(c, front.needles, front.line, {
    lit: hex('#eef4fa'),
    shade: hex('#aabde2'),
    rim: hex('#fbfdff'),
    flute: [hex('#d8e3f2'), hex('#bccdea')],
    haze: { ...haze, from: 140 },
  });
  for (const p of front.peaks) spindrift(c, p.x + 1, p.tipY + 2, Math.round(p.hw * 5), hex('#f6f9fc'));
  mist(c, 165, 7, hex('#eef3f9'), SEED + 15, 0.75);
  return c;
}

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  const back = heights(SEED + 21, 165, 20, 4, 3);
  fillRidge(c, back, { light: hex('#dbe5f1'), shade: hex('#bdcae2'), rim: hex('#eef4fa'), facet: 9, skew: 2.2, haze: { col: hex('#e2eaf3'), from: 150, to: 178, max: 0.5 } });
  // smaller ice needles breaking out of the drifts
  const hazed = cols('#7f9cc8', '#93b0d6', '#a9c4e2', '#c0d6ec', '#dcebf7', '#f0f8fd');
  for (const x of [80, 400, 700]) {
    for (const [dx, hk, tilt] of [[-8, 0.62, -0.25], [0, 1, 0.04], [8, 0.74, 0.22]] as const) {
      const s = shard(rng, Math.round(30 * hk * rng.range(0.85, 1.1)), dx ? 4 : 6, tilt, hazed);
      placeAt(c, s.t, x + dx, back[wrap(x + dx)] + 6, s.ax);
    }
  }
  // spruce stands in patches along the drifts
  const patch = fbm1D(SEED + 22, W, 7, 2);
  const style: PineStyle = {
    leaf: cols('#2c4656', '#365465', '#43636f', '#52737a'),
    snow: cols('#8d9ac2', '#a6b4d6', '#bccae4', '#d4e0f0', '#e6eef7', '#f4f8fc'),
    trunk: cols('#2a2f3c', '#3a4050'),
  };
  for (const x of spread(rng, 120, 0.5)) {
    if (patch(x) < 0.5) continue;
    const h = rng.int(12, 24);
    place(c, snowPine(rng, h, Math.round(h * 0.55), style, 1), x, back[wrap(x)] + rng.int(4, 9));
  }
  const front = heights(SEED + 23, 172, 13, 6, 3);
  fillRidge(c, front, { light: hex('#e9f0f8'), shade: hex('#c8d4e9'), rim: hex('#f8fbff'), facet: 8, skew: 2.4 });
  mist(c, 158, 5, hex('#eef3f9'), SEED + 24, 0.4, 5);
  return c;
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 3;
  const pine: PineStyle = { leaf: cols('#13252f', '#1c3740', '#284b50', '#386262'), snow: SNOW, trunk: cols('#1d1a22', '#3a3036'), line: hex('#0a151c') };
  // landmark ice spires
  iceSpires(c, rng, 208, base, 66);
  iceSpires(c, rng, 852, base, 38);
  // runestone and the old palisade
  runestone(c, rng, 520, base);
  place(c, snowBoulder(rng, 13, 8, ROCK, ROCK_LINE), 540, base + 2);
  palisade(c, rng, 676, 15, base);
  // frozen boulders
  for (const [x, w, h] of [[120, 34, 20], [276, 15, 9], [424, 40, 22], [452, 16, 10], [606, 22, 13], [930, 26, 15]] as const) {
    place(c, snowBoulder(rng, w, h, ROCK, ROCK_LINE, SNOW, 4), x, base + 2, rng.chance(0.5));
    mound(c, x + rng.int(-3, 3), base - 1, w * 0.55, 3);
  }
  // snow-laden spruce
  for (const [x, h] of [[40, 74], [72, 46], [334, 62], [362, 40], [600, 68], [912, 70], [946, 44]] as const) {
    place(c, snowPine(rng, h, Math.round(h * 0.56), pine, h > 50 ? 3 : 2), x, base + 2, rng.chance(0.5));
    mound(c, x + rng.int(-2, 4), base - 1, h * 0.3, 3);
  }
  // drift line tying everything into the snow
  const drift = heights(SEED + 31, base - 2, 5, 12, 3);
  fillRidge(c, drift, { light: hex('#eaf0f8'), shade: hex('#ccd7ea'), rim: hex('#f8fbff'), facet: 4, skew: 1.6, bottom: base + 3 });
  return c;
}

/** Dry grass stems fanning up through the snow, with snow banked at the foot. */
function grassTuft(c: Canvas, rng: Rng, x: number, y: number, size: number) {
  const n = rng.int(3, 5);
  const x0 = x - (n >> 1);
  for (let i = 0; i < n; i++) {
    const h = Math.max(2, Math.round(size * rng.range(1.8, 3.6)));
    const lean = (i - (n - 1) / 2) * 0.22 + rng.range(-0.15, 0.15);
    for (let k = 0; k < h; k++) px(c, x0 + i + Math.round(lean * k), y - k, STRAW[k === 0 ? 0 : k >= h - 1 ? 2 : 1]);
  }
  px(c, x0 - 1, y, hex('#f8fbff'));
  px(c, x0 + n, y, hex('#c3cce4'));
}

/** Flat ice patch with a dark rim, a lighter sheen, glints and a crack. */
function icePatch(c: Canvas, rng: Rng, x: number, y: number, rx: number, ry: number) {
  wEllipse(c, x, y, rx + 1, ry + 0.6, hex('#a9b6d8'));
  wEllipse(c, x, y, rx, ry, hex('#bcd5ec'));
  wEllipse(c, x - rx * 0.22, y - ry * 0.3, rx * 0.55, Math.max(0.6, ry * 0.4), hex('#d6eaf7'));
  for (let k = 0; k < rx * 0.6; k += rng.int(3, 6)) px(c, x - rx * 0.5 + k * 1.4, y - (k % 2), hex('#f6fcff'));
  let cy = y + rng.int(-1, 0);
  for (let k = Math.round(-rx * 0.4); k < rx * 0.5; k++) {
    if (rng.chance(0.3)) cy += rng.chance(0.5) ? 1 : -1;
    cy = clamp(cy, y - ry + 1, y + ry - 1);
    if (rng.chance(0.75)) px(c, x + k, cy, hex('#9fb8da'));
  }
}

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  groundBase(c, {
    seed: SEED + 41,
    ramp: cols('#e9f0f8', '#dfe7f3', '#d4ddee', '#c9d3e8', '#bec8e2'),
    blotch: { light: hex('#f4f8fc'), dark: hex('#b3bed9'), count: 120, amount: 0.28 },
  });
  // long drift shadows: lavender lee sides under a lit crest
  scatter(rng, 46, HORIZON + 6, H - 6, (x, y, d) => {
    const len = Math.round(lerp(24, 96, d) * rng.range(0.6, 1.2));
    const thick = lerp(1.4, 5, d);
    for (let k = 0; k <= len; k++) {
      const p = Math.sin((k / len) * Math.PI);
      const th = Math.round(thick * Math.pow(p, 0.6));
      const yy = y + Math.round((1 - p) * thick * 0.5);
      const xx = wrap(x + k);
      for (let j = 0; j < th; j++) if (yy + j < H) c.set(xx, yy + j, mix(c.get(xx, yy + j), hex('#a7b1d3'), j === 0 ? 0.4 : 0.3));
      if (p > 0.25 && yy - 1 > HORIZON) c.set(xx, yy - 1, mix(c.get(xx, yy - 1), hex('#fbfdff'), 0.6));
    }
  });
  // wind ripples (sastrugi): thin streaks with a lit upper lip
  scatter(rng, 240, HORIZON + 4, H - 3, (x, y, d) => {
    const len = Math.round(lerp(4, 22, d) * rng.range(0.6, 1.3));
    const bow = lerp(0.4, 1.6, d);
    for (let k = 0; k <= len; k++) {
      const yy = y - Math.round(Math.sin((k / len) * Math.PI) * bow);
      const xx = wrap(x + k);
      if (yy <= HORIZON || yy >= H) continue;
      c.set(xx, yy, mix(c.get(xx, yy), hex('#a3aed0'), 0.32));
      if (yy - 1 > HORIZON) c.set(xx, yy - 1, mix(c.get(xx, yy - 1), hex('#ffffff'), 0.45));
    }
  });
  // small ice patches
  const ice: [number, number, number, number][] = [
    [120, 185, 26, 2], [520, 182, 34, 2], [800, 190, 20, 2],
    [300, 236, 12, 2], [700, 262, 15, 2], [905, 226, 10, 1.5],
    [60, 305, 30, 4], [455, 311, 44, 5], [860, 308, 32, 4],
  ];
  for (const [x, y, rx, ry] of ice) icePatch(c, rng, x, y, rx, ry);
  // a line of wolf tracks across the far field
  for (let k = 0; k < 34; k++) {
    const x = 236 + k * 9;
    const y = Math.round(184 + k * 0.6 + Math.sin(k * 0.45) * 3);
    const off = k % 2 ? 2 : -1;
    px(c, x, y + off, hex('#a3aed0'));
    px(c, x + 1, y + off, hex('#a3aed0'));
    px(c, x, y + off - 1, hex('#f8fbff'));
  }
  // dry grass poking through in small clumps
  scatter(rng, 44, HORIZON + 4, H - 2, (x, y, d) => {
    grassTuft(c, rng, x, y, d < 0.3 ? 0.7 : d < 0.75 ? 1 : 1.5);
    if (d > 0.3 && rng.chance(0.5)) grassTuft(c, rng, x + rng.int(4, 7), y + rng.int(-1, 1), d < 0.75 ? 0.8 : 1.1);
  });
  // snow-capped stones
  scatter(rng, 50, HORIZON + 6, H - 3, (x, y, d) => {
    px(c, x, y, hex('#5c6690'));
    px(c, x + 1, y, hex('#46507a'));
    px(c, x, y - 1, hex('#f8fbff'));
    if (d > 0.5) {
      px(c, x - 1, y, hex('#7c86ae'));
      px(c, x + 1, y - 1, hex('#e2e9f5'));
    }
  });
  for (let x = 0; x < W; x++) if ((x * 7 + Math.floor(x / 5) * 3) % 6 === 0) px(c, x, HORIZON - 1, hex('#e9f0f8'));
  return c;
}

/** Linear interpolation along a polyline of [x, y] points. */
function polyY(pts: [number, number][], x: number) {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    if (x <= x1) return lerp(y0, y1, clamp((x - x0) / Math.max(1, x1 - x0)));
  }
  return pts[pts.length - 1][1];
}

/** Dark rock shelf rising from the bottom edge and jutting out to the right, hung with icicles. */
function icicleLedge(rng: Rng, rock: Col[], line: Col) {
  const top: [number, number][] = [[0, 17], [5, 12], [13, 9], [24, 8], [36, 10], [47, 13], [54, 15]];
  const under: [number, number][] = [[22, 30], [27, 19], [38, 19], [47, 18], [54, 17]];
  const w = 55;
  const t = new Canvas(w + 6, 31);
  for (let i = 0; i < w; i++) {
    const y0 = Math.round(polyY(top, i));
    const y1 = i < under[0][0] ? t.h - 1 : Math.round(polyY(under, i));
    for (let y = y0; y <= y1; y++) {
      const d = y - y0;
      let col = d < 3 && i < 38 ? rock[3] : i < 9 ? rock[2] : rock[1];
      if (i >= under[0][0] && y >= y1 - 1) col = rock[0];
      t.set(i + 3, y, col);
    }
  }
  for (const [cx, cy, len] of [[14, 16, 6], [33, 13, 5]]) for (let k = 0; k < len; k++) t.set(cx + 3 + Math.round(k * 0.6), cy + k, rock[0]);
  snowCap(t, rng, 3, SNOW_DARK);
  t.outline(line);
  const icicle = cols('#243c66', '#3f6296', '#7aa0cc');
  for (let i = under[0][0] + 7; i < w - 1; i += rng.int(2, 4)) {
    const y0 = Math.round(polyY(under, i)) + 2;
    const len = Math.min(rng.int(3, 9), t.h - y0 - 3);
    for (let k = 0; k < len; k++) {
      t.set(i + 3, y0 + k, k >= len - 1 ? icicle[2] : icicle[1]);
      if (k < len * 0.5) t.set(i + 4, y0 + k, icicle[0]);
    }
  }
  return t;
}

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const dark = cols('#10162a', '#1b2340', '#28335a', '#384772');
  const line = hex('#080c18');
  for (const x of spread(rng, 5, 0.4)) place(c, snowBoulder(rng, rng.int(24, 46), rng.int(10, 18), dark, line, SNOW_DARK, 3), x, H + 2);
  place(c, icicleLedge(rng, dark, line), 400, H + 1);
  // dead grass clumps
  const grass = cols('#2a2420', '#3e342a', '#5a4b38');
  for (const x0 of spread(rng, 7, 0.45, 60)) {
    const wide = rng.int(10, 22);
    for (let i = 0; i < wide; i++) {
      if (rng.chance(0.45)) continue;
      const hgt = Math.round((4 + Math.sin((i / wide) * Math.PI) * rng.range(5, 13)) * rng.range(0.6, 1));
      const lean = rng.range(-0.5, 0.5);
      for (let k = 0; k < hgt; k++) px(c, x0 + i + Math.round(lean * k * 0.6), H - 1 - k, k > hgt - 3 ? grass[2] : grass[rng.int(0, 1)]);
    }
  }
  return c;
}

export const tundra: Theme = {
  id: 'tundra',
  name: 'Frostspire Tundra',
  ambient: '#eef4ff',
  shadow: '#4a5486',
  particles: 'ambient/snowfall',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
