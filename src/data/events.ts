import type { Drops } from './currencies';
import type { TallyId } from './quests';
import type { ShardId } from './summon';

/**
 * Scheduled events: a fixed local calendar, no server. The rotation repeats
 * every four weeks; each event changes a rule while it runs and/or pays out
 * along a reward track for points. Open from Commander level 12 (features.ts).
 */

export interface EventMods {
  /** Gold from cleared waves and defeated enemies. */
  gold: number;
  /** Multiplies the top-rarity chance of one shard (the extra comes out of its most common rarity). */
  summon: { shard: ShardId; mult: number } | null;
  /** Gold cost of gear upgrades. */
  upgradeGold: number;
  /** Gear drop rolls per cleared wave. */
  gearRolls: number;
}

export const NO_MODS: EventMods = { gold: 1, summon: null, upgradeGold: 1, gearRolls: 1 };

export type EventId = 'gold_rush' | 'summoners_tide' | 'champion_trials' | 'forge_festival' | 'boss_hunt';

export interface EventDef {
  id: EventId;
  name: string;
  icon: string;
  desc: string;
  mods?: Partial<EventMods>;
  /** Points per counted action while the event runs. */
  points: Partial<Record<TallyId, number>>;
  /** How points are earned, in words. */
  pointsText: string;
  /** Reward tiers, by points reached. */
  track: { points: number; reward: Drops }[];
}

export const EVENTS: Record<EventId, EventDef> = {
  gold_rush: {
    id: 'gold_rush',
    name: 'Gold Rush',
    icon: 'gold',
    desc: 'The rift coughs up its hoard: waves and enemies drop double gold.',
    mods: { gold: 2 },
    points: { waves: 1, elites: 4, bosses: 20 },
    pointsText: '1 point per wave cleared, 4 per elite wave, 20 per boss.',
    track: [
      { points: 100, reward: { gems: 20 } },
      { points: 300, reward: { shard_stone: 5 } },
      { points: 600, reward: { gems: 40, star_ore: 30 } },
      { points: 1000, reward: { shard_arcane: 2 } },
      { points: 1500, reward: { gems: 60, soulfire: 40 } },
      { points: 2100, reward: { aether: 3, tome_epic: 1 } },
      { points: 2800, reward: { gems: 100, shard_arcane: 3 } },
      { points: 3600, reward: { gems: 150, shard_astral: 1 } },
    ],
  },
  summoners_tide: {
    id: 'summoners_tide',
    name: "Summoner's Tide",
    icon: 'shard_arcane',
    desc: 'The Gate runs high: Arcane Shards call a Legendary twice as often.',
    mods: { summon: { shard: 'arcane', mult: 2 } },
    points: { summonStone: 1, summonArcane: 4, summonAstral: 12, summonMythic: 30 },
    pointsText: 'Points per summon: Stone 1, Arcane 4, Astral 12, Mythic 30.',
    track: [
      { points: 15, reward: { shard_stone: 3 } },
      { points: 40, reward: { gems: 30 } },
      { points: 80, reward: { shard_stone: 6 } },
      { points: 130, reward: { shard_arcane: 2 } },
      { points: 200, reward: { gems: 60 } },
      { points: 280, reward: { shard_arcane: 3 } },
      { points: 380, reward: { gems: 100 } },
      { points: 500, reward: { shard_mythic: 1 } },
    ],
  },
  champion_trials: {
    id: 'champion_trials',
    name: 'Champion Trials',
    icon: 'gl_crown',
    desc: 'The banner tests its champions: every level, star and skill earns points.',
    points: { levels: 1, ascends: 30, awakens: 25, skillUps: 8 },
    pointsText: '1 point per champion level gained, 30 per ascension, 25 per awakening, 8 per skill upgrade.',
    track: [
      { points: 60, reward: { gems: 20 } },
      { points: 150, reward: { soulfire: 30 } },
      { points: 300, reward: { tome_rare: 2 } },
      { points: 500, reward: { gems: 50 } },
      { points: 750, reward: { soulfire: 80 } },
      { points: 1050, reward: { tome_epic: 1 } },
      { points: 1400, reward: { gems: 100 } },
      { points: 1800, reward: { gems: 100, tome_legendary: 1 } },
    ],
  },
  forge_festival: {
    id: 'forge_festival',
    name: 'Forge Festival',
    icon: 'slot_weapon',
    desc: 'The smiths of the camp light every forge: gear upgrades cost 40% less gold and waves drop twice the gear.',
    mods: { upgradeGold: 0.6, gearRolls: 2 },
    points: { upgrades: 2, enhances: 12, gearAwakens: 20, scrapped: 1 },
    pointsText: '2 points per upgrade attempt, 12 per enhancement, 20 per gear awakening, 1 per item sold or salvaged.',
    track: [
      { points: 60, reward: { star_ore: 20 } },
      { points: 150, reward: { gems: 30 } },
      { points: 300, reward: { star_ore: 50 } },
      { points: 500, reward: { aether: 2 } },
      { points: 750, reward: { gems: 60 } },
      { points: 1050, reward: { star_ore: 120 } },
      { points: 1400, reward: { aether: 5 } },
      { points: 1800, reward: { gems: 150, aether: 5 } },
    ],
  },
  boss_hunt: {
    id: 'boss_hunt',
    name: 'Boss Hunt',
    icon: 'skull',
    desc: 'A bounty on every warlord and stage boss of the rift.',
    points: { bosses: 25, elites: 3 },
    pointsText: '25 points per boss beaten, 3 per elite wave.',
    track: [
      { points: 100, reward: { gems: 20 } },
      { points: 250, reward: { shard_stone: 5 } },
      { points: 500, reward: { tome_rare: 1 } },
      { points: 850, reward: { shard_arcane: 2 } },
      { points: 1300, reward: { gems: 60 } },
      { points: 1850, reward: { tome_epic: 1 } },
      { points: 2500, reward: { gems: 100, shard_arcane: 2 } },
      { points: 3300, reward: { gems: 150, shard_astral: 1 } },
    ],
  },
};

/** The four-week rotation, in local days, starting on a Monday. */
export const EVENT_ROTATION: { id: EventId; days: number }[] = [
  { id: 'gold_rush', days: 4 },
  { id: 'summoners_tide', days: 3 },
  { id: 'champion_trials', days: 7 },
  { id: 'forge_festival', days: 7 },
  { id: 'boss_hunt', days: 7 },
];

/** Day number (days since 1 January 1970) of the Monday the rotation counts from: 5 January 2026. */
export const EVENT_EPOCH_DAY = 20458;
