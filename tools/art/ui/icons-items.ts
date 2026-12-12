/** Currency, stat, element, role and star icons. */
import { Canvas, hex } from '../lib/canvas.ts';
import type { AtlasEntry } from './atlas.ts';
import { art, ramped, render, PAL, RAMPS, type Art } from './palette.ts';

const out = (a: Art): AtlasEntry => ({ name: a.name, canvas: render(a) });

// ------------------------------------------------------------- currencies

const gold = art('gold', 16, 16, `
................
.....KKKKKK.....
...KKeeeeccKK...
..KeecccccccbK..
..KecccccccbbK..
.KeccccaaccccbK.
.KecccaabbcccbK.
.KeccaabbbbccbK.
.KecccbbbbeccbK.
.KcccccbbecccaK.
.KccccccecccbaK.
..KccccccccbaK..
..KbccccccbbaK..
...KKbbbbaaKK...
.....KKKKKK.....
................`);

const gem = art('gem', 16, 16, `
................
................
....KKKKKKKK....
...KyyyyyxxxK...
..KyWWyyxxxxVK..
.KyyWyxxxxxxVVK.
.KKKKKKKKKKKKKK.
.KxxyKxxxxKVxVK.
..KxxyKxxKVVVK..
...KxxyKKxVVK...
....KxxyxVVK....
.....KxxVVK.....
......KxVK......
.......KK.......
................
................`);

/** Shared crystal silhouette for the four summon shards (1 dark .. 4 light). */
const shardBase = art('shard', 16, 16, `
................
.........KK.....
........K43K....
.......K433K....
.......K4332K...
......K43322K...
......K43321K...
.....K433221K...
.....K43322K.KK.
....K433221KK32K
....K43322K.K31K
...K433221K.K21K
...K43322K...KK.
....K221K.......
.....KKK........
................`);

function sparkle(c: Canvas, x: number, y: number, big = false) {
  const W = hex('#ffffff');
  c.set(x, y, W);
  if (big) {
    c.set(x - 1, y, W);
    c.set(x + 1, y, W);
    c.set(x, y - 1, W);
    c.set(x, y + 1, W);
  }
}

function shards(): AtlasEntry[] {
  const stone = render(ramped(shardBase, 'shard_stone', ['#2a2f42', '#555c74', '#8a93a6', '#c2c9d6']));
  // stone: cracks instead of shine
  for (const [x, y] of [
    [8, 5],
    [7, 6],
    [7, 7],
    [6, 9],
    [5, 10],
  ])
    stone.set(x, y, hex('#2a2f42'));
  const arcane = render(ramped(shardBase, 'shard_arcane', RAMPS.blue));
  sparkle(arcane, 3, 4, true);
  const astral = render(ramped(shardBase, 'shard_astral', RAMPS.purple));
  sparkle(astral, 3, 4, true);
  sparkle(astral, 13, 5);
  sparkle(astral, 2, 9);
  const mythic = render(ramped(shardBase, 'shard_mythic', ['#b0303a', PAL.b, PAL.c, PAL.e]));
  sparkle(mythic, 3, 4, true);
  sparkle(mythic, 13, 4, true);
  sparkle(mythic, 2, 10);
  sparkle(mythic, 10, 14);
  return [
    { name: 'shard_stone', canvas: stone },
    { name: 'shard_arcane', canvas: arcane },
    { name: 'shard_astral', canvas: astral },
    { name: 'shard_mythic', canvas: mythic },
  ];
}

const starstone = art('starstone', 16, 16, `
................
......KKKK......
....KKjjooKK....
...KjjoooooOK...
..KjjooWoooOOK..
..KjoooWWoooOK..
.KjoWWWWWWWooOK.
.KjooWWWWWoooOK.
.KjoooWWWWoooOK.
.KoooWWoWWooOOK.
..KooWoooWoOOK..
..KOooooooOOOK..
...KOOoooOOOK...
....KKOOOOKK....
......KKKK......
................`);

const soulfire = art('soulfire', 16, 16, `
................
.......K........
......KzK.......
......KzzK......
.....KziZK..K...
....KzziZK.KzK..
....KziizZKKzK..
...KzziiizZzzK..
...KziiWiizzZK..
..KzziWWWiizZK..
..KziWKWKWizZK..
..KziWWWWWizZK..
..KZziWKWiizZK..
...KZzziizzZK...
....KKZZZZKK....
......KKKK......`);

/** Closed book, cover ramp 1..4. */
const tomeBase = art('tome', 16, 16, `
................
................
..KKKKKKKKKKK...
.K33333333332K..
.K3443333332cK..
.K33333ee3322K..
.K3333eccb322K..
.K3333ecbb322K..
.K33333bb3322K..
.K3333333332cK..
.K33222222221K..
.K2KKKKKKKKKKK..
.K2wwwwwwwwwpK..
.K1KKKKKKKKKKK..
..K1111111111K..
...KKKKKKKKKK...`);

const starOre = art('star_ore', 16, 16, `
................
................
.....KKKKK......
...KKffDDDKK....
..KfFfDDeDDDK...
..KffDDeceDDDK..
.KffDDDDeDDDDK..
.KfDDDDDDDD1DK..
.KDDeDDDDD111K..
.KDeceDD1DD11K..
.KDDeDD111DD1K..
..KD1DDD1DD1K...
..K111DDDD11K...
...KK111111K....
.....KKKKKK.....
................`, { '1': '#23283a' });

const aether = art('aether', 16, 16, `
................
.......KK.......
......KiiK......
.....KiizzK.....
.K..KiWizzZK....
KzK.KiiizzZK..K.
.K..KiizzzZK.KzK
....KizzzzZK..K.
....KizzzZZK....
.....KzzzZK.....
..K..KzzZZK.....
.KiK..KzZK...K..
..K...KZZK..KzK.
.......KK....K..
................
................`);

const skillPoint = art('skill_point', 16, 16, `
................
.....KKKKKK.....
...KKuuuuuuKK...
..KuuvvuuuuuUK..
..KuvuuuWuuuUK..
.KuvuuuuWuuuuUK.
.KuuuuuWWWuuuUK.
.KuuuWWWWWWWuUK.
.KuuuuuWWWuuuUK.
.KuuuuuuWuuuUUK.
.KUuuuuuWuuuUUK.
..KUuuuuuuuUUK..
..KUUuuuuuUUUK..
...KKUUUUUUKK...
.....KKKKKK.....
................`);

const xp = art('xp', 16, 16, `
................
................
................
.KKKKKKKKKKKKKK.
KhhhhhhhhhhhhhgK
KgWWggWWgWWWWgGK
KgWWggWWgWWgWWGK
KggWWWWggWWgWWGK
KgggWWgggWWWWgGK
KggWWWWggWWgggGK
KgWWggWWgWWgggGK
KgWWggWWgWWgggGK
KgGGGGGGGGGGGGGK
.KKKKKKKKKKKKKK.
................
................`);

const potionXp = art('potion_xp', 16, 16, `
................
......KKKK......
......KttK......
.....KKKKKK.....
......KvvK......
......KvvK......
.....KvvvvK.....
....KvvvvvvK....
...KvWvvvvvvK...
...KhhgggggGK...
..KhWhggggggGK..
..KhhggWgggGGK..
..KhgggggWggGK..
...KgggggggGK...
....KKGGGGKK....
......KKKK......`);

// ------------------------------------------------------------------ stats

const hp = art('hp', 16, 16, `
................
................
..KKKK....KKKK..
.KssrrK..KrrrrK.
KsWWrrrKKrrrrrTK
KsWrrrrrrrrrrrTK
KsrrrrrrrrrrrrTK
KrrrrrrrrrrrrTTK
.KrrrrrrrrrrTTK.
..KrrrrrrrrTTK..
...KrrrrrrTTK...
....KrrrrTTK....
.....KrrTTK.....
......KTTK......
.......KK.......
................`);

const atk = art('atk', 16, 16, `
................
.............KK.
............KFFK
...........KFFfK
..........KFFfK.
.........KFFfK..
........KFFfK...
.......KFFfK....
..KK..KFFfK.....
..KcKKFFfK......
...KcbFfK.......
....KbcK........
...KtKbcK.......
..KtK.KKK.......
.KbK............
..K.............`);

const def = art('def', 16, 16, `
................
..KKKKKKKKKKKK..
.KccccccccccccK.
.KcvvvvuuuuuUcK.
.KcvWvvuuuuuUcK.
.KcvvvuuuuuuUcK.
.KcvvuuuuuuuUcK.
.KcvuuuuuuuUUcK.
.KcuuuuuuuuUUbK.
..KcuuuuuuUUbK..
..KcuuuuuUUUbK..
...KcuuuUUUbK...
....KcuUUUbK....
.....KbbbbK.....
......KKKK......
................`);

const spd = art('spd', 16, 16, `
................
................
.....KKKKK......
K....KdddK......
KWK..KdttK......
KWWK.KdttK......
KWWWKKdttK......
.KWWWKdttKK.....
..KFWKdtttdKK...
...KKKdttttddK..
....KBtttttttBK.
....KBBtttttBBK.
....KBBBBBBBBBK.
....KKKKKKKKKKK.
................
................`);

const critRate = art('crit_rate', 16, 16, `
.......KK.......
......KLLK......
......KLLK......
.....KLLllK.....
.....KLWllK.....
...KKLLWWllKK...
.KKLLLWWWWlllKK.
KLLLWWWWWWWWlllK
KlllWWWWWWWWlYYK
.KKlllWWWWlYYKK.
...KKllWWlYKK...
.....KllYYK.....
.....KllYYK.....
......KlYK......
......KlYK......
.......KK.......`);

const critDmg = art('crit_dmg', 16, 16, `
.......KK.......
......KooK......
..KK..KooK..KK..
.KooK.KolK.KooK.
.KoolKKllKKlooK.
..KollllllllOK..
.KKKllLLLLllKKK.
KoolllLWWLlllOOK
KoollLLWWLLllOOK
.KKKllLLLLllKKK.
..KollllllllOK..
.KoolKKllKKlOOK.
.KooK.KolK.KOOK.
..KK..KOOK..KK..
......KOOK......
.......KK.......`);

const acc = art('acc', 16, 16, `
................
............KKK.
....KKKKKK.KccK.
..KKrrrrrrKcbK..
.KrrwwwwwKcbKK..
.KrwwrrrKcbKrK..
KrrwrrwKcbKwrrK.
KrwwrwKcbKrwwrK.
KrwwrwwKKrrwwrK.
KrwwrrwwrrrwwrK.
KrrwwrrrrrwwrrK.
.KrwwwrrrwwwrK..
.KrrwwwwwwwrrK..
..KKrrrrrrrKK...
....KKKKKKK.....
................`);

const res = art('res', 16, 16, `
................
......KKKK......
....KKyyxxKK....
..KKyyxxxxxxKK..
.KyyxxxWWxxxxVK.
.KyxxxxWWxxxxVK.
.KyxxWWWWWWxxVK.
.KxxxWWWWWWxxVK.
.KxxxxxWWxxxVVK.
.KxxxxxWWxxxVVK.
.KxxxxxWWxxVVVK.
..KKxxxxxxVVKK..
....KKxxVVKK....
......KKKK......
................
................`);

const power = art('power', 16, 16, `
................
....KKKKKKKK....
...KceKceKceK...
..KKcbKcbKcbKK..
.KcKcbKcbKcbKcK.
.KbKcbKcbKcbKbK.
.KbKKKKKKKKKKbK.
.KcceeccccccbbK.
.KcccccccccbbaK.
.KbcccccccbbaaK.
..KbbbbbbbbaaK..
..KKKKKKKKKKKK..
...KccccccbbK...
...KbbbbbbbaK...
...KKKKKKKKKK...
................`);

// --------------------------------------------------------------- elements

const elFire = art('el_fire', 16, 16, `
................
.......K........
......KoK.......
......KooK......
.....KoooK..K...
....KooloK.KoK..
....KollooKKoK..
...KoolllooooK..
...KollLlloooK..
..KoolLLLlooOK..
..KolLLWLLloOK..
..KolLWWWLloOK..
..KOolLWWLloOK..
...KOollllOOK...
....KKOOOOKK....
......KKKK......`);

const elFrost = art('el_frost', 16, 16, `
.......KK.......
..KK..KizK..KK..
.KiiK.KizK.KzzK.
.KiiiKKizKKzzzK.
..KiiiKizKzzzK..
...KiiiizzzzK...
.KKKKiiWWzzKKKK.
KiiiiiWWWWzzzzzK
KzzzzzWWWWZZZZZK
.KKKKzzWWZZKKKK.
...KzzzzZZZZK...
..KzzzKzZKZZZK..
.KzzzKKzZKKZZZK.
.KzzK.KzZK.KZZK.
..KK..KzZK..KK..
.......KK.......`);

const elNature = art('el_nature', 16, 16, `
................
..........KKKK..
........KKhhgK..
......KKhhhggK..
.....KhhhhgggK..
....KhhhhgGggK..
...KhhhhgGgggK..
...KhhhgGggggK..
..KhhhgGgggGK...
..KhhgGggggGK...
..KhgGgggGGK....
..KgGggGGGK.....
.KtKgGGGKK......
.KtKKKKK........
KtK.............
.K..............`);

const elStorm = art('el_storm', 16, 16, `
................
........KKKKKK..
.......KLLllK...
......KLLllK....
.....KLLllK.....
....KLLllK......
...KLLlllKKKK...
..KLLlllllllK...
..KKKKKlllYK....
......KllYK.....
.....KllYK......
....KllYK.......
....KlYK........
...KlYK.........
...KKK..........
................`);

const elLight = art('el_light', 16, 16, `
.......KK.......
..K...KeeK...K..
.KeK..KeeK..KeK.
..KeK..KK..KeK..
...K..KKKK..K...
.....KeeecK.....
.KK.KeWWeccK.KK.
KeeKKeWeeccKKeeK
KeeKKeeecccKKccK
.KK.KeeccccK.KK.
.....KcccbK.....
...K..KKKK..K...
..KeK..KK..KcK..
.KeK..KccK..KcK.
..K...KccK...K..
.......KK.......`);

const elShadow = art('el_shadow', 16, 16, `
................
.....KKKKK......
...KKyyxxxKK....
..KyyxxxKKKK....
.KyyxxxKK.......
.KyxxxK....K....
KyxxxxK...KyK...
KyxxxK...KyWyK..
KxxxxK....KyK...
KxxxxxK....K....
KxxxxxxKK.....K.
.KxxxxxxxKKKKKVK
.KVxxxxxxxxxxVK.
..KVVxxxxxxVVK..
...KKVVVVVVKK...
.....KKKKKK.....`);

// -------------------------------------------------------------- affinities

/** Affinity ramps, dark -> light. The third tone is the affinity's key colour. */
const AFFINITY = {
  might: ['#6e1a18', '#a8302a', '#e0503c', '#ffb09a'],
  guile: ['#145a30', '#2a8a48', '#4cc46a', '#b4f5c0'],
  arcana: ['#173a78', '#2a66c0', '#4c9cf0', '#c2e4ff'],
  rift: ['#3a1c78', '#6a3ec0', '#a56cf0', '#e6d0ff'],
} satisfies Record<string, [string, string, string, string]>;

/** Might: a clenched gauntlet, knuckles up. */
const afMight = ramped(
  art('af_might', 16, 16, `
...KK.KK.KK.KK..
..K44K44K44K33K.
..K43K43K43K32K.
..K33K33K33K22K.
.KKKKKKKKKKK22K.
K4443333332K22K.
K4333333222K21K.
K3333222221K21K.
.KKKKKKKKKKK21K.
..K3333222221K..
..K3222222211K..
...KKKKKKKKKK...
..K4443333222K..
..K3332222111K..
...KKKKKKKKKK...
................`),
  'af_might',
  AFFINITY.might,
);

/** Guile: a broad dagger held point-up, edge catching the light. */
const afGuile = ramped(
  art('af_guile', 16, 16, `
.KK.............
K44KK...........
K4443KK.........
.K44433KK.......
.K3443332K......
..K3443322K.....
...K334332K.KK..
....K33322KK32K.
.....KK322K321K.
.......K2K321K..
......KK1321K...
.....K3K321KK...
....K32KKK2332K.
....KKK...K221K.
...........K21K.
............KK..`),
  'af_guile',
  AFFINITY.guile,
);

/** Arcana: a four-pointed rune star with a white heart and two small sparks. */
function afArcana(): AtlasEntry {
  const r = AFFINITY.arcana;
  const c = new Canvas(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const dx = x - 7.5;
      const dy = y - 7.5;
      if (Math.abs(dx) ** 0.62 + Math.abs(dy) ** 0.62 > 7 ** 0.62) continue;
      const d = Math.hypot(dx, dy);
      const lit = -(dx + dy);
      c.set(x, y, hex(d < 1.3 ? '#ffffff' : d < 2.4 ? r[3] : lit > 2.5 ? r[3] : lit > -1.5 ? r[2] : r[1]));
    }
  c.outline(hex(PAL.K));
  for (const [x, y] of [[2, 2], [13, 13]]) {
    c.set(x, y, hex(r[3]));
    for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (c.get(x + ox, y + oy)[3] === 0) c.set(x + ox, y + oy, hex(PAL.K));
  }
  return { name: 'af_arcana', canvas: c };
}

/** Rift: a two-armed vortex around a white-hot eye. */
function afRift(): AtlasEntry {
  const r = AFFINITY.rift;
  const c = new Canvas(16, 16);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const dx = x - 7.5;
      const dy = y - 7.5;
      const d = Math.hypot(dx, dy);
      if (d < 2.3) {
        c.set(x, y, hex(d < 1.3 ? '#ffffff' : r[3]));
        continue;
      }
      if (d > 7.5) continue;
      // two spiral arms that thin out toward the rim
      if (Math.sin(2 * (Math.atan2(dy, dx) - 0.7 * d)) <= -0.18 + (d / 7.5) * 0.75) continue;
      const lit = -(dx + dy);
      c.set(x, y, hex(d < 3.4 || lit > 4 ? r[3] : lit > -4 ? r[2] : r[1]));
    }
  return { name: 'af_rift', canvas: c.outline(hex(PAL.K)) };
}

// ------------------------------------------------------------------ roles

const DISC_ROWS = [6, 10, 12, 12, 14, 14, 14, 14, 14, 14, 12, 12, 10, 6];

export function disc(ramp: [string, string, string, string]): Canvas {
  const c = new Canvas(16, 16);
  const inDisc = (x: number, y: number) => {
    const w = DISC_ROWS[y - 1];
    return w !== undefined && x >= 8 - w / 2 && x < 8 + w / 2;
  };
  for (let y = 1; y < 15; y++)
    for (let x = 1; x < 15; x++) {
      if (!inDisc(x, y)) continue;
      const edge = !inDisc(x - 1, y) || !inDisc(x + 1, y) || !inDisc(x, y - 1) || !inDisc(x, y + 1);
      // light from the top-left: bright rim there, dark rim opposite
      const lit = 7.5 - x + (7.5 - y);
      let col = ramp[2];
      if (edge) col = lit > 2 ? ramp[3] : lit < -2 ? ramp[0] : ramp[1];
      else if (lit < -6) col = ramp[1];
      c.set(x, y, hex(col));
    }
  return c.outline(hex(PAL.K));
}

function role(name: string, ramp: [string, string, string, string], glyph: string[]): AtlasEntry {
  const c = disc(ramp);
  const ox = Math.floor((16 - glyph[0].length) / 2);
  const oy = Math.floor((16 - glyph.length) / 2);
  // drop shadow first, then the glyph
  c.stamp(glyph, { w: ramp[0], p: ramp[0] }, ox, oy + 1);
  c.stamp(glyph, PAL, ox, oy);
  return { name, canvas: c };
}

const ROLE_SWORD = ['...ww...', '...ww...', '...ww...', '...ww...', '...ww...', '.wwwwww.', '...pp...', '...pp...', '...ww...'];
const ROLE_SHIELD = ['wwwwwwww', 'w......w', 'w......w', 'w......w', 'w......w', '.w....w.', '.ww..ww.', '..wwww..', '...ww...'];
const ROLE_CROSS = ['...ww...', '...ww...', '...ww...', 'wwwwwwww', 'wwwwwwww', '...ww...', '...ww...', '...ww...'];
const ROLE_EYE = ['..wwww..', '.ww..ww.', 'ww.ww.ww', 'w.wwww.w', 'ww.ww.ww', '.ww..ww.', '..wwww..'];

// ------------------------------------------------------------------ stars

const STAR = `
....KK....
...KecK...
...KecK...
KKKKccKKKK
KeccccccbK
.KccccbbK.
..KcccbK..
..KccbbK..
.KcbKKbbK.
.KKK..KKK.`;

const star = art('star', 10, 10, STAR);
const starBlue = art('star_blue', 10, 10, STAR, { e: PAL.i, c: PAL.z, b: PAL.Z });
const starEmpty = art('star_empty', 10, 10, STAR, { K: '#3a4058', e: '#1b2040', c: '#12152b', b: '#0d1022' });

export function buildItemIcons(): AtlasEntry[] {
  return [
    out(gold),
    out(gem),
    ...shards(),
    out(starstone),
    out(soulfire),
    out(ramped(tomeBase, 'tome_rare', RAMPS.blue)),
    out(ramped(tomeBase, 'tome_epic', RAMPS.purple)),
    out(ramped(tomeBase, 'tome_legendary', ['#7a4a1a', '#c8892a', '#f2c14e', '#fff0b0'], { e: '#ff9a8f', c: '#e5484d', b: '#b0303a' })),
    out(starOre),
    out(aether),
    out(skillPoint),
    out(xp),
    out(potionXp),
    out(hp),
    out(atk),
    out(def),
    out(spd),
    out(critRate),
    out(critDmg),
    out(acc),
    out(res),
    out(power),
    out(elFire),
    out(elFrost),
    out(elNature),
    out(elStorm),
    out(elLight),
    out(elShadow),
    out(afMight),
    out(afGuile),
    afArcana(),
    afRift(),
    role('role_attacker', RAMPS.red, ROLE_SWORD),
    role('role_defender', RAMPS.blue, ROLE_SHIELD),
    role('role_support', RAMPS.green, ROLE_CROSS),
    role('role_controller', RAMPS.purple, ROLE_EYE),
    out(star),
    out(starBlue),
    out(starEmpty),
  ];
}
