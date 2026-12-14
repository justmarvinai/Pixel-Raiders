/** Rewards and levelling. Pure functions shared by the game and the simulator. */
import { BALANCE } from '@/data/balance';
import {
  PLAYER_LEVEL_CAP,
  REWARD_RANK_MULT,
  globalWave,
  goldPerKill,
  goldPerWave,
  heroXpPerWave,
  playerXpPerWave,
  playerXpToNext,
  waveRewardMult,
  waveSize,
} from '@/data/scaling';
import type { CurrencyId, Drops } from '@/data/currencies';
import { waveDrops } from '@/data/economy';
import { NO_MODS, type RuleMods } from '@/data/rules';
import type { ChampionDef, EnemyRank } from '@/data/types';
import type { Rng } from './rng';
import { heroXpNeed, levelCap, type ChampionProgress } from './stats';

export interface WaveRewards {
  gold: number;
  heroXp: number;
  playerXp: number;
  /** Materials from special waves (starstones, shards, tomes, soulfire). */
  drops: Drops;
}

export function waveRewards(stage: number, wave: number): WaveRewards {
  const gw = globalWave(stage, wave);
  const m = waveRewardMult(wave);
  return {
    gold: Math.round(goldPerWave(gw) * m),
    heroXp: Math.round(heroXpPerWave(gw) * m),
    playerXp: Math.round(playerXpPerWave(gw) * m),
    drops: waveDrops(stage, wave),
  };
}

/** Shards a wave can drop: the Skill Tree's `shards` bonus applies to them. */
const SHARD_DROPS: CurrencyId[] = ['shard_stone', 'shard_arcane', 'shard_astral', 'shard_mythic'];

/** `x` as a whole number: the fraction is a chance of one more (or plain rounding without `rng`). */
const whole = (x: number, rng?: Rng) => (rng ? Math.floor(x) + (rng.chance(x - Math.floor(x)) ? 1 : 0) : Math.round(x));

/**
 * A cleared wave's rewards under the rules of the moment (events, Skill Tree):
 * more Gold and XP, more Starstones from bosses and more shards from elites and
 * bosses.
 * Fractions of a Starstone or shard become a chance of one more.
 */
export function applyRules(r: WaveRewards, mods: RuleMods, rng?: Rng): WaveRewards {
  const drops: Drops = { ...r.drops };
  if (drops.starstones && mods.starstones !== 1) drops.starstones = whole(drops.starstones * mods.starstones, rng);
  if (mods.shards !== 1) for (const id of SHARD_DROPS) if (drops[id]) drops[id] = whole((drops[id] ?? 0) * mods.shards, rng);
  return {
    gold: Math.round(r.gold * mods.gold),
    heroXp: Math.round(r.heroXp * mods.heroXp),
    playerXp: Math.round(r.playerXp * mods.playerXp),
    drops,
  };
}

export function killGold(stage: number, wave: number, rank: EnemyRank | 'hero'): number {
  if (rank === 'hero') return 0;
  return Math.round(goldPerKill(globalWave(stage, wave)) * REWARD_RANK_MULT[rank]);
}

/**
 * How much squad power must grow before a lost wave is worth another try.
 * `enemyHpLeft` is the share of the enemy pack's total HP still standing at the
 * wipe. Damage dealt and damage survived both grow with stats, so beating the
 * rest takes roughly the square root of the missing share in power.
 */
export function retryPowerGain(enemyHpLeft: number, mods: RuleMods = NO_MODS): number {
  const { min, max } = BALANCE.training.retryGain;
  const dealt = Math.max(0.01, 1 - enemyHpLeft);
  return Math.min(max, Math.max(min, Math.sqrt(1 / dealt) - 1)) * mods.retryGain;
}

/** One training round, based on the wave the squad is stuck on, under the rules of the moment. */
export function trainingRewards(stage: number, wave: number, mods: RuleMods = NO_MODS): WaveRewards {
  const gw = Math.max(1, globalWave(stage, wave) - 1);
  const t = BALANCE.training;
  return {
    gold: Math.max(1, Math.round((goldPerWave(gw) + goldPerKill(gw) * 3) * t.goldRate * mods.gold * mods.trainingGold)),
    heroXp: Math.max(1, Math.round(heroXpPerWave(gw) * t.xpRate * mods.heroXp * mods.trainingXp)),
    playerXp: Math.max(1, Math.round(playerXpPerWave(gw) * t.xpRate * mods.playerXp * mods.trainingXp)),
    drops: mods.trainingStarstones > 0 ? { starstones: mods.trainingStarstones } : {},
  };
}

/**
 * Rewards for time away from the game: a fraction of what clearing waves around
 * the current position pays, for at most the cap of the current tier. The rules
 * of the moment (Skill Tree, events) can raise the rate, the cap and the pay.
 */
export function awayRewards(
  stage: number,
  wave: number,
  seconds: number,
  capTier: number,
  rateTier: number,
  mods: RuleMods = NO_MODS,
): { rewards: WaveRewards; capped: boolean; capSeconds: number; rate: number } {
  const a = BALANCE.away;
  const capSeconds = (a.capHours[Math.min(capTier, a.capHours.length - 1)] + mods.awayHours) * 3600;
  const rate = a.rate[Math.min(rateTier, a.rate.length - 1)] * mods.awayRate;
  const gw = Math.max(1, globalWave(stage, wave) - 1);
  const size = waveSize(wave);
  const waves = (Math.min(seconds, capSeconds) / a.waveSeconds) * rate;
  const gold = goldPerWave(gw) + goldPerKill(gw) * ((size.min + size.max) / 2);
  return {
    rewards: { gold: Math.round(gold * waves * mods.gold), heroXp: Math.round(heroXpPerWave(gw) * waves * mods.heroXp), playerXp: Math.round(playerXpPerWave(gw) * waves * mods.playerXp), drops: {} },
    capped: seconds > capSeconds,
    capSeconds,
    rate,
  };
}

/** Adds XP in place. Returns how many levels were gained. XP stops at the star cap. */
export function addHeroXp(def: Pick<ChampionDef, 'rarity'>, p: ChampionProgress, xp: number): number {
  const cap = levelCap(p.stars);
  let gained = 0;
  p.xp += xp;
  while (p.level < cap && p.xp >= heroXpNeed(def, p)) {
    p.xp -= heroXpNeed(def, p);
    p.level++;
    gained++;
  }
  if (p.level >= cap) p.xp = 0;
  return gained;
}

/** Adds XP in place. Returns how many levels were gained. */
export function addPlayerXp(player: { level: number; xp: number }, xp: number): number {
  let gained = 0;
  player.xp += xp;
  while (player.level < PLAYER_LEVEL_CAP && player.xp >= playerXpToNext(player.level)) {
    player.xp -= playerXpToNext(player.level);
    player.level++;
    gained++;
  }
  if (player.level >= PLAYER_LEVEL_CAP) player.xp = 0;
  return gained;
}

/** Next wave after a clear: wave 100 rolls into the next stage. */
export function advance(stage: number, wave: number): { stage: number; wave: number } {
  return wave >= BALANCE.wave.perStage ? { stage: stage + 1, wave: 1 } : { stage, wave: wave + 1 };
}
