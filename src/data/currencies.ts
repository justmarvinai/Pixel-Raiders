/** Everything the player can hold a count of. */
export type CurrencyId =
  | 'gold'
  | 'gems'
  | 'starstones'
  | 'soulfire'
  | 'shard_stone'
  | 'shard_arcane'
  | 'shard_astral'
  | 'shard_mythic'
  | 'shard_event_legendary'
  | 'tome_rare'
  | 'tome_epic'
  | 'tome_legendary'
  | 'star_ore'
  | 'aether'
  | 'skill_point';

export interface CurrencyDef {
  id: CurrencyId;
  name: string;
  /** Plural, when it is not the name plus "s". */
  plural?: string;
  /** Icon name in the UI atlas. */
  icon: string;
  desc: string;
}

export const CURRENCIES: Record<CurrencyId, CurrencyDef> = {
  gold: { id: 'gold', name: 'Gold', plural: 'Gold', icon: 'gold', desc: 'Dropped by every enemy. Spent on upgrades of all kinds.' },
  gems: { id: 'gems', name: 'Gems', plural: 'Gems', icon: 'gem', desc: 'Rare. Earned from Commander levels, quests, challenges, the Path of the Raider and events. Spent at the Merchant.' },
  starstones: { id: 'starstones', name: 'Starstones', plural: 'Starstones', icon: 'starstone', desc: 'Dropped by the bosses of waves 50 and 100, and found in raid chests. Used to ascend champions.' },
  soulfire: { id: 'soulfire', name: 'Soulfire', plural: 'Soulfire', icon: 'soulfire', desc: 'What is left when a champion you already own answers the call again. Stage bosses carry some too. Used to awaken champions.' },
  shard_stone: { id: 'shard_stone', name: 'Stone Shard', icon: 'shard_stone', desc: 'A common splinter of the Gate. Calls Common, Rare and sometimes Epic champions.' },
  shard_arcane: { id: 'shard_arcane', name: 'Arcane Shard', icon: 'shard_arcane', desc: 'Calls Rare and Epic champions, with a small chance of a Legendary.' },
  shard_astral: { id: 'shard_astral', name: 'Astral Shard', icon: 'shard_astral', desc: 'Calls Epic champions, with a fair chance of a Legendary.' },
  shard_mythic: { id: 'shard_mythic', name: 'Mythic Shard', icon: 'shard_mythic', desc: 'The rarest shard. Calls Epic champions and has the best chance of a Legendary.' },
  shard_event_legendary: { id: 'shard_event_legendary', name: 'Event Shard – Legendary', plural: 'Event Shards – Legendary', icon: 'shard_event_legendary', desc: 'A gift for a new raider. Calls one Legendary champion for sure, any of those the Gate can call. It breaks after one use.' },
  tome_rare: { id: 'tome_rare', name: 'Rare Tome', icon: 'tome_rare', desc: 'Upgrades a skill of a Common or Rare champion.' },
  tome_epic: { id: 'tome_epic', name: 'Epic Tome', icon: 'tome_epic', desc: 'Upgrades a skill of an Epic champion.' },
  tome_legendary: { id: 'tome_legendary', name: 'Legendary Tome', icon: 'tome_legendary', desc: 'Upgrades a skill of a Legendary champion.' },
  star_ore: { id: 'star_ore', name: 'Star Ore', plural: 'Star Ore', icon: 'star_ore', desc: 'Salvaged from gear, and dropped by elites and bosses. Enhances gear to more stars.' },
  aether: { id: 'aether', name: 'Aether Crystal', icon: 'aether', desc: 'Bosses carry a few, and salvaged Epic and Legendary gear sometimes leaves one. Awakens gear.' },
  skill_point: { id: 'skill_point', name: 'Skill Point', icon: 'skill_point', desc: 'One for every Commander level, more from challenges. Learns a rank in the Skill Tree.' },
};

/** Shown in the top bar. */
export const CURRENCY_ORDER: CurrencyId[] = ['gold', 'gems', 'starstones', 'soulfire'];
/** Shown in the Raiders menu. */
export const TOME_ORDER: CurrencyId[] = ['tome_rare', 'tome_epic', 'tome_legendary'];
/** Shown in the Inventory. */
export const GEAR_MATERIALS: CurrencyId[] = ['gold', 'star_ore', 'aether'];

export type Drops = Partial<Record<CurrencyId, number>>;
