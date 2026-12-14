import type { Drops } from './currencies';

/**
 * A new game: after the intro the player picks one of these Epic champions and
 * receives a few shards to summon their first squad mates, among them one
 * Event Shard that calls a Legendary for sure.
 */
export const STARTERS: string[] = ['bronzebark', 'seraphine', 'isolde', 'grimswick'];
export const STARTER_GIFT: Drops = { shard_event_legendary: 1, shard_stone: 10, shard_arcane: 1 };
export const DEFAULT_COMMANDER_NAME = 'Commander';
export const COMMANDER_NAME_MAX = 16;

/** One line per starter on the selection screen: what playing them is like. */
export const STARTER_NOTES: Record<string, string> = {
  bronzebark: 'Pure offence. Burns whatever he shoots and clears whole packs with one barrage.',
  seraphine: 'A wall of mirrors. Draws attacks onto herself, dazzles and reflects them; hard to kill, slow to hurry.',
  isolde: 'Keeps the company standing with Regen and healing frost-light, and her lantern still bites.',
  grimswick: 'Curses and breaks armour so every hit lands harder, and his lantern drinks life to keep him going.',
};
