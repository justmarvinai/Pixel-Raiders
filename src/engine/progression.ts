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
  starstonesFor,
  waveRewardMult,
} from '@/data/scaling';
import type { EnemyRank } from '@/data/types';
import { levelCap, type ChampionProgress } from './stats';

export interface WaveRewards {
  gold: number;
  heroXp: number;
  playerXp: number;
  starstones: number;
}

export function waveRewards(stage: number, wave: number): WaveRewards {
  const gw = globalWave(stage, wave);
  const m = waveRewardMult(wave);
  return {
    gold: Math.round(goldPerWave(gw) * m),
    heroXp: Math.round(heroXpPerWave(gw) * m),
    playerXp: Math.round(playerXpPerWave(gw) * m),
    starstones: starstonesFor(stage, wave),
  };
}

export function killGold(stage: number, wave: number, rank: EnemyRank | 'hero'): number {
  if (rank === 'hero') return 0;
  return Math.round(goldPerKill(globalWave(stage, wave)) * REWARD_RANK_MULT[rank]);
}

/** One training round, based on the wave the squad is stuck on. */
export function trainingRewards(stage: number, wave: number): WaveRewards {
  const gw = Math.max(1, globalWave(stage, wave) - 1);
  const t = BALANCE.training;
  return {
    gold: Math.max(1, Math.round((goldPerWave(gw) + goldPerKill(gw) * 3) * t.goldRate)),
    heroXp: Math.max(1, Math.round(heroXpPerWave(gw) * t.xpRate)),
    playerXp: Math.max(1, Math.round(playerXpPerWave(gw) * t.xpRate)),
    starstones: 0,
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
