/** Loose sprites: training dummy, cursor, coin, xp orb, ground shadow, the title logo and the raid chests. */
import { Canvas, hex, bayer, type RGBA } from '../lib/canvas.ts';
import type { AtlasEntry } from './atlas.ts';
import { art, render, PAL } from './palette.ts';
import { RAID_CHESTS, HORN_SHEEN, type ChestLook } from './icons-raids.ts';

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

// ---------------------------------------------------------------- raid chests

const CHEST_HASP = ['K32K', 'K21K', 'K21K'];
const CHEST_KEYHOLE = ['KK', 'KK', 'K.'];
const CHEST_JEWEL = ['21', '10'];
const CHEST_CREST = ['..KK..', '.K21K.', 'K2101K', '.K10K.', '..KK..'];
const CHEST_CORE = ['K11K', '1321', '1221', 'K00K'];
const CHEST_HORN = ['6......', '54.....', '.43....', '.432...', '..3221.', '...2211', '....111'];
const CHEST_COINS = ['#a8691e', '#f2c14e', '#fff0b0'].map((h) => hex(h));
/** Light fanning up from an open chest: [x offset, lean per row, length]. */
const CHEST_RAYS: [number, number, number][] = [
  [-4, -0.45, 9],
  [-2, -0.2, 13],
  [0, 0, 16],
  [1, 0.2, 12],
  [3, 0.45, 9],
];

function glint(c: Canvas, x: number, y: number, arm: RGBA) {
  c.set(x, y, hex('#ffffff'));
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.set(x + dx, y + dy, arm);
}

/**
 * A raid chest, 32x32, standing on y = 30, closed or open. The box (front wall, straps,
 * corners, lock plate) is the same pixels in both frames, so the results screen can swap
 * them mid-bounce: only the lid, the hoard and the light change. The light is drawn after
 * the outline so it stays clean.
 */
function raidChest(l: ChestLook, open: boolean): Canvas {
  const c = new Canvas(32, 32);
  const x0 = 16 - l.w / 2; // the outline columns are x0 and x1
  const x1 = x0 + l.w - 1;
  const rim = 31 - l.box; // the front wall's top edge
  const iw = l.w - 2;
  const X = (i: number) => x0 + 1 + i;
  const isStrap = (i: number) => i === l.strap || i === l.strap + 1 || i === iw - 2 - l.strap || i === iw - 1 - l.strap;
  const strapLit = (i: number) => i === l.strap || i === iw - 2 - l.strap;
  const trim = { K, '1': hex(l.trim[1]), '2': hex(l.trim[2]), '3': hex(l.trim[3]) };
  const gem = l.gem ?? l.trim;
  const jewel = { K, '0': hex(gem[0]), '1': hex(gem[1]), '2': hex(gem[2]), '3': hex('#ffffff') };
  const horn = { '1': hex(l.body[1]), '2': hex(l.body[2]), '3': hex(l.body[3]), '4': hex(HORN_SHEEN), '5': hex(l.trim[2]), '6': hex(l.trim[3]) };
  const horns = (y: number) => {
    c.stamp(CHEST_HORN, horn, x0 - 1, y);
    c.stamp(CHEST_HORN, horn, x1 - 5, y, true);
  };

  // ---- the box
  const ih = l.box - 2;
  for (let j = 0; j < ih; j++)
    for (let i = 0; i < iw; i++) {
      let s = l.body[2];
      if (l.planks && j % 3 === 2) s = l.body[1];
      if (j === 0 || i === 0) s = l.body[3];
      if (i === iw - 1) s = l.body[1];
      if (isStrap(i)) s = !strapLit(i) ? l.trim[1] : j % 3 === 1 ? l.trim[3] : l.trim[2];
      if (j >= ih - 2) s = j === ih - 2 ? l.trim[2] : l.trim[1];
      if (l.corners && (i < 3 || i > iw - 4) && j >= ih - 5 && (i === 0 || i === iw - 1 || j >= ih - 2)) s = i < 3 ? l.trim[3] : l.trim[2];
      c.set(X(i), rim + 1 + j, hex(s));
    }
  for (let x = x0 + 1; x < x1; x++) c.set(x, rim, l.molten ? hex(l.trim[1]) : K);
  const pw = l.plate;
  const ph = pw >= 6 ? 6 : 5;
  const px = 16 - pw / 2;
  const plate = l.molten ? l.body : l.trim;
  for (let j = 0; j < ph; j++)
    for (let i = -1; i <= pw; i++) {
      const edge = i === -1 || i === pw || j === ph - 1 || (j === ph - 2 && (i === 0 || i === pw - 1));
      c.set(px + i, rim + 1 + j, edge ? K : hex(i === 0 || j === 0 ? plate[3] : i === pw - 1 || j === ph - 3 ? plate[1] : plate[2]));
    }
  if (!l.gem) c.stamp(CHEST_KEYHOLE, { K }, 15, rim + 2);
  else if (l.molten) c.stamp(CHEST_CORE, jewel, 14, rim + 1);
  else c.stamp(CHEST_JEWEL, jewel, 15, rim + 2);

  const top = rim - l.lid; // closed: the lid's outline row
  const back = rim - 3; // open: the box's back edge
  if (!open) {
    // ---- the lid, rounded on top
    const rows = l.lid - 1;
    for (let j = 0; j < rows; j++) {
      const cut = Math.max(0, l.dome - j);
      const f = j / Math.max(1, rows - 3);
      for (let i = cut; i < iw - cut; i++) {
        let s = f < 0.3 ? l.body[3] : f < 0.8 ? l.body[2] : l.body[1];
        if (i === cut && f >= 0.3) s = l.body[3];
        if (i === iw - 1 - cut) s = f < 0.3 ? l.body[2] : l.body[0];
        if (isStrap(i)) s = j === 0 ? l.trim[3] : strapLit(i) ? l.trim[2] : l.trim[1];
        if (j >= rows - 2) s = j === rows - 2 ? l.trim[2] : l.trim[1];
        c.set(X(i), top + 1 + j, hex(s));
      }
    }
    c.stamp(CHEST_HASP, trim, 14, rim - 3);
    if (l.crest) c.stamp(CHEST_CREST, jewel, 13, top - 3);
    if (l.molten) horns(top - 4);
  } else {
    // ---- the lid tipped back: its lining, narrower at the far edge
    const lining = back - l.lid + 1;
    for (let j = 0; j < l.lid; j++) {
      const cut = Math.max(0, l.dome - j) + (j < 3 ? 1 : 0);
      for (let i = cut; i < iw - cut; i++) {
        const edge = j === 0 || i === cut || i === iw - 1 - cut;
        let s = edge ? (j === 0 ? l.trim[3] : i === iw - 1 - cut ? l.trim[1] : l.trim[2]) : j >= l.lid - 2 ? l.lining[1] : l.lining[0];
        if (j === 1 && !edge) s = l.trim[1];
        c.set(X(i), lining + j, hex(s));
      }
    }
    c.stamp(CHEST_HASP, trim, 14, lining - 3);
    if (l.molten) horns(lining - 5);
    for (let i = 0; i < iw; i++) {
      c.set(X(i), back, hex(i === 0 ? l.trim[3] : i === iw - 1 ? l.trim[1] : l.trim[2]));
      c.set(X(i), back + 1, hex(l.lining[0]));
      c.set(X(i), back + 2, hex(l.lining[1]));
    }
    // the hoard: a mound of coins with jewels on top
    const mid = (iw - 1) / 2;
    const half = iw / 2 - 1.5;
    for (let i = 1; i < iw - 1; i++) {
      const d = Math.abs(i - mid) / half;
      const h = Math.round(1 + 4 * Math.max(0, 1 - d * d));
      for (let k = 0; k < h; k++) c.set(X(i), rim - 1 - k, k === h - 1 ? CHEST_COINS[2] : CHEST_COINS[(i + k) % 3 === 0 ? 0 : 1]);
    }
    if (l.gem) {
      const m = Math.round(mid);
      for (const [i, k] of [[m - 4, 2], [m + 3, 2], [m, 4]]) c.stamp(CHEST_JEWEL, jewel, X(i), rim - 1 - k);
    }
  }
  c.outline(K);

  if (open) {
    const deep = hex(l.glow[0]);
    const bright = hex(l.glow[1]);
    for (const [ox, lean, len] of CHEST_RAYS)
      for (let k = 0; k < len && back - 2 - k >= 0; k++) {
        if (k > len * 0.65 && k % 2) continue; // the tips break up
        c.set(15 + ox + Math.round(lean * k), back - 2 - k, k < len * 0.4 ? bright : deep);
      }
    glint(c, x0 + 2, back - 5, deep);
    glint(c, x1 - 3, back - 8, deep);
    glint(c, 20, Math.max(1, back - 15), deep);
    c.set(x0 + 5, back - 11, hex('#ffffff'));
    c.set(x1 - 6, back - 3, hex('#ffffff'));
  } else if (l.molten) {
    // embers rising off the lid
    for (const [x, y, k] of [[x0 + 7, top - 3, 3], [x1 - 6, top - 5, 2], [x1 - 10, top - 2, 2]]) c.set(x, y, hex(l.trim[k]));
  } else if (l.crest) {
    glint(c, x0 + 5, top + 2, hex(PAL.e));
  }
  return c;
}

export function buildSprites(): AtlasEntry[] {
  return [
    { name: 'dummy', canvas: dummy() },
    { name: 'cursor', canvas: render(art('cursor', 16, 16, CURSOR)) },
    { name: 'coin', canvas: coin() },
    { name: 'xp_orb', canvas: render(art('xp_orb', 8, 8, XP_ORB, { '1': '#0f5068' })) },
    { name: 'shadow', canvas: shadow() },
    { name: 'logo', canvas: logo() },
    ...RAID_CHESTS.flatMap((l, i) => [
      { name: `raid_chest_${i + 1}`, canvas: raidChest(l, false) },
      { name: `raid_chest_${i + 1}_open`, canvas: raidChest(l, true) },
    ]),
  ];
}
