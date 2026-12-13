/**
 * The Skill Tree: a constellation of about 280 nodes in six branches around one
 * root, with about 1200 ranks in all. Every Commander level gives a Skill
 * Point; challenges give more. A point learns one rank of a node next to one
 * already learned (or next to the root). The rules are in engine/skilltree.ts.
 *
 * Every branch has the same shape, so the map reads the same everywhere:
 *
 *   root - trunk (3 minors) - inner cluster (a ring of 6 minors around a notable)
 *     left:   3 minors - a cluster of 6 around a notable - 2 minors - keystone
 *     middle: 4 minors - notable - 2 minors - keystone
 *     right:  3 minors - a cluster of 6 around a notable - 2 minors - keystone
 *
 * and two minors bridge each inner cluster to its neighbour's. What a branch
 * gives is set per section below; the layout is built from it. Node ids are
 * saved: keep them when the layout changes.
 */
import type { StatusId } from './types';

export type BranchId = 'might' | 'aegis' | 'tempo' | 'fortune' | 'summoning' | 'vigil';
export type NodeKind = 'root' | 'minor' | 'notable' | 'keystone';

/** Everything a node can give. Values per rank; see TREE_BONUS for units. */
export type TreeBonusId =
  // champion stats, as gear gives them
  | 'hpPct'
  | 'atkPct'
  | 'defPct'
  | 'spdPct'
  | 'critRate'
  | 'critDmg'
  | 'acc'
  | 'res'
  // in battle
  | 'dmgDealtPct'
  | 'dmgTakenPct'
  | 'healReceivedPct'
  | 'healDonePct'
  | 'advDmgPct'
  | 'bossDmgPct'
  | 'executeDmgPct'
  | 'counter'
  | 'startMeter'
  | 'killMeter'
  | 'waveShield'
  | 'controlImmune'
  | 'freshSkills'
  // loot
  | 'gold'
  | 'heroXp'
  | 'playerXp'
  | 'gearChance'
  | 'bossGear'
  | 'starstones'
  // summoning
  | 'shards'
  | 'soulfire'
  | 'pityCut'
  | 'topRate'
  | 'newcomer'
  // training and time away
  | 'trainingGold'
  | 'trainingXp'
  | 'trainingStarstones'
  | 'retryEase'
  | 'awayRate'
  | 'awayHours';

export type TreeBonus = Partial<Record<TreeBonusId, number>>;

export interface TreeBonusDef {
  /** How it reads: `#` is the value, signed unless `unsigned`; `{execute}` is BALANCE.combat.executeBelow. */
  text: string;
  /**
   * pct: a fraction (0.05 reads +5%). pp: percentage points (5 reads +5%).
   * flat: a number. meter: turn meter points (10 reads +10%). hours: time.
   * count: a whole number. flag: on or off, no number.
   */
  fmt: 'pct' | 'pp' | 'flat' | 'meter' | 'hours' | 'count' | 'flag';
  unsigned?: boolean;
  icon: string;
  /** Section of the bonus summary. */
  group: 'stats' | 'battle' | 'loot' | 'summon' | 'camp';
  /** Name of a minor node that gives it. */
  minor: string;
  /**
   * In-battle bonuses that are not stats count towards a champion's power: this
   * much power (as a fraction) per unit of the bonus.
   */
  power?: number;
}

export const TREE_BONUS: Record<TreeBonusId, TreeBonusDef> = {
  hpPct: { text: '# HP', fmt: 'pct', icon: 'hp', group: 'stats', minor: 'Vitality' },
  atkPct: { text: '# ATK', fmt: 'pct', icon: 'atk', group: 'stats', minor: 'Strength' },
  defPct: { text: '# DEF', fmt: 'pct', icon: 'def', group: 'stats', minor: 'Toughness' },
  spdPct: { text: '# SPD', fmt: 'pct', icon: 'spd', group: 'stats', minor: 'Swiftness' },
  critRate: { text: '# Crit Rate', fmt: 'pp', icon: 'crit_rate', group: 'stats', minor: 'Precision' },
  critDmg: { text: '# Crit Damage', fmt: 'pp', icon: 'crit_dmg', group: 'stats', minor: 'Ferocity' },
  acc: { text: '# Accuracy', fmt: 'flat', icon: 'acc', group: 'stats', minor: 'Focus' },
  res: { text: '# Resistance', fmt: 'flat', icon: 'res', group: 'stats', minor: 'Resolve' },

  dmgDealtPct: { text: '# damage dealt', fmt: 'pct', icon: 'gl_slash', group: 'battle', minor: 'Fury', power: 0.5 },
  dmgTakenPct: { text: '# damage taken', fmt: 'pct', icon: 'gl_shield', group: 'battle', minor: 'Endurance', power: -0.5 },
  healReceivedPct: { text: '# healing received', fmt: 'pct', icon: 'gl_heart', group: 'battle', minor: 'Recovery', power: 0.1 },
  healDonePct: { text: '# healing and shields cast', fmt: 'pct', icon: 'gl_sun', group: 'battle', minor: 'Warding', power: 0.1 },
  advDmgPct: { text: '# damage against enemies your affinity beats', fmt: 'pct', icon: 'gl_vortex', group: 'battle', minor: 'Affinity Mastery', power: 0.15 },
  bossDmgPct: { text: '# damage against elites and bosses', fmt: 'pct', icon: 'skull', group: 'battle', minor: 'Giant Slaying', power: 0.25 },
  executeDmgPct: { text: '# damage against enemies below {execute} HP', fmt: 'pct', icon: 'gl_scythe', group: 'battle', minor: 'Finishing Blow', power: 0.15 },
  counter: { text: '# chance to counterattack when hit', fmt: 'pct', icon: 'gl_fist', group: 'battle', minor: 'Reflexes', power: 0.3 },
  startMeter: { text: '# turn meter at the start of each wave', fmt: 'meter', icon: 'speed', group: 'battle', minor: 'Readiness', power: 0.002 },
  killMeter: { text: '# turn meter for each kill', fmt: 'meter', icon: 'gl_bolt', group: 'battle', minor: 'Momentum', power: 0.002 },
  waveShield: { text: 'A shield of # of max HP at the start of each wave', fmt: 'pct', unsigned: true, icon: 'st_shield', group: 'battle', minor: 'Aegis', power: 0.25 },
  controlImmune: { text: 'Immune to Stun and Freeze', fmt: 'flag', icon: 'st_immunity', group: 'battle', minor: 'Steadfast', power: 0.03 },
  freshSkills: { text: 'Every wave starts with all skills ready', fmt: 'flag', icon: 'gl_burst', group: 'battle', minor: 'Overdrive', power: 0.02 },

  gold: { text: '# Gold from battle', fmt: 'pct', icon: 'gold', group: 'loot', minor: 'Plunder' },
  heroXp: { text: '# champion XP', fmt: 'pct', icon: 'xp', group: 'loot', minor: 'Insight' },
  playerXp: { text: '# Commander XP', fmt: 'pct', icon: 'gl_star', group: 'loot', minor: 'Leadership' },
  gearChance: { text: '# gear drop chance on normal waves', fmt: 'pct', icon: 'slot_weapon', group: 'loot', minor: 'Scavenging' },
  bossGear: { text: '# piece of gear from every elite and boss wave', fmt: 'count', icon: 'chest', group: 'loot', minor: 'Spoils' },
  starstones: { text: '# Starstones from elites and bosses', fmt: 'pct', icon: 'starstone', group: 'loot', minor: 'Star Hunting' },

  shards: { text: '# shards from elite and boss waves', fmt: 'pct', icon: 'shard_stone', group: 'summon', minor: 'Shard Finding' },
  soulfire: { text: '# Soulfire from duplicates', fmt: 'pct', icon: 'soulfire', group: 'summon', minor: 'Soul Binding' },
  pityCut: { text: 'Pity guarantees come # sooner', fmt: 'pct', unsigned: true, icon: 'gl_hourglass', group: 'summon', minor: 'Fate' },
  topRate: { text: 'A shard’s top rarity is # more likely', fmt: 'pct', unsigned: true, icon: 'shard_astral', group: 'summon', minor: 'Fortune’s Favour' },
  newcomer: { text: 'New champions join at # of your best champion’s level (on an ascended star, level 1 counts as the old cap)', fmt: 'pct', unsigned: true, icon: 'gl_wing', group: 'summon', minor: 'Kinship' },

  trainingGold: { text: '# Gold from training', fmt: 'pct', icon: 'target', group: 'camp', minor: 'Drill Pay' },
  trainingXp: { text: '# XP from training', fmt: 'pct', icon: 'potion_xp', group: 'camp', minor: 'Drills' },
  trainingStarstones: { text: '# Starstone per training round', fmt: 'count', icon: 'starstone', group: 'camp', minor: 'Discipline' },
  retryEase: { text: 'Retries need # less power gain', fmt: 'pct', unsigned: true, icon: 'retry', group: 'camp', minor: 'Patience' },
  awayRate: { text: '# rewards while away', fmt: 'pct', icon: 'clock', group: 'camp', minor: 'Night Watch' },
  awayHours: { text: 'The camp keeps going # longer while away', fmt: 'hours', unsigned: true, icon: 'gl_moon', group: 'camp', minor: 'Long Watch' },
};

/** Order of the bonus summary. */
export const TREE_GROUPS: { id: TreeBonusDef['group']; name: string }[] = [
  { id: 'stats', name: 'Champion stats' },
  { id: 'battle', name: 'In battle' },
  { id: 'loot', name: 'Loot' },
  { id: 'summon', name: 'Summoning' },
  { id: 'camp', name: 'Training and time away' },
];

/** Prices, ranks and limits. */
export const TREE = {
  /** Ranks of every minor node (notables and keystones have one). */
  minorRanks: 5,
  /** Skill Points per rank. */
  pointsPerRank: 1,
  /** Taking one rank back costs this much Gold per Commander level. */
  refundGoldPerLevel: 40,
  /** Taking every rank back at once. */
  resetGems: 100,
  /** Limits on the combined bonuses. */
  caps: { pityCut: 0.5, retryEase: 0.6, newcomer: 1 },
  /** Own turns the wave-start shield (`waveShield`) lasts. */
  waveShieldTurns: 2,
  /** What `controlImmune` makes champions immune to. */
  controlImmune: ['stun', 'freeze'] as readonly StatusId[],
} as const;

/** A notable or keystone. */
interface Special {
  id: string;
  name: string;
  icon: string;
  bonus: TreeBonus;
}

export interface BranchDef {
  id: BranchId;
  name: string;
  desc: string;
  icon: string;
  /** Link and label colour, and the darker shade of an unlearned node. */
  color: string;
  dim: string;
  /** Bonus per rank of the trunk minors, and pairs that alternate along each section. */
  trunk: TreeBonus;
  ring: [TreeBonus, TreeBonus];
  left: [TreeBonus, TreeBonus];
  middle: [TreeBonus, TreeBonus];
  right: [TreeBonus, TreeBonus];
  notables: { inner: Special; left: Special; middle: Special; right: Special };
  keystones: { left: Special; middle: Special; right: Special };
}

export const BRANCHES: BranchDef[] = [
  {
    id: 'might',
    name: 'Might',
    desc: 'Damage, critical hits and affinity mastery.',
    icon: 'atk',
    color: '#e5484d',
    dim: '#7a1c2a',
    trunk: { atkPct: 0.01 },
    ring: [{ atkPct: 0.01 }, { critRate: 1 }],
    left: [{ critDmg: 3 }, { critRate: 1 }],
    middle: [{ dmgDealtPct: 0.008 }, { atkPct: 0.01 }],
    right: [{ advDmgPct: 0.015 }, { bossDmgPct: 0.015 }],
    notables: {
      inner: { id: 'warriors_heart', name: 'Warrior’s Heart', icon: 'atk', bonus: { atkPct: 0.06 } },
      left: { id: 'deadly_precision', name: 'Deadly Precision', icon: 'crit_rate', bonus: { critRate: 5, critDmg: 10 } },
      middle: { id: 'overwhelm', name: 'Overwhelm', icon: 'gl_slash', bonus: { dmgDealtPct: 0.06 } },
      right: { id: 'elemental_mastery', name: 'Elemental Mastery', icon: 'gl_vortex', bonus: { advDmgPct: 0.08, bossDmgPct: 0.04 } },
    },
    keystones: {
      left: { id: 'executioner', name: 'Executioner', icon: 'gl_scythe', bonus: { executeDmgPct: 0.35 } },
      middle: { id: 'berserkers_oath', name: 'Berserker’s Oath', icon: 'gl_skull', bonus: { dmgDealtPct: 0.2, dmgTakenPct: 0.1 } },
      right: { id: 'titan_hunter', name: 'Titan Hunter', icon: 'skull', bonus: { bossDmgPct: 0.25 } },
    },
  },
  {
    id: 'aegis',
    name: 'Aegis',
    desc: 'HP, defence, shields and healing.',
    icon: 'def',
    color: '#4fb3ff',
    dim: '#1f4f9e',
    trunk: { hpPct: 0.01 },
    ring: [{ defPct: 0.015 }, { hpPct: 0.01 }],
    left: [{ defPct: 0.015 }, { dmgTakenPct: -0.006 }],
    middle: [{ hpPct: 0.01 }, { healReceivedPct: 0.015 }],
    right: [{ healDonePct: 0.02 }, { res: 2 }],
    notables: {
      inner: { id: 'thick_skin', name: 'Thick Skin', icon: 'hp', bonus: { hpPct: 0.06 } },
      left: { id: 'stone_wall', name: 'Stone Wall', icon: 'def', bonus: { defPct: 0.08, dmgTakenPct: -0.03 } },
      middle: { id: 'lifeblood', name: 'Lifeblood', icon: 'gl_heart', bonus: { hpPct: 0.05, healReceivedPct: 0.08 } },
      right: { id: 'wardens_grace', name: 'Warden’s Grace', icon: 'gl_sun', bonus: { healDonePct: 0.12, res: 10 } },
    },
    keystones: {
      left: { id: 'bulwark', name: 'Bulwark', icon: 'gl_shield', bonus: { hpPct: 0.15, defPct: 0.15, spdPct: -0.1 } },
      middle: { id: 'iron_will', name: 'Iron Will', icon: 'st_immunity', bonus: { controlImmune: 1, atkPct: -0.08 } },
      right: { id: 'sanctuary', name: 'Sanctuary', icon: 'st_shield', bonus: { waveShield: 0.12 } },
    },
  },
  {
    id: 'tempo',
    name: 'Tempo',
    desc: 'Speed, turn meter and skills.',
    icon: 'spd',
    color: '#3ecf6e',
    dim: '#1d6e3f',
    trunk: { spdPct: 0.006 },
    ring: [{ acc: 2 }, { startMeter: 2 }],
    left: [{ spdPct: 0.006 }, { startMeter: 2 }],
    middle: [{ acc: 3 }, { counter: 0.01 }],
    right: [{ killMeter: 2 }, { spdPct: 0.004 }],
    notables: {
      inner: { id: 'fleet_foot', name: 'Fleet Foot', icon: 'spd', bonus: { spdPct: 0.04 } },
      left: { id: 'head_start', name: 'Head Start', icon: 'speed', bonus: { startMeter: 10 } },
      middle: { id: 'riposte', name: 'Riposte', icon: 'gl_fist', bonus: { counter: 0.06, acc: 10 } },
      right: { id: 'chain_reaction', name: 'Chain Reaction', icon: 'gl_bolt', bonus: { killMeter: 8 } },
    },
    keystones: {
      left: { id: 'ambush', name: 'Ambush', icon: 'gl_arrow', bonus: { startMeter: 30 } },
      middle: { id: 'overdrive', name: 'Overdrive', icon: 'gl_burst', bonus: { freshSkills: 1, spdPct: 0.04 } },
      right: { id: 'bloodrush', name: 'Bloodrush', icon: 'gl_claw', bonus: { killMeter: 20, defPct: -0.05 } },
    },
  },
  {
    id: 'fortune',
    name: 'Fortune',
    desc: 'Gold, XP, gear drops and boss loot.',
    icon: 'gold',
    color: '#f2c14e',
    dim: '#7a4a1a',
    trunk: { gold: 0.02 },
    ring: [{ heroXp: 0.02 }, { gold: 0.02 }],
    left: [{ gearChance: 0.03 }, { gold: 0.02 }],
    middle: [{ heroXp: 0.02 }, { playerXp: 0.01 }],
    right: [{ starstones: 0.02 }, { gold: 0.02 }],
    notables: {
      inner: { id: 'lucky_coin', name: 'Lucky Coin', icon: 'gold', bonus: { gold: 0.1 } },
      left: { id: 'keen_eye', name: 'Keen Eye', icon: 'slot_weapon', bonus: { gearChance: 0.15 } },
      middle: { id: 'quick_study', name: 'Quick Study', icon: 'xp', bonus: { heroXp: 0.1, playerXp: 0.03 } },
      right: { id: 'trophy_hunter', name: 'Trophy Hunter', icon: 'starstone', bonus: { starstones: 0.1 } },
    },
    keystones: {
      left: { id: 'treasure_hunter', name: 'Treasure Hunter', icon: 'chest', bonus: { bossGear: 1 } },
      middle: { id: 'midas_touch', name: 'Midas Touch', icon: 'gem', bonus: { gold: 0.4, heroXp: -0.15 } },
      right: { id: 'boss_hunter', name: 'Boss Hunter', icon: 'gl_crown', bonus: { starstones: 0.4 } },
    },
  },
  {
    id: 'summoning',
    name: 'Summoning',
    desc: 'Shards, better odds, pity and Soulfire.',
    icon: 'shard_arcane',
    color: '#b266ff',
    dim: '#5a2ea0',
    trunk: { soulfire: 0.04 },
    ring: [{ shards: 0.03 }, { topRate: 0.02 }],
    left: [{ pityCut: 0.015 }, { topRate: 0.02 }],
    middle: [{ shards: 0.03 }, { soulfire: 0.04 }],
    right: [{ newcomer: 0.02 }, { soulfire: 0.04 }],
    notables: {
      inner: { id: 'gatekeeper', name: 'Gatekeeper', icon: 'shard_arcane', bonus: { shards: 0.1 } },
      left: { id: 'fated', name: 'Fated', icon: 'gl_eye', bonus: { pityCut: 0.08 } },
      middle: { id: 'star_touched', name: 'Star-Touched', icon: 'star', bonus: { topRate: 0.12 } },
      right: { id: 'open_arms', name: 'Open Arms', icon: 'gl_wing', bonus: { newcomer: 0.1 } },
    },
    keystones: {
      left: { id: 'fated_call', name: 'Fated Call', icon: 'shard_mythic', bonus: { pityCut: 0.25 } },
      middle: { id: 'kindred_souls', name: 'Kindred Souls', icon: 'soulfire', bonus: { soulfire: 1 } },
      right: { id: 'warm_welcome', name: 'Warm Welcome', icon: 'role_support', bonus: { newcomer: 0.3 } },
    },
  },
  {
    id: 'vigil',
    name: 'Vigil',
    desc: 'Training, retries and time away.',
    icon: 'gl_eye',
    color: '#4fe0ff',
    dim: '#1a7f9a',
    trunk: { trainingXp: 0.04 },
    ring: [{ trainingGold: 0.04 }, { awayRate: 0.03 }],
    left: [{ trainingXp: 0.04 }, { trainingGold: 0.04 }],
    middle: [{ retryEase: 0.02 }, { trainingXp: 0.04 }],
    right: [{ awayRate: 0.03 }, { awayHours: 0.2 }],
    notables: {
      inner: { id: 'drillmaster', name: 'Drillmaster', icon: 'target', bonus: { trainingXp: 0.1, trainingGold: 0.1 } },
      left: { id: 'sparring_partners', name: 'Sparring Partners', icon: 'potion_xp', bonus: { trainingXp: 0.2 } },
      middle: { id: 'patient_mind', name: 'Patient Mind', icon: 'retry', bonus: { retryEase: 0.1 } },
      right: { id: 'night_watch', name: 'Night Watch', icon: 'clock', bonus: { awayRate: 0.15 } },
    },
    keystones: {
      left: { id: 'iron_discipline', name: 'Iron Discipline', icon: 'starstone', bonus: { trainingStarstones: 1 } },
      middle: { id: 'veterans_patience', name: 'Veteran’s Patience', icon: 'gl_hourglass', bonus: { retryEase: 0.5 } },
      right: { id: 'restless_camp', name: 'Restless Camp', icon: 'gl_flame', bonus: { awayRate: 0.5, awayHours: 4 } },
    },
  },
];

export const BRANCH_BY_ID = Object.fromEntries(BRANCHES.map((b) => [b.id, b])) as Record<BranchId, BranchDef>;

/**
 * Where each branch points on the map, in degrees (0 = right, clockwise, y down):
 * Might to the upper left, then clockwise every 60 degrees, so the six-pointed
 * constellation is wider than it is tall, like the screen.
 */
export const BRANCH_ANGLE = Object.fromEntries(BRANCHES.map((b, k) => [b.id, -120 + 60 * k])) as Record<BranchId, number>;

/** The two minors between neighbouring inner clusters, clockwise from Might. */
const BRIDGES: Record<BranchId, [TreeBonus, TreeBonus]> = {
  might: [{ atkPct: 0.008 }, { hpPct: 0.008 }],
  aegis: [{ defPct: 0.012 }, { spdPct: 0.005 }],
  tempo: [{ spdPct: 0.005 }, { gold: 0.02 }],
  fortune: [{ gold: 0.02 }, { shards: 0.03 }],
  summoning: [{ soulfire: 0.04 }, { trainingXp: 0.04 }],
  vigil: [{ trainingXp: 0.04 }, { atkPct: 0.008 }],
};

export interface TreeNodeDef {
  id: string;
  kind: NodeKind;
  /** The root belongs to no branch; a bridge minor to the branch it starts from. */
  branch: BranchId | null;
  /** For bridge minors: the branch it leads to. */
  bridgeTo?: BranchId;
  name: string;
  icon: string;
  ranks: number;
  /** What one rank gives. */
  bonus: TreeBonus;
  /** Position on the map, in map units, the root at 0,0 (y points down). */
  x: number;
  y: number;
}

export const TREE_ROOT = 'root';

// ------------------------------------------------------------------ layout

/**
 * Map units, the root at 0,0. Each branch is laid out pointing along its
 * BRANCH_ANGLE; positions below are along a branch (x outwards, y towards the
 * next branch clockwise).
 */
const LAYOUT = {
  trunk: [150, 230, 310],
  inner: { r: 480, ring: 85 },
  side: { r: 900, angle: 17, ring: 85, path: 3 },
  middle: [645, 725, 805, 885],
  middleNotable: 980,
  tail: [1065, 1145],
  keystone: 1240,
};

type P = { x: number; y: number };
const DEG = Math.PI / 180;
const polar = (r: number, deg: number): P => ({ x: r * Math.cos(deg * DEG), y: r * Math.sin(deg * DEG) });
const add = (a: P, b: P): P => ({ x: a.x + b.x, y: a.y + b.y });
const lerp = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
/** A ring of six around `c`, starting with the one facing the root and going clockwise. */
const ring = (c: P, axis: number, radius: number): P[] => [180, 240, 300, 0, 60, 120].map((a) => add(c, polar(radius, axis + a)));
/** `n` points evenly between a and b. */
const between = (a: P, b: P, n: number): P[] => Array.from({ length: n }, (_, i) => lerp(a, b, (i + 1) / (n + 1)));

function buildTree(): { nodes: TreeNodeDef[]; links: [string, string][] } {
  const nodes: TreeNodeDef[] = [{ id: TREE_ROOT, kind: 'root', branch: null, name: 'The Commander’s Star', icon: 'menu_skilltree', ranks: 0, bonus: {}, x: 0, y: 0 }];
  const links: [string, string][] = [];
  const minorRanks = TREE.minorRanks;

  BRANCHES.forEach((b) => {
    const theta = BRANCH_ANGLE[b.id];
    const turn = (p: P): { x: number; y: number } => {
      const c = Math.cos(theta * DEG);
      const s = Math.sin(theta * DEG);
      return { x: Math.round(p.x * c - p.y * s), y: Math.round(p.x * s + p.y * c) };
    };
    const id = (part: string) => `${b.id}.${part}`;
    const minor = (part: string, at: P, bonus: TreeBonus) => {
      const first = Object.keys(bonus)[0] as TreeBonusId;
      nodes.push({ id: id(part), kind: 'minor', branch: b.id, name: TREE_BONUS[first].minor, icon: TREE_BONUS[first].icon, ranks: minorRanks, bonus, ...turn(at) });
    };
    const special = (kind: 'notable' | 'keystone', s: Special, at: P) => {
      nodes.push({ id: id(s.id), kind, branch: b.id, name: s.name, icon: s.icon, ranks: 1, bonus: s.bonus, ...turn(at) });
    };
    const link = (a: string, c: string) => links.push([a === TREE_ROOT ? a : id(a), id(c)]);
    /** Minors along a list of points, alternating a pair of bonuses, linked in a chain from `from`. Returns the last id. */
    const chain = (from: string, prefix: string, points: P[], pair: [TreeBonus, TreeBonus], start = 0) => {
      let prev = from;
      points.forEach((p, i) => {
        const part = `${prefix}${i + 1}`;
        minor(part, p, pair[(i + start) % 2]);
        link(prev, part);
        prev = part;
      });
      return prev;
    };
    /** A ring of six minors around a notable; ring[0] faces the root. */
    const cluster = (prefix: string, centre: P, axis: number, pair: [TreeBonus, TreeBonus], notable: Special) => {
      const points = ring(centre, axis, LAYOUT.inner.ring);
      points.forEach((p, i) => minor(`${prefix}${i}`, p, pair[i % 2]));
      for (let i = 0; i < 6; i++) link(`${prefix}${i}`, `${prefix}${(i + 1) % 6}`);
      special('notable', notable, centre);
      for (let i = 0; i < 6; i++) link(`${prefix}${i}`, notable.id);
      return points;
    };

    // Trunk and inner cluster.
    const trunkEnd = chain(TREE_ROOT, 't', LAYOUT.trunk.map((r) => polar(r, 0)), [b.trunk, b.trunk]);
    const inner = cluster('c', polar(LAYOUT.inner.r, 0), 0, b.ring, b.notables.inner);
    link(trunkEnd, 'c0');

    // Left and right: a path to a second cluster, then a tail to a keystone.
    for (const side of ['left', 'right'] as const) {
      const sign = side === 'left' ? -1 : 1;
      const p = side[0];
      const axis = sign * LAYOUT.side.angle;
      const centre = polar(LAYOUT.side.r, axis);
      const entry = add(centre, polar(LAYOUT.side.ring, axis + 180));
      const from = inner[side === 'left' ? 2 : 4];
      const pathEnd = chain(side === 'left' ? 'c2' : 'c4', `${p}p`, between(from, entry, LAYOUT.side.path), b[side]);
      cluster(`${p}c`, centre, axis, b[side], b.notables[side]);
      link(pathEnd, `${p}c0`);
      const tailEnd = chain(`${p}c3`, `${p}t`, LAYOUT.tail.map((r) => polar(r, axis)), b[side], 1);
      special('keystone', b.keystones[side], polar(LAYOUT.keystone, axis));
      link(tailEnd, b.keystones[side].id);
    }

    // Middle: a straight road to a notable, then on to a keystone.
    const roadEnd = chain('c3', 'mp', LAYOUT.middle.map((r) => polar(r, 0)), b.middle);
    special('notable', b.notables.middle, polar(LAYOUT.middleNotable, 0));
    link(roadEnd, b.notables.middle.id);
    const tailEnd = chain(b.notables.middle.id, 'mt', LAYOUT.tail.map((r) => polar(r, 0)), b.middle);
    special('keystone', b.keystones.middle, polar(LAYOUT.keystone, 0));
    link(tailEnd, b.keystones.middle.id);
  });

  // Bridges: from each inner cluster's clockwise-facing minor to the next branch's counter-clockwise one.
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  BRANCHES.forEach((b, k) => {
    const next = BRANCHES[(k + 1) % BRANCHES.length];
    const a = byId[`${b.id}.c5`];
    const c = byId[`${next.id}.c1`];
    let prev = a.id;
    between(a, c, 2).forEach((p, i) => {
      const bonus = BRIDGES[b.id][i];
      const first = Object.keys(bonus)[0] as TreeBonusId;
      const nodeId = `${b.id}.bridge${i + 1}`;
      nodes.push({ id: nodeId, kind: 'minor', branch: b.id, bridgeTo: next.id, name: TREE_BONUS[first].minor, icon: TREE_BONUS[first].icon, ranks: TREE.minorRanks, bonus, x: Math.round(p.x), y: Math.round(p.y) });
      links.push([prev, nodeId]);
      prev = nodeId;
    });
    links.push([prev, c.id]);
  });

  return { nodes, links };
}

const built = buildTree();
export const TREE_NODES: TreeNodeDef[] = built.nodes;
/** Undirected links between node ids. */
export const TREE_LINKS: [string, string][] = built.links;
export const TREE_BY_ID: Record<string, TreeNodeDef> = Object.fromEntries(TREE_NODES.map((n) => [n.id, n]));
export const TREE_NEIGHBOURS: Record<string, string[]> = (() => {
  const out: Record<string, string[]> = Object.fromEntries(TREE_NODES.map((n) => [n.id, []]));
  for (const [a, b] of TREE_LINKS) {
    out[a].push(b);
    out[b].push(a);
  }
  return out;
})();
/** Ranks in the whole tree. */
export const TREE_RANKS = TREE_NODES.reduce((n, node) => n + node.ranks, 0);
