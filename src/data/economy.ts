import { BALANCE } from './balance';
import type { CurrencyId, Drops } from './currencies';
import { SUMMON } from './summon';
import type { Rarity } from './types';

/**
 * Champion growth costs and where the materials come from.
 * Hero XP and gold curves live in scaling.ts.
 */

/** Ascension to N stars (index = target stars). The champion must be at its level cap. */
export const ASCEND = {
  starstones: [0, 0, 12, 36, 96, 240, 600],
  gold: [0, 0, 600, 3600, 18000, 72000, 300000],
} as const;

/** Awakening (blue stars). Cost of blue star N = duplicate value of the rarity x costMult[N - 1]. */
export const AWAKEN = {
  max: 6,
  costMult: [1, 1.5, 2, 3, 4, 6],
} as const;

export const awakenCost = (rarity: Rarity, target: number) => Math.round(SUMMON.duplicateSoulfire[rarity] * AWAKEN.costMult[target - 1]);

/** One tome of the champion's tier per skill upgrade step, plus a gold fee that grows per step. */
export const SKILL_UP = {
  tome: { common: 'tome_rare', rare: 'tome_rare', epic: 'tome_epic', legendary: 'tome_legendary' } as Record<Rarity, CurrencyId>,
  tomes: 1,
  goldPerStep: { common: 300, rare: 600, epic: 2000, legendary: 6000 } as Record<Rarity, number>,
} as const;

/**
 * Materials from special waves. `amount = base + perStage x (stage - 1)`,
 * rounded down; `every: n` means only on every n-th stage.
 */
export interface DropRule {
  id: CurrencyId;
  base: number;
  perStage?: number;
  every?: number;
}

export const WAVE_DROPS: Record<'elite' | 'midboss' | 'boss', DropRule[]> = {
  elite: [
    { id: 'shard_stone', base: 2 },
    { id: 'star_ore', base: 2, perStage: 1 },
  ],
  midboss: [
    { id: 'star_ore', base: 8, perStage: 4 },
    { id: 'aether', base: 1 },
    // Starstones come only from the two bosses, two fifths here and three at the stage boss: together about
    // what a stage gave when the elites dropped some too, and enough at wave 50 to ascend before the stage boss.
    { id: 'starstones', base: 24, perStage: 8 },
    { id: 'shard_stone', base: 3 },
    { id: 'shard_arcane', base: 1 },
    { id: 'tome_rare', base: 1 },
    { id: 'soulfire', base: 6, perStage: 2 },
  ],
  boss: [
    { id: 'star_ore', base: 20, perStage: 8 },
    { id: 'aether', base: 2, perStage: 1 },
    { id: 'starstones', base: 36, perStage: 12 },
    { id: 'shard_arcane', base: 2 },
    { id: 'shard_astral', base: 1 },
    { id: 'tome_rare', base: 1 },
    { id: 'tome_epic', base: 1 },
    { id: 'tome_legendary', base: 1, every: 2 },
    { id: 'shard_mythic', base: 1, every: 5 },
    { id: 'soulfire', base: 15, perStage: 5 },
  ],
};

export function waveDrops(stage: number, wave: number): Drops {
  const w = BALANCE.wave;
  const rules = wave === w.bossAt ? WAVE_DROPS.boss : wave === w.midbossAt ? WAVE_DROPS.midboss : wave % w.eliteEvery === 0 ? WAVE_DROPS.elite : [];
  const out: Drops = {};
  for (const r of rules) {
    if (r.every && stage % r.every !== 0) continue;
    out[r.id] = (out[r.id] ?? 0) + Math.floor(r.base + (r.perStage ?? 0) * (stage - 1));
  }
  return out;
}

/** Gifts for reaching a player level. Every rule whose `every` divides the level pays out. */
export const PLAYER_LEVEL_GIFTS: { every: number; id: CurrencyId; amount: number }[] = [
  { every: 1, id: 'skill_point', amount: 1 },
  { every: 1, id: 'shard_stone', amount: 1 },
  { every: 5, id: 'shard_arcane', amount: 1 },
  { every: 5, id: 'gems', amount: 20 },
  { every: 25, id: 'gems', amount: 50 },
  { every: 10, id: 'tome_rare', amount: 1 },
  { every: 25, id: 'shard_astral', amount: 1 },
  { every: 100, id: 'shard_mythic', amount: 1 },
];

export function playerLevelGifts(level: number): Drops {
  const out: Drops = {};
  for (const g of PLAYER_LEVEL_GIFTS) if (level % g.every === 0) out[g.id] = (out[g.id] ?? 0) + g.amount;
  return out;
}

export function addDrops(into: Drops, more: Drops): Drops {
  for (const [id, n] of Object.entries(more) as [CurrencyId, number][]) into[id] = (into[id] ?? 0) + n;
  return into;
}
