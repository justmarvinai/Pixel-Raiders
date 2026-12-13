/** Emberfall: a volcanic waste under an ash sky lit red from below. */
import {
  type Col, Canvas, H, HORIZON, Rng, W, blotches, boulder, clamp, cols, depth, fbm1D, fillRidge, glow, groundBase, hazeMix, hex, layer, lerp,
  mist, mix, place, px, scatter, spread, streak, vGradient, wEllipse, wLine, wRect, wrap,
} from '../lib.ts';
import type { Theme } from '../theme.ts';

const SEED = 7700;

// molten rock: cooled crust -> white-hot
const LAVA = cols('#4a120e', '#8e1f14', '#d23c18', '#ff7322', '#ffb840', '#fff0a8');
// far volcano, hazy mauve-maroon: deep, shade, lit, rim
const FAR = cols('#2b161d', '#381d24', '#47252b', '#5a3034');
const FAR_HAZE = hex('#74291f');
// mid ridges, black basalt: deep, shade, lit, rim
const MID = cols('#140c0f', '#1e1316', '#2b1b1e', '#4c2a2a');
// near basalt: outline, dark, mid, lit, cap
const BASALT = cols('#0a0608', '#170f12', '#251a1d', '#38282b', '#56403f');
// obsidian: outline, dark facet, mid facet, lit facet, glint, specular
const OBS = cols('#06040a', '#120c14', '#1e1520', '#322232', '#6c4e66', '#e6c8dc');
// charred wood: dark, mid, lit
const CHAR = cols('#0c0708', '#1b1113', '#2e2022');
// ash plain, horizon -> bottom edge
const ASH = cols('#715c5d', '#675354', '#5e4b4e', '#564447', '#4f3e42');
const WARM = hex('#ff6a2a');
const SOOT = hex('#2a1a1d');

// ---------------------------------------------------------------- helpers

/** Jagged ridge line: ridged noise (sharp crests, round valleys) under a slow envelope, plus rocky jitter. Tileable. */
function crags(seed: number, base: number, amp: number, cells: number, sharp = 1.5): number[] {
  const f = fbm1D(seed, W, cells, 4);
  const g = fbm1D(seed + 9, W, Math.max(2, Math.round(cells / 2)), 2);
  const j = fbm1D(seed + 17, W, cells * 8, 2);
  const raw = Array.from({ length: W }, (_, x) => f(x));
  const lo = Math.min(...raw);
  const hi = Math.max(...raw);
  return raw.map((v, x) => {
    const r = 1 - Math.abs(((v - lo) / (hi - lo || 1)) * 2 - 1);
    const h = amp * Math.pow(r, sharp) * (0.3 + 0.7 * g(x));
    return Math.round(base - h - (j(x) - 0.5) * Math.min(6, h * 0.3));
  });
}

/** Smooth 2D value noise, periodic in x over the layer width. y is 0..1. */
function noise2D(seed: number, cx: number, cy: number) {
  const rng = new Rng(seed);
  const v = Array.from({ length: cx * (cy + 1) }, () => rng.float());
  const s = (t: number) => t * t * (3 - 2 * t);
  const at = (i: number, j: number) => v[Math.min(cy, j) * cx + (((i % cx) + cx) % cx)];
  return (x: number, y: number) => {
    const gx = (wrap(x) / W) * cx;
    const gy = clamp(y) * cy;
    const i = Math.floor(gx);
    const j = Math.floor(gy);
    const a = lerp(at(i, j), at(i + 1, j), s(gx - i));
    const b = lerp(at(i, j + 1), at(i + 1, j + 1), s(gx - i));
    return lerp(a, b, s(gy - j));
  };
}

/** Jagged walk of short straight segments (cracks, fissures). `squash` flattens it onto the ground plane. */
function walk(rng: Rng, x: number, y: number, angle: number, len: number, turn = 0.7, squash = 1): [number, number][] {
  const pts: [number, number][] = [];
  let fx = x;
  let fy = y;
  let a = angle;
  for (let k = 0; k < len; k++) {
    if (k % 4 === 0) a = angle + rng.range(-turn, turn);
    fx += Math.cos(a);
    fy += Math.sin(a) * squash;
    const p: [number, number] = [Math.round(fx), Math.round(fy)];
    const last = pts[pts.length - 1];
    if (!last || last[0] !== p[0] || last[1] !== p[1]) pts.push(p);
  }
  return pts;
}

/** Lava light on nearby opaque rock: flat warm steps, strongest at the centre. */
function heat(c: Canvas, cx: number, cy: number, r: number, strength = 1, squash = 1) {
  for (let y = Math.floor(cy - r * squash); y <= cy + r * squash; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, (y - cy) / squash) / r;
      if (d > 1 || y < 0 || y >= H) continue;
      const here = c.get(wrap(x), y);
      if (here[3] < 255) continue;
      c.set(wrap(x), y, mix(here, WARM, (d < 0.4 ? 0.36 : d < 0.7 ? 0.2 : 0.09) * strength));
    }
}

/** Glow hugging a line of hot pixels: each opaque pixel nearby is warmed once (no build-up). pts: x, y, radius. */
function shine(c: Canvas, pts: [number, number, number][], col: Col, amount = 0.3) {
  const best = new Map<number, number>();
  for (const [x, y, r] of pts)
    for (let dy = -Math.ceil(r); dy <= r; dy++)
      for (let dx = -Math.ceil(r); dx <= r; dx++) {
        const d = Math.hypot(dx, dy) / r;
        const yy = y + dy;
        if (d > 1 || yy < 0 || yy >= H) continue;
        const key = yy * W + wrap(x + dx);
        const a = d < 0.5 ? amount : amount * 0.5;
        if ((best.get(key) ?? 0) < a) best.set(key, a);
      }
  for (const [key, a] of best) {
    const x = key % W;
    const y = Math.floor(key / W);
    const here = c.get(x, y);
    if (here[3] === 255) c.set(x, y, mix(here, col, a));
  }
}

/** Glowing crack running down a rock face: hottest in the middle, dark-red ends, a dull halo. Only on opaque rock. */
function emberCrack(c: Canvas, rng: Rng, x: number, y: number, len: number, hot = 3) {
  const pts = walk(rng, x, y, Math.PI / 2, len, 0.6).filter(([a, b]) => c.get(wrap(a), b)[3] === 255);
  shine(c, pts.map(([a, b]) => [a, b, 1.6] as [number, number, number]), LAVA[1], 0.4);
  pts.forEach(([a, b], i) => {
    const p = Math.sin((Math.PI * (i + 0.5)) / pts.length);
    c.set(wrap(a), b, LAVA[p > 0.7 ? hot : p > 0.35 ? Math.max(1, hot - 1) : 1]);
  });
}

interface Puff {
  x: number;
  y: number;
  r: number;
  /** vertical squash */
  sq: number;
  /** body, rim (top-left), belly (lit from below), hot edge */
  t: Col[];
}

/** Billowed smoke: puffs drawn in order, each with a faint top-left rim and a belly lit red from below. */
function billows(c: Canvas, puffs: Puff[]) {
  for (const p of puffs) {
    const [body, rim, belly, hot] = p.t;
    for (let y = Math.floor(p.y - p.r * p.sq); y <= p.y + p.r * p.sq; y++)
      for (let x = Math.floor(p.x - p.r); x <= p.x + p.r; x++) {
        const nx = (x - p.x) / p.r;
        const ny = (y - p.y) / (p.r * p.sq);
        const d = Math.hypot(nx, ny);
        if (d > 1) continue;
        const edge = (1 - d) * p.r;
        let col = body;
        if (ny > 0.3 && edge < 1.2) col = hot;
        else if (ny > 0.05 && edge < 2.8) col = belly;
        else if ((ny < -0.35 || nx < -0.65) && edge < 1.3) col = rim;
        px(c, x, y, col);
      }
  }
}

/** Thread of smoke rising from a point: a wavy line that widens and fades as it climbs. */
function smokeThread(c: Canvas, x: number, y: number, len: number, col: Col = hex('#60464c')) {
  for (let k = 0; k < len; k++) {
    const u = k / len;
    const sx = x + Math.sin(k * 0.3 + x) * (0.6 + u * 2.2) + k * 0.28;
    const a = Math.round(col[3] * (1 - u * 0.85));
    px(c, sx, y - k, [col[0], col[1], col[2], a]);
    if (u > 0.3) px(c, sx + 1, y - k, [col[0], col[1], col[2], Math.round(a * 0.55)]);
  }
}

// ------------------------------------------------------------------- sky

// ash ceiling bands, top to bottom: body, rim, belly, hot edge
const CEIL = [cols('#22131a', '#22131a', '#3a171b', '#4a1c1e'), cols('#2a161c', '#2a161c', '#4a1b1d', '#62221e'), cols('#331a1f', '#3a1f25', '#5e2120', '#8a2e20')];

function sky() {
  const c = layer();
  vGradient(c, 40, 172, cols('#130a10', '#190c13', '#211016', '#2c1318', '#3a161a', '#4c1a1b', '#63211c', '#7e2a1d'));
  const rng = new Rng(SEED + 1);
  // the ash ceiling: a heavy lid of smoke in flat bands, its underside lit from below
  const edge = fbm1D(SEED + 2, W, 5, 3);
  const lid = (x: number) => 76 + (edge(x) - 0.5) * 28;
  for (let x = 0; x < W; x++) for (let y = 0; y < lid(x) - 22; y++) c.set(x, y, CEIL[0][0]);
  CEIL.forEach((t, k) => {
    const puffs: Puff[] = [];
    for (let x = rng.int(0, 10); x < W - 10; x += rng.int(18, 34)) puffs.push({ x, y: lid(x) - 20 + k * 8 + rng.range(-3, 3), r: rng.range(16, 28), sq: 0.4, t });
    billows(c, puffs);
  });
  // long flat drifts of ash below it, redder as they near the glow
  for (const x of spread(rng, 4, 0.4, 30)) {
    const y = rng.int(104, 128);
    const t = y > 116 ? cols('#3c1a1d', '#3c1a1d', '#5c2120', '#6e2620') : cols('#2e161b', '#2e161b', '#47191c', '#55201f');
    const n = rng.int(4, 6);
    const len = n * rng.range(12, 16);
    billows(c, Array.from({ length: n }, (_, i) => {
      const u = i / (n - 1);
      const r = lerp(7, 14, Math.sin(u * Math.PI)) * rng.range(0.75, 1.15);
      return { x: x - len / 2 + u * len + rng.range(-2, 2), y: y - r * 0.2 + rng.range(-1, 1), r, sq: 0.36, t };
    }));
  }
  for (const x of spread(rng, 6, 0.45)) streak(c, x, rng.int(142, 158), rng.int(30, 80), 2, hex('#6e2620'), hex('#963a1f'));
  return c;
}

// ------------------------------------------------------------------- far

const VX = 372;
const VY = 96;

/** Stratovolcano: concave flanks, a notched crater, radial gullies lit from the top-left. */
function cone(c: Canvas, o: { x: number; peak: number; half: number; crater: number; seed: number }) {
  const base = HORIZON + 6;
  const rough = fbm1D(o.seed, W, 48, 3);
  const gully = fbm1D(o.seed + 3, 1000, 17, 2);
  for (let dx = -o.half; dx <= o.half; dx++) {
    const a = Math.abs(dx);
    const u = clamp((a - o.crater) / (o.half - o.crater));
    const y0 = a < o.crater ? o.peak + 2.5 * (1 - Math.pow(a / o.crater, 2)) : o.peak + (base - o.peak) * (1 - Math.pow(1 - u, 2.3));
    const top = Math.round(y0 + (rough(o.x + dx) - 0.5) * lerp(8, 2, u));
    const x = wrap(o.x + dx);
    for (let y = top; y < base; y++) {
      const s = dx / (y - o.peak + 12);
      const ph = (s + 4) * 7 + gully((s + 4) * 120) * 3;
      const fr = ph - Math.floor(ph);
      const lit = s < 0.06;
      const d = y - top;
      let k = lit ? 2 : 1;
      if (d > 3 && fr < 0.2) k -= 1;
      if (d === 0 && lit) k = 3;
      c.set(x, y, hazeMix(FAR[k], FAR_HAZE, clamp((y - 124) / 52) * 0.72, x, y));
    }
  }
}

/** Lava streams following the radial gullies down from the crater. */
function streams(c: Canvas, rng: Rng, o: { x: number; peak: number }, list: [number, number][]) {
  for (const [s, len] of list) {
    const wob = fbm1D(rng.int(0, 9999), 400, 9, 2);
    const pts: [number, number, number][] = [];
    const y0 = o.peak + 1;
    let last: [number, number] | null = null;
    for (let y = y0; y < y0 + len; y++) {
      const h = y - o.peak + 12;
      const x = Math.round(o.x + s * h + (wob(y) - 0.5) * 8 * (h / 60));
      const t = (y - y0) / len;
      if (c.get(wrap(x), y)[3] < 255) continue;
      const k = t < 0.1 ? 4 : t < 0.4 ? 3 : t < 0.75 ? 2 : 1;
      if (last) wLine(c, last[0], last[1], x, y, LAVA[k]);
      else px(c, x, y, LAVA[k]);
      if (t < 0.35) px(c, x + 1, y, LAVA[Math.max(1, k - 1)]);
      last = [x, y];
      if (t < 0.7) pts.push([x, y, lerp(4, 2, t)]);
    }
    shine(c, pts, hex('#b43c1e'), 0.32);
  }
}

/** Ash column rising from a crater and leaning downwind, hot and red at its root. */
function plume(c: Canvas, rng: Rng, x0: number, y0: number, o: { n: number; drift: number; rise: number; r0: number; r1: number; hot: number }) {
  const puffs: Puff[] = [];
  for (let k = o.n - 1; k >= 0; k--) {
    const t = k / (o.n - 1);
    const R = lerp(o.r0, o.r1, Math.pow(t, 0.8));
    const cx = x0 + Math.pow(t, 1.8) * o.drift;
    const cy = y0 - 3 - t * o.rise;
    const heat = clamp(1 - t * o.hot);
    const tones =
      heat > 0.7 ? [hex('#5a2624'), hex('#6e3430'), LAVA[2], LAVA[3]]
      : heat > 0.4 ? cols('#432226', '#56323a', '#9a301c', '#d2461e')
      : heat > 0.1 ? cols('#35202a', '#4a3038', '#6a2420', '#9a341f')
      : CEIL[2];
    for (let i = 0; i < 2; i++) puffs.push({ x: cx + rng.range(-0.55, 0.55) * R, y: cy + rng.range(-0.3, 0.3) * R, r: R * rng.range(0.6, 0.95), sq: 0.85, t: tones });
  }
  billows(c, puffs);
}

function far() {
  const c = layer();
  const rng = new Rng(SEED + 10);
  fillRidge(c, crags(SEED + 11, 174, 42, 6), {
    light: hex('#56282b'),
    shade: hex('#4a2329'),
    rim: hex('#65302f'),
    facet: 3,
    skew: 0.5,
    haze: { col: FAR_HAZE, from: 136, to: 176, max: 0.85 },
  });
  // a lesser cone off to the side, smoking quietly
  cone(c, { x: 800, peak: 114, half: 160, crater: 9, seed: SEED + 12 });
  streams(c, rng, { x: 800, peak: 114 }, [[0.34, 30], [-0.4, 18]]);
  glow(c, 800, 114, 12, LAVA[2], 0.45, 0.6);
  for (let i = -4; i <= 4; i++) px(c, 800 + i, 115, LAVA[Math.abs(i) < 2 ? 4 : 3]);
  smokeThread(c, 801, 112, 44, hex('#5e3c42', 220));
  smokeThread(c, 798, 112, 30, hex('#4e3036', 180));
  // the great volcano
  plume(c, rng, VX + 2, VY, { n: 26, drift: 70, rise: 72, r0: 6, r1: 22, hot: 1.5 });
  cone(c, { x: VX, peak: VY, half: 230, crater: 17, seed: SEED + 13 });
  streams(c, rng, { x: VX, peak: VY }, [[-0.62, 52], [-0.24, 74], [0.16, 46], [0.52, 62]]);
  glow(c, VX, VY - 1, 20, LAVA[3], 0.45, 0.55);
  for (let i = -9; i <= 9; i++) if (Math.abs(i) < 7 || i % 2 === 0) px(c, VX + i, VY + 1 + (Math.abs(i) > 5 ? 1 : 0), LAVA[Math.abs(i) < 4 ? 5 : 4]);
  mist(c, 170, 6, hex('#8a3020'), SEED + 14, 0.45, 6);
  return c;
}

// ------------------------------------------------------------------- mid

/** A tongue of lava lying in a valley: crusted top edge, bright core, tapered ends. */
function lavaTongue(c: Canvas, rng: Rng, x0: number, y: number, len: number) {
  heat(c, x0 + len / 2, y - 2, len * 0.6, 0.8, 0.22);
  for (let i = 0; i < len; i++) {
    const u = (i + 0.5) / len;
    const th = Math.max(1, Math.round(Math.sin(u * Math.PI) * 3));
    const x = x0 + i;
    px(c, x, y - 1, LAVA[1]);
    for (let j = 0; j < th; j++) px(c, x, y + j, LAVA[j === 0 ? (rng.chance(0.12) ? 4 : 3) : 2]);
    px(c, x, y + th, LAVA[1]);
  }
}

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  const back = crags(SEED + 21, 170, 50, 10, 1.2);
  fillRidge(c, back, { light: MID[2], shade: MID[1], rim: MID[3], facet: 2, skew: 0.45, haze: { col: hex('#4a1a18'), from: 140, to: 176, max: 0.5 } });
  for (const x of spread(rng, 9, 0.45)) emberCrack(c, rng, x, back[x] + rng.int(3, 8), rng.int(9, 20));
  for (const x of spread(rng, 5, 0.4, 60)) lavaTongue(c, rng, x, rng.int(160, 164), rng.int(30, 70));
  mist(c, 160, 4, hex('#7a2a1c'), SEED + 25, 0.3, 7);
  const front = crags(SEED + 22, 177, 22, 14, 1.1);
  fillRidge(c, front, { light: hex('#25171a'), shade: hex('#1a1013'), rim: hex('#43252a'), facet: 2, skew: 0.4, bottom: 178 });
  for (const x of spread(rng, 7, 0.45, 30)) emberCrack(c, rng, x, front[x] + rng.int(2, 4), rng.int(5, 11), 2);
  return c;
}

// ------------------------------------------------------------------ near

/** One hexagonal basalt column: lit face, shaded face, dark seam, a flat lit cap or a snapped top, its own cross joints. */
function column(c: Canvas, rng: Rng, x: number, cw: number, top: number, base: number, broken: boolean) {
  const left = rng.chance(0.5);
  const slant = rng.range(0.5, 1.1);
  // a few columns are fresher breaks (lighter) or sit in shadow (darker)
  const shift = rng.chance(0.2) ? 1 : rng.chance(0.2) ? -1 : 0;
  const tone = (k: number) => BASALT[clamp(k + shift, 1, 4)];
  for (let j = 0; j < cw; j++) {
    const v = (j + 0.5) / cw;
    const tj = broken ? top + Math.round(slant * (left ? j : cw - 1 - j)) + (j % 3 === 1 ? 1 : 0) : top;
    for (let y = tj - (broken ? 0 : 1); y <= base; y++) {
      let col = v < 0.42 ? tone(3) : v < 0.8 || cw < 6 ? tone(2) : tone(1);
      if (y < tj || (broken && y === tj)) col = tone(4);
      if (j === cw - 1) col = BASALT[0];
      px(c, x + j, y, col);
    }
  }
  for (let y = top + rng.int(7, 16); y < base - 6; y += rng.int(11, 22)) {
    const tilt = rng.int(-1, 1);
    for (let j = 0; j < cw - 1; j++) {
      const yy = y + Math.round((tilt * j) / cw);
      if (c.get(wrap(x + j), yy - 1)[3] === 255) px(c, x + j, yy, BASALT[0]);
    }
    for (let j = 0; j < Math.round(cw * 0.42); j++) if (c.get(wrap(x + j), y)[3] === 255) px(c, x + j, y + 1, tone(4));
  }
}

/** Basalt columns stepping up to a broken crest, with a lower rank stepping down in front. Draws straight onto the layer. */
function basaltColumns(c: Canvas, rng: Rng, x0: number, base: number, n: number, hMin: number, hMax: number) {
  let x = x0;
  const peak = rng.int(Math.floor(n * 0.3), Math.floor(n * 0.6));
  let prev = hMin;
  const back: number[] = [];
  for (let i = 0; i < n; i++) {
    const cw = rng.int(5, 9);
    const u = i <= peak ? i / Math.max(1, peak) : 1 - (i - peak) / Math.max(1, n - 1 - peak);
    const h = Math.round(lerp(prev, lerp(hMin, hMax, Math.pow(u, 0.7)), 0.65) + rng.int(-6, 6));
    prev = h;
    column(c, rng, x, cw, base - h, base, rng.chance(0.35));
    for (let j = 0; j < cw; j++) back.push(h);
    x += cw;
  }
  for (let fx = x0 + rng.int(2, 6); fx < x - 8; ) {
    const cw = rng.int(5, 9);
    const h = Math.round(back[fx - x0] * rng.range(0.3, 0.6));
    if (h > 5) column(c, rng, fx, cw, base + 2 - h, base + 2, rng.chance(0.3));
    fx += cw + (rng.chance(0.35) ? rng.int(3, 8) : 0);
  }
  return x;
}

/** Obsidian spire: a glassy black fang with a lit facet, a hard glint and lava light on its right edge. */
function spire(rng: Rng, h: number, w: number, lean: number) {
  const ext = Math.ceil(Math.abs(lean)) + 3;
  const t = new Canvas(w + ext * 2 + 2, h + 2);
  const cx0 = t.w / 2;
  for (let y = 0; y <= h; y++) {
    const u = y / h;
    const half = Math.max(0.5, (w / 2) * Math.pow(u, 0.8));
    const cx = cx0 + lean * Math.pow(1 - u, 1.6);
    const ridge = cx - half * 0.2;
    for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) {
      let col = x < ridge - 1.5 ? OBS[3] : x < ridge ? OBS[4] : x < ridge + half * 0.4 ? OBS[2] : OBS[1];
      if (x > cx + half - 1.6 && u > 0.2) col = hex('#5a1c20');
      t.set(x, y + 1, col);
    }
  }
  // conchoidal chips: short bright arcs on the lit facet
  for (let k = 0; k < Math.round(h / 12); k++) {
    const y = rng.int(Math.round(h * 0.3), h - 4);
    const u = y / h;
    const cx = cx0 + lean * Math.pow(1 - u, 1.6);
    const half = (w / 2) * Math.pow(u, 0.8);
    const x = Math.round(cx - half * rng.range(0.45, 0.8));
    t.set(x, y, OBS[4]);
    t.set(x + 1, y - 1, OBS[4]);
    t.set(x + 1, y, OBS[2]);
  }
  t.set(Math.round(cx0 + lean - 0.5), 2, OBS[5]);
  t.set(Math.round(cx0 + lean * 0.9 - 1), 4, OBS[5]);
  t.outline(OBS[0]);
  return t;
}

/** Burnt-out tree: a charred forked snag with embers smouldering in its cracks and a thread of smoke. */
function charredTree(c: Canvas, rng: Rng, x: number, base: number, h: number) {
  const tips: [number, number][] = [];
  const branch = (bx: number, by: number, ang: number, len: number, w: number, level: number) => {
    const ex = bx + Math.sin(ang) * len;
    const ey = by - Math.cos(ang) * len;
    for (let i = 0; i < w; i++) wLine(c, bx + i - Math.floor(w / 2), by, ex + i - Math.floor(w / 2), ey, i === 0 ? CHAR[2] : i === w - 1 ? CHAR[0] : CHAR[1]);
    if (level <= 0 || len < 4) return tips.push([Math.round(ex), Math.round(ey)]);
    const n = rng.int(2, 3);
    for (let i = 0; i < n; i++) {
      const fan = lerp(-0.8, 0.8, i / (n - 1)) + rng.range(-0.2, 0.2);
      branch(ex, ey, ang * 0.5 + fan, len * rng.range(0.5, 0.72), Math.max(1, w - 1), level - 1);
    }
  };
  const tw = Math.max(3, Math.round(h / 12));
  branch(x, base, rng.range(-0.1, 0.1), h * 0.46, tw, 3);
  wRect(c, x - tw, base - 1, tw * 2 + 1, 2, CHAR[1]);
  px(c, x - tw - 1, base, CHAR[0]);
  px(c, x + tw + 1, base, CHAR[0]);
  // a split in the bark still glowing
  const sy = base - rng.int(6, Math.round(h * 0.3));
  for (let k = 0; k < 5; k++) px(c, x, sy - k, LAVA[k === 2 ? 4 : k === 0 || k === 4 ? 1 : 3]);
  px(c, x + 1, sy - 2, LAVA[2]);
  // one smouldering broken tip and its smoke
  const [tx, ty] = tips[rng.int(0, tips.length - 1)];
  px(c, tx, ty, LAVA[4]);
  px(c, tx + 1, ty, LAVA[2]);
  smokeThread(c, tx, ty - 1, Math.round(h * 0.45));
}

const FALL_X = 486;

/** A ledge of basalt columns with lava pouring through a breach into a chasm hidden behind the horizon. */
function lavaFall(c: Canvas, rng: Rng, base: number) {
  const x0 = FALL_X - 60;
  const x1 = FALL_X + 56;
  let x = x0;
  let breach = base;
  while (x < x1) {
    const cw = rng.int(5, 8);
    const mid = x + cw / 2;
    const fromEnd = Math.min(mid - x0, x1 - mid);
    let h = 50 + rng.int(-5, 4) - Math.max(0, 20 - fromEnd) * 1.5;
    const inBreach = Math.abs(mid - FALL_X) < cw / 2 + 4;
    if (inBreach) h -= 12;
    column(c, rng, x, cw, Math.round(base - h), base, !inBreach && (fromEnd < 14 || rng.chance(0.25)));
    if (inBreach) breach = Math.min(breach, Math.round(base - h));
    x += cw;
  }
  // firelight on the column faces either side of the fall, and the glow of the chasm along the foot
  for (let y = breach - 16; y <= base; y++)
    for (let dx = -34; dx <= 34; dx++) {
      const here = c.get(wrap(FALL_X + dx), y);
      if (here[3] < 255) continue;
      const a = Math.abs(dx);
      const k = a <= 6 ? 0.42 : a <= 12 ? 0.26 : a <= 20 ? 0.14 : a <= 30 ? 0.06 : 0;
      if (k) c.set(wrap(FALL_X + dx), y, mix(here, WARM, k * (y < breach ? 0.6 : 1)));
    }
  heat(c, FALL_X, base + 4, 64, 0.7, 0.22);
  // thin spills down the faces beside the breach
  for (const [dx, len] of [[-9, 9], [8, 14], [-15, 5]] as const) {
    let y = breach - 4;
    while (c.get(wrap(FALL_X + dx), y)[3] < 255 && y < base) y++;
    for (let k = 0; k < len; k++) px(c, FALL_X + dx, y + k, LAVA[k < 2 ? 4 : k < len * 0.6 ? 3 : 2]);
  }
  // the lava surface in the breach and the lip it curls over
  wRect(c, FALL_X - 6, breach - 2, 13, 1, LAVA[2]);
  wRect(c, FALL_X - 5, breach - 1, 11, 1, LAVA[4]);
  wRect(c, FALL_X - 4, breach, 9, 1, LAVA[5]);
  for (let y = breach + 1; y <= base; y++) {
    const w = 7 + Math.floor((y - breach) / 14) + (y > base - 4 ? (y - base + 4) * 2 : 0);
    const x0f = FALL_X - Math.floor(w / 2);
    for (let i = 0; i < w; i++) {
      const v = (i + 0.5) / w;
      let k = v < 0.15 || v > 0.85 ? 2 : v < 0.32 || v > 0.7 ? 3 : 4;
      if ((y + ((i * 7) % 5) * 3) % 9 < 2) k = Math.min(5, k + 1);
      if ((y * 3 + i * 11) % 23 === 0 && k < 4) k = 1;
      px(c, x0f + i, y, LAVA[k]);
    }
  }
  glow(c, FALL_X, breach, 10, LAVA[4], 0.4);
  glow(c, FALL_X, base - 2, 14, LAVA[4], 0.45, 0.6);
  // steam boiling up from the chasm, lit from below
  const steam: Col[] = [[104, 74, 80, 96], [128, 94, 98, 96], [176, 74, 44, 110], [222, 112, 52, 120]];
  billows(c, [-14, 13, -6, 7].map((dx, k) => ({ x: FALL_X + dx + rng.int(-2, 2), y: base - 4 - k * 2, r: rng.range(6, 9), sq: 0.6, t: steam })));
  smokeThread(c, FALL_X - 12, base - 10, 22, hex('#6a4c52', 120));
  smokeThread(c, FALL_X + 9, base - 9, 16, hex('#6a4c52', 110));
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 3;
  fillRidge(c, crags(SEED + 31, base + 1, 10, 26, 1.1), { light: BASALT[3], shade: BASALT[2], rim: BASALT[4], facet: 2, skew: 0.4, bottom: base + 3 });
  lavaFall(c, rng, base);
  // columnar basalt
  basaltColumns(c, rng, 60, base + 1, 13, 20, 62);
  basaltColumns(c, rng, 800, base + 1, 9, 14, 40);
  heat(c, 105, base, 50, 0.4, 0.3);
  // obsidian spires
  for (const [x, h, w, lean] of [[262, 84, 24, -5], [284, 44, 14, 4], [244, 30, 12, -4], [690, 64, 20, 4], [708, 32, 11, 5], [673, 22, 10, -3]] as const)
    place(c, spire(rng, h, w, lean), x, base + 2);
  // burnt-out trees
  for (const [x, h] of [[372, 62], [600, 48], [944, 64], [196, 36]] as const) charredTree(c, rng, x, base + 1, h);
  for (const x of spread(rng, 8, 0.45)) {
    if (Math.abs(x - FALL_X) < 50) continue;
    place(c, boulder(rng, rng.int(12, 24), rng.int(6, 12), BASALT.slice(0, 4), BASALT[0]), x, base + 2);
  }
  for (const x of spread(rng, 6, 0.45, 50)) emberCrack(c, rng, x, base - rng.int(6, 12), rng.int(4, 8), 3);
  return c;
}

// ---------------------------------------------------------------- ground

/** Cracked basalt plates in patches under the ash: a perspective Voronoi of low-contrast slabs. */
function plates(c: Canvas, rng: Rng) {
  const N = 10;
  const rows = Array.from({ length: N + 1 }, (_, k) => HORIZON + (H - HORIZON) * Math.pow(k / N, 1.3));
  const patch = noise2D(SEED + 43, 7, 3);
  const sites: { x: number; y: number; bare: boolean; v: number }[] = [];
  const byRow: number[][] = [];
  for (let k = 0; k < N; k++) {
    const d = depth((rows[k] + rows[k + 1]) / 2);
    const count = Math.round(W / lerp(20, 58, d));
    const sw = W / count;
    const off = rng.range(0, sw);
    byRow.push([]);
    for (let i = 0; i < count; i++) {
      const x = off + (i + 0.5 + rng.range(-0.38, 0.38)) * sw;
      const y = lerp(rows[k], rows[k + 1], rng.range(0.15, 0.85));
      byRow[k].push(sites.length);
      sites.push({ x, y, bare: patch(x, depth(y)) + rng.range(-0.12, 0.12) > 0.5, v: rng.range(-1, 1) });
    }
  }
  const ASPECT = 2.6;
  const id = new Int32Array(W * H).fill(-1);
  for (let y = HORIZON; y < H; y++) {
    let k = 0;
    while (k < N - 1 && y >= rows[k + 1]) k++;
    const cand = [...(byRow[k - 1] ?? []), ...byRow[k], ...(byRow[k + 1] ?? [])];
    for (let x = 0; x < W; x++) {
      let best = -1;
      let bd = Infinity;
      for (const i of cand) {
        const s = sites[i];
        let dx = Math.abs(x - s.x) % W;
        if (dx > W / 2) dx = W - dx;
        const dy = (y - s.y) * ASPECT;
        const dd = dx * dx + dy * dy;
        if (dd < bd) {
          bd = dd;
          best = i;
        }
      }
      id[y * W + x] = best;
    }
  }
  const at = (x: number, y: number) => id[y * W + wrap(x)];
  const joint = (x: number, y: number) => {
    const a = at(x, y);
    const l = at(x - 1, y);
    const u = y > HORIZON ? at(x, y - 1) : a;
    return (a !== l && (sites[a].bare || sites[l].bare)) || (a !== u && (sites[a].bare || sites[u].bare));
  };
  for (let y = HORIZON + 1; y < H; y++) {
    const d = depth(y);
    for (let x = 0; x < W; x++) {
      const s = sites[at(x, y)];
      const here = c.get(x, y);
      if (joint(x, y)) c.set(x, y, mix(here, hex('#2a1e22'), lerp(0.2, 0.36, d)));
      else if (s.bare) {
        let col = mix(here, hex('#3e3236'), 0.2 + s.v * 0.06);
        if (joint(x, y - 1) || joint(x - 1, y)) col = mix(col, hex('#8f7874'), lerp(0.12, 0.24, d));
        c.set(x, y, col);
      }
    }
  }
}

/** Thin glowing fissure across the plain, hottest in the middle. */
function fissure(c: Canvas, rng: Rng, x: number, y: number, len: number) {
  const pts = walk(rng, x, y, rng.chance(0.5) ? 0 : Math.PI, len, 0.75, 0.45);
  const d = depth(y);
  shine(c, pts.map(([a, b]) => [a, b, lerp(2, 4, d)] as [number, number, number]), hex('#a8381c'), 0.22);
  pts.forEach(([a, b], i) => {
    const p = Math.sin((Math.PI * (i + 0.5)) / pts.length);
    c.set(wrap(a), b - 1, mix(c.get(wrap(a), b - 1), SOOT, 0.45));
    c.set(wrap(a), b, LAVA[p > 0.8 ? 4 : p > 0.5 ? 3 : p > 0.22 ? 2 : 1]);
    if (p > 0.6 && d > 0.55) c.set(wrap(a), b + 1, LAVA[2]);
  });
}

/** Small lava pool with a crust rim, floating plates and a warm halo on the ash. */
function lavaPool(c: Canvas, rng: Rng, x: number, y: number, rx: number, ry: number) {
  for (let yy = Math.floor(y - ry * 3); yy <= y + ry * 3; yy++)
    for (let xx = Math.floor(x - rx * 1.8); xx <= x + rx * 1.8; xx++) {
      const d = Math.hypot((xx - x) / (rx * 1.8), (yy - y) / (ry * 3));
      if (d > 1 || yy <= HORIZON || yy >= H) continue;
      c.set(wrap(xx), yy, mix(c.get(wrap(xx), yy), WARM, d < 0.6 ? 0.2 : 0.1));
    }
  wEllipse(c, x, y, rx + 1, ry + 1, SOOT);
  wEllipse(c, x, y, rx, ry, LAVA[1]);
  wEllipse(c, x - rx * 0.1, y - ry * 0.15, rx * 0.82, ry * 0.7, LAVA[2]);
  wEllipse(c, x - rx * 0.18, y - ry * 0.25, rx * 0.55, Math.max(1, ry * 0.45), LAVA[3]);
  for (let k = 0; k < rx * 0.6; k += 3) px(c, x - rx * 0.45 + k * 1.4, y - ry * 0.3 + (k % 2), LAVA[4]);
  for (let i = 0; i < Math.max(1, rx / 9); i++) wRect(c, x + rng.int(-rx + 4, rx - 5), y + rng.int(-ry + 1, ry - 1), rng.int(2, 4), 1, LAVA[0]);
}

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  groundBase(c, { seed: SEED + 41, ramp: ASH, blotch: { light: hex('#85706f'), dark: hex('#4b3c40'), count: 90, amount: 0.22 } });
  plates(c, rng);
  // fresh ash drifted over the plates
  blotches(c, rng, 36, hex('#887372'), hex('#7f6a6a'), 0.3);
  // the far edge of the plain catches the glow beyond the horizon
  for (let y = HORIZON; y < HORIZON + 18; y++) for (let x = 0; x < W; x++) c.set(x, y, hazeMix(c.get(x, y), hex('#a04a34'), (1 - (y - HORIZON) / 18) * 0.3, x, y, 3));
  // fissures: a few near the horizon and along the bottom edge, one faint one between
  for (const [x, y, len] of [[60, 186, 70], [330, 179, 46], [700, 191, 60], [520, 246, 26], [150, 308, 84], [800, 314, 70]] as const) fissure(c, rng, x, y, len);
  for (const [x, y, rx, ry] of [[438, 181, 26, 3], [880, 184, 18, 2], [610, 317, 32, 4]] as const) lavaPool(c, rng, x, y, rx, ry);
  // scoria pebbles
  scatter(rng, 70, HORIZON + 5, H - 3, (x, y, d) => {
    px(c, x, y, hex('#9a8480'));
    px(c, x + 1, y, hex('#2c2024'));
    if (d > 0.45 && rng.chance(0.45)) {
      px(c, x + 1, y - 1, hex('#7d6866'));
      px(c, x + 2, y, hex('#2c2024'));
      px(c, x, y + 1, hex('#3c2e32'));
    }
  });
  // embers that have drifted down
  scatter(rng, 34, HORIZON + 6, H - 3, (x, y, d) => {
    px(c, x, y, rng.chance(0.3) ? LAVA[4] : LAVA[3]);
    if (d > 0.5) px(c, x + 1, y, LAVA[1]);
  });
  for (let x = 0; x < W; x++) if ((x * 5 + Math.floor(x / 6) * 7) % 8 === 0) px(c, x, HORIZON - 1, ASH[1]);
  return c;
}

// ------------------------------------------------------------------ fore

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const rock = cols('#070405', '#110b0d', '#1c1316', '#2b1e21');
  for (const x of spread(rng, 5, 0.4)) place(c, boulder(rng, rng.int(26, 48), rng.int(9, 18), rock, hex('#040203')), x, H + 1);
  for (const [x, h, w, lean] of [[300, 18, 13, 2], [314, 10, 9, -2], [745, 14, 11, -2]] as const) place(c, spire(rng, h, w, lean), x, H + 2);
  // a charred stump, split and still glowing inside
  const sx = 540;
  for (let y = H - 15; y < H; y++) {
    const w = 9 + (y > H - 4 ? (y - H + 4) * 2 : 0);
    for (let i = 0; i < w; i++) {
      const top = H - 15 + ((i * 5) % 7 < 3 ? 2 : 0) + (i > w / 2 ? 1 : 0);
      if (y >= top) px(c, sx - Math.floor(w / 2) + i, y, i === 0 ? CHAR[2] : i === w - 1 ? hex('#050304') : CHAR[(i + y) % 4 === 0 ? 0 : 1]);
    }
  }
  for (let k = 0; k < 7; k++) px(c, sx + (k > 3 ? 1 : 0), H - 2 - k, LAVA[k === 3 ? 4 : k < 2 || k > 5 ? 2 : 3]);
  smokeThread(c, sx - 2, H - 15, 16, hex('#3e2a2e', 200));
  // one rock still smouldering
  const [rx] = spread(new Rng(SEED + 51), 1, 0, 180);
  place(c, boulder(rng, 30, 13, rock, hex('#040203')), rx, H + 1);
  emberCrack(c, rng, rx - 2, H - 11, 8, 3);
  return c;
}

export const volcano: Theme = {
  id: 'volcano',
  name: 'Emberfall',
  ambient: '#ffe8dc',
  shadow: '#24161a',
  particles: 'ambient/rising-embers',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
