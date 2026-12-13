/**
 * Raid reward chests: the five tiers' looks and their 16x16 icons. The 32x32 closed
 * and open sprites for the results screen are drawn from the same looks in sprites.ts.
 * The tiers climb the rarity colours: iron grey, silver blue, royal purple, gold, and
 * the Mythic Hoard in obsidian and Mythical red.
 */
import type { AtlasEntry } from './atlas.ts';
import { art, render } from './palette.ts';

type Ramp = [string, string, string, string];

/** One chest tier. Ramps run dark -> light. */
export interface ChestLook {
  /** the box: plates or planks */
  body: Ramp;
  /** straps, rims, corners and the lock plate */
  trim: Ramp;
  /** the lock's jewel (dark, mid, light); null for a plain keyhole */
  gem: [string, string, string] | null;
  /** the light that pours out when it opens (deep, bright) */
  glow: [string, string];
  /** inside of the lid (dark, lit) */
  lining: [string, string];
  /** 32x32 sprite: width, box and lid height in px with the outline, lid rounding, strap inset, lock plate width */
  w: number;
  box: number;
  lid: number;
  dome: number;
  strap: number;
  plate: number;
  /** wood grain on the box */
  planks?: boolean;
  /** metal caps on the lower corners */
  corners?: boolean;
  /** a jewel set on top of the lid */
  crest?: boolean;
  /** horns, a red-hot rim, embers and a glowing core in the lock */
  molten?: boolean;
}

/** Obsidian sheen on the Hoard's horns, and the white-hot heart of its core. */
export const HORN_SHEEN = '#8a7aa6';
export const WHITE_HOT = '#fff2dc';

/** Tiers 1 to 5: Iron Chest, Silver Chest, Royal Chest, Golden Chest, Mythic Hoard. */
export const RAID_CHESTS: ChestLook[] = [
  {
    body: ['#2c303d', '#4a5063', '#6d7589', '#99a1b6'],
    trim: ['#1e212c', '#2f3442', '#b8bfd0', '#e2e7f0'],
    gem: null,
    glow: ['#ffe3a0', '#fff8e6'],
    lining: ['#21160f', '#3a2618'],
    w: 20, box: 10, lid: 7, dome: 0, strap: 2, plate: 4,
  },
  {
    body: ['#16294a', '#244878', '#3d72aa', '#73a9dc'],
    trim: ['#5d6f88', '#a2b4ca', '#d4e2f0', '#ffffff'],
    gem: ['#123a8a', '#5aa8ff', '#d8f0ff'],
    glow: ['#9fd4ff', '#eaf7ff'],
    lining: ['#121a33', '#1f2b52'],
    w: 22, box: 11, lid: 8, dome: 1, strap: 2, plate: 4, corners: true,
  },
  {
    body: ['#1c0d36', '#3a1a6a', '#5a2ea0', '#8a5cd6'],
    trim: ['#7a4a1a', '#c8892a', '#f2c14e', '#fff0b0'],
    gem: ['#7a1e6e', '#e05ad0', '#ffd0f4'],
    glow: ['#f0a8ff', '#fff0fc'],
    lining: ['#4a0f22', '#6e1a34'],
    w: 24, box: 11, lid: 9, dome: 2, strap: 3, plate: 6, planks: true, corners: true,
  },
  {
    body: ['#6b3e12', '#b07020', '#e8a83a', '#ffd870'],
    trim: ['#4a2a10', '#8a5a1e', '#fff0b0', '#ffffff'],
    gem: ['#0f5068', '#4fe0ff', '#e0fcff'],
    glow: ['#ffe066', '#fffbe0'],
    lining: ['#121a3e', '#1e2a5a'],
    w: 26, box: 12, lid: 9, dome: 2, strap: 3, plate: 6, corners: true, crest: true,
  },
  {
    body: ['#0b0910', '#171320', '#2a2336', '#4a3f5c'],
    trim: ['#5a0f1c', '#a3162a', '#ff4b4b', '#ffb8a0'],
    gem: ['#a3162a', '#ff4b4b', WHITE_HOT],
    glow: ['#ff4b4b', '#ffd6c8'],
    lining: ['#1c060c', '#3a0a14'],
    w: 28, box: 12, lid: 10, dome: 3, strap: 3, plate: 8, corners: true, molten: true,
  },
];

// Icons: 1-4 body, 5-8 trim, P Q S jewel, H white-hot, E horn sheen. Each tier is a
// little bigger and more ornate than the last: a flat iron strongbox, a rounded silver
// chest with corner caps, a domed royal chest, a golden one with a jewel crest, and the
// horned Hoard whose rim and core glow red.

const IRON = `
................
................
................
................
..KKKKKKKKKKKK..
..K4644444463K..
..K3733333372K..
..K2622222261K..
..KKKKKKKKKKKK..
..K3637887362K..
..K3737KK6372K..
..K3637K76362K..
..K2622222261K..
..K7555555557K..
..KKKKKKKKKKKK..
................`;

const SILVER = `
................
................
................
...KKKKKKKKKK...
..K4844444483K..
..K3733333372K..
..K2622222261K..
..K6666KK6665K..
..KKKKK88KKKKK..
..K37K7SQ6K72K..
..K36K6QP5K62K..
..K36KK55KK62K..
..K7622222267K..
..K8766666678K..
..KKKKKKKKKKKK..
................`;

const ROYAL = `
................
................
................
...KKKKKKKKKK...
..K4844444483K..
.K337333333732K.
.K336333333632K.
.K66666KK66665K.
.KKKKKK88KKKKKK.
.K346K7SQ6K642K.
.K336K6QP5K632K.
.K336KK55KK622K.
.K326333333622K.
.K765555555567K.
.KKKKKKKKKKKKKK.
................`;

const GOLDEN = `
................
.......KK.......
......KSQK......
...KKKK87KKKK...
..K4744444473K..
.K336333333632K.
.K327222222722K.
.K77777KK77776K.
.KKKKKK88KKKKKK.
.K836K7SQ7K638K.
.K736K7QP6K627K.
.K326KK66KK622K.
.K726222222627K.
.K877777777778K.
.KKKKKKKKKKKKKK.
................`;

const HOARD = `
.K............K.
K8K..........K8K
K7EK........KE7K
.KE3KKKKKKKK3EK.
.K244444444442K.
K33373333337332K
K22262222226221K
K66666KKKK66665K
K6777K7H87K7776K
K3337K8HH7K7332K
K3337K7876K6322K
K22262KKKK26221K
K22262222226221K
K76555555555567K
KKKKKKKKKKKKKKKK
................`;

function chestIcon(name: string, src: string, l: ChestLook): AtlasEntry {
  const [b1, b2, b3, b4] = l.body;
  const [t1, t2, t3, t4] = l.trim;
  const pal: Record<string, string> = { '1': b1, '2': b2, '3': b3, '4': b4, '5': t1, '6': t2, '7': t3, '8': t4, H: WHITE_HOT, E: HORN_SHEEN };
  if (l.gem) Object.assign(pal, { P: l.gem[0], Q: l.gem[1], S: l.gem[2] });
  return { name, canvas: render(art(name, 16, 16, src, pal)) };
}

export function buildRaidIcons(): AtlasEntry[] {
  return [IRON, SILVER, ROYAL, GOLDEN, HOARD].map((src, i) => chestIcon(`raid_chest_${i + 1}`, src, RAID_CHESTS[i]));
}
