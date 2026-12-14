import type { CurrencyId } from './currencies';
import type { Rarity } from './types';

export type ShardId = 'stone' | 'arcane' | 'astral' | 'mythic' | 'event_legendary';

export interface ShardDef {
  id: ShardId;
  name: string;
  currency: CurrencyId;
  /** Light colour of the gate while this shard is loaded. */
  color: string;
  /** Chance per rarity, in percent. Must add up to 100. */
  rates: Partial<Record<Rarity, number>>;
  /**
   * Bad-luck protection: after `after - 1` summons without the top rarity, the
   * next one is guaranteed. The counter is saved and shown in the UI.
   */
  pity?: { rarity: Rarity; after: number };
}

export const SHARDS: Record<ShardId, ShardDef> = {
  stone: { id: 'stone', name: 'Stone Shard', currency: 'shard_stone', color: '#b9c2cf', rates: { common: 62, rare: 33, epic: 5 }, pity: { rarity: 'epic', after: 40 } },
  arcane: { id: 'arcane', name: 'Arcane Shard', currency: 'shard_arcane', color: '#4c9cf0', rates: { rare: 79, epic: 20, legendary: 1 }, pity: { rarity: 'legendary', after: 120 } },
  astral: { id: 'astral', name: 'Astral Shard', currency: 'shard_astral', color: '#b46cff', rates: { epic: 95, legendary: 5 }, pity: { rarity: 'legendary', after: 30 } },
  mythic: { id: 'mythic', name: 'Mythic Shard', currency: 'shard_mythic', color: '#ffb52e', rates: { epic: 90, legendary: 10 }, pity: { rarity: 'legendary', after: 12 } },
  event_legendary: { id: 'event_legendary', name: 'Event Shard – Legendary', currency: 'shard_event_legendary', color: '#ffc857', rates: { legendary: 100 } },
};

/** The Gate's own shards, in the Summon screen's order. */
export const SHARD_ORDER: ShardId[] = ['stone', 'arcane', 'astral', 'mythic'];
/**
 * Gift shards: never dropped, sold or boosted. Each is broken one at a time and
 * is listed above the others only while the player holds one.
 */
export const EVENT_SHARDS: ShardId[] = ['event_legendary'];

export const SUMMON = {
  /** Size of a multi-summon. */
  multi: 10,
  /** Soulfire paid out when the summoned champion is already owned. */
  duplicateSoulfire: { common: 2, rare: 6, epic: 30, legendary: 150 } as Record<Rarity, number>,
};
