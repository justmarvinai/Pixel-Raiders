/**
 * Status-effect icons, 12x12: a bold 10x10 glyph on a tile.
 * Buffs sit on a blue-green tile, debuffs on a red-purple one.
 */
import { Canvas, hex, mix } from '../lib/canvas.ts';
import type { AtlasEntry } from './atlas.ts';
import { PAL } from './palette.ts';

type Kind = 'buff' | 'debuff';

const TILE: Record<Kind, { top: string; bottom: string; hi: string }> = {
  buff: { top: '#1f7f93', bottom: '#184a7c', hi: '#43b5c4' },
  debuff: { top: '#96284e', bottom: '#571f6c', hi: '#cf4f77' },
};

function tile(kind: Kind): Canvas {
  const t = TILE[kind];
  const c = new Canvas(12, 12);
  for (let y = 0; y < 12; y++)
    for (let x = 0; x < 12; x++) {
      const corner = (x === 0 || x === 11) && (y === 0 || y === 11);
      if (corner) continue;
      const border = x === 0 || y === 0 || x === 11 || y === 11;
      if (border) c.set(x, y, hex(PAL.K));
      else if (y === 1) c.set(x, y, hex(t.hi));
      else c.set(x, y, mix(hex(t.top), hex(t.bottom), (y - 2) / 8));
    }
  // inner corners follow the cut
  for (const [x, y] of [
    [1, 1],
    [10, 1],
    [1, 10],
    [10, 10],
  ])
    c.set(x, y, hex(PAL.K));
  return c;
}

function rows(src: string, w: number, name: string) {
  const r = src
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  r.forEach((l, i) => {
    if (l.length !== w) throw new Error(`${name}: row ${i} is ${l.length} wide, expected ${w}: "${l}"`);
  });
  return r;
}

function status(name: string, kind: Kind, glyph: string, pal: Record<string, string> = {}): AtlasEntry {
  const g = rows(glyph, 10, name);
  if (g.length > 10) throw new Error(`${name}: too tall`);
  const c = tile(kind);
  const oy = 1 + Math.floor((10 - g.length) / 2);
  const shade = hex(kind === 'buff' ? '#0d2a4a' : '#3a1040');
  // 1px drop shadow so bright glyphs keep a crisp lower edge
  g.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== '.' && y + oy + 1 < 11) c.set(1 + x, y + oy + 1, shade);
    }),
  );
  c.stamp(g, { ...PAL, ...pal }, 1, oy);
  // restore the frame in case the shadow touched it
  const frame = tile(kind);
  for (let i = 0; i < 12; i++)
    for (const [x, y] of [
      [i, 0],
      [i, 11],
      [0, i],
      [11, i],
    ])
      c.set(x, y, frame.get(x, y));
  return { name, canvas: c };
}

// ---- reusable pieces for "stat up / stat down" statuses

const SWORD = ['..w..', '.www.', '.www.', '.www.', '.www.', '.www.', 'wwwww', '..p..', '..p..'];
const SHIELD = ['wwwwwp', 'wwwwwp', 'wwwwwp', 'wwwwwp', 'wwwwpp', '.wwpp.', '.wwpp.', '..pp..'];
const BOOT = ['.www..', '.www..', '.www..', '.www..', '.wwww.', 'wwwwww', 'wwwwww', 'pppppp'];
const SPARK = ['..L..', '..L..', '.LLL.', 'LLLLL', '.LLL.', '..L..', '..L..'];
const UP = ['.xx.', 'xxxx', 'xxxx', '.xx.', '.xx.', '.xx.', '.xx.'];
const DOWN = [...UP].reverse();

function statChange(name: string, kind: Kind, base: string[], up: boolean): AtlasEntry {
  const g = new Canvas(10, 10);
  const by = Math.floor((10 - base.length) / 2);
  g.stamp(base, PAL, 0, by);
  g.stamp(up ? UP : DOWN, { x: up ? PAL.h : '#ffb0a6' }, 6, up ? 1 : 2);
  const src: string[] = [];
  const pal: Record<string, string> = {};
  // turn the composed canvas back into rows so it goes through the same path
  const keys = 'abcdefghij';
  const seen = new Map<string, string>();
  for (let y = 0; y < 10; y++) {
    let row = '';
    for (let x = 0; x < 10; x++) {
      const p = g.get(x, y);
      if (p[3] === 0) {
        row += '.';
        continue;
      }
      const k = p.join(',');
      if (!seen.has(k)) {
        const ch = keys[seen.size];
        seen.set(k, ch);
        pal[ch] = '#' + [p[0], p[1], p[2]].map((v) => v.toString(16).padStart(2, '0')).join('');
      }
      row += seen.get(k);
    }
    src.push(row);
  }
  return status(name, kind, src.join('\n'), pal);
}

export function buildStatusIcons(): AtlasEntry[] {
  return [
    // ------------------------------------------------------------ debuffs
    status('st_burn', 'debuff', `
      ....l.....
      ....ll....
      ...lll.l..
      ..lllo.ll.
      ..lLLlllo.
      .llLLLllo.
      .loLWLloo.
      .loLWWLoo.
      ..ooLLoo..
      ...oooo...`),
    status('st_poison', 'debuff', `
      ....hh....
      ....hg..h.
      ...hggg...
      ...hggg.h.
      ..hggggg..
      ..hgWggg..
      ..hgggGg..
      ..hggGGg..
      ...gGGg...`),
    status('st_bleed', 'debuff', `
      ....s.....
      ....ss....
      ...sss....
      ...ssss...
      ..ssssss..
      ..sWssss..
      ..sWsssr..
      ..ssssrr..
      ...srrr...`),
    status('st_freeze', 'debuff', `
      ....ii....
      .i..ii..i.
      ..i.ii.i..
      ...iiii...
      iiiiWWiiii
      iiiiWWiiii
      ...iiii...
      ..i.ii.i..
      .i..ii..i.
      ....ii....`),
    status('st_stun', 'debuff', `
      .l......l.
      lll....lll
      .l......l.
      ....LL....
      ....LL....
      .LLLLLLLL.
      ..LLLLLL..
      ...LLLL...
      ..LLLLLL..
      ..LL..LL..`),
    status('st_shock', 'debuff', `
      .....lll..
      ....lll...
      ...lll....
      ..lll.....
      .lllllll..
      ....lll...
      ...lll....
      ..lll.....
      .ll.......
      .l........`),
    statChange('st_slow', 'debuff', BOOT, false),
    statChange('st_weaken', 'debuff', SWORD, false),
    status('st_armor_break', 'debuff', `
      .wwwwwwww.
      .wwww.www.
      .www.wwww.
      .wwww.www.
      .wwwww.ww.
      ..www.pp..
      ..ww.ppp..
      ...w.pp...
      ....pp....`),
    status('st_mark', 'debuff', `
      ....ee....
      ....ee....
      ..wwwwww..
      .ww....ww.
      eew.ee.wee
      eew.ee.wee
      .ww....ww.
      ..wwwwww..
      ....ee....
      ....ee....`),
    status('st_curse', 'debuff', `
      .yy....yy.
      yyyy..yyyy
      yyyyy.yyyy
      yyyy.yyyyy
      yyyyy.yyyy
      .yyy.yyyy.
      ..yyy.yy..
      ...y.yy...
      ....yy....`),
    status('st_silence', 'debuff', `
      .wwwwwwww.
      wwwwwwwwww
      ww.wwww.ww
      www.ww.www
      wwww..wwww
      www.ww.www
      ww.wwww.ww
      wwwwwwwwww
      .wwwwwww..
      ...ww.....`),
    status('st_provoke', 'debuff', `
      ..oooooo..
      .oooooooo.
      oKKooooKKo
      ooKKooKKoo
      ooWKooKWoo
      oooooooooo
      oooKKKKooo
      ooKooooKoo
      .oooooooo.
      ..oooooo..`),
    // -------------------------------------------------------------- buffs
    statChange('st_atk_up', 'buff', SWORD, true),
    statChange('st_def_up', 'buff', SHIELD, true),
    statChange('st_haste', 'buff', BOOT, true),
    statChange('st_crit_up', 'buff', SPARK, true),
    status('st_shield', 'buff', `
      .vvvvvvvv.
      .vWWvvvvu.
      .vWvvvvvu.
      .vvvvvvvu.
      .vvvvvvuu.
      ..vvvvuu..
      ..vvvvuu..
      ...vvuu...
      ....uu....`),
    status('st_regen', 'buff', `
      ...hhhh...
      ...hWWh...
      ...hWWh...
      hhhhWWhhhh
      hWWWWWWWWh
      hWWWWWWWWh
      hhhhWWhhhh
      ...hWWh...
      ...hWWh...
      ...hhhh...`),
    status('st_counter', 'buff', `
      ....wwww..
      ..wwwwwww.
      .www...www
      .ww.....ww
      ........ww
      ..w....www
      .ww..wwww.
      wwwwwwww..
      .ww.......
      ..w.......`),
    status('st_reflect', 'buff', `
      ....ww....
      ...wWWw...
      ..wWW.ww..
      .wWW...ww.
      wWW.....ww
      ww.....WWw
      .ww...WWw.
      ..ww.WWw..
      ...wWWw...
      ....ww....`),
    status('st_immunity', 'buff', `
      ..eeeeee..
      .ee....ee.
      ee..ee..ee
      e...ee...e
      e.eeeeee.e
      e.eeeeee.e
      e...ee...e
      ee..ee..ee
      .ee....ee.
      ..eeeeee..`),
    status('st_fortify', 'buff', `
      .ww.ww.ww.
      .ww.ww.ww.
      .wwwwwwww.
      ..wwwwww..
      ..ww..ww..
      ..ww..ww..
      ..wwwwww..
      .wwwwwwww.
      .pppppppp.`),
    status('st_veil', 'buff', `
      ...wwww...
      ..wwwwww..
      .wwKKKKww.
      .wKKKKKKw.
      .wKiKKiKw.
      .wKKKKKKw.
      .wwKKKKww.
      wwwwKKwwww
      wwwwwwwwww
      pwwwwwwwwp`),
    // ---------------------------------------------------- raid bosses
    // Fury: a horned demon's face, white-hot eyes and fangs
    status('st_enrage', 'buff', `
      4........4
      44......43
      .43333332.
      .3K3333K2.
      .3KK33KK2.
      .35K33K52.
      .33333322.
      .3WKKKKW2.
      .32WKKW22.
      ..322221..`, { '1': '#5a0f1c', '2': '#b3121f', '3': '#ff3b3b', '4': '#ff9c7a', '5': '#ffe0a0' }),
    // Devoured Souls: a wailing turquoise soul trailing its wisp
    status('st_souls', 'buff', `
      .......4..
      ......43..
      .....443..
      ...44443..
      ..4WWW443.
      .4W1WW1W43
      .4WWWWWW43
      .34WW1WW43
      ..344WW43.
      ...3333...`, { '1': '#0d5c5e', '3': '#2ee6c8', '4': '#b8fff0' }),
  ];
}
