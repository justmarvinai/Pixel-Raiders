/**
 * Shared palette for the UI kit. One character = one colour, so icons can be
 * written as ASCII rows. Colours follow docs/ART_DIRECTION.md.
 */
import { Canvas, hex, type RGBA } from '../lib/canvas.ts';

export const PAL: Record<string, string> = {
  // ink + neutrals
  K: '#0b0d1a', // outline ink
  N: '#12152b', // deep navy
  n: '#1b2040', // panel
  m: '#262d57', // panel light
  M: '#34407a', // panel lighter
  W: '#ffffff',
  w: '#f4e9d0', // parchment
  p: '#b9b2a0', // dim parchment
  q: '#7d7868', // dark parchment
  // gold trim ramp (dark -> light)
  A: '#4a2a10',
  a: '#7a4a1a',
  b: '#c8892a',
  c: '#f2c14e',
  e: '#fff0b0',
  // red
  R: '#7a1c2a',
  T: '#b0303a',
  r: '#e5484d',
  s: '#ff9a8f',
  // green
  G: '#1d6e3f',
  g: '#3ecf6e',
  h: '#a6f5b5',
  // blue
  U: '#1f4f9e',
  u: '#4fb3ff',
  v: '#b8e4ff',
  // purple
  V: '#5a2ea0',
  x: '#b266ff',
  y: '#e0c2ff',
  // cyan
  Z: '#1a7f9a',
  z: '#4fe0ff',
  i: '#c9f8ff',
  // orange (fire)
  O: '#b03a14',
  o: '#ff6b3d',
  j: '#ffb48a',
  // yellow (storm)
  Y: '#b8860b',
  l: '#ffe14f',
  L: '#fff7b0',
  // steel
  D: '#3a4058',
  f: '#9aa3b2',
  F: '#d5dbe6',
  // wood / leather
  B: '#4a2c16',
  t: '#8a5a2b',
  d: '#c08a52',
};

export const C = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, hex(v)])) as Record<string, RGBA>;

export interface Art {
  name: string;
  rows: string[];
  pal?: Record<string, string>;
}

/** Declare an ASCII icon. Rows are checked against the expected size. */
export function art(name: string, w: number, h: number, src: string, pal?: Record<string, string>): Art {
  const rows = src
    .split('\n')
    .map((r) => r.trim())
    .filter((r) => r.length > 0);
  if (rows.length !== h) throw new Error(`${name}: ${rows.length} rows, expected ${h}`);
  rows.forEach((r, i) => {
    if (r.length !== w) throw new Error(`${name}: row ${i} is ${r.length} wide, expected ${w}: "${r}"`);
  });
  return { name, rows, pal };
}

export function render(a: Art, extra?: Record<string, string>): Canvas {
  const c = new Canvas(a.rows[0].length, a.rows.length);
  c.stamp(a.rows, { ...PAL, ...a.pal, ...extra });
  return c;
}

/** Re-colour an art with digits 1..4 (dark -> light) mapped to a ramp. */
export function ramped(a: Art, name: string, ramp4: [string, string, string, string], extra?: Record<string, string>): Art {
  return { name, rows: a.rows, pal: { ...a.pal, '1': ramp4[0], '2': ramp4[1], '3': ramp4[2], '4': ramp4[3], ...extra } };
}

export const RAMPS = {
  gold: [PAL.a, PAL.b, PAL.c, PAL.e],
  red: [PAL.R, PAL.T, PAL.r, PAL.s],
  green: ['#134a2b', PAL.G, PAL.g, PAL.h],
  blue: ['#16336b', PAL.U, PAL.u, PAL.v],
  purple: ['#3a1c70', PAL.V, PAL.x, PAL.y],
  cyan: ['#0f5068', PAL.Z, PAL.z, PAL.i],
  orange: ['#742008', PAL.O, PAL.o, PAL.j],
  yellow: ['#7a5a06', PAL.Y, PAL.l, PAL.L],
  steel: ['#23283a', PAL.D, PAL.f, PAL.F],
  wood: ['#2e1a0c', PAL.B, PAL.t, PAL.d],
} satisfies Record<string, [string, string, string, string]>;
