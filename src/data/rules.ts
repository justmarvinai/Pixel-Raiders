import type { ShardId } from './summon';

/**
 * Account rules that events and the Skill Tree change. Multipliers are 1 when
 * nothing changes them; `extra` counts are 0. The engine reads them through
 * `ruleMods(acc)` (engine/quests.ts), which combines the running event with the
 * tree.
 */
export interface RuleMods {
  /** Gold from cleared waves, defeated enemies, training rounds and time away. */
  gold: number;
  /** Multiplies the top-rarity chance of one shard (the extra comes out of its most common rarity). */
  summon: { shard: ShardId; mult: number } | null;
  /** Gold cost of gear upgrades. */
  upgradeGold: number;
  /** Gear drop rolls per cleared wave. */
  gearRolls: number;
  /** Champion XP from waves, training and time away. */
  heroXp: number;
  /** Commander XP from waves, training and time away. */
  playerXp: number;
  /** Chance of a gear drop on a normal wave. */
  gearChance: number;
  /** Extra pieces of gear from elite and boss waves. */
  bossGear: number;
  /** Starstones from elite and boss waves. */
  starstones: number;
  /** Summoning shards from elite and boss waves. */
  shards: number;
  /** Soulfire a duplicate champion leaves. */
  soulfire: number;
  /** Summons until a pity counter forces its rarity (rounded, never below 1). */
  pity: number;
  /** Top-rarity chance of every shard (the extra comes out of its most common rarity). */
  topRate: number;
  /** A new champion joins at this share of the best champion's level (0: level 1). */
  newcomer: number;
  /** Gold and XP from training rounds, on top of `gold` and the XP multipliers. */
  trainingGold: number;
  trainingXp: number;
  /** Starstones paid per training round. */
  trainingStarstones: number;
  /** Share of the usual power gain a squad needs before it retries a lost wave. */
  retryGain: number;
  /** What time away pays. */
  awayRate: number;
  /** Extra hours of time away that pay. */
  awayHours: number;
}

export const NO_MODS: RuleMods = {
  gold: 1,
  summon: null,
  upgradeGold: 1,
  gearRolls: 1,
  heroXp: 1,
  playerXp: 1,
  gearChance: 1,
  bossGear: 0,
  starstones: 1,
  shards: 1,
  soulfire: 1,
  pity: 1,
  topRate: 1,
  newcomer: 0,
  trainingGold: 1,
  trainingXp: 1,
  trainingStarstones: 0,
  retryGain: 1,
  awayRate: 1,
  awayHours: 0,
};
