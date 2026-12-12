/** Rewards and levelling. Pure functions shared by the game and the simulator. */
import { BALANCE } from '@/data/balance';
import {
  PLAYER_LEVEL_CAP,
  REWARD_RANK_MULT,
  globalWave,
  goldPerKill,
  goldPerWave,
  heroXpPerWave,
  heroXpToNext,
  playerXpPerWave,
  playerXpToNext,
  waveRewardMult,
  waveSize,
} from '@/data/scaling';
import type { Drops } from '@/data/currencies';
import { waveDrops } from '@/data/economy';
import type { EnemyRank } from '@/data/types';
import { levelCap, type ChampionProgress } from './stats';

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
export function retryPowerGain(enemyHpLeft: number): number {
  const { min, max } = BALANCE.training.retryGain;
  const dealt = Math.max(0.01, 1 - enemyHpLeft);
  return Math.min(max, Math.max(min, Math.sqrt(1 / dealt) - 1));
}

/** One training round, based on the wave the squad is stuck on. */
export function trainingRewards(stage: number, wave: number): WaveRewards {
  const gw = Math.max(1, globalWave(stage, wave) - 1);
  const t = BALANCE.training;
  return {
    gold: Math.max(1, Math.round((goldPerWave(gw) + goldPerKill(gw) * 3) * t.goldRate)),
    heroXp: Math.max(1, Math.round(heroXpPerWave(gw) * t.xpRate)),
    playerXp: Math.max(1, Math.round(playerXpPerWave(gw) * t.xpRate)),
    drops: {},
  };
}

/**
 * Rewards for time away from the game: a fraction of what clearing waves around
 * the current position pays, for at most the cap of the current tier.
 */
export function awayRewards(stage: number, wave: number, seconds: number, capTier: number, rateTier: number): { rewards: WaveRewards; capped: boolean; capSeconds: number; rate: number } {
  const a = BALANCE.away;
  const capSeconds = a.capHours[Math.min(capTier, a.capHours.length - 1)] * 3600;
  const rate = a.rate[Math.min(rateTier, a.rate.length - 1)];
  const gw = Math.max(1, globalWave(stage, wave) - 1);
  const size = waveSize(wave);
  const waves = (Math.min(seconds, capSeconds) / a.waveSeconds) * rate;
  const gold = goldPerWave(gw) + goldPerKill(gw) * ((size.min + size.max) / 2);
  return {
    rewards: { gold: Math.round(gold * waves), heroXp: Math.round(heroXpPerWave(gw) * waves), playerXp: Math.round(playerXpPerWave(gw) * waves), drops: {} },
    capped: seconds > capSeconds,
    capSeconds,
    rate,
  };
}

/** Adds XP in place. Returns how many levels were gained. XP stops at the star cap. */
export function addHeroXp(p: ChampionProgress, xp: number): number {
  const cap = levelCap(p.stars);
  let gained = 0;
  p.xp += xp;
  while (p.level < cap && p.xp >= heroXpToNext(p.level)) {
    p.xp -= heroXpToNext(p.level);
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
