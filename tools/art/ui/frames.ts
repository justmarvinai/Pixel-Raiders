/**
 * 9-slice UI frames, drawn at 1x. The UI shows them at 3x via border-image.
 * Light comes from the top-left on every frame.
 */
import { Canvas, hex, mix, CLEAR, type RGBA } from '../lib/canvas.ts';
import { PAL } from './palette.ts';

export interface FrameDef {
  name: string;
  canvas: Canvas;
  /** uniform inset or [top, right, bottom, left], in source pixels */
  slice: number | [number, number, number, number];
}

type Side = 'tl' | 'br' | 'mid';
type Ring = string | { tl: string; br: string; mid?: string };

interface Metric {
  /** distance from the outer edge in pixels; negative = outside the shape */
  d: number;
  side: Side;
}

/** Distance to the edge of a rectangle with diagonal cut corners. */
function metric(x: number, y: number, w: number, h: number, chamfer: number): Metric {
  const dl = x;
  const dt = y;
  const dr = w - 1 - x;
  const db = h - 1 - y;
  const dTL = dl + dt - chamfer;
  const dTR = dr + dt - chamfer;
  const dBL = dl + db - chamfer;
  const dBR = dr + db - chamfer;
  const edge = Math.min(dl, dt, dr, db);
  const d = Math.min(edge, dTL, dTR, dBL, dBR);
  let side: Side;
  if (d < edge) side = d === dTL ? 'tl' : d === dBR ? 'br' : 'mid';
  else side = d === dt || d === dl ? 'tl' : 'br';
  return { d, side };
}

interface RingFrameOpts {
  w: number;
  h: number;
  chamfer?: number;
  rings: Ring[];
  fill: string | ((x: number, y: number, m: Metric) => RGBA);
}

/** Concentric bevelled rings around a filled centre. */
function ringFrame(o: RingFrameOpts): Canvas {
  const c = new Canvas(o.w, o.h);
  for (let y = 0; y < o.h; y++)
    for (let x = 0; x < o.w; x++) {
      const m = metric(x, y, o.w, o.h, o.chamfer ?? 0);
      if (m.d < 0) continue;
      if (m.d < o.rings.length) {
        const r = o.rings[m.d];
        c.set(x, y, hex(typeof r === 'string' ? r : m.side === 'mid' ? (r.mid ?? r.br) : r[m.side]));
      } else {
        c.set(x, y, typeof o.fill === 'string' ? hex(o.fill) : o.fill(x, y, m));
      }
    }
  return c;
}

/** Re-apply transparency and the outer outline after decorations were stamped. */
function recut(c: Canvas, chamfer: number, outline = PAL.K) {
  for (let y = 0; y < c.h; y++)
    for (let x = 0; x < c.w; x++) {
      const m = metric(x, y, c.w, c.h, chamfer);
      if (m.d < 0) c.set(x, y, CLEAR);
      else if (m.d === 0) c.set(x, y, hex(outline));
    }
}

/** A small bevelled metal plate with a gem, used as corner flair. */
function stud(c: Canvas, x: number, y: number, size: number, metal: [string, string, string], gem?: [string, string]) {
  c.rect(x - 1, y - 1, size + 2, size + 2, hex(PAL.K));
  c.rect(x, y, size, size, hex(metal[1]));
  c.rect(x, y, size, 1, hex(metal[2]));
  c.rect(x, y, 1, size, hex(metal[2]));
  c.rect(x, y + size - 1, size, 1, hex(metal[0]));
  c.rect(x + size - 1, y, 1, size, hex(metal[0]));
  c.set(x + size - 1, y, hex(metal[1]));
  c.set(x, y + size - 1, hex(metal[1]));
  if (gem) {
    const g = Math.floor(size / 2);
    c.rect(x + g - 1, y + g - 1, 3, 3, hex(PAL.K));
    c.set(x + g, y + g, hex(gem[0]));
    if (size >= 7) {
      c.rect(x + g - 1, y + g - 1, 3, 3, hex(gem[1]));
      c.set(x + g - 1, y + g - 1, hex(gem[0]));
      c.frame(x + g - 2, y + g - 2, 5, 5, hex(PAL.K));
    }
  }
}

const GOLD: [string, string, string] = [PAL.a, PAL.b, PAL.c];

// ------------------------------------------------------------------ panels

function panel(): FrameDef {
  const w = 34;
  const h = 34;
  const chamfer = 3;
  const c = ringFrame({
    w,
    h,
    chamfer,
    rings: [
      PAL.K,
      { tl: PAL.e, br: PAL.a, mid: PAL.c },
      { tl: PAL.c, br: PAL.b, mid: PAL.b },
      { tl: PAL.a, br: PAL.A, mid: PAL.a },
      PAL.K,
      { tl: '#0d1022', br: PAL.m, mid: PAL.n },
    ],
    fill: PAL.n,
  });
  // corner plates with a gem, overlapping the gold band
  const s = 7;
  for (const [x, y] of [
    [2, 2],
    [w - 2 - s, 2],
    [2, h - 2 - s],
    [w - 2 - s, h - 2 - s],
  ])
    stud(c, x, y, s, GOLD, ['#c9f8ff', PAL.z]);
  // a notch of ink where the band leaves each plate, so the plate reads as riveted on
  recut(c, chamfer);
  return { name: 'panel', canvas: c, slice: 11 };
}

function panelPlain(): FrameDef {
  const c = ringFrame({
    w: 16,
    h: 16,
    chamfer: 1,
    rings: [PAL.K, { tl: PAL.b, br: PAL.a, mid: PAL.a }, PAL.K, { tl: '#0f1226', br: PAL.m, mid: PAL.n }],
    fill: PAL.n,
  });
  return { name: 'panel_plain', canvas: c, slice: 5 };
}

function inset(): FrameDef {
  const c = ringFrame({
    w: 12,
    h: 12,
    chamfer: 1,
    rings: [{ tl: '#070812', br: PAL.M, mid: PAL.m }, { tl: '#080a16', br: '#0c0f20', mid: '#0a0c1a' }],
    fill: '#0f1228',
  });
  return { name: 'inset', canvas: c, slice: 4 };
}

function tooltip(): FrameDef {
  const c = ringFrame({
    w: 12,
    h: 12,
    chamfer: 1,
    rings: [PAL.K, { tl: PAL.c, br: PAL.a, mid: PAL.b }, PAL.K],
    fill: '#10132a',
  });
  return { name: 'tooltip', canvas: c, slice: 4 };
}

function bar(): FrameDef {
  const c = ringFrame({
    w: 9,
    h: 9,
    chamfer: 1,
    rings: [PAL.K, { tl: '#05060d', br: PAL.M, mid: PAL.m }],
    fill: '#0d1022',
  });
  return { name: 'bar', canvas: c, slice: 3 };
}

// ----------------------------------------------------------------- buttons

interface ButtonRamp {
  lip: string;
  dark: string;
  mid: string;
  light: string;
  hi: string;
}

const BUTTONS: Record<string, ButtonRamp> = {
  button: { lip: PAL.A, dark: PAL.a, mid: PAL.b, light: PAL.c, hi: PAL.e },
  button_blue: { lip: '#102a5c', dark: '#1f4f9e', mid: '#2f7fd6', light: '#4fb3ff', hi: '#b8e4ff' },
  button_red: { lip: '#4a0f1a', dark: '#7a1c2a', mid: '#c0343c', light: '#e5484d', hi: '#ff9a8f' },
};

const DISABLED: ButtonRamp = { lip: '#1a1d2e', dark: '#2a2e45', mid: '#3d425e', light: '#4d5372', hi: '#5f6688' };

/**
 * Raised button with a 2px lip. Pressed: the face drops 1px onto the lip.
 * Slice is [5, 5, 6, 5] for every state so states can be swapped freely.
 */
function button(name: string, r: ButtonRamp, state: 'idle' | 'hover' | 'down'): FrameDef {
  const w = 18;
  const h = 18;
  const c = new Canvas(w, h);
  const K = hex(PAL.K);
  const top = state === 'down' ? 1 : 0;
  const lip = state === 'down' ? 1 : 2;
  const faceBottom = h - 2 - lip; // last face row
  const fill = hex(state === 'hover' ? mixHex(r.mid, r.light, 0.55) : state === 'down' ? mixHex(r.mid, r.dark, 0.25) : r.mid);

  // silhouette
  c.rect(1, top, w - 2, 1, K);
  c.rect(1, h - 1, w - 2, 1, K);
  c.rect(0, top + 1, 1, h - 2 - top, K);
  c.rect(w - 1, top + 1, 1, h - 2 - top, K);
  // face
  c.rect(1, top + 1, w - 2, faceBottom - top, fill);
  if (state === 'down') {
    c.rect(1, top + 1, w - 2, 1, hex(r.dark)); // inner shadow from the top
    c.rect(1, top + 2, 1, faceBottom - top - 1, hex(r.dark));
    c.rect(2, top + 2, w - 3, 1, mix(hex(r.dark), hex(r.mid), 0.5));
    c.rect(w - 2, top + 2, 1, faceBottom - top - 1, hex(r.light));
    c.rect(2, faceBottom, w - 4, 1, hex(r.light));
  } else {
    c.rect(1, top + 1, w - 2, 1, hex(r.hi));
    c.rect(1, top + 2, 1, faceBottom - top - 1, hex(state === 'hover' ? r.hi : r.light));
    c.rect(2, top + 2, w - 4, 1, hex(state === 'hover' ? r.hi : r.light));
    c.rect(w - 2, top + 2, 1, faceBottom - top - 1, hex(r.dark));
    c.rect(2, faceBottom, w - 3, 1, hex(r.dark));
    c.set(w - 2, top + 1, hex(r.light));
    c.set(1, faceBottom, hex(r.mid));
  }
  // lip
  c.rect(1, faceBottom + 1, w - 2, lip, hex(r.lip));
  if (lip === 2) c.rect(1, faceBottom + 1, w - 2, 1, mix(hex(r.lip), hex(r.dark), 0.55));
  return { name, canvas: c, slice: [5, 5, 6, 5] };
}

function buttons(): FrameDef[] {
  const out: FrameDef[] = [];
  for (const [name, r] of Object.entries(BUTTONS)) {
    out.push(button(name, r, 'idle'), button(`${name}_hover`, r, 'hover'), button(`${name}_down`, r, 'down'));
  }
  out.push(button('button_disabled', DISABLED, 'idle'));
  return out;
}

// -------------------------------------------------------------------- tabs

function tab(active: boolean): FrameDef {
  const w = 16;
  const h = 16;
  const c = ringFrame({
    w,
    h,
    chamfer: 1,
    rings: active
      ? [PAL.K, { tl: '#5a6cc0', br: '#1f2750', mid: '#34407a' }]
      : [PAL.K, { tl: '#2a3160', br: '#0d1022', mid: '#161a36' }],
    fill: active ? '#2f3a72' : '#171b38',
  });
  if (active) {
    c.rect(1, 1, 1, h - 2, hex(PAL.e));
    c.rect(2, 1, 1, h - 2, hex(PAL.c));
    c.rect(3, 1, 1, h - 2, hex(PAL.b));
    c.rect(4, 1, 1, h - 2, hex(PAL.K));
    c.set(1, 1, hex(PAL.c));
    c.set(1, h - 2, hex(PAL.b));
    c.set(2, h - 2, hex(PAL.b));
    c.set(3, h - 2, hex(PAL.a));
  } else {
    c.rect(1, 1, 1, h - 2, hex('#3a4272'));
    c.rect(2, 1, 1, h - 2, hex('#0d1022'));
  }
  recut(c, 1);
  return { name: active ? 'tab_active' : 'tab', canvas: c, slice: [3, 3, 3, 6] };
}

// ------------------------------------------------------------------- cards

const RARITY: Record<string, { dark: string; mid: string; light: string; glow: string }> = {
  common: { dark: '#4a5060', mid: '#9aa3b2', light: '#d5dbe6', glow: '#3a4058' },
  rare: { dark: '#1f4f9e', mid: '#4f9dff', light: '#b8e4ff', glow: '#1f4f9e' },
  epic: { dark: '#5a2ea0', mid: '#b266ff', light: '#e0c2ff', glow: '#5a2ea0' },
  legendary: { dark: '#a06a10', mid: '#ffc640', light: '#fff0b0', glow: '#a06a10' },
};

function card(rarity: string): FrameDef {
  const r = RARITY[rarity];
  const w = 26;
  const h = 26;
  const chamfer = 2;
  const deep = hex('#10132a');
  const c = ringFrame({
    w,
    h,
    chamfer,
    rings: [
      PAL.K,
      { tl: r.light, br: r.mid, mid: r.mid },
      { tl: r.mid, br: r.dark, mid: r.dark },
      PAL.K,
      { tl: '#070812', br: mixHex(r.glow, '#10132a', 0.35), mid: '#0c0f20' },
    ],
    // a faint rarity glow rising from the bottom inner edge
    fill: (_x, y) => {
      const fromBottom = h - 1 - y;
      if (fromBottom === 5) return mix(deep, hex(r.glow), 0.4);
      if (fromBottom === 6) return mix(deep, hex(r.glow), 0.18);
      return deep;
    },
  });
  if (rarity === 'legendary') {
    const s = 5;
    for (const [x, y] of [
      [1, 1],
      [w - 1 - s, 1],
      [1, h - 1 - s],
      [w - 1 - s, h - 1 - s],
    ])
      stud(c, x, y, s, ['#a06a10', '#ffc640', '#fff0b0'], ['#ff6b3d', '#ff6b3d']);
    recut(c, chamfer);
  } else if (rarity === 'epic') {
    // a single bright pip at each corner
    for (const [x, y] of [
      [3, 3],
      [w - 4, 3],
      [3, h - 4],
      [w - 4, h - 4],
    ]) {
      c.set(x, y, hex(r.light));
    }
  }
  return { name: `card_${rarity}`, canvas: c, slice: 8 };
}

function mixHex(a: string, b: string, t: number) {
  const m = mix(hex(a), hex(b), t);
  return '#' + [m[0], m[1], m[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
}

// ------------------------------------------------------------------ banner

/**
 * Stage-title plaque with pointed ends. Fixed height (22px source); only the
 * middle stretches horizontally: slice [0, 17, 0, 17].
 */
function banner(): FrameDef {
  const w = 50;
  const h = 22;
  const chamfer = 10;
  const c = ringFrame({
    w,
    h,
    chamfer,
    rings: [
      PAL.K,
      { tl: PAL.e, br: PAL.a, mid: PAL.c },
      { tl: PAL.c, br: PAL.b, mid: PAL.b },
      { tl: PAL.a, br: PAL.A, mid: PAL.a },
      PAL.K,
      { tl: '#0d1022', br: PAL.m, mid: PAL.n },
    ],
    fill: PAL.n,
  });
  const gem = ['..KK..', '.KizK.', 'KiWzzK', 'KzzzZK', '.KzZK.', '..KK..'];
  c.stamp(gem, PAL, 9, 8);
  c.stamp(gem, PAL, w - 15, 8);
  return { name: 'banner', canvas: c, slice: [0, 17, 0, 17] };
}

export function buildFrames(): FrameDef[] {
  return [
    panel(),
    panelPlain(),
    inset(),
    ...buttons(),
    tab(false),
    tab(true),
    card('common'),
    card('rare'),
    card('epic'),
    card('legendary'),
    bar(),
    tooltip(),
    banner(),
  ];
}

/** Stretch a 9-slice frame to a target size (edges and centre stretched, like border-image). */
export function nineSlice(f: FrameDef, w: number, h: number): Canvas {
  const [t, r, b, l] = typeof f.slice === 'number' ? [f.slice, f.slice, f.slice, f.slice] : f.slice;
  const src = f.canvas;
  const out = new Canvas(w, h);
  const mapAxis = (v: number, size: number, srcSize: number, a: number, z: number) => {
    if (v < a) return v;
    if (v >= size - z) return srcSize - (size - v);
    const inner = srcSize - a - z;
    return a + Math.min(inner - 1, Math.floor(((v - a) / Math.max(1, size - a - z)) * inner));
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) out.set(x, y, src.get(mapAxis(x, w, src.w, l, r), mapAxis(y, h, src.h, t, b)));
  return out;
}
