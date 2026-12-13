/**
 * Panel 3, "raiders": dusk over the rift-lands. Six Raiders stand on a ridge
 * in silhouette, rim-lit by the sun going down behind the broken Gate far
 * away. Below them the valley falls away in misty folds, split by a long scar
 * of rift-light; rocks drift above it and shard crystals burn on its floor.
 */
import {
  type Col,
  type Panel,
  Canvas,
  H,
  RIFT,
  Rng,
  TEAL,
  W,
  alpha,
  bands,
  centreOn,
  clamp,
  cloud,
  cols,
  crystals,
  fbm1D,
  glowAt,
  hash,
  hex,
  layer,
  lerp,
  mix,
  paintSky,
  shadeMass,
  smooth,
} from './kit.ts';
import { SKY as DUSK } from '../title/far.ts';
import { BODY, FAR, Fig, NEAR, lightFigures, paintFlag } from './figures.ts';

const SEED = 9300;
/** Where the far valley meets the sky. */
const HORIZON = 150;
/** The sun setting into a pass (back layer). */
const SUN = { x: 377, y: HORIZON - 13, r: 15 };
/** Back-layer x as seen on the mid layer half way through the slide. */
const toMid = (x: number) => x + Math.round(centreOn('mid') - centreOn('back'));
/** The broken Gate on the far horizon (mid layer), sliding across the sun as the panel moves. */
const GATE_MID = { x: toMid(SUN.x) - 2, y: HORIZON - 10, R: 15, r: 10 };

const WHITE: Col = [255, 255, 255, 255];

/* ------------------------------------------------------------------ back */

function back(): Canvas {
  const c = layer();
  paintSky(c, DUSK, (x, y) => {
    const dx = (x - SUN.x) / 190;
    return Math.pow(clamp((y + 40) / (HORIZON + 40)), 1.85) * (0.84 + 0.18 * Math.exp(-dx * dx));
  });
  // The sun, low and swollen, half sunk behind the far hills.
  for (let y = -SUN.r; y <= SUN.r; y++)
    for (let x = -SUN.r; x <= SUN.r; x++) {
      const d = Math.hypot(x, y);
      if (d <= SUN.r) c.set(SUN.x + x, SUN.y + y, d > SUN.r - 1.2 ? hex('#ffe19a') : hex('#fff4cc'));
    }
  // Clouds: heavy banks up high lit from below, sun-struck streaks low down.
  const rng = new Rng(SEED + 1);
  const dark = cols('#221b50', '#32275f', '#6c3670', '#b9545f');
  const high = cols('#2c2159', '#45296a', '#993f6c', '#e27a52');
  const mid = cols('#93416e', '#c95a62', '#f29650', '#ffc56a');
  const low = cols('#d0625e', '#f08a50', '#ffc46a', '#ffe9a6');
  const spots: [number, number, number, number][] = [
    [70, 24, 200, 14],
    [330, 12, 260, 16],
    [520, 38, 160, 11],
    [210, 66, 170, 7],
    [470, 82, 150, 6],
    [90, 104, 110, 3.5],
    [300, 118, 130, 3],
    [470, 128, 100, 2.4],
  ];
  for (const [x, y, w, h] of spots) cloud(c, x, y, w * rng.range(0.9, 1.1), h, rng, y < 40 ? dark : y < 80 ? high : y < 115 ? mid : low);
  // Far ranges, sinking into a pass where the sun goes down.
  const ranges = [
    { seed: SEED + 2, base: HORIZON + 1, amp: 34, cells: 6, body: '#a55470', lit: '#e88a6a', haze: '#f0a070' },
    { seed: SEED + 3, base: HORIZON + 2, amp: 20, cells: 10, body: '#7b4074', lit: '#c06470', haze: '#b85a70' },
  ];
  for (const r of ranges) {
    const f = fbm1D(r.seed, W, r.cells, 5);
    const pass = (x: number) => 1 - 0.85 * Math.exp(-(((x - SUN.x) / 70) ** 2));
    const top = Array.from({ length: W }, (_, x) => Math.round(r.base - r.amp * (0.25 + 0.75 * Math.pow(f(x), 1.3)) * pass(x)));
    for (let x = 0; x < W; x++)
      for (let y = top[x]; y < H; y++) {
        const ridge = y === top[x] || (y === top[x] + 1 && top[x + 1] > top[x]);
        const fade = clamp((y - top[x]) / 14);
        c.set(x, y, ridge ? hex(r.lit) : bands([hex(r.body), hex(r.haze)], fade * 0.6, x, y, 3));
      }
  }
  return c;
}

/* ------------------------------------------------------------------- mid */

/** Folds of the valley, far to near: a dark crest lit toward the sun, mist pooling below it. */
const FOLDS = [
  { y: 1, amp: 6, cells: 7, dark: '#a2507a', mist: '#c86a76', rim: '#ffc080' },
  { y: 9, amp: 10, cells: 6, dark: '#7a4279', mist: '#a2587a', rim: '#f39a6c' },
  { y: 22, amp: 14, cells: 5, dark: '#52306f', mist: '#7c4678', rim: '#d27a6a' },
  { y: 42, amp: 18, cells: 4, dark: '#36225f', mist: '#56326f', rim: '#aa5e6a' },
  { y: 74, amp: 22, cells: 4, dark: '#22163f', mist: '#352258', rim: '#7c4566' },
];

/** The sun's x on the mid layer, mid-slide. */
const SUN_MID = toMid(SUN.x);

/**
 * The scar's centre line: straight runs between kinks, like a crack, from the
 * Gate's foot toward the viewer; the kinks spread wider the nearer they come.
 */
const SCAR = (() => {
  const rng = new Rng(SEED + 20);
  const pts: [number, number][] = [[GATE_MID.x, HORIZON + 1]];
  let y = HORIZON + 1;
  while (y < H + 8) {
    const s = clamp((y - HORIZON) / (H - HORIZON));
    y += 2 + s * 14 + rng.range(0, 2 + s * 8);
    const sNew = clamp((y - HORIZON) / (H - HORIZON));
    pts.push([lerp(GATE_MID.x, 482, Math.pow(sNew, 1.15)) + Math.sin(sNew * 7.5) * sNew * 14 + rng.range(-1, 1) * (1 + sNew * 9), y]);
  }
  return pts;
})();
function scarAt(y: number): number {
  for (let i = 1; i < SCAR.length; i++) {
    const [x0, y0] = SCAR[i - 1];
    const [x1, y1] = SCAR[i];
    if (y <= y1) return lerp(x0, x1, clamp((y - y0) / (y1 - y0)));
  }
  return SCAR[SCAR.length - 1][0];
}
const scarWidth = (y: number) => 0.5 + Math.pow(clamp((y - HORIZON) / (H - HORIZON)), 1.3) * 9;

function valley(c: Canvas) {
  FOLDS.forEach((f, k) => {
    const n = fbm1D(SEED + 30 + k, W, f.cells, 4);
    const m = fbm1D(SEED + 40 + k, W, 14, 2);
    const base = HORIZON + f.y;
    const next = k + 1 < FOLDS.length ? HORIZON + FOLDS[k + 1].y : H;
    const dark = hex(f.dark);
    const rim = hex(f.rim);
    for (let x = 0; x < W; x++) {
      // Each fold dips where the scar cuts through it.
      const cut = Math.exp(-(((x - scarAt(base + 6)) / (18 + k * 16)) ** 2));
      const top = Math.round(base - f.amp * Math.pow(n(x), 1.2) + cut * (2 + k * 2));
      const glare = Math.exp(-(((x - SUN_MID) / (90 + k * 30)) ** 2));
      const mist = 0.55 + m(x) * 0.6;
      for (let y = top; y < H; y++) {
        const t = clamp((y - top) / Math.max(4, next - top + 8));
        let col = bands([dark, hex(f.mist)], Math.pow(t, 1.3) * mist, x, y, 3);
        if (y === top) col = bands([mix(dark, rim, 0.35), rim], 0.15 + glare, x, y, 3);
        c.set(x, y, col);
      }
    }
  });
  for (const [x, foot, w, h, k] of [
    [472, HORIZON + 26, 9, 40, 2],
    [492, HORIZON + 30, 6, 26, 3],
    [438, HORIZON + 12, 6, 17, 1],
    [418, HORIZON + 8, 4, 10, 1],
    [28, HORIZON + 26, 8, 30, 2],
    [52, HORIZON + 14, 5, 15, 1],
  ] as const)
    spire(c, x, foot, w, h, k);
}

/** A rock spire standing out of the mist, tapering to a ragged crown, its edge toward the sun lit. */
function spire(c: Canvas, x: number, foot: number, w: number, h: number, k: number) {
  const f = FOLDS[k];
  const n = fbm1D(SEED + x, 512, 18, 3);
  const toSun = x < SUN_MID ? 1 : -1;
  const lean = (n(7) - 0.5) * 0.3;
  for (let y = foot - h - 2; y < foot + 4; y++) {
    const t = clamp((y - (foot - h)) / h);
    const cx = x + lean * (foot - y);
    const half = w * (0.3 + 0.7 * t) * 0.5 + (n(y * 5) - 0.5) * 1.6 + Math.max(0, t - 0.85) * w * 2;
    const crown = Math.round(foot - h + (n(Math.round(cx) * 9) - 0.5) * 4);
    for (let px = Math.round(cx - half); px <= Math.round(cx + half); px++) {
      const top = crown + Math.round(Math.abs(px - cx) * 0.8 + (hash(px, 3, x) > 0.6 ? 1 : 0));
      if (y < top) continue;
      let col = bands([hex(f.dark), hex(f.mist)], Math.pow(clamp((y - top) / (h + 4)), 1.6) * 0.9, px, y, 3);
      if (y === top) col = hex(f.rim);
      else if (px === Math.round(cx + toSun * half) && t < 0.85) col = mix(hex(f.dark), hex(f.rim), 0.7);
      c.set(px, y, col);
    }
  }
}

/** The broken Gate against the sun: a dark ring missing its upper right, rift-light inside. */
function farGate(c: Canvas) {
  const g = GATE_MID;
  const missing = (a: number) => a > -58 && a < -8;
  for (let y = g.y - g.R; y <= g.y + g.R; y++)
    for (let x = g.x - g.R; x <= g.x + g.R; x++) {
      const d = Math.hypot(x - g.x, y - g.y);
      const a = (Math.atan2(y - g.y, x - g.x) * 180) / Math.PI;
      if (d > g.R || d < g.r || missing(a)) continue;
      const block = Math.floor((a + 180) / 22) % 2 === 0;
      let col = d > g.R - 1.1 ? hex('#ffd890') : d < g.r + 1 ? TEAL[1] : block ? hex('#3c2660') : hex('#45296a');
      if (missing(a - 6) || missing(a + 6)) col = hex('#ffb070');
      c.set(x, y, col);
    }
  for (const [bx, by] of [
    [g.x + 15, g.y - 15],
    [g.x + 20, g.y - 9],
  ])
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) c.set(bx + i, by + j, i === 2 || j === 0 ? hex('#ffd890') : hex('#3c2660'));
  for (let y = g.y - g.r + 1; y < g.y + g.r - 1; y++) {
    const x = g.x + (Math.floor((y + 2) / 3) % 2 === 0 ? 0 : 1);
    c.set(x, y, Math.abs(y - g.y) < 4 ? WHITE : TEAL[2]);
    c.set(x - 1, y, alpha(TEAL[1], 160));
  }
}

/** The scar: a glowing split, hair-thin by the Gate, a crack of light at our feet. */
function scar(c: Canvas) {
  const n = fbm1D(SEED + 22, 512, 60, 2);
  for (let y = HORIZON + 1; y < H; y++) {
    const x = scarAt(y);
    const w = scarWidth(y);
    // Light spilling across the floor either side.
    const spill = Math.ceil(w * 2.4 + 3);
    for (let i = -spill; i <= spill; i++) {
      const px = Math.round(x + i);
      const d = Math.abs(i) / spill;
      if (d <= 1) c.set(px, y, mix(c.get(px, y), d < 0.45 ? RIFT[1] : RIFT[0], d < 0.45 ? 0.34 : 0.2));
    }
    // Ragged lips, light welling up between them, a white seam where it is widest.
    const l = Math.round(x - w / 2 + (n(y * 3) - 0.5) * (1 + w * 0.6));
    const r = Math.max(l, Math.round(x + w / 2 + (n(y * 3 + 300) - 0.5) * (1 + w * 0.6)));
    for (let px = l; px <= r; px++) {
      const k = r === l ? 0 : Math.abs((px - l) / (r - l) - 0.5) * 2;
      let col = k > 0.75 ? RIFT[2] : k > 0.3 ? TEAL[1] : TEAL[2];
      if (k <= 0.3 && w > 5 && hash(px, y, 9) > 0.55) col = TEAL[3];
      if (w < 2.2) col = hash(px, y, 5) > 0.5 ? TEAL[1] : TEAL[2];
      c.set(px, y, col);
    }
    if (w > 3) c.set(l - 1, y, hex('#1a1030'));
  }
  // Side cracks forking off the scar.
  const rng = new Rng(SEED + 21);
  for (const y0 of [162, 175, 192, 210, 232, 250]) {
    let x = scarAt(y0);
    let y = y0;
    const dir = rng.chance(0.5) ? -1 : 1;
    const len = rng.int(5, 10) + (y0 - HORIZON) * 0.22;
    let ax = dir * rng.range(0.6, 1);
    for (let i = 0; i < len; i++) {
      if (i % 4 === 3) ax = dir * rng.range(0.4, 1.2);
      x += ax;
      y += rng.range(0.1, 0.7);
      c.set(x, y, i < len * 0.4 ? TEAL[1] : RIFT[1]);
    }
  }
}

/** A small pine in silhouette, rim-lit on the side toward the sun. */
function pine(c: Canvas, x: number, foot: number, h: number) {
  const toSun = x < SUN_MID ? 1 : -1;
  for (let j = 0; j < h; j++) {
    const half = Math.max(0, Math.round(j * 0.34) - (j % 3 === 2 ? 1 : 0));
    for (let k = -half; k <= half; k++) c.set(x + k, foot - h + j, k === toSun * half && j > 1 ? hex('#ff9a5a') : hex('#1a1230'));
  }
}

/** A rock adrift over the valley: a slab of land with a grassy top, rock hanging below in points. */
function floater(c: Canvas, x: number, top: number, w: number, depth: number, seed: number, lights: [number, number, number][]) {
  const rng = new Rng(seed);
  const n = fbm1D(seed, 512, 40, 3);
  const spikes: [number, number, number][] = [[rng.range(-0.15, 0.15), 1, rng.range(0.28, 0.36)]];
  for (let i = 0; i < 3; i++) spikes.push([rng.range(-0.6, 0.6), rng.range(0.55, 0.8), rng.range(0.12, 0.22)]);
  const zig = fbm1D(seed + 1, 512, 70, 2);
  const mask = layer();
  const under: number[] = [];
  for (let px = Math.round(x - w / 2); px <= x + w / 2; px++) {
    const u = (px - x) / (w / 2);
    const t = Math.round(top + Math.abs(u) ** 3 * 2.5 + (n(px * 3) - 0.5) * 1.4);
    let d = 0.16 * Math.sqrt(Math.max(0, 1 - u ** 2)) + 0.62 * Math.pow(Math.max(0, 1 - Math.abs(u) ** 1.5), 1.2) * (0.75 + 0.5 * zig(px * 5));
    for (const [cu, h, hw] of spikes) d = Math.max(d, h * Math.max(0, 1 - Math.abs(u - cu) / hw));
    const b = Math.round(top + 2 + depth * d + (n(px * 9 + 70) - 0.5) * 2.4);
    for (let py = t; py <= b; py++) mask.set(px, py, WHITE);
    under[px] = b;
  }
  // Backlit: dark, a warm rim toward the sun, violet light from the scar below.
  shadeMass(c, mask, cols('#1e1534', '#2a1c44', '#45285a', '#9a4a5e', '#ff9a5a'), (px, py) => [SUN_MID - px, (SUN.y - py) * 0.6], 5, seed, 0.1);
  for (let py = 0; py < H; py++)
    for (let px = Math.round(x - w / 2); px <= x + w / 2; px++) {
      if (!mask.get(px, py)[3]) continue;
      if (!mask.get(px, py + 1)[3]) c.set(px, py, RIFT[1]);
      else if (!mask.get(px, py + 2)[3]) c.set(px, py, mix(c.get(px, py), RIFT[1], 0.45));
      else if (!mask.get(px, py + 3)[3] && hash(px, py, seed) > 0.5) c.set(px, py, mix(c.get(px, py), RIFT[0], 0.5));
      if ((py - top + Math.round(n(px) * 3)) % 5 === 0 && mask.get(px, py - 1)[3] && mask.get(px, py + 2)[3] && hash(px, py, 3) > 0.3)
        c.set(px, py, mix(c.get(px, py), hex('#0e0a1c'), 0.45));
      if (!mask.get(px, py - 1)[3]) {
        const lit = clamp(1 - Math.abs(px - (SUN_MID < x ? x - w / 2 : x + w / 2)) / (w * 0.6));
        c.set(px, py, hash(px, 0, seed) < lit ? hex('#ffc070') : hash(px, 1, seed) > 0.5 ? hex('#6a3450') : hex('#3a2248'));
      }
    }
  const surface = (px: number) => {
    let py = top - 4;
    while (py < top + 6 && !mask.get(px, py)[3]) py++;
    return py;
  };
  for (let px = Math.round(x - w / 2 + 2); px < x + w / 2 - 2; px++)
    if (hash(px, 1, seed) > 0.72) {
      const py = surface(px);
      c.set(px, py - 1, hex('#3a2248'));
      if (hash(px, 2, seed) > 0.5) c.set(px, py - 2, hex('#ffb070'));
    }
  for (let i = 0; i < Math.floor(w / 20); i++) {
    const px = Math.round(x + rng.range(-w * 0.32, w * 0.32));
    pine(c, px, surface(px), rng.int(7, 12));
  }
  for (let k = 0; k < Math.round(w / 6); k++) {
    const px = Math.round(x + rng.range(-w * 0.4, w * 0.4));
    const len = rng.int(2, 3 + Math.round(depth * 0.2));
    for (let j = 1; j <= len; j++) c.set(px + (j > len * 0.6 && hash(px, j, 7) > 0.5 ? 1 : 0), under[px] + j, j === len ? RIFT[1] : hex('#24163a'));
  }
  for (let k = 0; k < Math.max(1, Math.round(w / 18)); k++) {
    const px = Math.round(x + rng.range(-w * 0.3, w * 0.3));
    const s = rng.int(3, 3 + Math.round(depth * 0.12));
    const [tx, ty] = crystals(c, px, under[px], s, seed + k, true);
    lights.push([tx, ty, s]);
  }
}

function mid(): { mid: Canvas; lights: [number, number, number][] } {
  const c = layer();
  const lights: [number, number, number][] = [];
  farGate(c);
  valley(c);
  scar(c);
  // Crystals burning along the scar and out on the floor.
  const spots: [number, number, number][] = [
    [172, -1, 4],
    [190, 1, 6],
    [210, -1, 9],
    [232, 1, 11],
    [254, -1, 14],
  ];
  spots.forEach(([y, side, s], i) => {
    const x = Math.round(scarAt(y) + side * (scarWidth(y) * 1.3 + s * 0.8));
    const [tx, ty] = crystals(c, x, y, s, SEED + 40 + i);
    lights.push([Math.round((x + tx) / 2), Math.round((y + ty) / 2), s]);
  });
  for (const [x, y, s] of [
    [408, 200, 7],
    [518, 222, 10],
  ]) {
    const [tx, ty] = crystals(c, x, y, s, SEED + x);
    lights.push([Math.round((x + tx) / 2), Math.round((y + ty) / 2), s]);
  }
  floater(c, 458, 48, 78, 50, SEED + 50, lights);
  floater(c, 86, 38, 44, 26, SEED + 51, lights);
  floater(c, 402, 96, 24, 15, SEED + 52, lights);
  floater(c, 444, 122, 12, 8, SEED + 53, lights);
  floater(c, 320, 108, 10, 6, SEED + 54, lights);
  return { mid: c, lights };
}

/* ----------------------------------------------------------------- front */

const RIM = { hot: hex('#ffe6a8'), warm: hex('#ff9a52'), dim: hex('#9a4656'), cool: hex('#2e2450') };
const ROCK = cols('#120c1c', '#1a1228', '#241834', '#3a2440');
const CLIFF = 356;

/** The ridge: a dark spine of rock, a level shelf the Raiders stand on, a cliff into the valley. */
function ridge(c: Canvas): (x: number) => number {
  const n = fbm1D(SEED + 41, W, 22, 3);
  const top = (x: number) => Math.round(195 - 24 * smooth((112 - x) / 112) + (n(x) - 0.5) * 3 + 90 * smooth((x - CLIFF) / 12));
  for (let x = 0; x < W; x++)
    for (let y = top(x); y < H; y++) {
      const d = y - top(x);
      let col = bands(ROCK, 0.66 - d / 40, x, y, 3);
      if (d === 0) col = top(x + 1) > top(x) && x < CLIFF - 4 ? RIM.warm : RIM.dim;
      c.set(x, y, col);
    }
  // The cliff face takes the last of the sun square on.
  for (let y = 0; y < H; y++)
    for (let x = CLIFF - 16; x < CLIFF + 14; x++) {
      if (!c.get(x, y)[3] || c.get(x + 1, y)[3]) continue;
      for (let k = 0; k < 4; k++) {
        if (!c.get(x - k, y)[3]) break;
        const strata = (y + Math.round(n(x) * 4)) % 6 === 0;
        c.set(x - k, y, k === 0 ? RIM.warm : k === 1 ? (strata ? hex('#5a2a44') : hex('#b04e4e')) : k === 2 ? hex('#5a2a44') : hex('#2c1a36'));
      }
    }
  // Boulders, and the rock at the edge the archer has a foot on.
  const rocks: [number, number, number, number][] = [
    [345, top(345), 13, 8],
    [86, top(86), 18, 7],
    [270, top(270), 8, 3],
    [180, top(180), 6, 2],
  ];
  for (const [x, base, w, h] of rocks)
    for (let j = 0; j < h + 1; j++)
      for (let i = 0; i < w; i++) {
        const u = (i + 0.5) / w - 0.5;
        const v = (j + 0.5) / (h + 1);
        if (u * u * 4 + (v - 1) ** 2 > 1 + (hash(i, j, x) - 0.5) * 0.25) continue;
        const px = Math.round(x - w / 2 + i);
        const py = base - h + j;
        const edgeR = u * u * 4 + (v - 1) ** 2 > 0.7 && u > 0;
        c.set(px, py, j === 0 || (j === 1 && u > 0) ? RIM.hot : edgeR ? RIM.warm : u > 0.2 ? ROCK[3] : ROCK[1]);
      }
  // Grass along the shelf, blades rim-lit.
  for (let x = 4; x < CLIFF - 2; x++) {
    if (hash(x, 9, SEED) < 0.55) continue;
    const y = top(x);
    const h = 1 + Math.floor(hash(x, 10, SEED) * 4);
    for (let j = 1; j <= h; j++) c.set(x + (j === h && hash(x, 11, SEED) > 0.5 ? 1 : 0), y - j, j === h ? RIM.warm : ROCK[1]);
  }
  return top;
}

/* Figures seen from behind as they look out over the valley: dx right, dy up from the feet. */

function legs(f: Fig, hip: number, spread: number, w: number) {
  for (const s of [-1, 1]) {
    f.limb([s * spread * 0.55, hip], [s * spread * 0.85, hip * 0.5], w, w * 0.8, BODY);
    f.limb([s * spread * 0.85, hip * 0.5], [s * spread, 3], w * 0.8, w * 0.64, BODY);
    f.oval(s * (spread + 0.5), 1.5, w * 0.55, 1.8, BODY);
  }
}

function dwarf(f: Fig) {
  f.limb([11, -1], [11, 40], 2, 2, BODY);
  f.poly([[11, 41], [16, 45], [18, 39], [16, 33], [11, 36]], BODY);
  f.poly([[11, 41], [7, 44], [5, 39], [7, 34], [11, 36]], BODY);
  legs(f, 15, 4, 6.4);
  f.poly([[-8, 14], [8, 14], [9, 24], [8, 31], [-8, 31], [-9, 24]], BODY);
  f.limb([7, 30], [10, 24], 4, 3.4, BODY).oval(11, 23, 2.2, 2, BODY);
  f.limb([-8, 30], [-11, 22], 4, 3.6, BODY).oval(-11, 20, 2.2, 2, BODY);
  f.poly([[-4, 35], [-9, 33], [-13, 29], [-8, 31]], BODY);
  f.poly([[-7, 32], [7, 32], [8, 20], [6, 16], [-6, 16], [-8, 20]], NEAR);
  f.limb([-10, 33], [10, 33], 4.4, 4.4, NEAR);
  f.oval(0, 38, 4.4, 4.6, NEAR).limb([0, 42], [0, 46], 1.6, 1, NEAR);
}

function giant(f: Fig) {
  // The hammer stood on its head at his side, his hand on the end of the haft.
  f.poly([[13, 0], [33, 0], [33, 13], [13, 13]], BODY);
  f.poly([[11, 2], [13, 2], [13, 11], [11, 11]], BODY).poly([[33, 2], [35, 2], [35, 11], [33, 11]], BODY);
  f.line([13, 4], [33, 4], FAR).line([13, 9], [33, 9], FAR);
  f.limb([23, 13], [23, 44], 3.6, 3, BODY).oval(23, 45, 2.2, 1.6, BODY);
  legs(f, 34, 7, 8.6);
  f.limb([-15, 56], [-18, 45], 7, 6, BODY).limb([-18, 45], [-18, 35], 6, 5, BODY).oval(-18, 33, 3.4, 3.2, BODY);
  f.limb([15, 56], [20, 48], 7, 6, BODY).limb([20, 48], [22, 42], 6, 5, BODY).oval(23, 42, 3.4, 3, BODY);
  f.poly([[-12, 38], [12, 38], [13, 26], [10, 28], [7, 25], [3, 28], [0, 25], [-3, 28], [-7, 25], [-10, 28], [-13, 26]], NEAR);
  f.poly([[-8, 37], [8, 37], [12, 44], [16, 53], [14, 60], [-14, 60], [-16, 53], [-12, 44]], BODY);
  // A fur mantle over the shoulders, ragged at its edge.
  f.poly([[-17, 60], [-16, 52], [-13, 49], [-9, 51], [-5, 48], [0, 50], [5, 48], [9, 51], [13, 49], [16, 52], [17, 60], [10, 64], [-10, 64]], NEAR);
  f.oval(0, 67, 4.6, 5.2, NEAR);
  for (const s of [-1, 1]) f.limb([s * 4, 68], [s * 9, 71], 3, 2.4, NEAR).limb([s * 9, 71], [s * 10, 76], 2.4, 1.4, NEAR).dot(s * 9, 77, NEAR);
}

function bearer(f: Fig) {
  legs(f, 30, 4, 5.2);
  f.limb([12, -1], [12, 126], 2.6, 2.6, BODY);
  f.limb([7, 48], [11, 43], 3.6, 3, BODY).limb([11, 43], [12, 52], 3, 2.8, BODY);
  // The cloak, thrown out to the left by the wind.
  f.poly(
    [
      [-8, 49],
      [-5, 51],
      [5, 51],
      [8, 49],
      [10, 40],
      [11, 26],
      [11, 13],
      [7, 14],
      [3, 11],
      [-1, 13],
      [-5, 10],
      [-10, 12],
      [-15, 9],
      [-21, 11],
      [-27, 13],
      [-22, 17],
      [-18, 25],
      [-14, 35],
      [-10, 44],
    ],
    NEAR,
  );
  f.oval(0, 56, 3.8, 4.4, NEAR);
  f.poly([[-2, 60], [-7, 59], [-11, 57], [-7, 55], [-3, 53]], NEAR);
}

function knight(f: Fig) {
  legs(f, 31, 4.5, 5.6);
  f.limb([13, 1], [13, 26], 2.4, 2, BODY).line([10, 26], [16, 26], BODY).limb([13, 26], [13, 30], 1.6, 1.6, BODY);
  f.limb([8, 47], [12, 39], 4, 3.4, BODY).limb([12, 39], [13, 31], 3.4, 3, BODY);
  f.limb([-8, 47], [-11, 38], 4, 3.4, BODY).limb([-11, 38], [-11, 30], 3.4, 3, BODY);
  f.poly([[-8, 34], [8, 34], [9, 26], [-9, 26]], BODY);
  f.poly([[-6, 33], [6, 33], [8, 44], [6, 50], [-6, 50], [-8, 44]], BODY);
  // Kite shield slung on his back, round pauldrons, the helm's plume blown back.
  f.poly([[-7, 48], [7, 48], [7, 38], [0, 23], [-7, 38]], NEAR);
  f.oval(-8, 48, 4.6, 3.6, NEAR).oval(8, 48, 4.6, 3.6, NEAR);
  f.limb([0, 50], [0, 53], 3.6, 3.6, BODY).oval(0, 56, 4.2, 4.8, NEAR).poly([[-4, 56], [4, 56], [4, 60], [-4, 60]], NEAR);
  f.poly([[1, 60], [0, 64], [-4, 67], [-10, 67], [-16, 64], [-20, 59], [-14, 61], [-9, 61], [-5, 59]], NEAR);
}

function mage(f: Fig) {
  f.limb([13, -1], [13, 78], 2, 2, BODY);
  f.line([13, 78], [11, 82], BODY).line([13, 78], [15, 82], BODY);
  f.poly([[6, 47], [11, 42], [14, 46], [12, 49], [8, 46]], BODY);
  f.poly([[-7, 47], [-11, 38], [-14, 30], [-9, 30], [-7, 38]], BODY);
  f.poly([[-2, 50], [-9, 47], [-16, 46], [-22, 43], [-15, 43], [-9, 45], [-3, 47]], FAR);
  f.poly([[-6, 49], [6, 49], [8, 38], [10, 20], [12, 4], [10, 0], [-6, 0], [-12, 1], [-18, 3], [-14, 6], [-11, 18], [-9, 34], [-8, 42]], NEAR);
  f.oval(0, 53, 3.6, 3.8, NEAR);
  f.poly([[-10, 56], [10, 56], [9, 58], [-9, 58]], NEAR);
  f.poly([[-5, 57], [5, 57], [3, 64], [0, 70], [-5, 74], [-10, 73], [-5, 69], [-3, 64]], NEAR);
}

function archer(f: Fig) {
  for (let k = -21; k <= 21; k++) {
    const bx = -12 - 3.4 * (1 - (k / 21) ** 2) + (Math.abs(k) > 18 ? 1 : 0);
    f.dot(bx, 33 + k, BODY).dot(bx - 1, 33 + k, BODY);
  }
  f.line([-10, 13], [-10, 53], FAR);
  f.limb([-7, 47], [-10, 39], 3.4, 3, BODY).limb([-10, 39], [-13, 33], 3, 2.6, BODY);
  f.limb([-3, 30], [-4, 16], 5.2, 4.2, BODY).limb([-4, 16], [-4, 3], 4.2, 3.4, BODY).oval(-4.5, 1.5, 2.8, 1.8, BODY);
  f.limb([3, 30], [9, 22], 5.2, 4.4, BODY).limb([9, 22], [11, 10], 4.4, 3.6, BODY).oval(12, 9, 3, 1.8, BODY);
  f.poly([[-6, 29], [6, 29], [8, 40], [7, 48], [-7, 48], [-8, 40]], BODY);
  f.limb([7, 47], [10, 36], 3.4, 3, BODY).limb([10, 36], [10, 25], 3, 2.6, BODY);
  f.poly([[-7, 49], [6, 49], [8, 40], [6, 34], [2, 36], [-2, 33], [-7, 35], [-12, 33], [-17, 34], [-12, 38], [-9, 44]], BODY);
  f.limb([-3, 33], [5, 52], 3.6, 3.6, NEAR);
  for (const k of [-1, 0, 1]) f.line([4 + k, 52], [6 + k * 2, 57], NEAR);
  f.oval(1, 54, 4, 4.6, NEAR).poly([[-3, 57], [-2, 60], [-6, 61], [-9, 58], [-6, 55]], NEAR);
}

function front(): Canvas {
  const c = layer();
  const top = ridge(c);
  const t = layer();
  dwarf(new Fig(t, 112, top(112)));
  giant(new Fig(t, 152, top(152)));
  const b = new Fig(t, 206, top(206));
  bearer(b);
  knight(new Fig(t, 250, top(250)));
  const m = new Fig(t, 292, top(292));
  mage(m);
  archer(new Fig(t, 333, top(333)));
  lightFigures(t, [0.8, -0.6], RIM);
  // The banner, backlit so the red burns through, a gold finial on the pole.
  const [px, py] = b.at(12, 126);
  paintFlag(t, px - 1, py + 3, {
    len: 46,
    h: 22,
    dir: -1,
    amp: 3,
    wave: 19,
    phase: 0.5,
    droop: 2,
    cloth: cols('#4e1230', '#7a1e3a', '#a62e46', '#e2584c'),
    gold: cols('#8f6a34', '#d9a648', '#ffd87a'),
    tear: [TEAL[2], WHITE],
  });
  t.set(px, py - 1, hex('#ffd87a'));
  t.set(px, py - 2, hex('#ffd87a'));
  t.set(px, py - 3, hex('#d9a648'));
  // The mage's shard burns at the head of the staff.
  const [cx, cy] = m.at(13, 81);
  for (let j = -7; j <= 7; j++)
    for (let i = -7; i <= 7; i++) {
      const d = Math.hypot(i, j * 1.1);
      if (d > 7 || t.get(cx + i, cy + j)[3]) continue;
      t.set(cx + i, cy + j, alpha(TEAL[1], d < 3 ? 130 : d < 5 ? 70 : 34));
    }
  for (const [i, j, col] of [
    [0, -2, TEAL[2]],
    [0, -1, TEAL[3]],
    [0, 0, WHITE],
    [0, 1, TEAL[2]],
    [-1, 0, TEAL[1]],
    [1, 0, TEAL[1]],
  ] as [number, number, Col][])
    t.set(cx + i, cy + j, col);
  c.blit(t, 0, 0);
  return c;
}

/* ------------------------------------------------------------------ glow */

function glow(lights: [number, number, number][]): Canvas {
  const c = layer();
  glowAt(c, toMid(SUN.x), SUN.y + 4, 230, 80, hex('#ff9a50'), [0, 0, 12, 22, 34, 48], 1.25);
  glowAt(c, toMid(SUN.x), SUN.y, 40, 34, hex('#fff0c0'), [0, 30, 60, 90], 1.2);
  for (const [x, y, s] of lights) glowAt(c, x, y, 6 + s * 2.4, 5 + s * 2, TEAL[1], [0, 22, 40, 64], 1.2);
  for (let y = HORIZON + 2; y < H; y += 3) {
    const w = scarWidth(y);
    glowAt(c, scarAt(y), y, 6 + w * 3.2, 3 + w * 0.9, RIFT[1], [0, 18, 32], 1.1);
  }
  return c;
}

export default function raiders(): Panel {
  const m = mid();
  return { back: back(), mid: m.mid, front: front(), glow: glow(m.lights) };
}
