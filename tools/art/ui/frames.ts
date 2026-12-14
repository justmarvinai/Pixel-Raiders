/**
 * UI frames, drawn at 1x. The UI shows them at 3x via border-image.
 *
 * Style "Ember": forged iron. Plates are dark warm iron with a hammered face (sparse
 * dots), a lit top edge and, on the pieces that matter, a glowing ember line along the
 * bottom. Every edge that is not square is cut at one angle, 1 across for 3 down: the
 * blades (buttons, tabs, menu rows, the squad cards, title strips) lean right at that
 * angle; plates of any size have that cut on their top-left and bottom-right corners.
 * Ember orange is kept for what the player acts on: the main button, the current tab,
 * a menu row with something waiting in it.
 *
 * Two kinds of frame:
 *   plate   a 9-slice for boxes of any size (windows, tooltips, cards, wells)
 *   blade   a parallelogram for one fixed height; it stretches only sideways
 *           (slice [0, s, 0, s]), so the slant stays a clean 1:3 staircase
 *
 * Frames with a hammered face tile instead of stretching (`repeat`), so the dots keep
 * their size. The dots are scattered at random (seeded), so the tiles' seams never show.
 */
import { bayer, Canvas, hex, mix, Rng, type RGBA } from '../lib/canvas.ts';

export interface FrameDef {
  name: string;
  canvas: Canvas;
  /** uniform inset or [top, right, bottom, left], in source pixels */
  slice: number | [number, number, number, number];
  /** tile the edges and middle instead of stretching them (textured faces) */
  repeat?: boolean;
}

/** The Ember palette (docs/ART_DIRECTION.md). */
export const EMBER = {
  // iron, dark to light
  i0: '#110e0c',
  i1: '#1d1814',
  i2: '#2a221c',
  i3: '#3d3229',
  i4: '#5a4a3b',
  i5: '#7a6650',
  // ash: light text and light plates
  ash: '#eadfcb',
  ash2: '#cfc2a8',
  ash3: '#a8987f',
  // ember: what to press, what is current
  emDeep: '#4a1c0b',
  em2: '#9c3a12',
  em: '#f0712c',
  emL: '#ffb067',
  emHot: '#ff8a3d',
  // gold: rank, rewards
  gold: '#ffc44d',
  goldD: '#9a6a1c',
  // danger
  red0: '#3a0f0a',
  red1: '#5e1a12',
  red2: '#7a2418',
  red3: '#942c1d',
  red4: '#c4482e',
  red5: '#e0603f',
};
const E = EMBER;

/** Rows per pixel of slant: every cut edge has this angle. */
export const SLANT = 3;

type Inside = (x: number, y: number) => boolean;

interface Paint {
  face: string;
  /** hammered dots on the face */
  dots?: string;
  density?: number;
  /** 1px outline on the sides and top (and bottom, unless `bottom` is set) */
  outline?: string;
  /** the lit top edge (first row inside the outline, or the top row without one) */
  top?: string;
  /** a second, softer lit row under `top` */
  top2?: string;
  /** rows along the bottom edge, last row first (an ember line: [em, em2]) */
  bottom?: string[];
  /** rows along the left edge, outermost first */
  left?: string[];
  alpha?: number;
  seed?: number;
  /** blades: the lit and ember rows are whole rows of the frame, not the shape's edge */
  rows?: boolean;
}

/** Fill every pixel of a shape: outline, lit top, bottom rows, then a dotted face. */
function paint(w: number, h: number, inside: Inside, p: Paint): Canvas {
  const c = new Canvas(w, h);
  const rng = new Rng(p.seed ?? 7);
  const a = p.alpha ?? 255;
  const col = (s: string) => hex(s, a);
  const ins = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && inside(x, y);
  const run = (x: number, y: number, dx: number, dy: number) => {
    let n = 0;
    while (ins(x + dx * (n + 1), y + dy * (n + 1))) n++;
    return n;
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!ins(x, y)) continue;
      const up = p.rows ? y : run(x, y, 0, -1);
      const down = p.rows ? h - 1 - y : run(x, y, 0, 1);
      const left = run(x, y, -1, 0);
      const right = run(x, y, 1, 0);
      const o = p.outline ? 1 : 0;
      const dot = rng.float() < (p.density ?? 0.12);
      let s = dot && p.dots ? p.dots : p.face;
      if (p.left && left < p.left.length) s = p.left[left];
      if (p.top2 && up === o + 1) s = p.top2;
      if (p.top && up === o) s = p.top;
      if (p.bottom && down < p.bottom.length) s = p.bottom[down];
      if (p.outline && (up === 0 || left === 0 || right === 0 || (down === 0 && !p.bottom))) s = p.outline;
      c.set(x, y, col(s));
    }
  return c;
}

/** A parallelogram leaning right: top-left and bottom-right corners cut at the slant. */
const bladeShape =
  (w: number, h: number): Inside =>
  (x, y) => {
    const yc = y + 0.5;
    const d = h / SLANT;
    return x + 0.5 > d * (1 - yc / h) && x + 0.5 < w - d * (yc / h);
  };

/** A rectangle with its top-left and bottom-right corners cut at the slant, `cut` pixels across. */
const cutShape =
  (w: number, h: number, cut: number): Inside =>
  (x, y) => {
    const tl = x + 0.5 + (y + 0.5) / SLANT;
    const br = w - x - 0.5 + (h - y - 0.5) / SLANT;
    return tl > cut && br > cut;
  };

const plate = (name: string, w: number, h: number, cut: number, slice: FrameDef['slice'], p: Paint): FrameDef => ({
  name,
  canvas: paint(w, h, cutShape(w, h, cut), p),
  slice,
  repeat: true,
});

/** Side slice of a blade: the whole slant plus a column of face. */
export const bladeSide = (h: number) => Math.ceil(h / SLANT) + 1;

/** A blade frame for one height `h`; the middle is 8 columns of face, tiled sideways. */
function blade(name: string, h: number, p: Paint): FrameDef {
  const s = bladeSide(h);
  const w = 2 * s + 8;
  return { name, canvas: paint(w, h, bladeShape(w, h), { ...p, rows: true }), slice: [0, s, 0, s], repeat: true };
}

// ------------------------------------------------------------------ plates

/** Windows and menu panes: iron, a lit top edge, an ember line along the bottom. */
const panel = () => plate('panel', 34, 34, 3, 11, { face: E.i1, dots: E.i2, outline: E.i0, top: E.i4, top2: E.i3, bottom: [E.em, E.em2], alpha: 250 });

/** Boxes inside windows: raised iron, no ember. */
const panelPlain = () => plate('panel_plain', 16, 16, 2, 5, { face: E.i2, dots: E.i3, outline: E.i0, top: E.i4, bottom: [E.i0, '#1a1511'] });

/** Boxes that float on the battlefield. */
const hud = () => plate('hud', 16, 16, 2, 5, { face: E.i1, dots: E.i2, outline: E.i0, top: E.i4, top2: E.i3, bottom: [E.em, E.em2], alpha: 240 });

/** Tooltips: calm iron, a dim ember line. */
const tooltip = () => plate('tooltip', 13, 13, 2, 4, { face: '#211b17', dots: E.i2, outline: E.i0, top: E.i4, bottom: [E.em2, '#2c1a10'], density: 0.08 });

/** A sunken field: dark, shadowed at the top and left, lit along the bottom lip. */
function inset(): FrameDef {
  const w = 12;
  const h = 12;
  const c = new Canvas(w, h);
  c.rect(0, 0, w, h, hex('#0c0907', 225));
  c.rect(0, 0, w, 1, hex('#060403'));
  c.rect(0, 1, 1, h - 1, hex('#060403'));
  c.rect(1, h - 1, w - 1, 1, hex(E.i3));
  c.rect(w - 1, 1, 1, h - 2, hex('#1c1612'));
  return { name: 'inset', canvas: c, slice: 4 };
}

/** A small readout plate (a number with its icon). */
const chip = () => plate('chip', 12, 12, 1, 4, { face: E.i1, dots: E.i2, outline: E.i0, top: E.i3 });

/** Grouping without a box: four iron corner ticks. */
function well(): FrameDef {
  const c = new Canvas(12, 12);
  const t = hex(E.i4);
  for (const [x, y, dx, dy] of [
    [0, 0, 1, 1],
    [11, 0, -1, 1],
    [0, 11, 1, -1],
    [11, 11, -1, -1],
  ])
    for (let i = 0; i < 3; i++) {
      c.set(x + dx * i, y, t);
      c.set(x, y + dy * i, t);
    }
  return { name: 'well', canvas: c, slice: 4 };
}

/** The case of a long bar (the boss's health). */
function bar(): FrameDef {
  const c = new Canvas(9, 9);
  c.rect(0, 0, 9, 9, hex(E.i0));
  c.rect(1, 1, 7, 1, hex(E.i4));
  c.rect(1, 2, 1, 6, hex(E.i3));
  c.rect(7, 2, 1, 6, hex(E.i3));
  c.rect(1, 7, 7, 1, hex(E.i2));
  c.rect(2, 2, 5, 5, hex('#0a0806'));
  return { name: 'bar', canvas: c, slice: 3 };
}

/** Plain strips for the menu header and other full-width chrome. */
const topbar = () => plate('topbar', 16, 16, 0, 5, { face: E.i1, dots: E.i2, top: E.i3, bottom: [E.em, E.em2] });
const rail = () => plate('rail', 34, 34, 0, 11, { face: E.i1, dots: E.i2 });
const tray = () => plate('tray', 34, 34, 0, 11, { face: E.i1, dots: E.i2, top: E.i3 });

/** Square-ish icon buttons (close, settings): an iron plate that heats up under the pointer. */
function iconPlates(): FrameDef[] {
  const base: Paint = { face: E.i2, dots: E.i3, outline: E.i0, top: E.i4, bottom: [E.i0, '#1c1612'] };
  return [
    plate('plate', 18, 18, 2, [7, 4, 7, 4], base),
    plate('plate_hover', 18, 18, 2, [7, 4, 7, 4], { ...base, face: E.i3, dots: E.i4, top: E.i5, bottom: [E.em, E.em2] }),
    plate('plate_down', 18, 18, 2, [7, 4, 7, 4], { ...base, face: E.i1, dots: E.i2, top: E.i0, bottom: [E.em, E.em2] }),
    plate('plate_on', 18, 18, 2, [7, 4, 7, 4], { ...base, face: E.em, dots: '#e0662a', top: E.emL, bottom: [E.em2, E.em2] }),
  ];
}

// ------------------------------------------------------------------ blades

/** Button heights in art pixels: small, normal, large (48, 60 and 90 stage pixels). */
export const BUTTON_H = { s: 16, m: 20, l: 30 } as const;

/** Tones and states of the buttons. */
const TONES: Record<string, Record<'idle' | 'hover' | 'down', Paint>> = {
  // the main action: hot metal, dark text
  button: {
    idle: { face: E.em, dots: '#e0662a', top: E.emL, bottom: [E.em2, '#c24e1a'] },
    hover: { face: E.emHot, dots: '#f27a34', top: '#ffd0a0', top2: E.emL, bottom: [E.em2, '#d85a20'] },
    down: { face: '#d4581c', dots: '#c84f18', top: E.em2, bottom: [E.em, '#e0662a'] },
  },
  // everything else: iron that heats up under the pointer
  button_iron: {
    idle: { face: E.i2, dots: E.i3, top: E.i4, bottom: [E.i0, '#1c1612'] },
    hover: { face: E.i3, dots: E.i4, top: E.i5, bottom: [E.em, E.em2] },
    down: { face: E.i1, dots: E.i2, top: E.i0, bottom: [E.em, E.em2] },
  },
  // the irreversible: blood iron
  button_red: {
    idle: { face: E.red2, dots: E.red3, top: E.red4, bottom: [E.red0, E.red1] },
    hover: { face: E.red3, dots: '#a33422', top: E.red5, top2: E.red4, bottom: [E.red0, E.red2] },
    down: { face: E.red1, dots: E.red2, top: E.red0, bottom: [E.red3, E.red2] },
  },
};
const DISABLED: Paint = { face: E.i1, dots: E.i2, top: E.i2, bottom: [E.i0, E.i0] };

function buttons(): FrameDef[] {
  const out: FrameDef[] = [];
  for (const [size, h] of Object.entries(BUTTON_H)) {
    const sfx = size === 'm' ? '' : `_${size}`;
    for (const [tone, states] of Object.entries(TONES)) {
      out.push(blade(`${tone}${sfx}`, h, states.idle));
      out.push(blade(`${tone}${sfx}_hover`, h, states.hover));
      out.push(blade(`${tone}${sfx}_down`, h, states.down));
    }
    out.push(blade(`button_disabled${sfx}`, h, DISABLED));
  }
  return out;
}

/** Tabs inside menus (18 high): iron, the open one is an ember blade. */
function tabs(): FrameDef[] {
  return [
    blade('tab', 18, { face: E.i1, dots: E.i2, top: E.i3, bottom: [E.i0] }),
    blade('tab_hover', 18, { face: E.i2, dots: E.i3, top: E.i4, bottom: [E.em2] }),
    blade('tab_active', 18, { face: E.em, dots: '#e0662a', top: E.emL, bottom: [E.em2, '#c24e1a'] }),
  ];
}

/**
 * The side menu's blades (18 high): iron, an ember line when something waits inside,
 * hatched when locked. Their left end sits off the screen edge.
 */
function menuBlades(): FrameDef[] {
  const iron: Paint = { face: E.i1, dots: E.i2, top: E.i3, bottom: [E.i0] };
  const locked = blade('menu_locked', 18, { face: E.i1, top: E.i2, bottom: [E.i0] });
  // diagonal hatching across the face, at the blades' own slant
  for (let y = 1; y < 17; y++)
    for (let x = 0; x < locked.canvas.w; x++) if (locked.canvas.get(x, y)[3] && (x * SLANT + y) % 9 < 3) locked.canvas.set(x, y, hex(E.i2));
  return [
    blade('menu', 18, iron),
    blade('menu_hover', 18, { ...iron, face: E.i2, dots: E.i3, top: E.i4, bottom: [E.em, E.em2] }),
    blade('menu_badge', 18, { ...iron, top: E.i4, bottom: [E.em, E.em2] }),
    locked,
  ];
}

/** Title strips (22 high): a forged blade with an ember line, for menu and screen titles. */
const banner = () => blade('banner', 22, { face: E.i1, dots: E.i2, top: E.i4, top2: E.i3, bottom: [E.em, E.em2] });

/**
 * The battle screen's forged pieces: iron blades with an ember line (treasury,
 * commander, stage banner), the ash goal tag with its ember end, and the toggle.
 */
function hudBlades(): FrameDef[] {
  const iron: Paint = { face: E.i1, dots: E.i2, top: E.i4, top2: E.i3, bottom: [E.em, E.em2] };
  return [
    blade('iron_18', 18, iron),
    blade('iron_24', 24, iron),
    blade('iron_46', 46, iron),
    blade('goal_ash', 26, { face: E.ash, dots: '#e2d6c0', top: '#fff6e6', bottom: [E.ash3, E.ash2, E.ash2], density: 0.08 }),
    blade('goal_ember', 26, { face: E.em, dots: '#e0662a', top: E.emL, bottom: [E.em2, E.em2, '#c24e1a'] }),
    blade('tab_ash', 18, { face: E.ash, dots: '#e2d6c0', top: '#fff6e6', bottom: [E.ash3, E.ash2], density: 0.08 }),
    // the wave track in the stage banner and its ember fill (inset one pixel)
    blade('track_10', 10, { face: E.i2, outline: E.i0, top: E.i1 }),
    blade('fill_8', 8, { face: E.em2, top: E.emL, top2: E.em, bottom: ['#7a2c0e'] }),
    blade('fill_8_training', 8, { face: '#4a5a8a', top: '#a9b8ea', top2: '#6f86c9', bottom: ['#33406a'] }),
    blade('fill_8_boss', 8, { face: '#942c1d', top: '#e0603f', top2: '#c4482e', bottom: ['#5e1a12'] }),
  ];
}

/** Small fixed pieces (drawn whole: the slice is half the size). */
function pieces(): FrameDef[] {
  // the commander's level: an ember hex nut
  const nut = new Canvas(22, 22);
  const hexIn = (x: number, y: number, r: number) => {
    const dx = Math.abs(x + 0.5 - 11);
    const dy = Math.abs(y + 0.5 - 11);
    return dy <= r && dx <= r * 0.55 + (r - dy) * 0.5;
  };
  for (let y = 0; y < 22; y++)
    for (let x = 0; x < 22; x++) {
      if (!hexIn(x, y, 11)) continue;
      const edge = !hexIn(x, y, 10);
      nut.set(x, y, hex(edge ? E.i0 : y < 11 ? E.em : E.em2));
      if (!edge && y < 11 && !hexIn(x, y - 1, 10)) nut.set(x, y, hex(E.emL));
    }
  // a count waiting on a menu blade: a round ember token with an ink rim, lit from the top left.
  // Its middle row and column are one pixel, so it stays round for two digits and stretches into a
  // pill for "99+".
  const badge = new Canvas(13, 13);
  const disc = (x: number, y: number) => x >= 0 && y >= 0 && x < 13 && y < 13 && (x - 6) ** 2 + (y - 6) ** 2 <= 6.4 ** 2;
  for (let y = 0; y < 13; y++)
    for (let x = 0; x < 13; x++) {
      if (!disc(x, y)) continue;
      const rim = !disc(x - 1, y) || !disc(x + 1, y) || !disc(x, y - 1) || !disc(x, y + 1);
      const lit = !disc(x, y - 2) || !disc(x - 2, y);
      const shade = !disc(x, y + 2) || !disc(x + 2, y);
      badge.set(x, y, hex(rim ? E.i0 : lit && !shade ? E.emL : shade && !lit ? E.em2 : E.em));
    }
  // where the squad is on the wave track: a gold diamond
  const marker = new Canvas(9, 11);
  for (let y = 0; y < 11; y++)
    for (let x = 0; x < 9; x++) {
      const d = Math.abs(x - 4) / 4.5 + Math.abs(y - 5) / 5.5;
      if (d > 1) continue;
      marker.set(x, y, hex(d > 0.72 ? E.i0 : y < 5 ? '#ffe28a' : E.gold));
    }
  return [
    { name: 'nut', canvas: nut, slice: 11 },
    { name: 'badge', canvas: badge, slice: 6 },
    { name: 'marker', canvas: marker, slice: [5, 4, 5, 4] },
  ];
}

// -------------------------------------------------------------------- cards

const RARITY: Record<string, { deep: string; mid: string; hi: string }> = {
  common: { deep: '#3a342d', mid: '#8f877a', hi: '#d8d0c2' },
  rare: { deep: '#173a5e', mid: '#4aa8ff', hi: '#c4e3ff' },
  epic: { deep: '#3b2366', mid: '#b377ff', hi: '#e6d4ff' },
  legendary: { deep: '#6a4a12', mid: '#ffc857', hi: '#fff1c2' },
};

/**
 * Champion cards: an iron plate lit along the top in the rarity colour, the top-left
 * cut lit too. Epic and legendary also glow along the bottom; legendary down the left.
 */
function card(rarity: string): FrameDef {
  const r = RARITY[rarity];
  const big = rarity === 'epic' || rarity === 'legendary';
  return plate(`card_${rarity}`, 26, 26, 3, 9, {
    face: E.i1,
    dots: E.i2,
    outline: E.i0,
    top: r.mid,
    top2: r.deep,
    bottom: big ? [r.mid, r.deep] : undefined,
    left: rarity === 'legendary' ? [E.i0, r.deep] : undefined,
    seed: 11,
  });
}

/**
 * The portrait on a squad card: a recessed well, dark under its rim and lit from below in
 * the champion's rarity colour, so every card says its rarity before its name is read.
 * Shown at exactly 3x (96 x 126), so nothing in it stretches.
 */
function portrait(rarity: string): FrameDef {
  const r = RARITY[rarity];
  const w = 32;
  const h = 42;
  const c = new Canvas(w, h);
  const base = mix(hex(E.i1), hex(r.deep), 0.5);
  const glow = mix(hex(r.deep), hex(r.mid), 0.3);
  const hot = mix(hex(r.deep), hex(r.mid), 0.55);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        c.set(x, y, hex(E.i0));
        continue;
      }
      // light pooled around the feet: an ellipse low in the middle, dithered into the dark
      const k = 1 - Math.hypot((x + 0.5 - w / 2) / (w * 0.62), (y + 0.5 - h * 0.82) / (h * 0.6));
      const t = bayer(x, y);
      let col = k > 0.5 + t * 0.25 ? hot : k > t * 0.5 ? glow : base;
      // recessed: shade under the top rim and down the left, a lit row along the bottom
      if (y === 1 || x === 1) col = mix(col, hex(E.i0), 0.55);
      if (y === h - 2) col = hex(r.mid);
      c.set(x, y, col);
    }
  return { name: `portrait_${rarity}`, canvas: c, slice: 8 };
}

/** A free place in the squad: a dim plate in the shape of a card. */
const cardEmpty = () => plate('card_empty', 26, 26, 3, 9, { face: E.i1, dots: E.i2, outline: E.i0, top: E.i3, top2: E.i2, alpha: 200, seed: 11 });

export function buildFrames(): FrameDef[] {
  return [
    panel(),
    panelPlain(),
    hud(),
    inset(),
    chip(),
    well(),
    ...iconPlates(),
    ...buttons(),
    ...tabs(),
    ...menuBlades(),
    card('common'),
    card('rare'),
    card('epic'),
    card('legendary'),
    cardEmpty(),
    portrait('common'),
    portrait('rare'),
    portrait('epic'),
    portrait('legendary'),
    ...hudBlades(),
    ...pieces(),
    bar(),
    tooltip(),
    banner(),
    topbar(),
    rail(),
    tray(),
  ];
}

/** Draw a frame at w x h the way CSS border-image does (stretch or tile), for review sheets. */
export function nineSlice(f: FrameDef, w: number, h: number): Canvas {
  const [t, r, b, l] = typeof f.slice === 'number' ? [f.slice, f.slice, f.slice, f.slice] : f.slice;
  const src = f.canvas;
  const out = new Canvas(w, h);
  const mapAxis = (v: number, size: number, srcSize: number, a: number, z: number) => {
    if (v < a) return v;
    if (v >= size - z) return srcSize - (size - v);
    const inner = srcSize - a - z;
    if (f.repeat) return a + ((v - a) % inner);
    const span = Math.max(1, size - a - z);
    return a + Math.min(inner - 1, Math.floor(((v - a) / span) * inner));
  };
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const px: RGBA = src.get(mapAxis(x, w, src.w, l, r), mapAxis(y, h, src.h, t, b));
      out.set(x, y, px);
    }
  return out;
}
