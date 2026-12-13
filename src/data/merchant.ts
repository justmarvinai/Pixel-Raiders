import type { CurrencyId } from './currencies';

/**
 * The Merchant at the camp: three rotating shelves and the camp upgrades. Paid
 * with Gems or Gold, never with money. Gold prices are counted in waves: one
 * wave of gold is what a normal wave at the furthest point reached pays, so
 * the Merchant stays a gold sink however far the squad has marched.
 */

export type Price = { gems: number } | { goldWaves: number };

export interface OfferDef {
  id: string;
  item: CurrencyId;
  amount: number;
  price: Price;
  /** How often the offer comes up, against the rest of its shelf. */
  weight: number;
}

export interface ShelfDef {
  /** Offers on the shelf at once, each sold once. */
  size: number;
  offers: OfferDef[];
}

export const MERCHANT: { wave: ShelfDef & { everyWaves: number }; hourly: ShelfDef; daily: ShelfDef } = {
  /**
   * Restocks every `everyWaves` waves the squad clears (training rounds do not
   * count). Small lots, mostly for Gold: what the march just earned buys some
   * of it, never all of it.
   */
  wave: {
    size: 5,
    everyWaves: 20,
    offers: [
      { id: 'w_stone', item: 'shard_stone', amount: 1, price: { goldWaves: 10 }, weight: 4 },
      { id: 'w_ore', item: 'star_ore', amount: 10, price: { goldWaves: 8 }, weight: 4 },
      { id: 'w_soul', item: 'soulfire', amount: 10, price: { goldWaves: 10 }, weight: 3 },
      { id: 'w_tome', item: 'tome_rare', amount: 1, price: { goldWaves: 16 }, weight: 3 },
      { id: 'w_aether', item: 'aether', amount: 1, price: { goldWaves: 30 }, weight: 2 },
      { id: 'w_epic_tome', item: 'tome_epic', amount: 1, price: { goldWaves: 75 }, weight: 1 },
      { id: 'w_arcane', item: 'shard_arcane', amount: 1, price: { gems: 70 }, weight: 1 },
    ],
  },
  /** Turns over every full hour. */
  hourly: {
    size: 5,
    offers: [
      { id: 'h_stone', item: 'shard_stone', amount: 3, price: { goldWaves: 30 }, weight: 4 },
      { id: 'h_ore', item: 'star_ore', amount: 20, price: { goldWaves: 20 }, weight: 4 },
      { id: 'h_tome', item: 'tome_rare', amount: 1, price: { goldWaves: 40 }, weight: 3 },
      { id: 'h_soul', item: 'soulfire', amount: 20, price: { goldWaves: 25 }, weight: 3 },
      { id: 'h_arcane', item: 'shard_arcane', amount: 1, price: { gems: 75 }, weight: 2 },
      { id: 'h_aether', item: 'aether', amount: 1, price: { gems: 30 }, weight: 2 },
      { id: 'h_epic_tome', item: 'tome_epic', amount: 1, price: { goldWaves: 120 }, weight: 1 },
      { id: 'h_aether_gold', item: 'aether', amount: 2, price: { goldWaves: 70 }, weight: 2 },
      { id: 'h_soul_gems', item: 'soulfire', amount: 40, price: { gems: 45 }, weight: 2 },
    ],
  },
  /** Turns over at 0:00 German time (Europe/Berlin). */
  daily: {
    size: 10,
    offers: [
      { id: 'd_arcane', item: 'shard_arcane', amount: 3, price: { gems: 200 }, weight: 4 },
      { id: 'd_astral', item: 'shard_astral', amount: 1, price: { gems: 400 }, weight: 3 },
      { id: 'd_epic_tome', item: 'tome_epic', amount: 1, price: { gems: 100 }, weight: 3 },
      { id: 'd_leg_tome', item: 'tome_legendary', amount: 1, price: { gems: 220 }, weight: 2 },
      { id: 'd_aether', item: 'aether', amount: 5, price: { gems: 120 }, weight: 3 },
      { id: 'd_ore', item: 'star_ore', amount: 100, price: { goldWaves: 100 }, weight: 3 },
      { id: 'd_soul', item: 'soulfire', amount: 100, price: { gems: 110 }, weight: 3 },
      { id: 'd_mythic', item: 'shard_mythic', amount: 1, price: { gems: 900 }, weight: 1 },
      { id: 'd_stone', item: 'shard_stone', amount: 10, price: { goldWaves: 90 }, weight: 3 },
      { id: 'd_tomes', item: 'tome_rare', amount: 3, price: { goldWaves: 100 }, weight: 3 },
      { id: 'd_soul_gold', item: 'soulfire', amount: 60, price: { goldWaves: 80 }, weight: 2 },
      { id: 'd_epic_tome_gold', item: 'tome_epic', amount: 1, price: { goldWaves: 160 }, weight: 2 },
      { id: 'd_arcane_gold', item: 'shard_arcane', amount: 1, price: { goldWaves: 250 }, weight: 2 },
      { id: 'd_leg_tome_gold', item: 'tome_legendary', amount: 1, price: { goldWaves: 400 }, weight: 1 },
    ],
  },
};

/**
 * Camp upgrades: the tiers of away rewards (BALANCE.away), bought once each in
 * order. Index = the tier bought (tier 0 is where a new game starts).
 */
export const CAMP = {
  awayCap: { name: 'Longer watch', desc: 'The camp keeps the march going for longer while the game is closed.', gems: [0, 150, 300, 500, 800, 1200, 1800, 2500] },
  awayRate: { name: 'Sharper sentries', desc: 'The camp earns a bigger share of what the squad earns in play.', gems: [0, 200, 450, 800, 1300, 2000] },
} as const;
export type CampUpgrade = keyof typeof CAMP;
