/**
 * Skill Tree sockets. Every node kind gets white silhouettes the game tints in
 * CSS (a mask over a colour: one set of art for six branch colours and every
 * state) plus one overlay in real colours for the outline and the bevel:
 *
 *   tn_<kind>_core   the inside, behind the node's icon (mask)
 *   tn_<kind>_ring   the socket ring (mask)
 *   tn_<kind>_halo   a dithered halo around a learned notable or keystone (mask)
 *   tn_<kind>_edge   ink outline, light on the upper left, shade on the lower right
 *
 * Kinds: minor 22px, notable 28px, keystone 34px, root 40px.
 */
import { Canvas, hex, type RGBA } from '../lib/canvas.ts';
import type { AtlasEntry } from './atlas.ts';
import { PAL } from './palette.ts';

const WHITE: RGBA = [255, 255, 255, 255];
const INK = hex(PAL.K);
const LIGHT: RGBA = [255, 255, 255, 120];
const SHADE: RGBA = [0, 0, 0, 96];
const STUD = hex(PAL.c);
const STUD_LIT = hex(PAL.e);

interface Shape {
  size: number;
  /** Outer edge of the ring at an angle (radians, 0 = east, y down). */
  outer: (a: number) => number;
  /** Inner edge of the ring; the core is inside it, past a 1px ink line. */
  inner: number;
  /** Gold studs on the ring at these angles (degrees). */
  studs?: number[];
}

const SPIKES = (base: number, big: number, small: number) => (a: number) =>
  base + big * Math.max(0, Math.cos(4 * a)) ** 6 + small * Math.max(0, Math.cos(4 * a + Math.PI)) ** 6;

const SHAPES: Record<string, Shape> = {
  minor: { size: 22, outer: () => 10, inner: 8 },
  notable: { size: 28, outer: () => 13, inner: 10, studs: [0, 90, 180, 270] },
  keystone: { size: 34, outer: SPIKES(12.5, 4, 2.5), inner: 10 },
  root: { size: 40, outer: SPIKES(15, 4.5, 4.5), inner: 11 },
};

function build(kind: string, s: Shape): AtlasEntry[] {
  const core = new Canvas(s.size, s.size);
  const ring = new Canvas(s.size, s.size);
  const halo = new Canvas(s.size + 8, s.size + 8);
  const edge = new Canvas(s.size, s.size);
  const c = s.size / 2;
  for (let y = 0; y < s.size + 8; y++) {
    for (let x = 0; x < s.size + 8; x++) {
      // Halo: two dithered pixels beyond the outline, in a checker pattern.
      const hx = x + 0.5 - (c + 4);
      const hy = y + 0.5 - (c + 4);
      const hd = Math.hypot(hx, hy);
      const ho = s.outer(Math.atan2(hy, hx));
      if (hd >= ho + 1 && hd < ho + 3.5 && (x + y) % 2 === 0) halo.set(x, y, WHITE);
    }
  }
  for (let y = 0; y < s.size; y++) {
    for (let x = 0; x < s.size; x++) {
      const dx = x + 0.5 - c;
      const dy = y + 0.5 - c;
      const d = Math.hypot(dx, dy);
      const a = Math.atan2(dy, dx);
      const outer = s.outer(a);
      if (d >= outer + 1) continue;
      if (d >= outer) {
        edge.set(x, y, INK);
      } else if (d >= s.inner) {
        ring.set(x, y, WHITE);
        // Bevel: light from the upper left on the outer part of the ring, shade on the lower right.
        const facing = -(dx + dy) / Math.max(1, d) / Math.SQRT2;
        if (d >= outer - 1.5 && facing > 0.35) edge.set(x, y, LIGHT);
        else if (d < s.inner + 1 && facing < -0.35) edge.set(x, y, LIGHT);
        else if (facing < -0.55 && d >= outer - 1.5) edge.set(x, y, SHADE);
      } else if (d >= s.inner - 1) {
        edge.set(x, y, INK);
      } else {
        core.set(x, y, WHITE);
        // A little depth: the top of the inside sits in shade.
        if (dy < -(s.inner - 3.5)) edge.set(x, y, SHADE);
      }
    }
  }
  for (const deg of s.studs ?? []) {
    const r = (s.inner + s.outer(0)) / 2;
    const sx = Math.floor(c + Math.cos((deg * Math.PI) / 180) * r);
    const sy = Math.floor(c + Math.sin((deg * Math.PI) / 180) * r);
    for (const [ox, oy] of [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]]) edge.set(sx + ox, sy + oy, ox === 0 && oy <= 0 ? STUD_LIT : STUD);
    for (const [ox, oy] of [[0, -2], [-2, 0], [2, 0], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]]) edge.set(sx + ox, sy + oy, INK);
  }
  return [
    { name: `tn_${kind}_core`, canvas: core },
    { name: `tn_${kind}_ring`, canvas: ring },
    { name: `tn_${kind}_halo`, canvas: halo },
    { name: `tn_${kind}_edge`, canvas: edge },
  ];
}

export function buildTreeIcons(): AtlasEntry[] {
  return Object.entries(SHAPES).flatMap(([kind, s]) => build(kind, s));
}
