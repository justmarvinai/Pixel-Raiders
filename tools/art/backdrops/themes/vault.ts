/**
 * Vault of Echoes: a buried hall of cracked pillars and braziers whose far wall
 * holds a sealed gate, split open by rift-light. The intro dungeon.
 */
import {
  type Col, Canvas, H, HORIZON, Rng, W, blotches, boulder, clamp, cols, depth, glow, hazeMix, hex, layer, lerp, mist, mix, pal, place, px, scatter, spread,
  stampCanvas, vGradient, wEllipse, wLine, wRect, wrap,
} from '../lib.ts';
import { type Vein, RIFT as VIOLET, crack, riftLight } from '../../lib/rift.ts';
import { crystalCluster } from '../props.ts';
import type { Theme } from '../theme.ts';

const SEED = 7700;
// stone, dark -> light, one ramp per depth plane
export const FAR = cols('#131724', '#1a2030', '#232b3e', '#2e384e');
export const MID = cols('#161a25', '#262e3d', '#384355', '#50607a');
export const NEAR = cols('#10131c', '#1c222e', '#2f3848', '#55637a');
export const IRON = cols('#07080c', '#171a23', '#2c313f', '#4f566a');
export const FIRE = cols('#8a2a12', '#d85a1e', '#ff9a3c', '#ffd27a', '#fff4c8');
export const CLOTH = cols('#3d0f16', '#6e1a20', '#9c2a28', '#c64436');
export const GOLD = cols('#7a5a1e', '#c8892a', '#f2c14e');
export const WARM = hex('#ff9a48');
export const HAZE = hex('#2f3a58');

export const FLAME = ['....2....', '....2....', '...22....', '...232...', '..1232.2.', '..12332..', '.1233321.', '.1234432.', '12344432.', '.1234321.', '..12321..'];
export const FLAME_SMALL = ['..2..', '..22.', '.232.', '.2331', '12432', '.232.'];

// ---------------------------------------------------------------- helpers

/** Flat steps of firelight on whatever opaque stone is nearby. */
export function firelight(c: Canvas, cx: number, cy: number, r: number, strength = 1, squash = 1) {
  for (let y = Math.floor(cy - r * squash); y <= cy + r * squash; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, (y - cy) / squash) / r;
      if (d > 1 || y < 0 || y >= H) continue;
      const here = c.get(wrap(x), y);
      if (here[3] < 255) continue;
      c.set(wrap(x), y, mix(here, WARM, (d < 0.4 ? 0.34 : d < 0.7 ? 0.2 : 0.09) * strength));
    }
}

/** Horizontal moulding: lit top edge, face shaded left to right, dark underside. */
export function slab(c: Canvas, x: number, y: number, w: number, h: number, t: Col[]) {
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const v = (i + 0.5) / w;
      let col = v < 0.12 ? t[3] : v < 0.6 ? t[2] : t[1];
      if (j === 0 && v < 0.75) col = t[3];
      if (j === h - 1 && h > 1) col = t[0];
      if (i === w - 1) col = t[0];
      px(c, Math.round(x - w / 2) + i, y + j, col);
    }
}

/** Hanging chain: open links seen face-on alternating with links seen edge-on. */
export function chain(c: Canvas, x: number, y0: number, y1: number, t: Col[] = IRON) {
  for (let y = y0; y < y1; y++) {
    const k = (y - y0) % 6;
    if (k === 0 || k === 3) px(c, x, y, t[3]);
    else if (k < 3) {
      px(c, x - 1, y, t[3]);
      px(c, x + 1, y, t[2]);
    } else px(c, x, y, t[2]);
  }
}

export function flame(c: Canvas, x: number, base: number, rows: readonly string[]) {
  place(c, stampCanvas(rows, pal(FIRE)), x, base);
}

/** Tattered war banner with the broken-ring crest of the Gate. */
export function banner(c: Canvas, rng: Rng, x: number, top: number, w: number, h: number) {
  const x0 = Math.round(x - w / 2);
  for (let i = 0; i < w; i++) {
    const tail = Math.abs(i - (w - 1) / 2) / ((w - 1) / 2);
    const cut = Math.round(h - (1 - tail) * h * 0.14 - (rng.chance(0.3) ? rng.int(3, 10) : rng.int(0, 2)));
    const fold = Math.sin((i / w) * Math.PI * 3 + 0.6);
    for (let j = 0; j < cut; j++) {
      let col = fold > 0.55 ? CLOTH[3] : fold > -0.15 ? CLOTH[2] : fold > -0.75 ? CLOTH[1] : CLOTH[0];
      if (j < 2) col = fold > -0.15 ? GOLD[2] : GOLD[1];
      else if (j === 2 || j === cut - 1) col = CLOTH[0];
      if (i === w - 1) col = CLOTH[0];
      px(c, x0 + i, top + j, col);
    }
  }
  // moth holes
  for (let k = 0; k < 4; k++) {
    const hx = x0 + rng.int(3, w - 5);
    const hy = top + rng.int(Math.round(h * 0.62), h - 12);
    for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1]]) if (rng.chance(0.8)) c.set(wrap(hx + ox), hy + oy, [0, 0, 0, 0]);
  }
  // crest: a gold ring broken at the upper right, a shard at its heart
  const ey = top + Math.round(h * 0.36);
  const r = Math.max(4, Math.round(w * 0.27));
  for (let a = 0; a < Math.PI * 2; a += 0.02) {
    if (a > 5.1 && a < 5.75) continue;
    for (const rr of [r, r - 1]) px(c, x + Math.cos(a) * rr, ey + Math.sin(a) * rr, a > 2.4 && a < 5.2 ? GOLD[2] : GOLD[1]);
  }
  for (let j = -3; j <= 3; j++) for (let i = -(2 - Math.abs(j) + (Math.abs(j) > 2 ? 1 : 0)); i <= 1 - Math.abs(j) / 2; i++) px(c, x + i, ey + j, i < 0 ? GOLD[2] : GOLD[1]);
  // rod, finials and the chains it hangs from
  wRect(c, x0 - 4, top - 3, w + 8, 2, IRON[3]);
  wRect(c, x0 - 4, top - 1, w + 8, 1, IRON[1]);
  wRect(c, x0 - 6, top - 4, 2, 4, IRON[2]);
  wRect(c, x0 + w + 4, top - 4, 2, 4, IRON[2]);
  chain(c, x0 + 2, 0, top - 3);
  chain(c, x0 + w - 3, 0, top - 3);
}

// ------------------------------------------------------------------ layers

// right of centre, clear of the wave banner, above where the enemy stands
const SEAL_X = 420;
const SEAL_Y = 114;

function sky() {
  const c = layer();
  vGradient(c, 46, 178, cols('#07080e', '#0a0c14', '#0e101a', '#121522', '#171b2a', '#1c2132'));
  const rng = new Rng(SEED + 1);
  // colossal masonry: staggered courses, each block with a faint lit edge
  const BW = 64;
  const BH = 20;
  for (let y = 0; y < 178; y++) {
    const row = Math.floor(y / BH);
    for (let x = 0; x < W; x++) {
      const bx = (x + (row % 2) * (BW / 2)) % BW;
      const by = y % BH;
      if (bx === 0 || by === 0) c.set(x, y, mix(c.get(x, y), hex('#020306'), 0.55));
      else if (bx === 1 || by === 1) c.set(x, y, mix(c.get(x, y), hex('#4a5680'), 0.14));
    }
  }
  for (let i = 0; i < 60; i++) {
    const row = rng.int(2, 8);
    const x0 = rng.int(0, 14) * BW - (row % 2) * (BW / 2) + 2;
    const tone = rng.chance(0.5) ? hex('#3c4770') : hex('#020306');
    for (let y = row * BH + 2; y < (row + 1) * BH; y++) for (let x = x0; x < x0 + BW - 2; x++) c.set(wrap(x), y, mix(c.get(wrap(x), y), tone, 0.13));
  }
  // the sealed gate: a carved ring around a recessed disc, split down its seam
  for (let y = SEAL_Y - 48; y <= SEAL_Y + 48; y++)
    for (let x = SEAL_X - 48; x <= SEAL_X + 48; x++) {
      const d = Math.hypot(x - SEAL_X, y - SEAL_Y);
      const here = c.get(x, y);
      const deg = ((Math.atan2(y - SEAL_Y, x - SEAL_X) * 180) / Math.PI + 360) % 360;
      if (d >= 44 && d < 45.3) c.set(x, y, mix(here, hex('#010204'), 0.75));
      else if (d >= 35 && d < 44) {
        const notch = (deg + 2) % 30 < 4 && d > 37.5 && d < 41.5;
        c.set(x, y, notch ? mix(here, hex('#010204'), 0.7) : mix(here, hex('#5a6896'), d < 36.4 ? 0.46 : 0.27));
      } else if (d >= 33.6 && d < 35) c.set(x, y, mix(here, hex('#010204'), 0.75));
      else if (d < 33.6) {
        const ringLine = Math.abs(d - 22) < 0.7;
        c.set(x, y, ringLine ? mix(here, hex('#52608c'), 0.2) : mix(here, hex('#010204'), 0.3));
      }
    }
  // the fracture: a rift along the seam with cracks racing out across the wall
  const veins: Vein[] = [];
  const arms: [number, number, number][] = [
    [-15, Math.PI + 0.36, 128],
    [3, Math.PI - 0.17, 168],
    [17, Math.PI - 0.72, 52],
    [-9, -0.3, 150],
    [8, 0.2, 190],
    [20, 0.86, 46],
    [-27, -Math.PI / 2 - 0.25, 24],
    [29, Math.PI / 2 + 0.2, 22],
  ];
  for (const [oy, angle, len] of arms) veins.push(...crack(rng, SEAL_X, SEAL_Y + oy, angle, len, 0.05));
  // lesser veins further along the wall
  for (const [x, y, angle, len] of [[66, 134, -0.9, 34], [176, 92, 2.4, 40], [716, 120, 0.5, 60], [880, 96, 2.2, 46]]) veins.push(...crack(rng, x, y, angle, len, 0.08).map((v) => ({ ...v, t: 0.3 + v.t * 0.7 })));
  riftLight(c, veins, { reach: 18, hot: 0.16, yMin: 40, yMax: 174, wrapX: true });
  // the rift itself: a white-hot lens in the seam
  for (let j = -27; j <= 29; j++) {
    const half = 3.2 * Math.pow(Math.cos((j / 30) * (Math.PI / 2)), 0.8);
    for (let i = -Math.ceil(half) - 2; i <= Math.ceil(half) + 2; i++) {
      const a = Math.abs(i);
      const col = a <= half - 1.4 ? hex('#ffffff') : a <= half ? hex('#aef4fa') : a <= half + 1 ? VIOLET[2] : a <= half + 2 ? VIOLET[1] : null;
      if (col) c.set(SEAL_X + i, SEAL_Y + j, col);
    }
  }
  glow(c, SEAL_X, SEAL_Y, 30, VIOLET[1], 0.5, 1.1);
  // dust haze where the wall meets the floor
  for (let y = 140; y < 178; y++) for (let x = 0; x < W; x++) c.set(x, y, hazeMix(c.get(x, y), HAZE, clamp((y - 140) / 36) * 0.6, x, y));
  return c;
}

function far() {
  const c = layer();
  const rng = new Rng(SEED + 10);
  const STEP = 120;
  const R = 53;
  const T = 7;
  const SPRING = 124;
  for (let x = 0; x < W; x++) {
    const dx = x - (Math.floor(x / STEP) * STEP + STEP / 2) + 0.5;
    // position across the pier that straddles the bay boundary (0..14)
    const p = dx > 0 ? dx - R : dx + STEP / 2 + (STEP / 2 - R);
    for (let y = 0; y < 176; y++) {
      const d = y >= SPRING ? Math.abs(dx) : Math.hypot(dx, y - SPRING);
      let col: Col;
      if ((y >= SPRING - 3 && y <= SPRING + 2) || y >= 167) {
        // capital and base bands stand a little proud of the pier
        if (Math.abs(dx) < R - 3) continue;
        col = y === SPRING - 3 || y === 167 ? FAR[3] : y === SPRING + 2 ? FAR[0] : FAR[2];
      } else if (d < R) continue;
      else if (y >= SPRING) {
        col = p < 3 ? FAR[3] : p < 10 ? FAR[2] : FAR[1];
        if ((y - SPRING) % 16 === 15) col = FAR[1];
      } else if (d < R + T) {
        const a = Math.atan2(SPRING - y, dx);
        col = d < R + 1.3 ? (dx < 0 ? FAR[3] : FAR[1]) : d > R + T - 1.2 ? FAR[0] : FAR[2];
        if (((a * 15) / Math.PI) % 1 < 0.14 && d >= R + 1.3) col = FAR[1];
      } else {
        col = FAR[1];
        const row = Math.floor(y / 13);
        if (y % 13 === 0 || (x + (row % 2) * 12) % 24 === 0) col = FAR[0];
      }
      c.set(x, y, hazeMix(col, HAZE, clamp((y - 118) / 56) * 0.65, x, y));
    }
  }
  // age: cracks climbing the piers, a bite out of two arches
  for (const k of [1, 2, 4, 6, 7]) {
    for (const v of crack(rng, k * STEP + rng.int(-4, 4), 166, -Math.PI / 2, rng.int(18, 40), 0.1)) if (c.get(wrap(v.x), Math.round(v.y))[3]) c.set(wrap(v.x), Math.round(v.y), FAR[0]);
  }
  for (const [bx, by, r] of [[212, 86, 9], [690, 80, 11], [455, 92, 7]]) {
    for (let y = by - r; y <= by + r; y++)
      for (let x = bx - r; x <= bx + r; x++) if (Math.abs(x - bx) + Math.abs(y - by) * 1.2 < r + ((x * 7 + y * 13) % 5) - 2) c.set(wrap(x), y, [0, 0, 0, 0]);
  }
  // small watch-fires on every other pier
  for (let k = 0; k < W / STEP; k += 2) {
    const x = k * STEP;
    firelight(c, x, 146, 15, 0.9);
    wRect(c, x - 2, 149, 5, 2, IRON[1]);
    wRect(c, x - 1, 151, 3, 1, IRON[0]);
    wRect(c, x - 1, 146, 3, 3, FIRE[2]);
    px(c, x, 145, FIRE[3]);
    px(c, x, 147, FIRE[4]);
    glow(c, x, 146, 9, FIRE[2], 0.55);
  }
  return c;
}

/** Square pier of coursed stone, running off the top of the view. */
export function pier(c: Canvas, rng: Rng, x: number, w: number, capY: number, base: number) {
  const x0 = Math.round(x - w / 2);
  // springers fanning out above the capital
  for (let y = 0; y < capY; y++) {
    const dy = capY - y;
    const spread = Math.pow(dy, 1.55) / 15;
    const half = w / 2 + 1 + spread;
    const gap = spread - 4;
    for (let i = -Math.ceil(half); i <= half; i++) {
      if (Math.abs(i) < gap) continue;
      const edge = Math.abs(Math.abs(i) - half) < 1.2 || (gap > 0 && Math.abs(Math.abs(i) - gap) < 1.2);
      px(c, x + i, y, edge ? MID[0] : i < 0 ? MID[2] : MID[1]);
    }
  }
  for (let y = capY + 10; y < base - 10; y++) {
    const row = Math.floor((y - capY) / 12);
    for (let i = 0; i < w; i++) {
      const v = (i + 0.5) / w;
      let col = v < 0.1 ? MID[3] : v < 0.62 ? MID[2] : MID[1];
      if ((y - capY) % 12 === 0 || (i + (row % 2) * 6) % 13 === 6) col = v < 0.62 ? MID[1] : MID[0];
      if (i === w - 1) col = MID[0];
      px(c, x0 + i, y, col);
    }
  }
  // chipped corners
  for (let k = 0; k < 7; k++) {
    const y = rng.int(capY + 14, base - 14);
    const left = rng.chance(0.5);
    for (let j = 0; j < rng.int(2, 4); j++) for (let i = 0; i <= (j === 1 ? 1 : 0); i++) c.set(wrap(left ? x0 + i : x0 + w - 1 - i), y + j, [0, 0, 0, 0]);
  }
  slab(c, x, capY, w + 12, 4, MID);
  slab(c, x, capY + 4, w + 8, 3, MID);
  slab(c, x, capY + 7, w + 4, 3, MID);
  slab(c, x, base - 10, w + 4, 2, MID);
  slab(c, x, base - 8, w + 8, 3, MID);
  slab(c, x, base - 5, w + 12, 6, MID);
}

/** Iron fire bowl bracketed to the face of a pier. */
export function sconce(c: Canvas, x: number, y: number) {
  firelight(c, x, y - 6, 30, 1.15);
  wRect(c, x, y + 3, 1, 7, IRON[1]);
  wRect(c, x - 1, y + 9, 3, 2, IRON[2]);
  wRect(c, x - 5, y, 11, 1, IRON[3]);
  wRect(c, x - 4, y + 1, 9, 1, IRON[2]);
  wRect(c, x - 3, y + 2, 7, 1, IRON[1]);
  wRect(c, x - 1, y + 3, 3, 1, IRON[1]);
  for (const i of [-3, -1, 2]) px(c, x + i, y, FIRE[1]);
  flame(c, x, y - 1, FLAME);
  glow(c, x, y - 6, 22, FIRE[2], 0.7);
}

/** What is left of a lower arcade: one pier, half an arch, and a stump. */
export function brokenArch(c: Canvas, rng: Rng, x0: number, x1: number, base: number, spring: number) {
  const cx = (x0 + x1) / 2;
  const R = (x1 - x0) / 2 - 6;
  const T = 8;
  const w = 13;
  for (let y = spring - R - T - 1; y <= spring; y++)
    for (let x = x0 - 8; x <= x1; x++) {
      const d = Math.hypot(x - cx, y - spring);
      if (d < R || d >= R + T) continue;
      const a = Math.atan2(spring - y, x - cx);
      // keep the left haunch to just past the crown, with a ragged end
      if (a < Math.PI * 0.4 + (((Math.round(d) * 5) % 4) - 1.5) * 0.045) continue;
      let col = d < R + 1.4 ? MID[0] : d > R + T - 1.5 ? MID[3] : MID[2];
      if (((a * 11) / Math.PI) % 1 < 0.13 && d >= R + 1.4) col = MID[1];
      px(c, x, y, col);
    }
  // standing pier with its impost
  for (let y = spring; y < base; y++)
    for (let i = 0; i < w; i++) {
      let col = i < 2 ? MID[3] : i < 8 ? MID[2] : MID[1];
      if ((y - spring) % 11 === 5) col = i < 8 ? MID[1] : MID[0];
      if (i === w - 1) col = MID[0];
      px(c, x0 - 6 + i, y, col);
    }
  slab(c, x0, spring - 2, w + 6, 3, MID);
  slab(c, x0, base - 5, w + 6, 6, MID);
  // the stump of its partner
  const top = base - rng.int(20, 26);
  for (let i = 0; i < w; i++) {
    const jag = top + Math.round(i * 0.7) + (i % 4 === 1 ? 2 : 0);
    for (let y = jag; y < base; y++) {
      let col = i < 2 ? MID[3] : i < 8 ? MID[2] : MID[1];
      if (y === jag) col = MID[3];
      if (i === w - 1) col = MID[0];
      px(c, x1 - 6 + i, y, col);
    }
  }
  slab(c, x1, base - 5, w + 6, 6, MID);
  // fallen voussoirs between them
  const rubble = cols('#161a25', '#262e3d', '#384355', '#50607a');
  for (let k = 0; k < 6; k++) place(c, boulder(rng, rng.int(9, 20), rng.int(5, 11), rubble, MID[0]), lerp(x0 + 20, x1 - 10, (k + rng.range(0, 0.8)) / 6), base + 1);
}

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  const base = HORIZON + 4;
  const piers = [70, 310, 550, 790];
  brokenArch(c, rng, 622, 722, base, 112);
  banner(c, rng, 126, 80, 30, 66);
  banner(c, rng, 910, 76, 26, 58);
  for (const x of piers) pier(c, rng, x, 24, 78, base);
  for (const x of piers) sconce(c, x, 128);
  // chains left hanging where lamps once were
  for (const [x, len, hook] of [[150, 96, true], [352, 74, false], [488, 110, true], [598, 88, true], [745, 74, false], [846, 100, true], [34, 108, true]] as const) {
    chain(c, x, 0, len);
    if (!hook) continue;
    wRect(c, x - 2, len, 5, 1, IRON[3]);
    wRect(c, x - 2, len + 1, 1, 4, IRON[3]);
    wRect(c, x + 2, len + 1, 1, 4, IRON[2]);
    wRect(c, x - 1, len + 5, 3, 1, IRON[2]);
  }
  // a toppled pier in the last bay
  const lay = cols('#161a25', '#262e3d', '#384355', '#50607a');
  for (const [x, w, h] of [[856, 34, 15], [890, 22, 12], [832, 16, 9], [250, 14, 8]]) place(c, boulder(rng, w, h, lay, MID[0]), x, base + 1);
  // dust hanging low over the floor
  mist(c, 167, 6, hex('#3a4460'), SEED + 26, 0.42);
  return c;
}

/** Fluted round column. Returns nothing; draws from `top` down to `base`. */
export function column(c: Canvas, rng: Rng, x: number, w: number, top: number, base: number, broken = false) {
  const x0 = Math.round(x - w / 2);
  const flute = (i: number) => Math.floor((Math.asin(clamp(((i + 0.5) / w) * 2 - 1, -1, 1)) / Math.PI + 0.5) * 9);
  // a broken shaft ends in a slanting break of a few rough steps
  const jag = Array.from({ length: w }, (_, i) => (broken ? top + Math.round(i * 0.3) + [0, 3, 1, 6, 4, 9, 5][Math.floor(i / 6) % 7] : top));
  for (let i = 0; i < w; i++) {
    const v = (i + 0.5) / w;
    for (let y = jag[i]; y < base; y++) {
      // lit from the left, with a thin bounce of light on the shadowed edge
      let k = v < 0.08 ? 3 : v < 0.38 ? 2 : v < 0.7 ? 1 : v < 0.93 ? 0 : 1;
      if (flute(i) !== flute(i + 1)) k = Math.max(0, k - 1);
      else if (i > 0 && flute(i - 1) !== flute(i) && k < 3 && v < 0.6) k += 1;
      if ((base - y) % 30 === 0) k = Math.max(0, k - 1);
      else if ((base - y) % 30 === 29 && k > 0 && k < 3 && v < 0.4) k += 1;
      if (broken && y === jag[i]) k = Math.min(3, k + 1);
      px(c, x0 + i, y, NEAR[k]);
    }
  }
  px(c, x0 + w - 1, base - 1, NEAR[0]);
  // cracks and missing chips
  const lo = broken ? top + 16 : 70;
  for (let n = 0; n < 2; n++) {
    for (const v of crack(rng, x + rng.int(-w / 3, w / 3), rng.int(lo, base - 26), Math.PI / 2 + rng.range(-0.3, 0.3), rng.int(10, 22), 0)) {
      const vx = wrap(v.x);
      const vy = Math.round(v.y);
      if (vy >= base - 2 || c.get(vx, vy)[3] === 0 || Math.abs(v.x - x) > w / 2 - 2) continue;
      c.set(vx, vy, NEAR[0]);
      if (v.w === 1 && Math.abs(v.x + 1 - x) < w / 2 - 2) c.set(wrap(v.x + 1), vy, mix(c.get(wrap(v.x + 1), vy), NEAR[3], 0.35));
    }
  }
  for (let n = 0; n < 5; n++) {
    const left = rng.chance(0.5);
    const y = rng.int(lo, base - 12);
    const depthPx = rng.int(2, 4);
    for (let j = 0; j < depthPx * 2; j++) for (let i = 0; i < depthPx - Math.abs(j - depthPx) + 1; i++) c.set(wrap(left ? x0 + i : x0 + w - 1 - i), y + j, [0, 0, 0, 0]);
  }
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 6;
  const W_COL = 38;
  // two standing giants and one that fell
  for (const x of [190, 510]) {
    column(c, rng, x, W_COL, 0, base - 16);
    slab(c, x, base - 16, W_COL + 6, 3, NEAR);
    slab(c, x, base - 13, W_COL + 2, 2, NEAR);
    slab(c, x, base - 11, W_COL + 10, 4, NEAR);
    slab(c, x, base - 7, W_COL + 16, 8, NEAR);
  }
  const bx = 830;
  column(c, rng, bx, W_COL, base - 62, base - 16, true);
  slab(c, bx, base - 16, W_COL + 6, 3, NEAR);
  slab(c, bx, base - 13, W_COL + 2, 2, NEAR);
  slab(c, bx, base - 11, W_COL + 10, 4, NEAR);
  slab(c, bx, base - 7, W_COL + 16, 8, NEAR);
  // its drums, where they came to rest
  for (const [dx, w, h] of [[58, 34, 26], [-66, 30, 20]]) {
    const x0 = bx + dx - w / 2;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const v = (j + 0.5) / h;
        // rounded ends of a drum lying on its side
        const inset = Math.round((1 - Math.sqrt(1 - Math.pow(v * 2 - 1, 2))) * 3);
        if (i < inset || i >= w - inset) continue;
        let k = v < 0.12 ? 3 : v < 0.45 ? 2 : v < 0.82 ? 1 : 0;
        if (j % 5 === 4) k = Math.max(0, k - 1);
        if (i === w - 1 - inset) k = 0;
        px(c, x0 + i, base - h + j + 1, NEAR[k]);
      }
  }
  // rubble banked against the bases
  const rock = cols('#0c0e15', '#181d28', '#28303f', '#465468');
  for (const x of [152, 228, 474, 548, 782, 882, 930, 340, 660, 60]) place(c, boulder(rng, rng.int(12, 30), rng.int(6, 15), rock, hex('#06070b')), x + rng.int(-6, 6), base + 1);
  // Gate shards lodged in the wreckage, still lit from within
  for (const [x, size] of [[330, 12], [640, 17], [950, 11]]) crystalCluster(c, rng, x, base, size, cols('#3a1c78', '#7a3ff0', '#b07cff', '#f0e0ff'), hex('#5a34c0'));
  // heavy chains swaying down from the dark
  for (const [x, len] of [[40, 104], [262, 72], [346, 118], [600, 92], [756, 84]]) {
    chain(c, x, 0, len, cols('#040508', '#0e1017', '#1c202b', '#343a4a'));
    wRect(c, x - 1, len, 3, 3, hex('#343a4a'));
    px(c, x, len + 1, hex('#040508'));
  }
  return c;
}

/** Standing tripod brazier with its feet on the flagstones. */
export function brazier(c: Canvas, x: number, base: number) {
  for (const s of [-1, 1]) {
    wLine(c, x + s * 7, base, x + s * 3, base - 15, IRON[2]);
    wLine(c, x + s * 7 + 1, base, x + s * 3 + 1, base - 15, IRON[0]);
  }
  wRect(c, x, base - 14, 1, 13, IRON[1]);
  wRect(c, x - 4, base - 7, 9, 1, IRON[2]);
  wRect(c, x - 9, base - 20, 19, 1, IRON[3]);
  wRect(c, x - 8, base - 19, 17, 2, IRON[2]);
  wRect(c, x - 7, base - 17, 15, 1, IRON[1]);
  wRect(c, x - 5, base - 16, 11, 1, IRON[1]);
  wRect(c, x - 3, base - 15, 7, 1, IRON[0]);
  for (const i of [-6, -3, 1, 4, 7]) px(c, x + i, base - 20, FIRE[1]);
  for (const i of [-5, 0, 5]) px(c, x + i, base - 20, FIRE[3]);
  flame(c, x - 3, base - 21, FLAME_SMALL);
  flame(c, x + 4, base - 21, FLAME_SMALL);
  flame(c, x, base - 21, FLAME);
  glow(c, x, base - 27, 20, FIRE[2], 0.75);
}

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  const ramp = cols('#828999', '#767d8d', '#6a7182', '#5f6677', '#555c6d');
  const JOINT = hex('#2a2e3a');
  const LIP = hex('#c0c7d2');
  const DIRT = hex('#3b3f4b');
  // flagstones: courses deepen toward the viewer, joints staggered
  const N = 11;
  const rows = Array.from({ length: N + 1 }, (_, k) => Math.round(HORIZON + (H - HORIZON) * Math.pow(k / N, 1.45)));
  for (let k = 0; k < N; k++) {
    const y0 = rows[k];
    const y1 = rows[k + 1];
    const d = depth((y0 + y1) / 2);
    const count = Math.round(W / lerp(24, 62, d));
    const sw = W / count;
    const off = rng.range(0, sw);
    const p = d * (ramp.length - 1);
    const base = mix(ramp[Math.floor(p)], ramp[Math.min(ramp.length - 1, Math.floor(p) + 1)], p - Math.floor(p));
    for (let i = 0; i < count; i++) {
      const xa = Math.round(off + i * sw);
      const xb = Math.round(off + (i + 1) * sw);
      const v = rng.range(-1, 1);
      const gone = k > 1 && rng.chance(0.04);
      const tone = gone ? DIRT : v > 0 ? mix(base, hex('#aab1bd'), v * 0.2) : mix(base, hex('#3f4553'), -v * 0.22);
      for (let y = y0; y < y1; y++)
        for (let x = xa; x < xb; x++) {
          let col = tone;
          if (y === y0 || x === xa) col = mix(tone, JOINT, 0.62);
          else if (gone ? y === y0 + 1 : y === y0 + 1 || x === xa + 1) col = mix(tone, gone ? JOINT : LIP, gone ? 0.5 : 0.2);
          c.set(wrap(x), y, col);
        }
    }
  }
  // dust and old stains drifting across the slabs
  blotches(c, rng, 70, hex('#a4aab4'), hex('#434957'), 0.13);
  // hairline cracks with a lit lower lip
  scatter(rng, 46, HORIZON + 8, H - 4, (x, y, d) => {
    const len = Math.round(lerp(6, 26, d) * rng.range(0.6, 1.2));
    let yy = y;
    for (let k = 0; k < len; k++) {
      if (rng.chance(0.3)) yy += rng.chance(0.5) ? 1 : -1;
      const xx = wrap(x + k);
      if (yy <= HORIZON + 3 || yy >= H - 1) continue;
      c.set(xx, yy, mix(c.get(xx, yy), JOINT, 0.6));
      c.set(xx, yy + 1, mix(c.get(xx, yy + 1), LIP, 0.2));
    }
  });
  // grit and chips of fallen stone
  scatter(rng, 70, HORIZON + 6, H - 3, (x, y, d) => {
    px(c, x, y, hex('#a9b0bc'));
    px(c, x + 1, y, JOINT);
    if (d > 0.4 && rng.chance(0.4)) {
      px(c, x, y - 1, hex('#bcc3ce'));
      px(c, x + 1, y - 1, hex('#8e95a2'));
      px(c, x + 2, y, JOINT);
    }
  });
  // rift-light seeping up through the floor
  for (const [x, y, angle, len] of [[150, 204, 0.18, 54], [610, 296, -0.12, 70], [850, 236, 0.3, 44], [395, 262, -0.2, 40]]) {
    const veins = crack(rng, x, y, angle, len, 0.07).map((v) => ({ ...v, y: y + (v.y - y) * 0.45, t: 0.35 + v.t * 0.65 }));
    riftLight(c, veins, { reach: 7, hot: 0, power: 0.8, yMin: HORIZON + 4, wrapX: true });
  }
  // the kerb the wall stands on, and its shadow on the floor
  for (let x = 0; x < W; x++) {
    const joint = x % 40 === 17;
    c.set(x, 164, hex('#687387'));
    for (let y = 165; y < 170; y++) c.set(x, y, joint ? hex('#10131a') : y === 165 ? hex('#3c4557') : hex('#262c3a'));
    c.set(x, 170, mix(c.get(x, 170), hex('#0c0e14'), 0.6));
    c.set(x, 171, mix(c.get(x, 171), hex('#0c0e14'), 0.3));
  }
  // braziers along the back of the floor, each with its pool of light
  for (const x of [240, 560, 880]) {
    firelight(c, x, 184, 58, 1, 0.2);
    firelight(c, x, 167, 26, 0.9, 0.3);
    wEllipse(c, x, 180, 10, 2, mix(hex('#1a1d28'), WARM, 0.1));
    brazier(c, x, 180);
  }
  return c;
}

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const rock = cols('#06070b', '#0f121a', '#1b202c', '#2b3342');
  for (const x of spread(rng, 6, 0.35, 40)) place(c, boulder(rng, rng.int(24, 50), rng.int(9, 18), rock, hex('#030406')), x, H + 1);
  // a column drum half out of frame
  const dx = 330;
  for (let j = 0; j < 19; j++)
    for (let i = 0; i < 46; i++) {
      const v = (j + 0.5) / 22;
      const inset = Math.round((1 - Math.sqrt(1 - Math.pow(Math.min(1, v * 2 - 1), 2))) * 4);
      if (i < inset || i >= 46 - inset) continue;
      let k = v < 0.14 ? 3 : v < 0.5 ? 2 : 1;
      if (j % 5 === 3) k = Math.max(0, k - 1);
      if (i >= 46 - inset - 1 || i === inset) k = 0;
      px(c, dx + i, H - 19 + j, rock[k]);
    }
  // a banner that came down with the roof: pole, cloth, the broken-ring crest
  const fx = 610;
  const cloth = cols('#2a0a10', '#4a1218', '#6e1a20', '#8a2626');
  for (let i = 0; i < 64; i++) {
    const top = H - 15 + Math.round(i * 0.1 + Math.sin(i * 0.33) * 2.2);
    for (let y = top; y < H; y++) {
      const fold = Math.sin(i * 0.33 + (y - top) * 0.25);
      let col = fold > 0.5 ? cloth[3] : fold > -0.2 ? cloth[2] : fold > -0.8 ? cloth[1] : cloth[0];
      if (y === top) col = cloth[3];
      if (i === 0 || i === 63) col = cloth[0];
      px(c, fx + i, y, col);
    }
  }
  for (let a = 0; a < Math.PI * 2; a += 0.03) {
    if (a > 5 && a < 5.7) continue;
    px(c, fx + 30 + Math.cos(a) * 8, H - 4 + Math.sin(a) * 4, hex('#8a6a24'));
    px(c, fx + 30 + Math.cos(a) * 7, H - 4 + Math.sin(a) * 3.4, hex('#b88a30'));
  }
  wLine(c, fx - 14, H - 19, fx + 74, H - 9, hex('#3a3024'));
  wLine(c, fx - 14, H - 18, fx + 74, H - 8, hex('#17130e'));
  wRect(c, fx - 17, H - 21, 4, 4, hex('#8a6a24'));
  return c;
}

export const vault: Theme = {
  id: 'vault',
  name: 'Vault of Echoes',
  ambient: '#ece6f4',
  shadow: '#171a24',
  particles: 'ambient/rising-embers',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
