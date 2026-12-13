/**
 * Panel 2, "shatter": the same Gate at night, breaking. The ring is flung apart
 * round a white-hot tear, shards streak down across a storm lit from within,
 * and the land under it rips open in cracks of light. Framed like "gate" so
 * the two read as before and after.
 */
import {
  type Col,
  type Panel,
  Canvas,
  H,
  Rng,
  W,
  alpha,
  bands,
  blobs,
  clamp,
  cols,
  fbm1D,
  glowAt,
  hash,
  hex,
  layer,
  limb,
  mix,
  paintSky,
  shadeMass,
  smooth,
} from './kit.ts';
import { BACK_SHIFT, GATE, HORIZON, VP, depthAt, roadHalf } from './gate.ts';
import { type Piece, type RingLook, paintPieces } from './ring.ts';

const SEED = 9200;
const CORE = { x: GATE.x, y: GATE.y };

const SKY = cols('#030312', '#05041a', '#08061f', '#0c0926', '#120c30', '#1a103c', '#24144a', '#30185a', '#401e6c');
const STONE = cols('#0c0818', '#140e24', '#1e1632', '#2a1f44', '#3c2d5e');
/** Rift light, dark -> white-hot. */
const LIGHT = cols('#3a1c78', '#7a3ff0', '#b07cff', '#e6d0ff', '#ffffff');
const TEAL = cols('#1e5a78', '#2ea0b0', '#6ff0e6', '#d8fff8');
const INK = hex('#06040e');
/** Storm cloud, unlit -> lit by the flash. */
const STORM = cols('#08061c', '#0f0b28', '#171036', '#22164a', '#3a2470', '#6446ac', '#a080e4', '#e6d8ff');

/** The big runs of the ring: angles, how far they fly, how much they turn. */
const RUNS: [number, number, number, number][] = [
  [148, -152, 9, -0.05],
  [-146, -112, 22, -0.16],
  [-104, -76, 30, 0.1],
  [-68, -40, 26, 0.22],
  [-32, 8, 14, 0.07],
  [16, 58, 5, 0.03],
  [66, 114, 2, 0],
  [122, 142, 8, -0.08],
];

/* ------------------------------------------------------------------ back */

/** A storm bank: lumpy on top, flatter below, lit by the flash where it faces it. */
function bank(list: [number, number, number][], rng: Rng, x: number, y: number, w: number, h: number) {
  const n = Math.max(3, Math.round(w / (h * 0.7)));
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const env = 0.45 + 0.55 * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * u)), 0.6);
    list.push([x - w / 2 + u * w + rng.range(-4, 4), y - env * h * rng.range(0, 0.35), h * env * rng.range(0.7, 1.1)]);
  }
}

function back(): Canvas {
  const c = layer();
  const core = { x: CORE.x - BACK_SHIFT, y: CORE.y };
  paintSky(c, SKY, (x, y) => {
    const dx = (x - core.x) / 150;
    const dy = (y - core.y) / 110;
    return Math.pow(clamp(y / HORIZON), 1.4) * 0.45 + Math.exp(-(dx * dx + dy * dy)) * 0.6;
  });
  // Storm banks in tiers, leaving an eye of open sky round the Gate.
  const rng = new Rng(SEED + 1);
  const puffs: [number, number, number][] = [];
  const tiers: [number, number, number, number][] = [
    [60, 6, 260, 30],
    [300, -4, 280, 30],
    [500, 8, 200, 28],
    [30, 54, 170, 20],
    [470, 50, 190, 20],
    [130, 84, 150, 14],
    [400, 86, 150, 14],
    [20, 112, 120, 10],
    [500, 110, 120, 10],
    [120, 134, 140, 6],
    [400, 132, 150, 6],
  ];
  for (const [x, y, w, h] of tiers) bank(puffs, rng, x, y, w, h);
  const kept = puffs.filter(([x, y, r]) => Math.hypot((x - core.x) / 1.3, y - core.y) > GATE.R + 14 + r * 0.6);
  const mass = blobs(kept, 0.6, SEED + 2);
  shadeMass(
    c,
    mass,
    STORM,
    (x, y) => [core.x - x, core.y - y],
    18,
    SEED + 3,
    0.1,
    (x, y) => clamp(1.1 - Math.hypot((x - core.x) / 1.5, y - core.y) / 200),
  );
  // Dark ranges, rimmed with violet where they face the light.
  const f = fbm1D(SEED + 4, W, 7, 5);
  const top = Array.from({ length: W }, (_, x) => Math.round(HORIZON - 2 - 30 * (0.2 + 0.8 * Math.pow(f(x), 1.3)) * (1 - 0.8 * Math.exp(-(((x - core.x) / 80) ** 2)))));
  for (let x = 0; x < W; x++) {
    const toCore = x < core.x ? 1 : -1;
    for (let y = top[x]; y < H; y++) {
      const lit = y - top[x] < 2 && top[Math.max(0, Math.min(W - 1, x + toCore * 3))] > y;
      c.set(x, y, lit ? hex('#6a3aa8') : y - top[x] < 1 ? hex('#2e1d52') : bands(cols('#1a1234', '#140e2a'), (y - top[x]) / 20, x, y, 3));
    }
  }
  return c;
}

/* ------------------------------------------------------------------- mid */

type Pt = [number, number, number];

/** A fissure: a jagged walk that opens wider toward the viewer and pinches shut at its end. */
function fissure(rng: Rng, x: number, y: number, angle: number, len: number, open = 1): Pt[] {
  const out: Pt[] = [];
  let a = angle;
  let run = 0;
  for (let i = 0; i < len && y < H + 4; i++) {
    if (run-- <= 0) {
      a = angle + rng.range(-0.6, 0.6);
      run = rng.int(3, 7);
    }
    x += Math.cos(a);
    y += Math.sin(a) * 0.75;
    const u = i / len;
    const env = Math.pow(Math.sin(Math.PI * clamp(0.15 + u * 0.85)), 0.6);
    out.push([x, y, (0.4 + depthAt(Math.max(HORIZON + 1, y)) * 2.2) * env * open]);
  }
  return out;
}

/** Tear fissures into opaque ground: light bleeding round them, a dark near lip, a hot core where they gape. */
function tearOpen(c: Canvas, cracks: Pt[][]) {
  const halo = new Map<number, number>();
  for (const pts of cracks)
    for (const [x, y, w] of pts) {
      const r = Math.ceil(w * 3 + 3);
      for (let j = -r; j <= r; j++)
        for (let i = -r; i <= r; i++) {
          const d = Math.hypot(i, j * 1.6) / (w * 3 + 3);
          const k = Math.round(y + j) * W + Math.round(x + i);
          if (d < 1 && d < (halo.get(k) ?? 9)) halo.set(k, d);
        }
    }
  for (const [k, d] of halo) {
    const x = k % W;
    const y = (k - x) / W;
    const here = c.get(x, y);
    if (here[3] < 255) continue;
    c.set(x, y, mix(here, d < 0.5 ? LIGHT[1] : LIGHT[0], d < 0.5 ? 0.42 : 0.24));
  }
  for (const pts of cracks)
    for (const [x, y, w] of pts) {
      const half = Math.max(0.5, w / 2);
      for (let i = Math.round(-half); i <= Math.round(half); i++) {
        const px = Math.round(x + i);
        const py = Math.round(y);
        if (!c.inside(px, py) || c.get(px, py)[3] < 255) continue;
        const k = Math.abs(i) / half;
        c.set(px, py, w < 1.2 ? LIGHT[2] : k > 0.8 ? LIGHT[1] : k > 0.45 || w < 2.4 ? LIGHT[3] : LIGHT[4]);
        // The near lip of the crack, in shadow.
        if (w > 1.4 && c.get(px, py + 1)[3] === 255) c.set(px, py + 1, mix(c.get(px, py + 1), INK, 0.6));
      }
    }
}

/** The plain under the Gate and the causeway, dark now, cracking. */
function ground(c: Canvas, rng: Rng, impacts: [number, number][]) {
  const G = cols('#2e1c4e', '#22163e', '#181030', '#120c24', '#0c081a');
  const n = fbm1D(SEED + 11, W, 16, 3);
  for (let y = HORIZON; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = (y - HORIZON) / (H - HORIZON);
      const lit = Math.exp(-(((x - VP.x) / (60 + d * 200)) ** 2)) * (1 - d) * 0.5;
      c.set(x, y, bands(G, Math.pow(d, 0.7) - lit + (n(x + y * 5) - 0.5) * 0.15, x, y, 3));
    }
  const DECK = cols('#1a1230', '#2a1e48', '#4a3470', '#8a64b0');
  for (let y = HORIZON + 1; y < H; y++) {
    const half = roadHalf(y);
    for (let x = Math.round(VP.x - half); x <= Math.round(VP.x + half); x++) {
      const u = Math.abs(x - VP.x) / half;
      const d = (y - HORIZON) / (H - HORIZON);
      c.set(x, y, u > 0.92 ? DECK[0] : bands(DECK, (1 - d) * 0.9 + (1 - u) * 0.2 - 0.2, x, y, 3));
    }
  }
  for (let k = 0; k < 40; k++) {
    const y = Math.round(VP.y + 700 / (k + 5));
    if (y <= VP.y + 2 || y >= H) continue;
    for (let x = Math.round(VP.x - roadHalf(y)) + 1; x < VP.x + roadHalf(y); x++) c.set(x, y, mix(c.get(x, y), INK, 0.4));
  }
  // Lantern posts thrown down.
  for (const [y, side, lean] of [
    [176, -1, -0.6],
    [190, 1, 0.9],
    [206, -1, 0.3],
    [166, 1, -0.4],
  ] as const) {
    const s = depthAt(y);
    const x = Math.round(VP.x + side * (roadHalf(y) + 2));
    limb(c, x, y, x + lean * s * 14, y - s * 12 * (1 - Math.abs(lean) * 0.5), Math.max(1, s * 2), Math.max(1, s * 1.6), INK);
  }
  // Cracks out from the Gate's foot toward us, and round every fallen shard.
  const cracks: Pt[][] = [];
  for (const [dx, a, len] of [
    [-30, 2.35, 150],
    [-8, 1.85, 170],
    [10, 1.2, 170],
    [34, 0.8, 140],
  ] as const)
    cracks.push(fissure(rng, VP.x + dx, HORIZON + 2, a, len));
  for (const [x, y] of impacts) for (let k = 0; k < 2; k++) cracks.push(fissure(rng, x, y, k * Math.PI + rng.range(-0.6, 0.6), rng.int(10, 18), 0.6));
  tearOpen(c, cracks);
}

/** The plinth, split down the middle, its halves sagging apart. */
function plinth(c: Canvas) {
  const { x, R } = GATE;
  let bottom = HORIZON;
  for (const [half, h, drop] of [
    [R + 26, 4, 0],
    [R + 17, 4, 1],
    [R + 9, 4, 2],
  ]) {
    for (let j = 0; j < h; j++)
      for (let i = -half; i <= half; i++) {
        const side = i < -2 ? -1 : i > 2 ? 1 : 0;
        if (side === 0) continue;
        let col = j === 0 ? hex('#8a64c0') : j === 1 ? STONE[3] : STONE[1];
        if (Math.abs(i) >= half - 1) col = STONE[0];
        else if (j > 1 && (i + half + h * 3) % 9 === 0) col = STONE[0];
        c.set(x + i + side * drop, bottom - h + 1 + j + (side > 0 ? drop : 0), col);
      }
    bottom -= h;
  }
  for (let y = HORIZON - 12; y <= HORIZON; y++) for (let i = -2; i <= 2; i++) c.set(x + i, y, Math.abs(i) < 1 ? LIGHT[4] : LIGHT[2]);
}

const RING_LOOK: RingLook = {
  stone: STONE,
  seam: INK,
  outer: (a) => (a < -30 && a > -150 ? hex('#3c2a66') : null),
  inner: [LIGHT[3], LIGHT[2]],
  glyph: hex('#9a6cff'),
  broken: LIGHT[2],
};

const midAngle = (a0: number, a1: number) => ((a0 + (a1 < a0 ? a1 + 360 : a1)) / 2) * (Math.PI / 180);

/** Loose blocks are dark all round: the light catches only their inner edge. */
const LOOSE_LOOK: RingLook = { ...RING_LOOK, broken: STONE[2] };

const flung = (a0: number, a1: number, dist: number, rot: number): Piece => {
  const m = midAngle(a0, a1);
  return { a0, a1, dx: Math.cos(m) * dist, dy: Math.sin(m) * dist, rot };
};

/** The ring's big runs, pushed out a little. */
const runs = () => RUNS.map(([a0, a1, dist, rot]) => flung(a0, a1, dist, rot));

/** Single blocks flung far, tumbling. */
function blocks(): Piece[] {
  const out: Piece[] = [];
  const rng = new Rng(SEED + 21);
  for (const [a, span, dist] of [
    [-108, 9, 60],
    [-72, 8, 70],
    [-36, 9, 52],
    [12, 8, 40],
    [-150, 9, 46],
    [-126, 7, 84],
    [-52, 7, 92],
    [-90, 6, 104],
    [-16, 6, 78],
    [-166, 7, 70],
  ])
    out.push(flung(a - span / 2, a + span / 2, dist, rng.range(-0.9, 0.9)));
  return out;
}

/** The tear at the heart of the ring: a jagged split of white-hot light. Returns its points. */
function tear(c: Canvas): [number, number][] {
  const rng = new Rng(SEED + 31);
  const pts: [number, number, number][] = [];
  let x = 0;
  for (let y = -40; y <= 34; y++) {
    if (rng.chance(0.6)) x += rng.int(-1, 1);
    x = Math.max(-5, Math.min(5, Math.round(x * 0.9)));
    const u = (y + 40) / 74;
    pts.push([CORE.x + x, CORE.y + y, 1 + 5.5 * Math.pow(Math.sin(Math.PI * u), 0.8)]);
  }
  const strokes = (pad: number, col: Col) => {
    for (const [px, py, w] of pts) for (let k = Math.round(-w / 2 - pad); k <= Math.round(w / 2 + pad); k++) c.set(px + k, py, col);
  };
  strokes(2, LIGHT[1]);
  strokes(1, LIGHT[2]);
  // Branches splitting off the tear.
  for (const i of [10, 22, 30, 41, 50, 60]) {
    const [bx, by] = pts[i];
    const dir = rng.chance(0.5) ? 1 : -1;
    let yy = by;
    const len = rng.int(7, 16);
    for (let k = 1; k <= len; k++) {
      if (rng.chance(0.45)) yy += rng.chance(0.6) ? -1 : 1;
      c.set(bx + dir * (k + 2), yy, k > len - 3 ? LIGHT[2] : k > len / 2 ? TEAL[2] : TEAL[3]);
    }
  }
  strokes(0, TEAL[3]);
  for (const [px, py, w] of pts) if (w > 2) for (let k = Math.round(-(w - 2) / 2); k <= Math.round((w - 2) / 2); k++) c.set(px + k, py, LIGHT[4]);
  return pts.map(([px, py]) => [px, py]);
}

/** Bolts of rift lightning from the tear out to the flying pieces. */
function bolts(c: Canvas) {
  const rng = new Rng(SEED + 41);
  for (const [a, len] of [
    [-2.3, 92],
    [-0.75, 100],
    [-1.55, 70],
    [2.7, 60],
    [0.3, 62],
  ]) {
    let x = CORE.x + Math.cos(a) * 6;
    let y = CORE.y + Math.sin(a) * 6;
    let dir = a;
    for (let i = 0; i < len; i++) {
      if (i % 5 === 0) dir = a + rng.range(-0.7, 0.7);
      x += Math.cos(dir);
      y += Math.sin(dir);
      c.set(x, y, i < len * 0.4 ? TEAL[3] : TEAL[2]);
      if (i > 12 && rng.chance(0.05)) {
        let bx = x;
        let by = y;
        const ba = dir + rng.pick([-1, 1]) * rng.range(0.6, 1.2);
        for (let k = 0; k < rng.int(4, 10); k++) {
          bx += Math.cos(ba + rng.range(-0.5, 0.5));
          by += Math.sin(ba + rng.range(-0.5, 0.5));
          c.set(bx, by, TEAL[1]);
        }
      }
    }
  }
}

interface Streak {
  pts: [number, number][];
  size: number;
}

/** Shards thrown out of the Gate and raining down in arcs. Returns their paths (head last). */
function streaks(): Streak[] {
  const rng = new Rng(SEED + 51);
  const out: Streak[] = [];
  let tries = 0;
  while (out.length < 22 && tries++ < 6000) {
    const a = rng.range(-Math.PI * 0.95, -Math.PI * 0.05);
    const v = rng.range(1.6, 3.6);
    const g = 0.05;
    const T = rng.range(40, 170);
    const at = (t: number): [number, number] => [CORE.x + Math.cos(a) * (GATE.R + 4 + v * t), CORE.y + Math.sin(a) * (GATE.R + 4 + v * t) + (g * t * t) / 2];
    const [hx, hy] = at(T);
    // Falling, on screen, clear of the Gate and of each other.
    const vy = Math.sin(a) * v + g * T;
    if (vy < 0.6 || Math.abs(Math.cos(a) * v) < vy * 0.35) continue;
    if (hx < 20 || hx > W - 30 || hy < 24 || hy > 200) continue;
    if (Math.hypot(hx - CORE.x, (hy - CORE.y) * 1.2) < GATE.R + 34) continue;
    if (out.some((s) => Math.hypot(s.pts[s.pts.length - 1][0] - hx, s.pts[s.pts.length - 1][1] - hy) < 30)) continue;
    const size = rng.pick([1, 1, 2, 2, 3]);
    const len = rng.range(14, 30) * (0.6 + size * 0.3);
    const pts: [number, number][] = [];
    for (let t = T - len / v; t <= T; t += 0.2) pts.push(at(Math.max(0, t)));
    out.push({ pts, size });
  }
  return out;
}

function paintStreaks(c: Canvas, list: Streak[]) {
  const tail = [LIGHT[0], LIGHT[1], LIGHT[2], TEAL[2], TEAL[3]];
  for (const s of list) {
    const n = s.pts.length;
    s.pts.forEach(([x, y], i) => {
      const u = i / (n - 1);
      if (u < 0.3 && hash(Math.round(x), Math.round(y), 52) > 0.55) return;
      c.set(x, y, tail[Math.min(tail.length - 1, Math.floor(u * tail.length))]);
      if (s.size > 2 && u > 0.6) c.set(x, y - 1, tail[Math.min(tail.length - 1, Math.floor(u * tail.length)) - 1]);
    });
    const [hx, hy] = s.pts[n - 1].map(Math.round);
    if (s.size === 1) c.set(hx, hy, LIGHT[4]);
    else if (s.size === 2) c.stamp(['.c.', 'cwc', '.c.'], { c: TEAL[3], w: LIGHT[4] }, hx - 1, hy - 1);
    else c.stamp(['.cc.', 'cwwc', 'cwwl', '.cl.', '..l.'], { c: TEAL[3], w: LIGHT[4], l: LIGHT[2] }, hx - 2, hy - 2);
  }
}

/** Shards already down: crystals stuck in the plain, still burning. Returns their positions. */
function fallen(c: Canvas, spots: [number, number, number][]) {
  for (const [x, base, h] of spots) {
    const w = Math.max(2, Math.round(h * 0.42));
    for (let i = 0; i < h; i++) {
      const u = i / (h - 1);
      const half = u < 0.3 ? (u / 0.3) * w * 0.5 : w * 0.5;
      const cx = x + (h - 1 - i) * 0.25;
      for (let k = -Math.round(half); k <= Math.round(half); k++) c.set(cx + k, base - h + 1 + i, i === 0 ? LIGHT[4] : k < 0 ? TEAL[3] : k > 0 ? LIGHT[1] : LIGHT[2]);
    }
  }
}

const FALLEN: [number, number, number][] = [
  [84, 188, 10],
  [416, 180, 8],
  [148, 166, 5],
  [356, 198, 12],
  [304, 162, 4],
  [196, 171, 4],
  [470, 166, 5],
];

function mid(): { mid: Canvas; streaks: Streak[] } {
  const c = layer();
  const rng = new Rng(SEED + 10);
  ground(
    c,
    rng,
    FALLEN.map(([x, y]) => [x, y]),
  );
  fallen(c, FALLEN);
  plinth(c);
  bolts(c);
  paintPieces(c, GATE, RING_LOOK, runs());
  paintPieces(c, GATE, LOOSE_LOOK, blocks());
  tear(c);
  const list = streaks();
  paintStreaks(c, list);
  return { mid: c, streaks: list };
}

/* ----------------------------------------------------------------- front */

/** The near bank, cracked, and the blossom tree of the first panel torn bare by the blast. */
function front(): Canvas {
  const c = layer();
  const n = fbm1D(SEED + 61, W, 12, 3);
  const top = (x: number) => Math.round(Math.min(226 - 34 * smooth((110 - x) / 110), 226 - 36 * smooth((x - 410) / 118)) + (n(x) - 0.5) * 5);
  for (let x = 0; x < W; x++) for (let y = top(x); y < H; y++) c.set(x, y, y === top(x) ? hex('#5a3a90') : bands(cols('#120c22', '#0c0818'), (y - top(x)) / 24, x, y, 3));
  const rng = new Rng(SEED + 62);
  tearOpen(c, [fissure(rng, 24, 214, 0.4, 50, 0.8), fissure(rng, 486, 206, 2.6, 44, 0.8)]);
  // Grass flattened away from the blast.
  for (let x = 0; x < W; x += rng.int(1, 3)) {
    const y = top(x);
    if (y > 218) continue;
    const h = rng.int(2, 7);
    const lean = x < VP.x ? -0.7 : 0.7;
    for (let j = 1; j <= h; j++) c.set(Math.round(x + lean * j), y - j, j === h ? hex('#8a64c0') : hex('#120c22'));
  }
  // The tree, stripped bare and bowed away from the light.
  const ink = hex('#0c0818');
  const tree = new Canvas(W, H);
  const arm = (pts: [number, number, number][]) => {
    for (let i = 0; i + 1 < pts.length; i++) limb(tree, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pts[i][2], pts[i + 1][2], ink);
  };
  arm([[514, 272, 20], [510, 230, 15], [504, 186, 11], [500, 150, 8]]);
  arm([[504, 182, 6], [484, 164, 4], [470, 160, 2.4]]);
  arm([[500, 154, 6], [480, 126, 4], [470, 106, 2.4], [474, 92, 1]]);
  arm([[500, 150, 5], [514, 112, 3.6], [526, 80, 2.4]]);
  arm([[482, 130, 2.4], [496, 116, 1.4], [508, 112, 1]]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tree.get(x, y)[3] && !tree.get(x - 1, y)[3] && hash(x, y, 63) > 0.2) tree.set(x, y, hex('#6a3aa8'));
  c.blit(tree, 0, 0);
  return c;
}

/* ------------------------------------------------------------------ glow */

function glow(list: Streak[], solid: Canvas): Canvas {
  const c = layer();
  const { x, y } = CORE;
  glowAt(c, x, y, 250, 190, LIGHT[1], [0, 0, 10, 18, 28, 40], 1.6);
  glowAt(c, x, y, 120, 130, LIGHT[3], [0, 0, 24, 50, 84, 130], 1.4);
  glowAt(c, x, y, 36, 70, hex('#ffffff'), [0, 40, 90, 150], 1.2);
  glowAt(c, x, HORIZON + 2, 170, 22, LIGHT[2], [0, 0, 14, 26, 40], 1.2);
  // Light bursting out through the gaps between the pieces.
  const gaps: number[] = [];
  for (let i = 0; i < RUNS.length; i++) {
    const end = RUNS[i][1];
    const next = RUNS[(i + 1) % RUNS.length][0];
    gaps.push(midAngle(end, next));
  }
  const rng = new Rng(SEED + 71);
  const beams = [
    ...gaps.map((a) => ({ a, w: rng.range(0.07, 0.11), len: rng.range(200, 300), k: 1 })),
    ...Array.from({ length: 10 }, () => ({ a: rng.range(-Math.PI, Math.PI), w: rng.range(0.02, 0.04), len: rng.range(120, 200), k: rng.range(0.4, 0.7) })),
  ];
  for (let yy = 0; yy < H; yy++)
    for (let xx = 0; xx < W; xx++) {
      const dx = xx - x;
      const dy = yy - y;
      const d = Math.hypot(dx, dy);
      if (d < 20) continue;
      const a = Math.atan2(dy, dx);
      let v = 0;
      for (const b of beams) {
        const da = Math.abs(((a - b.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (da > b.w) continue;
        v += b.k * (1 - da / b.w) * clamp(1 - d / b.len);
      }
      const al = bands([0, 0, 18, 30, 46, 64], clamp(v), xx, yy, 2.5);
      if (al) c.blend(xx, yy, alpha(LIGHT[3], al));
    }
  // A ring of dust thrown along the ground.
  for (let yy = HORIZON - 8; yy < HORIZON + 14; yy++)
    for (let xx = 0; xx < W; xx++) {
      const d = Math.hypot((xx - x) / 120, (yy - HORIZON - 2) / 8);
      const off = Math.abs(d - 1);
      if (off > 0.18 || yy > HORIZON + 6) continue;
      const al = bands([0, 20, 40, 60], 1 - off / 0.18, xx, yy, 2) * (hash(xx >> 2, yy, 72) > 0.3 ? 1 : 0.5);
      if (al) c.blend(xx, yy, alpha(LIGHT[3], al));
    }
  for (const s of list) {
    const [hx, hy] = s.pts[s.pts.length - 1];
    glowAt(c, hx, hy, 3 + s.size * 3, 3 + s.size * 3, TEAL[2], [0, 40, 80], 1.2);
    s.pts.forEach(([px, py], i) => i % 4 === 0 && c.blend(Math.round(px), Math.round(py) + 1, alpha(LIGHT[1], 50)));
  }
  for (const [fx, fy, h] of FALLEN) glowAt(c, fx, fy - h / 2, 18 + h * 2, 12 + h, LIGHT[1], [0, 20, 40, 70], 1.2);
  // Keep the flung stone dark against the glare.
  for (let yy = 0; yy < H; yy++)
    for (let xx = 0; xx < W; xx++) {
      const s = solid.get(xx, yy);
      const g = c.get(xx, yy);
      if (g[3] && s[3] && s[0] + s[1] + s[2] < 150) c.set(xx, yy, [g[0], g[1], g[2], Math.round(g[3] * 0.35)]);
    }
  return c;
}

export default function shatter(): Panel {
  const m = mid();
  return { back: back(), mid: m.mid, front: front(), glow: glow(m.streaks, m.mid) };
}
