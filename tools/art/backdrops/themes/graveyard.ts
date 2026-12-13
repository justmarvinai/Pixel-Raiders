/**
 * Gravemoor: a moonlit graveyard on the moor. A ruined abbey on the far hills,
 * mausoleums and iron railings in the mist, then crosses, a crypt, gnarled
 * dead trees and a few lanterns close by.
 */
import {
  type Col, Canvas, H, HORIZON, Rng, W, blotches, clamp, cols, depth, fillHills, glow, groundBase, hazeMix, heights, hex, layer, lerp, mist, mix,
  path, pal, place, px, scatter, spread, stampCanvas, tuft, vGradient, wRect, wrap,
} from '../lib.ts';
import type { Theme } from '../theme.ts';

const SEED = 9900;
type C = Canvas;
type Haze = { col: Col; from: number; to: number; max: number };

// ------------------------------------------------------------------ palette

const SKY = cols('#0b0c22', '#0f112c', '#141737', '#1b1e43', '#23264f', '#2d2d5a', '#383565', '#453d6f', '#524678');
/** The moon hangs top-left, so it agrees with the top-left light on every prop. */
const MOON = { x: 118, y: 90, r: 18 };
const MIST = hex('#8f94c6');
/** Prop ramps, dark -> light: outline, shade, body, lit, rim, highlight. */
const STONE = cols('#0e0f19', '#1d2134', '#2e354a', '#434d66', '#64718e', '#8e9cb9');
const MOSSY = cols('#0d1214', '#1c2829', '#2d3c3a', '#41544e', '#5f7468', '#88998a');
const SLATE = cols('#0d0d17', '#1b1a2b', '#2a283e', '#3c3955', '#575674', '#7f7f9e');
const MARBLE = cols('#151826', '#4a5370', '#727d9a', '#9ba6c2', '#c8d0e6', '#e8edf9');
const BARK = cols('#08080e', '#121119', '#1c1a25', '#2a2836', '#45435a');
const IRON = cols('#07070c', '#13141f', '#22253a', '#3c4262');
const FIRE = cols('#8a3412', '#e07a2c', '#ffb44c', '#ffdc8c', '#fff6d8');
const WARM = hex('#ffae52');
const LICHEN = cols('#55634f', '#7d8b69');
const MOSS = cols('#22322e', '#33473f', '#4a6352');

// ----------------------------------------------------------------- helpers

const ON: Col = [255, 255, 255, 255];
const on = (m: C, x: number, y: number) => m.get(x, y)[3] > 0;

/** Highest point (smallest y) of a height line near x0. */
function crest(top: number[], x0: number, r: number) {
  let best = x0;
  for (let x = x0 - r; x <= x0 + r; x++) if (top[wrap(x)] < top[wrap(best)]) best = x;
  return wrap(best);
}

/** Every opaque pixel of a mask in one flat colour. */
function silhouette(m: C, col: Col) {
  return new Canvas(m.w, m.h).blit(m, 0, 0, { map: () => col });
}

/** Half-opaque mask pixels mark hairline twigs: drawn in the outline colour, never outlined. */
const HAIR: Col = [255, 255, 255, 100];
const solidAt = (m: C, x: number, y: number) => m.get(x, y)[3] === 255;

/**
 * Shade a one-colour mask lit from the top-left. Each pixel is shaded across
 * the stroke it belongs to (its narrower run, across x or across y): a rim on
 * the lit edge, then lit, body and a dark far edge, so trunks read round and
 * limbs catch the moon on top. r: [outline, dark, body, lit, rim].
 */
function shadeMask(m: C, r: Col[], outline = true) {
  const { w, h } = m;
  const on = solidAt;
  const hp = new Int16Array(w * h);
  const hl = new Int16Array(w * h);
  const vp = new Int16Array(w * h);
  const vl = new Int16Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; ) {
      if (!on(m, x, y)) {
        x++;
        continue;
      }
      let e = x;
      while (e < w && on(m, e, y)) e++;
      for (let k = x; k < e; k++) {
        hp[y * w + k] = k - x;
        hl[y * w + k] = e - x;
      }
      x = e;
    }
  for (let x = 0; x < w; x++)
    for (let y = 0; y < h; ) {
      if (!on(m, x, y)) {
        y++;
        continue;
      }
      let e = y;
      while (e < h && on(m, x, e)) e++;
      for (let k = y; k < e; k++) {
        vp[k * w + x] = k - y;
        vl[k * w + x] = e - y;
      }
      y = e;
    }
  const out = new Canvas(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!on(m, x, y)) continue;
      const i = y * w + x;
      const across = hl[i] <= vl[i];
      const L = across ? hl[i] : vl[i];
      const p = across ? hp[i] : vp[i];
      let k = 2;
      if (L >= 3) {
        const s = p / (L - 1);
        k = s < 0.2 ? 4 : s < 0.42 ? 3 : s > 0.74 ? 1 : 2;
      } else if (L === 2) k = p === 0 ? 2 : 1;
      out.set(x, y, r[k]);
    }
  if (outline) out.outline(r[0]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m.get(x, y)[3] === HAIR[3] && out.get(x, y)[3] === 0) out.set(x, y, r[0]);
  return out;
}

/**
 * A slab seen face-on with a little depth: the face is lit along its upper-left
 * edge, the top catches the moon and the right side falls into shade.
 * Returns the canvas and where the face's (0, 0) landed in it.
 */
function solid(face: C, r: Col[], dep = 2, outline = true) {
  const up = Math.ceil(dep / 2);
  const ox = 1;
  const oy = 1 + up;
  const s = new Canvas(face.w + dep + 2, face.h + up + 2);
  const F = (x: number, y: number) => on(face, x - ox, y - oy);
  for (let k = 1; k <= dep; k++)
    for (let y = 0; y < face.h; y++)
      for (let x = 0; x < face.w; x++) {
        if (!on(face, x, y)) continue;
        const X = ox + x + k;
        const Y = oy + y - Math.ceil(k / 2);
        if (!F(X, Y)) s.set(X, Y, F(X, Y + 1) ? r[4] : r[1]);
      }
  for (let y = 0; y < face.h; y++)
    for (let x = 0; x < face.w; x++) {
      if (!on(face, x, y)) continue;
      s.set(ox + x, oy + y, !on(face, x - 1, y) || !on(face, x, y - 1) ? r[3] : r[2]);
    }
  if (outline) s.outline(r[0]);
  return { s, ox, oy };
}

/** Lean a finished prop: the foot stays put, the top shifts by `lean` per row. */
function shear(s: C, lean: number) {
  const extra = Math.ceil(Math.abs(lean) * s.h);
  const out = new Canvas(s.w + extra, s.h);
  for (let y = 0; y < s.h; y++) {
    const dx = Math.round(lean * (s.h - 1 - y)) + (lean < 0 ? extra : 0);
    for (let x = 0; x < s.w; x++) {
      const col = s.get(x, y);
      if (col[3]) out.set(x + dx, y, col);
    }
  }
  return out;
}

/**
 * Flat shading for masonry seen face-on: a 1px moonlit rim on edges that face
 * up or left (sills, wall tops, the right-hand reveal of an opening), a dark
 * line on edges that face right. r: [outline, dark, body, lit, rim].
 */
function flatShade(m: C, r: Col[]) {
  const out = new Canvas(m.w, m.h);
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      if (!on(m, x, y)) continue;
      const col = !on(m, x - 1, y) || !on(m, x, y - 1) ? r[4] : !on(m, x + 1, y) ? r[1] : r[2];
      out.set(x, y, col);
    }
  return out;
}

/** Place a far prop, hazing it toward its foot like the hills it stands on. */
function placeHazed(c: C, s: C, x: number, baseY: number, hz: Haze) {
  const x0 = Math.round(x - s.w / 2);
  const y0 = Math.round(baseY - s.h + 1);
  c.blit(s, x0, y0, {
    wrapX: true,
    map: (col, sx, sy) => hazeMix(col, hz.col, clamp((y0 + sy - hz.from) / (hz.to - hz.from)) * hz.max, wrap(x0 + sx), y0 + sy),
  });
}

/** Lantern light falling on whatever opaque pixels are already there, in flat steps. */
function warmth(c: C, cx: number, cy: number, r: number, strength = 1, squash = 1) {
  for (let y = Math.floor(cy - r * squash); y <= cy + r * squash; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, (y - cy) / squash) / r;
      if (d > 1 || y < 0 || y >= H) continue;
      const here = c.get(wrap(x), y);
      if (here[3] < 255) continue;
      c.set(wrap(x), y, mix(here, WARM, (d < 0.4 ? 0.3 : d < 0.7 ? 0.17 : 0.08) * strength));
    }
}

// ------------------------------------------------------------- dead trees

interface TreeOpts {
  h: number;
  w: number;
  levels?: number;
  spread?: number;
  lean?: number;
  /** how much long limbs sag per pixel */
  droop?: number;
}

/**
 * Gnarled dead tree as a mask: a crooked trunk with a flared, rooted foot and
 * limbs that kink every few pixels, fork and thin into crooked twigs.
 * The foot of the trunk is at the bottom centre.
 */
function treeMask(rng: Rng, o: TreeOpts) {
  const cw = Math.round(o.h * 2.4) + 16;
  const ch = o.h + 8;
  const m = new Canvas(cw, ch);
  const dot = (x: number, y: number, r: number) => {
    if (r >= 0.75) m.ellipse(x, y, r, r, ON);
    else if (r >= 0.5) m.set(Math.round(x), Math.round(y), ON);
    else if (!solidAt(m, Math.round(x), Math.round(y))) m.set(Math.round(x), Math.round(y), HAIR);
  };
  const levels = o.levels ?? 3;
  const sp = o.spread ?? 1;
  const droop = o.droop ?? 0;
  const limb = (x: number, y: number, a: number, len: number, w0: number, w1: number, level: number) => {
    let ang = a;
    let run = 0;
    const n = Math.max(2, Math.round(len));
    const curl = rng.range(-1, 1) * (level === 0 ? 0.06 : 0.02);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      dot(x, y, lerp(w0, w1, t) / 2);
      if (--run <= 0) {
        ang += rng.range(-0.5, 0.5);
        run = rng.int(3, 8);
      }
      // long limbs sag outward and down; twigs keep their own crook
      if (Math.abs(a) > 0.45) a += Math.sign(a) * droop;
      ang += (a - ang) * 0.06 + curl;
      x += Math.sin(ang);
      y -= Math.cos(ang);
      if (level > 0 && i > 3 && i < n - 3 && rng.chance(0.05)) {
        const s = rng.chance(0.5) ? -1 : 1;
        limb(x, y, ang + s * rng.range(0.6, 1.2) * sp, len * rng.range(0.25, 0.45), Math.max(1, lerp(w0, w1, t) * 0.5), 0.3, level - 1);
      }
    }
    if (level <= 0) return;
    const k = rng.chance(0.65) ? 2 : 3;
    for (let j = 0; j < k; j++) {
      const da = ((j - (k - 1) / 2) * rng.range(0.6, 1) + rng.range(-0.2, 0.2)) * sp;
      limb(x, y, ang + da, len * rng.range(0.55, 0.78), Math.max(level > 1 ? 1 : 0.6, w1), level > 1 ? Math.max(1, w1 * 0.4) : 0.3, level - 1);
    }
  };
  const bx = cw / 2;
  const by = ch - 4;
  let x = bx;
  let y = by;
  const a0 = o.lean ?? rng.range(-0.12, 0.12);
  let ang = a0;
  const tl = Math.round(o.h * rng.range(0.34, 0.42));
  const ph = rng.range(0, 6);
  for (let i = 0; i <= tl; i++) {
    const t = i / tl;
    const flare = Math.pow(1 - Math.min(1, t * 4), 2) * o.w * 0.7;
    const burl = 1 + 0.12 * Math.sin(i * 0.45 + ph) + 0.08 * Math.sin(i * 1.3 + ph * 2);
    dot(x, y, ((lerp(o.w, o.w * 0.7, t) + flare) / 2) * burl);
    if (i % 7 === 6) ang = a0 + rng.range(-0.25, 0.25);
    x += Math.sin(ang);
    y -= Math.cos(ang);
  }
  const k = rng.int(2, 3);
  for (let j = 0; j < k; j++) {
    const da = ((j - (k - 1) / 2) * rng.range(0.9, 1.25) + rng.range(-0.15, 0.15)) * sp;
    limb(x, y, ang + da, o.h * rng.range(0.3, 0.42), o.w * 0.62, o.w * 0.28, levels);
  }
  // roots creeping over the ground
  for (const s of [-1, 1]) for (let j = 0; j < 2; j++) limb(bx + s * o.w * 0.25, by - j, s * rng.range(1.65, 2), o.w * rng.range(0.8, 1.5), o.w * 0.4, 1, 0);
  return m;
}

/** A dark hollow in the trunk, a hand above the roots. */
function hollow(s: C, m: C, y: number, r: Col[]) {
  const cx = Math.floor(m.w / 2);
  let a = cx;
  let b = cx;
  while (on(m, a - 1, y)) a--;
  while (on(m, b + 1, y)) b++;
  const mx = Math.round((a + b) / 2) + 1;
  for (let j = -3; j <= 2; j++) for (let i = -1; i <= 1; i++) if (Math.abs(i) + Math.abs(j + 0.5) < 3.2) s.set(mx + i, y + j, r[0]);
  s.set(mx - 1, y + 3, r[4]);
  s.set(mx, y + 3, r[3]);
}

// ---------------------------------------------------------------------- sky

function sky() {
  const c = layer();
  vGradient(c, 30, 172, SKY);
  const rng = new Rng(SEED + 1);
  // a few stars, thinning toward the horizon and kept out of the moon's halo
  for (let i = 0; i < 64; i++) {
    const x = rng.int(0, W - 1);
    const y = Math.round(Math.pow(rng.float(), 1.5) * 138);
    const tone = rng.pick(cols('#5d62a0', '#8a90cc', '#c9cdf2'));
    const big = rng.chance(0.1);
    if (Math.hypot(x - MOON.x, y - MOON.y) < MOON.r * 3.4) continue;
    px(c, x, y, big ? hex('#eef0ff') : tone);
    if (big) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) px(c, x + dx, y + dy, hex('#6c72b0'));
  }
  moonHalo(c);
  moonDisc(c);
  // long thin cloud banks; one drifts across the lower edge of the moon
  for (const x of spread(rng, 6, 0.4, 50)) {
    if (Math.abs(x - MOON.x) < 70) continue;
    cloudBank(c, rng, x, rng.int(66, 142), rng.int(80, 170), rng.int(4, 7));
  }
  cloudBank(c, rng, MOON.x + 34, MOON.y + 14, 150, 6);
  cloudBank(c, rng, MOON.x - 70, MOON.y + 36, 110, 4);
  return c;
}

function moonHalo(c: C) {
  const { x: cx, y: cy, r } = MOON;
  const rings: [number, string, number][] = [[3.2, '#2f3470', 0.3], [2.5, '#3d448a', 0.32], [1.9, '#545da0', 0.34], [1.4, '#7a83bc', 0.4]];
  for (const [k, col, a] of rings) {
    const rr = r * k;
    for (let y = Math.floor(cy - rr); y <= cy + rr; y++)
      for (let x = Math.floor(cx - rr); x <= cx + rr; x++) {
        if (y < 0 || y >= H || Math.hypot(x - cx, y - cy) > rr) continue;
        c.set(wrap(x), y, mix(c.get(wrap(x), y), hex(col), a));
      }
  }
}

function moonDisc(c: C) {
  const { x: cx, y: cy, r } = MOON;
  const maria: [number, number, number, number][] = [
    [-0.36, -0.3, 0.3, 0.24],
    [-0.55, 0.12, 0.24, 0.42],
    [0.12, -0.4, 0.2, 0.15],
    [0.3, -0.08, 0.24, 0.17],
    [0.56, 0.16, 0.13, 0.19],
    [-0.08, 0.42, 0.22, 0.13],
  ];
  for (let y = Math.floor(cy - r); y <= cy + r; y++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const nx = (x - cx) / r;
      const ny = (y - cy) / r;
      const d = Math.hypot(nx, ny);
      if (d > 1) continue;
      let mare = 0;
      for (const [mx, my, rx, ry] of maria) {
        const q = ((nx - mx) / rx) ** 2 + ((ny - my) / ry) ** 2;
        if (q < 1) mare = Math.max(mare, q < 0.4 ? 2 : 1);
      }
      let col = mare === 2 ? hex('#c3c9e8') : mare === 1 ? hex('#d4d9f1') : hex('#eceffd');
      if (d > 0.86 && nx + ny > 0.3) col = mix(col, hex('#aab1da'), 0.5);
      else if (d > 0.82 && nx + ny < -0.5) col = hex('#ffffff');
      c.set(wrap(x), y, col);
    }
  for (const [ux, uy] of [[0.1, 0.62], [-0.42, -0.62], [0.5, -0.45], [-0.7, 0.45]]) {
    const x = Math.round(cx + ux * r);
    const y = Math.round(cy + uy * r);
    c.set(wrap(x), y, hex('#c3c9e8'));
    c.set(wrap(x + 1), y + 1, hex('#ffffff'));
  }
}

/**
 * Thin night cloud bank: a few long lobes merged into one ragged strip with a
 * moonlit top edge and a darker underside. Over the moon it turns into a
 * backlit veil; near it the edge burns brighter.
 */
function cloudBank(c: C, rng: Rng, cx: number, cy: number, w: number, h: number) {
  const m = new Canvas(w + 16, h * 4 + 8);
  const n = Math.max(4, Math.round(w / 14));
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    const arch = Math.sin(u * Math.PI);
    // a flat-bottomed strip whose top swells into soft lumps toward the middle
    const ry = Math.max(1, h * arch * rng.range(0.45, 1));
    m.ellipse(8 + u * w, m.h / 2 + h * 0.5 - ry * 0.8 + rng.range(-0.6, 0.6), w * rng.range(0.09, 0.15), ry, ON);
  }
  // tatter the ends into separate threads
  for (let i = 0; i < w / 6; i++) {
    const x = 8 + (rng.chance(0.5) ? rng.range(0, w * 0.25) : rng.range(w * 0.75, w));
    const y = Math.round(m.h / 2 + rng.range(-h * 0.6, h * 0.6));
    const len = rng.int(6, 16);
    for (let k = 0; k < len; k++) m.set(Math.round(x + k), y, ON);
  }
  const x0 = Math.round(cx - m.w / 2);
  const y0 = Math.round(cy - m.h / 2);
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      if (!on(m, x, y)) continue;
      const X = x0 + x;
      const Y = y0 + y;
      if (Y < 0 || Y >= H) continue;
      const top = !on(m, x, y - 1);
      const bottom = !on(m, x, y + 1) && on(m, x, y - 1) && on(m, x, y - 2);
      const dm = Math.hypot(X - MOON.x, Y - MOON.y) / MOON.r;
      const base = c.get(wrap(X), Y);
      let col: Col;
      if (dm <= 1) col = top ? hex('#e2e6fa') : bottom ? hex('#8c94c8') : hex('#a9b0dc');
      else {
        const lit = clamp(1.25 - dm / 3.2, 0.12, 1);
        col = top ? mix(base, hex('#aab0e2'), 0.3 + 0.45 * lit) : bottom ? mix(base, hex('#0b0c22'), 0.3) : mix(base, hex('#474d8c'), 0.36 + 0.3 * lit);
      }
      c.set(wrap(X), Y, col);
    }
}

// ---------------------------------------------------------------------- far

const FAR_RUIN = cols('#2f2c5a', '#34315f', '#3b3868', '#423f72', '#4f4c86');

/** Ruined abbey: a broken west tower, a roofless nave of lancets and the shell of the east gable. */
function abbey() {
  const m = new Canvas(150, 64);
  const B = 63;
  const fill = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m.set(x, y, ON);
  };
  const cut = (x: number, y: number) => m.set(x, y, [0, 0, 0, 0]);
  /** Pointed (equilateral) opening, apex at `top`. */
  const lancet = (x0: number, top: number, w: number, h: number) => {
    const cx = x0 + (w - 1) / 2;
    for (let j = 0; j < h; j++) {
      const z = 0.866 * w - j;
      const hw = z > 0 ? Math.sqrt(w * w - z * z) - w / 2 : w / 2;
      for (let x = x0; x < x0 + w; x++) if (Math.abs(x - cx) <= hw + 0.01) cut(x, top + j);
    }
  };
  // west tower with a broken crown
  const crown = [3, 1, 0, 0, 2, 5, 4, 2, 1, 0, 0, 2, 6, 9];
  for (let i = 0; i < 14; i++) fill(8 + i, 8 + crown[i], 8 + i, B);
  fill(5, 34, 7, B);
  fill(22, 34, 24, B);
  lancet(10, 13, 3, 11);
  lancet(16, 13, 3, 11);
  fill(14, 32, 15, 36);
  for (let y = 32; y <= 36; y++) for (const x of [14, 15]) cut(x, y);
  // roofless nave with a collapsed bay
  for (let x = 25; x <= 99; x++) {
    const dip = x >= 50 && x <= 64 ? Math.round(14 - Math.abs(x - 57) * 1.4 + ((x * 5) % 3)) : (x * 7) % 5 === 0 ? 1 : 0;
    fill(x, 30 + Math.max(0, dip), x, B);
  }
  for (const x of [35, 46, 66, 77, 88]) fill(x, 27, x + 1, B);
  for (const x of [28, 39, 69, 80, 91]) lancet(x, 36, 5, 17);
  // east gable: left slope whole, right half fallen, a great traceried window
  for (let x = 100; x <= 131; x++) {
    let top = x <= 116 ? Math.round(28 - (x - 100) * 1.4) : Math.round(6 + (x - 116) * 1.6);
    if (x > 118) top = Math.max(top, 20 + ((x * 7) % 4));
    if (x > 124) top = 30 + ((x * 3) % 3);
    fill(x, Math.max(5, top), x, B);
  }
  fill(97, 26, 99, B);
  fill(132, 30, 134, B);
  lancet(109, 15, 15, 39);
  for (let y = 27; y <= 53; y++) m.set(116, y, ON);
  for (let a = 0; a < Math.PI * 2; a += 0.15) m.set(Math.round(116 + Math.cos(a) * 3.2), Math.round(22 + Math.sin(a) * 3.2), ON);
  for (let j = 0; j < 5; j++) {
    m.set(112 + Math.round(j * 0.8), 27 - j, ON);
    m.set(120 - Math.round(j * 0.8), 27 - j, ON);
  }
  // tumbled stones at the foot
  for (const [x, w, h] of [[40, 6, 3], [58, 9, 4], [104, 5, 2], [138, 7, 3], [1, 4, 2]]) fill(x, B - h, x + w, B);
  return flatShade(m, FAR_RUIN);
}

/** A slender round tower whose conical cap has lost its tip. */
function roundTower() {
  const m = new Canvas(16, 58);
  for (let y = 4; y < 58; y++) {
    const half = y < 14 ? 1.2 + (y - 4) * 0.36 : 4.6 + (y > 52 ? 0.8 : 0);
    for (let x = Math.round(8 - half); x <= Math.round(8 + half); x++) m.set(x, y, ON);
  }
  for (const [x, y] of [[8, 17], [7, 30], [9, 42]]) {
    m.set(x, y, [0, 0, 0, 0]);
    m.set(x, y + 1, [0, 0, 0, 0]);
  }
  return shadeMask(m, FAR_RUIN, false);
}

function far() {
  const c = layer();
  const rng = new Rng(SEED + 10);
  const haze: Haze = { col: hex('#5e5588'), from: 146, to: 176, max: 0.85 };
  const back = heights(SEED + 11, 160, 26, 3, 3);
  fillHills(c, back, { rim: hex('#4c497f'), body: hex('#3d3a6b'), low: hex('#393665'), lowFrom: 8, haze });
  const ax = crest(back, 465, 50);
  placeHazed(c, abbey(), ax, back[ax] + 9, haze);
  const tx = crest(back, 820, 60);
  placeHazed(c, roundTower(), tx, back[tx] + 4, haze);
  // leafless trees in ones and twos along the crests
  for (const x of spread(rng, 18, 0.48)) {
    if (Math.abs(x - ax) < 80 || Math.abs(x - tx) < 14) continue;
    for (let k = 0; k < rng.int(1, 3); k++) {
      const tx2 = x + k * rng.int(7, 13);
      const t = silhouette(treeMask(rng, { h: rng.int(16, 30), w: 2, levels: 2, spread: 1.2, droop: 0.01 }), FAR_RUIN[1]);
      placeHazed(c, t, tx2, back[wrap(tx2)] + 6, haze);
    }
  }
  const front = heights(SEED + 12, 171, 12, 7, 3);
  fillHills(c, front, { rim: hex('#46437a'), body: hex('#363365'), low: hex('#33305e'), lowFrom: 5, haze: { ...haze, from: 158, max: 0.7 } });
  mist(c, 165, 7, hex('#7d78ad'), SEED + 13, 0.7);
  return c;
}

// ---------------------------------------------------------------------- mid

const MID_STONE = cols('#14152a', '#222541', '#30365a', '#424a74', '#5c6697');
const MID_TREE = cols('#14152a', '#1a1c34', '#22253f', '#2b2f4f', '#3a4167');

/** Mid-distance mausoleum: 0 temple front with a pediment, 1 domed, 2 gothic with pinnacles. */
function mausoleum(kind: number) {
  const r = MID_STONE;
  const t = new Canvas(46, 56);
  const B = 55;
  const cx = 23;
  /** Front-lit block: rim on the left and top, a shaded right side. */
  const box = (x0: number, y0: number, w: number, h: number) => {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        let col = i === 0 ? r[4] : i < 3 ? r[3] : i >= w - 2 ? r[1] : r[2];
        if (j === 0) col = i < w - 2 ? r[4] : r[2];
        t.set(x0 + i, y0 + j, col);
      }
  };
  box(cx - 15, B - 1, 30, 2);
  box(cx - 13, B - 3, 26, 2);
  const bw = 22;
  const bh = 20;
  const bx = cx - 11;
  const by = B - 3 - bh;
  box(bx, by, bw, bh);
  for (const x0 of [bx, bx + bw - 4]) {
    for (let y = by; y < B - 3; y++) {
      t.set(x0, y, r[4]);
      t.set(x0 + 1, y, r[3]);
      t.set(x0 + 3, y, r[1]);
    }
  }
  // door: dark, round- or point-topped, with a faint grille
  const dw = 8;
  const dh = 12;
  const dx0 = cx - 4;
  const dy0 = B - 3 - dh;
  for (let j = 0; j < dh; j++)
    for (let i = 0; i < dw; i++) {
      const u = Math.abs(i - (dw - 1) / 2);
      if (j < 3 && u > (kind === 2 ? j * 1.3 + 0.6 : [2, 3, 3.5][j])) continue;
      t.set(dx0 + i, dy0 + j, i % 2 === 1 && j > 2 ? r[1] : r[0]);
    }
  if (kind === 0) {
    box(bx - 2, by - 3, bw + 4, 3);
    for (let j = 0; j < 9; j++) {
      const half = ((bw + 6) / 2) * (1 - j / 9);
      for (let i = Math.round(cx - half); i <= Math.round(cx + half); i++) {
        const edge = i <= Math.round(cx - half) + 1 || i >= Math.round(cx + half) - 1;
        t.set(i, by - 4 - j, edge ? (i < cx ? r[4] : r[1]) : r[2]);
      }
    }
    // cross finial
    for (let y = by - 18; y < by - 12; y++) t.set(cx, y, r[3]);
    t.set(cx - 1, by - 16, r[3]);
    t.set(cx + 1, by - 16, r[2]);
  } else if (kind === 1) {
    box(bx - 2, by - 2, bw + 4, 2);
    box(cx - 8, by - 5, 16, 3);
    for (let y = -8; y <= 0; y++)
      for (let x = -8; x <= 8; x++) {
        if ((x / 8.5) ** 2 + (y / 8.5) ** 2 > 1) continue;
        const s = (x + 8) / 16 - (y + 8) / 40;
        t.set(cx + x, by - 6 + y, s < 0.22 ? r[4] : s < 0.5 ? r[3] : s < 0.78 ? r[2] : r[1]);
      }
    for (let y = by - 21; y < by - 14; y++) t.set(cx, y, r[3]);
    t.set(cx - 1, by - 19, r[3]);
    t.set(cx + 1, by - 19, r[2]);
  } else {
    // steep gable roof with pinnacles at the corners
    for (let j = 0; j < 16; j++) {
      const half = ((bw + 2) / 2) * (1 - j / 16);
      for (let i = Math.round(cx - half); i <= Math.round(cx + half); i++) t.set(i, by - 1 - j, i < cx ? (i === Math.round(cx - half) ? r[4] : r[3]) : r[1]);
    }
    for (const x0 of [bx - 1, bx + bw - 1]) {
      for (let y = by - 9; y < by + 2; y++) {
        t.set(x0, y, r[3]);
        t.set(x0 + 1, y, r[1]);
      }
      t.set(x0, by - 10, r[4]);
    }
    for (let a = 0; a < Math.PI * 2; a += 0.4) t.set(Math.round(cx + Math.cos(a) * 2), Math.round(by - 6 + Math.sin(a) * 2), r[0]);
  }
  return t;
}

/** Wrought-iron railings: spear-topped pickets, two rails, posts with ball finials, a few bent or missing. */
function railings(c: C, rng: Rng, x0: number, len: number, base: number, h: number, dark: Col, lit: Col) {
  for (let x = x0; x < x0 + len; x++) {
    px(c, x, base - h + 2, dark);
    px(c, x, base - 2, dark);
  }
  for (let x = x0; x <= x0 + len; x += 3) {
    if (rng.chance(0.08)) continue;
    const lean = rng.chance(0.1) ? rng.pick([-1, 1]) : 0;
    for (let y = base - h; y <= base; y++) px(c, x + (y < base - h / 2 ? lean : 0), y, dark);
    px(c, x + lean, base - h - 1, lit);
  }
  for (let x = x0; x <= x0 + len; x += 24) {
    wRect(c, x - 1, base - h - 2, 2, h + 3, dark);
    px(c, x - 1, base - h - 2, lit);
    px(c, x - 1, base - h - 4, lit);
    px(c, x, base - h - 4, dark);
    px(c, x - 1, base - h - 3, dark);
    px(c, x, base - h - 3, dark);
  }
}

const DISTANT_GRAVES = [
  ['.00.', '0000', '0000', '0000'],
  ['.0.', '000', '.0.', '.0.'],
  ['.0.', '000', '.0.', '.0.', '.0.'],
  ['00', '00', '00'],
  ['.0.', '.0.', '000', '000'],
];

function mid() {
  const c = layer();
  const rng = new Rng(SEED + 20);
  const bank = heights(SEED + 21, 168, 10, 7, 3);
  for (const x of spread(rng, 7, 0.4, 20)) place(c, shadeMask(treeMask(rng, { h: rng.int(44, 70), w: rng.int(3, 5), levels: 3 }), MID_TREE, false), x, bank[x] + 5, rng.chance(0.5));
  fillHills(c, bank, { rim: hex('#3e4570'), body: hex('#2b2f50'), low: hex('#262a48'), lowFrom: 3 });
  const tombs: [number, number][] = [[150, 0], [505, 1], [800, 2]];
  for (const [x, kind] of tombs) place(c, mausoleum(kind), x, bank[x] + 3);
  // the graveyard running on into the dark
  for (let i = 0; i < 70; i++) {
    const x = rng.int(0, W - 1);
    if (tombs.some(([tx]) => Math.abs(x - tx) < 18)) continue;
    const g = stampCanvas(rng.pick(DISTANT_GRAVES), pal([hex('#1f223d')]));
    place(c, g, x, bank[x] + rng.int(2, 4));
    px(c, x - Math.floor(g.w / 2), bank[x] + 4 - g.h + 1, hex('#3a416a'));
  }
  for (const [x0, len] of [[96, 110], [455, 100], [740, 120]]) railings(c, rng, x0, len, bank[x0] + 4, 8, hex('#15162a'), hex('#3a416a'));
  mist(c, 163, 6, MIST, SEED + 23, 0.5, 5);
  mist(c, 152, 3, MIST, SEED + 24, 0.28, 4);
  return c;
}

// --------------------------------------------------------------------- near

type Kind = 'round' | 'arch' | 'tablet' | 'cross' | 'celtic' | 'obelisk' | 'broken';

function stoneFace(kind: Kind, w: number, h: number) {
  const m = new Canvas(w, h);
  const cx = (w - 1) / 2;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = Math.abs(x - cx);
      let ok = true;
      if (kind === 'round') {
        const r = w / 2;
        if (y < r) ok = Math.hypot(dx, r - y - 0.5) <= r;
      } else if (kind === 'arch') {
        const s = 0.87 * w;
        if (y < s) {
          const u = x + 0.5;
          ok = y + 0.5 >= Math.max(s - Math.sqrt(Math.max(0, w * w - (w - u) ** 2)), s - Math.sqrt(Math.max(0, w * w - u * u)));
        }
      } else if (kind === 'tablet') {
        const g = Math.round(w / 4);
        ok = y >= g ? !(y === g && (x === 0 || x === w - 1)) : dx <= (w / 2) * (1 - (g - y) / (g + 1)) - 1;
      } else if (kind === 'cross') {
        const bw = Math.max(2, Math.round(w / 3));
        const armY = Math.round(h * 0.2);
        ok = dx < bw / 2 + (y > h - 3 ? 1 : 0) || (y >= armY && y < armY + bw);
      } else if (kind === 'celtic') {
        const bw = 3;
        const rc = Math.round(w * 0.5);
        const ring = Math.abs(Math.hypot(dx, y - rc) - w * 0.34) < 0.75;
        ok = dx < bw / 2 + (y > h - 4 ? 1.5 : 0) || (Math.abs(y - rc) < bw / 2 && dx <= w / 2) || ring;
      } else if (kind === 'obelisk') {
        const tip = Math.max(2, Math.round(w * 0.45));
        const half = y >= h - 3 ? w / 2 : y < tip ? w * 0.25 * ((y + 1) / tip) : lerp(w * 0.25, w * 0.34, (y - tip) / Math.max(1, h - 3 - tip));
        ok = dx <= half;
      } else {
        ok = y >= Math.round(h * 0.28 + (x / w) * h * 0.22 + [0, 2, 1, 3, 0, 1][x % 6]);
      }
      if (ok) m.set(x, y, ON);
    }
  return m;
}

/** A finished grave marker: carved, weathered, optionally leaning. Anchor bottom-centre. */
function headstone(rng: Rng, kind: Kind, w: number, h: number, r: Col[], lean = 0) {
  const face = stoneFace(kind, w, h);
  const thin = kind === 'cross' || kind === 'celtic';
  const { s, ox, oy } = solid(face, r, thin ? 1 : 2);
  const F = (x: number, y: number) => on(face, x, y);
  const set = (x: number, y: number, col: Col) => {
    if (F(x, y)) s.set(ox + x, oy + y, col);
  };
  if (kind === 'round' || kind === 'arch' || kind === 'tablet') {
    const mid = Math.floor((w - 1) / 2);
    if (rng.chance(0.5)) {
      const top = Math.round(h * 0.2) + (kind === 'arch' ? 2 : 0);
      const len = Math.max(3, Math.round(h * 0.28));
      for (let j = 0; j < len; j++) set(mid, top + j, r[1]);
      for (let i = -1; i <= 1; i++) set(mid + i, top + Math.round(len * 0.3), r[1]);
    } else {
      for (let line = 0; line < 3; line++) {
        const y = Math.round(h * 0.36) + line * 2;
        for (let x = 2; x < w - 3; x++) if ((x * 7 + line * 3) % 5 !== 0) set(x, y, r[1]);
      }
    }
  }
  if (kind === 'obelisk') for (let y = Math.round(h * 0.4); y < h - 4; y += 2) set(Math.floor((w - 1) / 2), y, r[1]);
  // open the four holes of a ring cross so the sky shows through
  if (kind === 'celtic')
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) if (!F(x, y) && Math.hypot(x - (w - 1) / 2, y - Math.round(w * 0.5)) < w * 0.34) s.set(ox + x, oy + y, [0, 0, 0, 0]);
  // lichen and moss creeping up from the foot
  for (let i = 0; i < Math.round(w * h * 0.03); i++) set(rng.int(1, w - 2), rng.int(Math.round(h * 0.25), h - 1), rng.pick(LICHEN));
  for (let x = 0; x < w; x++) {
    const mh = rng.int(0, 2) + (rng.chance(0.3) ? 1 : 0);
    for (let j = 0; j < mh; j++) set(x, h - 1 - j, MOSS[j === mh - 1 ? 1 : 0]);
  }
  // a crack from the top edge
  if (rng.chance(0.4) && !thin) {
    let x = rng.int(2, w - 3);
    let y = 0;
    while (y < h && !F(x, y)) y++;
    for (let k = 0; k < Math.round(h * 0.4); k++) {
      set(x, y + k, r[0]);
      if (rng.chance(0.35)) x += rng.chance(0.5) ? 1 : -1;
    }
  }
  return lean ? shear(s, lean) : s;
}

/** Mourning angel in pale marble on a moulded plinth: wings raised behind, head bowed, hands joined. */
function angel() {
  const r = MARBLE;
  const m = new Canvas(29, 35);
  const cx = 14;
  // wings: the leading edge climbs from the shoulder to a point above the head (sky shows
  // between), the primaries sweep down the outside to ragged feather tips
  for (const side of [-1, 1])
    for (let y = 0; y <= 25; y++) {
      const inner = y < 12 ? lerp(8.6, 4.4, Math.pow(y / 12, 1.4)) : y < 19 ? 3.4 : lerp(3.4, 7.6, (y - 19) / 6);
      const outer = y < 8 ? lerp(8.6, 12.4, Math.sqrt(y / 8)) : y < 12 ? 12.4 : lerp(12.4, 7.6, Math.pow((y - 12) / 13, 1.2));
      const notch = y > 12 && y % 3 === 1 ? 1 : 0;
      for (let d = Math.round(inner); d <= Math.round(outer) - notch; d++) m.set(cx + side * d, y, ON);
    }
  // a bowed, veiled head sitting low on sloping shoulders
  [1, 2, 2, 2, 2, 1].forEach((hw, j) => {
    for (let d = -hw; d <= hw; d++) m.set(cx + d, 4 + j, ON);
  });
  for (let y = 10; y <= 34; y++) {
    const half = y === 10 ? 3 : y < 13 ? 3.6 : lerp(3.2, 5.8, Math.pow((y - 13) / 21, 0.8));
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) m.set(x, y, ON);
  }
  const fig = shadeMask(m, r);
  // feathers, robe folds, joined hands and the bowed face in shadow
  for (const side of [-1, 1])
    for (let k = 0; k < 4; k++)
      for (let j = 0; j < 3; j++) {
        const x = cx + side * (8 + j);
        const y = 4 + k * 4 + j;
        if (solidAt(m, x - 1, y) && solidAt(m, x + 1, y)) fig.set(x, y, r[1]);
      }
  for (const fx of [-3, 0, 2]) for (let y = 20; y <= 34; y++) if (solidAt(m, cx + fx, y) && (y + fx) % 6 !== 0) fig.set(cx + fx, y, r[fx < 0 ? 2 : 1]);
  fig.set(cx - 1, 15, r[4]);
  fig.set(cx, 15, r[4]);
  fig.set(cx - 1, 16, r[3]);
  fig.set(cx, 16, r[1]);
  fig.set(cx + 1, 7, r[1]);
  fig.set(cx + 1, 8, r[1]);
  fig.set(cx, 8, r[2]);
  // plinth: cornice, die with a carved panel, base
  const out = new Canvas(fig.w, fig.h + 13);
  const p = new Canvas(fig.w, 14);
  const slab = (y0: number, w: number, h: number) => {
    const x0 = cx - Math.floor(w / 2);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) p.set(x0 + i, y0 + j, j === 0 ? r[i < w - 1 ? 4 : 2] : i === 0 ? r[3] : i >= w - 2 ? r[1] : r[2]);
  };
  slab(0, 19, 3);
  slab(3, 15, 7);
  slab(10, 19, 4);
  for (let y = 5; y <= 8; y++) for (let x = cx - 4; x <= cx + 3; x++) if (y === 5 || y === 8 || x === cx - 4 || x === cx + 3) p.set(x, y, y === 8 || x === cx + 3 ? r[3] : r[1]);
  p.outline(r[0]);
  out.blit(p, 0, out.h - p.h);
  out.blit(fig, 0, 0);
  return out;
}

const CROW = ['.11....', '211....', '.11111.', '..111111', '...1.1..'];
/** A crow on whatever opaque thing is at (x, fromY): walks up the column to its top. */
function crow(c: C, x: number, fromY: number, flip = false) {
  let y = fromY;
  while (y > 0 && c.get(wrap(x), y - 1)[3] === 255) y--;
  place(c, stampCanvas(CROW, pal([BARK[0], BARK[0], hex('#5b5a70')])), x, y - 1, flip);
  px(c, x + (flip ? 1 : -1), y - 5, hex('#4a4b66'));
}

const LANTERN = ['..0..', '.010.', '01110', '00000', '02320', '03430', '02320', '00000', '.000.'];
const lanternStamp = () => stampCanvas(LANTERN, pal([IRON[1], IRON[3], FIRE[2], FIRE[3], FIRE[4]]));

/** A lit lantern hanging with its ring at (x, y): glow in the air and warm light on what is near. */
function lantern(c: C, x: number, y: number, reach = 14) {
  warmth(c, x, y + 5, reach, 0.9);
  glow(c, x, y + 5, Math.round(reach * 0.62), FIRE[2], 0.5);
  place(c, lanternStamp(), x, y + 8);
}

/** Iron shepherd's-crook post with a lantern hanging from the hook. */
function crookPost(c: C, x: number, base: number, h: number) {
  wRect(c, x, base - h, 2, h + 1, IRON[2]);
  wRect(c, x, base - h, 1, h + 1, IRON[3]);
  for (let a = 0; a <= Math.PI; a += 0.12) px(c, x + 4 - Math.cos(a) * 4, base - h - Math.sin(a) * 4, a < 1.3 ? IRON[3] : IRON[2]);
  px(c, x + 8, base - h + 1, IRON[2]);
  lantern(c, x + 8, base - h + 2);
}

function candles(c: C, rng: Rng, x: number, base: number, n: number) {
  warmth(c, x + n, base - 3, 12, 0.8);
  glow(c, x + n, base - 4, 6 + n, FIRE[2], 0.55);
  for (let i = 0; i < n; i++) {
    const cx = x + i * 2 + rng.int(0, 1);
    const hgt = rng.int(2, 4);
    wRect(c, cx, base - hgt, 1, hgt, hex('#d9d2bc'));
    px(c, cx, base - hgt - 1, FIRE[2]);
    px(c, cx, base - hgt - 2, FIRE[4]);
  }
}

/** Crypt dug into a barrow: a pedimented stone portal, an iron gate ajar, lanterns either side. */
function crypt(c: C, rng: Rng, x: number, base: number) {
  const t = new Canvas(128, 70);
  const B = 69;
  const cx = 64;
  const S = STONE;
  const grass = cols('#151d20', '#1c2629', '#26332f', '#33433d');
  // the barrow behind
  for (let i = 0; i < t.w; i++) {
    const u = (i - cx) / 62;
    if (Math.abs(u) >= 1) continue;
    const top = Math.round(B - 50 * Math.pow(1 - u * u, 0.7) + Math.sin(i * 0.5) * 1.2);
    for (let y = top; y <= B; y++) {
      const d = y - top;
      t.set(i, y, d < 2 ? grass[i < cx + 24 ? 3 : 2] : d < 6 ? grass[2] : d < 12 ? grass[1] : grass[0]);
    }
    if (i % 3 === 0) for (let k = 1; k <= rng.int(1, 3); k++) t.set(i + (k > 1 ? 1 : 0), top - k, grass[3]);
  }
  // wing walls stepping down the mound
  for (const side of [-1, 1])
    for (let i = 0; i < 28; i++) {
      const xx = cx + side * (24 + i);
      const top = B - 40 + Math.round(i * 1.15);
      for (let y = top; y <= B; y++) {
        const row = Math.floor((y - top) / 4);
        let col = S[2];
        if (y === top) col = S[4];
        else if ((y - top) % 4 === 0 || (xx + row * 3) % 8 === 0) col = S[1];
        else if (side < 0 && i === 27) col = S[3];
        t.set(xx, y, col);
      }
      t.set(xx, top - 1, S[0]);
    }
  // pilasters
  for (const x0 of [cx - 22, cx + 15]) {
    for (let y = 26; y <= B - 6; y++)
      for (let i = 0; i < 7; i++) t.set(x0 + i, y, i === 0 ? S[4] : i < 3 ? S[3] : i === 6 ? S[1] : S[2]);
    for (let i = -1; i < 8; i++) {
      t.set(x0 + i, 25, S[4]);
      t.set(x0 + i, 26, S[i < 6 ? 3 : 1]);
      t.set(x0 + i, B - 6, S[i < 6 ? 3 : 1]);
      t.set(x0 + i, B - 5, S[1]);
    }
  }
  // the doorway: a round-headed opening into the dark, steps going down
  for (let y = 28; y <= B - 6; y++)
    for (let xx = cx - 14; xx <= cx + 13; xx++) {
      const ay = 40 - Math.sqrt(Math.max(0, 14 * 14 - (xx + 0.5 - cx) ** 2));
      if (y < ay) {
        if (y >= 22) t.set(xx, y, S[2]);
        continue;
      }
      t.set(xx, y, hex('#05050a'));
    }
  for (const [y, w] of [[B - 9, 16], [B - 12, 12], [B - 15, 8]]) for (let i = -w; i < w; i++) t.set(cx + i, y, hex('#11121c'));
  // the gate: one leaf shut, one swung inward
  for (let xx = cx - 13; xx <= cx - 1; xx += 3) {
    for (let y = 33; y <= B - 6; y++) t.set(xx, y, IRON[2]);
    t.set(xx, 32, IRON[3]);
  }
  for (const y of [37, B - 10]) for (let xx = cx - 13; xx <= cx - 1; xx++) t.set(xx, y, IRON[2]);
  for (let k = 0; k < 4; k++) for (let y = 35; y <= B - 7; y++) t.set(cx + 6 + k * 2, y, k === 0 ? IRON[3] : IRON[2]);
  // entablature with a worn inscription
  for (let i = -26; i <= 26; i++)
    for (let y = 16; y <= 23; y++) {
      let col = i < -23 ? S[3] : i > 23 ? S[1] : S[2];
      if (y === 16) col = S[4];
      if (y === 23) col = S[1];
      if (y === 19 && Math.abs(i) < 19 && (i * 7) % 5 !== 0) col = S[1];
      if (y === 20 && Math.abs(i) < 19 && (i * 7) % 5 !== 0) col = S[3];
      t.set(cx + i, y, col);
    }
  // pediment
  for (let j = 0; j < 12; j++) {
    const half = 28 - j * 2.3;
    for (let i = Math.round(-half); i <= Math.round(half); i++) {
      const edge = i <= Math.round(-half) + 1 || i >= Math.round(half) - 1;
      t.set(cx + i, 15 - j, edge ? (i < 0 ? S[4] : S[1]) : j === 0 ? S[1] : S[2]);
    }
  }
  // winged skull carved in the tympanum
  const sk = ['..333..', '.34443.', '.40404.', '.34443.', '..343..'];
  t.stamp(sk, pal([S[0], S[1], S[2], S[3], S[4]]), cx - 3, 6);
  for (const side of [-1, 1]) for (let k = 0; k < 4; k++) t.set(cx + side * (4 + k), 8 + (k % 2), S[k % 2 ? 1 : 3]);
  // stone cross on the apex
  for (let y = 0; y <= 4; y++) t.set(cx, y, S[4]);
  t.set(cx - 1, 1, S[4]);
  t.set(cx + 1, 1, S[3]);
  // steps out of the door
  for (const [y, w] of [[B - 4, 22], [B - 2, 26], [B, 30]])
    for (let i = -w; i <= w; i++) {
      t.set(cx + i, y, i < w - 1 ? S[4] : S[2]);
      t.set(cx + i, y + 1, S[2]);
    }
  // ivy up the left wing wall and pilaster
  for (let k = 0; k < 26; k++) {
    const ix = cx - 26 - rng.int(0, 14) + Math.round(k * 0.3);
    const iy = B - 6 - Math.round(k * 1.4) + rng.int(-1, 1);
    t.set(ix, iy, MOSS[1]);
    t.set(ix + 1, iy, MOSS[2]);
    if (k % 2) t.set(ix, iy + 1, MOSS[0]);
  }
  t.outline(S[0]);
  place(c, t, x, base);
  // lanterns on brackets either side of the door
  const top = base - t.h + 1;
  for (const side of [-1, 1]) {
    const lx = x + side * 27;
    wRect(c, side < 0 ? lx : lx - 4, top + 34, 5, 1, IRON[2]);
    lantern(c, lx, top + 35, 17);
  }
}

/** Family plot fenced with spear-topped iron railings on a stone kerb; a few pickets bent or gone. */
function railedPlot(c: C, rng: Rng, x0: number, len: number, base: number, h: number) {
  const S = STONE;
  for (let x = x0 - 1; x <= x0 + len + 1; x++) {
    px(c, x, base - 3, S[0]);
    px(c, x, base - 2, x < x0 + len ? S[4] : S[2]);
    px(c, x, base - 1, S[2]);
    px(c, x, base, S[1]);
  }
  for (const y of [base - h + 2, base - 5]) for (let x = x0; x <= x0 + len; x++) px(c, x, y, IRON[2]);
  for (let x = x0 + 2; x < x0 + len - 1; x += 3) {
    if (rng.chance(0.07)) continue;
    const bent = rng.chance(0.12) ? rng.pick([-1, 1]) : 0;
    for (let y = base - h; y < base - 3; y++) px(c, x + (y < base - h + 4 ? bent : 0), y, IRON[1]);
    px(c, x + bent, base - h - 1, IRON[3]);
    px(c, x + bent - 1, base - h, IRON[3]);
    px(c, x + bent + 1, base - h, IRON[1]);
  }
  for (const x of [x0, x0 + len]) {
    wRect(c, x - 1, base - h - 1, 2, h - 2, IRON[2]);
    px(c, x - 1, base - h - 1, IRON[3]);
    wRect(c, x - 1, base - h - 4, 2, 2, IRON[2]);
    px(c, x - 1, base - h - 4, IRON[3]);
    px(c, x - 1, base - h - 2, IRON[0]);
    px(c, x, base - h - 2, IRON[0]);
  }
}

/** One big gnarled tree. */
function bigTree(c: C, rng: Rng, x: number, base: number, h: number, w: number) {
  const m = treeMask(rng, { h, w, levels: 3, spread: 1.1, droop: 0.006 });
  const s = shadeMask(m, BARK);
  hollow(s, m, m.h - Math.round(h * 0.2), BARK);
  place(c, s, x, base);
}

function near() {
  const c = layer();
  const rng = new Rng(SEED + 30);
  const base = HORIZON + 3;
  bigTree(c, rng, 40, base + 3, 150, 13);
  bigTree(c, rng, 640, base + 3, 120, 10);
  bigTree(c, rng, 872, base + 3, 80, 7);
  const bank = heights(SEED + 31, base - 6, 5, 9, 3);
  fillHills(c, bank, { rim: hex('#33433d'), body: hex('#1c2629'), low: hex('#171f22'), lowFrom: 3, bottom: base + 6 });
  for (let x = 0; x < W; x += rng.int(3, 7)) tuft(c, x, bank[x] + 1, rng.int(1, 2), cols('#1c2629', '#2c3a37', '#46584f'), rng);
  crypt(c, rng, 300, base + 2);
  place(c, angel(), 470, base + 1);
  candles(c, rng, 459, base - 1, 3);
  // graves, back row first
  const graves: [number, Kind, number, number, Col[], number][] = [
    [110, 'round', 11, 16, STONE, 0],
    [128, 'cross', 9, 18, SLATE, -0.08],
    [176, 'tablet', 14, 18, MOSSY, 0.05],
    [205, 'arch', 10, 17, STONE, 0],
    [388, 'celtic', 17, 30, STONE, 0],
    [410, 'round', 10, 13, MOSSY, -0.12],
    [520, 'obelisk', 11, 30, SLATE, 0],
    [548, 'broken', 12, 14, STONE, 0],
    [582, 'round', 12, 17, SLATE, 0.06],
    [690, 'cross', 10, 21, STONE, 0],
    [784, 'arch', 12, 22, MOSSY, 0.04],
    [807, 'cross', 10, 24, STONE, 0],
    [916, 'tablet', 13, 16, STONE, 0],
    [940, 'cross', 8, 15, MOSSY, 0.14],
    [20, 'arch', 10, 14, SLATE, -0.06],
    [236, 'round', 9, 12, STONE, 0],
    [612, 'tablet', 11, 13, STONE, -0.1],
  ];
  for (const [gx, kind, w, h, r, lean] of graves) place(c, headstone(rng, kind, w, h, r, lean), gx, base + rng.int(0, 2));
  railedPlot(c, rng, 770, 52, base, 10);
  candles(c, rng, 101, base - 1, 2);
  crow(c, 388, base - 8);
  crow(c, 916, base - 6, true);
  crookPost(c, 560, base, 30);
  crookPost(c, 760, base, 26);
  for (let x = 0; x < W; x += rng.int(5, 11)) tuft(c, x, base - rng.int(1, 3), rng.int(1, 2), cols('#1c2629', '#2c3a37', '#4a5d52'), rng);
  mist(c, 168, 4, MIST, SEED + 33, 0.32, 6);
  return c;
}

// ------------------------------------------------------------------- ground

/** Hazy stone for the little markers at the far edge of the plane, where the fog lies. */
const MARKER = cols('#3f475c', '#535c73', '#6f7990', '#8a96ad', '#a5b0c6');
const MARKER_MOSSY = cols('#3c4a45', '#4e5d55', '#69796c', '#829383', '#9eae9c');

function ground() {
  const c = layer();
  const rng = new Rng(SEED + 40);
  groundBase(c, {
    seed: SEED + 41,
    ramp: cols('#65767a', '#5c6d6e', '#546564', '#4d5d5b', '#475653'),
    blotch: { light: hex('#71837f'), dark: hex('#3e4b4b'), count: 110, amount: 0.28 },
  });
  // heather: dusky violet patches in the moor grass
  blotches(c, rng, 46, hex('#665b72'), hex('#4f4659'), 0.36);
  const trail = path(c, {
    seed: SEED + 42,
    top: 205,
    bottom: 290,
    wobble: 6,
    ramp: cols('#7c7581', '#746d79', '#6c6571', '#645e69', '#5d5762'),
    lipDark: hex('#3e4a4a'),
    lipLight: hex('#89838e'),
    ragged: 3,
  });
  const onTrail = (x: number, y: number) => y > trail.top[x] + 2 && y < trail.bot[x] - 2;
  blotches(c, rng, 44, hex('#857e8a'), hex('#57515d'), 0.24, onTrail, 207, 288);
  // moonlight pooling on the bare earth
  blotches(c, rng, 16, hex('#98a0bc'), hex('#8e96b4'), 0.15, onTrail, 210, 286);
  // old flagstones half sunk along the edges of the path
  for (const x of spread(rng, 9, 0.45, 20)) {
    const near = rng.chance(0.5);
    const y = near ? trail.bot[x] - rng.int(4, 8) : trail.top[x] + rng.int(3, 6);
    const d = depth(y);
    const w = Math.round(lerp(7, 15, d) * rng.range(0.8, 1.2));
    const h = Math.max(2, Math.round(lerp(2, 5, d)));
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        if ((i === 0 || i === w - 1) && (j === 0 || j === h - 1)) continue;
        const xx = wrap(x + i);
        const base = c.get(xx, y + j);
        c.set(xx, y + j, mix(base, j === 0 ? hex('#a29fb4') : j === h - 1 || i === w - 1 ? hex('#4a4552') : hex('#8a8698'), j === 0 ? 0.42 : 0.3));
      }
  }
  // fallen leaves, mostly on the grass
  scatter(rng, 170, HORIZON + 6, H - 3, (x, y, d) => {
    if (onTrail(wrap(x), y) && rng.chance(0.7)) return;
    const tone = rng.pick(cols('#8a7a62', '#9c865f', '#7a5e4c', '#6f6a52'));
    px(c, x, y, tone);
    if (d > 0.45) px(c, x + 1, y + (rng.chance(0.5) ? 0 : 1), tone);
  });
  // pebbles on the path
  scatter(rng, 50, 208, 288, (x, y) => {
    if (!onTrail(wrap(x), y)) return;
    px(c, x, y, hex('#9a95a5'));
    px(c, x + 1, y, hex('#4f4a58'));
  });
  for (let x = 0; x < W; x += rng.int(4, 10)) {
    tuft(c, x, trail.top[x] + rng.int(0, 2), 1, cols('#3f4d4c', '#5c6e69'), rng);
    tuft(c, x + 2, trail.bot[wrap(x + 2)] + rng.int(-1, 2), 2, cols('#3a4746', '#55665f'), rng);
  }
  scatter(rng, 150, HORIZON + 3, H - 2, (x, y, d) => {
    if (y > trail.top[wrap(x)] - 2 && y < trail.bot[wrap(x)] + 3) return;
    tuft(c, x, y, d < 0.2 ? 0.5 : d < 0.7 ? 1 : 2, cols('#3c4a49', '#5a6c67', '#7a8d80'), rng);
  });
  // small sunken markers toward the far edge only, each with a moon shadow to its lower right
  for (const x of spread(rng, 17, 0.45)) {
    const y = rng.int(HORIZON + 5, HORIZON + 26);
    if (y > trail.top[wrap(x)] - 6) continue;
    const k = depth(y) / 0.17;
    const kind = rng.pick<Kind>(['round', 'round', 'cross', 'tablet', 'arch']);
    const w = Math.round(lerp(3, 6, k)) + (kind === 'cross' ? 0 : 1);
    const h = Math.round(w * (kind === 'cross' ? 1.6 : 1.25));
    const face = stoneFace(kind, w, h);
    let g = solid(face, rng.chance(0.35) ? MARKER_MOSSY : MARKER, 1, false).s;
    if (rng.chance(0.4)) g = shear(g, rng.pick([-0.2, 0.18]));
    for (let i = 0; i < Math.round(w * 0.8) + 1; i++) px(c, x + Math.ceil(g.w / 2) - 1 + i, y + (i > 1 ? 1 : 0), hex('#3b4747'));
    place(c, g, x, y + 1);
    tuft(c, x - Math.floor(g.w / 2) + 1, y + 1, 0.5, cols('#3c4a49', '#5a6c67'), rng);
  }
  // flat ledger slabs sunk in the turf
  for (const x of spread(rng, 6, 0.4, 70)) {
    const y = rng.int(HORIZON + 8, HORIZON + 22);
    if (y > trail.top[wrap(x)] - 5) continue;
    const w = rng.int(8, 13);
    wRect(c, x, y, w, 1, MARKER[3]);
    wRect(c, x, y + 1, w, 1, MARKER[1]);
    px(c, x + w, y + 1, MARKER[0]);
    px(c, x + rng.int(2, w - 3), y, MARKER[2]);
  }
  // fog lying in the hollows at the far edge
  for (let y = HORIZON; y < HORIZON + 14; y++) for (let x = 0; x < W; x++) c.set(x, y, hazeMix(c.get(x, y), hex('#7f86b0'), (1 - (y - HORIZON) / 14) * 0.45, x, y, 3));
  for (let x = 0; x < W; x++) if ((x * 7 + Math.floor(x / 5) * 3) % 5 === 0) px(c, x, HORIZON - 1, hex('#6c7c82'));
  return c;
}

// --------------------------------------------------------------------- fore

const FORE = cols('#05050a', '#0b0b13', '#13131e', '#1d1d2d', '#30314a');
const FORE_STONE = cols('#04050a', '#0b0c15', '#141624', '#1f2436', '#343b56', '#4a5374');

/** Gnarled roots of an unseen tree humping out of the bottom edge and diving back in. */
function roots(c: C, rng: Rng, x: number) {
  const m = new Canvas(120, 44);
  const dot = (bx: number, by: number, r: number) => (r < 0.75 ? m.set(Math.round(bx), Math.round(by), ON) : m.ellipse(bx, by, r, r, ON));
  const arcs: [number, number, number, number][] = [
    [10, 76, rng.int(20, 26), 10],
    [46, 112, rng.int(11, 15), 7],
    [2, 34, rng.int(7, 10), 5],
  ];
  for (const [x0, x1, hgt, th] of arcs) {
    const ph = rng.range(0, 6);
    for (let t = 0; t <= 1; t += 0.004) {
      const bx = lerp(x0, x1, t);
      const by = m.h + 3 - Math.pow(Math.sin(t * Math.PI), 0.75) * hgt + Math.sin(t * 15 + ph) * 1;
      dot(bx, by, (lerp(th, th * 0.55, t) / 2) * (1 + 0.18 * Math.sin(t * 29 + ph)));
    }
    // rootlets curling off the hump
    for (let j = 0; j < 3; j++) {
      const t = rng.range(0.2, 0.8);
      let rx = lerp(x0, x1, t);
      let ry = m.h + 3 - Math.pow(Math.sin(t * Math.PI), 0.75) * hgt;
      let a = rng.pick([-1, 1]) * rng.range(0.8, 1.6);
      for (let i = 0; i < rng.int(6, 12); i++) {
        dot(rx, ry, i < 3 ? 1 : 0.5);
        a += rng.range(-0.3, 0.3) + 0.08 * Math.sign(a);
        rx += Math.sin(a);
        ry -= Math.cos(a);
      }
    }
  }
  place(c, shadeMask(m, FORE), x, H + 2);
}

function fore() {
  const c = layer();
  const rng = new Rng(SEED + 50);
  roots(c, rng, 150);
  roots(c, rng, 700);
  for (const [x, kind, w, h, lean] of [[420, 'round', 26, 34, -0.12], [560, 'celtic', 20, 40, 0.05], [905, 'tablet', 28, 30, 0.08]] as const) {
    place(c, headstone(rng, kind, w, h, FORE_STONE, lean), x, H + Math.round(h * 0.45));
  }
  const grass = cols('#0b1012', '#121a1c', '#1c2628');
  for (const x0 of spread(rng, 7, 0.45, 40)) {
    const wide = rng.int(12, 26);
    for (let i = 0; i < wide; i++) {
      if (rng.chance(0.45)) continue;
      const hgt = Math.round((4 + Math.sin((i / wide) * Math.PI) * rng.range(6, 14)) * rng.range(0.6, 1));
      const lean = rng.range(-0.5, 0.5);
      for (let k = 0; k < hgt; k++) px(c, x0 + i + Math.round(lean * k * 0.6), H - 1 - k, k > hgt - 3 ? grass[2] : grass[rng.int(0, 1)]);
    }
  }
  return c;
}

export const graveyard: Theme = {
  id: 'graveyard',
  name: 'Gravemoor',
  ambient: '#e4e6ff',
  shadow: '#232438',
  // Restless spirits drifting over the graves.
  particles: 'ambient/magic-motes@spirit',
  build: () => ({ sky: sky(), far: far(), mid: mid(), near: near(), ground: ground(), fore: fore() }),
};
