import type { CurrencyId, Drops } from './currencies';
import { MUSIC } from './fx';
import { STATUSES } from './statuses';
import type { Affinity, Element, GearRarity, Mods, PassiveDef, SkillDef, Stats, StatusId } from './types';

/**
 * Raids: one huge boss, fought away from the march by up to eight champions in
 * three rows. Every try costs a Raid Key, and the damage of that one try alone
 * picks the chest (tries never add up). Killing the boss pays the best chest and
 * closes the raid until the daily reset (midnight, German time).
 * Design: docs/GDD.md (Raids). Tuning: docs/BALANCE.md, `npm run raids`.
 */

export type RaidId = 'worldbreaker' | 'devourer';

/** Raid Keys come only with time: three every six hours. */
export const RAID_KEYS = {
  /** Keys held at most; time spent full is lost. */
  max: 3,
  /** One key every two hours. */
  everyMs: 2 * 60 * 60 * 1000,
};

export interface RaidRowDef {
  id: 'front' | 'middle' | 'back';
  name: string;
  /** Champions the row holds. */
  places: number;
  /** Tooltip: what standing here means. */
  desc: string;
  /** Always on while the champion stands in the row. */
  mods: Partial<Mods>;
  icon: string;
}

/**
 * The raid formation, front first. The boss's basic attacks land on the front
 * row; some of its skills sweep a whole row, the front or the back one. A row
 * whose champions have all fallen no longer counts: the next one is the front.
 */
export const RAID_ROWS: RaidRowDef[] = [
  { id: 'front', name: 'Front Row', places: 2, desc: 'Takes the boss’s blows first. DEF +25%.', mods: { defPct: 0.25 }, icon: 'gl_shield' },
  { id: 'middle', name: 'Middle Row', places: 3, desc: 'Safe from the blows aimed at the front and the back. Damage +10%.', mods: { dmgDealtPct: 0.1 }, icon: 'gl_slash' },
  { id: 'back', name: 'Back Row', places: 3, desc: 'Out of reach of the boss’s basic attack. Heals and shields +20%.', mods: { healDonePct: 0.2 }, icon: 'gl_heart' },
];

/** Places in the formation, and the row (0 front, 1 middle, 2 back) of each, front-left first. */
export const RAID_PLACES = RAID_ROWS.flatMap((row, r) => Array.from({ length: row.places }, () => r));
export const RAID_SQUAD = RAID_PLACES.length;

/** Every this many of its own turns a raid boss gains a stack of Fury (status `raidEnrage`). */
export const RAID_ENRAGE_EVERY = 20;
/** A safety net: no raid outlasts this many turns (everyone's), however it goes. */
export const RAID_MAX_TURNS = 6000;

/** Fury: the clock of every raid. */
export const RAID_FURY: PassiveDef = {
  id: 'raid_fury',
  name: 'Fury',
  desc: `Every ${RAID_ENRAGE_EVERY} turns it gains a stack of Fury: ${STATUSES.raidEnrage.desc.split(': ')[1]}`,
  icon: 'gl_flame',
  triggers: [{ on: 'turnStart', every: RAID_ENRAGE_EVERY, effects: [{ type: 'status', status: 'raidEnrage', turns: 1, target: 'self' }], fx: 'telegraphs/boss-roar-wave' }],
};

export interface RaidBossDef {
  name: string;
  sprite: string;
  /** Size next to a champion. */
  scale: number;
  /**
   * The boss changes its affinity every German day at midnight, along this
   * cycle (day number modulo its length). No two days in a row are alike.
   */
  affinities: Affinity[];
  /** Colours its skill tiles in the Raids menu. */
  element: Element;
  stats: Stats;
  basic: SkillDef;
  /** Lowest priority first: when several are ready the last one is used. */
  skills: SkillDef[];
  /** Turns until each skill is first ready (index 0 = the basic attack), so the fight opens slowly. */
  opening: number[];
  passive: PassiveDef;
}

export interface RaidChestDef {
  /** 1..5; chest 5 is for the kill. */
  tier: number;
  name: string;
  drops: Drops;
  /** Gear pieces, from..to. */
  gear: [number, number];
  /** Rarity weights of each piece. */
  rarity: Partial<Record<GearRarity, number>>;
  /** Stars of each piece, picked evenly from the list. */
  stars: number[];
}

export interface RaidDef {
  id: RaidId;
  /** Full name: "Ghor’Malag, the Worldbreaker". */
  name: string;
  /** Short name for buttons and bars. */
  short: string;
  /** The boss's epithet, over its name in the entrance banner. */
  title: string;
  /** The arena, as a place name. */
  place: string;
  lore: string;
  /** Commander level that opens it. */
  level: number;
  backdrop: string;
  music: string;
  ambience: string;
  boss: RaidBossDef;
  /** Damage in one try that earns chests 1 to 4. Chest 5 is the kill. */
  thresholds: [number, number, number, number];
  chests: RaidChestDef[];
  /** What it pays besides gear, for the list. */
  pays: CurrencyId[];
  /** What the fight asks of the squad, for the detail view. */
  tips: string[];
}

/** The chests every raid shares in looks and gear odds; the currencies and stars are the raid's. */
const CHEST_NAMES = ['Iron Chest', 'Silver Chest', 'Royal Chest', 'Golden Chest', 'Mythic Hoard'];
const CHEST_GEAR: Pick<RaidChestDef, 'gear' | 'rarity'>[] = [
  { gear: [1, 1], rarity: { epic: 79, legendary: 20, mythical: 1 } },
  { gear: [1, 2], rarity: { epic: 65, legendary: 32, mythical: 3 } },
  { gear: [2, 2], rarity: { epic: 45, legendary: 48, mythical: 7 } },
  { gear: [2, 3], rarity: { epic: 25, legendary: 63, mythical: 12 } },
  { gear: [3, 3], rarity: { legendary: 75, mythical: 25 } },
];
const chests = (drops: Drops[], stars: number[][]): RaidChestDef[] =>
  CHEST_NAMES.map((name, i) => ({ tier: i + 1, name, drops: drops[i], stars: stars[i], ...CHEST_GEAR[i] }));

const big = (id: string, name: string, desc: string, icon: string, cooldown: number, target: SkillDef['target'], effects: SkillDef['effects'], fx: SkillDef['fx']): SkillDef => ({
  id,
  name,
  desc,
  icon,
  cooldown,
  target,
  effects,
  fx,
});

const status = (id: StatusId, turns: number, chance: number, target?: SkillDef['target']) => ({ type: 'status' as const, status: id, turns, chance, ...(target ? { target } : {}) });

// ------------------------------------------------------------ the bosses

const WORLDBREAKER: RaidDef = {
  id: 'worldbreaker',
  name: 'Ghor’Malag, the Worldbreaker',
  short: 'Ghor’Malag',
  title: 'The Worldbreaker',
  place: 'The Worldforge',
  lore: 'A titan of obsidian chained beneath the mountain to beat new worlds into shape. The chains broke. Its heart still burns, and every blow of its hammer cracks the ground for a mile.',
  level: 50,
  backdrop: 'raid_forge',
  music: MUSIC.raidForge,
  ambience: 'volcano',
  boss: {
    name: 'Ghor’Malag',
    sprite: 'ghormalag',
    scale: 2.6,
    element: 'fire',
    affinities: ['might', 'arcana', 'guile', 'rift', 'arcana', 'might', 'guile', 'arcana', 'rift', 'guile', 'might', 'rift'],
    stats: { hp: 8_000_000, atk: 2600, def: 1300, spd: 112, critRate: 15, critDmg: 50, acc: 140, res: 60 },
    basic: big(
      'ghor_hammer',
      'Obsidian Hammer',
      'Smashes a champion in the front row. 35% chance to Armor Break for 2 turns.',
      'gl_smash',
      0,
      'enemyFront',
      [{ type: 'damage', mult: 2 }, status('armorBreak', 2, 0.35)],
      { kind: 'cast', cast: 'telegraphs/attack-glint', impact: 'melee/hammer-smash', area: 'impacts/crater-impact', sfxCast: 'stone_jump', sfxHit: 'stone_land', shake: 0.6 },
    ),
    skills: [
      big(
        'ghor_cleave',
        'Magma Cleave',
        'A sweep of molten stone across the whole front row. 60% chance to Burn for 2 turns.',
        'gl_flame',
        3,
        'frontRow',
        [{ type: 'damage', mult: 1.7 }, status('burn', 2, 0.6)],
        { kind: 'cast', cast: 'fire/fire-cast', area: 'fire/fire-wall', impact: 'fire/fireball-impact', sfxCast: 'firespray', sfxHit: 'fireball', shake: 0.7 },
      ),
      big(
        'ghor_meteors',
        'Meteor Rain',
        'Hurls burning rock at the back row, twice. 30% chance to Stun for 1 turn.',
        'gl_burst',
        4,
        'backRow',
        [{ type: 'damage', mult: 0.75, hits: 2 }, status('stun', 1, 0.3)],
        { kind: 'cast', cast: 'telegraphs/meteor-shadow', impact: 'fire/meteor-strike', sfxCast: 'rock_meteor_throw', sfxHit: 'rock_meteor_swarm', shake: 0.9 },
      ),
      big(
        'ghor_quake',
        'Worldbreaker Quake',
        'Brings the hammer down on the world: hits every champion and pushes their turn meters back by 30%.',
        'gl_smash',
        5,
        'allEnemies',
        [
          { type: 'damage', mult: 0.9 },
          { type: 'turnMeter', amount: -30, target: 'hitTargets' },
        ],
        { kind: 'cast', cast: 'telegraphs/ground-crack-warn', area: 'impacts/ground-slam', impact: 'nature/rockfall', sfxCast: 'rock_wall', sfxHit: 'stone_land', shake: 1, cutIn: true },
      ),
      big(
        'ghor_chains',
        'Chains of the Forge',
        'Lashes the champion with the highest ATK. 85% chance each to Silence and Weaken for 2 turns.',
        'gl_chain',
        6,
        'enemyHighestAtk',
        [{ type: 'damage', mult: 1.4 }, status('silence', 2, 0.85), status('weaken', 2, 0.85)],
        { kind: 'cast', cast: 'shadow/spectral-chains', impact: 'melee/whip-crack', sfxCast: 'portcullis_gate', sfxHit: 'sword_blocked', shake: 0.5 },
      ),
    ],
    opening: [0, 2, 3, 4, 5],
    passive: {
      id: 'ghor_heart',
      name: 'Molten Heart',
      desc: 'Immune to Burn, Stun, Freeze, Shock, Provoke and Silence; its turn meter cannot be pushed back. Below half HP the heart erupts: every champion may Burn and Ghor’Malag gains a stack of Fury.',
      icon: 'gl_flame',
      immune: ['burn', 'stun', 'freeze', 'shock', 'provoke', 'silence'],
      immuneTm: true,
      triggers: [
        {
          on: 'onHpBelow',
          hpBelow: 0.5,
          effects: [status('burn', 2, 0.8, 'allEnemies'), { type: 'status', status: 'raidEnrage', turns: 1, target: 'self' }],
          fx: 'fire/lava-burst',
        },
      ],
    },
  },
  thresholds: [250_000, 1_000_000, 3_000_000, 5_000_000],
  chests: chests(
    [
      { gold: 15_000, soulfire: 50 },
      { gold: 35_000, soulfire: 115 },
      { gold: 70_000, soulfire: 215 },
      { gold: 120_000, soulfire: 350 },
      { gold: 250_000, soulfire: 750 },
    ],
    [[4], [4, 5], [5], [5, 6], [6]],
  ),
  pays: ['gold', 'soulfire'],
  tips: [
    'Immune to Burn, Stun, Silence and turn meter pushes. Poison, Bleed, Weaken, Slow and Armor Break still work.',
    'Its hammer lands on the front row: put your toughest champions there.',
    'Meteor Rain stuns the back row: Immunity, cleanses and RES help.',
    'Below half HP it erupts: be ready to heal through the Burn.',
  ],
};

const DEVOURER: RaidDef = {
  id: 'devourer',
  name: 'Xal’Veryth, the Devourer of Souls',
  short: 'Xal’Veryth',
  title: 'The Devourer of Souls',
  place: 'The Soulthrone',
  lore: 'An emperor who would not die, crowned in six horns, ruling a court of the souls he has eaten. His scythe does not cut flesh. It cuts the thread that holds a soul to it.',
  level: 100,
  backdrop: 'raid_soul',
  music: MUSIC.raidSoul,
  ambience: 'cave',
  boss: {
    name: 'Xal’Veryth',
    sprite: 'xalveryth',
    scale: 2.6,
    element: 'shadow',
    affinities: ['rift', 'might', 'arcana', 'guile', 'might', 'guile', 'rift', 'might', 'arcana', 'rift', 'arcana', 'guile'],
    stats: { hp: 15_000_000, atk: 3400, def: 1500, spd: 124, critRate: 20, critDmg: 60, acc: 200, res: 100 },
    basic: big(
      'xal_reap',
      'Soul Reap',
      'A sweep of the scythe across the front row. 25% chance to Curse for 2 turns.',
      'gl_scythe',
      0,
      'frontRow',
      [{ type: 'damage', mult: 1.3 }, status('curse', 2, 0.25)],
      { kind: 'cast', cast: 'telegraphs/attack-glint', impact: 'melee/scythe-reap', sfxCast: 'sword_attack', sfxHit: 'spell_impact', shake: 0.5 },
    ),
    skills: [
      big(
        'xal_dirge',
        'Wailing Dirge',
        'The souls he holds scream at every champion. 35% chance to Silence for 1 turn.',
        'gl_skull',
        3,
        'allEnemies',
        [{ type: 'damage', mult: 0.75 }, status('silence', 1, 0.35)],
        { kind: 'cast', cast: 'shadow/shadow-cast', area: 'shadow/soul-harvest', impact: 'shadow/ghost-wisp', sfxCast: 'gate_close', sfxHit: 'spell_impact', shake: 0.6 },
      ),
      big(
        'xal_devour',
        'Devour',
        'Tears at the weakest champion: much more damage below 30% HP. On a kill he heals 1% of his HP and takes a Soul.',
        'gl_vortex',
        4,
        'enemyLowestHp',
        [
          { type: 'damage', mult: 2.6, execute: { below: 0.3, mult: 2 } },
          { type: 'heal', pctMaxHp: 0.01, target: 'self', when: 'onKill' },
          { type: 'status', status: 'souls', turns: 1, target: 'self', when: 'onKill' },
        ],
        { kind: 'cast', cast: 'shadow/void-rift', impact: 'shadow/soul-drain', sfxCast: 'rift_thunder', sfxHit: 'spell_impact', shake: 0.8 },
      ),
      big(
        'xal_tide',
        'Grave Tide',
        'The dead rise under the back row: pushes their turn meters back by 25%. 50% chance to Curse for 2 turns.',
        'gl_wave',
        5,
        'backRow',
        [{ type: 'damage', mult: 1.5 }, status('curse', 2, 0.5), { type: 'turnMeter', amount: -25, target: 'hitTargets' }],
        { kind: 'cast', cast: 'shadow/necro-summon-circle', area: 'shadow/grave-rise', impact: 'shadow/bone-spike-erupt', sfxCast: 'portcullis_gate', sfxHit: 'rock_wall', shake: 0.8, cutIn: true },
      ),
      big(
        'xal_crown',
        'Crown of Night',
        'Wraps himself in night: throws off up to 3 debuffs and gains Defense Up for 2 turns.',
        'gl_crown',
        6,
        'self',
        [
          { type: 'cleanse', count: 3, target: 'self' },
          { type: 'status', status: 'defUp', turns: 2, target: 'self' },
        ],
        { kind: 'cast', cast: 'holy/halo-crown', ally: 'arcane/mana-shield', sfxCast: 'firebuff', shake: 0.3 },
      ),
    ],
    opening: [0, 2, 3, 4, 6],
    passive: {
      id: 'xal_halo',
      name: 'Soul Halo',
      desc: 'Immune to Poison, Bleed, Stun, Freeze, Shock and Provoke; his turn meter cannot be pushed back. Takes a Soul from every champion that falls: +10% ATK each.',
      icon: 'gl_moon',
      immune: ['poison', 'bleed', 'stun', 'freeze', 'shock', 'provoke'],
      immuneTm: true,
      triggers: [{ on: 'onEnemyDeath', effects: [{ type: 'status', status: 'souls', turns: 1, target: 'self' }], fx: 'shadow/soul-harvest' }],
    },
  },
  thresholds: [500_000, 1_800_000, 4_500_000, 9_000_000],
  chests: chests(
    [
      { starstones: 60, tome_epic: 1 },
      { starstones: 130, tome_epic: 1, tome_rare: 2 },
      { starstones: 240, tome_epic: 2, tome_rare: 2 },
      { starstones: 380, tome_epic: 2, tome_legendary: 1 },
      { starstones: 700, tome_epic: 3, tome_legendary: 2 },
    ],
    [[5], [5, 6], [6], [6], [6]],
  ),
  pays: ['starstones', 'tome_epic', 'tome_legendary'],
  tips: [
    'Immune to Poison, Bleed, Stun and turn meter pushes. Burn, Weaken, Slow and Armor Break still work, until Crown of Night throws them off.',
    'Every champion that falls makes him stronger: keep everyone standing, revive the fallen.',
    'Curse cuts healing: cleanse it, or bring shields.',
    'Devour hunts the weakest: heal whoever drops low.',
  ],
};

export const RAIDS: RaidDef[] = [WORLDBREAKER, DEVOURER];
export const RAID_BY_ID = Object.fromEntries(RAIDS.map((r) => [r.id, r])) as Record<RaidId, RaidDef>;
