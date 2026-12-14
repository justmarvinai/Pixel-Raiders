import type { GearFilter, GearRarity, GearSetDef, GearSetId, GearSlot, GearStat, GearStatDef } from './types';

/**
 * Gear: slots, stats, the fourteen sets and every number of the three upgrade
 * tracks (upgrade, enhance, awaken), selling, salvaging and drops.
 * Design: docs/GDD.md §7. Tuning: docs/BALANCE.md.
 */

export const GEAR_SLOTS: GearSlot[] = ['weapon', 'helmet', 'chestplate', 'gauntlets', 'boots', 'shield'];

/** Gear rarities, commonest first. Mythical (red) drops only from Raids (src/data/raids.ts). */
export const GEAR_RARITIES: GearRarity[] = ['common', 'rare', 'epic', 'legendary', 'mythical'];

export const SLOT_NAMES: Record<GearSlot, string> = {
  weapon: 'Weapon',
  helmet: 'Helmet',
  chestplate: 'Chestplate',
  gauntlets: 'Gauntlets',
  boots: 'Boots',
  shield: 'Shield',
};

/**
 * Values at 6 stars; lower stars take a share of them (GEAR.starScale). Flat
 * HP/ATK/DEF follow the `flat` curve, which grows about as fast as champions
 * do, so a weapon stays worth roughly a quarter of its wearer's ATK at every
 * tier. Percentages and points follow the gentler `rel` curve.
 */
export const GEAR_STATS: Record<GearStat, GearStatDef> = {
  hp: { label: 'HP', icon: 'hp', pct: false, curve: 'flat', main: 3200, sub: 160 },
  atk: { label: 'ATK', icon: 'atk', pct: false, curve: 'flat', main: 320, sub: 16 },
  def: { label: 'DEF', icon: 'def', pct: false, curve: 'flat', main: 200, sub: 10 },
  hpPct: { label: 'HP%', icon: 'hp', pct: true, curve: 'rel', main: 0.4, sub: 0.04 },
  atkPct: { label: 'ATK%', icon: 'atk', pct: true, curve: 'rel', main: 0.4, sub: 0.04 },
  defPct: { label: 'DEF%', icon: 'def', pct: true, curve: 'rel', main: 0.4, sub: 0.04 },
  spdPct: { label: 'SPD%', icon: 'spd', pct: true, curve: 'rel' },
  spd: { label: 'SPD', icon: 'spd', pct: false, curve: 'rel', main: 25, sub: 3 },
  critRate: { label: 'C.RATE', icon: 'crit_rate', pct: false, curve: 'rel', main: 35, sub: 3 },
  critDmg: { label: 'C.DMG', icon: 'crit_dmg', pct: false, curve: 'rel', main: 45, sub: 4 },
  acc: { label: 'ACC', icon: 'acc', pct: false, curve: 'rel', main: 60, sub: 6 },
  res: { label: 'RES', icon: 'res', pct: false, curve: 'rel', main: 60, sub: 6 },
};

/** The main stat each slot can roll, equally likely. */
export const MAIN_STATS: Record<GearSlot, GearStat[]> = {
  weapon: ['atk'],
  helmet: ['hp'],
  chestplate: ['def'],
  gauntlets: ['critRate', 'critDmg', 'atkPct', 'acc'],
  boots: ['spd', 'atkPct', 'hpPct', 'defPct'],
  shield: ['hpPct', 'defPct', 'res'],
};

/** Every main stat an item can have, in slot order. */
export const ALL_MAINS: GearStat[] = [...new Set(Object.values(MAIN_STATS).flat())];

/** Substat pool. An item never rolls its main stat or the same substat twice. */
export const SUB_STATS: GearStat[] = ['hp', 'atk', 'def', 'hpPct', 'atkPct', 'defPct', 'spd', 'critRate', 'critDmg', 'acc', 'res'];

export const GEAR = {
  maxStars: 6,
  maxLevel: 20,
  maxAwaken: 6,
  maxSubs: 4,
  /** Share of the 6-star value by star count (index = stars). */
  starScale: {
    flat: [0, 0.1, 0.2, 0.35, 0.55, 0.77, 1],
    rel: [0, 0.4, 0.5, 0.62, 0.75, 0.87, 1],
  },
  /** Main stat at +L = full value x (levelBase + (1 - levelBase) x L / 20). */
  levelBase: 0.25,
  /** Substats an item starts with, by rarity. Mythical items come with all four. */
  startSubs: { common: 0, rare: 1, epic: 2, legendary: 3, mythical: 4 } as Record<GearRarity, number>,
  /** The main stat and every substat of an item, x this by rarity: Mythical gear has the best base stats. */
  rarityPower: { common: 1, rare: 1, epic: 1, legendary: 1, mythical: 1.25 } as Record<GearRarity, number>,
  /** At these levels a substat is added, or a random one boosted once there are four. */
  subLevels: [5, 10, 15, 20],
  /** Quality of one substat roll, in percent of the average value. */
  rollQuality: [80, 120] as const,

  upgrade: {
    /**
     * Chance to go from +L to +L+1 (index = L). A failure costs the gold but never
     * destroys or downgrades the item, and adds the base chance again to the next
     * attempt (35% -> 70% -> 100%).
     */
    chance: [1, 1, 1, 1, 1, 1, 1, 1, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65, 0.6, 0.55, 0.5, 0.45, 0.4, 0.35],
    /** Gold per attempt = gold[stars] x rarityCost[rarity] x (L + 1) ^ goldExp. */
    gold: [0, 4, 10, 22, 45, 80, 130],
    goldExp: 1.6,
    /** Rarer gear is dearer to upgrade (gold is what a squad spends between ascensions, so the steps stay modest). */
    rarityCost: { common: 1, rare: 1.15, epic: 1.35, legendary: 1.7, mythical: 2.2 } as Record<GearRarity, number>,
  },

  /** Raise the star tier: every value of the item grows with it (index = current stars). */
  enhance: {
    ore: [0, 10, 25, 60, 150, 400],
    gold: [0, 1000, 4000, 15000, 50000, 150000],
  },

  /** Blue stars. Each adds `mainPct` to the main stat; substats gain `subPct` at each of `subAt`. */
  awaken: {
    aether: [1, 2, 3, 5, 8, 12],
    mainPct: 0.06,
    subAt: [3, 6],
    subPct: 0.1,
  },

  /** Gold for selling = stars[stars] x rarity x (1 + perLevel x L). */
  sell: { stars: [0, 20, 50, 120, 300, 700, 1500], perLevel: 0.1 },
  /** Star Ore for salvaging = stars[stars] x rarity, plus a chance of one Aether Crystal. */
  salvage: { stars: [0, 1, 2, 4, 7, 11, 16], aether: { common: 0, rare: 0, epic: 0.15, legendary: 0.4, mythical: 1 } as Record<GearRarity, number> },
  /** Shared by selling and salvaging. */
  rarityValue: { common: 1, rare: 1.5, epic: 2.5, legendary: 4, mythical: 8 } as Record<GearRarity, number>,

  /** Unequipped items the bag holds. A drop that does not fit is sold on the spot. */
  bagSize: 300,
} as const;

/** What drops, per wave kind. */
export interface GearDropRule {
  /** Chance that the wave drops anything. */
  chance: number;
  count: number;
  /** Rarity weights. */
  rarity: Partial<Record<GearRarity, number>>;
  /** Extra stars on top of the stage's usual tier. */
  starBonus: number;
}

export const GEAR_DROPS = {
  waves: {
    normal: { chance: 0.12, count: 1, rarity: { common: 55, rare: 32, epic: 11, legendary: 2 }, starBonus: 0 },
    elite: { chance: 1, count: 1, rarity: { common: 25, rare: 45, epic: 25, legendary: 5 }, starBonus: 0 },
    midboss: { chance: 1, count: 2, rarity: { rare: 50, epic: 40, legendary: 10 }, starBonus: 0 },
    boss: { chance: 1, count: 3, rarity: { epic: 75, legendary: 25 }, starBonus: 1 },
  } satisfies Record<'normal' | 'elite' | 'midboss' | 'boss', GearDropRule>,
  /** Stars centre on base + perStage x (stage - 1), then shift by a random pick from `spread`. */
  stars: { base: 1, perStage: 0.5, spread: [-1, 0, 0, 0, 0, 1] },
  /** A stage's featured sets (StageDef.gearSets) drop this many times as often as the others. */
  featuredWeight: 3,
} as const;

// ------------------------------------------------------------------- sets

export const GEAR_SETS: Record<GearSetId, GearSetDef> = {
  warcry: { id: 'warcry', name: 'Warcry', pieces: 2, desc: '+15% ATK.', stats: { atkPct: 0.15 } },
  ironhide: { id: 'ironhide', name: 'Ironhide', pieces: 2, desc: '+15% DEF.', stats: { defPct: 0.15 } },
  immortal: {
    id: 'immortal',
    name: 'Immortal',
    pieces: 2,
    desc: '+15% HP. Heals 3% of max HP at the start of each turn (the heal does not stack).',
    stats: { hpPct: 0.15 },
    passive: {
      id: 'set_immortal',
      name: 'Immortal',
      desc: 'Heals 3% of max HP at the start of each turn.',
      icon: 'gl_heart',
      triggers: [{ on: 'turnStart', quiet: true, effects: [{ type: 'heal', pctMaxHp: 0.03, target: 'self' }] }],
    },
    power: 0.03,
  },
  swiftfoot: { id: 'swiftfoot', name: 'Swiftfoot', pieces: 2, desc: '+12% SPD.', stats: { spdPct: 0.12 } },
  keen_eye: { id: 'keen_eye', name: 'Keen Eye', pieces: 2, desc: '+12 C.RATE.', stats: { critRate: 12 } },
  executioner: { id: 'executioner', name: 'Executioner', pieces: 2, desc: '+20 C.DMG.', stats: { critDmg: 20 } },
  truesight: { id: 'truesight', name: 'Truesight', pieces: 2, desc: '+40 ACC.', stats: { acc: 40 } },
  warding: { id: 'warding', name: 'Warding', pieces: 2, desc: '+40 RES.', stats: { res: 40 } },
  bulwark: {
    id: 'bulwark',
    name: 'Bulwark',
    pieces: 4,
    desc: '+10% DEF. Starts every wave behind a shield worth 20% of max HP (3 turns).',
    stats: { defPct: 0.1 },
    passive: {
      id: 'set_bulwark',
      name: 'Bulwark',
      desc: 'Starts every wave behind a shield worth 20% of max HP.',
      icon: 'gl_shield',
      triggers: [{ on: 'waveStart', effects: [{ type: 'shield', pctMaxHp: 0.2, turns: 3, target: 'self' }], fx: 'holy/shield-bubble' }],
    },
    power: 0.06,
  },
  ember_guard: {
    id: 'ember_guard',
    name: 'Ember Guard',
    pieces: 4,
    desc: 'Attackers have a 25% chance to be Burned for 2 turns. Burning enemies deal 15% less damage to the wearer.',
    passive: {
      id: 'set_ember_guard',
      name: 'Ember Guard',
      desc: 'Attackers may catch fire; burning enemies hit softer.',
      icon: 'gl_flame',
      triggers: [{ on: 'onDamaged', chance: 0.25, effects: [{ type: 'status', status: 'burn', turns: 2, target: 'source' }], fx: 'fire/flame-ring' }],
      guard: { status: 'burn', dmgTakenPct: -0.15 },
    },
    power: 0.08,
  },
  lifedrinker: {
    id: 'lifedrinker',
    name: 'Lifedrinker',
    pieces: 4,
    desc: 'Heals for 25% of the damage dealt.',
    passive: { id: 'set_lifedrinker', name: 'Lifedrinker', desc: 'Heals for 25% of the damage dealt.', icon: 'gl_drop', aura: { scope: 'self', mods: { lifesteal: 0.25 } } },
    power: 0.1,
  },
  relentless: {
    id: 'relentless',
    name: 'Relentless',
    pieces: 4,
    desc: '18% chance of an extra turn after acting.',
    passive: {
      id: 'set_relentless',
      name: 'Relentless',
      desc: '18% chance of an extra turn after acting.',
      icon: 'gl_hourglass',
      triggers: [{ on: 'afterAction', chance: 0.18, effects: [{ type: 'extraTurn' }], fx: 'status/haste' }],
    },
    power: 0.14,
  },
  retaliation: {
    id: 'retaliation',
    name: 'Retaliation',
    pieces: 4,
    desc: '30% chance to counterattack when hit.',
    passive: { id: 'set_retaliation', name: 'Retaliation', desc: '30% chance to counterattack when hit.', icon: 'gl_fist', aura: { scope: 'self', mods: { counter: 0.3 } } },
    power: 0.1,
  },
  stunlock: {
    id: 'stunlock',
    name: 'Stunlock',
    pieces: 4,
    desc: '18% chance to Stun the enemies hit for 1 turn.',
    passive: {
      id: 'set_stunlock',
      name: 'Stunlock',
      desc: '18% chance to Stun the enemies hit.',
      icon: 'gl_bolt',
      triggers: [{ on: 'afterAction', chance: 0.18, effects: [{ type: 'status', status: 'stun', turns: 1, target: 'hitTargets' }] }],
    },
    power: 0.1,
  },
};

export const SET_ORDER: GearSetId[] = [
  'warcry',
  'ironhide',
  'immortal',
  'swiftfoot',
  'keen_eye',
  'executioner',
  'truesight',
  'warding',
  'bulwark',
  'ember_guard',
  'lifedrinker',
  'relentless',
  'retaliation',
  'stunlock',
];

/**
 * What Mass Sell and Mass Salvage take until the player changes it: Common and
 * Rare items of up to 3 stars that were never upgraded. Unknown values (a set
 * added later) count as unticked, so a filter never takes more than it shows.
 */
export const MASS_FILTER: GearFilter = {
  rarities: ['common', 'rare'],
  maxStars: 3,
  maxLevel: 0,
  slots: [...GEAR_SLOTS],
  sets: [...SET_ORDER],
  mains: [...ALL_MAINS],
  keepSubs: [],
};
