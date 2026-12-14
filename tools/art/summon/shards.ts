/** The Gate shards drawn large, and the crack that runs through them as they break. */
import { Canvas, Rng, darken, hex, mix } from '../lib/canvas.ts';
import { crack } from '../lib/rift.ts';
import { type Col, cols, fillPoly, white } from './lib.ts';

export const SHARD = { w: 40, h: 56 };
type P = readonly [number, number];

// Same ramps as the small shard_* icons in the UI atlas (dark -> light).
const RAMP = {
  stone: cols('#2a2f42', '#555c74', '#8a93a6', '#c2c9d6'),
  arcane: cols('#16336b', '#1f4f9e', '#4fb3ff', '#b8e4ff'),
  astral: cols('#3a1c70', '#5a2ea0', '#b266ff', '#e0c2ff'),
  mythic: cols('#b0303a', '#c8892a', '#f2c14e', '#fff0b0'),
  event: cols('#7a2c0c', '#d27a24', '#ffc857', '#fff4c8'),
};
/** The crimson ribbon on the Event Shard, dark -> light. */
const RIBBON = cols('#3d0a17', '#7c1a2e', '#c8303f', '#ff7d7a');

const blank = () => new Canvas(SHARD.w, SHARD.h);
const shine = (r: Col[]) => mix(r[3], hex('#ffffff'), 0.65);

function facets(c: Canvas, r: Col[], list: [P[], number][]) {
  for (const [poly, tone] of list) fillPoly(c, poly, r[tone]);
}

/** Bright line along a ridge, only on pixels the crystal already covers. */
function ridge(c: Canvas, a: P, b: P, col: Col) {
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(a[0] + ((b[0] - a[0]) * i) / n);
    const y = Math.round(a[1] + ((b[1] - a[1]) * i) / n);
    if (c.get(x, y)[3]) c.set(x, y, col);
  }
}

function sparkle(c: Canvas, x: number, y: number, col: Col, big = false) {
  c.set(x, y, hex('#ffffff'));
  for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) c.set(x + ox, y + oy, col);
  if (big) for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) c.set(x + ox, y + oy, col);
}

const finish = (c: Canvas, r: Col[]) => c.outline(darken(r[0], 0.6));

/** Stone: a blunt, heavy chunk of the Gate with one chip broken off. */
function stone(): Canvas {
  const r = RAMP.stone;
  const c = blank();
  const C: P = [19, 23];
  const D: P = [22, 38];
  facets(c, r, [
    [[[13, 9], [24, 5], C, [8, 18]], 3],
    [[[24, 5], [32, 13], C], 2],
    [[[32, 13], [35, 27], D, C], 1],
    [[[8, 18], C, D, [11, 46], [6, 32]], 2],
    [[[35, 27], [31, 43], [21, 51], D], 0],
    [[D, [21, 51], [11, 46]], 1],
    [[[33, 45], [37, 43], [38, 50], [34, 53]], 2],
  ]);
  ridge(c, [8, 18], C, shine(r));
  ridge(c, [24, 5], C, r[3]);
  ridge(c, C, D, r[3]);
  fillPoly(c, [[35, 47], [38, 50], [34, 53]], r[1]);
  // pits and grit
  for (const [x, y] of [[14, 14], [17, 12], [11, 27], [13, 36], [16, 31], [26, 12], [28, 22]]) c.set(x, y, r[1]);
  for (const [x, y] of [[26, 32], [29, 36], [24, 44], [17, 42]]) c.set(x, y, darken(r[0], 0.3));
  return finish(c, r);
}

/** Arcane: a tall clean prism with two splinters at its foot. */
function arcane(): Canvas {
  const r = RAMP.arcane;
  const c = blank();
  const T: P = [20, 2];
  const B: P = [19, 54];
  const L1: P = [12, 15];
  const L2: P = [11, 39];
  const R1: P = [28, 13];
  const R2: P = [29, 37];
  const I1: P = [18, 17];
  const I2: P = [17, 42];
  facets(c, r, [
    [[T, L1, I1], 3],
    [[T, I1, R1], 2],
    [[L1, I1, I2, L2], 2],
    [[I1, R1, R2, I2], 1],
    [[L2, I2, B], 1],
    [[I2, R2, B], 0],
    [[[5, 41], [8, 35], [10, 43], [7, 49]], 2],
    [[[31, 43], [35, 39], [36, 47], [33, 52]], 1],
  ]);
  ridge(c, T, I1, shine(r));
  ridge(c, I1, I2, r[3]);
  ridge(c, L1, I1, r[3]);
  ridge(c, [14, 19], [13, 35], shine(r));
  ridge(c, [5, 41], [8, 35], r[3]);
  ridge(c, [31, 43], [35, 39], r[2]);
  sparkle(c, 31, 8, r[3]);
  return finish(c, r);
}

/** Astral: a four-pointed star crystal with motes circling it. */
function astral(): Canvas {
  const r = RAMP.astral;
  const c = blank();
  const C: P = [20, 28];
  const N: P = [20, 2];
  const S: P = [20, 54];
  const W: P = [3, 28];
  const E: P = [37, 28];
  const a: P = [26, 21];
  const b: P = [26, 35];
  const d: P = [14, 21];
  const e: P = [14, 35];
  facets(c, r, [
    [[N, d, C], 3],
    [[N, C, a], 1],
    [[a, E, C], 2],
    [[C, E, b], 0],
    [[C, b, S], 1],
    [[C, S, e], 2],
    [[e, W, C], 1],
    [[W, d, C], 2],
  ]);
  ridge(c, N, C, shine(r));
  ridge(c, W, C, r[3]);
  ridge(c, C, E, r[3]);
  ridge(c, C, S, r[2]);
  // a white heart
  for (let j = -3; j <= 3; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) * 1.5 + Math.abs(j) <= 3) c.set(20 + i, 28 + j, hex('#ffffff'));
  sparkle(c, 7, 11, r[3], true);
  sparkle(c, 33, 13, r[3]);
  sparkle(c, 32, 45, r[3], true);
  sparkle(c, 8, 44, r[2]);
  return finish(c, r);
}

/** Mythic: a crowned gem of gold with a ruby heart, ringed by its own halo. */
function mythic(): Canvas {
  const r = RAMP.mythic;
  const c = blank();
  const ring = (front: boolean) => {
    for (let t = 0; t < Math.PI * 2; t += 0.01) {
      if (Math.sin(t) > 0 !== front) continue;
      const x = 20 + Math.cos(t) * 18.5;
      const y = 27 + Math.sin(t) * 5.2 - Math.cos(t) * 2.2;
      c.set(x, y, front ? r[3] : r[1]);
      c.set(x, y + 1, front ? r[2] : darken(r[1], 0.3));
    }
  };
  ring(false);
  const tip: P = [20, 53];
  facets(c, r, [
    [[[10, 15], [14, 6], [17, 13], [20, 3], [20, 23], [7, 23]], 3],
    [[[20, 3], [23, 13], [26, 6], [30, 15], [33, 23], [20, 23]], 2],
    [[[7, 23], [14, 23], tip], 2],
    [[[14, 23], [20, 23], tip], 3],
    [[[20, 23], [26, 23], tip], 1],
    [[[26, 23], [33, 23], tip], 0],
  ]);
  ridge(c, [7, 23], [33, 23], shine(r));
  ridge(c, [20, 3], [20, 22], shine(r));
  ridge(c, [14, 24], tip, r[3]);
  ridge(c, [26, 24], tip, darken(r[0], 0.15));
  ridge(c, [20, 24], tip, r[2]);
  // ruby heart set in the crown
  for (let j = -4; j <= 4; j++) for (let i = -3; i <= 3; i++) if (Math.abs(i) * 1.3 + Math.abs(j) <= 4) c.set(20 + i, 15 + j, i < 0 && j < 1 ? hex('#ff9a8f') : i > 0 && j > 0 ? hex('#7a1c2a') : hex('#e5484d'));
  ring(true);
  for (const [x, y] of [[4, 31], [35, 23]]) {
    c.set(x, y, hex('#ffffff'));
    c.set(x + 1, y, r[3]);
  }
  sparkle(c, 6, 9, r[3], true);
  sparkle(c, 34, 42, r[3]);
  sparkle(c, 33, 7, r[2]);
  return finish(c, r);
}

/**
 * Event – Legendary: a gift of the Gate. A gold gem bound with a crimson ribbon
 * and sealed at its heart, so breaking it breaks the seal.
 */
function eventLegendary(): Canvas {
  const r = RAMP.event;
  const rb = RIBBON;
  const c = blank();
  const T: P = [20, 1];
  const B: P = [20, 55];
  const UL: P = [7, 16];
  const UR: P = [33, 16];
  const LL: P = [7, 38];
  const LR: P = [33, 38];
  const FL: P = [15, 19];
  const FR: P = [25, 19];
  const GL: P = [15, 41];
  const GR: P = [25, 41];
  facets(c, r, [
    [[T, UL, FL], 3],
    [[T, FL, FR], 3],
    [[T, FR, UR], 2],
    [[UL, FL, GL, LL], 2],
    [[FL, FR, GR, GL], 2],
    [[FR, UR, LR, GR], 1],
    [[LL, GL, B], 1],
    [[GL, GR, B], 1],
    [[GR, LR, B], 0],
  ]);
  ridge(c, T, FL, shine(r));
  ridge(c, UL, FL, r[3]);
  ridge(c, FL, FR, r[3]);
  ridge(c, FL, GL, r[3]);
  ridge(c, FR, GR, r[1]);
  ridge(c, T, FR, r[3]);
  ridge(c, GL, B, r[2]);
  ridge(c, [11, 21], [11, 36], shine(r));
  // the ribbon round its waist, following the faces
  const band: [P[], Col][] = [
    [[[7, 24], [15, 27], [15, 32], [7, 29]], rb[2]],
    [[[15, 27], [25, 27], [25, 32], [15, 32]], rb[2]],
    [[[25, 27], [33, 24], [33, 29], [25, 32]], rb[1]],
  ];
  for (const [poly, col] of band) fillPoly(c, poly, col);
  ridge(c, [7, 24], [15, 27], rb[3]);
  ridge(c, [15, 27], [25, 27], rb[3]);
  ridge(c, [25, 27], [33, 24], rb[2]);
  ridge(c, [7, 29], [15, 32], rb[0]);
  ridge(c, [15, 32], [25, 32], rb[0]);
  ridge(c, [25, 32], [33, 29], rb[0]);
  // two tails hanging from the seal, cut like swallowtails
  fillPoly(c, [[17, 32], [20, 33], [17, 45], [15, 42], [13, 45]], rb[2]);
  fillPoly(c, [[20, 33], [23, 32], [27, 45], [25, 42], [23, 45]], rb[1]);
  ridge(c, [17, 32], [13, 45], rb[3]);
  ridge(c, [23, 32], [27, 45], rb[0]);
  // the seal, with the Gate's star pressed into it
  for (let j = -5; j <= 5; j++)
    for (let i = -5; i <= 5; i++) {
      const d = Math.hypot(i, j);
      if (d > 5.2) continue;
      c.set(20 + i, 29 + j, d > 4.2 ? rb[0] : i + j < -3 ? rb[3] : i + j > 3 ? rb[1] : rb[2]);
    }
  for (let k = -3; k <= 3; k++) {
    c.set(20 + k, 29, Math.abs(k) < 2 ? r[3] : r[2]);
    c.set(20, 29 + k, Math.abs(k) < 2 ? r[3] : r[2]);
  }
  c.set(20, 29, hex('#ffffff'));
  sparkle(c, 6, 7, r[3], true);
  sparkle(c, 34, 9, r[2]);
  sparkle(c, 34, 47, r[3], true);
  sparkle(c, 5, 45, r[2]);
  return finish(c, r);
}

export function shards(): Record<'stone' | 'arcane' | 'astral' | 'mythic' | 'event_legendary', Canvas> {
  return { stone: stone(), arcane: arcane(), astral: astral(), mythic: mythic(), event_legendary: eventLegendary() };
}

export const CRACK_FRAMES = 4;

/**
 * Crack overlay, four frames left to right, white. Drawn only where every
 * shard has body, so the one strip can sit on any of them.
 */
export function crackStrip(all: Canvas[]): Canvas {
  const strip = new Canvas(SHARD.w * CRACK_FRAMES, SHARD.h);
  const solid = (x: number, y: number) => all.every((s) => [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].every(([ox, oy]) => s.get(x + ox, y + oy)[3] === 255));
  const rng = new Rng(9400);
  const cx = 20;
  const cy = 27;
  const lines = [
    crack(rng, cx, cy, -Math.PI / 2 + 0.1, 20, 0.14),
    crack(rng, cx, cy, Math.PI / 2 - 0.1, 21, 0.14),
    crack(rng, cx, cy, Math.PI + 0.25, 8, 0),
    crack(rng, cx, cy, -0.2, 8, 0),
    crack(rng, cx, cy - 5, -0.9, 6, 0),
    crack(rng, cx, cy + 6, Math.PI - 0.8, 6, 0),
  ];
  for (let f = 0; f < CRACK_FRAMES; f++) {
    const grown = [0.3, 0.55, 0.8, 1][f];
    const frame = new Canvas(SHARD.w, SHARD.h);
    lines.forEach((line, n) => {
      // side cracks open later than the main split
      const delay = n < 2 ? 0 : n < 4 ? 0.3 : 0.6;
      for (const v of line) {
        const order = delay + (v.w === 1 ? v.t : 0.4 + v.t * 0.6) * (1 - delay);
        if (order > grown || !solid(Math.round(v.x), Math.round(v.y))) continue;
        frame.set(v.x, v.y, white(255));
      }
    });
    // light forcing its way out as the shard gives
    if (f >= 2) {
      const lit = frame.clone().outline(white(f === 3 ? 170 : 90));
      for (let y = 0; y < SHARD.h; y++) for (let x = 0; x < SHARD.w; x++) if (frame.get(x, y)[3] === 0 && lit.get(x, y)[3] && solid(x, y)) frame.set(x, y, lit.get(x, y));
    }
    if (f === 3) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) <= 2) frame.set(cx + i, cy + j, white(255));
    strip.blit(frame, f * SHARD.w, 0);
  }
  return strip;
}
