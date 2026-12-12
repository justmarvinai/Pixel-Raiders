import type { Drops } from './currencies';

/**
 * A new game: after the intro the player picks one of these Epic champions and
 * receives a few shards to summon their first squad mates.
 */
export const STARTERS: string[] = ['brakka', 'halvard', 'elowen', 'morwen'];
export const STARTER_GIFT: Drops = { shard_stone: 10, shard_arcane: 1 };
export const DEFAULT_COMMANDER_NAME = 'Commander';
export const COMMANDER_NAME_MAX = 16;

/** One line per starter on the selection screen: what playing them is like. */
export const STARTER_NOTES: Record<string, string> = {
  brakka: 'Pure offence. Burns whatever he punches and clears whole packs with one slam.',
  halvard: 'A wall of ice. Draws attacks onto himself, slows and freezes; hard to kill, slow to hurry.',
  elowen: 'Keeps the company standing with Regen and healing blooms, and her briars still bite.',
  morwen: 'Curses and breaks armour so every hit lands harder, and drains life to keep herself going.',
};
