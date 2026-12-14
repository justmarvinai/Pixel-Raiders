/**
 * Concept "Hearth": the Raiders' war camp as a side-view diorama strip under the
 * battle. Every menu is a station in the camp. 640x112 art pixels, shown at 3x.
 *
 *   npx tsx docs/design/ui-concepts/d-hearth/art/camp.ts [preview.png]
 *
 * Writes camp.png and camp.json next to this file, and a 3x nearest-neighbour
 * preview when a path is given. Deterministic: fixed seeds, no Math.random.
 * Reuses the pixel toolkit and the title-screen camp kit (outlined props, ink,
 * tapered limbs, polygons, banded dithering).
 */
import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import { Canvas, type RGBA, bayer, fbm1D, hex, mix, Rng } from '../../../../../tools/art/lib/canvas.ts';
import { RIFT } from '../../../../../tools/art/lib/rift.ts';
import { INK, bands, clamp, hash, lerp, limb, poly, prop } from '../../../../../tools/art/title/kit.ts';

type Col = RGBA;
type P = [number, number];

const ROOT = path.resolve(import.meta.dirname, '../../../../..');
const OUT = import.meta.dirname;

const W = 640;
const H = 112;
/** Feet line: every station stands on this row. */
const GROUND = 94;
/** Where the clearing meets the forest. */
const HZ = 38;

const cols = (...list: string[]) => list.map((s) => hex(s));
const lum = (c: Col) => c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;

/* --------------------------------------------------------------- palette */

const DIVIDER = hex('#120e14');
const SKY = cols('#2c2040', '#3c2a4a', '#5a3658', '#7c4664', '#a05a78', '#c8746e', '#f0a070');
const TREE = cols('#1c1824', '#241e2e', '#2e2638');
const GRD = cols('#1c1819', '#231e1d', '#2b2520', '#332c24', '#3a3226', '#423a2b', '#4a4030', '#5c5038');
const GRASS = cols('#22231c', '#2a2b21', '#333428', '#3d3e2e');

const CANVAS = cols('#4c4052', '#7a6a6a', '#a8927a', '#d4c2a2', '#ece0c4');
const WOOD = cols('#22141a', '#38221e', '#4e3222', '#6a4830', '#88623c', '#a67e4c');
const STONE = cols('#201c2a', '#2f2a3a', '#433d4e', '#5a5364', '#746c7c', '#928a98');
const IRON = cols('#1c1c28', '#2c2e3c', '#434656', '#5a5d6e', '#7c8094', '#aab0c4');
const GOLD = cols('#5a3c14', '#8e6222', '#c4892e', '#e9b543', '#ffdc7c', '#fff3c4');
const RED = cols('#3c0c1a', '#661428', '#8a1c30', '#a8243a', '#c93a48', '#e45c62');
const CREAM = cols('#76684f', '#a69676', '#cfbf98', '#e8dcb8', '#f8f0dc');
const FIRE = cols('#5a1a0c', '#a2300f', '#e2501c', '#f08a30', '#f0b060', '#ffe2a0', '#fff8e4');
const CYAN = cols('#173c56', '#2a7096', '#52b4d6', '#a2e8f6', '#e6fcff');
const OBS = cols('#0b0a10', '#121019', '#191622', '#211d2b', '#2b2636', '#383145');
const RUNE = cols('#2e0d12', '#4c151b', '#6a1e23');
const BURLAP = cols('#4a3424', '#6e5236', '#94724c', '#b8946a', '#d4b488');
const STRAW = cols('#5e4418', '#8a6626', '#b48c38', '#d8b452', '#f0d47a');
/** The title screen banner's crimson: trough, plain, crest. */
const BANNER = cols('#6a1a38', '#952640', '#b8344a');
const INSIDE = cols('#2a1410', '#5a2a18', '#9a4c24', '#d07a36', '#f0b060');

/* ---------------------------------------------------------------- layout */

/** The campfire: a little left of centre, so four stations on the left and five on the right keep an even rhythm. */
const FX = 296;
const FY = 91;
const SLOTS: [string, number][] = [
  ['raiders', 31],
  ['summon', 96],
  ['inventory', 160],
  ['skilltree', 225],
  ['quests', 365],
  ['challenges', 427],
  ['events', 489],
  ['merchant', 550],
  ['raids', 612],
];

/* --------------------------------------------------------------- helpers */

interface Light {
  x: number;
  y: number;
  col: Col;
  reach: number;
  /** Strength 0..1. */
  k?: number;
  /** Vertical squash of the falloff (>1: flatter pool). */
  sy?: number;
}

/** A station: outlined art, the parts that glow (kept unlit), its lights and anchor points (local px). */
interface Station {
  art: Canvas;
  emit: Canvas;
  lights: Light[];
  points: Record<string, P>;
}

const station = (w: number, h: number): Station => ({ art: new Canvas(w, h), emit: new Canvas(w, h), lights: [], points: {} });

/** An outlined sub-prop (the title kit's prop: paint, then ink outline). */
const sub = (w: number, h: number, paint: (c: Canvas) => void, outline: Col | null = INK) => prop(w, h, paint, outline);

/** Blit with the source's bottom row on `yb`. */
const put = (dst: Canvas, src: Canvas, x: number, yb: number) => dst.blit(src, Math.round(x), Math.round(yb - src.h + 1));

/** A pixel that emits light: drawn in the art (for the silhouette) and on the unlit emissive layer. */
function glowPx(s: Station, x: number, y: number, col: Col) {
  s.art.set(x, y, col);
  s.emit.set(x, y, col);
}

const at = (a: P, b: P, u: number): P => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];

/** Iterate the pixels inside a polygon (via a scratch mask). */
function inPoly(w: number, h: number, pts: P[], fn: (x: number, y: number) => void) {
  const m = new Canvas(w, h);
  poly(m, pts, [255, 255, 255, 255]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m.get(x, y)[3]) fn(x, y);
}

/** Small iron lantern (5x6 + ring), glass emissive. `x` is its centre column, `y` the ring row. */
function lantern(s: Station, x: number, y: number) {
  const L = sub(7, 8, (c) => {
    c.set(3, 1, IRON[3]);
    c.rect(2, 2, 3, 1, IRON[4]);
    c.rect(1, 3, 5, 3, IRON[2]);
    c.rect(2, 6, 3, 1, IRON[3]);
  });
  put(s.art, L, x - 3, y + 7);
  for (let j = 0; j < 3; j++) for (let i = -1; i <= 1; i++) glowPx(s, x + i, y + 3 + j, j === 1 && i === 0 ? FIRE[6] : i === 0 || j === 1 ? FIRE[5] : FIRE[4]);
  s.lights.push({ x, y: y + 4, col: FIRE[4], reach: 18, k: 0.8 });
}

/** Four-point twinkle. */
function sparkle(s: Station, x: number, y: number, arm: number) {
  glowPx(s, x, y, CYAN[4]);
  for (let k = 1; k <= arm; k++) {
    const col = k === 1 ? CYAN[3] : CYAN[2];
    glowPx(s, x - k, y, col);
    glowPx(s, x + k, y, col);
    glowPx(s, x, y - k, col);
    glowPx(s, x, y + k, col);
  }
}

/* -------------------------------------------------------- raiders: barracks */

function barracks(): Station {
  const s = station(56, 52);
  const A: P = [13, 23];
  const WL: P = [1, 38];
  const WR: P = [25, 38];
  const FL: P = [1, 51];
  const FR: P = [25, 51];
  const BA: P = [35, 17];
  const BWR: P = [47, 32];
  const BR: P = [47, 45];
  const tent = sub(50, 52, (c) => {
    poly(c, [FR, BR, BWR, WR], CANVAS[1]);
    poly(c, [A, BA, BWR, WR], CANVAS[2]);
    poly(c, [WL, A, WR, FR, FL], CANVAS[3]);
    // Canvas panels on the roof and wall.
    for (const u of [0.2, 0.4, 0.6, 0.8]) {
      const p = at(A, BA, u);
      const q = at(WR, BWR, u);
      c.line(p[0], p[1] + 1, q[0], q[1] - 1, mix(CANVAS[2], CANVAS[1], 0.55));
    }
    for (const u of [0.33, 0.66]) {
      const p = at(WR, BWR, u);
      const q = at(FR, BR, u);
      c.line(p[0], p[1] + 2, q[0], q[1] - 1, mix(CANVAS[1], CANVAS[0], 0.5));
    }
    c.line(WR[0] + 1, WR[1] + 1, BWR[0], BWR[1] + 1, CANVAS[0]);
    c.line(A[0], A[1], BA[0], BA[1], CANVAS[3]);
    // Sky light on the gable's roof line, shade toward the hem.
    c.line(WL[0], WL[1], A[0], A[1], CANVAS[4]);
    c.line(WL[0] + 1, WL[1], A[0], A[1] + 1, CANVAS[4]);
    for (let y = 47; y <= 51; y++) for (let x = 2; x < 25; x++) if (bayer(x, y) < (y - 46) / 6) c.set(x, y, CANVAS[2]);
    // Raider trim along the hem.
    for (let x = FR[0]; x <= BR[0]; x++) {
      const y = Math.round(lerp(FR[1], BR[1], (x - FR[0]) / (BR[0] - FR[0])));
      c.set(x, y - 4, RED[2]);
      c.set(x, y - 3, RED[1]);
    }
    for (let x = FL[0]; x < FR[0]; x++) {
      c.set(x, 46, RED[3]);
      c.set(x, 47, RED[2]);
    }
    // Door flaps, tied back.
    poly(c, [[13, 26], [6, 51], [9, 51], [10, 39]], CANVAS[2]);
    poly(c, [[13, 26], [20, 51], [17, 51], [16, 39]], CANVAS[2]);
    c.line(13, 26, 6, 51, CANVAS[4]);
    c.line(13, 26, 20, 51, CANVAS[1]);
    c.rect(8, 39, 3, 1, WOOD[3]);
    c.rect(16, 39, 3, 1, WOOD[3]);
    // Ridge pole tips and the pennant.
    c.rect(13, 8, 1, 15, WOOD[4]);
    c.rect(35, 13, 1, 4, WOOD[3]);
    poly(c, [[14, 8], [23, 11], [14, 13]], RED[3]);
    c.line(14, 8, 22, 10, RED[4]);
    c.line(14, 13, 22, 11, RED[2]);
    c.set(13, 7, GOLD[3]);
  });
  put(s.art, tent, 0, 51);
  // The open door: warm inside.
  inPoly(56, 52, [[13, 29], [10, 40], [10, 51], [16, 51], [16, 40]], (x, y) => {
    const d = Math.hypot((x - 13) * 1.4, (y - 45) * 0.9) / 13;
    let col = bands(INSIDE, 1 - d, x, y, 3);
    if (y >= 47 && y <= 48 && x >= 11 && x <= 15) col = INSIDE[1]; // a cot
    glowPx(s, x, y, col);
  });
  s.lights.push({ x: 13, y: 47, col: FIRE[4], reach: 14, k: 0.7, sy: 2 });
  // Weapon rack: three spears leaning on a bar, a round shield hung in front.
  const rack = sub(17, 35, (c) => {
    c.rect(2, 14, 1, 21, WOOD[3]);
    c.rect(14, 14, 1, 21, WOOD[2]);
    for (const [bx, tx] of [
      [6, 2],
      [10, 6],
      [14, 10],
    ]) {
      c.line(bx, 34, tx, 4, WOOD[4]);
      c.set(tx, 0, IRON[5]);
      c.rect(tx - 1, 1, 3, 2, IRON[4]);
      c.set(tx - 1, 1, IRON[5]);
      c.set(tx, 3, IRON[2]);
    }
    c.rect(1, 14, 15, 2, WOOD[4]);
    c.rect(1, 15, 15, 1, WOOD[2]);
    c.ellipse(8, 27, 5.4, 5.4, IRON[2]);
    c.ellipse(8, 27, 4.3, 4.3, RED[3]);
    for (let y = 23; y <= 31; y++) for (let x = 4; x <= 12; x++) if (Math.hypot(x - 8, y - 27) < 4.3 && x + y < 33) c.set(x, y, RED[4]);
    c.ellipse(8, 27, 1.4, 1.4, GOLD[3]);
    c.set(7, 26, GOLD[5]);
  });
  put(s.art, rack, 39, 51);
  return s;
}

/* ---------------------------------------------------- summon: the stone ring */

function summonGate(): Station {
  const s = station(48, 52);
  const cx = 23.5;
  const cy = 23.5;
  const RO = 20.5;
  const RI = 13.5;
  const N = 11;
  const ring = sub(48, 52, (c) => {
    // Dais, two steps.
    c.rect(1, 46, 46, 6, STONE[2]);
    c.rect(1, 46, 46, 1, STONE[4]);
    for (let x = 5; x < 46; x += 8) c.rect(x, 47, 1, 5, STONE[1]);
    c.rect(6, 42, 36, 4, STONE[3]);
    c.rect(6, 42, 36, 1, STONE[5]);
    for (let x = 13; x < 42; x += 9) c.rect(x, 43, 1, 3, STONE[1]);
    for (let y = 0; y < 46; y++)
      for (let x = 0; x < 48; x++) {
        const dx = x + 0.5 - cx;
        const dy = y + 0.5 - cy;
        const r = Math.hypot(dx, dy);
        const a = Math.atan2(dy, dx);
        const segF = ((a + Math.PI / 2) / (2 * Math.PI)) * N + 0.5;
        const seg = Math.floor(((segF % N) + N) % N);
        const ro = seg === 0 ? RO + 1.6 : RO;
        if (r > ro || r < RI) continue;
        const joint = Math.abs(segF - Math.round(segF)) * ((2 * Math.PI * r) / N);
        let col = hash(seg, 3, 51) > 0.5 ? STONE[3] : STONE[2];
        const lit = Math.cos(a + 2.36);
        if (r > ro - 1.6) col = lit > 0.3 ? STONE[5] : lit < -0.35 ? STONE[1] : STONE[3];
        else if (r > ro - 3 && lit > 0.5) col = STONE[4];
        if (r < RI + 1.4) col = mix(STONE[3], RIFT[1], 0.4);
        if (joint < 0.6) col = STONE[0];
        c.set(x, y, col);
      }
  });
  put(s.art, ring, 0, 51);
  // The veil: a dithered violet vortex, brightest at the heart.
  const V = [RIFT[0], mix(RIFT[0], RIFT[1], 0.5), RIFT[1], mix(RIFT[1], RIFT[2], 0.5), RIFT[2], RIFT[3], hex('#f8f2ff')];
  for (let y = 0; y < 46; y++)
    for (let x = 0; x < 48; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const r = Math.hypot(dx, dy);
      if (r >= RI) continue;
      const a = Math.atan2(dy, dx);
      const t = 1 - r / RI;
      const v = t * 0.95 + 0.13 * Math.sin(3 * a + r * 0.62) * (0.4 + t);
      glowPx(s, x, y, bands(V, v, x, y, 3));
    }
  // Keystone rune.
  for (const [dx, dy] of [
    [0, -1],
    [-1, 0],
    [1, 0],
    [0, 1],
  ])
    glowPx(s, 23 + dx, 3 + dy, RIFT[2]);
  glowPx(s, 23, 3, RIFT[3]);
  s.points.portal = [cx, cy];
  s.lights.push({ x: cx, y: cy, col: RIFT[1], reach: 34, k: 0.9 });
  return s;
}

/* ------------------------------------------------------ inventory: armory */

function armory(): Station {
  const s = station(56, 47);
  // Rack at the back: sword, axe, helmet.
  const rack = sub(26, 42, (c) => {
    // Two posts and one beam.
    c.rect(3, 10, 2, 32, WOOD[3]);
    c.rect(4, 10, 1, 32, WOOD[2]);
    c.rect(21, 10, 2, 32, WOOD[3]);
    c.rect(22, 10, 1, 32, WOOD[2]);
    c.rect(3, 12, 20, 2, WOOD[4]);
    c.rect(3, 13, 20, 1, WOOD[2]);
    // Sword hung point down: gold hilt, bright blade.
    c.rect(8, 14, 2, 1, GOLD[4]);
    c.rect(8, 15, 2, 2, WOOD[2]);
    c.rect(6, 17, 6, 1, GOLD[3]);
    c.set(6, 17, GOLD[5]);
    c.set(11, 17, GOLD[1]);
    c.rect(7, 18, 4, 14, IRON[4]);
    c.rect(7, 18, 1, 14, IRON[5]);
    c.rect(10, 18, 1, 14, IRON[2]);
    c.rect(8, 18, 1, 13, IRON[5]);
    c.rect(8, 32, 2, 1, IRON[4]);
    c.set(8, 33, IRON[3]);
    // Axe hung head up: a wide crescent blade.
    c.rect(14, 14, 1, 17, WOOD[4]);
    c.rect(15, 14, 1, 17, WOOD[2]);
    poly(c, [[15, 15], [18, 13], [19, 15], [19, 22], [18, 24], [15, 21]], IRON[3]);
    c.line(18, 13, 18, 24, IRON[5]);
    c.line(19, 15, 19, 22, IRON[4]);
    c.rect(15, 16, 2, 4, IRON[2]);
    // Helmet on the left post: a nasal helm with a crimson crest.
    c.ellipse(4.5, 5.5, 3.5, 3.6, IRON[3]);
    c.rect(1, 6, 7, 3, IRON[3]);
    c.rect(2, 3, 2, 2, IRON[5]);
    c.rect(1, 8, 7, 1, IRON[2]);
    c.rect(4, 6, 1, 4, IRON[4]);
    c.rect(3, 0, 4, 2, RED[3]);
    c.set(3, 0, RED[5]);
  });
  put(s.art, rack, 30, 46);
  // Small stone forge with a hood.
  const forge = sub(21, 36, (c) => {
    poly(c, [[7, 1], [13, 1], [17, 14], [3, 14]], STONE[2]);
    c.rect(6, 0, 9, 2, STONE[1]);
    c.rect(1, 14, 19, 22, STONE[3]);
    c.rect(1, 14, 19, 2, STONE[4]);
    for (let y = 17; y < 36; y += 4) for (let x = 1 + ((y >> 2) % 2) * 3; x < 20; x += 6) c.rect(x, y, 1, 3, STONE[1]);
    for (let y = 16; y < 36; y += 4) c.rect(1, y, 19, 1, STONE[2]);
    for (let y = 3; y < 14; y += 3) c.line(4 + (14 - y) * 0.25, y, 16 - (14 - y) * 0.25, y, STONE[1]);
    c.line(7, 1, 3, 14, STONE[4]);
    // The mouth.
    c.ellipse(10, 24, 5.2, 4, DARKER);
    c.rect(5, 24, 11, 7, DARKER);
    c.rect(4, 31, 13, 1, STONE[4]);
  });
  put(s.art, forge, 0, 46);
  // Coals.
  for (let y = 25; y <= 30; y++)
    for (let x = 5; x <= 15; x++) {
      const t = 1 - Math.hypot((x - 10) / 5.5, (y - 30) / 4.5);
      if (t <= 0 || (y < 27 && t < 0.25)) continue;
      glowPx(s, x, y + 10, bands([FIRE[0], FIRE[1], FIRE[2], FIRE[3], FIRE[4], FIRE[5]], t * 1.15, x, y, 3));
    }
  s.points.forge = [10, 38];
  s.lights.push({ x: 10, y: 38, col: FIRE[3], reach: 24, k: 0.9 });
  // Anvil on a stump.
  const stump = sub(14, 11, (c) => {
    c.rect(1, 2, 12, 9, WOOD[3]);
    c.rect(1, 1, 12, 2, WOOD[4]);
    c.rect(2, 1, 10, 1, WOOD[5]);
    c.rect(4, 2, 6, 1, WOOD[4]);
    for (const x of [3, 6, 10]) c.rect(x, 4, 1, 6, WOOD[2]);
    c.rect(11, 3, 2, 8, WOOD[2]);
  });
  put(s.art, stump, 17, 46);
  const anvil = sub(18, 10, (c) => {
    // Face with a horn to the left, narrow waist, flared feet.
    poly(c, [[1, 2], [5, 1], [16, 1], [16, 3], [5, 3]], IRON[3]);
    c.rect(5, 1, 12, 1, IRON[5]);
    c.rect(1, 2, 4, 1, IRON[4]);
    c.rect(14, 2, 3, 2, IRON[2]);
    c.rect(8, 4, 5, 2, IRON[2]);
    c.rect(7, 6, 7, 1, IRON[3]);
    c.rect(5, 7, 11, 2, IRON[3]);
    c.rect(5, 7, 11, 1, IRON[4]);
    c.rect(9, 8, 3, 1, IRON[1]);
  });
  put(s.art, anvil, 15, 36);
  // Hammer resting against the stump.
  const hammer = sub(8, 10, (c) => {
    c.line(2, 9, 5, 3, WOOD[4]);
    c.rect(3, 1, 4, 3, IRON[3]);
    c.rect(3, 1, 4, 1, IRON[5]);
  });
  put(s.art, hammer, 27, 46);
  // Chest.
  const chest = sub(15, 11, (c) => {
    c.rect(1, 4, 13, 7, WOOD[3]);
    c.ellipse(7, 4, 6, 3, WOOD[4]);
    c.rect(1, 4, 13, 1, WOOD[2]);
    c.rect(2, 2, 11, 1, WOOD[5]);
    c.rect(3, 1, 3, 10, IRON[3]);
    c.rect(9, 1, 3, 10, IRON[3]);
    c.rect(3, 1, 1, 10, IRON[4]);
    c.rect(9, 1, 1, 10, IRON[4]);
    c.rect(6, 5, 3, 3, GOLD[3]);
    c.set(7, 6, INK);
    c.rect(1, 10, 13, 1, WOOD[1]);
  });
  put(s.art, chest, 39, 46);
  return s;
}
const DARKER = hex('#120a0c');

/* --------------------------------------------------- skilltree: star shrine */

function starShrine(): Station {
  const s = station(48, 62);
  const plinth = sub(18, 25, (c) => {
    c.rect(1, 0, 16, 4, STONE[3]);
    c.rect(1, 0, 16, 1, STONE[5]);
    c.rect(1, 3, 16, 1, STONE[2]);
    c.rect(3, 4, 12, 16, STONE[3]);
    c.rect(3, 4, 2, 16, STONE[4]);
    c.rect(13, 4, 2, 16, STONE[2]);
    c.rect(1, 20, 16, 5, STONE[3]);
    c.rect(1, 20, 16, 1, STONE[4]);
    c.rect(1, 24, 16, 1, STONE[2]);
    // A carved star with a few loose stars around it.
    c.stamp(['...d...', '...d...', '..ddd..', 'ddcCcdd', '..ddd..', '...d...', '...d...'], { d: CYAN[1], c: CYAN[2], C: CYAN[3] }, 6, 8);
    for (const [x, y] of [
      [5, 6],
      [13, 7],
      [5, 17],
      [12, 18],
    ])
      c.set(x, y, CYAN[1]);
  });
  put(s.art, plinth, 4, 61);
  // Telescope on a tripod, aimed at the sky.
  const scope = sub(22, 30, (c) => {
    c.line(10, 14, 4, 29, WOOD[4]);
    c.line(10, 14, 16, 29, WOOD[3]);
    c.line(10, 14, 11, 29, WOOD[2]);
    // Tube: eyepiece low left, objective high right.
    for (let i = 0; i <= 17; i++) {
      const x = 2 + i;
      const y = Math.round(16 - i * 0.55);
      const r = i < 4 ? 1 : 2;
      for (let k = -r; k <= r - 1; k++) c.set(x, y + k, k === -r ? GOLD[4] : k === r - 1 ? GOLD[1] : GOLD[2]);
      if (i === 6 || i === 12) for (let k = -r; k <= r - 1; k++) c.set(x, y + k, GOLD[1]);
    }
    c.rect(19, 4, 2, 5, GOLD[1]);
    c.set(20, 5, CYAN[3]);
    c.rect(9, 13, 3, 2, IRON[3]);
  });
  put(s.art, scope, 25, 61);
  // The floating star crystal.
  const cx = 13;
  const top = 15;
  const half = [0, 1, 2, 3, 4, 4, 3, 3, 2, 2, 1, 1, 1, 0];
  const CR = [CYAN[0], CYAN[1], CYAN[2], CYAN[3], CYAN[4]];
  half.forEach((w, j) => {
    const y = top + j;
    for (let i = -w - 1; i <= w + 1; i++) {
      const edge = Math.abs(i) === w + 1;
      const x = cx + i;
      const upper = j <= 4;
      let col: Col;
      if (edge) col = CR[0];
      else if (i < 0) col = upper ? CR[4] : CR[3];
      else if (i === 0) col = upper ? CR[4] : CR[2];
      else col = upper ? CR[3] : CR[2];
      glowPx(s, x, y, col);
    }
  });
  glowPx(s, cx, top - 1, CR[0]);
  glowPx(s, cx, top + half.length, CR[0]);
  // Twinkles above.
  sparkle(s, 4, 9, 1);
  sparkle(s, 25, 3, 2);
  sparkle(s, 40, 11, 1);
  sparkle(s, 33, 20, 1);
  s.points.star = [cx, top + 6];
  s.lights.push({ x: cx, y: top + 6, col: CYAN[3], reach: 22, k: 0.8 });
  return s;
}

/* ------------------------------------------------------ quests: the board */

function questBoard(): Station {
  const s = station(44, 56);
  const board = sub(44, 56, (c) => {
    // Posts.
    c.rect(5, 12, 3, 44, WOOD[3]);
    c.rect(5, 12, 1, 44, WOOD[4]);
    c.rect(36, 12, 3, 44, WOOD[3]);
    c.rect(38, 12, 1, 44, WOOD[2]);
    // Little roof.
    poly(c, [[1, 13], [22, 5], [42, 13], [42, 15], [1, 15]], WOOD[2]);
    c.line(1, 13, 22, 5, WOOD[4]);
    c.line(22, 5, 42, 13, WOOD[3]);
    c.rect(1, 15, 42, 1, WOOD[1]);
    for (let x = 4; x < 41; x += 4) c.line(x, 14, x, 12 - Math.round(8 - Math.abs(x - 22) * 0.38), WOOD[1]);
    // Board.
    c.rect(3, 17, 38, 25, WOOD[4]);
    c.rect(4, 18, 36, 23, WOOD[2]);
    for (let y = 22; y < 41; y += 5) c.rect(4, y, 36, 1, WOOD[1]);
    c.rect(3, 41, 38, 1, WOOD[1]);
  });
  put(s.art, board, 0, 55);
  // Pinned notes, one with a wax seal.
  const notes: [number, number, number, number][] = [
    [6, 20, 9, 11],
    [17, 19, 8, 9],
    [28, 20, 9, 10],
    [9, 32, 9, 7],
    [21, 30, 10, 9],
  ];
  notes.forEach(([x, y, w, h], i) => {
    const n = sub(w + 2, h + 2, (c) => {
      c.rect(1, 1, w, h, CREAM[3]);
      c.rect(1, 1, w, 1, CREAM[4]);
      c.rect(w, 2, 1, h - 1, CREAM[1]);
      c.rect(2, h, w - 1, 1, CREAM[2]);
      // Folded corner.
      c.set(w, h, CREAM[1]);
      c.set(w - 1, h, CREAM[2]);
    }, WOOD[1]);
    s.art.blit(n, x - 1, y - 1);
    s.art.set(x + (w >> 1), y, i % 2 ? RED[3] : IRON[4]);
  });
  // Red wax seal.
  s.art.rect(10, 27, 3, 3, RED[3]);
  s.art.set(10, 27, RED[5]);
  s.art.set(12, 29, RED[1]);
  // Lantern on top, on a crook.
  s.art.line(36, 4, 36, 11, IRON[2]);
  s.art.line(36, 4, 39, 3, IRON[2]);
  lantern(s, 40, 3);
  return s;
}

/* ------------------------------------------- challenges: training ground */

function trainingGround(): Station {
  const s = station(46, 50);
  const dummy = sub(26, 50, (c) => {
    // Post, planted in a little cross foot.
    c.rect(12, 8, 2, 42, WOOD[3]);
    c.rect(13, 8, 1, 42, WOOD[2]);
    c.rect(7, 47, 12, 3, WOOD[3]);
    c.rect(7, 47, 12, 1, WOOD[4]);
    // Arm bar through the shoulders, straw bursting from the ends.
    c.rect(1, 19, 24, 2, WOOD[4]);
    c.rect(1, 20, 24, 1, WOOD[2]);
    for (const x of [1, 21]) {
      c.rect(x, 18, 4, 4, STRAW[3]);
      c.set(x + (x < 10 ? -1 : 4), 17, STRAW[4]);
      c.set(x + (x < 10 ? -1 : 4), 21, STRAW[2]);
      c.set(x + (x < 10 ? 0 : 3), 22, STRAW[2]);
    }
    // Burlap torso, tied at the waist, straw skirt below.
    for (let y = 17; y <= 34; y++)
      for (let x = 6; x <= 19; x++) {
        const nx = (x - 12.5) / 6.6;
        const ny = (y - 25.5) / 9;
        if (nx * nx * nx * nx + ny * ny * ny * ny > 1) continue;
        let col = x < 9 ? BURLAP[3] : x > 16 ? BURLAP[1] : BURLAP[2];
        if ((x * 3 + y * 5) % 7 === 0) col = BURLAP[x > 16 ? 0 : 1];
        if (x === 7 && y > 19 && y < 32) col = BURLAP[4];
        c.set(x, y, col);
      }
    c.rect(7, 22, 12, 1, WOOD[1]);
    c.rect(7, 31, 12, 1, WOOD[1]);
    for (let x = 7; x <= 18; x++) c.rect(x, 35, 1, 2 + ((x * 7) % 3), x < 10 ? STRAW[4] : x > 15 ? STRAW[2] : STRAW[3]);
    // Painted target.
    c.ellipse(12.5, 26.5, 3.2, 3.2, CREAM[3]);
    c.ellipse(12.5, 26.5, 2.1, 2.1, RED[3]);
    c.rect(12, 26, 2, 2, CREAM[4]);
    // Sack head with a straw topknot and stitched eyes.
    for (let y = 7; y <= 16; y++)
      for (let x = 8; x <= 17; x++) {
        if (Math.hypot(x - 12.5, y - 11.5) > 4.6) continue;
        c.set(x, y, x < 11 ? BURLAP[3] : x > 15 ? BURLAP[1] : BURLAP[2]);
      }
    c.set(10, 9, BURLAP[4]);
    c.rect(10, 16, 6, 1, WOOD[1]);
    c.set(11, 11, WOOD[1]);
    c.set(14, 11, WOOD[1]);
    for (const [x, y] of [
      [11, 5],
      [12, 4],
      [13, 5],
      [14, 4],
      [12, 6],
      [13, 6],
    ])
      c.set(x, y, STRAW[3]);
    // An arrow stuck in it.
    c.line(15, 27, 23, 24, WOOD[4]);
    c.rect(22, 23, 2, 1, CREAM[4]);
    c.rect(23, 25, 2, 1, CREAM[2]);
  });
  put(s.art, dummy, 0, 49);
  const pedestal = sub(16, 17, (c) => {
    c.rect(1, 0, 14, 3, STONE[3]);
    c.rect(1, 0, 14, 1, STONE[5]);
    c.rect(3, 3, 10, 11, STONE[3]);
    c.rect(3, 3, 2, 11, STONE[4]);
    c.rect(11, 3, 2, 11, STONE[2]);
    c.rect(1, 13, 14, 4, STONE[3]);
    c.rect(1, 13, 14, 1, STONE[4]);
  });
  put(s.art, pedestal, 29, 49);
  const cup = sub(16, 16, (c) => {
    // Bowl.
    for (let y = 1; y <= 8; y++) {
      const hw = y < 6 ? 5 : 5 - (y - 5);
      for (let x = 8 - hw; x <= 7 + hw; x++) c.set(x, y, x < 6 ? GOLD[4] : x > 10 ? GOLD[2] : GOLD[3]);
    }
    c.rect(3, 1, 10, 1, GOLD[5]);
    c.rect(4, 2, 1, 4, GOLD[5]);
    // Handles.
    for (const [x, d] of [
      [1, -1],
      [14, 1],
    ]) {
      c.rect(x, 2, 1, 4, GOLD[2]);
      c.set(x - d, 2, GOLD[3]);
      c.set(x - d, 5, GOLD[3]);
    }
    c.rect(7, 9, 2, 2, GOLD[2]);
    c.rect(5, 11, 6, 2, GOLD[3]);
    c.rect(5, 11, 6, 1, GOLD[4]);
    c.rect(4, 13, 8, 2, GOLD[2]);
    c.set(8, 4, RED[4]);
  });
  put(s.art, cup, 29, 33);
  return s;
}

/* --------------------------------------------------- events: the pavilion */

function pavilion(): Station {
  const s = station(50, 58);
  const tent = sub(36, 52, (c) => {
    const ax = 17.5;
    const apex = 8;
    const eave = 25;
    // Roof: flared cone with stripes converging on the apex.
    for (let y = apex; y <= eave; y++) {
      const u = (y - apex) / (eave - apex);
      const hw = 1 + 15.5 * Math.pow(u, 1.25);
      for (let x = Math.round(ax - hw); x <= Math.round(ax + hw); x++) {
        const k = Math.floor(((x - ax) / (hw + 0.01)) * 3.5 + 10);
        const red = k % 2 === 0;
        const right = x > ax + 1;
        c.set(x, y, red ? (right ? RED[2] : RED[3]) : right ? CREAM[2] : CREAM[3]);
      }
    }
    c.line(ax, apex, ax - 16, eave, CREAM[4]);
    // Scalloped valance.
    for (let x = 2; x <= 33; x++) {
      const k = Math.floor((x - 2) / 4);
      const d = Math.min(3, Math.round(2.6 * Math.sin((((x - 2) % 4) + 0.5) / 4 * Math.PI)));
      for (let y = eave + 1; y <= eave + 1 + d; y++) c.set(x, y, k % 2 ? GOLD[3] : RED[3]);
    }
    // Walls with stripes.
    for (let y = eave + 2; y <= 51; y++)
      for (let x = 4; x <= 31; x++) {
        const red = Math.floor((x - 4) / 4) % 2 === 0;
        const right = x > 22;
        c.set(x, y, red ? (right ? RED[2] : RED[3]) : right ? CREAM[2] : CREAM[3]);
      }
    // Finial.
    c.rect(17, 1, 1, 7, GOLD[2]);
    c.rect(16, 2, 3, 2, GOLD[3]);
    c.set(16, 2, GOLD[5]);
  });
  put(s.art, tent, 0, 57);
  // Open front with curtains tied back.
  inPoly(50, 58, [[17.5, 34], [12, 57], [23, 57]], (x, y) => {
    const d = Math.hypot((x - 17.5) * 1.3, (y - 53) * 0.8) / 12;
    glowPx(s, x, y, bands(INSIDE, 1 - d, x, y, 3));
  });
  s.art.line(17, 34, 11, 57, CREAM[4]);
  s.art.line(18, 34, 24, 57, RED[2]);
  s.lights.push({ x: 17, y: 53, col: FIRE[4], reach: 12, k: 0.6, sy: 2 });
  // Bunting pole and the string of flags.
  const pole = sub(5, 44, (c) => {
    c.rect(2, 3, 1, 41, WOOD[4]);
    c.rect(1, 1, 3, 2, GOLD[3]);
    c.set(1, 1, GOLD[5]);
  });
  put(s.art, pole, 43, 57);
  const FLAGS = cols('#d8404a', '#e9b543', '#3aa8a0', '#9a6ad8', '#6aa84a', '#e8dcb8');
  let n = 0;
  const swag = (x0: number, y0: number, x1: number, y1: number, sag: number) => {
    const len = Math.abs(x1 - x0);
    const dir = Math.sign(x1 - x0);
    for (let i = 0; i <= len; i++) {
      const u = i / len;
      const x = x0 + i * dir;
      const y = Math.round(lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag);
      s.art.set(x, y, WOOD[1]);
      if (i % 5 === 3 && i < len - 2) {
        const col = FLAGS[n++ % FLAGS.length];
        s.art.rect(x - 1, y + 1, 3, 2, col);
        s.art.set(x - 1, y + 1, mix(col, hex('#ffffff'), 0.3));
        s.art.rect(x - 1, y + 2, 3, 1, mix(col, INK, 0.2));
        s.art.set(x, y + 3, mix(col, INK, 0.35));
      }
    }
  };
  swag(18, 9, 45, 17, 6);
  lantern(s, 41, 18);
  return s;
}

/* ------------------------------------------------- merchant: the wagon */

function wagon(): Station {
  const s = station(56, 46);
  const body = sub(46, 46, (c) => {
    // Shaft resting on the ground.
    c.line(1, 44, 7, 34, WOOD[3]);
    c.line(2, 44, 8, 34, WOOD[2]);
    // Bed.
    c.rect(6, 27, 36, 8, WOOD[3]);
    c.rect(6, 27, 36, 1, WOOD[4]);
    c.rect(6, 31, 36, 1, WOOD[2]);
    c.rect(6, 34, 36, 1, WOOD[1]);
    c.rect(6, 27, 2, 8, IRON[3]);
    c.rect(40, 27, 2, 8, IRON[2]);
    // Canvas cover: a boat-shaped bonnet with flared ends.
    poly(c, [[7, 27], [4, 6], [9, 4], [24, 7], [38, 4], [43, 6], [41, 27]], CANVAS[3]);
    for (let x = 5; x <= 42; x++)
      for (let y = 3; y <= 27; y++) {
        const p = c.get(x, y);
        if (!p[3]) continue;
        if (y > 20) c.set(x, y, bayer(x, y) < (y - 20) / 8 ? CANVAS[2] : CANVAS[3]);
        if (x > 37) c.set(x, y, CANVAS[2]);
      }
    for (const x of [12, 18, 24, 30, 36]) c.line(x, x < 24 ? 6 - Math.round((24 - x) * 0.12) : 6 + 0, x, 26, CANVAS[2]);
    c.line(4, 6, 9, 4, CANVAS[4]);
    c.line(9, 4, 24, 7, CANVAS[4]);
    c.line(24, 7, 38, 4, CANVAS[4]);
    // A teal patch.
    c.rect(26, 13, 5, 5, hex('#3a8a86'));
    c.rect(26, 13, 5, 1, hex('#5aaaa0'));
    // Front opening.
    c.ellipse(8.5, 16, 3.2, 8.5, DARKER);
  });
  put(s.art, body, 0, 45);
  // Goods inside, warm in the lantern light: a bolt of red cloth, a brass pot, a bottle.
  for (let y = 7; y <= 25; y++)
    for (let x = 4; x <= 12; x++) {
      if (s.art.get(x, y)[0] !== DARKER[0] || s.art.get(x, y)[1] !== DARKER[1]) continue;
      const d = Math.hypot((x - 6) * 1.2, (y - 14) * 0.6) / 9;
      let col = bands([INSIDE[0], INSIDE[1], INSIDE[2]], 1 - d, x, y, 3);
      if (y >= 20 && y <= 22 && x >= 7) col = y === 20 ? RED[4] : RED[3];
      if (y >= 17 && y <= 19 && x >= 6 && x <= 8) col = y === 17 ? GOLD[4] : GOLD[2];
      if (x === 10 && y >= 15 && y <= 19) col = y === 15 ? CYAN[3] : hex('#3a8a86');
      s.art.set(x, y, col);
    }
  const wheel = sub(19, 19, (c) => {
    c.circle(9, 9, 8.6, IRON[2]);
    c.circle(9, 9, 7.6, WOOD[2]);
    for (let y = 0; y < 19; y++)
      for (let x = 0; x < 19; x++) {
        const r = Math.hypot(x - 9, y - 9);
        if (r < 6.4) c.set(x, y, [0, 0, 0, 0]);
        if (r < 6.4) {
          const a = Math.atan2(y - 9, x - 9);
          const sp = Math.abs(Math.sin(a * 3));
          if (sp < 0.22 * (7 / Math.max(r, 1))) c.set(x, y, WOOD[4]);
        }
      }
    c.circle(9, 9, 2, IRON[3]);
    c.set(8, 8, IRON[5]);
    for (let y = 0; y < 19; y++) for (let x = 0; x < 19; x++) if (Math.abs(Math.hypot(x - 9, y - 9) - 8.1) < 0.5 && x + y < 15) c.set(x, y, IRON[4]);
  });
  put(s.art, wheel, 4, 45);
  put(s.art, wheel, 25, 45);
  // Crates and a barrel.
  const crate = (w: number, h: number) =>
    sub(w + 2, h + 2, (c) => {
      c.rect(1, 1, w, h, WOOD[3]);
      c.rect(1, 1, w, 1, WOOD[5]);
      c.rect(1, 1 + Math.floor(h / 2), w, 1, WOOD[2]);
      c.line(1, h, w, 2, WOOD[2]);
      c.rect(w, 2, 1, h - 1, WOOD[2]);
    });
  put(s.art, crate(10, 9), 44, 45);
  put(s.art, crate(8, 7), 46, 35);
  const barrel = sub(10, 13, (c) => {
    c.rect(2, 1, 6, 12, WOOD[3]);
    c.rect(1, 3, 8, 8, WOOD[3]);
    c.rect(2, 1, 6, 1, WOOD[5]);
    c.rect(2, 2, 2, 10, WOOD[4]);
    c.rect(7, 2, 1, 10, WOOD[2]);
    c.rect(1, 4, 8, 1, IRON[3]);
    c.rect(1, 9, 8, 1, IRON[3]);
  });
  put(s.art, barrel, 40, 45);
  // Lantern hanging off the front hoop.
  s.art.line(5, 8, 2, 8, IRON[2]);
  lantern(s, 2, 9);
  return s;
}

/* -------------------------------------------------- raids: locked obelisk */

function obelisk(): Station {
  const s = station(38, 70);
  const mono = sub(38, 70, (c) => {
    const top = 17;
    const bot = 64;
    const L = (y: number) => Math.round(lerp(11, 7, (y - top) / (bot - top)));
    const R = (y: number) => Math.round(lerp(26, 30, (y - top) / (bot - top)));
    // Horns.
    for (const sx of [-1, 1]) {
      const pts: [number, number, number][] = [
        [18.5 + sx * 6, 18, 5.5],
        [18.5 + sx * 11, 14, 4.2],
        [18.5 + sx * 15, 9, 3],
        [18.5 + sx * 16, 4, 2],
        [18.5 + sx * 14.5, 1, 1],
      ];
      for (let i = 0; i + 1 < pts.length; i++) limb(c, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pts[i][2], pts[i + 1][2], OBS[3]);
    }
    // Slab.
    for (let y = top - 3; y <= bot; y++) {
      const l = L(Math.max(top, y)) + (y < top ? top - y : 0);
      const r = R(Math.max(top, y)) - (y < top ? top - y : 0);
      for (let x = l; x <= r; x++) {
        let col = OBS[2];
        if (x <= l) col = OBS[5];
        else if (x <= l + 1) col = OBS[4];
        else if (x >= r - 2) col = OBS[1];
        c.set(x, y, col);
      }
    }
    // Horn rims (dusk light from the left).
    for (let y = 0; y < 20; y++)
      for (let x = 0; x < 38; x++) {
        const p = c.get(x, y);
        if (p[3] && !c.get(x - 1, y)[3]) c.set(x, y, OBS[5]);
        else if (p[3] && !c.get(x, y - 1)[3]) c.set(x, y, OBS[4]);
      }
    // Rubble base.
    c.rect(2, 64, 34, 6, OBS[2]);
    for (const [x, y, w, h] of [
      [2, 64, 8, 3],
      [10, 63, 9, 3],
      [20, 64, 7, 2],
      [28, 63, 8, 4],
      [4, 66, 11, 4],
      [17, 66, 10, 4],
      [27, 67, 9, 3],
    ]) {
      c.rect(x, y, w, h, OBS[3]);
      c.rect(x, y, w, 1, OBS[4]);
      c.rect(x + w - 1, y, 1, h, OBS[1]);
    }
    // Skull carving.
    const sx = 18.5;
    const sy = 28;
    c.ellipse(sx, sy, 5.2, 4.6, OBS[4]);
    c.rect(sx - 3, sy + 3, 6, 4, OBS[4]);
    c.rect(sx - 4, sy - 4, 3, 1, OBS[5]);
    c.rect(sx - 3.5, sy - 1, 3, 3, OBS[0]);
    c.rect(sx + 0.5, sy - 1, 3, 3, OBS[0]);
    c.set(sx - 2, sy, RUNE[2]);
    c.set(sx + 2, sy, RUNE[2]);
    c.rect(sx - 0.5, sy + 2, 1, 2, OBS[0]);
    for (let x = -3; x <= 2; x++) c.set(sx + x, sy + 5, x % 2 ? OBS[0] : OBS[5]);
    c.rect(sx - 3, sy + 6, 6, 1, OBS[1]);
    // Rune lines, dull and unlit.
    const runes: P[][] = [
      [[14, 40], [14, 46], [17, 49], [17, 55]],
      [[23, 40], [23, 44], [20, 47], [20, 52], [23, 55], [23, 60]],
      [[11, 22], [11, 34]],
      [[26, 22], [26, 34]],
    ];
    for (const r of runes) for (let i = 0; i + 1 < r.length; i++) c.line(r[i][0], r[i][1], r[i + 1][0], r[i + 1][1], RUNE[1]);
    for (const [x, y] of [
      [13, 43],
      [15, 52],
      [22, 50],
      [24, 57],
    ])
      c.set(x, y, RUNE[2]);
  });
  put(s.art, mono, 0, 69);
  // Chains in an X, and the padlock.
  const chain = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 2);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(lerp(x0, x1, i / n));
      const y = Math.round(lerp(y0, y1, i / n));
      if (i % 2 === 0) {
        s.art.rect(x - 1, y - 1, 3, 3, IRON[3]);
        s.art.set(x, y, INK);
        s.art.set(x - 1, y - 1, IRON[5]);
      } else {
        s.art.set(x, y, IRON[4]);
        s.art.set(x + 1, y + 1, IRON[2]);
      }
    }
  };
  chain(8, 38, 30, 56);
  chain(30, 38, 8, 56);
  const lock = sub(9, 10, (c) => {
    c.rect(2, 0, 5, 1, IRON[4]);
    c.rect(2, 1, 1, 3, IRON[4]);
    c.rect(6, 1, 1, 3, IRON[3]);
    c.rect(1, 3, 7, 6, GOLD[1]);
    c.rect(1, 3, 7, 1, GOLD[2]);
    c.rect(1, 3, 1, 6, GOLD[2]);
    c.rect(4, 5, 1, 2, INK);
    c.rect(1, 8, 7, 1, GOLD[0]);
  });
  put(s.art, lock, 14, 53);
  return s;
}

/* ------------------------------------------------------- campfire group */

/** The Commander's standard: a vertical crimson gonfalon with the gold broken-ring sigil. */
function standard(): { pole: Canvas; cloth: Canvas } {
  const pole = sub(26, 77, (c) => {
    // Finial.
    c.rect(12, 1, 2, 1, GOLD[4]);
    c.rect(11, 2, 4, 3, GOLD[3]);
    c.rect(11, 2, 1, 3, GOLD[5]);
    c.rect(12, 5, 2, 2, GOLD[2]);
    // Crossbar.
    c.rect(1, 9, 24, 2, WOOD[4]);
    c.rect(1, 10, 24, 1, WOOD[2]);
    c.rect(0, 9, 2, 2, GOLD[3]);
    c.rect(24, 9, 2, 2, GOLD[3]);
    // Pole.
    for (let y = 7; y < 77; y++) {
      c.set(12, y, WOOD[4]);
      c.set(13, y, WOOD[2]);
      if (y % 13 === 5) c.rect(12, y, 2, 1, GOLD[3]);
    }
  });
  const cw = 20;
  const ch = 40;
  const cloth = new Canvas(cw + 2, ch + 2);
  const cx = 10;
  const cy = 15;
  for (let y = 0; y < ch; y++)
    for (let x = 0; x < cw; x++) {
      const notch = ch - 1 - (cw / 2 - Math.abs(x + 0.5 - cw / 2)) * 0.85;
      if (y > notch) continue;
      const fold = Math.sin((x + 0.5) * 0.95);
      let col = fold > 0.45 ? BANNER[2] : fold < -0.45 ? BANNER[0] : BANNER[1];
      if (x === 0 || x === cw - 1) col = hex('#4a1430');
      if ((x === 2 || x === cw - 3) && y > 1) col = GOLD[3];
      if ((x === 4 || x === cw - 5) && y > 3 && y % 2 === 0) col = hex('#2a8a9a');
      if (y === 1 && x > 1 && x < cw - 2) col = GOLD[3];
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      const a = (Math.atan2(y + 0.5 - cy, x + 0.5 - cx) * 180) / Math.PI;
      if (d >= 3.6 && d <= 5.6 && !(a > -70 && a < -25)) col = d > 4.8 ? GOLD[2] : GOLD[3];
      if (Math.abs(x + 0.5 - cx) < 0.6 && Math.abs(y + 0.5 - cy) < 3.4) col = Math.abs(y + 0.5 - cy) < 1.5 ? hex('#c8fff8') : hex('#4fd6d0');
      cloth.set(x + 1, y + 1, col);
    }
  cloth.outline(INK);
  return { pole, cloth };
}

function firePit(c: Canvas, e: Canvas, x: number, y: number) {
  c.ellipse(x, y, 10, 3, hex('#1a1412'));
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + 0.25;
    const sx = Math.round(x + Math.cos(a) * 10.5);
    const sy = Math.round(y + Math.sin(a) * 3.2);
    const front = Math.sin(a) > 0;
    c.rect(sx - 1, sy - 1, 3, 2, front ? STONE[2] : STONE[3]);
    c.rect(sx - 1, sy - 1, 2, 1, front ? STONE[3] : STONE[4]);
    c.set(sx + 1, sy, INK);
  }
  c.line(x - 6, y + 1, x + 5, y - 2, WOOD[2]).line(x - 5, y - 2, x + 6, y + 1, WOOD[1]);
  c.line(x - 5, y, x + 4, y - 3, WOOD[3]);
  // Flames and a few embers.
  const flame = [
    '.....o.....',
    '....oo.....',
    '....oyo....',
    '...oyo..o..',
    '...oyyo.oo.',
    '..oyYyo.oy.',
    '..oyYYyooy.',
    '.oyYWYYyyo.',
    '.oyYWWYYyo.',
    'oyYYWWWYyo.',
    'oyYWWWWWYyo',
    'oyYWWWWWYyo',
    '.oyYWWWYyo.',
    '..ooyyyoo..',
  ];
  e.stamp(flame, { o: FIRE[2], y: FIRE[3], Y: FIRE[4], W: FIRE[5] }, x - 5, y - 13);
  for (const [dx, dy, k] of [
    [-3, -17, 3],
    [4, -20, 4],
    [1, -25, 3],
    [-5, -22, 2],
  ])
    e.set(x + dx, y + dy, FIRE[k]);
  for (const [dx, dy] of [
    [-4, 1],
    [4, 0],
  ])
    e.set(x + dx, y + dy, FIRE[3]);
}

/* -------------------------------------------------------------- backdrop */

function pine(c: Canvas, x: number, base: number, h: number, body: Col) {
  const tiers = Math.max(3, Math.round(h / 8));
  const th = h / tiers;
  for (let i = 0; i < h; i++) {
    const u = i / h;
    const f = (i % th) / th;
    const w = Math.floor(f * (1.4 + u * h * 0.2) + u * h * 0.1 + 0.4);
    for (let k = -w; k <= w; k++) c.set(x + k, base - h + i, body);
  }
  c.rect(x, base, 1, 4, body);
}

/** Sky-lit rim on the upper-left edges of a silhouette layer. */
function rimLight(c: Canvas, rim: (x: number) => Col) {
  const src = c.clone();
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      if (!src.get(x, y)[3]) continue;
      if (!src.get(x, y - 1)[3] || (!src.get(x - 1, y)[3] && hash(x, y, 5) > 0.3)) c.set(x, y, rim(x));
    }
}

function backdrop(): Canvas {
  const c = new Canvas(W, H);
  const warmAt = (x: number) => Math.exp(-(((x - FX) / 230) ** 2));
  // Dusk haze, warmest low behind the camp's heart.
  for (let y = 0; y <= HZ + 4; y++)
    for (let x = 0; x < W; x++) {
      const v = clamp((y - 2) / (HZ - 4));
      c.set(x, y, bands(SKY, Math.pow(v, 1.2) * (0.5 + 0.5 * warmAt(x)), x, y, 3));
    }
  const rng = new Rng(7701);
  // Far treeline, hazed toward the sky.
  const far = new Canvas(W, H);
  const fh = fbm1D(7702, W, 9, 3);
  for (let x = rng.int(0, 4); x < W; x += rng.int(4, 8)) pine(far, x, HZ + 2, Math.round(9 + fh(x) * 16 + rng.int(-2, 2)), TREE[2]);
  c.blit(far, 0, 0, { map: (p, x, y) => mix(p, c.get(x, y), 0.3) });
  // Near trees: pines and a few broadleaves, backlit by the dusk.
  const near = new Canvas(W, H);
  let x = 6;
  while (x < W) {
    const clearOfHorns = x < 588 || x > 640;
    if (clearOfHorns) {
      const h = rng.int(20, 38);
      pine(near, x, HZ + 4, h, TREE[0]);
      if (rng.chance(0.3)) pine(near, x + rng.int(5, 8), HZ + 4, h - rng.int(6, 12), TREE[0]);
    }
    x += rng.int(15, 30);
  }
  const bush = fbm1D(7703, W, 34, 3);
  for (let i = 0; i < W; i++) {
    const top = Math.round(HZ - 2 - bush(i) * 6);
    near.rect(i, top, 1, HZ + 4 - top, TREE[0]);
  }
  rimLight(near, (i) => mix(TREE[2], hex('#6a3a50'), warmAt(i) * 0.75));
  c.blit(near, 0, 0);
  // Mist along the forest edge, thicker in places.
  const nm = fbm1D(7704, W, 14, 3);
  for (let y = HZ - 5; y <= HZ + 3; y++)
    for (let i = 0; i < W; i++) {
      const t = (1 - Math.abs(y - (HZ - 1)) / 5) * (0.15 + 0.75 * nm(i));
      if (bayer(i, y) < t * 0.6) c.set(i, y, mix(c.get(i, y), mix(hex('#4a3450'), hex('#7a4a5a'), warmAt(i)), 0.45));
    }
  // The wider war camp: hazy tents along the forest edge, a few lit from inside.
  for (const [tx, tw, lit] of [
    [65, 13, true],
    [126, 10, false],
    [195, 12, false],
    [395, 12, true],
    [457, 10, false],
    [517, 12, false],
  ] as [number, number, boolean][]) {
    const th = Math.round(tw * 0.72);
    const haze = c.get(tx, HZ - 6);
    const body = mix(hex('#5a4858'), haze, 0.25);
    const side = mix(hex('#3a2e40'), haze, 0.15);
    poly(c, [[tx, HZ + 4 - th], [tx - tw / 2, HZ + 4], [tx + tw / 2, HZ + 4]], body);
    poly(c, [[tx, HZ + 4 - th], [tx + tw / 2 + 4, HZ + 2 - th + 2], [tx + tw / 2 + 4, HZ + 3], [tx + tw / 2, HZ + 4]], side);
    c.rect(tx, HZ + 2 - th, 1, 2, body);
    if (lit) {
      c.set(tx, HZ + 2, FIRE[3]);
      c.set(tx, HZ + 3, FIRE[4]);
      c.set(tx - 1, HZ + 3, FIRE[2]);
    } else c.rect(tx, HZ + 1, 1, 3, mix(body, TREE[0], 0.6));
  }
  // The clearing: grass in the back, trodden earth where the camp walks, a calm front.
  const nA = fbm1D(7711, W, 11, 4);
  const nB = fbm1D(7712, W, 37, 3);
  const nG = fbm1D(7713, W, 17, 3);
  for (let y = HZ + 3; y < H; y++)
    for (let i = 0; i < W; i++) {
      const d = clamp((y - HZ) / (GROUND - HZ));
      let col: Col;
      if (y <= GROUND + 1) {
        const t = 0.08 + 0.6 * Math.pow(d, 0.9) + (nA(i + y * 5.3) - 0.5) * 0.26 + (nB(i * 1.7 + y * 9.1) - 0.5) * 0.14;
        col = bands(GRD, t, i, y, 3);
        if (nG(i * 1.3 + y * 6.7) > 0.58 - d * 0.12 && y < GROUND - 6) col = bands(GRASS, t * 1.05, i, y, 3);
      } else {
        const t = 0.62 - ((y - GROUND - 2) / (H - GROUND - 2)) * 0.2 + (nA(i * 0.6 + y * 3) - 0.5) * 0.06;
        col = bands(GRD, t, i, y, 2);
      }
      c.set(i, y, col);
    }
  // A worn path where the camp walks, along the feet line.
  const nP = fbm1D(7714, W, 23, 3);
  for (let y = GROUND - 12; y <= GROUND + 2; y++)
    for (let i = 0; i < W; i++) {
      const edge = GROUND - 9 + Math.round((nP(i) - 0.5) * 6);
      if (y < edge) continue;
      const t = 0.66 + (nA(i * 2.1 + y * 7) - 0.5) * 0.16 - (y === edge ? 0.08 : 0);
      c.set(i, y, bands(GRD, t, i, y, 3));
    }
  // Tufts and pebbles behind the feet line only; the label strip stays plain.
  for (let i = 0; i < 700; i++) {
    const tx = rng.int(0, W - 1);
    const ty = rng.int(HZ + 5, GROUND - 2);
    const d = (ty - HZ) / (GROUND - HZ);
    if (rng.float() < d * 0.6) continue;
    if (rng.chance(0.75)) {
      const col = GRASS[d < 0.4 ? 1 : 2];
      c.set(tx, ty, col);
      c.set(tx - 1, ty - 1, col);
      if (d > 0.3) c.set(tx + 1, ty - 1, GRASS[3]);
    } else {
      c.set(tx, ty, GRD[7]);
      c.set(tx + 1, ty, GRD[6]);
      c.set(tx, ty + 1, GRD[1]);
    }
  }
  // Dusk settles on the ends of the strip; the hearth holds the middle.
  for (let y = 2; y < H; y++)
    for (let i = 0; i < W; i++) {
      const e = clamp((Math.abs(i - FX) - 200) / 140);
      if (e > 0 && bayer(i, y) < e * 0.9) c.set(i, y, mix(c.get(i, y), hex('#140f1a'), 0.22));
    }
  return c;
}

/* ---------------------------------------------------------------- light */

/** Colour of a surface under a coloured light. */
const litBy = (p: Col, l: Col): Col => [
  Math.min(255, p[0] * (0.55 + (0.9 * l[0]) / 255) + l[0] * 0.25),
  Math.min(255, p[1] * (0.55 + (0.9 * l[1]) / 255) + l[1] * 0.25),
  Math.min(255, p[2] * (0.55 + (0.9 * l[2]) / 255) + l[2] * 0.25),
  255,
];

/** A point light: banded wash, stronger on edges that face it (rim). Outlines stay dark. */
function shine(c: Canvas, l: Light, rim = true) {
  const src = c.clone();
  const k0 = l.k ?? 1;
  const sy = l.sy ?? 1;
  for (let y = Math.max(0, Math.floor(l.y - l.reach / sy)); y <= Math.min(c.h - 1, Math.ceil(l.y + l.reach / sy)); y++)
    for (let x = Math.max(0, Math.floor(l.x - l.reach)); x <= Math.min(c.w - 1, Math.ceil(l.x + l.reach)); x++) {
      const p = src.get(x, y);
      if (!p[3] || lum(p) < 24) continue;
      const dx = x - l.x;
      const dy = (y - l.y) * sy;
      const d = Math.hypot(dx, dy) / l.reach;
      if (d >= 1) continue;
      const f = bands([0, 0.1, 0.2, 0.32, 0.46, 0.62], Math.pow(1 - d, 1.3), x, y, 3) * k0;
      if (f <= 0) continue;
      let facing = false;
      if (rim) {
        const n = Math.hypot(x - l.x, y - l.y) || 1;
        const q = src.get(Math.round(x - ((x - l.x) / n) * 1.5), Math.round(y - ((y - l.y) / n) * 1.5));
        facing = !q[3] || lum(q) < 24;
      }
      c.set(x, y, mix(p, litBy(p, l.col), Math.min(1, facing ? f * 2.2 : f)));
    }
}

/** Firelight on a champion sprite: only a thin warm rim on the edge that faces the fire. */
function heroRim(c: Canvas, fx: number, fy: number) {
  const src = c.clone();
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      const p = src.get(x, y);
      if (p[3] < 200 || lum(p) < 60) continue;
      const toward = Math.sign(fx - x);
      const q = src.get(x + toward, y);
      const q2 = src.get(x + toward * 2, y);
      if (q[3] && lum(q) >= 60) continue;
      if (!q[3] || !q2[3] || lum(q2) >= 60) c.set(x, y, mix(p, litBy(p, FIRE[4]), y > fy - 14 ? 0.45 : 0.3));
    }
}

/** Additive banded glow (the title scene's halo, drawn in place). */
function glow(c: Canvas, x: number, y: number, rx: number, ry: number, col: Col, levels: number[], power = 1.3) {
  for (let j = Math.floor(y - ry); j <= Math.ceil(y + ry); j++)
    for (let i = Math.floor(x - rx); i <= Math.ceil(x + rx); i++) {
      if (!c.inside(i, j)) continue;
      const d = Math.hypot((i + 0.5 - x) / rx, (j + 0.5 - y) / ry);
      if (d >= 1) continue;
      const a = bands(levels, Math.pow(1 - d, power), i, j, 3) / 255;
      if (a <= 0) continue;
      const p = c.get(i, j);
      c.set(i, j, [Math.min(255, p[0] + col[0] * a), Math.min(255, p[1] + col[1] * a), Math.min(255, p[2] + col[2] * a), 255]);
    }
}

/** Dithered contact shadow under a footprint. */
function shadow(c: Canvas, x0: number, x1: number, y: number) {
  const cx = (x0 + x1) / 2;
  const rx = (x1 - x0) / 2 + 2;
  for (let j = y - 2; j <= y + 2; j++)
    for (let i = Math.floor(cx - rx); i <= Math.ceil(cx + rx); i++) {
      const d = Math.hypot((i - cx) / rx, (j - y) / 2.4);
      if (d >= 1) continue;
      if (bayer(i, j) < (1 - d) * 0.9) c.set(i, j, mix(c.get(i, j), hex('#120e14'), 0.45));
    }
}

/** The firelight pool on the ground: flat dithered bands of #c8783c, #f0b060 at the heart. */
function firePool(c: Canvas, x: number, y: number) {
  const POOL = [hex('#c8783c'), hex('#c8783c'), hex('#c8783c'), hex('#d8904a'), hex('#f0b060')];
  const amt = [0, 0.12, 0.24, 0.38, 0.52, 0.66];
  const n = fbm1D(7801, W, 13, 3);
  for (let j = HZ; j < H; j++)
    for (let i = 0; i < W; i++) {
      const d = Math.hypot((i - x) / 116, (j - y) / (j < y ? 28 : j <= GROUND + 2 ? 20 : 15)) * (1 + (n(i * 1.3 + j * 4) - 0.5) * 0.3);
      if (d >= 1) continue;
      const k = bands([0, 1, 2, 3, 4, 5], Math.pow(1 - d, 1.2), i, j, 2.2);
      if (!k) continue;
      c.set(i, j, mix(c.get(i, j), POOL[Math.min(4, k - 1)], amt[k]));
    }
}

/* ------------------------------------------------------------- sprites */

function readSprite(name: string): Canvas {
  const png = PNG.sync.read(fs.readFileSync(path.join(ROOT, 'public/assets/units', name)));
  const c = new Canvas(png.width, png.height);
  c.data.set(png.data);
  return c;
}

/* ---------------------------------------------------------------- scene */

function bbox(c: Canvas) {
  let x0 = c.w;
  let y0 = c.h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++)
      if (c.get(x, y)[3]) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

function build() {
  const bg = backdrop();
  const props = new Canvas(W, H);
  const emit = new Canvas(W, H);
  const lights: Light[] = [];
  const makers: Record<string, () => Station> = {
    raiders: barracks,
    summon: summonGate,
    inventory: armory,
    skilltree: starShrine,
    quests: questBoard,
    challenges: trainingGround,
    events: pavilion,
    merchant: wagon,
    raids: obelisk,
  };
  const stations: Record<string, { x: number; y: number; w: number; h: number; cx: number; top: number }> = {};
  const points: Record<string, P> = {};
  for (const [id, cx] of SLOTS) {
    const s = makers[id]();
    const b = bbox(s.art);
    const ox = Math.round(cx - (b.x + b.w / 2));
    const oy = GROUND - (b.y + b.h - 1);
    props.blit(s.art, ox, oy);
    emit.blit(s.emit, ox, oy);
    for (const l of s.lights) lights.push({ ...l, x: l.x + ox, y: l.y + oy });
    for (const [k, p] of Object.entries(s.points)) points[k] = [Math.round(p[0] + ox), Math.round(p[1] + oy)];
    stations[id] = { x: b.x + ox, y: b.y + oy, w: b.w, h: b.h, cx: Math.round(b.x + ox + b.w / 2), top: b.y + oy };
    shadow(bg, b.x + ox, b.x + ox + b.w - 1, GROUND + 1);
  }
  // The heart of the camp: the fire, the standard beside it, two champions.
  const group = new Canvas(W, H);
  const groupEmit = new Canvas(W, H);
  const { pole, cloth } = standard();
  const px = FX - 16;
  put(group, pole, px - 12, GROUND - 1);
  group.blit(cloth, px - 10, GROUND - 1 - 76 + 10);
  const foot = sub(9, 4, (c) => {
    c.rect(1, 1, 3, 3, STONE[3]);
    c.rect(4, 2, 4, 2, STONE[2]);
    c.rect(1, 1, 2, 1, STONE[4]);
  });
  put(group, foot, px - 4, GROUND);
  firePit(group, groupEmit, FX, FY);
  // Champions: the real sprites 1:1, kept off the wash so they keep their colours.
  const heroes = new Canvas(W, H);
  heroes.blit(readSprite('aetheryn/east.png'), FX - 44, GROUND - 30);
  heroes.blit(readSprite('nyxara/west.png'), FX + 10, GROUND - 30);
  shadow(bg, FX - 35, FX - 21, GROUND + 1);
  shadow(bg, FX + 21, FX + 32, GROUND + 1);
  const gb = bbox(group.clone().blit(groupEmit, 0, 0).blit(heroes, 0, 0));
  stations.campfire = { ...gb, cx: FX, top: gb.y };
  props.blit(group, 0, 0);
  emit.blit(groupEmit, 0, 0);
  points.fire = [FX, FY - 7];
  // Light the ground and the props.
  const fireLight: Light = { x: FX, y: FY - 6, col: FIRE[4], reach: 165, k: 1, sy: 1.25 };
  firePool(bg, FX, FY + 2);
  shine(props, fireLight);
  for (const l of lights) {
    shine(bg, { ...l, sy: Math.max(2.4, l.sy ?? 1), y: Math.max(l.y, GROUND - 4) }, false);
    shine(props, l);
  }
  heroRim(heroes, FX, FY - 6);
  const out = bg.clone().blit(props, 0, 0).blit(heroes, 0, 0).blit(emit, 0, 0);
  // Glows.
  glow(out, FX, FY - 8, 84, 40, hex('#ff8a30'), [0, 0, 10, 18, 28, 40, 54, 70], 1.3);
  glow(out, FX, FY - 8, 26, 24, hex('#ffa848'), [0, 0, 9, 16, 26, 38, 54, 74], 1.5);
  glow(out, points.portal[0], points.portal[1], 24, 24, RIFT[1], [0, 0, 10, 18, 28, 40], 1.3);
  glow(out, points.forge[0], points.forge[1], 12, 9, hex('#ff7a30'), [0, 0, 12, 22, 34, 48], 1.3);
  glow(out, points.star[0], points.star[1], 14, 14, CYAN[2], [0, 0, 10, 18, 28, 40], 1.3);
  for (const l of lights) if (l.reach <= 18) glow(out, l.x, l.y, 8, 8, hex('#ffab40'), [0, 0, 12, 22, 34, 48], 1.4);
  // Divider.
  out.rect(0, 0, W, 2, DIVIDER);
  return { out, stations, points };
}

function check(stations: Record<string, { x: number; y: number; w: number; h: number }>) {
  const list = SLOTS.map(([id]) => ({ id, ...stations[id] }));
  for (const s of list) {
    if (s.w > 56) console.warn(`! ${s.id} is ${s.w} px wide`);
    if (s.h > 78 || s.y < 16) console.warn(`! ${s.id} is ${s.h} px tall (top ${s.y})`);
    if (s.y + s.h - 1 !== GROUND) console.warn(`! ${s.id} does not stand on the feet line`);
  }
  for (let i = 0; i + 1 < list.length; i++) {
    const gap = list[i + 1].x - (list[i].x + list[i].w);
    if (gap < 8) console.warn(`! ${list[i].id} / ${list[i + 1].id}: gap ${gap}`);
  }
  console.log(list.map((s) => `${s.id} ${s.x}..${s.x + s.w - 1} (${s.w}x${s.h})`).join('\n'));
}

const { out, stations, points } = build();
check(stations);
out.save(path.join(OUT, 'camp.png'));
const meta = {
  w: W,
  h: H,
  ground: GROUND,
  stations: Object.fromEntries(Object.entries(stations).filter(([id]) => id !== 'campfire')),
  campfire: stations.campfire,
  fire: points.fire,
  portal: points.portal,
  forge: points.forge,
};
fs.writeFileSync(path.join(OUT, 'camp.json'), JSON.stringify(meta, null, 2) + '\n');
const preview = process.argv[2];
if (preview) out.scaled(3).save(preview);
console.log('camp: wrote camp.png and camp.json');
