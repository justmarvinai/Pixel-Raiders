/**
 * Sunken Coast: an overcast grey-green shore of drowned ruins. A broken
 * lighthouse stands offshore, sea walls and temple arches break the surf,
 * barnacled columns and a wreck's ribs line the wet sand.
 */
import {
  type Col, Canvas, H, HORIZON, Rng, W, bayer, blotches, boulder, clamp, cols, fbm1D, fillRidge, glow, groundBase, hazeMix, hex, layer, lerp,
  mix, place, px, scatter, spread, stampCanvas, vGradient, wEllipse, wRect, wrap,
} from '../lib.ts';
import { sunDisc } from '../props.ts';
import type { Theme } from '../theme.ts';

const SEED = 8800;
/** The sea horizon. */
const SEA_Y = 134;
/** A veiled sun in the gap between the cloud decks (the sky is static, so keep x < 568). */
const SUN_X = 404;
const SUN_Y = 112;
/** Waterline of the ruins standing out in the sea (mid layer). */
const MID_WL = 157;

const FOAM = cols('#93a6a3', '#bccbc6', '#e2eae4', '#f7faf5');
const WEED = cols('#1f3129', '#2c4636', '#3f6043', '#5b7f50');
const BARNACLE = cols('#474a43', '#87877a', '#b9b7a3');
// far ruins: hazy, cool, low contrast
const FAR = { rim: hex('#adb8b5'), lit: hex('#98a5a6'), body: hex('#8b999c'), shade: hex('#7f8d93'), dark: hex('#738289') };
const FAR_HAZE = hex('#a6b3af');
// stone ramps: outline/dark, shade, body, lit, rim
const MID = cols('#3e4c53', '#4b5a60', '#5a6a6e', '#6c7d7f', '#879694');
const NEAR = cols('#1b2324', '#364343', '#4b5a58', '#63726e', '#7f8d86', '#a1ab9f');
const WOOD = cols('#1c1917', '#312a25', '#483d34', '#615143', '#7b6853');
const ROCK = cols('#26302f', '#36443f', '#4b5b54', '#64756b');

/** 0..1 falloff with the (wrapped) distance from the sun's column. */
function nearSun(x: number, sigma = 80) {
  const dx = ((((x - SUN_X) % W) + W + W / 2) % W) - W / 2;
  return Math.exp(-(dx * dx) / (2 * sigma * sigma));
}

/** Banded vertical ramp over rows y0..y1 only (vGradient fills the whole canvas). */
function bands(c: Canvas, y0: number, y1: number, ramp: Col[], from: number, to: number, sharp = 4) {
  const n = ramp.length;
  for (let y = y0; y < y1; y++) {
    const p = clamp((y - from) / Math.max(1, to - from)) * (n - 1);
    const k = Math.min(n - 1, Math.floor(p));
    const f = clamp((p - k - 0.5) * sharp + 0.5);
    for (let x = 0; x < W; x++) c.set(x, y, ramp[Math.min(n - 1, f > bayer(x, y) ? k + 1 : k)]);
  }
}

/** A thin cloud wisp that darkens whatever is behind it (backlit against the gap). */
function wisp(c: Canvas, cx: number, y: number, w: number, h: number) {
  const dark = hex('#3d4955');
  for (let i = -Math.floor(w / 2); i <= w / 2; i++) {
    const th = Math.max(1, Math.round(h * Math.sqrt(1 - Math.abs(i) / (w / 2))));
    for (let j = 0; j < th; j++) {
      const x = wrap(cx + i);
      const yy = y + j - Math.floor(th / 2);
      c.set(x, yy, mix(c.get(x, yy), dark, j === th - 1 ? 0.26 : 0.16));
    }
  }
}

/** White water thrown up where a wave hits stone: round puffs, shaded low right, flying drops. */
function spray(c: Canvas, rng: Rng, x: number, y: number, size: number) {
  const puffs: [number, number, number][] = [];
  const n = Math.round(size * 1.3) + 2;
  for (let i = 0; i < n; i++) {
    const a = rng.range(-1.1, 1.1);
    const d = rng.range(0, size);
    puffs.push([x + Math.sin(a) * d * 1.3, y - Math.cos(a) * d * 0.8, Math.max(1, size * rng.range(0.26, 0.48) * (1 - d / (size * 1.7)))]);
  }
  for (const [px0, py0, r] of puffs) wEllipse(c, px0 + 0.6, py0 + 0.6, r, r * 0.85, FOAM[0]);
  for (const [px0, py0, r] of puffs) wEllipse(c, px0, py0, r * 0.85, r * 0.72, FOAM[2]);
  for (const [px0, py0, r] of puffs) if (r > 1.6) wEllipse(c, px0 - r * 0.3, py0 - r * 0.3, r * 0.42, r * 0.36, FOAM[3]);
  for (let i = 0; i < size; i++) px(c, x + rng.range(-size * 1.4, size * 1.4), y - size * rng.range(0.7, 1.5), FOAM[rng.chance(0.5) ? 2 : 1]);
}

/**
 * Barnacles crusting a sprite in clumps: each shell a lit cap with a dark mouth,
 * clustered around a few centres within `w` x `h` above `bottom`.
 */
function barnacles(s: Canvas, rng: Rng, cx: number, bottom: number, w: number, h: number, count: number) {
  const clumps = Array.from({ length: Math.max(2, Math.round(count / 9)) }, () => [cx + rng.range(-w / 2, w / 2), bottom - Math.pow(rng.float(), 1.5) * h] as const);
  for (let k = 0; k < count; k++) {
    const [ax, ay] = clumps[k % clumps.length];
    const x = Math.round(ax + rng.range(-3, 3));
    const y = Math.round(ay + rng.range(-2.5, 2.5));
    if (!s.get(x, y)[3] || !s.get(x + 1, y + 1)[3]) continue;
    s.set(x, y, BARNACLE[2]);
    s.set(x + 1, y, BARNACLE[1]);
    s.set(x, y + 1, BARNACLE[1]);
    s.set(x + 1, y + 1, BARNACLE[0]);
  }
}

/** Broken line of foam lapping along a waterline: dashes with a dimmer underside. */
function foamLine(c: Canvas, rng: Rng, x0: number, x1: number, y: number, dense = 0.8) {
  let x = Math.round(x0);
  while (x < x1) {
    const len = Math.min(Math.round(x1) - x, rng.int(2, Math.round(3 + dense * 8)));
    for (let k = 0; k < len; k++) {
      px(c, x + k, y, FOAM[k === 0 || k === len - 1 ? 1 : 2]);
      if (k > 0 && k < len - 1 && rng.chance(0.5)) px(c, x + k, y + 1, FOAM[1]);
    }
    if (len > 4 && rng.chance(0.4)) px(c, x + rng.int(1, len - 2), y - 1, FOAM[3]);
    x += len + rng.int(1, Math.round(1 + (1 - dense) * 8));
  }
}

/**
 * Keep a layer to a few ramps: stacked tints leave hundreds of near-duplicate
 * colours, so fold every colour used on fewer than `min` pixels into the
 * nearest common one, if that is within `maxDist` RGB units (accents stay).
 */
function snapRare(c: Canvas, min = 40, maxDist = 12) {
  const d = c.data;
  const key = (i: number) => (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
  const count = new Map<number, number>();
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]) count.set(key(i), (count.get(key(i)) ?? 0) + 1);
  const common = [...count].filter(([, n]) => n >= min).map(([k]) => k);
  const to = new Map<number, number>();
  for (const [k, n] of count) {
    if (n >= min) continue;
    let best = -1;
    let bestD = maxDist * maxDist + 1;
    for (const q of common) {
      const dr = (k >> 16) - (q >> 16);
      const dg = ((k >> 8) & 255) - ((q >> 8) & 255);
      const db = (k & 255) - (q & 255);
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestD) [bestD, best] = [dist, q];
    }
    if (best >= 0) to.set(k, best);
  }
  for (let i = 0; i < d.length; i += 4) {
    const q = d[i + 3] ? to.get(key(i)) : undefined;
    if (q === undefined) continue;
    d[i] = q >> 16;
    d[i + 1] = (q >> 8) & 255;
    d[i + 2] = q & 255;
  }
}

// ------------------------------------------------------------------- sky

function sky() {
  const c = layer();
  const rng = new Rng(SEED + 1);
  vGradient(c, 40, SEA_Y, cols('#29333f', '#313c49', '#3a4654', '#45525f', '#525f6b', '#636f79', '#7a868b', '#959f9f', '#b3bbb3', '#cfd4c5'));
  // the gap: pale light pooling around a veiled sun
  glow(c, SUN_X, SUN_Y + 10, 170, hex('#e8e7d0'), 0.55, 0.28);
  glow(c, SUN_X, SUN_Y + 3, 70, hex('#f3f1dc'), 0.75, 0.5);
  sunDisc(c, SUN_X, SUN_Y, 7, hex('#fbf8e6'), cols('#dcdec8', '#e7e8d3', '#f1f0dd'));
  // low cloud decks, drawn from the horizon up so each nearer deck overlaps the one beyond.
  // Each deck hangs in rounded lobes (dark rim, body, lit lower-left); toward the sun the
  // decks lift apart and step lighter, and the lowest one gets a silver lining.
  const decks: [number, number, number, number, string, string, string][] = [
    // base, lobe depth, lobes, lift at the sun, rim, body, light
    [58, 10, 7, 0, '#28313c', '#2f3945', '#3a4551'],
    [70, 9, 9, 3, '#2f3945', '#37424e', '#44505b'],
    [81, 7, 12, 8, '#37424e', '#414c58', '#505c66'],
    [91, 6, 15, 14, '#424d58', '#4d5964', '#5e6a72'],
    [100, 4, 20, 21, '#4f5a64', '#5b6770', '#6f7a80'],
  ];
  const pale = hex('#e9e8d2');
  const step = (x: number) => Math.round(nearSun(x, 80) * 3) / 3;
  for (let k = decks.length - 1; k >= 0; k--) {
    const [b0, dip, n, lift, sh, bo, li] = decks[k];
    const tone = (col: string, s: number) => mix(hex(col), pale, s * (0.1 + k * 0.07));
    const baseAt = (x: number) => b0 - Math.round(lift * nearSun(x, 100));
    for (let x = 0; x < W; x++) for (let y = 0; y <= baseAt(x); y++) c.set(x, y, tone(bo, step(x)));
    const xs = spread(new Rng(SEED + 2 + k), n, 0.42).sort((a, b) => a - b);
    const lobes = new Rng(SEED + 7 + k);
    xs.forEach((a, i) => {
      let b = xs[(i + 1) % n];
      if (b <= a) b += W;
      const cx = (a + b) / 2;
      const rx = (b - a) / 2 + 2;
      const ry = dip * lobes.range(0.5, 1.15);
      const by = baseAt(wrap(cx));
      const g = nearSun(wrap(cx), 85);
      const s = step(wrap(cx));
      for (let y = Math.floor(by - ry); y <= by + ry; y++)
        for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
          if (((x - cx) / rx) ** 2 + ((y - by) / ry) ** 2 > 1) continue;
          const inner = ((x + 1 - cx) / (rx - 1)) ** 2 + ((y + 1 - by) / (ry - 1)) ** 2 <= 1;
          const lit = ((x - (cx - rx * 0.3)) / (rx * 0.5)) ** 2 + ((y - (by - 1)) / Math.max(1, ry * 0.55)) ** 2 <= 1;
          px(c, x, y, tone(lit ? li : inner ? bo : sh, s));
        }
      if (k === decks.length - 1 && g > 0.12)
        for (let x = Math.floor(cx - rx) + 1; x < cx + rx - 1; x++) {
          const nx = (x - cx) / rx;
          px(c, x, Math.round(by + Math.sqrt(Math.max(0, 1 - nx * nx)) * ry), mix(tone(li, s), hex('#f3f2de'), Math.min(1, g * 1.2)));
        }
    });
  }
  for (const x of spread(rng, 18, 0.45)) {
    const y = rng.int(104, 131);
    wisp(c, x, y, Math.round(rng.int(26, 80) * (y > 120 ? 1.5 : 1)), rng.int(1, 3));
  }
  // the sea, from the hazy horizon to the darker water off the shore
  bands(c, SEA_Y, H, cols('#97a8a4', '#879a98', '#788c8c', '#6a8081', '#5d7476', '#51696c'), SEA_Y + 1, 172, 3);
  for (let y = SEA_Y; y < SEA_Y + 10; y++)
    for (let x = 0; x < W; x++) c.set(x, y, hazeMix(c.get(x, y), hex('#dfe2d2'), nearSun(x, 120) * (1 - (y - SEA_Y) / 10) * 0.75, x, y, 4));
  // swell: low wavelets, a lit crest over a shadowed trough, longer toward the shore
  for (let i = 0; i < 230; i++) {
    const t = Math.pow(rng.float(), 1.1);
    const y = SEA_Y + 3 + Math.round(t * (170 - SEA_Y - 3));
    const x = rng.int(0, W - 1);
    const len = Math.max(3, Math.round(lerp(5, 34, t) * rng.range(0.5, 1.2)));
    const lag = rng.int(1, 3);
    for (let k = 0; k < len; k++) {
      c.set(wrap(x + k), y, mix(c.get(wrap(x + k), y), hex('#bccac3'), 0.24));
      c.set(wrap(x + k + lag), y + 1, mix(c.get(wrap(x + k + lag), y + 1), hex('#364c52'), 0.22));
    }
  }
  // glitter path under the sun
  for (let y = SEA_Y + 1; y < 172; y++) {
    const t = (y - SEA_Y) / (172 - SEA_Y);
    if (t > 0.25 && (y - SEA_Y) % 2 === 1) continue;
    const half = lerp(22, 64, t);
    for (let k = 0; k < Math.round(lerp(7, 4, t)); k++) {
      const off = (rng.float() + rng.float() - 1) * half;
      const len = Math.max(1, Math.round(lerp(2, 9, t) * rng.range(0.4, 1)));
      const col = Math.abs(off) < half * 0.35 ? hex('#f2f1df') : hex('#c9d2c6');
      for (let j = 0; j < len; j++) px(c, SUN_X + off + j, y, col);
    }
  }
  // shafts of light falling through the gap onto the water
  for (const [x0, w, s] of [[SUN_X - 60, 14, 0.16], [SUN_X - 8, 22, 0.2], [SUN_X + 54, 12, 0.14], [SUN_X + 104, 18, 0.12]]) {
    for (let y = SUN_Y + 8; y < 176; y++) {
      const fade = clamp((y - SUN_Y - 8) / 16);
      for (let k = 0; k < w; k++) {
        const x = wrap(x0 + k + (y - SUN_Y) * 0.42);
        c.set(x, y, hazeMix(c.get(x, y), hex('#dde2d2'), s * fade * Math.sin((Math.PI * (k + 0.5)) / w), x, y, 6));
      }
    }
  }
  // gulls
  for (const [x, y] of [[318, 96], [334, 101], [472, 92], [212, 106]]) {
    for (const [dx, dy] of [[-2, 0], [-1, -1], [0, 0], [1, -1], [2, 0]]) px(c, x + dx, y + dy, hex('#3a4652'));
  }
  snapRare(c);
  return c;
}

// ------------------------------------------------------------------- far

function headland(c: Canvas) {
  const f = fbm1D(SEED + 11, W, 32, 3);
  const x0 = 600;
  const len = 300;
  const top = Array.from({ length: W }, (_, x) => {
    const u = (x - x0) / len;
    if (u < 0 || u > 1) return 999;
    const rise = Math.pow(clamp(u / 0.12), 0.7) * Math.pow(clamp((1 - u) / 0.05), 0.4);
    return Math.round(SEA_Y + 3 - rise * (7 + 15 * u + (f(x) - 0.5) * 8));
  });
  fillRidge(c, top, { light: FAR.lit, shade: FAR.shade, rim: FAR.rim, facet: 3, skew: 0.5, bottom: SEA_Y + 4, haze: { col: FAR_HAZE, from: SEA_Y - 12, to: SEA_Y + 4, max: 0.8 } });
  // a ruined keep and a broken wall along the clifftop
  const kx = x0 + Math.round(len * 0.78);
  const ky = top[kx];
  wRect(c, kx, ky - 11, 8, 12, FAR.body);
  wRect(c, kx, ky - 11, 2, 12, FAR.lit);
  wRect(c, kx + 6, ky - 11, 2, 12, FAR.shade);
  for (const i of [0, 3, 6]) wRect(c, kx + i, ky - 13, 2, 2, i === 6 ? FAR.shade : FAR.lit);
  wRect(c, kx + 3, ky - 7, 1, 3, FAR.dark);
  for (let x = x0 + Math.round(len * 0.42); x < x0 + Math.round(len * 0.62); x++) if (x % 9 < 6) wRect(c, x, top[x] - 2 - (x % 9 < 2 ? 1 : 0), 1, 2, x % 9 < 1 ? FAR.lit : FAR.body);
  for (let x = x0; x < x0 + len; x++) if ((x * 7) % 5 !== 0) px(c, x, SEA_Y + 3, FOAM[1]);
}

/** Small sea stack: a rock spire with foam at its foot. */
function stack(c: Canvas, x: number, base: number, w: number, h: number) {
  for (let j = 0; j <= h; j++) {
    const half = (w / 2) * Math.pow(1 - j / (h + 1), 0.6);
    for (let i = Math.round(-half); i <= Math.round(half); i++) px(c, x + i, base - j, i < 0 ? FAR.lit : FAR.shade);
  }
  for (let i = -Math.round(w / 2) - 2; i <= w / 2 + 2; i++) if ((i + x) % 3 !== 0) px(c, x + i, base, FOAM[1]);
}

function lighthouse() {
  const s = new Canvas(60, 66);
  const cx = 30;
  const base = 64;
  // rocky islet
  for (let i = -27; i <= 27; i++) {
    const u = i / 27;
    const hgt = Math.round(11 * Math.pow(Math.max(0, 1 - u * u), 0.7) + Math.sin(i * 0.9) * 1.2);
    for (let j = 0; j <= hgt; j++) {
      const lit = i - j * 0.6 < -3;
      s.set(cx + i, base - j, j === hgt && lit ? FAR.rim : lit ? FAR.lit : FAR.shade);
    }
  }
  // the tower, tapering, with masonry courses
  const foot = base - 9;
  const th = 38;
  for (let j = 0; j < th; j++) {
    const half = lerp(5.2, 3.6, j / th);
    const l = Math.round(cx - half);
    const r = Math.round(cx + half);
    for (let x = l; x <= r; x++) {
      const v = (x - l) / Math.max(1, r - l);
      let col = v < 0.3 ? FAR.lit : v < 0.72 ? FAR.body : FAR.shade;
      if (j % 6 === 5 && v > 0.15) col = mix(col, FAR.dark, 0.45);
      s.set(x, foot - j, col);
    }
  }
  // gallery ledge, then the shattered lantern room: wall stubs and two bent iron ribs
  const gy = foot - th + 3;
  for (let x = cx - 6; x <= cx + 6; x++) {
    s.set(x, gy, x < cx + 3 ? FAR.rim : FAR.lit);
    s.set(x, gy + 1, FAR.dark);
  }
  s.rect(cx - 4, gy - 3, 3, 3, FAR.lit).rect(cx + 2, gy - 1, 2, 1, FAR.shade);
  s.line(cx - 2, gy - 3, cx - 2, gy - 8, FAR.dark).line(cx - 2, gy - 8, cx, gy - 10, FAR.dark);
  s.line(cx + 2, gy - 1, cx + 2, gy - 5, FAR.dark).line(cx + 2, gy - 5, cx + 4, gy - 6, FAR.dark);
  for (const y of [foot - 12, foot - 24]) s.rect(cx - 1, y - 1, 1, 2, FAR.dark);
  return s.map((p, x, y) => (p[3] ? hazeMix(p, FAR_HAZE, clamp((y - (base - 16)) / 18) * 0.75, x, y) : p));
}

function sunkenTower() {
  const s = new Canvas(30, 34);
  const w = 13;
  const hgt = 24;
  const lean = 0.22;
  for (let j = 0; j < hgt; j++) {
    const off = Math.round(j * lean);
    for (let i = 0; i < w; i++) {
      const v = i / (w - 1);
      let col = v < 0.25 ? FAR.lit : v < 0.7 ? FAR.body : FAR.shade;
      if (j % 5 === 4) col = mix(col, FAR.dark, 0.4);
      s.set(4 + i + off, 33 - j, col);
    }
  }
  // broken crenellated crown
  const off = Math.round(hgt * lean);
  for (const [i, hh] of [[0, 3], [4, 2], [8, 3]] as const) s.rect(4 + i + off, 33 - hgt - hh + 1, 2, hh, i === 8 ? FAR.shade : FAR.lit);
  s.rect(4 + off + 1, 33 - hgt + 1, 11, 1, FAR.rim);
  // arched window
  s.rect(4 + Math.round(10 * lean) + 5, 33 - 15, 3, 5, FAR.dark);
  return s.map((p, x, y) => (p[3] ? hazeMix(p, FAR_HAZE, clamp((y - 18) / 16) * 0.75, x, y) : p));
}

function far() {
  const c = layer();
  const rng = new Rng(SEED + 10);
  headland(c);
  for (const [x, w, h] of [[40, 9, 6], [262, 6, 4], [560, 11, 8], [586, 5, 3], [930, 7, 5]]) stack(c, x, SEA_Y + 3, w, h);
  place(c, sunkenTower(), 470, SEA_Y + 4);
  foamLine(c, rng, 462, 486, SEA_Y + 4, 0.7);
  place(c, lighthouse(), 150, SEA_Y + 4);
  foamLine(c, rng, 122, 178, SEA_Y + 4, 0.7);
  return c;
}

// ------------------------------------------------------------------- mid

/** A sea wall standing in the surf: battlements, a collapsed breach, crumbled ends. Returns its top line. */
function seaWall(c: Canvas, rng: Rng, x0: number, len: number, hgt: number, wl: number, t: Col[]) {
  const f = fbm1D(SEED + 21 + x0, W, 9, 3);
  const gapAt = rng.range(0.35, 0.65);
  const gapW = rng.range(0.08, 0.14);
  const top: number[] = [];
  for (let i = 0; i < len; i++) {
    const u = i / (len - 1);
    let y = wl - hgt;
    if (Math.floor((i + 2) / 4) % 2 === 1) y += 2;
    const g = Math.abs(u - gapAt) / gapW;
    if (g < 1) y += Math.round((1 - g * g) * (hgt - 3) + f(x0 + i) * 3);
    const end = Math.min(i, len - 1 - i);
    if (end < 7) y += Math.round((7 - end) * 0.9 + f(x0 + i * 3) * 3);
    top.push(Math.min(wl, y));
  }
  for (let i = 0; i < len; i++) {
    for (let y = top[i]; y <= wl; y++) {
      const row = y - (wl - hgt);
      let col = t[2];
      if (row % 4 === 3 || (i + (Math.floor(row / 4) % 2) * 4) % 8 === 0) col = t[1];
      if (y === top[i]) col = t[4];
      else if (i > 0 && y < top[i - 1]) col = t[3];
      if (i < len - 1 && y < top[i + 1] && y > top[i]) col = t[0];
      if (wl - y < 3) col = mix(col, WEED[1], 0.35);
      px(c, x0 + i, y, col);
    }
  }
  return top;
}

/** Arcade of round arches standing in the water; `cut(x)` knocks rows off the top to ruin it. */
function arcade(t: Col[], n: number, open: number, pier: number, hgt: number, cut: (x: number) => number) {
  const pitch = open + pier;
  const w = n * pitch + pier;
  const s = new Canvas(w, hgt + 1);
  const r = open / 2;
  const crown = 5;
  const isOpen = (x: number, y: number) => {
    if (x < 0 || x >= w) return true;
    const pos = x % pitch;
    if (pos < pier || Math.floor(x / pitch) >= n) return false;
    const dx = pos - pier - (open - 1) / 2;
    return y >= crown + r - Math.sqrt(Math.max(0, r * r - dx * dx));
  };
  for (let x = 0; x < w; x++)
    for (let y = cut(x); y <= hgt; y++) {
      if (isOpen(x, y)) continue;
      let col = t[2];
      if (y < 4) col = y === 0 ? t[4] : y === 3 ? t[0] : t[2];
      else if (y === cut(x)) col = t[3];
      else if (isOpen(x, y + 1)) col = t[0];
      else if (isOpen(x + 1, y)) col = t[1];
      else if (isOpen(x - 1, y)) col = t[3];
      else if ((y - crown) % 6 === 5) col = t[1];
      if (hgt - y < 3) col = mix(col, WEED[1], 0.35);
      s.set(x, y, col);
    }
  return s;
}

/** Column sprite (anchor bottom-centre). t: [outline, dark, shade, body, lit, rim]. */
function columnSprite(rng: Rng, o: { w: number; h: number; t: Col[]; broken?: boolean; capital?: boolean; plinth?: boolean; flutes?: boolean; tide?: number; barnacles?: number; weed?: number; outline?: boolean }) {
  const { w, h, t } = o;
  const s = new Canvas(w + 8, h + 2);
  const x0 = 4;
  const bottom = h;
  const plinthH = o.plinth ? Math.max(2, Math.round(w / 4)) : 0;
  const capH = o.capital && !o.broken ? Math.max(3, Math.round(w / 3.2)) : 0;
  const slope = rng.range(0.25, 0.7) * (rng.chance(0.5) ? 1 : -1);
  const topAt = (i: number) => (o.broken ? Math.round(1 + Math.max(0, slope * (i - (slope > 0 ? 0 : w - 1))) + rng.int(0, 2)) : 1);
  const tops = Array.from({ length: w }, (_, i) => topAt(i) + capH);
  // shaft
  for (let i = 0; i < w; i++) {
    const u = (i + 0.5) / w;
    for (let y = tops[i]; y <= bottom - plinthH; y++) {
      let k = u < 0.2 ? 4 : u < 0.62 ? 3 : u < 0.86 ? 2 : 1;
      if (o.flutes && i % 3 === 2 && i > 0 && i < w - 1) k = Math.max(1, k - 1);
      if (o.broken && y === tops[i]) k = Math.min(5, k + 1);
      s.set(x0 + i, y, t[k]);
    }
  }
  // capital: echinus and abacus
  if (capH) {
    for (let y = 1; y < 1 + capH; y++) {
      const ext = y - 1 < capH - 2 ? 2 : 1;
      for (let i = -ext; i < w + ext; i++) {
        const u = (i + ext + 0.5) / (w + ext * 2);
        let col = u < 0.22 ? t[4] : u < 0.7 ? t[3] : t[2];
        if (y === 1) col = u < 0.75 ? t[5] : t[3];
        if (y === capH - 2) col = t[1];
        s.set(x0 + i, y, col);
      }
    }
  }
  // plinth
  for (let y = bottom - plinthH + 1; y <= bottom; y++)
    for (let i = -2; i < w + 2; i++) {
      const u = (i + 2.5) / (w + 4);
      let col = u < 0.2 ? t[4] : u < 0.7 ? t[3] : t[2];
      if (y === bottom - plinthH + 1) col = u < 0.8 ? t[5] : t[3];
      if (y === bottom) col = t[1];
      s.set(x0 + i, y, col);
    }
  // tide stain: algae over the lower part with a ragged upper edge and a few runs
  if (o.tide) {
    const line = Math.round(bottom - h * o.tide);
    for (let i = -2; i < w + 2; i++) {
      const edge = line + rng.int(-1, 1) - (rng.chance(0.18) ? rng.int(2, 5) : 0);
      for (let y = edge; y <= bottom; y++) {
        const p = s.get(x0 + i, y);
        if (p[3]) s.set(x0 + i, y, mix(p, WEED[1], y === edge ? 0.3 : 0.45));
      }
    }
  }
  // barnacle crust, in clumps on the lower shaft and the plinth
  if (o.barnacles) barnacles(s, rng, x0 + w / 2, bottom, w, h * 0.4, o.barnacles);
  // weed hanging from ledges and the broken top
  for (let k = 0; k < (o.weed ?? 0); k++) {
    const i = rng.int(-1, w);
    const from = capH ? capH : tops[Math.max(0, Math.min(w - 1, i))];
    const len = rng.int(2, Math.max(3, Math.round(h * 0.25)));
    for (let j = 0; j < len; j++) {
      const x = x0 + i + (j > len / 2 && k % 2 ? 1 : 0);
      if (s.get(x, from + j)[3] || j < 2) s.set(x, from + j, WEED[j < len - 1 ? 2 : 1]);
    }
  }
  if (o.outline) s.outline(t[0]);
  return s;
}

/** The crown of a drowned temple dome: ribbed, holed on one side, with a lantern on top. */
function dome(c: Canvas, x: number, wl: number, r: number, t: Col[]) {
  const rise = Math.round(r * 0.62);
  for (let y = wl - rise; y <= wl; y++) {
    const half = Math.sqrt(Math.max(0, 1 - ((wl + r * 0.38 - y) / r) ** 2)) * r;
    for (let i = Math.round(-half); i <= Math.round(half); i++) {
      const v = (i + half) / (2 * half || 1);
      let col = v < 0.3 ? t[3] : v < 0.68 ? t[2] : t[1];
      if (Math.round(i / (half || 1) * 4) !== Math.round((i + 1) / (half || 1) * 4)) col = t[1];
      if (y === Math.round(wl + r * 0.38 - Math.sqrt(Math.max(0, r * r - i * i)))) col = v < 0.65 ? t[4] : t[2];
      if (wl - y < 3) col = mix(col, WEED[1], 0.35);
      px(c, x + i, y, col);
    }
  }
  // a breach in the shell, and the lantern
  wEllipse(c, x + r * 0.42, wl - rise * 0.45, r * 0.2, rise * 0.22, t[0]);
  const top = wl - rise;
  wRect(c, x - 2, top - 5, 5, 5, t[2]);
  wRect(c, x - 2, top - 5, 1, 5, t[3]);
  wRect(c, x + 2, top - 5, 1, 5, t[1]);
  wRect(c, x - 3, top - 6, 7, 1, t[4]);
  px(c, x, top - 3, t[0]);
}

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  const wl = MID_WL;
  // breakers rolling in behind the ruins
  for (const x of spread(rng, 6, 0.45)) foamLine(c, rng, x, x + rng.int(18, 44), 149 + rng.int(-1, 1), 0.35);
  // walls, with waves breaking white against them
  for (const [x0, len, hgt] of [[18, 132, 13], [384, 92, 11], [764, 140, 12]]) {
    const top = seaWall(c, rng, x0, len, hgt, wl, MID);
    for (let k = 0; k < 2; k++) {
      const i = rng.int(10, len - 10);
      spray(c, rng, x0 + i, top[i] + 1, rng.int(4, 7));
    }
    foamLine(c, rng, x0 - 3, x0 + len + 3, wl, 0.85);
  }
  // drowned temple: an arcade, half fallen, and the crown of a dome
  const arc = arcade(MID, 3, 13, 5, 36, (x) => (x > 40 ? 9 + Math.round((x - 40) * 0.9) + (x % 3) : x > 30 ? 1 + (x % 2) : 0));
  place(c, arc, 236, wl);
  foamLine(c, rng, 204, 270, wl, 0.9);
  const arc2 = arcade(MID, 2, 12, 5, 30, (x) => (x < 8 ? 6 - Math.round(x * 0.5) + (x % 2) : 0));
  place(c, arc2, 616, wl);
  foamLine(c, rng, 596, 638, wl, 0.9);
  dome(c, 700, wl, 24, MID);
  foamLine(c, rng, 674, 726, wl, 0.9);
  // lone columns
  for (const [x, h, broken] of [[300, 38, false], [314, 22, true], [327, 30, true], [532, 42, false], [546, 17, true], [920, 34, true], [938, 24, true]] as const) {
    place(c, columnSprite(rng, { w: 6, h, t: [MID[0], MID[0], MID[1], MID[2], MID[3], MID[4]], broken, capital: !broken, tide: 0.18 }), x, wl);
    foamLine(c, rng, x - 5, x + 5, wl, 0.9);
  }
  // surf running in front of them
  for (const x of spread(rng, 7, 0.45)) foamLine(c, rng, x, x + rng.int(20, 50), 163 + rng.int(-1, 1), 0.5);
  return c;
}

// ------------------------------------------------------------------ near

/** Lay the 3px strake (lit edge, face, shadow seam) of a hull plank from x0 to x1. */
function strake(s: Canvas, x0: number, x1: number, y: number) {
  for (let x = x0; x < x1; x++) {
    s.set(x, y, WOOD[4]);
    s.set(x, y + 1, WOOD[3]);
    s.set(x, y + 2, WOOD[2]);
  }
  s.set(x1 - 1, y + 1, WOOD[2]);
  s.set(x1 - 1, y + 2, WOOD[1]);
}

/**
 * A wreck's bones in the surf, bow to the left: the broken lower hull, a row of
 * curved frames tallest amidships with the far side's frames behind them, the
 * stem post, and a snapped mast trailing a rag of sail.
 */
function wreck(rng: Rng) {
  const s = new Canvas(150, 84);
  const base = 82;
  // snapped mast leaning aft, a broken yard and a rag of sail
  const mast = (k: number) => [74 + k, base - 8, 100 + k, base - 74] as const;
  for (let k = 0; k < 3; k++) {
    const [x0, y0, x1, y1] = mast(k);
    s.line(x0, y0, x1, y1 + (k === 2 ? 3 : k === 1 ? 1 : 0), WOOD[k === 0 ? 4 : k === 1 ? 3 : 2]);
  }
  for (let k = 0; k < 2; k++) s.line(84, base - 52 + k, 116, base - 60 + k, WOOD[k ? 2 : 4]);
  for (let i = 0; i < 22; i++) {
    const x = 90 + i;
    const top = Math.round(base - 54 - i * 0.25) + 2;
    const len = Math.round((22 - i) * 0.9 + Math.sin(i * 1.7) * 2.5);
    for (let j = 0; j < len; j++) if ((i * 5 + j * 3) % 11 !== 0 || j < 2) s.set(x, top + j, j > len - 3 ? hex('#626a62') : i < 6 ? hex('#97a094') : hex('#7f887e'));
  }
  // far side: planking seen from inside, and its frames, both in shadow
  for (let x = 30; x < 128; x++) {
    const h = Math.round(16 + Math.sin(((x - 30) / 98) * Math.PI) * 10 + Math.sin(x * 0.7) * 1.5 - (x > 100 ? (x - 100) * 0.5 : 0));
    for (let y = base - h; y <= base; y++) s.set(x, y, (y - base + h) % 3 === 0 ? WOOD[0] : WOOD[1]);
  }
  const frames = 10;
  const foot = (i: number) => 26 + i * 10;
  const height = (i: number) => Math.round((22 + Math.sin(((i + 0.5) / frames) * Math.PI) * 30) * (i === 7 ? 0.6 : i === 3 ? 0.85 : 1));
  for (let i = 0; i < frames; i++) {
    const h = Math.round(height(i) * 0.86);
    for (let j = 0; j <= h; j++) {
      const v = j / h;
      const x = foot(i) + 5 - Math.round(3 * v * v);
      s.set(x, base - j, WOOD[2]);
      if (j < h - 1) s.set(x + 1, base - j, WOOD[1]);
    }
  }
  // near frames: 3px timbers rising from the bilge, curving aft, broken at the tips
  for (let i = 0; i < frames; i++) {
    const h = height(i);
    const bend = 4 + (i / frames) * 4;
    for (let j = 0; j <= h; j++) {
      const v = j / h;
      const x = foot(i) + Math.round(bend * v * v);
      const y = base - j;
      s.set(x - 1, y, WOOD[4]);
      s.set(x, y, WOOD[3]);
      if (v < 0.86 || (i + j) % 2 === 0) s.set(x + 1, y, WOOD[2]);
    }
  }
  // stem post sweeping up and forward at the bow
  for (let j = 0; j <= 60; j++) {
    const v = j / 60;
    const x = 22 - Math.round(Math.pow(v, 2.4) * 12);
    for (let k = 0; k < 4; k++) s.set(x + k, base - j, WOOD[k === 0 ? 4 : k === 3 ? 2 : 3]);
  }
  // what is left of the hull planking, ragged along the top
  for (const [row, x0, x1] of [[0, 18, 140], [1, 19, 124], [2, 21, 116], [3, 23, 86], [4, 25, 58], [5, 27, 41]] as const) {
    const y = base - 3 - row * 3;
    let x = x0;
    while (x < x1) {
      const len = rng.int(9, 26);
      strake(s, x, Math.min(x1, x + len), y);
      x += len + (row > 1 && rng.chance(0.35) ? rng.int(3, 8) : 0);
    }
  }
  // weed hanging off the timbers and a crust of barnacles low down
  for (let k = 0; k < 26; k++) {
    const x = rng.int(20, 136);
    const y0 = base - rng.int(3, 18);
    if (!s.get(x, y0)[3]) continue;
    const len = rng.int(2, 6);
    for (let j = 0; j < len; j++) s.set(x + (j > 2 ? 1 : 0), y0 + j, WEED[j < len - 1 ? 2 : 1]);
  }
  barnacles(s, rng, 80, base - 1, 110, 8, 40);
  s.outline(WOOD[0]);
  return s;
}

/** A fallen column drum lying on its side, end face toward the viewer's left. */
function drum(rng: Rng) {
  const s = new Canvas(30, 16);
  const t = NEAR;
  for (let x = 6; x < 27; x++)
    for (let y = 2; y < 14; y++) {
      const v = (y - 2) / 11;
      let col = v < 0.2 ? t[5] : v < 0.45 ? t[4] : v < 0.75 ? t[3] : t[2];
      if ((y - 2) % 3 === 2 && v > 0.15) col = t[Math.max(1, t.indexOf(col) - 1)];
      if (y === 13) col = t[1];
      s.set(x, y, col);
    }
  for (let y = 2; y < 14; y++)
    for (let x = 1; x < 12; x++) {
      const nx = (x - 6) / 5.2;
      const ny = (y - 7.5) / 5.6;
      const d = nx * nx + ny * ny;
      if (d > 1) continue;
      s.set(x, y, d > 0.62 ? t[2] : nx + ny < -0.3 ? t[4] : t[3]);
    }
  barnacles(s, rng, 16, 13, 22, 5, 14);
  for (let k = 0; k < 6; k++) {
    const x = rng.int(8, 26);
    for (let j = 0; j < rng.int(1, 3); j++) s.set(x, 12 + j, WEED[2]);
  }
  return s.outline(t[0]);
}

/** A lintel of two blocks under a cornice, cracked through, its corner broken off. */
function lintel(rng: Rng, w: number) {
  const s = new Canvas(w + 2, 14);
  const t = NEAR;
  const joint = Math.round(w * 0.42);
  const crack = Math.round(w * 0.7);
  for (let x = 1; x <= w; x++)
    for (let y = 1; y <= 11; y++) {
      const inset = y > 3 && (x < 3 || x > w - 2);
      if (inset) continue;
      if (x > w - 9 && y < 1 + Math.round((x - (w - 9)) * 0.7)) continue;
      let col = y === 1 ? t[5] : y < 3 ? t[4] : y === 3 ? t[1] : y === 11 ? t[1] : y < 6 ? t[4] : t[3];
      if (y > 3 && (x === joint || x === 3)) col = x === 3 ? t[4] : t[1];
      if (y > 3 && x === joint + 1) col = t[4];
      if (y > 3 && x > w - 6) col = t[2];
      s.set(x, y, col);
    }
  let cx = crack;
  for (let y = 1; y <= 11; y++) {
    s.set(cx, y, t[0]);
    if (rng.chance(0.45)) cx += rng.chance(0.5) ? 1 : -1;
  }
  return s.outline(t[0]);
}

/** A ship's anchor stuck in the shallows: ring, stock, shank, arms with flukes; rusted and crusted. */
function anchor(rng: Rng) {
  const s = new Canvas(40, 44);
  const IRON = cols('#151716', '#2b2f2c', '#41463f', '#5c6156');
  const RUST = cols('#5b3a29', '#7f5236');
  const T = [16, 7];
  const B = [24, 40];
  const L = Math.hypot(B[0] - T[0], B[1] - T[1]);
  const d = [(B[0] - T[0]) / L, (B[1] - T[1]) / L];
  const n = [-d[1], d[0]];
  const at = (u: number, side: number) => [T[0] + d[0] * u + n[0] * side, T[1] + d[1] * u + n[1] * side] as const;
  // stock: a bar across the top of the shank
  for (let k = -10; k <= 10; k++)
    for (let j = 0; j < 2; j++) {
      const [x, y] = at(4 + j, k);
      s.set(Math.round(x), Math.round(y), IRON[j ? 1 : 3]);
    }
  // shank
  for (let u = 0; u <= L; u += 0.5)
    for (let side = -1; side <= 1; side++) {
      const [x, y] = at(u, side);
      s.set(Math.round(x), Math.round(y), IRON[side < 0 ? 3 : side === 0 ? 2 : 1]);
    }
  // ring
  for (let a = 0; a < Math.PI * 2; a += 0.2) s.set(Math.round(T[0] - d[0] * 3 + Math.cos(a) * 2.6), Math.round(T[1] - d[1] * 3 + Math.sin(a) * 2.6), IRON[a > 2.4 && a < 5.4 ? 3 : 1]);
  // arms curving up from the crown, flukes at the tips
  for (let t = -1.35; t <= 1.35; t += 0.04) {
    const r = 11;
    for (let j = 0; j < 3; j++) {
      const x = B[0] + n[0] * Math.sin(t) * r - d[0] * (1 - Math.cos(t)) * r * 0.9 - d[0] * j;
      const y = B[1] + n[1] * Math.sin(t) * r - d[1] * (1 - Math.cos(t)) * r * 0.9 - d[1] * j;
      s.set(Math.round(x), Math.round(y), IRON[j === 2 ? 3 : j === 1 ? 2 : 1]);
    }
  }
  for (const side of [-1, 1]) {
    const t = 1.35 * side;
    const tx = B[0] + n[0] * Math.sin(t) * 11 - d[0] * (1 - Math.cos(t)) * 9.9;
    const ty = B[1] + n[1] * Math.sin(t) * 11 - d[1] * (1 - Math.cos(t)) * 9.9;
    s.rect(Math.round(tx) - 2, Math.round(ty) - 2, 4, 3, IRON[2]);
    s.rect(Math.round(tx) - 2, Math.round(ty) - 2, 4, 1, IRON[3]);
  }
  // rust blooms, barnacles low down, weed hanging off the stock
  for (let k = 0; k < 40; k++) {
    const x = rng.int(0, s.w - 1);
    const y = rng.int(0, s.h - 1);
    if (s.get(x, y)[3]) s.set(x, y, RUST[rng.int(0, 1)]);
  }
  barnacles(s, rng, 24, 40, 22, 9, 16);
  for (let k = -9; k <= 9; k += 3) {
    const [x, y] = at(6, k);
    for (let j = 0; j < rng.int(2, 6); j++) s.set(Math.round(x), Math.round(y) + j, WEED[j > 2 ? 1 : 2]);
  }
  return s.outline(IRON[0]);
}

/** A rock in the surf: spray thrown up behind it, a ring of wash at its foot. */
function surfRock(c: Canvas, rng: Rng, x: number, base: number, w: number, h: number) {
  spray(c, rng, x + rng.int(-w / 4, w / 4), base - h + 1, Math.round(w / 5) + 2);
  const r = boulder(rng, w, h, ROCK, hex('#151c1c'));
  barnacles(r, rng, r.w / 2, r.h - 3, w * 0.8, h * 0.4, Math.round(w / 2));
  place(c, r, x, base + 2);
  foamLine(c, rng, x - w / 2 - 4, x + w / 2 + 4, base - 1, 0.9);
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 1;
  // surf washing up along the shore
  for (const y of [161, 166]) for (const x of spread(rng, 8, 0.45)) foamLine(c, rng, x, x + rng.int(20, 56), y + rng.int(-1, 1), 0.5);
  for (const [x, w, h] of [[34, 30, 14], [572, 42, 19], [604, 20, 10], [902, 28, 13]]) surfRock(c, rng, x, base, w, h);
  place(c, anchor(rng), 262, base + 3);
  foamLine(c, rng, 246, 282, base - 1, 0.9);
  // barnacled columns: a tall one with its capital, a snapped one, a fallen drum
  const opts = { t: NEAR, flutes: true, plinth: true, tide: 0.35, outline: true };
  place(c, columnSprite(rng, { ...opts, w: 14, h: 74, capital: true, barnacles: 40, weed: 8 }), 122, base);
  place(c, columnSprite(rng, { ...opts, w: 13, h: 38, broken: true, barnacles: 26, weed: 5 }), 150, base);
  place(c, drum(rng), 180, base + 1);
  place(c, wreck(rng), 404, base + 1);
  // a temple gate: two columns under a cracked lintel draped with weed
  const gh = 58;
  place(c, columnSprite(rng, { ...opts, w: 12, h: gh, capital: true, barnacles: 30, weed: 4 }), 684, base);
  place(c, columnSprite(rng, { ...opts, w: 12, h: gh, capital: true, barnacles: 30, weed: 4 }), 736, base);
  const lt = lintel(rng, 84);
  place(c, lt, 710, base - gh - 1 + (lt.h - 13));
  const ly = base - gh;
  for (let x = 670; x < 752; x += rng.int(2, 4)) {
    const len = rng.int(1, 8);
    for (let j = 0; j < len; j++) px(c, x + (j > 3 ? 1 : 0), ly + j, WEED[j < len - 1 ? 2 : 1]);
  }
  place(c, columnSprite(rng, { ...opts, w: 13, h: 46, broken: true, barnacles: 30, weed: 5 }), 838, base);
  return c;
}

// ---------------------------------------------------------------- ground

function pool(c: Canvas, rng: Rng, x: number, y: number, rx: number, ry: number) {
  wEllipse(c, x, y, rx + 1, ry + 1, hex('#7c7f71'));
  wEllipse(c, x, y, rx, ry, hex('#68817f'));
  wEllipse(c, x - rx * 0.15, y - ry * 0.3, rx * 0.6, Math.max(1, ry * 0.45), hex('#819a96'));
  for (let k = 0; k < rx; k += rng.int(5, 9)) wRect(c, x - rx * 0.55 + k, y - (k % 3 === 0 ? 1 : 0), rng.int(1, 3), 1, hex('#d4ddd4'));
}

/** A patch of ripple marks: wavy ridges, shadowed on the far side and lit on the near side. */
function ripples(c: Canvas, x: number, y: number, rx: number, ry: number, amt: number) {
  const gap = y < 200 ? 3 : y < 280 ? 4 : 5;
  for (let yy = Math.floor(y - ry); yy <= y + ry; yy++) {
    if (yy % gap !== 0) continue;
    for (let xx = Math.floor(x - rx); xx <= x + rx; xx++) {
      const nx = (xx - x) / rx;
      const ny = (yy - y) / ry;
      if (nx * nx + ny * ny > 1 || yy <= HORIZON + 6 || yy >= H - 1) continue;
      const wy = yy + Math.round(Math.sin(xx * 0.42 + yy * 1.3) * 0.7);
      const a = amt * (1 - nx * nx * 0.6);
      c.set(wrap(xx), wy, mix(c.get(wrap(xx), wy), hex('#7f7a68'), a));
      c.set(wrap(xx), wy + 1, mix(c.get(wrap(xx), wy + 1), hex('#c7c1a9'), a));
    }
  }
}

const STAR = ['...a...', '...a...', 'aaabaaa', '..aba..', '.aa.aa.', '.a...a.'];

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  groundBase(c, {
    seed: SEED + 41,
    ramp: cols('#8c8e81', '#a29e89', '#a8a28b', '#a39d87', '#9b957f'),
    blotch: { light: hex('#b4ae97'), dark: hex('#8f8a76'), count: 110, amount: 0.24 },
  });
  // the water's edge: a sheet of shallow water with a scalloped line of foam
  const f = fbm1D(SEED + 42, W, 14, 3);
  const g = fbm1D(SEED + 43, W, 60, 2);
  const edge = Array.from({ length: W }, (_, x) => HORIZON + 2 + Math.round(f(x) * 5 + g(x) * 2));
  for (let x = 0; x < W; x++) {
    for (let y = HORIZON; y <= edge[x] + 2; y++) {
      let col = y < edge[x] - 1 ? hex('#6f8987') : hex('#839b96');
      if (y === edge[x]) col = FOAM[2];
      if (y === edge[x] + 1) col = hex('#cfd8d0');
      if (y === edge[x] + 2) col = hex('#7d8174');
      c.set(x, y, col);
    }
  }
  // wet sand just above the tide mirrors the pale sky in long streaks
  for (let x = 0; x < W; x++) for (let y = edge[x] + 3; y < 190; y++) c.set(x, y, hazeMix(c.get(x, y), hex('#7a7f74'), clamp((190 - y) / 14) * 0.5, x, y, 3));
  scatter(rng, 110, HORIZON + 7, HORIZON + 22, (x, y) => {
    const len = rng.int(5, 22);
    for (let k = 0; k < len; k++) c.set(wrap(x + k), y, mix(c.get(wrap(x + k), y), hex('#c3cbc2'), k === 0 || k === len - 1 ? 0.25 : 0.5));
  });
  // ripple marks: clear in the wet sand and the foreground, faint where units stand
  for (let i = 0; i < 16; i++) ripples(c, rng.int(0, W - 1), rng.int(184, 198), rng.int(16, 40), rng.int(3, 6), 0.32);
  for (let i = 0; i < 13; i++) ripples(c, rng.int(0, W - 1), rng.int(212, 292), rng.int(18, 36), rng.int(4, 8), 0.16);
  // lugworm casts: little coils of sand
  scatter(rng, 34, 196, H - 4, (x, y) => {
    for (const [dx, dy, k] of [[0, 0, 0], [1, 0, 1], [2, -1, 0], [1, -1, 1], [-1, 1, 1], [0, 1, 0]] as const)
      c.set(wrap(x + dx), y + dy, mix(c.get(wrap(x + dx), y + dy), hex(k ? '#c5bfa8' : '#867f6b'), 0.5));
  });
  for (let i = 0; i < 8; i++) ripples(c, rng.int(0, W - 1), rng.int(306, 316), rng.int(24, 46), rng.int(4, 6), 0.28);
  blotches(c, rng, 30, hex('#958f7b'), hex('#918b77'), 0.3, () => true, 200, 300);
  const pools: [number, number, number, number][] = [
    [80, 186, 24, 3], [312, 189, 16, 2], [566, 185, 28, 3], [800, 190, 20, 2],
    [432, 244, 9, 2], [706, 278, 11, 2], [176, 266, 7, 1],
    [252, 315, 44, 5], [626, 316, 58, 6], [906, 313, 28, 4],
  ];
  for (const p of pools) pool(c, rng, ...p);
  // starfish stranded in the shallows
  for (const [x, y] of [[560, 184], [640, 312], [96, 301]]) place(c, stampCanvas(STAR, { a: hex('#b9765a'), b: hex('#dd9c78') }), x, y);
  // rocks crusted with barnacles at the water's edge and in the foreground
  for (const [x, y, w, h] of [[200, 188, 9, 5], [470, 186, 7, 4], [712, 190, 11, 6], [890, 185, 6, 3], [380, 314, 16, 8], [770, 312, 12, 6]] as const) {
    const r = boulder(rng, w, h, ROCK.map((col) => mix(col, hex('#8d917f'), 0.25)), hex('#2a3230'));
    barnacles(r, rng, r.w / 2, r.h - 3, w, h * 0.6, Math.round(w * 0.8));
    place(c, r, x, y + 1);
    for (let k = 0; k < w / 3; k++) for (let j = 0; j < rng.int(1, 3); j++) px(c, x + rng.int(-w / 2, w / 2), y - j, WEED[2]);
  }
  // shells, pebbles, strands of weed and driftwood
  scatter(rng, 50, HORIZON + 10, H - 3, (x, y, d) => {
    const tone = rng.pick(cols('#e7e0cf', '#e3cfc2', '#d9d2bd'));
    px(c, x, y, tone);
    if (d > 0.4) px(c, x + 1, y, mix(tone, hex('#8f8672'), 0.5));
    if (d > 0.7 && rng.chance(0.5)) px(c, x, y - 1, tone);
  });
  scatter(rng, 60, HORIZON + 8, H - 3, (x, y, d) => {
    px(c, x, y, hex('#c6c7ba'));
    px(c, x + 1, y, hex('#6f736c'));
    if (d > 0.6 && rng.chance(0.4)) {
      px(c, x, y + 1, hex('#8a8d84'));
      px(c, x + 1, y + 1, hex('#5d615b'));
    }
  });
  const strand = (x: number, y: number, len: number) => {
    for (let k = 0; k < len; k++) px(c, x + k, y + Math.round(Math.sin(k * 0.9 + x) * 0.8), WEED[k % 4 === 3 ? 3 : 2]);
  };
  scatter(rng, 26, HORIZON + 8, HORIZON + 28, (x, y) => strand(x, y, rng.int(3, 8)));
  scatter(rng, 14, 200, 300, (x, y) => strand(x, y, rng.int(2, 5)));
  scatter(rng, 30, 306, H - 2, (x, y) => strand(x, y, rng.int(4, 10)));
  for (const [x, y, len] of [[140, 196, 12], [520, 301, 15], [860, 232, 9]] as const) {
    wRect(c, x, y, len, 1, hex('#9b8b74'));
    wRect(c, x + 1, y + 1, len, 1, hex('#665a4b'));
    px(c, x + len, y - 1, hex('#9b8b74'));
  }
  for (let x = 0; x < W; x++) if ((x * 5 + Math.floor(x / 7) * 3) % 5 === 0) px(c, x, HORIZON - 1, FOAM[2]);
  snapRare(c);
  return c;
}

// ------------------------------------------------------------------ fore

const KELP = cols('#0d1410', '#16211a', '#203024', '#2f412d', '#435638');

/** A heap of washed-up kelp: tapered blades piled at shallow angles, lit along their upper edges, with a few floats. */
function kelpHeap(c: Canvas, rng: Rng, x: number, w: number, h: number) {
  wEllipse(c, x, H + 1, w / 2, h * 0.75, KELP[1]);
  const blades = Array.from({ length: Math.round(w / 2.5) }, () => ({
    cx: x + rng.range(-w / 2, w / 2),
    cy: H + 1 - Math.pow(rng.float(), 0.7) * h,
    len: Math.round(rng.range(9, 19)),
    a: rng.range(-0.5, 0.5),
    bend: rng.range(-0.05, 0.05),
  })).sort((p, q) => p.cy - q.cy);
  for (const b of blades) {
    for (let k = -b.len / 2; k <= b.len / 2; k++) {
      const u = (k + b.len / 2) / b.len;
      const th = Math.max(1, Math.round(3.4 * Math.sin(Math.PI * u)));
      const bx = Math.round(b.cx + Math.cos(b.a) * k);
      const by = Math.round(b.cy + Math.sin(b.a) * k + b.bend * k * k);
      for (let j = 0; j < th; j++) px(c, bx, by + j, KELP[j === 0 ? (u < 0.5 ? 4 : 3) : j === th - 1 ? 0 : 2]);
    }
    if (rng.chance(0.3)) {
      const fx = Math.round(b.cx + Math.cos(b.a) * b.len * 0.3);
      const fy = Math.round(b.cy + Math.sin(b.a) * b.len * 0.3) - 1;
      wRect(c, fx, fy, 2, 2, KELP[3]);
      px(c, fx, fy, KELP[4]);
    }
  }
}

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const dark = cols('#121918', '#1c2625', '#293634', '#3a4a45');
  // dark barnacled rocks, kelp piled against their feet
  for (const x of spread(rng, 5, 0.4)) {
    const w = rng.int(26, 46);
    const h = rng.int(11, 19);
    const r = boulder(rng, w, h, dark, hex('#090e0e'));
    barnacles(r, rng, r.w / 2, r.h - 3, w * 0.8, h * 0.5, Math.round(w / 3));
    place(c, r, x, H + 1);
    kelpHeap(c, rng, x + (rng.chance(0.5) ? 1 : -1) * w * 0.45, rng.int(18, 28), rng.int(6, 9));
  }
  // loose heaps washed up on the sand
  for (const x of spread(rng, 4, 0.4, 100)) kelpHeap(c, rng, x, rng.int(22, 38), rng.int(7, 11));
  return c;
}

export const coast: Theme = {
  id: 'coast',
  name: 'Sunken Coast',
  ambient: '#e8f2f0',
  shadow: '#3f4a47',
  // Rain off the sea. (A fog bank draws hard-edged boxes when scattered over the field.)
  particles: 'ambient/rain',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
