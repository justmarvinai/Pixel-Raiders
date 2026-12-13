/**
 * The Soulthrone: the court of Xal'Veryth, the Devourer of Souls. A ruined
 * cathedral adrift in a starless dark: pillars of black stone collared with
 * vertebrae, spectral chains, a floor of cracked marble with soul-light
 * seeping up through it and, behind the emperor, a throne of bone inside a
 * halo of turquoise soul-fire where the faces of the devoured still burn.
 * Raid arena: shown still at scroll 0, so the composition sits in layer
 * x 0..568, y 60..320; the boss stands before the throne, centred near x 440.
 */
import { type Col, Canvas, H, Rng, W, bayer, clamp, cols, depth, fbm1D, hazeMix, hex, layer, lerp, mix, place, px, scatter, vGradient, wrap } from '../lib.ts';
import type { Theme } from '../theme.ts';

const SEED = 11200;

// ------------------------------------------------------------------ palette

/** The void, top -> the faint violet along the edge of the floor. No stars. */
const VOID = cols('#030206', '#05040a', '#08060f', '#0b0814', '#0f0b1a', '#130e21', '#181228', '#1d1630', '#231b38');
/** The violet murk distant things fade into. */
const MURK = hex('#2e2548');
/** Soul-light, dark -> white: the only bright colour in the court. */
const SOUL = cols('#062a2a', '#0a514b', '#11877a', '#1fc2ac', '#2ee6c8', '#93f8e4', '#e4fff8');
/** Bone: outline, violet shadow, shade, body, lit, ivory. */
const BONE = cols('#120d18', '#3a3042', '#5c5260', '#877c7e', '#b5a996', '#e6dcc4');
/** Black stone: outline, dark, body, lit, rim, edge. */
const STONE = cols('#06050a', '#0e0b15', '#17121f', '#211a2c', '#2e2540', '#463b5e');
/** The vortex inside the halo: rim -> its calm heart. */
const VORTEX = cols('#1a142b', '#221a37', '#2a2143', '#33294f', '#41345f');

/** The halo of soul-fire, centred behind the throne and the boss's head. */
const HALO = { x: 440, y: 160, r: 84 };
/** The throne: a pointed back (`half` wide, straight up to `shoulder`, point at `apex`), armrests at `arm` either side. */
const THRONE = { x: 440, half: 28, shoulder: 114, apex: 80, arm: 62 };
/** The far edge of the floor, where the court ends in the void. */
const EDGE = 170;

// ---------------------------------------------------------------- helpers

/** Deterministic per-cell noise in [0, 1). */
const hash = (x: number, salt = 0) => (Math.imul(wrap(x) + salt * 7919, 2654435761) >>> 0) / 4294967296;

/** Horizontal distance with wrap. */
const span = (x: number, cx: number) => {
  const d = Math.abs(wrap(x) - wrap(cx));
  return Math.min(d, W - d);
};

/** Dithered light falling off from a centre, on the opaque pixels already there. */
function aura(c: Canvas, cx: number, cy: number, r: number, col: Col, max: number, squash = 1, levels = 4) {
  for (let y = Math.max(0, Math.floor(cy - r * squash)); y <= Math.min(H - 1, cy + r * squash); y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, (y - cy) / squash) / r;
      if (d >= 1) continue;
      const here = c.get(wrap(x), y);
      if (here[3] < 255) continue;
      c.set(wrap(x), y, hazeMix(here, col, (1 - d) * (1 - d) * max, x, y, levels));
    }
}

/** Banded ramp lookup with ordered dithering only near band edges. */
function band(ramp: Col[], v: number, x: number, y: number) {
  const p = clamp(v) * (ramp.length - 1);
  const k = Math.min(ramp.length - 1, Math.floor(p));
  const f = clamp((p - k - 0.5) * 4 + 0.5);
  return ramp[Math.min(ramp.length - 1, f > bayer(x, y) ? k + 1 : k)];
}

/** Signed distance (px) from the halo's ring and the angle round it. */
function haloAt(x: number, y: number) {
  const dx = x + 0.5 - HALO.x;
  const dy = y + 0.5 - HALO.y;
  const d = Math.hypot(dx, dy);
  return { e: d - HALO.r, u: d / HALO.r, a: Math.atan2(dy, dx) };
}

// ---------------------------------------------------------------------- sky

/**
 * A fragment of the cathedral adrift: a slab of floor on a jagged rock, a
 * broken stretch of nave wall with lancets still lit by souls, and a tower
 * with its spire. Faded toward the murk by `hz`; `flip` mirrors it.
 */
function ruin(c: Canvas, rng: Rng, x: number, y: number, w: number, hz: number, flip: boolean) {
  const tone = (col: Col) => mix(col, MURK, hz);
  const lit = tone(STONE[5]);
  const body = tone(STONE[4]);
  const dark = tone(STONE[3]);
  const shade = tone(STONE[2]);
  const glow = mix(SOUL[2], MURK, hz * 0.8);
  const ember = mix(SOUL[3], MURK, hz * 0.6);
  const base = Math.round(w * 1.3);
  const t = new Canvas(w + 2, base + Math.round(w * 0.6) + 2);
  const under = fbm1D(rng.int(1, 1e6), 256, 5, 2);
  // the rock under the slab
  for (let i = 0; i < w; i++) {
    const u = i / (w - 1);
    const env = Math.pow(Math.sin(u * Math.PI), 0.65);
    const deep = Math.round(env * w * 0.5 * (0.45 + under(i * 7) * 1.1));
    for (let j = 0; j <= deep; j++) t.set(i + 1, base + j, j === 0 ? lit : j === 1 ? body : u < 0.3 ? dark : shade);
  }
  // the wall: tall at the tower, broken down toward the other end
  const i0 = Math.round(w * 0.12);
  const i1 = Math.round(w * 0.84);
  const tw = Math.max(4, Math.round(w * 0.16));
  const tallest = Math.round(w * 0.55);
  const lancets = Math.max(1, Math.round((i1 - i0 - tw) / 8));
  const lw = w > 30 ? 3 : 2;
  for (let i = i0; i < i1; i++) {
    const u = (i - i0) / (i1 - i0);
    const h = Math.max(3, Math.round(tallest * (1 - u * 0.65) - (hash(i, 7) < 0.3 ? 2 : 0)));
    for (let j = 1; j <= h; j++) t.set(i + 1, base - j, j === h ? lit : i === i0 ? lit : body);
  }
  // lancets lit from within
  const sill = base - 3;
  const head = base - Math.round(tallest * 0.62);
  for (let k = 0; k < lancets; k++) {
    const lx = Math.round(i0 + tw + 3 + ((k + 0.5) * (i1 - i0 - tw - 4)) / lancets);
    for (let yy = head; yy <= sill; yy++)
      for (let i = 0; i < lw; i++) {
        if (t.get(lx + i + 1, yy)[3] === 0) continue;
        if (yy === head && (i === 0 || i === lw - 1) && lw > 2) continue;
        t.set(lx + i + 1, yy, yy < head + 2 ? glow : i === 0 ? ember : glow);
      }
  }
  // the tower and its spire
  const towerTop = base - Math.round(w * 0.78);
  for (let j = base; j > towerTop; j--)
    for (let i = 0; i < tw; i++) t.set(i0 + i + 1, j, i === 0 ? lit : i < tw / 2 ? body : dark);
  const sh = Math.round(w * 0.5);
  for (let j = 0; j < sh; j++) {
    const hw = (tw / 2) * (1 - j / sh);
    for (let i = 0; i < tw; i++) if (Math.abs(i + 0.5 - tw / 2) <= hw) t.set(i0 + i + 1, towerTop - j, i < tw / 2 ? lit : body);
  }
  const bx = Math.round(x - t.w / 2);
  c.blit(t, bx, Math.round(y - base), { wrapX: true, flipX: flip });
}

/** Souls drawn into the halo: faint comets curling in round it. */
function wisps(c: Canvas, rng: Rng) {
  for (let i = 0; i < 14; i++) {
    let ang = rng.range(Math.PI, Math.PI * 2);
    let r = rng.range(HALO.r + 22, HALO.r + 90);
    const len = Math.round(rng.range(12, 24));
    for (let s = 0; s < len; s++) {
      const x = HALO.x + Math.cos(ang) * r;
      const y = HALO.y - 10 + Math.sin(ang) * r * 0.8;
      if (y < EDGE - 2) {
        const t = s / len;
        // a bright head, then a tail that breaks up as it fades
        if (s < 2) {
          px(c, x, y, SOUL[4]);
          px(c, x, y + 1, SOUL[3]);
        } else if (t < 0.45) px(c, x, y, SOUL[3]);
        else if (t < 0.75 || s % 2 === 0) px(c, x, y, t < 0.75 ? SOUL[2] : SOUL[1]);
      }
      // trace the spiral backwards: out and against the turn
      ang -= 1.6 / r;
      r += 0.9;
    }
  }
}

/** Fragments of the cathedral adrift: x, floor line y, width, haze, mirrored. */
const RUINS: readonly [number, number, number, number, boolean][] = [
  [104, 118, 52, 0.34, false],
  [236, 88, 26, 0.52, true],
  [40, 146, 16, 0.62, true],
  [280, 136, 12, 0.7, false],
  [648, 102, 42, 0.4, true],
  [792, 128, 24, 0.55, false],
  [900, 82, 30, 0.46, true],
];

function sky() {
  const c = layer();
  vGradient(c, 24, 178, VOID);
  // the murk is lighter on the left, over the champions
  for (let y = 60; y < 180; y++)
    for (let x = 0; x < W; x++) {
      const h = clamp(1 - span(x, 150) / 250) * clamp((y - 60) / 112);
      if (h > 0) c.set(x, y, hazeMix(c.get(x, y), MURK, h * 0.8, x, y, 4));
    }
  // the soul-fire lights the void round it
  aura(c, HALO.x, HALO.y - 12, 230, SOUL[1], 0.5, 0.8);
  for (let y = 0; y < EDGE + 6; y++)
    for (let x = HALO.x - HALO.r - 16; x <= HALO.x + HALO.r + 16; x++) {
      const { e } = haloAt(x, y);
      if (e > 3 && e < 12) c.set(x, y, hazeMix(c.get(x, y), SOUL[2], (1 - (e - 3) / 9) * 0.75, x, y, 3));
    }
  const rng = new Rng(SEED + 1);
  for (const [x, y, w, hz, flip] of RUINS) ruin(c, rng, x, y, w, hz, flip);
  wisps(c, rng);
  return c;
}

// ---------------------------------------------------------------------- far

/** The vortex inside the halo: arms of murk turning in toward a calm, faintly lit heart. */
function vortex(x: number, y: number, u: number, a: number): Col {
  const base = band(VORTEX, 1 - clamp((u - 0.12) / 0.8), x, y);
  const arm = Math.max(0, Math.cos(3 * (a + 2.6 * Math.log(Math.max(0.05, u)))));
  const k = clamp((u - 0.3) / 0.45) * 0.55;
  return hazeMix(base, u > 0.84 ? SOUL[1] : VORTEX[4], arm * arm * k, x, y, 3);
}

/** A tongue of soul-fire from (x, y) along (dx, dy). */
function tongue(c: Canvas, x: number, y: number, dx: number, dy: number, len: number, w: number, phase: number) {
  const nx = -dy;
  const ny = dx;
  for (let s = 0; s <= len; s += 0.5) {
    const t = s / len;
    const sway = Math.sin(t * 3.2 + phase) * t * 2.4;
    const hw = (w / 2) * Math.pow(1 - t, 0.75);
    const mx = x + dx * s + nx * sway;
    const my = y + dy * s + ny * sway;
    for (let q = -hw; q <= hw; q += 0.5) {
      const edge = Math.abs(q) > hw - 1 ? 0.28 : 0;
      const v = t + edge;
      px(c, mx + nx * q, my + ny * q, v < 0.3 ? SOUL[5] : v < 0.55 ? SOUL[4] : v < 0.82 ? SOUL[3] : SOUL[2]);
    }
  }
}

/** A face of the devoured, wailing in the fire: pale, hollow-eyed, open-mouthed. */
const WAIL = [
  '..34543..',
  '.3455543.',
  '345565543',
  '350555053',
  '300545003',
  '350555053',
  '345505543',
  '345000543',
  '.3500053.',
  '.3500053.',
  '..35053..',
  '...353...',
];

function halo(c: Canvas) {
  const { x: cx, y: cy, r } = HALO;
  // the fire round the ring, rising
  const N = 46;
  for (let k = 0; k < N; k++) {
    const a = Math.PI * (0.96 + ((k + 0.5) / N) * 1.08);
    const ox = Math.cos(a);
    const oy = Math.sin(a);
    const bx = cx + ox * (r + 1);
    const by = cy + oy * (r + 1);
    if (by > EDGE - 1) continue;
    let dx = ox;
    let dy = oy - 1.2;
    const n = Math.hypot(dx, dy);
    dx /= n;
    dy /= n;
    const up = clamp(-oy);
    const len = (6 + 8 * up) * (0.55 + 0.9 * hash(k, 21));
    tongue(c, bx, by, dx, dy, len, 5 + 2 * hash(k, 22), k * 1.7);
  }
  // the devoured, in the fire
  const wail = new Canvas(9, WAIL.length).stamp(WAIL, { '0': SOUL[0], '3': SOUL[3], '4': SOUL[4], '5': SOUL[5], '6': SOUL[6] });
  for (const deg of [196, 228, 312, 344]) {
    const a = (deg * Math.PI) / 180;
    const fx = Math.round(cx + Math.cos(a) * (r + 9));
    const fy = Math.round(cy + Math.sin(a) * (r + 9));
    tongue(c, fx, fy - 4, 0, -1, 12, 7, deg);
    c.blit(wail, fx - 4, fy - 5);
  }
  // the ring and the vortex inside it
  for (let y = Math.floor(cy - r - 6); y < EDGE + 6; y++)
    for (let x = Math.floor(cx - r - 6); x <= cx + r + 6; x++) {
      const { e, u, a } = haloAt(x, y);
      if (e >= 4) continue;
      let col: Col;
      if (e < -6) col = vortex(x, y, u, a);
      else if (e < -2.5) col = hazeMix(vortex(x, y, u, a), SOUL[2], ((e + 6) / 3.5) * 0.85, x, y, 3);
      else if (e < -1.5) col = SOUL[3];
      else if (e < -0.5) col = SOUL[5];
      else if (e < 0.5) col = SOUL[6];
      else if (e < 1.5) col = SOUL[5];
      else if (e < 3) col = SOUL[4];
      else col = SOUL[3];
      c.set(x, y, col);
    }
}

function far() {
  const c = layer();
  halo(c);
  return c;
}

// ---------------------------------------------------------------------- mid

/**
 * A vertebra the size of a cart, worn as a collar round a pillar: the round
 * body across the shaft and the two wings jutting out, top at y.
 */
function collar(c: Canvas, x: number, y: number, w: number) {
  const bw = Math.round(w / 2);
  const t = new Canvas(2 * bw + 24, 16);
  const ox = bw + 12;
  for (let j = 0; j <= 12; j++)
    for (let i = -bw; i <= bw; i++) {
      // the body, rounded at the corners and pinched at the waist
      if (Math.abs(i) > bw - 2 && (j < 1 || j > 11)) continue;
      if (Math.abs(i) === bw && (j < 2 || j > 10 || (j >= 5 && j <= 7))) continue;
      let col = i < -bw + 4 ? BONE[4] : i > bw - 5 ? BONE[2] : BONE[3];
      if (j === 0) col = BONE[5];
      else if (j === 1) col = i < bw - 4 ? BONE[4] : BONE[3];
      else if (j === 6) col = BONE[2];
      else if (j >= 11) col = BONE[1];
      t.set(ox + i, j + 1, col);
    }
  for (const side of [-1, 1])
    for (let k = 1; k <= 9; k++) {
      const top = 3 - Math.floor(k / 3);
      const bottom = 8 - Math.floor(k * 0.6);
      for (let j = top; j <= bottom; j++) {
        if (k === 9 && (j === top || j === bottom)) continue;
        const col = j === top ? (side < 0 ? BONE[4] : BONE[3]) : j === bottom ? BONE[1] : side < 0 ? BONE[3] : BONE[2];
        t.set(ox + side * (bw + k), j + 1, col);
      }
    }
  t.outline(BONE[0]);
  c.blit(t, x - ox, y - 1, { wrapX: true });
}

/**
 * A pier of the nave: a shaft of black stone collared with great vertebrae,
 * on a stepped plinth at the edge of the floor.
 */
function pillar(c: Canvas, x: number, w: number, base: number) {
  const x0 = Math.round(x - w / 2);
  for (let y = 0; y < base - 12; y++)
    for (let i = 0; i < w; i++) {
      const v = i / (w - 1);
      let col = v < 0.1 ? STONE[4] : v < 0.38 ? STONE[3] : v < 0.78 ? STONE[2] : STONE[1];
      if (i === 0 || i === w - 1) col = STONE[0];
      // fluting
      if (i === Math.round(w * 0.38) || i === Math.round(w * 0.78)) col = STONE[0];
      // the halo's light along the edge that faces it
      if (wrap(x) < HALO.x && i >= w - 3 && i < w - 1) col = mix(col, SOUL[2], 0.3);
      if (wrap(x) > HALO.x && i >= 1 && i < 3) col = mix(col, SOUL[2], 0.3);
      px(c, x0 + i, y, col);
    }
  for (let y = base - 42; y > -16; y -= 36) collar(c, Math.round(x), y, w);
  // the plinth
  for (const [dy, ext, h] of [[12, 3, 4], [8, 5, 4], [4, 7, 5]] as const)
    for (let j = 0; j < h; j++)
      for (let i = -ext; i < w + ext; i++) {
        let col = j === 0 ? STONE[5] : i < -ext + 2 ? STONE[4] : i > w + ext - 3 ? STONE[1] : STONE[3];
        if (j === h - 1) col = STONE[0];
        px(c, x0 + i, base - dy + j, col);
      }
}

const withA = (col: Col, a: number): Col => [col[0], col[1], col[2], a];

/** A spectral chain between two points with a sag: links of soul-light you can see through. */
function soulChain(c: Canvas, x0: number, y0: number, x1: number, y1: number, sag: number) {
  const at = (t: number) => [lerp(x0, x1, t), lerp(y0, y1, t) + sag * 4 * t * (1 - t)] as const;
  let acc = 4;
  let k = 0;
  let [qx, qy] = at(0);
  for (let i = 1; i <= 3000; i++) {
    const t = i / 3000;
    const [x, y] = at(t);
    acc += Math.hypot(x - qx, y - qy);
    qx = x;
    qy = y;
    if (acc < 8) continue;
    acc = 0;
    const [xa, ya] = at(Math.max(0, t - 0.01));
    const [xb, yb] = at(Math.min(1, t + 0.01));
    const ang = Math.atan2(yb - ya, xb - xa);
    const face = k++ % 2 === 0;
    const ax = Math.cos(ang);
    const ay = Math.sin(ang);
    for (let s = -6; s <= 6; s++)
      for (let q = -4; q <= 4; q++) {
        const d = Math.hypot(s / 6, q / (face ? 3.5 : 1.3));
        if (d > 1) continue;
        if (face && Math.hypot(s / 3.8, q / 1.5) < 1) continue;
        c.blend(wrap(Math.round(x + ax * s - ay * q)), Math.round(y + ay * s + ax * q), d > 0.72 ? withA(SOUL[3], 140) : withA(SOUL[5], 210));
      }
  }
}

function mid() {
  const c = layer();
  const base = EDGE + 2;
  for (const x of [14, 322, 566, 744]) pillar(c, x, 28, base);
  soulChain(c, 30, 86, 306, 86, 30);
  soulChain(c, 338, 100, 386, 128, 6);
  soulChain(c, 550, 98, 494, 128, 6);
  return c;
}

// --------------------------------------------------------------------- near

/** A skull the size of a man, for an armrest or a crown: sockets lit from within. */
function skull(c: Canvas, x: number, y: number, r: number) {
  for (let j = -r; j <= r; j++)
    for (let i = -r; i <= r; i++) {
      const d = Math.hypot(i / r, j / (r * 0.92));
      if (d > 1) continue;
      let col = i + j < -r * 0.6 ? BONE[4] : i + j < r * 0.4 ? BONE[3] : BONE[2];
      if (d > 0.86) col = BONE[i + j < 0 ? 2 : 1];
      px(c, x + i, y + j, col);
    }
  // cheekbones and jaw
  const jw = Math.round(r * 0.55);
  for (let j = 0; j < Math.round(r * 0.55); j++)
    for (let i = -jw; i <= jw; i++) px(c, x + i, y + r - 1 + j, Math.abs(i) === jw ? BONE[1] : i < 0 ? BONE[3] : BONE[2]);
  for (let i = -jw + 1; i < jw; i += 2) px(c, x + i, y + r, BONE[0]);
  // sockets with soul-light in them
  const er = Math.max(1.5, r * 0.26);
  for (const s of [-1, 1]) {
    const ex = x + s * Math.round(r * 0.42);
    const ey = y + Math.round(r * 0.12);
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.hypot(i, j * 1.1) <= er) px(c, ex + i, ey + j, BONE[0]);
    px(c, ex, ey, SOUL[5]);
    px(c, ex + s, ey, SOUL[3]);
  }
  px(c, x, y + Math.round(r * 0.5), BONE[0]);
  px(c, x, y + Math.round(r * 0.5) + 1, BONE[0]);
}

/** A horn of bone from (x, y), setting off along (dx, dy) and curving by `bend` radians, tapering to a point. */
function horn(c: Canvas, x: number, y: number, dx: number, dy: number, len: number, w: number, bend: number) {
  const t = new Canvas(2 * len + 8, 2 * len + 8);
  const o = len + 4;
  let hx = 0;
  let hy = 0;
  let ang = Math.atan2(dy, dx);
  for (let s = 0; s <= len; s += 0.5) {
    const u = s / len;
    const hw = (w / 2) * (1 - u);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    for (let q = -hw; q <= hw; q += 0.5) {
      const lit = q * Math.sign(bend || 1) < 0;
      t.set(Math.round(o + hx + nx * q), Math.round(o + hy + ny * q), u > 0.75 ? BONE[5] : lit ? BONE[4] : BONE[3]);
    }
    hx += Math.cos(ang) * 0.5;
    hy += Math.sin(ang) * 0.5;
    ang += (bend / len) * 0.5;
  }
  t.outline(BONE[0]);
  c.blit(t, Math.round(x) - o, Math.round(y) - o, { wrapX: true });
}

/** A tusk curving up from the armrest round the throne's back, backlit by the halo. */
function tusk(c: Canvas, side: number) {
  const { x: cx, arm } = THRONE;
  const p0 = [cx + side * arm, 170];
  const p1 = [cx + side * (arm + 14), 114];
  const p2 = [cx + side * 40, 68];
  const at = (t: number) => [
    (1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0],
    (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1],
  ];
  const tc = new Canvas(W, H);
  let ring = 0;
  for (let t = 0; t <= 1; t += 0.002) {
    const [x, y] = at(t);
    const [xa, ya] = at(Math.max(0, t - 0.004));
    const [xb, yb] = at(Math.min(1, t + 0.004));
    const l = Math.hypot(xb - xa, yb - ya) || 1;
    // the normal that points away from the throne
    let nx = -(yb - ya) / l;
    let ny = (xb - xa) / l;
    if (nx * side < 0) {
      nx = -nx;
      ny = -ny;
    }
    const th = lerp(11, 1.5, Math.pow(t, 1.3));
    ring += Math.hypot(xb - xa, yb - ya) / 2;
    for (let q = -th / 2; q <= th / 2; q += 0.5) {
      const s = q / (th / 2);
      let col = s > 0.6 ? SOUL[3] : s > 0.1 ? BONE[4] : s > -0.5 ? BONE[3] : BONE[2];
      if (t > 0.9) col = s > 0.3 ? BONE[5] : BONE[4];
      // growth rings
      if (ring % 13 < 1 && Math.abs(s) < 0.7 && t < 0.85) col = BONE[2];
      tc.set(Math.round(x + nx * q), Math.round(y + ny * q), col);
    }
  }
  tc.outline(BONE[0]);
  c.blit(tc, 0, 0);
}

/**
 * The throne: a back of bone with a pointed top under a crown of six horns,
 * skull armrests, and two great tusks curving up round it. Backlit by the
 * halo, so its face is in shadow and its edges catch the soul-light.
 */
function throne(c: Canvas) {
  const { x: cx, half, shoulder, apex, arm } = THRONE;
  for (const side of [-1, 1]) tusk(c, side);
  // the back, a lancet
  const rise = shoulder - apex;
  const R = (rise * rise + half * half) / (2 * half);
  const off = R - half;
  const back = new Canvas(W, H);
  for (let y = apex; y < 172; y++) {
    const v = shoulder - y;
    const hw = v <= 0 ? half : Math.sqrt(Math.max(0, R * R - v * v)) - off;
    if (hw < 0.5) continue;
    for (let i = -Math.floor(hw); i <= Math.floor(hw); i++) {
      const e = hw - Math.abs(i);
      let col = BONE[1];
      if (e < 1) col = SOUL[2];
      else if (e < 4) col = i < 0 ? BONE[3] : BONE[2];
      else if (e < 5) col = BONE[0];
      back.set(cx + i, y, col);
    }
  }
  // a ribcage carved in the back, above the emperor's head
  for (let y = apex + 12; y < shoulder + 18; y += 5) {
    for (let i = -2; i <= 2; i++) back.set(cx + i, y, i < 0 ? BONE[3] : BONE[2]);
    for (let i = -2; i <= 2; i++) back.set(cx + i, y + 1, BONE[2]);
    back.set(cx - 2, y + 2, BONE[0]);
    back.set(cx + 2, y + 2, BONE[0]);
  }
  for (const y of [apex + 18, apex + 27, apex + 36, apex + 45]) {
    const reach = Math.min(half - 7, 8 + (y - apex) * 0.35);
    for (const side of [-1, 1])
      for (let k = 3; k <= reach; k++) {
        const yy = y + Math.round(Math.pow(k / reach, 2) * 6);
        back.set(cx + side * k, yy, side < 0 ? BONE[3] : BONE[2]);
        back.set(cx + side * k, yy + 1, BONE[0]);
      }
  }
  back.outline(BONE[0]);
  c.blit(back, 0, 0);
  // the seat, mostly behind the emperor
  for (let y = 150; y < 172; y++)
    for (let i = -half - 10; i <= half + 10; i++) {
      const e = half + 10 - Math.abs(i);
      px(c, cx + i, y, y === 150 ? BONE[4] : y === 151 ? BONE[2] : e < 1 ? BONE[0] : e < 3 ? STONE[4] : STONE[2]);
    }
  // armrests: skulls on posts of bone
  for (const side of [-1, 1]) {
    const ax = cx + side * arm;
    for (let y = 150; y < 172; y++)
      for (let i = -5; i <= 5; i++) px(c, ax + i, y, Math.abs(i) === 5 ? BONE[0] : i < -2 ? BONE[4] : i < 2 ? BONE[3] : BONE[2]);
    skull(c, ax, 142, 10);
  }
  // the crown: six horns and a skull on the apex
  for (const [ox, len, lean, bend] of [[2, 15, 0.15, 0.35], [5, 13, 0.55, 0.5], [8, 10, 1.1, 0.6]] as const)
    for (const side of [-1, 1]) horn(c, cx + side * ox, apex + 2, side * lean, -1, len, 4, side * bend);
  skull(c, cx, apex + 6, 7);
}

function near() {
  const c = layer();
  throne(c);
  return c;
}

// ------------------------------------------------------------------- ground

/** The dais the throne stands on: three steps of black stone with a band of soul-light. */
function dais(c: Canvas, cx: number) {
  const steps: [number, number, number][] = [
    [164, 74, 6],
    [170, 92, 7],
    [177, 112, 8],
  ];
  for (const [top, hw, h] of steps)
    for (let j = 0; j < h; j++)
      for (let i = -hw; i <= hw; i++) {
        let col = j < 2 ? (j === 0 ? STONE[5] : STONE[4]) : Math.abs(i) > hw - 2 ? STONE[1] : STONE[2];
        if (j === h - 1) col = STONE[0];
        if (j === 3 && Math.abs(i) < hw - 6 && (i + hw) % 6 !== 0) col = SOUL[2];
        px(c, cx + i, top + j, col);
      }
}

/**
 * The floor's joints lean gently toward the middle of the view so the floor
 * recedes; the lean folds back where no raid looks (x ~800..940), which keeps
 * the layer tileable.
 */
const FLOOR = { top: EDGE + 6, courses: 8, tile: 48, vp: 300, lean: 90, fold: 0.07 };

/** How far the joint that meets the bottom edge at u has moved by the far edge of the floor. */
function lean(u: number) {
  const t = (((((FLOOR.vp - u) / W) % 1) + 1.5) % 1) - 0.5;
  const m = 0.5 - FLOOR.fold;
  const s = Math.abs(t) <= m ? t / m : (Math.sign(t) * (0.5 - Math.abs(t))) / FLOOR.fold;
  return FLOOR.lean * s;
}

/** Everything behind the floor at (x, y), composed: what the polished stone mirrors. */
function behind(layers: Canvas[], x: number, y: number): Col {
  let col = layers[0].get(wrap(x), y);
  for (const l of layers.slice(1)) {
    const p = l.get(wrap(x), y);
    if (p[3] > 0) col = mix(col, [p[0], p[1], p[2], 255], p[3] / 255);
  }
  return col;
}

/** A crack in the floor with soul-light welling up through it, branching once or twice. */
function crack(c: Canvas, rng: Rng, x0: number, y0: number, len: number, power: number) {
  const pts: [number, number, number][] = [];
  const walk = (x: number, y: number, ang: number, n: number, w: number, branches: number) => {
    let fx = x;
    let fy = y;
    for (let k = 0; k < n; k++) {
      ang += rng.range(-0.5, 0.5);
      fx += Math.cos(ang);
      fy += Math.sin(ang) * lerp(0.35, 0.6, depth(fy));
      pts.push([Math.round(fx), Math.round(fy), w * Math.sin((Math.PI * (k + 0.5)) / n)]);
      if (branches > 0 && k > n * 0.3 && rng.chance(0.08)) {
        branches--;
        walk(fx, fy, ang + rng.pick([-1, 1]) * rng.range(0.6, 1.1), Math.round(n * 0.45), w * 0.6, 0);
      }
    }
  };
  const ang = rng.range(0, Math.PI * 2);
  walk(x0, y0, ang, Math.round(len / 2), power, 1);
  walk(x0, y0, ang + Math.PI, Math.round(len / 2), power, 1);
  for (const [x, y] of pts)
    for (let j = -2; j <= 2; j++)
      for (let i = -1; i <= 1; i++) {
        if (i === 0 && j === 0) continue;
        const d = Math.abs(i) + Math.abs(j);
        const xx = wrap(x + i);
        c.set(xx, y + j, hazeMix(c.get(xx, y + j), SOUL[2], (d === 1 ? 0.3 : 0.12) * power, xx, y + j, 3));
      }
  for (const [x, y, w] of pts) {
    c.set(wrap(x), y + 1, mix(c.get(wrap(x), y + 1), hex('#120e1a'), 0.5));
    c.set(wrap(x), y, w > 0.75 ? SOUL[5] : w > 0.4 ? SOUL[4] : SOUL[3]);
  }
}

function ground(above: Canvas[]) {
  const c = layer();
  const rng = new Rng(SEED + 40);
  const { top, courses: N, tile } = FLOOR;
  // two marbles in a chequer, lighter toward the far edge
  const DARK = cols('#352e47', '#312a42', '#2d273d', '#29233a', '#262036');
  const PALE = cols('#40385a', '#3b3454', '#37304e', '#332c49', '#2f2944');
  const rows = Array.from({ length: N + 1 }, (_, k) => Math.round(top + (H - top) * Math.pow(k / N, 1.5)));
  const n = W / tile;
  for (let k = 0; k < N; k++)
    for (let y = rows[k]; y < rows[k + 1]; y++) {
      const f = 1 - (y - top) / (H - top);
      const xs = Array.from({ length: n + 1 }, (_, j) => j * tile + lean((j % n) * tile) * f);
      for (let j = 0; j < n; j++) {
        const ramp = (j + k) % 2 === 0 ? DARK : PALE;
        const tone = clamp(depth(y) + (hash(j * 13 + k * 7, 5) - 0.5) * 0.3);
        for (let x = Math.ceil(xs[j]); x < Math.ceil(xs[j + 1]); x++) {
          let col = band(ramp, tone, x, y);
          if (y === rows[k]) col = hex('#17121f');
          else if (y === rows[k] + 1) col = mix(col, hex('#6a5f84'), 0.16);
          c.set(wrap(x), y, col);
        }
        if (y > rows[k]) c.set(wrap(Math.round(xs[j])), y, hex('#1b1626'));
      }
    }
  // veins in the marble
  scatter(rng, 46, top + 3, H - 3, (x, y, d) => {
    const len = Math.round(lerp(8, 30, d) * rng.range(0.6, 1.2));
    let yy = y;
    for (let k = 0; k < len; k++) {
      if (rng.chance(0.35)) yy += rng.chance(0.5) ? 1 : -1;
      if (yy <= top || yy >= H) continue;
      c.set(wrap(x + k), yy, mix(c.get(wrap(x + k), yy), hex('#7a6e96'), 0.14));
    }
  });
  // the court mirrored in the polished stone
  const mirror = top - 2;
  for (let y = top; y < top + 64; y++) {
    const a = 0.34 * (1 - (y - top) / 64);
    for (let x = 0; x < W; x++) {
      const r = behind(above, x + Math.round(Math.sin(y * 0.9) * 1.2), 2 * mirror - y);
      c.set(x, y, hazeMix(c.get(x, y), r, a, x, y, 3));
    }
  }
  // the far edge, where the court ends in the void
  for (let x = 0; x < W; x++)
    for (let y = EDGE; y < top; y++) {
      let col = y === EDGE ? STONE[5] : y === EDGE + 1 ? STONE[4] : y < top - 1 ? STONE[2] : STONE[0];
      if (x % 46 === 0 && y > EDGE + 1) col = STONE[1];
      c.set(x, y, col);
    }
  // soul-light pooled on the floor before the throne
  aura(c, HALO.x, top + 10, 230, SOUL[2], 0.5, 0.36);
  // cracks with soul-light seeping up: many round the throne, few under the champions
  for (let i = 0; i < 34; i++) {
    const close = i < 26;
    const x = close ? HALO.x + rng.range(-150, 150) : rng.range(0, W);
    const y = rng.range(top + 8, H - 6);
    if (!close && span(x, HALO.x) < 160) continue;
    crack(c, rng, x, y, lerp(8, 30, depth(y)) * (close ? 1 : 0.6), close ? 1 : 0.6);
  }
  dais(c, THRONE.x);
  return c;
}

// --------------------------------------------------------------------- fore

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  for (const [x, w, h] of [[12, 40, 13], [302, 28, 9], [620, 44, 14], [826, 34, 11]] as const) {
    const t = new Canvas(w + 4, h + 3);
    for (let i = 0; i < w; i++) {
      const u = i / (w - 1);
      const top = Math.round(h * (1 - Math.pow(Math.sin(u * Math.PI), 0.6)) + rng.int(0, 1));
      for (let y = top; y <= h; y++) t.set(i + 2, y + 1, y === top ? STONE[3] : STONE[1]);
    }
    t.outline(STONE[0]);
    place(c, t, x, H + 2);
  }
  return c;
}

export const raidSoul: Theme = {
  id: 'raid_soul',
  name: 'The Soulthrone',
  ambient: '#e4ecf6',
  shadow: '#120d1c',
  particles: 'ambient/magic-motes@spirit',
  build: () => {
    const layers = { sky: sky(), far: far(), mid: mid(), near: near() };
    return { ...layers, ground: ground([layers.sky, layers.far, layers.mid, layers.near]), fore: fore() };
  },
};
