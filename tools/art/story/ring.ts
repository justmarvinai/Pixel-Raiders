/**
 * The Gate of Echoes: a ring of carved stone blocks round an opening, with a
 * keystone and a boss either side. Painted whole (the golden age) or as pieces
 * flung apart (the shattering).
 */
import { GLYPHS } from '../summon/lib.ts';
import { Canvas, type Col, NONE, bayer, hash, turn } from './kit.ts';

export interface RingGeo {
  x: number;
  y: number;
  /** Outer and inner radius. */
  R: number;
  r: number;
}

/** A run of the ring between two angles (degrees, screen space: 0 = right, 90 = down), moved and turned. */
export interface Piece {
  a0: number;
  a1: number;
  dx: number;
  dy: number;
  /** Turn about the piece's own middle, radians. */
  rot: number;
}

export interface RingLook {
  /** Face stone, dark -> light (5). */
  stone: Col[];
  /** Joints and grooves. */
  seam: Col;
  /** Light on the outermost pixel, by angle; null leaves the stone. */
  outer: (deg: number) => Col | null;
  /** Inner rim: the edge pixel, then a dithered band. */
  inner: [Col, Col];
  /** Carved glyphs, one per block. */
  glyph: Col;
  /** Fresh broken faces of a piece. */
  broken?: Col;
}

/** Degrees per block. */
export const BLOCK = 15;
/** Keystone and bosses: angle (degrees) and half-width (degrees). */
const KEYS: [number, number][] = [
  [-90, 6],
  [0, 4.5],
  [180, 4.5],
];

const norm = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
const deg = (dx: number, dy: number) => (Math.atan2(dy, dx) * 180) / Math.PI;
const span = (a0: number, a1: number) => (norm(a1 - a0) <= 0 ? norm(a1 - a0) + 360 : norm(a1 - a0));

/** Is angle `a` inside the run a0..a1 (may wrap)? Distance in degrees to the nearer end, or -1. */
function within(a: number, a0: number, a1: number) {
  const off = ((norm(a - a0) % 360) + 360) % 360;
  const s = span(a0, a1);
  return off > s ? -1 : Math.min(off, s - off);
}

/** Carved glyph pixels, one glyph per block, keyed by y * 4096 + x in the ring's own frame. */
function glyphMask(g: RingGeo): Set<number> {
  const out = new Set<number>();
  const mid = g.r + 4 + (g.R - g.r - 8) / 2;
  for (let k = 0; k < 360 / BLOCK; k++) {
    const a = (-180 + BLOCK * k + BLOCK / 2) * (Math.PI / 180);
    if (KEYS.some(([ka, kw]) => Math.abs(norm((a * 180) / Math.PI - ka)) < kw + 4)) continue;
    for (const [t0, r0, t1, r1] of GLYPHS[k % GLYPHS.length]) {
      const n = 6;
      for (let i = 0; i <= n; i++) {
        const t = (t0 + ((t1 - t0) * i) / n) * 0.42;
        const r = (r0 + ((r1 - r0) * i) / n) * 0.42;
        const x = Math.round(g.x + Math.cos(a) * (mid + r) - Math.sin(a) * t);
        const y = Math.round(g.y + Math.sin(a) * (mid + r) + Math.cos(a) * t);
        out.add(y * 4096 + x);
      }
    }
  }
  return out;
}

/** Keystone or boss under a point: its shade, or null. */
function keyAt(g: RingGeo, look: RingLook, a: number, d: number): Col | null {
  for (const [ka, kw] of KEYS) {
    const off = norm(a - ka);
    const top = ka === -90 ? g.R + 6 : g.R + 4;
    const bottom = ka === -90 ? g.r - 2 : g.R - 4;
    const half = kw * (ka === -90 ? 1 + (d - g.r) / (g.R - g.r) * 0.35 : 1);
    if (Math.abs(off) > half || d > top || d < bottom) continue;
    const S = look.stone;
    const u = (off / half + 1) / 2;
    if (d > top - 1) return look.outer(a) ?? S[3];
    if (u < 0.12) return S[3];
    if (u > 0.88) return look.seam;
    if (ka === -90 && Math.abs(d - (g.R - 2)) < 3.2 && Math.abs(off) < half * 0.5) {
      // The Gate's own sign on the keystone: a whole ring.
      const rr = Math.hypot((off / half) * 3.4, d - (g.R - 2));
      return rr > 1.4 && rr < 2.8 ? look.glyph : S[1];
    }
    return u < 0.55 ? S[2] : S[1];
  }
  return null;
}

/** Stone colour of a point in the ring's own frame, or null outside it. */
function stoneAt(g: RingGeo, look: RingLook, glyphs: Set<number>, sx: number, sy: number, endDist: number, broken: boolean): Col | null {
  const dx = sx - g.x;
  const dy = sy - g.y;
  const d = Math.hypot(dx, dy);
  const a = deg(dx, dy);
  const key = keyAt(g, look, a, d);
  if (key) return broken && endDist >= 0 && endDist * (Math.PI / 180) * d < 1.3 ? (look.broken ?? key) : key;
  if (d > g.R || d < g.r) return null;
  const S = look.stone;
  const e = d - g.r;
  const T = g.R - g.r;
  const x = Math.round(sx);
  const y = Math.round(sy);
  let col: Col;
  if (e < 1) col = look.inner[0];
  else if (e < 2) col = bayer(x, y) > 0.4 ? look.inner[1] : S[4];
  else if (e < 4) col = S[3];
  else if (e < 5 || (e >= T - 4 && e < T - 3)) col = look.seam;
  else if (e >= T - 3) col = e > T - 1 ? (look.outer(a) ?? S[1]) : S[1];
  else {
    // Block band: lighter toward the opening, a lit edge after each joint.
    const v = (e - 5) / (T - 9);
    col = v < 0.3 ? S[3] : v < 0.62 ? S[2] : S[1];
    if (v > 0.24 && v < 0.36 && bayer(x, y) > 0.5) col = S[2];
    const seam = ((a + 180) % BLOCK) * (Math.PI / 180) * d;
    if (seam < 1) col = look.seam;
    else if (seam < 2) col = S[4];
    else if (glyphs.has(y * 4096 + x)) col = look.glyph;
    else if (hash(x >> 1, y >> 1, 5) > 0.95) col = S[0];
  }
  if (broken && endDist >= 0 && endDist * (Math.PI / 180) * d < 1.3) col = look.broken ?? S[4];
  return col;
}

/** Paint the whole ring. */
export function paintRing(c: Canvas, g: RingGeo, look: RingLook) {
  const glyphs = glyphMask(g);
  for (let y = g.y - g.R - 8; y <= g.y + g.R + 8; y++)
    for (let x = g.x - g.R - 8; x <= g.x + g.R + 8; x++) {
      const col = stoneAt(g, look, glyphs, x, y, -1, false);
      if (col) c.set(x, y, col);
    }
}

/** Centres of the glyphs (one per block), for light. */
export function glyphSpots(g: RingGeo): [number, number][] {
  const mid = g.r + 4 + (g.R - g.r - 8) / 2;
  const out: [number, number][] = [];
  for (let k = 0; k < 360 / BLOCK; k++) {
    const a = -180 + BLOCK * k + BLOCK / 2;
    if (KEYS.some(([ka, kw]) => Math.abs(norm(a - ka)) < kw + 4)) continue;
    const rad = (a * Math.PI) / 180;
    out.push([Math.round(g.x + Math.cos(rad) * mid), Math.round(g.y + Math.sin(rad) * mid)]);
  }
  return out;
}

/**
 * Paint the ring as pieces flung apart. Each destination pixel is mapped back
 * into the ring's own frame through every piece's move and turn.
 */
export function paintPieces(dst: Canvas, g: RingGeo, look: RingLook, pieces: Piece[]) {
  const glyphs = glyphMask(g);
  const c = new Canvas(dst.w, dst.h);
  for (const p of pieces) {
    const mid = ((p.a0 + span(p.a0, p.a1) / 2) * Math.PI) / 180;
    const px = g.x + Math.cos(mid) * (g.r + g.R) * 0.5;
    const py = g.y + Math.sin(mid) * (g.r + g.R) * 0.5;
    const reach = g.R * 2 + 10;
    for (let y = Math.floor(py + p.dy - reach); y <= py + p.dy + reach; y++)
      for (let x = Math.floor(px + p.dx - reach); x <= px + p.dx + reach; x++) {
        if (!c.inside(x, y)) continue;
        // Back into the ring's frame: undo the move, then the turn about the piece's middle.
        const [sx, sy] = turn(x - p.dx, y - p.dy, px, py, -p.rot);
        const d = Math.hypot(sx - g.x, sy - g.y);
        if (d > g.R + 7 || d < g.r - 3) continue;
        // Ragged break: the cut wanders a few degrees with the radius, less on small pieces.
        const jag = Math.min(3, span(p.a0, p.a1) * 0.2) * (Math.sin(d * 0.9 + p.a0) + 0.6 * Math.sin(d * 2.3 + p.a1));
        const end = within(deg(sx - g.x, sy - g.y) + jag, p.a0, p.a1);
        if (end < 0) continue;
        const col = stoneAt(g, look, glyphs, sx, sy, end, true);
        if (col) c.set(x, y, col);
      }
  }
  // Drop stray pixels the turned pieces leave along their edges.
  const n4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) if (c.get(x, y)[3] && n4.filter(([i, j]) => c.get(x + i, y + j)[3]).length < 2) c.set(x, y, NONE);
  dst.blit(c, 0, 0);
}

/** Clear a run of the ring that `paintRing` drew (for gaps). */
export function clearRun(c: Canvas, g: RingGeo, a0: number, a1: number) {
  for (let y = g.y - g.R - 8; y <= g.y + g.R + 8; y++)
    for (let x = g.x - g.R - 8; x <= g.x + g.R + 8; x++) {
      const d = Math.hypot(x - g.x, y - g.y);
      if (d > g.R + 7 || d < g.r - 3) continue;
      if (within(deg(x - g.x, y - g.y), a0, a1) >= 0) c.set(x, y, NONE);
    }
}
