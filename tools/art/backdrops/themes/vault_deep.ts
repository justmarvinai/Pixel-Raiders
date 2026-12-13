/**
 * The Echoing Deep: the cavern below the Vault of Echoes, where the echoes of
 * the Gate shard have grown into violet crystal and swallowed the ruins of the
 * people who built the vault. The second chamber of the intro dungeon.
 */
import {
  type Col, Canvas, H, HORIZON, Rng, W, blotches, boulder, clamp, cols, depth, fbm1D, fillRidge, glow, groundBase, hazeMix, heights, hex, layer, lerp, mist, mix,
  place, px, scatter, spread, vGradient, wrap,
} from '../lib.ts';
import { spikes } from '../props.ts';
import { type Vein, riftLight } from '../../lib/rift.ts';
import { MID, NEAR, brazier, brokenArch, chain, column, firelight, pier, slab } from './vault.ts';
import type { Theme } from '../theme.ts';

const SEED = 7900;

/** Rift crystal, dark -> light: the vault's rift violet under a deeper outline. */
const CRYSTAL = cols('#1c0c3c', '#3a1c78', '#7a3ff0', '#b07cff', '#e6d0ff');
/** The same crystal deeper in the cavern, in the shadow of the ruins. */
const DIM = cols('#130a2a', '#2a1760', '#4a2c9c', '#6e50c8', '#a08ae8');
/** Crystal seen through the haze. */
const HAZY = cols('#1d1838', '#2a2350', '#362e64', '#463c7c', '#5e52a0');
/** Crystal in the dark right in front of the eye. */
const SHADOWED = cols('#06040e', '#130b2a', '#221446', '#36206c', '#563a9c');
/** Teal-white glints: the hot heart of the rift light. */
const GLINT = cols('#3aa8b8', '#7fe9f2', '#e6fbff');
/** The vault's stone as the crystal lights it. */
const LIT_STONE = cols('#0e0c1c', '#29244a', '#3f386a', '#5a528c', '#8a80c0');
/** Light the crystal throws on stone. */
const GLOW = hex('#6b3ee6');
/** Violet haze hanging in the cavern. */
const HAZE = hex('#2a2450');
/** Where no light reaches. */
const DARK = hex('#040308');
const VOID = hex('#020104');
const CLEAR: Col = [0, 0, 0, 0];

// ---------------------------------------------------------------- helpers

/** Flat steps of crystal light on whatever opaque pixels are nearby: the violet twin of `firelight`. */
function spill(c: Canvas, cx: number, cy: number, r: number, strength = 1, squash = 1) {
  for (let y = Math.floor(cy - r * squash); y <= cy + r * squash; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, (y - cy) / squash) / r;
      if (d > 1 || y < 0 || y >= H) continue;
      const here = c.get(wrap(x), y);
      if (here[3] < 255) continue;
      c.set(wrap(x), y, mix(here, GLOW, (d < 0.4 ? 0.3 : d < 0.7 ? 0.18 : 0.08) * strength));
    }
}

/** Darken everything opaque away from the light, in flat steps dithered only between steps. */
function shade(c: Canvas, light: (x: number, y: number) => number, levels = 5) {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = c.get(x, y);
      if (p[3] === 255) c.set(x, y, hazeMix(p, DARK, 1 - clamp(light(x, y)), x, y, levels));
    }
}

/** Haze a layer toward the floor: none above `y0`, `max` at `y1`. */
function hazeDown(c: Canvas, y0: number, y1: number, max: number) {
  for (let y = y0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = c.get(x, y);
      if (p[3] === 255) c.set(x, y, hazeMix(p, HAZE, clamp((y - y0) / (y1 - y0)) * max, x, y));
    }
}

/** Horizontal distance with wrap. */
const span = (x: number, cx: number) => {
  const d = Math.abs(wrap(x) - wrap(cx));
  return Math.min(d, W - d);
};

interface PrismOpts {
  /** a bright heart, for the crystals that shine */
  core?: boolean;
  /** far crystal: no outline, no glints */
  flat?: boolean;
}

/**
 * One faceted crystal from its root (x0, y0) to its tip (x1, y1), lit from the
 * top-left whatever its angle: a lit face with a bright ridge, a broad middle
 * face crossed by a fracture plane, a dark face, and a pointed tip whose facets
 * catch the light. `r` dark -> light (5), r[0] being the outline.
 */
function prism(c: Canvas, rng: Rng, x0: number, y0: number, x1: number, y1: number, w: number, r: Col[], o: PrismOpts = {}) {
  const len = Math.hypot(x1 - x0, y1 - y0);
  const ax = (x1 - x0) / len;
  const ay = (y1 - y0) / len;
  // across the axis, toward whichever side faces the light
  const flip = ax - ay > 0 ? -1 : 1;
  const nx = -ay * flip;
  const ny = ax * flip;
  const half = w / 2;
  const tip = Math.max(2, w * 0.85);
  const pad = Math.ceil(half) + 2;
  const left = Math.floor(Math.min(x0, x1)) - pad;
  const top = Math.floor(Math.min(y0, y1)) - pad;
  const t = new Canvas(Math.ceil(Math.abs(x1 - x0)) + pad * 2 + 2, Math.ceil(Math.abs(y1 - y0)) + pad * 2 + 2);
  const plane = rng.range(0.2, 0.55) * (len - tip);
  for (let j = 0; j < t.h; j++)
    for (let i = 0; i < t.w; i++) {
      const dx = left + i + 0.5 - x0;
      const dy = top + j + 0.5 - y0;
      const s = dx * ax + dy * ay;
      const q = dx * nx + dy * ny;
      if (s < 0 || s > len) continue;
      const hw = s > len - tip ? half * ((len - s) / tip) : half;
      if (hw < 0.4 || Math.abs(q) > hw) continue;
      const u = (q + hw) / (2 * hw);
      let k = u > 0.7 ? 3 : u > 0.26 ? 2 : 1;
      if (s > len - tip) k += 1;
      else if (Math.abs(q - hw * 0.4) < 0.55 && s > len * 0.3) k = 4;
      else if (k === 2 && w >= 7 && Math.abs(s - plane - (q + hw) * 0.9) < 0.6) k = 3;
      if (o.core && k === 2 && u > 0.36 && u < 0.62 && s > len * 0.2) k = 3;
      if (s < 2) k -= 1;
      t.set(i, j, o.core && Math.abs(q + hw * 0.02) < 0.5 && s > len * 0.45 && s < len - tip ? GLINT[s > len * 0.7 ? 2 : 1] : r[clamp(k, 1, 4)]);
    }
  if (!o.flat) {
    t.outline(r[0]);
    const at = (s: number, q: number, col: Col) => {
      const i = Math.round(x0 + ax * s + nx * q - left - 0.5);
      const j = Math.round(y0 + ay * s + ny * q - top - 0.5);
      if (t.get(i, j)[3]) t.set(i, j, col);
    };
    at(len - 1.2, 0, GLINT[2]);
    if (len > 16) at(rng.range(0.45, 0.8) * (len - tip), half * 0.4, GLINT[rng.chance(0.5) ? 1 : 2]);
  }
  c.blit(t, left, top, { wrapX: true });
}

/**
 * A crystal outcrop: a few prisms at varied angles out of one root, the
 * tallest at the back. `lean` tilts the spray (radians, + = right).
 */
function outcrop(c: Canvas, rng: Rng, x: number, base: number, size: number, r: Col[] = CRYSTAL, o: { lean?: number; fan?: number; glow?: number; n?: number; width?: number; flat?: boolean } = {}) {
  const lean = o.lean ?? 0;
  if (o.glow) glow(c, x + Math.sin(lean) * size * 0.4, base - size * 0.45, size * 1.1, GLOW, o.glow, 0.8);
  const n = o.n ?? 3 + Math.floor(size / 20);
  const fan = o.fan ?? 1;
  const parts = Array.from({ length: n }, (_, i) => {
    const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
    return { u, a: lean + u * fan * 0.5 + rng.range(-0.12, 0.12), h: size * (1 - Math.abs(u) * 0.5) * rng.range(0.7, 1.05) };
  }).sort((p, q) => q.h - p.h);
  parts.forEach((p, i) => {
    const rx = x + p.u * size * 0.2;
    const w = Math.max(3, Math.round(p.h * (o.width ?? 0.23) * rng.range(0.85, 1.15)));
    prism(c, rng, rx, base + 1, rx + Math.sin(p.a) * p.h, base + 1 - Math.cos(p.a) * p.h, w, r, { core: i === 0 && size > 30 && !o.flat, flat: o.flat });
  });
}

/** A crystal seam through rock: long straight runs with small turns, few branches. */
function seam(rng: Rng, x: number, y: number, angle: number, len: number, branch = 0.03, w = 1): Vein[] {
  const out: Vein[] = [];
  let a = angle;
  let run = 0;
  for (let i = 0; i < len; i++) {
    if (run-- <= 0) {
      a = angle + rng.range(-0.45, 0.45);
      run = rng.int(6, 16);
    }
    x += Math.cos(a);
    y += Math.sin(a);
    out.push({ x, y, t: i / len, w });
    if (w === 1 && i > 8 && rng.chance(branch)) out.push(...seam(rng, x, y, angle + rng.pick([-1, 1]) * rng.range(0.7, 1.2), rng.int(8, 18), 0, 0.55));
  }
  return out;
}

/** Tiny crystal knots along the main seams, where the echo has set hard. */
function knots(c: Canvas, rng: Rng, veins: Vein[], chance: number) {
  for (const v of veins) {
    if (v.w < 1 || v.t > 0.7 || !rng.chance(chance)) continue;
    const x = Math.round(v.x);
    const y = Math.round(v.y);
    px(c, x, y - 2, CRYSTAL[0]);
    px(c, x, y - 1, CRYSTAL[4]);
    px(c, x - 1, y, CRYSTAL[3]);
    px(c, x, y, CRYSTAL[3]);
    px(c, x + 1, y, CRYSTAL[2]);
    px(c, x, y + 1, CRYSTAL[1]);
  }
}

// ------------------------------------------------------------------ layers

// the landmark: right of centre, clear of the wave banner, above the enemy line
const DOOR_X = 412;
const SPRING = 124;
const OPEN = 21;

/**
 * The carved portal the crystal grew out of: a frame of dressed stone with an
 * arch of voussoirs springing from imposts, under a cornice, all of the
 * vault's stone in the crystal's light. Its crown is broken where the crystal
 * came through.
 */
function portal(rng: Rng) {
  const P = LIT_STONE;
  const R = OPEN;
  const T = 10;
  const F = R + T + 4;
  const crown = SPRING - R - T;
  const cornice = crown - 6;
  const top = cornice - 2;
  const ox = F + 6;
  const p = new Canvas(ox * 2 + 1, 180 - top);
  const at = (x: number, y: number, col: Col) => p.set(x - DOOR_X + ox, y - top, col);
  const tear = fbm1D(SEED + 3, W, 60, 2);
  for (let y = cornice + 4; y < 180; y++)
    for (let x = DOOR_X - F; x <= DOOR_X + F; x++) {
      const dx = x + 0.5 - DOOR_X;
      const above = y < SPRING;
      const d = above ? Math.hypot(dx, y + 0.5 - SPRING) : Math.abs(dx);
      if (d < R) {
        at(x, y, VOID);
        continue;
      }
      // the crown is gone where the crystal broke through
      if (above && dx > -7 - (SPRING - y) * 0.05 && dx < 17 + tear(x) * 6 && y < crown + 7 + Math.round(tear(x + 40) * 6)) continue;
      const edge = x === DOOR_X - F ? P[3] : x === DOOR_X + F ? P[1] : null;
      let col: Col;
      if (above && d < R + T) {
        const v = (d - R) / T;
        const a = Math.atan2(SPRING - y - 0.5, dx);
        col = v < 0.18 ? P[4] : v > 0.84 ? P[1] : dx < 0 ? P[3] : P[2];
        if (((a / Math.PI) * 11) % 1 < 0.09 && v >= 0.18) col = P[1];
      } else if (!above && d < R + 2) {
        col = P[4];
      } else {
        // dressed blocks in courses
        const row = Math.floor((y - cornice) / 9);
        col = (y - cornice) % 9 === 8 || (x - DOOR_X + F + (row % 2) * 7) % 14 === 13 ? P[1] : P[2];
      }
      at(x, y, edge ?? col);
    }
  for (const side of [-1, 1]) {
    slab(p, ox + side * (R + T / 2), SPRING - top - 2, T + 4, 3, P);
    slab(p, ox + side * (R + T / 2), SPRING - top + 1, T, 2, P);
  }
  slab(p, ox, cornice - top, F * 2 + 10, 3, P);
  slab(p, ox, cornice - top + 3, F * 2 + 4, 2, P);
  for (let x = ox - 5; x <= ox + 18; x++) for (let y = 0; y < cornice - top + 6; y++) p.set(x, y, CLEAR);
  // cracks through what still stands
  for (const [x, y, a, len] of [[DOOR_X - R - 7, SPRING + 8, 1.7, 30], [DOOR_X + R + 6, SPRING - 4, 1.3, 40], [DOOR_X - R - 6, cornice + 7, 2.3, 14]]) {
    for (const v of seam(rng, x, y, a, len, 0)) {
      const i = Math.round(v.x) - DOOR_X + ox;
      const j = Math.round(v.y) - top;
      if (p.get(i, j)[3] && p.get(i, j)[0] !== VOID[0]) p.set(i, j, P[0]);
    }
  }
  p.outline(hex('#07050e'));
  return { canvas: p, x: DOOR_X - ox, y: top };
}

/** The giant echo of the shard, grown up out of the doorway and through its crown. */
function landmark(c: Canvas, rng: Rng) {
  const base = 179;
  prism(c, rng, DOOR_X + 12, base, DOOR_X + 21, 126, 11, CRYSTAL);
  prism(c, rng, DOOR_X - 9, base, DOOR_X - 17, 114, 12, CRYSTAL);
  prism(c, rng, DOOR_X + 1, base, DOOR_X + 7, 62, 20, CRYSTAL, { core: true });
  prism(c, rng, DOOR_X - 15, base, DOOR_X - 25, 156, 9, CRYSTAL);
  prism(c, rng, DOOR_X + 18, base, DOOR_X + 27, 160, 8, CRYSTAL);
  // growths creeping over the stone
  outcrop(c, rng, DOOR_X - 36, SPRING - OPEN - 17, 9, CRYSTAL, { lean: -0.3, n: 3 });
  outcrop(c, rng, DOOR_X + 37, SPRING + 30, 8, CRYSTAL, { lean: 0.4, n: 2 });
}

function sky() {
  const c = layer();
  const rng = new Rng(SEED + 1);
  vGradient(c, 0, 40, cols('#120e22', '#1a1530'));
  // the cavern wall: shelves of rock, each catching the light on its crests
  const shelves: [number, number, number][] = [[34, 18, 5], [60, 16, 7], [86, 18, 6], [112, 16, 8], [138, 14, 7], [160, 10, 9]];
  shelves.forEach(([base, amp, cells], k) => {
    const t = k % 2 ? cols('#18142c', '#262142', '#352e58') : cols('#1c1733', '#2a2448', '#3c3463');
    fillRidge(c, heights(SEED + 60 + k, base, amp, cells, 4), { light: t[1], shade: t[0], rim: t[2], facet: 4, skew: 0.8, bottom: 180 });
  });
  // the crystal is the only light: the wall sinks into the dark away from it
  shade(c, (x, y) => 0.16 + 0.88 * clamp(1 - Math.hypot(span(x, DOOR_X) / 1.35, y - 114) / 150));
  spill(c, DOOR_X + 4, 116, 116, 0.9, 0.75);
  // seams of crystal threading out through the rock
  const veins: Vein[] = [];
  const roots: [number, number, number, number][] = [
    [DOOR_X - 42, 154, Math.PI + 0.14, 110],
    [DOOR_X - 42, 134, Math.PI - 0.3, 56],
    [DOOR_X + 42, 146, -0.12, 120],
    [DOOR_X + 42, 164, 0.06, 80],
    [DOOR_X - 30, 84, -Math.PI / 2 - 0.7, 34],
    [DOOR_X + 40, 90, -0.55, 46],
  ];
  for (const [x, y, a, len] of roots) veins.push(...seam(rng, x, y, a, len, 0.03));
  for (const [x, y, a, len] of [[120, 122, -0.25, 40], [660, 100, 0.3, 60], [830, 130, -0.2, 50]]) veins.push(...seam(rng, x, y, a, len, 0.04).map((v) => ({ ...v, t: 0.4 + v.t * 0.6 })));
  riftLight(c, veins, { reach: 9, hot: 0.1, power: 0.85, yMin: 50, yMax: 176, wrapX: true });
  knots(c, rng, veins, 0.04);
  glow(c, DOOR_X + 4, 118, 54, GLOW, 0.45, 1.05);
  const door = portal(rng);
  c.blit(door.canvas, door.x, door.y);
  landmark(c, rng);
  // haze where the wall meets the floor
  for (let y = 134; y < 180; y++) for (let x = 0; x < W; x++) c.set(x, y, hazeMix(c.get(x, y), HAZE, clamp((y - 134) / 40) * 0.6, x, y));
  return c;
}

/** One stalactite: lit left face, dark right face, a glint of crystal light at the tip. tones [dark, body, lit, tip]. */
function stalactite(c: Canvas, x: number, root: number, len: number, w: number, t: Col[]) {
  for (let y = root; y < root + len; y++) {
    const hw = (w / 2) * Math.pow(1 - (y - root) / len, 0.85);
    const a = Math.round(x - hw);
    const b = Math.max(a, Math.round(x + hw) - 1);
    for (let i = a; i <= b; i++) px(c, i, y, i === a ? t[2] : i < x - 0.5 ? t[1] : t[0]);
  }
  px(c, x - 1, Math.round(root + len) - 1, t[3]);
}

/** The cavern roof: a ragged dark mass hung with stalactites in uneven clumps. */
function roof(c: Canvas, rng: Rng, base: number, t: Col[]) {
  const f = fbm1D(SEED + 12, W, 7, 3);
  const edge = Array.from({ length: W }, (_, x) => Math.round(base + (f(x) - 0.5) * 16));
  for (let x = 0; x < W; x++) for (let y = 0; y <= edge[x]; y++) c.set(x, y, y >= edge[x] - 1 ? t[0] : t[1]);
  for (let x = rng.int(0, 20); x < W; x += rng.int(18, 44)) {
    const big = rng.chance(0.4);
    const len = big ? rng.range(24, 44) : rng.range(7, 18);
    const w = big ? rng.range(7, 11) : rng.range(3, 6);
    stalactite(c, x, edge[wrap(x)] - 2, len, w, t);
    for (let k = big ? rng.int(1, 3) : 0; k > 0; k--) stalactite(c, x + rng.int(-6, 7), edge[wrap(x)] - 2, len * rng.range(0.3, 0.6), w * 0.55, t);
  }
  return edge;
}

function far() {
  const c = layer();
  const rng = new Rng(SEED + 10);
  // the floor of the cavern far off: rubble and stumps of rock
  fillRidge(c, spikes(SEED + 11, 177, 9, 30, 24), { light: HAZY[2], shade: HAZY[1], rim: HAZY[3], facet: 2, skew: 0.35, bottom: 178 });
  // distant crystal: spires and clumps rising out of the haze
  const forms: [number, number, number, number][] = [[40, 70, -0.12, 4], [150, 52, 0.22, 2], [262, 86, 0.05, 3], [522, 60, -0.2, 4], [612, 40, 0.3, 1], [700, 92, 0.08, 2], [812, 50, -0.25, 3], [890, 66, 0.15, 1]];
  for (const [x, h, lean, n] of forms) {
    glow(c, x, 160, h * 0.8, GLOW, 0.3, 0.8);
    outcrop(c, rng, x, 177, h, HAZY, { lean, fan: 0.8, n, width: n === 1 ? 0.2 : 0.15, flat: true });
  }
  hazeDown(c, 84, 176, 0.72);
  const edge = roof(c, rng, 58, cols('#09070f', '#110e1e', '#1b1730', '#3a3068'));
  // crystal growing down from the roof
  for (const [x, len, lean] of [[96, 30, 0.1], [330, 22, -0.15], [586, 36, 0.12], [760, 26, -0.1]]) {
    prism(c, rng, x, edge[x] - 2, x + lean * len, edge[x] - 2 + len, Math.max(5, len / 5), HAZY, { flat: true });
    prism(c, rng, x + 6, edge[x] - 2, x + 6 + 0.3 * len, edge[x] + len * 0.5, 4, HAZY, { flat: true });
  }
  return c;
}

/**
 * A run of the old aqueduct: round arches on square piers under the channel.
 * The `gap` bay has fallen, and both ends are broken off block by block.
 */
function aqueduct(c: Canvas, rng: Rng, x0: number, bays: number, step: number, spring: number, base: number, gap: number) {
  const PW = 18;
  const R = step / 2 - PW / 2;
  const T = 8;
  const deck = spring - R - T - 7;
  const x1 = x0 + bays * step;
  const reach = R + PW / 2 - 2;
  for (let x = x0 - reach; x <= x1 + reach; x++) {
    const p = x0 + Math.round((x - x0) / step) * step;
    const dp = x - p;
    const dx = x + 0.5 - (p + (dp >= 0 ? step / 2 : -step / 2));
    const outside = x < x0 - PW / 2 || x > x1 + PW / 2;
    for (let y = deck; y < base; y++) {
      if (outside && y >= spring) break;
      let col: Col | null = null;
      const d = y < spring ? Math.hypot(dx, y + 0.5 - spring) : 99;
      if (Math.abs(dp) < PW / 2 && (y >= spring || d >= R + T)) {
        const u = (dp + PW / 2) / PW;
        col = u < 0.13 ? MID[3] : u < 0.6 ? MID[2] : MID[1];
        if ((y - spring) % 10 === 9 || dp === PW / 2 - 1) col = MID[0];
      } else if (y < spring && d >= R + T) {
        const row = Math.floor((y - deck) / 8);
        col = (y - deck) % 8 === 7 || (x + (row % 2) * 8) % 16 === 0 ? MID[0] : MID[1];
      } else if (y < spring && d >= R) {
        const a = Math.atan2(spring - y - 0.5, dx);
        col = d < R + 1.3 ? (dx < 0 ? MID[3] : MID[1]) : d > R + T - 1.2 ? MID[0] : MID[2];
        if (((a * 9) / Math.PI) % 1 < 0.12 && d >= R + 1.3) col = MID[1];
      }
      if (col) px(c, x, y, col);
    }
  }
  slab(c, (x0 + x1) / 2, deck - 5, x1 - x0 + reach * 2 + 6, 3, MID);
  slab(c, (x0 + x1) / 2, deck - 2, x1 - x0 + reach * 2 + 2, 2, MID);
  const clear = (x0c: number, x1c: number, y: number) => {
    for (let yy = y; yy < y + 4; yy++) for (let x = Math.round(x0c); x <= x1c; x++) c.set(wrap(x), yy, CLEAR);
  };
  // the broken ends, course by course
  for (const [face, dir] of [[x0 - PW / 2, -1], [x1 + PW / 2, 1]] as const) {
    let keep = reach * rng.range(0.4, 0.8);
    for (let y = deck - 6; y < spring; y += 4) {
      keep = clamp(keep + rng.int(-9, 5), 2, reach);
      if (dir < 0) clear(face - reach - 8, face - keep, y);
      else clear(face + keep, face + reach + 8, y);
    }
  }
  // the fallen bay
  const g = x0 + (gap + 0.5) * step;
  for (let y = deck - 6; y < spring + 18; y += 4) {
    const r = (step / 2 + 6) * Math.pow(clamp((spring + 18 - y) / (spring + 24 - deck)), 0.45) + rng.int(-6, 6);
    clear(g - r, g + r, y);
  }
  for (let k = 0; k < 5; k++) place(c, boulder(rng, rng.int(9, 18), rng.int(5, 10), MID, MID[0]), g + rng.int(-step / 3, step / 3), base + 1);
  return { deck, gapX: g };
}

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  const base = HORIZON + 4;
  // a pier of the lower halls, its vault long fallen
  pier(c, rng, 60, 22, 98, base);
  const cut = fbm1D(SEED + 21, W, 48, 2);
  for (let x = 20; x <= 100; x++) for (let y = 0; y < 78 + Math.round((cut(x) - 0.5) * 16); y++) c.set(x, y, CLEAR);
  brokenArch(c, rng, 172, 288, base, 120);
  const aq = aqueduct(c, rng, 520, 3, 124, 126, base, 1);
  // crystal swallowing the stone
  outcrop(c, rng, aq.gapX, base, 66, DIM, { glow: 0.45, fan: 1.1, n: 5 });
  outcrop(c, rng, 60, 82, 22, DIM, { lean: -0.15 });
  outcrop(c, rng, 232, base, 34, DIM, { glow: 0.3, lean: 0.25 });
  outcrop(c, rng, 196, 86, 14, DIM, { lean: -0.5, n: 3 });
  outcrop(c, rng, 512, base, 34, DIM, { lean: -0.4, glow: 0.3 });
  outcrop(c, rng, 900, base, 28, DIM, { lean: 0.35 });
  for (const x of [566, 830]) outcrop(c, rng, x, aq.deck - 6, rng.int(11, 16), DIM, { n: 3 });
  outcrop(c, rng, 380, base, 20, DIM, { glow: 0.25, lean: 0.2 });
  for (const [x, y, r] of [[aq.gapX, 140, 74], [232, 150, 46], [512, 150, 46]]) spill(c, x, y, r, 0.9);
  // the rubble the ruins sank into
  fillRidge(c, spikes(SEED + 22, base + 2, 10, 70, 14), { light: hex('#2c2a44'), shade: hex('#201e34'), rim: hex('#3c3a5c'), facet: 2, skew: 0.3, bottom: base + 6 });
  hazeDown(c, 110, 176, 0.5);
  mist(c, 169, 5, hex('#3a3266'), SEED + 26, 0.4);
  return c;
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 6;
  const rock = cols('#0c0a14', '#18142a', '#28223e', '#3e3660');
  // a column of the lower halls, snapped, crystal bursting from the break
  const colX = 604;
  column(c, rng, colX, 38, 74, base - 16, true);
  slab(c, colX, base - 16, 44, 3, NEAR);
  slab(c, colX, base - 13, 40, 2, NEAR);
  slab(c, colX, base - 11, 48, 4, NEAR);
  slab(c, colX, base - 7, 54, 8, NEAR);
  outcrop(c, rng, colX + 2, 84, 32, CRYSTAL, { glow: 0.4, lean: 0.15, fan: 1.3 });
  // the great outcrops, each with a smaller spray at its foot
  for (const [x, size, lean, fan] of [[128, 72, 0.28, 1.1], [336, 28, -0.4, 1], [490, 40, -0.2, 1.2], [722, 26, 0.45, 0.9], [858, 80, -0.25, 1.2]] as const) {
    outcrop(c, rng, x, base, size, CRYSTAL, { glow: 0.5, lean, fan });
    outcrop(c, rng, x + Math.round(size * 0.5), base + 1, Math.round(size * 0.35), CRYSTAL, { lean: lean + 0.5, n: 2 });
  }
  outcrop(c, rng, colX - 34, base, 24, CRYSTAL, { lean: -0.55 });
  // a ridge of rubble everything stands in
  fillRidge(c, spikes(SEED + 31, base + 2, 12, 60, 20), { light: rock[2], shade: rock[1], rim: rock[3], facet: 2, skew: 0.3, bottom: base + 4 });
  for (const x of [60, 200, 300, 420, 556, 660, 930]) place(c, boulder(rng, rng.int(16, 32), rng.int(7, 14), rock, hex('#05040a')), x + rng.int(-6, 6), base + 1);
  // braziers: the only warm light down here
  for (const x of [256, 772]) {
    brazier(c, x, base - 4);
    firelight(c, x, base - 30, 46, 1);
  }
  // chains swaying down from the dark
  const iron = cols('#040308', '#0e0c16', '#1c1a28', '#363446');
  for (const [x, len] of [[44, 98], [196, 64], [344, 112], [552, 80], [934, 92]]) {
    chain(c, x, 0, len, iron);
    c.set(wrap(x - 1), len, iron[3]);
    c.set(wrap(x), len + 1, iron[3]);
    c.set(wrap(x + 1), len + 2, iron[2]);
  }
  return c;
}

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  const JOINT = hex('#2a2538');
  const LIP = hex('#b8b1cb');
  // the cavern floor: worn rock in thin strata
  groundBase(c, { seed: SEED + 41, ramp: cols('#524d67', '#4b4660', '#454059', '#3f3a52', '#39344b') });
  scatter(rng, 170, HORIZON + 4, H - 2, (x, y, d) => {
    const len = Math.round(lerp(5, 26, d) * rng.range(0.5, 1.2));
    const col = rng.chance(0.5) ? hex('#615b7c') : hex('#29253a');
    for (let k = 0; k < len; k++) c.set(wrap(x + k), y, mix(c.get(wrap(x + k), y), col, 0.4));
  });
  // the old road of the vault-builders: flagstones, broken away slab by slab at the edges
  const ramp = cols('#7c7892', '#726d88', '#68637d', '#5e5972', '#555068');
  const N = 9;
  const rows = Array.from({ length: N + 1 }, (_, k) => Math.round(188 + 116 * Math.pow(k / N, 1.25)));
  const paved = new Uint8Array(W * H);
  const holes: [number, number, number, number][] = [];
  for (let k = 0; k < N; k++) {
    const y0 = rows[k];
    const y1 = rows[k + 1];
    const d = depth((y0 + y1) / 2);
    const p = d * (ramp.length - 1);
    const tone0 = mix(ramp[Math.floor(p)], ramp[Math.min(ramp.length - 1, Math.floor(p) + 1)], p - Math.floor(p));
    const loss = k === 0 || k === N - 1 ? 0.4 : k === 1 || k === N - 2 ? 0.1 : 0.025;
    // uneven slab widths that still add up to the full width
    const widths = Array.from({ length: Math.round(W / lerp(28, 66, d)) }, () => rng.range(0.65, 1.4));
    const sum = widths.reduce((a, b) => a + b, 0);
    let x = rng.range(0, 40);
    for (const wf of widths) {
      const xa = Math.round(x);
      const xb = Math.round(x + (wf / sum) * W);
      x += (wf / sum) * W;
      if (rng.chance(loss)) {
        holes.push([xa, y0, xb, y1]);
        continue;
      }
      const v = rng.range(-1, 1);
      const tone = v > 0 ? mix(tone0, hex('#aaa3bf'), v * 0.16) : mix(tone0, hex('#3d3950'), -v * 0.2);
      // a crack splits some slabs; one side has settled a shade lower
      const cracked = rng.chance(0.35);
      const ca = rng.range(0.2, 0.8);
      const cb = rng.range(0.2, 0.8);
      const chip = rng.chance(0.25) ? rng.int(2, 4) : 0;
      for (let y = y0; y < y1; y++)
        for (let xx = xa; xx < xb; xx++) {
          if (chip && xx - xa + (y - y0) < chip) continue;
          const fy = (y - y0) / Math.max(1, y1 - y0 - 1);
          const cxp = Math.round(xa + (xb - xa) * lerp(ca, cb, fy));
          let col = cracked && xx > cxp ? mix(tone, hex('#3d3950'), 0.08) : tone;
          if (cracked && y > y0 + 1 && xx === cxp) col = mix(tone, JOINT, 0.45);
          else if (cracked && y > y0 + 1 && xx === cxp + 1) col = mix(tone, LIP, 0.14);
          if (y === y0 || xx === xa) col = mix(tone, JOINT, xx === xa && y !== y0 ? 0.42 : 0.58);
          else if (y === y0 + 1 || xx === xa + 1) col = mix(tone, LIP, 0.15);
          c.set(wrap(xx), y, col);
          paved[y * W + wrap(xx)] = 1;
        }
    }
  }
  // each slab shows its thickness where the rock drops away in front of it
  for (let x = 0; x < W; x++)
    for (let y = rows[0]; y < H - 1; y++) {
      if (!paved[y * W + x] || paved[(y + 1) * W + x]) continue;
      const edge = c.get(x, y);
      for (let k = 1; k <= 2 && y + k < H && !paved[(y + k) * W + x]; k++) c.set(x, y + k, mix(edge, JOINT, k === 1 ? 0.45 : 0.65));
    }
  blotches(c, rng, 40, hex('#a29cb6'), hex('#3e3a52'), 0.1, (x, y) => paved[y * W + x] === 1);
  scatter(rng, 50, HORIZON + 8, H - 3, (x, y) => {
    px(c, x, y, hex('#a7a1ba'));
    px(c, x + 1, y, JOINT);
  });
  // rift-light seeping up through the floor
  for (const [x, y, angle, len] of [[120, 214, 0.16, 60], [560, 292, -0.1, 76], [800, 238, 0.28, 48], [380, 262, -0.18, 40], [690, 182, 0.05, 50]]) {
    const veins = seam(rng, x, y, angle, len, 0.06).map((v) => ({ ...v, y: y + (v.y - y) * 0.45, t: 0.35 + v.t * 0.65 }));
    riftLight(c, veins, { reach: 7, hot: 0, power: 0.8, yMin: HORIZON + 4, wrapX: true });
  }
  // crystal pushing up where the slabs are gone
  for (const [xa, y0, xb, y1] of holes) {
    if (rng.chance(0.45)) continue;
    const d = depth(y1);
    outcrop(c, rng, (xa + xb) / 2 + rng.int(-6, 6), Math.round((y0 + y1) / 2 + 2), Math.round(lerp(6, 16, d)), CRYSTAL, { n: rng.int(2, 3), lean: rng.range(-0.35, 0.35) });
  }
  // the back of the floor: pools of crystal light, a bank of rubble, outcrops in it
  const banks = [70, 300, 470, 650, 880];
  for (const x of banks) {
    for (const [r, a] of [[58, 0.1], [36, 0.12]] as const) {
      for (let y = 172; y < 200; y++)
        for (let xx = x - r; xx <= x + r; xx++) {
          if (Math.hypot((xx - x) / r, (y - 174) / (r * 0.38)) > 1) continue;
          c.set(wrap(xx), y, mix(c.get(wrap(xx), y), GLOW, a));
        }
    }
  }
  const rubble = cols('#1a1626', '#29243a', '#3b3550', '#544c6c');
  const lip = fbm1D(SEED + 44, W, 30, 3);
  for (let x = 0; x < W; x++) {
    const top = Math.round(167 + lip(x) * 5);
    for (let y = top; y < 175; y++) c.set(x, y, rubble[y === top ? 2 : y < 173 ? 1 : 0]);
  }
  for (let x = rng.int(0, 10); x < W; x += rng.int(6, 16)) place(c, boulder(rng, rng.int(5, 13), rng.int(3, 7), rubble, rubble[0]), x, rng.int(172, 176));
  for (const x of banks) outcrop(c, rng, x + rng.int(-8, 8), 175, rng.int(12, 20), CRYSTAL, { lean: rng.range(-0.3, 0.3), glow: 0.35 });
  return c;
}

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  const rock = cols('#07060c', '#110e1c', '#1c172c', '#2a2340');
  for (const x of spread(rng, 6, 0.35, 40)) place(c, boulder(rng, rng.int(30, 56), rng.int(11, 20), rock, hex('#030206')), x, H + 1);
  for (const [x, lean] of [[176, 0.3], [528, -0.25], [862, 0.15]]) outcrop(c, rng, x, H + 2, rng.int(19, 25), SHADOWED, { lean, n: 3 });
  return c;
}

export const vaultDeep: Theme = {
  id: 'vault_deep',
  name: 'The Echoing Deep',
  ambient: '#e9e2f7',
  shadow: '#1a1628',
  particles: 'ambient/magic-motes@spirit',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
