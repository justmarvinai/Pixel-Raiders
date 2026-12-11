/** Loose sprites: training dummy, cursor, coin, xp orb, ground shadow and the title logo. */
import { Canvas, hex, bayer, type RGBA } from '../lib/canvas.ts';
import type { AtlasEntry } from './atlas.ts';
import { art, render, PAL } from './palette.ts';

const K = hex(PAL.K);

// ---------------------------------------------------------------- dummy

/** 20x26 drawing, placed in a 32x32 cell like the champion sprites (feet near y=29). */
const DUMMY = `
.......FFFFFf.......
......FWFFFffD......
......FWFFFffD......
......KKKKFffD......
......FFFFFffD......
......FWFFFffD......
.....FFFFFFfffD.....
.......3.23.2.......
......23333221......
dtttt2333332221ttttB
BBBBB3343332221BBBBB
....233rrr332221....
....23rwwwr32221....
....2rwwrwwr2221....
....2rwrrrwr2221....
....2rwwrwwr2211....
....23rwwwr22211....
....223rrr222111....
....tdtdtdtdtdtB....
.....2222221111.....
......3.2tt1.2......
........dttB........
........dttB........
........dttB........
....ddddddttttBB....
....tttttttBBBBB....`;

function dummy(): Canvas {
  const c = new Canvas(32, 32);
  const a = art('dummy', 20, 26, DUMMY, { '1': '#8a6a24', '2': '#c9a03c', '3': '#e8cc6a', '4': '#fff0a8' });
  c.blit(render(a), 6, 3);
  return c.outline(hex('#000000'));
}

// ---------------------------------------------------------------- small sprites

const CURSOR = `
K...............
KK..............
KeK.............
KewK............
KewwK...........
KewwwK..........
KewwwwK.........
KewwwwwK........
KewwwwwwK.......
KewwwwwwwK......
KewwwwwpppK.....
KewwpwwKKKKK....
KewKKpwpK.......
KeK..KwwpK......
KK....KwpK......
.......KKK......`;

const COIN = [
  `
..KKKK..
.KceecK.
KcecccbK
KceccbbK
KcccbcbK
KccccbbK
.KbbbbK.
..KKKK..`,
  `
...KK...
..KceK..
.KcecbK.
.KcecbK.
.KcccbK.
.KccbbK.
..KbbK..
...KK...`,
  `
...KK...
..KebK..
..KcbK..
..KcbK..
..KcbK..
..KcbK..
..KbaK..
...KK...`,
  `
...KK...
..KbcK..
.KbcbaK.
.KbcbaK.
.KbbbaK.
.KbbaaK.
..KaaK..
...KK...`,
];

const XP_ORB = `
..1111..
.1zzzz1.
1zWizzZ1
1ziizzZ1
1zzzzZZ1
1zzzZZZ1
.1ZZZZ1.
..1111..`;

function coin(): Canvas {
  const c = new Canvas(32, 8);
  COIN.forEach((src, i) => c.blit(render(art(`coin${i}`, 8, 8, src)), i * 8, 0));
  return c;
}

/** Soft blob shadow: flat translucent ink, edge broken up by ordered dither. */
function shadow(): Canvas {
  const c = new Canvas(28, 10);
  const ink: RGBA = [11, 13, 26, 120];
  for (let y = 0; y < 10; y++)
    for (let x = 0; x < 28; x++) {
      const nx = (x - 13.5) / 14;
      const ny = (y - 4.5) / 5;
      const d = nx * nx + ny * ny;
      if (d < 0.55 || (d < 1 && (1 - d) / 0.45 > bayer(x, y))) c.set(x, y, ink);
    }
  return c;
}

// ---------------------------------------------------------------- logo

class Mask {
  d: Uint8Array;
  constructor(
    public w: number,
    public h: number,
  ) {
    this.d = new Uint8Array(w * h);
  }
  get(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.d[y * this.w + x] : 0;
  }
  put(x: number, y: number, v = 1) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = v;
  }
  /** Rectangle with optional diagonal corner cuts (tl, tr, bl, br in px). */
  oct(x: number, y: number, w: number, h: number, cut: { tl?: number; tr?: number; bl?: number; br?: number } = {}, v = 1) {
    for (let yy = 0; yy < h; yy++)
      for (let xx = 0; xx < w; xx++) {
        const rx = w - 1 - xx;
        const ry = h - 1 - yy;
        if (xx + yy < (cut.tl ?? 0) || rx + yy < (cut.tr ?? 0) || xx + ry < (cut.bl ?? 0) || rx + ry < (cut.br ?? 0)) continue;
        this.put(x + xx, y + yy, v);
      }
    return this;
  }
  /** Diagonal stroke: `t` px wide on every row between the two end points. */
  band(x0: number, y0: number, x1: number, y1: number, t: number) {
    for (let y = y0; y <= y1; y++) {
      const xl = Math.round(x0 + ((x1 - x0) * (y - y0)) / (y1 - y0));
      for (let i = 0; i < t; i++) this.put(xl + i, y);
    }
    return this;
  }
  /** Knock the single pixel off every convex corner. */
  chamfer() {
    const s = this.d.slice();
    const g = (x: number, y: number) => (x >= 0 && y >= 0 && x < this.w && y < this.h ? s[y * this.w + x] : 0);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (!g(x, y)) continue;
        const u = !g(x, y - 1);
        const d = !g(x, y + 1);
        const l = !g(x - 1, y);
        const r = !g(x + 1, y);
        if ((u && l) || (u && r) || (d && l) || (d && r)) this.put(x, y, 0);
      }
    return this;
  }
}

const LH = 26; // letter height
const SV = 7; // vertical stroke width
const SH = 5; // horizontal stroke height

const LETTERS: Record<string, () => Mask> = {
  P: () => new Mask(26, LH).oct(0, 0, 26, 15, { tr: 5, br: 5 }).oct(SV, SH, 12, 5, { tr: 1, br: 1 }, 0).oct(0, 0, SV, LH).chamfer(),
  R: () => LETTERS.P().band(10, 14, 19, LH - 1, SV),
  D: () => new Mask(26, LH).oct(0, 0, 26, LH, { tr: 6, br: 6 }).oct(SV, SH, 12, LH - 2 * SH, { tr: 2, br: 2 }, 0).chamfer(),
  A: () =>
    new Mask(26, LH)
      .oct(0, 0, 26, LH, { tl: 7, tr: 7 })
      .oct(SV, SH, 12, 8, { tl: 2, tr: 2 }, 0)
      .oct(SV, 18, 12, LH - 18, {}, 0)
      .chamfer(),
  E: () => new Mask(23, LH).oct(0, 0, SV, LH).oct(0, 0, 23, SH).oct(0, 10, 19, SH).oct(0, LH - SH, 23, SH).chamfer(),
  L: () => new Mask(23, LH).oct(0, 0, SV, LH).oct(0, LH - SH, 23, SH).chamfer(),
  I: () => new Mask(15, LH).oct(0, 0, 15, SH).oct(4, 0, SV, LH).oct(0, LH - SH, 15, SH).chamfer(),
  X: () => new Mask(26, LH).band(0, 0, 18, LH - 1, 8).band(18, 0, 0, LH - 1, 8),
  S: () =>
    new Mask(26, LH)
      .oct(0, 0, 26, LH, { tl: 5, tr: 5, bl: 5, br: 5 })
      .oct(SV, SH, 12, 6, {}, 0)
      .oct(19, 8, SV, 3, {}, 0)
      .oct(SV, 15, 12, 6, {}, 0)
      .oct(0, 15, SV, 3, {}, 0)
      .chamfer(),
};

const LOGO_W = 220;
const LOGO_H = 80;
const LINE1_Y = 2;
const LINE2_Y = 46;
const SWORD_Y = 38;

function layoutWord(mask: Mask, word: string, y: number, gap: number) {
  const glyphs = [...word].map((ch) => LETTERS[ch]());
  const width = glyphs.reduce((s, g) => s + g.w, 0) + gap * (glyphs.length - 1);
  let x = Math.floor((LOGO_W - width) / 2);
  const left = x;
  for (const g of glyphs) {
    for (let yy = 0; yy < g.h; yy++) for (let xx = 0; xx < g.w; xx++) if (g.get(xx, yy)) mask.put(x + xx, y + yy);
    x += g.w + gap;
  }
  return { left, right: left + width - 1 };
}

const FACE = ['#fff0b0', '#f8d468', '#f2c14e', '#e0a236', '#c8892a', '#a8691e'].map((h) => hex(h));

function faceColor(x: number, y: number, t: number): RGBA {
  const f = Math.min(0.999, Math.max(0, t)) * (FACE.length - 1);
  const i = Math.floor(f);
  return f - i > bayer(x, y) ? FACE[i + 1] : FACE[i];
}

function drawSword(c: Canvas, cy: number, tipX: number) {
  const p = (ch: string) => hex(PAL[ch]);
  // blade
  const rows = ['#ffffff', '#d5dbe6', '#9aa3b2', '#b9c1cf', '#6b7488'].map((h) => hex(h));
  const x0 = 36;
  const x1 = tipX - 6;
  for (let x = x0; x <= tipX; x++) {
    const over = x - x1;
    const half = over <= 0 ? 2 : over <= 2 ? 1 : 0;
    for (let r = -half; r <= half; r++) {
      let col = rows[r + 2];
      if (r === 0 && (x < x0 + 4 || x > x1 - 10)) col = rows[1]; // the fuller stops short of both ends
      c.set(x, cy + r, col);
    }
  }
  // crossguard with a shard set in the middle
  c.rect(30, cy - 5, 6, 11, p('c'));
  c.rect(29, cy - 5, 8, 2, p('c'));
  c.rect(29, cy + 4, 8, 2, p('b'));
  c.rect(30, cy - 5, 1, 9, p('e'));
  c.rect(29, cy - 5, 7, 1, p('e'));
  c.rect(35, cy - 3, 1, 7, p('b'));
  c.rect(29, cy + 5, 8, 1, p('a'));
  c.rect(32, cy - 1, 2, 3, p('z'));
  c.set(32, cy - 1, p('i'));
  c.set(33, cy + 1, p('Z'));
  c.frame(31, cy - 2, 4, 5, p('a'));
  // grip
  for (let x = 19; x < 30; x++) {
    const wrap = (x - 19) % 3 === 2;
    c.set(x, cy - 1, p(wrap ? 't' : 'd'));
    c.set(x, cy, p(wrap ? 'B' : 't'));
    c.set(x, cy + 1, p('B'));
  }
  // pommel
  c.rect(14, cy - 3, 4, 7, p('c'));
  c.rect(13, cy - 2, 6, 5, p('c'));
  c.rect(14, cy - 3, 3, 1, p('e'));
  c.rect(13, cy - 2, 1, 3, p('e'));
  c.rect(14, cy + 3, 4, 1, p('b'));
  c.rect(18, cy - 1, 1, 4, p('b'));
  c.set(15, cy - 1, p('e'));
  c.outline(K);
}

function sparkle(c: Canvas, x: number, y: number, arm: number) {
  const w = hex('#ffffff');
  for (let i = -arm; i <= arm; i++) {
    c.set(x + i, y, w);
    c.set(x, y + i, w);
  }
  if (arm > 2) {
    c.set(x - 1, y - 1, hex(PAL.e));
    c.set(x + 1, y - 1, hex(PAL.e));
    c.set(x - 1, y + 1, hex(PAL.e));
    c.set(x + 1, y + 1, hex(PAL.e));
  }
}

function logo(): Canvas {
  const mask = new Mask(LOGO_W, LOGO_H);
  const top = layoutWord(mask, 'PIXEL', LINE1_Y, 4);
  const bottom = layoutWord(mask, 'RAIDERS', LINE2_Y, 4);

  const text = new Canvas(LOGO_W, LOGO_H);
  // extruded underside, deepest first
  const depth = ['#6b3c14', '#5a3210', '#432409'].map((h) => hex(h));
  for (let d = depth.length; d >= 1; d--)
    for (let y = 0; y < LOGO_H; y++) for (let x = 0; x < LOGO_W; x++) if (mask.get(x, y)) text.set(x, y + d, depth[d - 1]);
  // gold face with bevelled edges
  const hi = hex('#fffbe0');
  const lo = hex('#8a5418');
  for (let y = 0; y < LOGO_H; y++)
    for (let x = 0; x < LOGO_W; x++) {
      if (!mask.get(x, y)) continue;
      const lineTop = y < LINE2_Y - 4 ? LINE1_Y : LINE2_Y;
      let col = faceColor(x, y, (y - lineTop) / (LH - 1));
      if (!mask.get(x, y - 1) || !mask.get(x - 1, y)) col = hi;
      else if (!mask.get(x, y + 1) || !mask.get(x + 1, y)) col = lo;
      text.set(x, y, col);
    }
  text.outline(K, true).outline(K);

  const out = new Canvas(LOGO_W, LOGO_H);
  const sword = new Canvas(LOGO_W, LOGO_H);
  drawSword(sword, SWORD_Y, bottom.right + 2);
  out.blit(sword, 0, 0);
  out.blit(text, 0, 0);

  // drop shadow under everything
  const solid = out.clone();
  const shade: RGBA = [11, 13, 26, 150];
  for (let y = 0; y < LOGO_H; y++)
    for (let x = 0; x < LOGO_W; x++) if (solid.get(x, y)[3] === 0 && solid.get(x - 2, y - 2)[3] !== 0) out.set(x, y, shade);

  // glints on two letter corners (drawn last so they cast no shadow)
  sparkle(out, top.left + 1, LINE1_Y + 2, 3);
  sparkle(out, bottom.right - 2, LINE2_Y + 3, 2);
  return out;
}

export function buildSprites(): AtlasEntry[] {
  return [
    { name: 'dummy', canvas: dummy() },
    { name: 'cursor', canvas: render(art('cursor', 16, 16, CURSOR)) },
    { name: 'coin', canvas: coin() },
    { name: 'xp_orb', canvas: render(art('xp_orb', 8, 8, XP_ORB, { '1': '#0f5068' })) },
    { name: 'shadow', canvas: shadow() },
    { name: 'logo', canvas: logo() },
  ];
}
