/**
 * Panel 6, "banner": the dark between the realms, lit only by a rift closing
 * overhead. On a broken rock adrift in it stands a lone cloaked figure, the
 * Commander, seen from behind, holding the war banner up into the wind; from
 * the crest one thread of light climbs into the rift and draws it shut.
 */
import { noise2D } from '../summon/lib.ts';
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
  bayer,
  centreOn,
  clamp,
  cols,
  crystals,
  fbm1D,
  fbm2D,
  glowAt,
  hash,
  hex,
  layer,
  poly,
  smooth,
} from './kit.ts';
import { BODY, Fig, NEAR, lightFigures, paintFlag } from './figures.ts';

const SEED = 9600;
/** The rock and its rider sit on the mid layer, centred mid-slide. */
const CX = Math.round(centreOn('mid'));
/** The rock's top, and where on it the Commander stands. */
const GROUND = 176;
const FEET = CX - 4;
/** The rift overhead: centre, half its length, how far its lips still stand open. */
const RIFT_AT = { x: CX - 20, y: 32, half: 56, open: 4.2 };
/** The rift's x on the back layer, which slides half as far as the mid layer. */
const RIFT_BACK = RIFT_AT.x + Math.round(centreOn('back') - centreOn('mid'));
/** The banner: the pole's height above the feet, then the cloth (see paintFlag). */
const POLE = 116;
const FLAG = { len: 70, h: 34, dir: -1, amp: 4, wave: 28, phase: 0.9, droop: 3 };

const VOID = cols('#030208', '#06040f', '#0a0718', '#100a24', '#170e32', '#201342', '#2c1a54', '#3a2268');
const STONE = cols('#07050e', '#0e0a1a', '#171128', '#221a3a', '#33285a', '#4e3e80');
const FAR_STONE = cols('#07050d', '#0e0a1c', '#1a1430', '#2a2148', '#3e3268');
/** The Commander's cloak, deep red going to black in the folds. */
const CLOAK = cols('#1a0a1c', '#2a0f26', '#3e1630', '#5a2040');
const RIM = { hot: hex('#f4e8ff'), warm: hex('#b48cff'), dim: hex('#6a48b0'), cool: hex('#2a1c50') };
const WHITE: Col = [255, 255, 255, 255];

/** The rift's centre line: a jag across the dark, tilted a little. */
const RIFT_Y = (() => {
  const rng = new Rng(SEED + 10);
  const pts: [number, number][] = [];
  for (let x = RIFT_AT.x - RIFT_AT.half * 1.6; x <= RIFT_AT.x + RIFT_AT.half * 1.6 + 8; x += rng.int(4, 8))
    pts.push([x, RIFT_AT.y + rng.range(-2, 2) + ((x - RIFT_AT.x) / RIFT_AT.half) * 2]);
  return (x: number) => {
    let i = 0;
    while (i < pts.length - 2 && pts[i + 1][0] < x) i++;
    const [[x0, y0], [x1, y1]] = [pts[i], pts[i + 1]];
    return y0 + (y1 - y0) * clamp((x - x0) / (x1 - x0));
  };
})();

/* ------------------------------------------------------------------ back */

/** A far rock: dim and small, lit on top by the rift like the near one. */
function islet(c: Canvas, x: number, top: number, w: number, depth: number, seed: number) {
  const n = fbm1D(seed, 512, 9, 2);
  const m = layer();
  for (let px = Math.round(x - w / 2); px <= x + w / 2; px++) {
    const u = (px - x) / (w / 2);
    const t = Math.round(top + Math.abs(u) ** 3 * 2 + (n(px * 3) - 0.5) * 1.2);
    const spike = Math.max(0, 1 - Math.abs(u - (n(1) - 0.5)) / 0.3) * 0.5;
    const b = Math.round(top + 1 + depth * (Math.pow(Math.max(0, 1 - Math.abs(u) ** 1.3), 1.3) * (0.8 + 0.4 * n(px * 7)) + spike));
    for (let py = t; py <= b; py++) m.set(px, py, WHITE);
  }
  for (let py = 0; py < H; py++)
    for (let px = Math.round(x - w / 2); px <= x + w / 2; px++) {
      if (!m.get(px, py)[3]) continue;
      const lit = !m.get(px, py - 1)[3];
      c.set(px, py, lit ? hex('#6a58a8') : bands(FAR_STONE, 0.8 - ((py - top) / (depth + 2)) * 0.9, px, py, 3));
    }
}

function back(): Canvas {
  const c = layer();
  const wisp = noise2D(SEED + 1, 26);
  const fine = noise2D(SEED + 2, 8);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // The void breathes violet around the rift ...
      const halo = clamp(1 - Math.hypot((x - RIFT_BACK) / 280, (y - RIFT_AT.y) / 190)) ** 1.6;
      // ... and pours a soft column of it down over the rock.
      const s = clamp((y - RIFT_AT.y) / (GROUND - RIFT_AT.y));
      const cone = y < RIFT_AT.y ? 0 : clamp(1 - Math.abs(x - RIFT_BACK - 16 * s) / (22 + 64 * s)) ** 1.4 * (1 - 0.45 * s);
      // Dust adrift on the wind, stretched along it, lit where the light falls.
      const dust = Math.max(0, wisp(x * 0.35, y) * 0.75 + fine(x * 0.5, y) * 0.25 - 0.52) * 2.2;
      const t = 0.08 + halo * 0.6 + cone * 0.5 + dust * (0.08 + halo * 0.5 + cone * 0.5);
      c.set(x, y, bands(VOID, t, x, y, 3));
    }
  // Far motes of light.
  const rng = new Rng(SEED + 3);
  for (let i = 0; i < 150; i++) {
    const x = rng.int(0, W - 1);
    const y = rng.int(0, H - 1);
    const b = rng.float();
    c.set(x, y, b > 0.92 ? hex('#d8c4ff') : b > 0.6 ? hex('#6a50a8') : hex('#3a2a6a'));
  }
  // Far off, other pieces of the broken world drifting in the dark.
  for (const [x, top, w, d] of [
    [70, 128, 40, 24],
    [452, 104, 48, 28],
    [150, 62, 14, 8],
    [372, 180, 20, 11],
    [494, 52, 10, 6],
    [26, 196, 16, 9],
  ])
    islet(c, x, top, w, d, SEED + x);
  return c;
}

/* ------------------------------------------------------------------- mid */

/** The rift: a ragged slit of white light, pinched shut toward both ends, its lips lit teal where the thread pulls them together. */
function rift(c: Canvas) {
  const r = RIFT_AT;
  for (let x = Math.round(r.x - r.half * 1.6); x <= r.x + r.half * 1.6; x++) {
    const u = (x - r.x) / r.half;
    const cy = RIFT_Y(x);
    const open = Math.abs(u) < 1 ? r.open * Math.pow(1 - u * u, 1.3) : 0;
    if (open < 0.5) {
      // Already knitted shut: a faint seam, dotted out toward its ends.
      if (bayer(x, 3) < clamp((1.6 - Math.abs(u)) / 0.6)) c.set(x, Math.round(cy), Math.abs(u) < 1.15 ? RIFT[2] : RIFT[1]);
      continue;
    }
    const top = Math.round(cy - open - hash(x, 1, SEED) * 2.4);
    const bot = Math.round(cy + open + hash(x, 2, SEED) * 2.4);
    const near = clamp(1 - Math.abs(x - r.x) / 26);
    for (let py = top - 1; py <= bot + 1; py++) {
      const d = Math.abs(py - cy) / (open + 0.8);
      let col: Col;
      if (py < top || py > bot) col = hash(x, py, 3) < near ? TEAL[2] : RIFT[1];
      else col = d < 0.4 ? RIFT[4] : d < 0.75 ? RIFT[3] : RIFT[2];
      c.set(x, py, col);
    }
    // Torn fibres standing off the lips.
    if (hash(x, 4, SEED) > 0.82) {
      const len = 1 + Math.floor(hash(x, 5, SEED) * 3);
      const up = hash(x, 6, SEED) > 0.5;
      for (let j = 1; j <= len; j++) c.set(x, up ? top - 1 - j : bot + 1 + j, j === len ? alpha(RIFT[1], 170) : RIFT[2]);
    }
  }
}

interface Slab {
  top: number[];
  under: number[];
}

/** A piece of the broken rock: ground torn loose, lit from above, hanging below in points, with roots and crystals. */
function slab(c: Canvas, x0: number, x1: number, top: number, depth: number, seed: number, tilt: number, lights: [number, number, number][]): Slab {
  const rng = new Rng(seed);
  const n = fbm1D(seed, 512, 30, 3);
  const zig = fbm1D(seed + 1, 512, 60, 2);
  const mid = (x0 + x1) / 2;
  const half = (x1 - x0) / 2;
  const spikes: [number, number, number][] = [[rng.range(-0.2, 0.1), 1, rng.range(0.28, 0.36)]];
  for (let i = 0; i < 4; i++) spikes.push([rng.range(-0.7, 0.7), rng.range(0.45, 0.8), rng.range(0.1, 0.2)]);
  const mask = layer();
  const s: Slab = { top: [], under: [] };
  for (let x = x0; x <= x1; x++) {
    const u = (x - mid) / half;
    const lean = tilt * (x - mid);
    const t = Math.round(top + lean + (n(x * 2) - 0.5) * 2 + Math.max(0, Math.abs(u) - 0.82) * 26);
    let d = 0.14 * Math.sqrt(Math.max(0, 1 - u * u)) + 0.55 * Math.pow(Math.max(0, 1 - Math.abs(u) ** 1.5), 1.2) * (0.75 + 0.5 * zig(x * 5));
    for (const [cu, h, hw] of spikes) d = Math.max(d, h * Math.max(0, 1 - Math.abs(u - cu) / hw));
    const b = Math.round(top + lean + 4 + depth * d + (n(x * 9 + 70) - 0.5) * 3);
    for (let y = t; y <= b; y++) mask.set(x, y, WHITE);
    s.top[x] = t;
    s.under[x] = b;
  }
  // A lit lip of ground on top; under a band of soil, rock in rough ledges: a height field lit from the rift above.
  const SOIL = 5;
  const big = fbm2D(seed + 3, 20, 3);
  const fine = fbm2D(seed + 4, 6, 2);
  const height = (x: number, y: number) => 0.7 * big(x * 0.55, y * 1.2) + 0.3 * fine(x * 0.8, y);
  for (let y = 0; y < H; y++)
    for (let x = x0; x <= x1; x++) {
      if (!mask.get(x, y)[3]) continue;
      const d = y - s.top[x];
      if (d === 0) c.set(x, y, hash(x, 0, seed) > 0.3 ? RIFT[2] : STONE[5]);
      else if (d <= 2) c.set(x, y, bands([STONE[4], STONE[5]], 0.75 - d * 0.25, x, y, 3));
      else if (d < SOIL) c.set(x, y, hash(x, y, seed) > 0.75 ? STONE[2] : d === SOIL - 1 ? STONE[0] : STONE[1]);
      else {
        const hx = (height(x + 1, y) - height(x - 1, y)) * 18;
        const hy = (height(x, y + 1) - height(x, y - 1)) * 18;
        const lx = clamp((RIFT_AT.x - x) / 120, -1, 1) * 0.3;
        const lit = (-hx * lx + hy * 0.75 + 0.6) / Math.hypot(hx, hy, 1);
        const fade = 0.25 + 0.75 * clamp(1 - (d - SOIL) / 80);
        c.set(x, y, bands(STONE, clamp((lit - 0.25) * 1.3 * fade), x, y, 3));
      }
      // Edges: violet where the void glows behind them, dark along the underside.
      if (d > 0 && (!mask.get(x - 1, y)[3] || !mask.get(x + 1, y)[3])) c.set(x, y, d < 26 ? RIFT[0] : STONE[2]);
      if (!mask.get(x, y + 1)[3] && d > 2) c.set(x, y, hex('#24184a'));
    }
  // Dead grass on top, bent by the wind, the tips catching the light.
  for (let x = x0 + 4; x < x1 - 4; x++) {
    if (hash(x, 5, seed) < 0.6) continue;
    const h = 1 + Math.floor(hash(x, 6, seed) * 3);
    for (let j = 1; j <= h; j++) c.set(x - (j === h && hash(x, 7, seed) > 0.3 ? 1 : 0), s.top[x] - j, j === h ? RIFT[2] : STONE[3]);
  }
  // Roots and crystals hanging from the underside.
  for (let k = 0; k < Math.round((x1 - x0) / 7); k++) {
    const x = Math.round(rng.range(x0 + half * 0.15, x1 - half * 0.15));
    const len = rng.int(3, 4 + Math.round(depth * 0.12));
    for (let j = 1; j <= len; j++) c.set(x + (j > len * 0.6 && hash(x, j, 7) > 0.5 ? 1 : 0), s.under[x] + j, j === len ? RIFT[1] : hex('#1a1230'));
  }
  for (let k = 0; k < Math.max(1, Math.round((x1 - x0) / 40)); k++) {
    const x = Math.round(rng.range(x0 + half * 0.4, x1 - half * 0.4));
    const size = rng.int(4, 4 + Math.round(depth * 0.08));
    const [tx, ty] = crystals(c, x, s.under[x], size, seed + k, true);
    lights.push([tx, ty, size]);
  }
  return s;
}

/** A broken pillar, all that is left of the road or hall this ground once carried. */
function stump(c: Canvas, x: number, foot: number) {
  const w = 9;
  for (let i = 0; i < w; i++) {
    const h = 22 - Math.round(hash(i, 0, SEED + 30) * 3) - (i > 5 ? 6 : 0);
    for (let j = 0; j < h; j++) {
      let col = i === w - 1 ? STONE[4] : i === 0 ? STONE[1] : STONE[2];
      if (j % 5 === 4) col = STONE[1];
      if (j === h - 1) col = RIFT[2];
      c.set(x + i, foot - j, col);
    }
  }
}

/** The Commander from behind: hood up, a long cloak thrown out by the wind, one hand high on the pole. */
function commander(f: Fig) {
  for (const s of [-1, 1]) {
    f.limb([s * 2.8, 30], [s * 4, 15], 5.8, 4.8, BODY);
    f.limb([s * 4, 15], [s * 4.8, 3], 4.8, 4, BODY);
    f.oval(s * 5.2, 1.6, 3.2, 1.8, BODY);
  }
  f.limb([14, -1], [14, POLE], 3, 3, BODY);
  f.limb([8, 55], [13, 50], 4.4, 3.6, BODY).limb([13, 50], [14, 61], 3.6, 3.2, BODY).oval(14, 62, 2.4, 2.2, BODY);
  f.poly(
    [
      [-9, 59],
      [-5, 61],
      [5, 61],
      [9, 58],
      [11, 46],
      [12, 30],
      [12, 14],
      [8, 15],
      [4, 11],
      [-1, 14],
      [-6, 12],
      [-12, 16],
      [-18, 15],
      [-25, 20],
      [-32, 21],
      [-40, 27],
      [-48, 28],
      [-41, 33],
      [-33, 38],
      [-25, 45],
      [-18, 51],
      [-12, 56],
    ],
    NEAR,
  );
  f.oval(0, 66, 4.8, 5.6, NEAR);
  f.poly(
    [
      [-3, 70],
      [-9, 70],
      [-15, 66],
      [-9, 63],
      [-4, 62],
    ],
    NEAR,
  );
}

const isNear = (p: Col) => p[0] === NEAR[0] && p[1] === NEAR[1] && p[2] === NEAR[2] && p[3] > 0;

/** Colour the cloak: folds fanning out from the shoulders to the hem and the tail, lit toward the top. */
function cloak(t: Canvas, f: Fig) {
  const [nx, ny] = f.at(0, 60);
  const wob = fbm1D(SEED + 50, 512, 20, 2);
  for (let y = ny - 20; y < f.base + 2; y++)
    for (let x = nx - 60; x < nx + 20; x++) {
      if (!isNear(t.get(x, y))) continue;
      if (y < ny) {
        // The hood: one tone, its crown lit.
        t.set(x, y, isNear(t.get(x, y - 2)) ? CLOAK[1] : CLOAK[2]);
        continue;
      }
      const a = Math.atan2(y - ny, x - nx);
      const v = Math.sin(a * 11 + wob(Math.hypot(x - nx, y - ny) * 3) * 4);
      const lit = clamp(1 - (y - ny) / 60);
      if (v > 0.55) t.set(x, y, lit > 0.55 ? CLOAK[3] : CLOAK[2]);
      else if (v < -0.45) t.set(x, y, CLOAK[0]);
      else t.set(x, y, CLOAK[lit > 0.7 ? 2 : 1]);
    }
}

/** The thread from the crest up to the heart of the rift, swaying a little: one point per row, crest first. */
function threadPath(crest: [number, number]): [number, number][] {
  const end: [number, number] = [RIFT_AT.x, Math.round(RIFT_Y(RIFT_AT.x))];
  const y0 = crest[1] - 4;
  const pts: [number, number][] = [];
  for (let y = y0; y >= end[1]; y--) {
    const s = (y0 - y) / (y0 - end[1]);
    pts.push([Math.round(crest[0] + (end[0] - crest[0]) * smooth(s) + Math.sin(s * Math.PI * 2) * 2.5 * (1 - s)), y]);
  }
  return pts;
}

function mid() {
  const c = layer();
  const lights: [number, number, number][] = [];
  // The rock, split in two, stones drifting from the break.
  const rock = slab(c, CX - 86, CX + 50, GROUND, 100, SEED + 20, 0, lights);
  slab(c, CX + 57, CX + 92, GROUND + 7, 44, SEED + 21, 0.14, lights);
  for (const [x, y, s] of [
    [CX + 52, GROUND + 24, 3],
    [CX + 60, GROUND + 50, 2],
    [CX + 99, GROUND + 14, 2],
    [CX - 96, GROUND + 30, 3],
    [CX - 103, GROUND + 9, 2],
  ])
    for (let j = 0; j < s; j++) for (let i = 0; i < s + (j === 0 ? 0 : 1); i++) c.set(x + i, y + j, j === 0 ? STONE[5] : STONE[1]);
  stump(c, CX - 68, rock.top[CX - 64]);
  // The Commander and the banner, lit from the rift above.
  const t = layer();
  const f = new Fig(t, FEET, rock.top[FEET]);
  commander(f);
  lightFigures(t, [0.2, -1], RIM);
  cloak(t, f);
  const [px, py] = f.at(14, POLE);
  paintFlag(t, px - 1, py + 3, {
    ...FLAG,
    cloth: cols('#4a0f2c', '#781c3c', '#a82e4a', '#e05a70'),
    gold: cols('#8f6a34', '#d9a648', '#ffd87a'),
    tear: [TEAL[2], WHITE],
  });
  for (const [dy, col] of [
    [-1, '#ffd87a'],
    [-2, '#ffd87a'],
    [-3, '#d9a648'],
    [-4, '#ffd87a'],
  ] as const)
    t.set(px, py + dy, hex(col));
  c.blit(t, 0, 0);
  // Where the crest sits on the cloth (as paintFlag places it).
  const u = Math.round(FLAG.len * 0.38);
  const off = FLAG.amp * Math.pow(u / FLAG.len, 0.8) * Math.sin((u / FLAG.wave) * Math.PI * 2 + FLAG.phase) + FLAG.droop * (u / FLAG.len) ** 2;
  const crest: [number, number] = [px - 1 - u, Math.round(py + 3 + off + FLAG.h / 2 - 0.5)];
  // The thread, whitening as it reaches the rift.
  const path = threadPath(crest);
  path.forEach(([x, y], i) => {
    const prev = path[Math.max(0, i - 1)][0];
    for (let k = Math.min(x, prev); k <= Math.max(x, prev); k++) c.set(k, y, i > path.length * 0.85 ? RIFT[4] : TEAL[3]);
    if (hash(x, y, 4) > 0.4) c.set(x + 1, y, alpha(TEAL[1], 150));
  });
  rift(c);
  return { mid: c, crest, path, lights };
}

/* ----------------------------------------------------------------- front */

/** Near fragments drifting past the corners: dark, angular, their tops lit by the rift. */
function front(): Canvas {
  const c = layer();
  const tones = cols('#05040b', '#0a0714', '#120d22', '#1d1636', '#2c2152');
  for (const [x, y, r, k] of [
    [40, 238, 46, 7],
    [508, 34, 18, 6],
    [498, 236, 30, 6],
    [86, 26, 9, 5],
  ]) {
    const rng = new Rng(SEED + 40 + x);
    const m = layer();
    const pts = Array.from({ length: k }, (_, i): [number, number] => {
      const a = (i / k) * Math.PI * 2 + rng.range(-0.25, 0.25);
      const rr = r * rng.range(0.6, 1);
      return [x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.7];
    });
    poly(m, pts, WHITE);
    // Two faces split by a ridge: the one turned up toward the rift lit, the other in shadow.
    const tilt = rng.range(-0.5, 0.5);
    for (let py = 0; py < H; py++)
      for (let px = Math.round(x - r - 2); px <= x + r + 2; px++) {
        if (!m.get(px, py)[3]) continue;
        const upper = py - y < (px - x) * tilt;
        let col = upper ? bands([tones[2], tones[3]], 0.5 - (py - y) / r, px, py, 3) : bands([tones[0], tones[1]], 0.6 - (py - y) / r, px, py, 3);
        if (!m.get(px, py - 1)[3]) col = hex('#a888f0');
        else if (!m.get(px, py - 2)[3]) col = hex('#5a46a0');
        else if (upper !== py + 1 - y < (px - x) * tilt) col = hex('#3e3270');
        c.set(px, py, col);
      }
  }
  return c;
}

/* ------------------------------------------------------------------ glow */

function glow(crest: [number, number], path: [number, number][], lights: [number, number, number][]): Canvas {
  const c = layer();
  glowAt(c, RIFT_AT.x, RIFT_AT.y + 10, 200, 90, RIFT[1], [0, 10, 20, 34], 1.3);
  glowAt(c, RIFT_AT.x, RIFT_AT.y, 84, 20, RIFT[2], [0, 24, 46, 70], 1.4);
  path.forEach(([x, y], i) => {
    if (i % 3 === 0) glowAt(c, x, y, 6, 6, TEAL[1], [0, 26, 44], 1.2);
  });
  glowAt(c, crest[0], crest[1], 22, 20, TEAL[1], [0, 30, 60, 90], 1.3);
  glowAt(c, crest[0], crest[1], 60, 48, hex('#ffd87a'), [0, 8, 16], 1.2);
  glowAt(c, FEET, GROUND, 100, 14, RIFT[1], [0, 18, 32], 1.2);
  for (const [x, y, s] of lights) glowAt(c, x, y, 4 + s * 1.5, 4 + s * 1.5, TEAL[1], [0, 22, 44], 1.4);
  return c;
}

export default function banner(): Panel {
  const m = mid();
  return { back: back(), mid: m.mid, front: front(), glow: glow(m.crest, m.path, m.lights) };
}
