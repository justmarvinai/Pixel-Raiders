/**
 * 9-slice UI frames, drawn at 1x. The UI shows them at 3x via border-image.
 *
 * Style "Glass and Ember": smoked-glass slabs with almost no chrome. Structure comes
 * from thin luminous lines: cool corner brackets on windows, a lit top edge on cards in
 * the rarity colour, outlined buttons with two cut corners. Ember orange is kept for
 * what the player acts on: the main button, the open menu row, the current selection.
 * Windows and HUD boxes are translucent so the battlefield shows through.
 *
 * Frames by role:
 *   panel, panel_plain    windows and boxes inside them
 *   hud                   boxes that float on the battlefield
 *   inset, well, chip     sunken fields; grouping corners; currency readouts
 *   rail, tray, topbar    the side menu, hero bar and top bar
 *   button*, tab*         buttons (ember, blue, red); menu rows
 *   card_<rarity>         champion cards
 *   bar, tooltip, banner  bars, tooltips, title strips
 */
import { Canvas, hex, CLEAR } from '../lib/canvas.ts';

export interface FrameDef {
  name: string;
  canvas: Canvas;
  /** uniform inset or [top, right, bottom, left], in source pixels */
  slice: number | [number, number, number, number];
}

const P = {
  void: '#05070c',
  slab: '#0b0e16',
  slab2: '#121621',
  line: '#2a3245',
  lineHi: '#465170',
  // glass light: the structural lines
  cy: '#7fe3ff',
  cyHi: '#e2fbff',
  cyDim: '#3b8fae',
  cyDeep: '#12384a',
  // ember: actions and the current selection
  em: '#ff9438',
  emHi: '#ffe0b0',
  emDim: '#c4581c',
  emDeep: '#4d200d',
  chrome: '#090a0f',
};

/** How see-through the glass is (0-255). */
const GLASS = { window: 226, hud: 168, tip: 236 };

const frame = (name: string, canvas: Canvas, slice: FrameDef['slice']): FrameDef => ({ name, canvas, slice });

const hline = (c: Canvas, x0: number, x1: number, y: number, color: string, alpha = 255) => c.rect(x0, y, x1 - x0 + 1, 1, hex(color, alpha));
const vline = (c: Canvas, x: number, y0: number, y1: number, color: string, alpha = 255) => c.rect(x, y0, 1, y1 - y0 + 1, hex(color, alpha));

/** Run `draw` once per corner with coordinates mapped so (0,0) is that corner and +x/+y point inward. */
function corners(c: Canvas, draw: (set: (x: number, y: number, color: string) => void) => void) {
  const { w, h } = c;
  draw((x, y, color) => c.set(x, y, hex(color)));
  draw((x, y, color) => c.set(w - 1 - x, y, hex(color)));
  draw((x, y, color) => c.set(x, h - 1 - y, hex(color)));
  draw((x, y, color) => c.set(w - 1 - x, h - 1 - y, hex(color)));
}

/** Luminous L-brackets on all four corners: bright at the corner, dimming along the arm. */
function brackets(c: Canvas, arm: number, tone: { hi: string; mid: string; dim: string }, echo?: string) {
  corners(c, (set) => {
    for (let i = 0; i < arm; i++) {
      const col = i < arm - 2 ? tone.mid : tone.dim;
      set(i, 0, col);
      set(0, i, col);
    }
    set(0, 0, tone.hi);
    if (echo)
      for (let i = 2; i < arm - 1; i++) {
        set(i, 2, echo);
        set(2, i, echo);
      }
  });
}

const CYAN = { hi: P.cyHi, mid: P.cy, dim: P.cyDim };

/** A flat slab with an optional 1px outline. */
function slab(w: number, h: number, fill: string, outline: string, alpha = 255): Canvas {
  const c = new Canvas(w, h);
  c.rect(0, 0, w, h, hex(fill, alpha));
  if (outline) c.frame(0, 0, w, h, hex(outline));
  return c;
}

/** A shape with the top-left and bottom-right corners cut: distance to its edge, negative outside. */
function cutDistance(x: number, y: number, w: number, h: number, cut: number) {
  return Math.min(x, y, w - 1 - x, h - 1 - y, x + y - cut, w - 1 - x + (h - 1 - y) - cut);
}

// ------------------------------------------------------------------ windows

function panel(): FrameDef {
  const c = slab(34, 34, P.slab, P.line, GLASS.window);
  // a faint light line under the top edge: the sheen of a glass pane
  hline(c, 10, 23, 1, P.lineHi, 150);
  brackets(c, 9, CYAN, P.cyDeep);
  return frame('panel', c, 11);
}

function panelPlain(): FrameDef {
  const c = slab(16, 16, P.slab, P.line, GLASS.window);
  brackets(c, 4, CYAN);
  return frame('panel_plain', c, 5);
}

/** Floating HUD box: translucent, no outline, dim brackets. */
function hud(): FrameDef {
  const c = slab(16, 16, P.void, '', GLASS.hud);
  brackets(c, 4, { hi: P.cy, mid: P.cyDim, dim: P.cyDim });
  return frame('hud', c, 5);
}

/** Tooltip: bright bracket top-left, dim one bottom-right. */
function tooltip(): FrameDef {
  const c = slab(12, 12, P.slab, P.lineHi, GLASS.tip);
  for (let i = 0; i < 4; i++) {
    c.set(i, 0, hex(P.cy));
    c.set(0, i, hex(P.cy));
    c.set(11 - i, 11, hex(P.cyDim));
    c.set(11, 11 - i, hex(P.cyDim));
  }
  c.set(0, 0, hex(P.cyHi));
  return frame('tooltip', c, 4);
}

function inset(): FrameDef {
  return frame('inset', slab(12, 12, P.void, P.line, 200), 4);
}

/** Currency readout: a slab with a lit left edge and one cut corner. */
function chip(): FrameDef {
  const c = slab(12, 12, P.slab2, '');
  vline(c, 0, 0, 11, P.cyDim);
  c.set(0, 0, hex(P.cy));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) c.set(11 - j, 11 - i, CLEAR);
  return frame('chip', c, 4);
}

/** Grouping without a box: four dim corner ticks. */
function well(): FrameDef {
  const c = new Canvas(12, 12);
  brackets(c, 3, { hi: P.lineHi, mid: P.lineHi, dim: P.lineHi });
  return frame('well', c, 4);
}

function bar(): FrameDef {
  return frame('bar', slab(9, 9, P.void, P.lineHi), 3);
}

// ------------------------------------------------------------------- chrome

function topbar(): FrameDef {
  const c = new Canvas(16, 16).fill(hex(P.chrome));
  hline(c, 0, 15, 15, P.line);
  return frame('topbar', c, 5);
}

function rail(): FrameDef {
  const c = new Canvas(34, 34).fill(hex(P.chrome));
  vline(c, 33, 0, 33, P.line);
  return frame('rail', c, 11);
}

function tray(): FrameDef {
  const c = new Canvas(34, 34).fill(hex(P.chrome));
  hline(c, 0, 33, 0, P.line);
  return frame('tray', c, 11);
}

/** Menu rows have no box. The open row gets an ember bar and a glow that fades to the right. */
function tab(active: boolean): FrameDef {
  const w = 16;
  const h = 16;
  const c = new Canvas(w, h);
  if (active) {
    const alpha = [215, 215, 215, 180, 150, 120, 92, 66, 44, 26, 12, 0, 0];
    for (let x = 3; x < w; x++) vline(c, x, 0, h - 1, P.emDeep, alpha[x - 3]);
    vline(c, 0, 0, h - 1, P.emHi);
    vline(c, 1, 0, h - 1, P.em);
    vline(c, 2, 0, h - 1, P.emDim);
  }
  return frame(active ? 'tab_active' : 'tab', c, [3, 3, 3, 6]);
}

// ------------------------------------------------------------------ buttons

interface Tone {
  line: string;
  lineHi: string;
  deep: string;
  fill: string;
}

const BUTTONS: Record<string, Tone> = {
  button: { line: P.emDim, lineHi: P.em, deep: P.emDeep, fill: P.em },
  button_blue: { line: P.cyDim, lineHi: P.cy, deep: P.cyDeep, fill: P.cy },
  button_red: { line: '#b33a4a', lineHi: '#ff5d6c', deep: '#47141d', fill: '#ff5d6c' },
};

/**
 * Outlined slab with the top-left and bottom-right corners cut.
 * Idle: dark with a dim outline. Hover: lit outline, tinted fill. Down: solid light.
 */
function button(name: string, t: Tone | null, state: 'idle' | 'hover' | 'down'): FrameDef {
  const w = 18;
  const h = 18;
  const cut = 3;
  const c = new Canvas(w, h);
  const line = !t ? P.line : state === 'idle' ? t.line : t.lineHi;
  const fill = !t ? P.slab : state === 'idle' ? P.slab2 : state === 'hover' ? t.deep : t.fill;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const d = cutDistance(x, y, w, h, cut);
      if (d < 0) continue;
      // when pressed, a darker rim inside the light face keeps the shape readable
      c.set(x, y, hex(d === 0 ? line : t && state === 'down' && d === 1 ? t.line : fill));
    }
  if (t && state !== 'down') {
    // light nodes where the cuts start
    c.set(cut, 0, hex(t.lineHi));
    c.set(0, cut, hex(t.lineHi));
    c.set(w - 1 - cut, h - 1, hex(t.lineHi));
    c.set(w - 1, h - 1 - cut, hex(t.lineHi));
  }
  return frame(name, c, [5, 5, 6, 5]);
}

function buttons(): FrameDef[] {
  const out: FrameDef[] = [];
  for (const [name, t] of Object.entries(BUTTONS)) out.push(button(name, t, 'idle'), button(`${name}_hover`, t, 'hover'), button(`${name}_down`, t, 'down'));
  out.push(button('button_disabled', null, 'idle'));
  return out;
}

// -------------------------------------------------------------------- cards

const RARITY: Record<string, { deep: string; mid: string; hi: string }> = {
  common: { deep: '#232836', mid: '#8a94a8', hi: '#c9d0dc' },
  rare: { deep: '#0f3158', mid: '#4aa8ff', hi: '#c4e3ff' },
  epic: { deep: '#33205f', mid: '#b377ff', hi: '#e6d4ff' },
  legendary: { deep: '#5c400f', mid: '#ffc857', hi: '#fff1c2' },
};

/**
 * A slab lit along the top in the rarity colour, corners cut top-left and bottom-right.
 * Epic also lights the bottom-right cut; legendary lights the whole left edge too.
 */
function card(rarity: string): FrameDef {
  const r = RARITY[rarity];
  const w = 26;
  const h = 26;
  const cut = 4;
  const c = new Canvas(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const d = cutDistance(x, y, w, h, cut);
      if (d < 0) continue;
      const dTL = x + y - cut;
      let col = d === 0 ? P.line : P.slab2;
      if (y <= 1 || (dTL <= 1 && y <= cut + 1)) col = r.mid;
      else if (y === 2 || (dTL === 2 && y <= cut + 2)) col = r.deep;
      c.set(x, y, hex(col));
    }
  c.set(w - 1, 0, hex(r.hi));
  c.set(w - 1, 1, hex(r.hi));
  if (rarity === 'epic' || rarity === 'legendary') {
    for (let i = 0; i <= cut; i++) c.set(w - 1 - i, h - 1 - cut + i, hex(r.mid));
    for (let i = 1; i <= 4; i++) {
      c.set(w - 1 - cut - i, h - 1, hex(i > 2 ? r.deep : r.mid));
      c.set(w - 1, h - 1 - cut - i, hex(i > 2 ? r.deep : r.mid));
    }
  }
  if (rarity === 'legendary') {
    vline(c, 0, cut, h - 1, r.mid);
    vline(c, 1, cut + 1, h - 2, r.deep);
    c.set(0, h - 1, hex(r.hi));
    hline(c, 1, 4, h - 1, r.mid);
    hline(c, 5, 7, h - 1, r.deep);
  }
  return frame(`card_${rarity}`, c, 8);
}

// ------------------------------------------------------------------- banner

/**
 * Title strip: no plaque. A dark backing that fades out at both ends and a
 * cyan underline finished with a small diamond.
 */
function banner(): FrameDef {
  const w = 50;
  const h = 22;
  const c = new Canvas(w, h);
  const fade = (x: number) => {
    const e = Math.min(x, w - 1 - x);
    return e < 3 ? 0 : e < 6 ? 34 : e < 9 ? 68 : e < 12 ? 104 : e < 15 ? 136 : 164;
  };
  for (let x = 0; x < w; x++) vline(c, x, 1, 17, P.void, fade(x));
  for (let x = 6; x < w - 6; x++) {
    const e = Math.min(x, w - 1 - x);
    c.set(x, 19, hex(e < 11 ? P.cyDim : P.cy));
    if (e >= 11) c.set(x, 20, hex(P.cyDeep));
  }
  for (const cx of [3, w - 4]) {
    c.set(cx, 18, hex(P.cy));
    c.set(cx - 1, 19, hex(P.cy));
    c.set(cx, 19, hex(P.cyHi));
    c.set(cx + 1, 19, hex(P.cy));
    c.set(cx, 20, hex(P.cy));
  }
  return frame('banner', c, [0, 17, 0, 17]);
}

export function buildFrames(): FrameDef[] {
  return [
    panel(),
    panelPlain(),
    hud(),
    inset(),
    chip(),
    well(),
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
    topbar(),
    rail(),
    tray(),
  ];
}

/** Stretch a frame to w x h the way CSS border-image does (for review sheets). */
export function nineSlice(f: FrameDef, w: number, h: number): Canvas {
  const [t, r, b, l] = typeof f.slice === 'number' ? [f.slice, f.slice, f.slice, f.slice] : f.slice;
  const src = f.canvas;
  const out = new Canvas(w, h);
  const mapAxis = (v: number, size: number, srcSize: number, a: number, z: number) => {
    if (v < a) return v;
    if (v >= size - z) return srcSize - (size - v);
    const inner = srcSize - a - z;
    const span = Math.max(1, size - a - z);
    return a + Math.min(inner - 1, Math.floor(((v - a) / span) * inner));
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) out.set(x, y, src.get(mapAxis(x, w, src.w, l, r), mapAxis(y, h, src.h, t, b)));
  return out;
}
