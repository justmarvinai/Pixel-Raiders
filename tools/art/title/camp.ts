/** The Raider camp: near ridge, the cliff and its props, fire light, the banner, and the framing foreground. */
import {
  Canvas,
  FIRE,
  INK,
  LH,
  LW,
  OX,
  OY,
  POLE,
  Rng,
  bands,
  bayer,
  clamp,
  cols,
  fbm1D,
  hash,
  hex,
  layer,
  limb,
  mix,
  poly,
  prop,
  smooth,
  stand,
  type Col,
} from './kit.ts';
import { RIFT } from './far.ts';

/* ----------------------------------------------------------------- ridge */

function darkPine(c: Canvas, x: number, base: number, h: number, body: Col, rim: Col) {
  const tiers = h > 11 ? 4 : 3;
  const th = h / tiers;
  for (let i = 0; i < h; i++) {
    const u = i / h;
    const w = Math.floor(((i % th) / th) * (1.6 + u * h * 0.3) + u * 1.6 + 0.4);
    for (let k = -w; k <= w; k++) c.set(x + k, base - h + i, k === -w && w > 0 && hash(x, i) > 0.35 ? rim : body);
  }
  c.rect(x, base, 1, 3, body);
}

export function paintRidge(): Canvas {
  const c = layer();
  const rng = new Rng(8301);
  const n = fbm1D(8302, LW, 7, 4);
  const top = Array.from({ length: LW }, (_, x) =>
    Math.round(OY + 237 - 17 * smooth((x - (OX + 110)) / 150) - 9 * smooth((OX + 50 - x) / 130) + (n(x) - 0.5) * 11),
  );
  const R = cols('#241d4a', '#17132f', '#120f27', '#0e0c20');
  for (let x = 0; x < LW; x++)
    for (let y = top[x]; y < LH; y++) {
      const d = y - top[x];
      c.set(x, y, d === 0 ? R[0] : bands([R[1], R[2], R[3]], d / 40, x, y, 2.5));
    }
  for (let x = rng.int(0, 6); x < LW; x += rng.int(4, 11)) {
    const h = rng.int(7, 17);
    if (rng.chance(0.12)) {
      // A dead trunk left by the shardfall.
      c.rect(x, top[x] - h + 4, 1, h - 3, R[2]);
      c.set(x - 1, top[x] - h + 7, R[2]);
      c.set(x + 1, top[x] - h + 5, R[2]);
    } else darkPine(c, x, top[x] + 1, h, R[2], R[0]);
  }
  return c;
}

/* ----------------------------------------------------------------- cliff */

export const TIP = { x: OX + 212, y: OY + 218 };
const nBack = fbm1D(8401, LW, 36, 3);
const nEdge = fbm1D(8402, LH, 14, 3);
const nWall = fbm1D(8403, LH, 12, 3);
const nStrata = fbm1D(8404, LW, 18, 2);
const nPatch = fbm1D(8405, LW, 13, 3);
const nPatch2 = fbm1D(8406, LW, 9, 2);

export const backY = (x: number) => Math.round(OY + 210 + 8 * (1 - smooth((x - TIP.x) / 30)) + (nBack(x) - 0.5) * 2.4);
export const frontX = (y: number) => {
  const d = y - TIP.y;
  return Math.round(TIP.x + 40 * smooth(d / 50) + 0.15 * d + (nEdge(y) - 0.5) * 3 * clamp(d / 8));
};
const wallX = (y: number) => {
  const d = y - TIP.y;
  return Math.round(TIP.x + 10 * smooth(d / 22) - 40 * smooth((d - 40) / 80) + (nWall(y) - 0.5) * 5 * clamp(d / 6));
};
export const onGround = (x: number, y: number) => x >= TIP.x && y >= backY(x) && (y < TIP.y || x >= frontX(y));

const G = cols('#1d1937', '#252042', '#2e284f', '#39325f');
const LIP = hex('#4c4780');
const W = cols('#110e25', '#191533', '#221c42', '#30275a', '#40356e');

/* props */

const WOOD = cols('#251a30', '#3a2a40', '#523c52', '#6e5468');
const CLOTH = cols('#33294e', '#463a62', '#5d4e7a', '#786892');
const TRIM = cols('#5e1c36', '#8a2a40');
const GOLD = cols('#8f6a34', '#d9a648', '#ffd87a');
const STONEP = cols('#221d3c', '#322b52', '#474068', '#5f5884');

function tent(scale = 1, dim = 0): Canvas {
  const s = (v: number) => Math.round(v * scale);
  const sh = (c: Col) => mix(c, hex('#0e0b20'), dim);
  return prop(s(68), s(48), (c) => {
    const apex: [number, number] = [s(24), s(3)];
    const fl: [number, number] = [s(4), s(45)];
    const fr: [number, number] = [s(42), s(45)];
    const back: [number, number] = [s(57), s(9)];
    const br: [number, number] = [s(64), s(39)];
    poly(c, [apex, back, br, fr], sh(CLOTH[0]));
    poly(c, [apex, fl, fr], sh(CLOTH[2]));
    // Side seams and a sag line on the shadowed slope.
    for (let k = 1; k <= 3; k++) {
      const u = k / 4;
      c.line(apex[0] + (back[0] - apex[0]) * u, apex[1] + (back[1] - apex[1]) * u + 1, fr[0] + (br[0] - fr[0]) * u, fr[1] + (br[1] - fr[1]) * u - 1, sh(CLOTH[1]));
    }
    // Lit left panel of the front face.
    poly(c, [apex, fl, [s(15), s(45)]], sh(CLOTH[3]));
    // Doorway and its flaps.
    poly(c, [[apex[0], s(12)], [s(17), s(45)], [s(31), s(45)]], hex('#0d0a1c'));
    c.line(apex[0], s(11), s(16), s(45), sh(CLOTH[3]));
    c.line(apex[0], s(11), s(32), s(45), sh(CLOTH[1]));
    // Raider trim along the hem.
    for (let x = fl[0] + 1; x < fr[0]; x++) {
      if (x >= s(17) && x <= s(31)) continue;
      c.set(x, s(42), sh(TRIM[1]));
      c.set(x, s(43), sh(TRIM[0]));
    }
    for (let k = 0; k <= 1; k += 0.02) c.set(fr[0] + (br[0] - fr[0]) * k, fr[1] + (br[1] - fr[1]) * k - 3, sh(TRIM[0]));
    // Ridge pole tips.
    c.rect(apex[0], 0, 1, s(4), sh(WOOD[2]));
    c.rect(back[0], s(6), 1, s(4), sh(WOOD[1]));
  });
}

const crate = (w: number, h: number) =>
  prop(w, h + 3, (c) => {
    c.rect(0, 3, w, h, WOOD[1]);
    poly(c, [[1, 2], [w - 1, 2], [w - 1, 0], [3, 0]], WOOD[3]);
    c.rect(0, 3, w, 1, WOOD[2]);
    for (let x = 3; x < w; x += 4) c.rect(x, 4, 1, h - 1, WOOD[0]);
    c.rect(0, 3 + Math.floor(h / 2), w, 1, WOOD[0]);
  });

const barrel = () =>
  prop(8, 11, (c) => {
    c.rect(1, 1, 6, 10, WOOD[1]).rect(0, 3, 8, 6, WOOD[1]);
    c.rect(1, 0, 6, 2, WOOD[3]);
    c.rect(1, 2, 2, 8, WOOD[2]);
    c.rect(0, 3, 8, 1, STONEP[1]).rect(0, 8, 8, 1, STONEP[1]);
  });

const log = (w: number) =>
  prop(w, 6, (c) => {
    c.rect(1, 1, w - 2, 4, WOOD[1]);
    c.rect(1, 0, w - 3, 2, WOOD[2]);
    c.rect(2, 0, w - 6, 1, WOOD[3]);
    c.rect(w - 3, 0, 3, 6, WOOD[3]);
    c.rect(w - 2, 2, 1, 2, WOOD[1]);
    for (let x = 4; x < w - 4; x += 5) c.set(x, 3, WOOD[0]);
  });

const stump = () =>
  prop(14, 13, (c) => {
    c.rect(1, 7, 9, 5, WOOD[1]).rect(0, 10, 11, 2, WOOD[1]);
    c.rect(1, 5, 9, 3, WOOD[3]).rect(3, 6, 5, 1, WOOD[2]);
    c.rect(2, 8, 1, 3, WOOD[2]).rect(6, 8, 1, 3, WOOD[0]);
    // Axe bitten into it.
    c.line(6, 5, 12, 0, WOOD[2]);
    c.rect(4, 2, 3, 4, STONEP[3]);
    c.rect(4, 5, 2, 1, STONEP[2]);
  });

const spears = () =>
  prop(16, 30, (c) => {
    c.line(3, 29, 6, 3, WOOD[2]).line(12, 29, 9, 2, WOOD[2]).line(8, 29, 14, 6, WOOD[1]);
    for (const [x, y] of [
      [6, 1],
      [9, 0],
      [14, 4],
    ]) {
      c.rect(x, y, 1, 3, STONEP[3]);
      c.set(x - 1, y + 2, STONEP[2]);
      c.set(x + 1, y + 2, STONEP[2]);
    }
    // Round shield leaning on the shafts.
    c.ellipse(7.5, 23, 4.6, 4.6, STONEP[1]);
    c.ellipse(7.5, 23, 3.4, 3.4, TRIM[0]);
    c.ellipse(7.5, 23, 1.2, 1.2, GOLD[0]);
  });

const pack = () =>
  prop(10, 8, (c) => {
    c.rect(1, 2, 8, 6, CLOTH[1]).rect(0, 4, 10, 4, CLOTH[1]);
    c.rect(2, 1, 6, 2, CLOTH[2]);
    c.rect(1, 4, 8, 1, WOOD[1]);
    c.set(5, 4, GOLD[1]);
  });

function firePit(c: Canvas) {
  const { x, y } = FIRE;
  c.ellipse(x, y, 10, 4, hex('#15101f'));
  for (let k = 0; k < 13; k++) {
    const a = (k / 13) * Math.PI * 2 + 0.2;
    const sx = Math.round(x + Math.cos(a) * 10);
    const sy = Math.round(y + Math.sin(a) * 4);
    const front = Math.sin(a) > 0;
    c.rect(sx - 1, sy - 1, 3, 2, front ? STONEP[1] : STONEP[2]);
    c.rect(sx - 1, sy - 1, 2, 1, front ? STONEP[2] : STONEP[3]);
    c.set(sx + 1, sy + 1, INK);
  }
  c.line(x - 6, y + 1, x + 5, y - 2, WOOD[0]).line(x - 5, y - 2, x + 6, y + 1, WOOD[0]);
  c.line(x - 5, y, x + 4, y - 3, WOOD[1]);
  for (const [dx, dy] of [
    [-3, 0],
    [1, -1],
    [3, 0],
    [-1, -2],
  ])
    c.set(x + dx, y + dy, hex('#e2501c'));
}

export interface CampArt {
  cliff: Canvas;
  lit: Canvas;
  grass: [number, number, number][];
}

export function paintCliff(): CampArt {
  const c = layer();
  const wall = new Uint8Array(LW * LH);
  for (let y = OY + 200; y < LH; y++)
    for (let x = OX + 150; x < LW; x++) {
      if (onGround(x, y)) {
        const depth = y - backY(x);
        const t = clamp(depth / 84) * 0.7 + clamp((x - (OX + 400)) / 240) * 0.3 + (nPatch(x + y * 0.8) - 0.5) * 0.55 + (nPatch2(y * 2.4 - x * 0.35) - 0.5) * 0.35;
        let col = bands([G[3], G[2], G[1], G[0]], t, x, y, 6);
        if (depth <= 1 || (depth === 2 && hash(x >> 1, 7) > 0.45)) col = LIP;
        if (y >= TIP.y && x - frontX(y) <= (hash(3, y >> 1) > 0.5 ? 1 : 0)) col = LIP;
        c.set(x, y, col);
      } else if (y >= TIP.y && x >= wallX(y) && x < frontX(y)) {
        wall[y * LW + x] = 1;
        const sy = y + 0.22 * (x - TIP.x) + nStrata(x) * 5;
        const s = Math.floor(sy / 7);
        const m = ((Math.floor(sy) % 7) + 7) % 7;
        const fromLeft = x - wallX(y);
        let col = hash(x >> 2, s, 9) > 0.45 ? W[2] : W[1];
        if (m === 0) col = W[0];
        else if (m === 1 && hash(x >> 1, s, 4) > 0.4) col = W[3];
        if (hash(x >> 1, s, 11) > 0.93 && m > 1) col = W[0];
        if (fromLeft <= 0) col = W[4];
        else if (fromLeft <= 2 && m !== 0) col = bayer(x, y) > 0.35 ? W[3] : W[2];
        if (frontX(y) - x <= 2) col = W[0];
        else if (frontX(y) - x <= 4 && bayer(x, y) > 0.5) col = W[0];
        c.set(x, y, col);
      }
    }
  const rng = new Rng(8510);
  // Pebbles and trodden grass.
  for (let i = 0; i < 260; i++) {
    const x = rng.int(TIP.x + 8, LW - 3);
    const y = rng.int(OY + 214, LH - 3);
    if (!onGround(x - 2, y - 2) || !onGround(x + 3, y + 1) || y - backY(x) < 4) continue;
    const kind = rng.float();
    if (kind < 0.3) {
      c.rect(x, y, 2, 1, G[3]);
      c.set(x, y + 1, G[0]);
      c.set(x + 1, y + 1, G[0]);
    } else if (kind < 0.75) {
      c.set(x, y, LIP);
      c.set(x - 1, y - 1, LIP);
      c.set(x + 1, y - 1, rng.chance(0.5) ? LIP : G[3]);
      c.set(x, y + 1, G[0]);
    } else {
      c.rect(x, y, rng.int(2, 4), 1, G[0]);
    }
  }
  // Roots trailing off the lip.
  for (let y = TIP.y + 6; y < LH; y += rng.int(5, 11)) {
    const x = frontX(y) - 1;
    const len = rng.int(3, 9);
    for (let k = 0; k < len; k++) c.set(x - Math.floor(k / 4), y + k, k === len - 1 ? W[2] : hex('#2c3a58'));
  }
  // Props, back to front.
  stand(c, tent(), OX + 442, OY + 228);
  stand(c, spears(), OX + 400, OY + 222);
  stand(c, crate(12, 8), OX + 412, OY + 228);
  stand(c, crate(9, 7), OX + 414, OY + 219);
  stand(c, barrel(), OX + 401, OY + 230);
  stand(c, pack(), OX + 424, OY + 233);
  // The standard.
    for (let y = POLE.top + 5; y < POLE.base; y++) {
    const x = Math.round(POLE.x - (POLE.base - y) / (POLE.base - POLE.top - 4));
    c.set(x - 2, y, INK);
    c.set(x - 1, y, WOOD[3]);
    c.set(x, y, WOOD[2]);
    c.set(x + 1, y, WOOD[1]);
    c.set(x + 2, y, INK);
    if ((y - POLE.top) % 13 === 9) c.rect(x - 1, y, 3, 1, GOLD[1]);
  }
  c.stamp(['..k..', '.kgk.', '.kGk.', 'kgGgk', 'kgGdk', '.kdk.', '.kgk.', 'kgGdk', '.kkk.'], { k: INK, g: GOLD[1], G: GOLD[2], d: GOLD[0] }, POLE.x - 3, POLE.top - 4);
  for (const [dx, w] of [
    [-3, 3],
    [1, 4],
    [5, 2],
  ]) {
    c.rect(POLE.x + dx, POLE.base - 1, w, 2, STONEP[1]);
    c.rect(POLE.x + dx, POLE.base - 1, w - 1, 1, STONEP[2]);
  }
  // Around the fire.
  stand(c, stump(), FIRE.x - 47, FIRE.y + 15);
  stand(c, log(22), FIRE.x + 52, FIRE.y + 9);
  firePit(c);
  // A second tent crowds the near corner.
  stand(c, tent(1.5, 0.45), OX + 488, OY + 292);
  // Worn path from the standard to the fire.
  for (let k = 0; k < 60; k++) {
    const u = k / 60;
    const x = Math.round(POLE.x + 6 + (FIRE.x - 16 - POLE.x) * u + Math.sin(u * 7) * 2);
    const y = Math.round(POLE.base + 1 + (FIRE.y + 3 - POLE.base) * Math.pow(u, 0.8));
    if (hash(x, y, 21) > 0.45 && c.get(x, y)[3] && onGround(x, y)) c.set(x, y, hash(x, y, 22) > 0.5 ? G[0] : hex('#342a4c'));
  }

  // Firelight: a warmed copy of everything the fire can reach.
  const lit = layer();
  for (let y = OY + 150; y < LH; y++)
    for (let x = OX + 200; x < LW; x++) {
      const base = c.get(x, y);
      if (!base[3] || wall[y * LW + x]) continue;
      if (base[0] + base[1] + base[2] < 60) continue;
      const dist = Math.hypot(x - FIRE.x, (y - FIRE.y) * 2.05) / 118;
      const k = bands([0, 0.09, 0.2, 0.33, 0.48, 0.66, 0.86], Math.pow(clamp(1 - dist), 1.35), x, y, 3.2);
      if (k <= 0) continue;
      const lum = (base[0] + base[1] + base[2]) / 3;
      const warm: Col = [Math.min(255, lum * 2.5 + 96), Math.min(255, lum * 1.35 + 34), lum * 0.62 + 8, 255];
      lit.set(x, y, mix(base, mix(warm, [Math.min(255, base[0] * 1.9 + 60), base[1] * 1.3 + 20, base[2] * 0.8, 255], 0.35), k));
    }

  // Grass that the wind will move: along the back lip, the edge, and in tufts.
  const grass: [number, number, number][] = [];
  for (let x = TIP.x + 2; x < LW; x += rng.int(1, 4)) if (c.get(x, backY(x) - 1)[3] === 0) grass.push([x, backY(x), rng.int(2, 5)]);
  for (let y = TIP.y + 3; y < LH; y += rng.int(2, 5)) grass.push([frontX(y), y, rng.int(2, 4)]);
  for (let i = 0; i < 150; i++) {
    const x = rng.int(TIP.x + 6, LW - 4);
    const y = rng.int(OY + 216, LH - 4);
    if (!onGround(x, y) || !onGround(x - 2, y)) continue;
    const here = c.get(x, y);
    if (!G.some((g) => g[0] === here[0] && g[1] === here[1]) && !(here[0] === LIP[0])) continue;
    if (Math.hypot(x - FIRE.x, (y - FIRE.y) * 2) < 26) continue;
    for (let k = 0; k < rng.int(2, 4); k++) grass.push([x + k * 2 - 2, y + rng.int(0, 1), rng.int(2, 4)]);
  }
  return { cliff: c, lit, grass };
}

/* ---------------------------------------------------------------- banner */

export const BANNER = { w: 48, h: 28 };

/** Flat cloth, hoist on the right edge. Three stacked shades: trough, plain, crest. */
export function paintBanner(): Canvas {
  const { w, h } = BANNER;
  const flat = new Canvas(w, h);
  const RED = cols('#6a1a38', '#952640', '#b8344a');
  const cx = 28;
  const cy = 13.5;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (x < 13 - Math.abs(y - cy) * 0.98) continue; // swallow tail
      if (x < 2 && hash(x, y, 31) > 0.5) continue; // frayed fly end
      let col = RED[1];
      if (y > h * 0.62) col = RED[0];
      if (y === 0 || y === h - 1) col = RED[0];
      if ((y === 2 || y === h - 3) && x > 3 && x < w - 3) col = GOLD[1];
      if ((y === 6 || y === h - 7) && x > 5 && x < w - 4) col = x % 2 ? hex('#2a8a9a') : col; // Gate-thread
      // Emblem: the broken ring and the tear.
      const d = Math.hypot(x - cx, y - cy);
      const a = (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
      if (d >= 5.2 && d <= 7.4 && !(a > -70 && a < -28)) col = d > 6.6 ? GOLD[0] : GOLD[1];
      if (Math.abs(x - cx + (y > cy ? 0 : 0.6)) < 0.8 && Math.abs(y - cy) < 4.6) col = Math.abs(y - cy) < 2 ? RIFT[1] : RIFT[3];
      if (x >= w - 3) col = x === w - 1 ? RED[0] : hex('#4a1430');
      if (x >= w - 3 && (y === 2 || y === 13 || y === h - 3)) col = GOLD[2];
      flat.set(x, y, col);
    }
  const out = new Canvas(w, h * 3);
  out.blit(flat, 0, 0, { map: (c) => mix(c, hex('#170a2a'), 0.4) });
  out.blit(flat, 0, h);
  out.blit(flat, 0, h * 2, { map: (c) => mix(c, hex('#ffc9a0'), 0.24) });
  return out;
}

/* ------------------------------------------------------------ foreground */

export const LANTERN = { x: 214, y: 181, len: 11 };

export interface ForeArt {
  fore: Canvas;
  grass: [number, number, number][];
}

/** Frames the left edge: a dead tree on a rock, one arm reaching over the menu. */
export function paintFore(): ForeArt {
  const c = layer();
  const rng = new Rng(8601);
  const DARK = hex('#0a0918');
  const MID = hex('#121027');
  const RIM = hex('#231e46');
  const n = fbm1D(8602, LW, 20, 3);
  const top = (x: number) => Math.round(OY + 247 + 24 * smooth((x - 150) / 170) + 14 * smooth((x - 300) / 60) + (n(x) - 0.5) * 6);
  for (let x = 0; x < 380; x++)
    for (let y = top(x); y < LH; y++) {
      const d = y - top(x);
      c.set(x, y, d === 0 && hash(x, 1, 41) > 0.25 ? RIM : d < 5 && hash(x >> 2, y >> 1, 42) > 0.7 ? MID : DARK);
    }
  const tree = new Canvas(LW, LH);
  const arm = (pts: [number, number, number][]) => {
    for (let i = 0; i + 1 < pts.length; i++) limb(tree, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], pts[i][2], pts[i + 1][2], DARK);
  };
  arm([[128, 336, 17], [137, 270, 11], [150, 206, 7.5]]);
  arm([[150, 208, 7], [176, 188, 4.6], [204, 179, 3.2], [234, 180, 2.2], [256, 188, 1]]);
  arm([[188, 184, 2.4], [200, 169, 1.6], [214, 163, 1]]);
  arm([[236, 180, 1.6], [246, 172, 1]]);
  arm([[150, 208, 6.4], [152, 166, 4.4], [164, 133, 3.2], [183, 109, 2.2], [205, 98, 1]]);
  arm([[157, 152, 2.6], [141, 129, 1.8], [133, 103, 1]]);
  arm([[169, 125, 2.2], [186, 128, 1.5], [199, 121, 1]]);
  arm([[176, 115, 1.6], [174, 95, 1]]);
  arm([[145, 232, 5.4], [123, 201, 3.4], [100, 171, 2.2], [82, 160, 1]]);
  arm([[118, 196, 2], [112, 168, 1.2], [118, 150, 1]]);
  arm([[139, 262, 3], [158, 246, 1.6], [166, 232, 1]]);
  // Bark: sky-lit right edge, a few scars.
  for (let y = 0; y < LH; y++)
    for (let x = 0; x < LW; x++) {
      if (!tree.get(x, y)[3]) continue;
      if (!tree.get(x + 1, y)[3] && hash(x, y, 43) > 0.3) tree.set(x, y, RIM);
      else if (tree.get(x + 3, y)[3] && tree.get(x - 3, y)[3] && hash(x >> 1, y >> 3, 44) > 0.82) tree.set(x, y, MID);
    }
  // The lantern warms the underside of its branch.
  for (let x = LANTERN.x - 9; x <= LANTERN.x + 9; x++)
    for (let y = LANTERN.y - 6; y <= LANTERN.y + 2; y++)
      if (tree.get(x, y)[3] && !tree.get(x, y + 1)[3]) tree.set(x, y, Math.abs(x - LANTERN.x) < 5 ? hex('#8a4a36') : hex('#4a2a34'));
  tree.set(LANTERN.x, LANTERN.y, DARK);
  c.blit(tree, 0, 0);
  const grass: [number, number, number][] = [];
  for (let x = 40; x < 372; x += rng.int(1, 3)) grass.push([x, top(x), rng.int(3, 9)]);
  return { fore: c, grass };
}

export const paintLantern = () =>
  new Canvas(7, 10).stamp(['...k...', '..kkk..', '.kkkkk.', '.kyYyk.', '.kYWYk.', '.kYWYk.', '.kyYyk.', '.kkkkk.', '..kkk..', '...k...'], {
    k: '#100d20',
    y: '#ffab40',
    Y: '#ffd97a',
    W: '#fff6c8',
  });

/** Menu cursor: a sliver of the Gate. */
export const paintCursor = () =>
  new Canvas(7, 11)
    .stamp(['...k...', '..kLk..', '..kLk..', '.kLMDk.', '.kLMDk.', 'kLLMDDk', '.kLMDk.', '.kMMDk.', '..kDk..', '..kDk..', '...k...'], {
      k: INK,
      L: RIFT[1],
      M: RIFT[3],
      D: RIFT[5],
    });
