/** Everything beyond the camp: dusk sky, clouds, mountains, the broken Gate, the rift-torn valley. */
import {
  Canvas,
  GATE,
  HORIZON,
  INK,
  LH,
  LW,
  OX,
  OY,
  Rng,
  alpha,
  bands,
  bayer,
  clamp,
  cols,
  fbm1D,
  glowSprite,
  hash,
  hazed,
  hex,
  layer,
  line,
  mix,
  poly,
  smooth,
  wrapX,
  type Col,
} from './kit.ts';

export const SKY = cols(
  '#090b22',
  '#0d0f2e',
  '#13133a',
  '#1b1949',
  '#281e59',
  '#3b2568',
  '#552d72',
  '#753774',
  '#99446e',
  '#bd5664',
  '#dd7254',
  '#f29650',
  '#fdbd62',
  '#ffe19a',
);
export const RIFT = cols('#ffffff', '#c8fff8', '#8ff0ea', '#4fd6d0', '#2a9ab8', '#2c6aa8', '#4a48b8');

const deg = (dx: number, dy: number) => (Math.atan2(dy, dx) * 180) / Math.PI;

export function paintSky(): Canvas {
  const c = layer();
  for (let y = 0; y < LH; y++)
    for (let x = 0; x < LW; x++) {
      const dx = (x - GATE.x) / 210;
      const dome = 0.17 * Math.exp(-dx * dx);
      const v = clamp(y / HORIZON);
      c.set(x, y, bands(SKY, Math.pow(v, 1.85) * (0.84 + dome), x, y, 4.5));
    }
  return c;
}

/** Dusk cloud: dark crown, body, sun-struck belly. Wraps in x. */
function cloud(c: Canvas, cx: number, base: number, w: number, h: number, rng: Rng, pal: Col[]) {
  const W = Math.ceil(w) + 12;
  const H = Math.ceil(h) + 6;
  const m = new Uint8Array(W * H);
  const mid = H - 4;
  const lumps = Math.max(3, Math.round(w / Math.max(6, h * 1.4)));
  for (let i = 0; i < lumps; i++) {
    const u = i / (lumps - 1);
    const env = Math.pow(Math.sin(Math.PI * (0.05 + 0.9 * u)), 0.9);
    const lh = Math.max(1, h * env * rng.range(0.45, 1));
    const lw = (w / lumps) * rng.range(0.9, 1.7);
    const lx = 6 + u * w + rng.range(-2, 2);
    const drop = Math.min(3, 0.6 + lh * 0.22);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const nx = (x - lx) / lw;
        const ny = y <= mid ? (y - mid) / lh : (y - mid) / drop;
        if (nx * nx + ny * ny <= 1) m[y * W + x] = 1;
      }
  }
  for (let x = 0; x < W; x++) {
    let top = -1;
    let bottom = -1;
    for (let y = 0; y < H; y++)
      if (m[y * W + x]) {
        if (top < 0) top = y;
        bottom = y;
      }
    if (top < 0) continue;
    const colH = bottom - top + 1;
    for (let y = top; y <= bottom; y++) {
      const up = bottom - y;
      const px = Math.round(cx - w / 2 - 6 + x);
      const py = Math.round(base - mid + y);
      let col = pal[1];
      if (up === 0 && colH > 1) col = pal[3];
      else if (up <= Math.max(1, colH * 0.22)) col = pal[2];
      else if (up <= colH * 0.36 && bayer(px, py) > 0.5) col = pal[2];
      else if (y - top < colH * 0.3 || (y - top < colH * 0.45 && bayer(px, py) > 0.5)) col = pal[0];
      if (colH === 1) col = pal[2];
      c.setWrap(px, py, col);
    }
  }
}

/** Sun-struck streaks hugging the horizon. */
export function paintCloudsFar(): Canvas {
  const c = layer();
  const rng = new Rng(4101);
  const low = cols('#d0625e', '#f08a50', '#ffc46a', '#ffe9a6');
  const mid = cols('#93416e', '#c95a62', '#f29650', '#ffc56a');
  const high = cols('#5c3074', '#8f4070', '#d0625e', '#f29650');
  for (let i = 0; i < 11; i++) {
    const y = OY + 96 + ((i * 37) % 64) + rng.range(-4, 4);
    const pal = y > OY + 144 ? low : y > OY + 118 ? mid : high;
    cloud(c, i * (LW / 11) + rng.range(-20, 20), y, rng.range(34, 92), rng.range(2.4, 5.2), rng, pal);
  }
  return c;
}

/** Heavy cloud banks higher up, lit from below. */
export function paintCloudsNear(): Canvas {
  const c = layer();
  const rng = new Rng(4202);
  const dark = cols('#221b50', '#32275f', '#6c3670', '#b9545f');
  const mid = cols('#2c2159', '#45296a', '#993f6c', '#e27a52');
  const spots: [number, number, number, number][] = [
    [70, OY + 44, 170, 19],
    [330, OY + 12, 240, 22],
    [585, OY + 52, 190, 18],
    [455, OY + 92, 150, 11],
    [170, OY + 96, 140, 10],
    [690, OY + 100, 120, 9],
    [230, OY - 34, 180, 16],
    [640, OY - 20, 150, 15],
  ];
  for (const [x, y, w, h] of spots) cloud(c, x, y, w, h, rng, y > OY + 70 ? mid : dark);
  return c;
}

function range(c: Canvas, seed: number, amp: number, cells: number, body: Col, lit: Col, haze: Col, hazeFrom: number, dip: number) {
  const f = fbm1D(seed, LW, cells, 5);
  const raw = Array.from({ length: LW }, (_, x) => f(x));
  const lo = Math.min(...raw);
  const hi = Math.max(...raw);
  const top = raw.map((v, x) => {
    const pass = 1 - dip * Math.exp(-(((x - GATE.x) / 78) ** 2));
    const n = (v - lo) / (hi - lo);
    return Math.round(HORIZON + 4 - amp * (0.18 + 0.82 * Math.pow(n, 1.5)) * pass);
  });
  for (let x = 0; x < LW; x++) {
    const toGate = x < GATE.x ? 1 : -1;
    for (let y = top[x]; y <= HORIZON + 8; y++) {
      // Lit where the slope looks toward the glow: open sky a few pixels gate-ward.
      const reach = 3 + ((y >> 2) & 1) * 2;
      const facing = top[wrapX(x + toGate * reach)] > y && top[wrapX(x - toGate * 2)] <= y + 1;
      const h = clamp((y - (HORIZON - hazeFrom)) / hazeFrom) * 0.75;
      c.set(x, y, hazed(facing ? lit : body, haze, h, x, y, 4));
    }
  }
}

export function paintMountains(): Canvas {
  const c = layer();
  range(c, 5101, 64, 7, hex('#7c3f76'), hex('#b05c72'), hex('#e98558'), 34, 0.9);
  range(c, 5202, 40, 9, hex('#47295f'), hex('#6c3a72'), hex('#a34e6e'), 22, 0.94);
  return c;
}

/* ------------------------------------------------------------------ gate */

const GAPS: [number, number][] = [
  [-66, -31],
  [163, 168],
];
const SEAM = 15;
const STONE = cols('#150f28', '#1e1736', '#2a2148', '#3a2d5e');

function inGap(a: number, d: number) {
  return GAPS.some(([a0, a1]) => {
    const j = Math.min(1, (a1 - a0) / 24);
    return a > a0 + 3 * j * Math.sin(d * 0.9) && a < a1 - 3.5 * j * Math.sin(d * 0.7 + 1);
  });
}

export interface GateArt {
  ring: Canvas;
  veil: Canvas;
  runes: [number, number][];
  shards: { x: number; y: number; sx: number; sy: number; w: number; h: number }[];
  shardAtlas: Canvas;
}

export function paintGate(): GateArt {
  const ring = layer();
  const { x: gx, y: gy, R, r } = GATE;
  const chip = fbm1D(6101, 360, 40, 2);
  for (let y = gy - R - 2; y <= gy + R + 2; y++)
    for (let x = gx - R - 2; x <= gx + R + 2; x++) {
      const dx = x - gx;
      const dy = y - gy;
      const d = Math.hypot(dx, dy);
      const a = deg(dx, dy);
      const ro = R - (chip(a + 180) > 0.64 ? 1 : 0);
      const ri = r + (chip(a + 77) > 0.66 ? 1 : 0);
      if (d > ro || d < ri || inGap(a, d)) continue;
      const band = (d - r) / (R - r);
      let col = band > 0.66 ? STONE[0] : band < 0.34 ? STONE[2] : STONE[1];
      if (band > 0.3 && band < 0.4 && bayer(x, y) > 0.5) col = STONE[1];
      const seam = ((a % SEAM) + SEAM) % SEAM;
      if (seam < 62 / d) col = INK;
      else if (seam < 124 / d && band < 0.5) col = STONE[3];
      if (d < ri + 1.1) col = RIFT[3];
      else if (d < ri + 2.1) col = bayer(x, y) > 0.4 ? RIFT[5] : STONE[3];
      if (d > ro - 1.1) col = dy > 6 ? hex('#f0915a') : dy > -14 ? hex('#b85c6c') : dy > -30 ? hex('#75487e') : hex('#4d3a74');
      ring.set(x, y, col);
    }
  // Rune sockets, one per block.
  const runes: [number, number][] = [];
  for (let k = 0; k < 360 / SEAM; k++) {
    const a = -180 + SEAM * k + SEAM / 2;
    const rad = (a * Math.PI) / 180;
    const x = Math.round(gx + Math.cos(rad) * (r + R) * 0.5);
    const y = Math.round(gy + Math.sin(rad) * (r + R) * 0.5);
    if (y > gy + 14 || inGap(a - 4, 38) || inGap(a + 4, 38) || inGap(a, 38)) continue;
    runes.push([x, y]);
    ring.set(x, y, hex('#0e1a30'));
  }
  // Veil of rift light across the opening.
  const veil = layer();
  const tones = [alpha(RIFT[6], 44), alpha(RIFT[5], 58), alpha(RIFT[4], 72), alpha(RIFT[3], 86), alpha(RIFT[2], 100), alpha(RIFT[1], 118)];
  for (let y = gy - r; y <= gy + r; y++)
    for (let x = gx - r; x <= gx + r; x++) {
      const dx = x - gx;
      const dy = y - gy;
      const d = Math.hypot(dx, dy);
      if (d > r + 0.6) continue;
      const a = Math.atan2(dy, dx);
      const swirl = 0.12 * Math.sin(a * 3 + d * 0.42) + 0.06 * Math.sin(a * 7 - d * 0.3);
      const t = clamp(1 - d / r) * 0.9 + swirl - (inGap(deg(dx, dy), 36) ? 0.25 * smooth((d - 14) / 16) : 0);
      if (t < 0.02) continue;
      veil.set(x, y, bands(tones, Math.pow(clamp(t), 0.85), x, y, 2.4));
    }
  // Broken pieces that hang in the air around the big gap.
  const defs: [number, number, number, number][] = [
    [-52, R + 7, 9, 7],
    [-38, R + 14, 6, 8],
    [-60, R + 17, 5, 5],
    [-44, R - 6, 7, 5],
    [-71, R + 9, 4, 6],
    [-30, R + 24, 3, 3],
    [-56, R + 27, 3, 4],
  ];
  const shardAtlas = new Canvas(64, 12);
  const rng = new Rng(6203);
  let sx = 1;
  const shards = defs.map(([a, dist, w, h]) => {
    const rad = (a * Math.PI) / 180;
    const s = new Canvas(w, h);
    const skew = rng.range(-0.5, 0.5);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const nx = (x + 0.5 - w / 2) / (w / 2) + skew * ((y + 0.5 - h / 2) / (h / 2));
        const ny = (y + 0.5 - h / 2) / (h / 2);
        const e = Math.abs(nx) * 0.9 + Math.abs(ny) * 0.9;
        if (e > 1.05 + (hash(x, y, w) - 0.5) * 0.3) continue;
        s.set(x, y, nx + ny > 0.45 ? RIFT[3] : nx + ny > 0.05 ? STONE[3] : nx + ny > -0.5 ? STONE[2] : STONE[1]);
      }
    shardAtlas.blit(s, sx, 1);
    const rec = { x: Math.round(gx + Math.cos(rad) * dist - w / 2), y: Math.round(gy + Math.sin(rad) * dist - h / 2), sx, sy: 1, w, h };
    sx += w + 2;
    return rec;
  });
  return { ring, veil, runes, shards, shardAtlas };
}

/** The tear itself: a jagged crack of white light. 64x72, centred. */
export function paintRift(seed: number): Canvas {
  const c = new Canvas(64, 72);
  const rng = new Rng(seed);
  const cx = 32;
  const cy = 36;
  const core: [number, number, number][] = [];
  let x = 0;
  for (let y = -29; y <= 21; y++) {
    const u = (y + 29) / 50;
    if (rng.chance(0.62)) x += rng.int(-1, 1);
    x = Math.round(x * 0.9 + rng.range(-0.3, 0.3));
    x = Math.max(-4, Math.min(4, x));
    core.push([x, y, 0.6 + 2.2 * Math.pow(Math.sin(Math.PI * clamp(u * 0.94 + 0.03)), 0.7)]);
  }
  const branches: [number, number, number, number][] = [];
  for (const i of [9, 17, 24, 31, 38, 44]) {
    const [bx, by] = core[i];
    const dir = rng.chance(0.5) ? 1 : -1;
    branches.push([bx, by, dir, rng.int(5, 11)]);
  }
  const strokes = (pad: number, col: Col, dither: boolean) => {
    for (const [px, py, w] of core) {
      const half = w / 2 + pad;
      for (let k = Math.round(-half); k <= Math.round(half); k++) {
        if (dither && bayer(cx + px + k, cy + py) > 0.5 && Math.abs(k) >= half - 0.6) continue;
        c.set(cx + px + k, cy + py, col);
      }
    }
  };
  strokes(2, alpha(RIFT[4], 150), true);
  strokes(1, RIFT[3], false);
  for (const [bx, by, dir, len] of branches) {
    let yy = by;
    for (let k = 1; k <= len; k++) {
      if (rng.chance(0.45)) yy += rng.chance(0.7) ? -1 : 1;
      c.set(cx + bx + dir * (k + 1), cy + yy, k > len - 2 ? RIFT[4] : k > len / 2 ? RIFT[3] : RIFT[2]);
      if (k < 3) c.set(cx + bx + dir * (k + 1), cy + yy + 1, RIFT[3]);
    }
  }
  strokes(0, RIFT[2], false);
  for (const [px, py, w] of core) for (let k = Math.round(-(w - 1.2) / 2); k <= Math.round((w - 1.2) / 2); k++) if (w > 1.4) c.set(cx + px + k, cy + py, RIFT[0]);
  return c;
}

/** Soft halo around the Gate, drawn additively. */
export const paintGateGlow = () => glowSprite(220, 220, RIFT[4], [0, 0, 7, 12, 18, 25, 33, 42, 54], 1.5);

/** Light shafts leaking out of the rift. 260x260, centred on the Gate, additive. */
export function paintRays(seed: number): Canvas {
  const S = 260;
  const c = new Canvas(S, S);
  const rng = new Rng(seed);
  const beams = Array.from({ length: 9 }, () => ({ a: rng.range(-178, -2), w: rng.range(2.5, 7), len: rng.range(78, 128), k: rng.range(0.5, 1) }));
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const dx = x + 0.5 - S / 2;
      const dy = y + 0.5 - S / 2;
      const d = Math.hypot(dx, dy);
      if (d < 8 || d > 130) continue;
      const a = deg(dx, dy);
      let v = 0;
      for (const b of beams) {
        const da = Math.abs(a - b.a);
        if (da > b.w) continue;
        v += b.k * (1 - da / b.w) * clamp(1 - d / b.len) * clamp((d - 8) / 20);
      }
      const al = bands([0, 0, 10, 17, 25, 34], clamp(v), x, y, 2.5);
      if (al) c.set(x, y, alpha(RIFT[2], al));
    }
  return c;
}

/* ---------------------------------------------------------------- valley */

export interface ValleyArt {
  valley: Canvas;
  /** Rift light in the land: fissures and fallen shards. Pulses at runtime. */
  veins: Canvas;
  lights: [number, number][];
  motes: [number, number][];
  shimmer: [number, number, number, number];
}

function pine(c: Canvas, x: number, base: number, h: number, body: Col, rim: Col | null) {
  const tiers = h >= 7 ? 3 : h >= 5 ? 2 : 1;
  const th = h / tiers;
  for (let i = 0; i < h; i++) {
    const u = (i + 1) / h;
    const w = Math.floor((((i % th) + 1) / th) * (0.6 + u * h * 0.26) + u * 0.5);
    for (let k = -w; k <= w; k++) c.set(x + k, base - h + i, rim && k === -w && w > 0 ? rim : body);
  }
}

function crystal(c: Canvas, veins: Canvas, x: number, base: number, h: number, lean: number) {
  const w = Math.max(2, Math.round(h * 0.3));
  for (let i = 0; i < h; i++) {
    const u = i / (h - 1);
    const half = u < 0.3 ? (u / 0.3) * w * 0.5 : w * 0.5 * (1 - (u - 0.3) * 0.25);
    const cx = x + lean * (h - 1 - i);
    for (let k = -Math.round(half); k <= Math.round(half); k++) {
      const col = k < -half * 0.3 ? RIFT[2] : k > half * 0.45 ? RIFT[5] : RIFT[3];
      c.set(cx + k, base - h + 1 + i, i === 0 ? RIFT[1] : col);
      veins.set(cx + k, base - h + 1 + i, i === 0 ? RIFT[0] : k < -half * 0.3 ? RIFT[1] : RIFT[2]);
    }
  }
}

export function paintValley(back: Canvas): ValleyArt {
  const c = layer();
  const veins = layer();
  const rng = new Rng(7101);
  const lights: [number, number][] = [];
  const motes: [number, number][] = [];
  const hA = line(7201, HORIZON + 3, 5, 7).map((y, x) => Math.round(y - 10 * Math.exp(-(((x - GATE.x) / 36) ** 2))));
  const nShore = fbm1D(7302, LW, 24, 3);
  const lens = (u: number) => (u <= 0 || u >= 1 ? 0 : Math.pow(Math.sin(Math.PI * u), 0.55));
  const farShore = (x: number) => HORIZON + 8 + Math.round(nShore(x) * 2);
  const nearShore = (x: number) => farShore(x) + Math.round(12 * lens((x - (OX + 96)) / 300) + (nShore(x + 200) - 0.5) * 2);
  const hC = line(7403, HORIZON + 37, 9, 4);
  const A = cols('#a55470', '#7b4074', '#633670');
  const B = cols('#6a3d78', '#4b2d69', '#3c2660');
  const C = cols('#523274', '#35245c', '#291e50', '#201a44');
  for (let x = 0; x < LW; x++) {
    const yf = farShore(x);
    const yn = nearShore(x);
    for (let y = hA[x]; y < LH; y++) {
      let col: Col;
      if (y >= hC[x]) {
        const d = y - hC[x];
        col = d === 0 ? C[0] : bands([C[1], C[2], C[3]], d / 46, x, y, 2.5);
      } else if (y >= yn || yn <= yf) {
        const d = y - Math.max(yn, hA[x]);
        col = y < yf ? (y === hA[x] ? A[0] : bands([A[1], A[2]], (y - hA[x]) / 9, x, y, 2.5)) : d === 0 ? B[0] : bands([B[1], B[2]], d / 12, x, y, 2.5);
      } else if (y < yf) {
        col = y === hA[x] ? A[0] : bands([A[1], A[2]], (y - hA[x]) / 9, x, y, 2.5);
      } else {
        // Lake: a squashed, rippled mirror of what stands above the far shore.
        const k = y - yf;
        const sy = Math.round(yf - 5 - k * 2.6);
        const ripple = (k & 1 ? 1 : -1) * (hash(x >> 1, y, 3) > 0.55 ? 1 : 0);
        col = mix(back.get(wrapX(x + ripple), Math.max(0, sy)), hex('#31205c'), 0.3 + 0.02 * k);
        if (k === 0) col = mix(col, hex('#1c1640'), 0.45);
      }
      c.set(x, y, col);
    }
  }
  // Tree lines.
  for (let i = 0; i < 70; i++) {
    const x = rng.int(0, LW - 1);
    if (rng.chance(0.5) && nearShore(x) > farShore(x) + 2) continue;
    pine(c, x, Math.max(nearShore(x), hA[x] + 6) - 1 + rng.int(0, 3), rng.int(3, 5), B[2], null);
  }
  for (let i = 0; i < 46; i++) {
    const x = rng.int(0, LW - 1);
    pine(c, x, hC[x] + rng.int(0, 2), rng.int(5, 9), C[3], rng.chance(0.5) ? C[1] : null);
  }
  // A watchtower ruin and the village it failed to guard.
  const tx = OX + 132;
  const ty = hC[tx] + 1;
  c.rect(tx, ty - 13, 5, 14, C[3]).rect(tx - 1, ty - 15, 2, 3, C[3]).rect(tx + 3, ty - 14, 1, 2, C[3]);
  c.set(tx - 1, ty - 15, C[1]);
  c.rect(tx, ty - 12, 1, 10, C[1]);
  c.set(tx + 2, ty - 8, hex('#ffd27a'));
  lights.push([tx + 2, ty - 8]);
  for (const [hx, w] of [
    [OX + 58, 5],
    [OX + 66, 4],
    [OX + 74, 6],
    [OX + 86, 4],
    [OX + 384, 5],
    [OX + 393, 4],
  ]) {
    const by = Math.max(nearShore(hx), farShore(hx)) + 2;
    c.rect(hx, by - 2, w, 3, B[2]);
    for (let k = 0; k < w + 2; k++) c.set(hx - 1 + k, by - 3 - Math.min(k, w + 1 - k, 1), hex('#2b1d52'));
    c.set(hx + 1 + (w > 4 ? 1 : 0), by - 1, hex('#ffd27a'));
    lights.push([hx + 1 + (w > 4 ? 1 : 0), by - 1]);
  }
  // Fissures: the land split open under the Gate, running toward the viewer.
  const crack = (x0: number, y0: number, drift: number, len: number, depth: number) => {
    let x = x0;
    let y = y0;
    for (let i = 0; i < len && y < LH - 2; i++) {
      const wide = depth === 0 && i > len * 0.35 ? 1 : 0;
      for (let k = 0; k <= wide; k++) {
        c.set(x + k, y, hex('#120e2a'));
        veins.set(x + k, y, i % 5 === 4 ? RIFT[1] : RIFT[3]);
      }
      c.set(x - 1, y, mix(c.get(Math.round(x - 1), y), RIFT[4], 0.35));
      if (i % 9 === 4) motes.push([Math.round(x), y]);
      if (depth < 2 && i > 3 && rng.chance(0.09)) crack(x, y, drift + rng.range(-1.1, 1.1), Math.round((len - i) * rng.range(0.4, 0.7)), depth + 1);
      const step = drift * (0.5 + i * 0.03) + rng.range(-0.75, 0.75);
      x += Math.max(-2, Math.min(2, Math.round(step)));
      if (Math.abs(step) < 1.6 || rng.chance(0.5)) y += 1;
    }
  };
  for (const [dx, drift, len] of [
    [-9, -0.9, 52],
    [3, 0.25, 60],
    [14, 1.1, 48],
  ] as const)
    crack(GATE.x + dx, nearShore(GATE.x + dx), drift, len, 0);
  // Fallen Gate shards, still burning. Kept clear of the lower left, where the menu sits.
  for (const [x, h, lean] of [
    [OX + 126, 15, 0.22],
    [OX + 140, 7, -0.3],
    [OX + 262, 9, 0.3],
    [OX + 300, 6, -0.25],
    [OX + 166, 5, 0.2],
  ] as const) {
    const base = hC[x] + 2;
    crystal(c, veins, x, base, h, lean);
    motes.push([x, base - h]);
  }
  // Rim of light the rift throws on the far bank.
  for (let x = GATE.x - 46; x <= GATE.x + 46; x++) {
    const k = 1 - Math.abs(x - GATE.x) / 46;
    if (hash(x, 9) < k * 0.8) veins.set(x, hA[x], alpha(RIFT[2], 140));
  }
  poly(c, [[0, LH - 1], [LW - 1, LH - 1], [LW - 1, LH - 2], [0, LH - 2]], C[3]);
  return { valley: c, veins, lights, motes, shimmer: [OX + 100, HORIZON + 9, OX + 392, HORIZON + 20] };
}

/** Low mist that drifts along the valley floor. Tileable strip. */
export function paintMist(seed: number): Canvas {
  const c = new Canvas(LW, 44);
  const f = fbm1D(seed, LW, 5, 4);
  const g = fbm1D(seed + 9, LW, 11, 3);
  const tone = hex('#b46a8c');
  for (let y = 0; y < c.h; y++) {
    const env = Math.sin((Math.PI * (y + 0.5)) / c.h);
    for (let x = 0; x < LW; x++) {
      const v = (f(x + y * 6) * 0.7 + g(x - y * 9) * 0.3 - 0.42) * 3.2 * env;
      const a = bands([0, 0, 34, 58, 84], clamp(v), x, y, 2.2);
      if (a) c.set(x, y, alpha(tone, a));
    }
  }
  return c;
}
