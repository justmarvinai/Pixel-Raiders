import type { Stats } from './types';
import { BALANCE } from './balance';

/**
 * Curves: how strong enemies are on each wave and what waves pay.
 * These decide the pace of the whole game. Tune with `npm run sim`.
 */

/**
 * A normal enemy at multiplier 1, before archetype multipliers.
 *
 * Enemies are glass cannons on purpose: low HP so waves resolve in a few rounds,
 * high ATK so a squad that cannot kill fast enough is wiped quickly. That gives
 * short waves and a sharp, readable wall.
 */
export const ENEMY_BASE: Stats = { hp: 260, atk: 220, def: 60, spd: 92, critRate: 5, critDmg: 50, acc: 0, res: 0 };

/** Enemy HP/ATK/DEF multiplier at the first wave of each stage (index 0 = stage 1). */
export const STAGE_START_MULT = [0.7, 6.8, 10, 12.6, 15, 17.4, 19.8, 22.2, 24.6, 27];
/** Growth per stage once the table runs out. */
export const STAGE_MULT_BEYOND = 1.08;
/** ACC and RES enemies gain per stage. */
export const ENEMY_ACC_RES_PER_STAGE = 12;

function stageStart(stage: number): number {
  const t = STAGE_START_MULT;
  if (stage <= t.length) return t[stage - 1];
  return t[t.length - 1] * STAGE_MULT_BEYOND ** (stage - t.length);
}

/** Enemy stat multiplier for a stage (1-based) and wave (1..100). Linear within a stage. */
export function enemyMult(stage: number, wave: number): number {
  const a = stageStart(stage);
  const b = stageStart(stage + 1);
  return a + (b - a) * ((wave - 1) / BALANCE.wave.perStage);
}

export const globalWave = (stage: number, wave: number) => (stage - 1) * BALANCE.wave.perStage + wave;

/** How many enemies a normal wave fields. */
export function waveSize(wave: number): { min: number; max: number } {
  if (wave <= 8) return { min: 2, max: 3 };
  if (wave <= 30) return { min: 3, max: 4 };
  return { min: 3, max: 5 };
}

export const REWARD_RANK_MULT = { normal: 1, elite: 2.5, midboss: 8, boss: 20, dummy: 0 } as const;

/** Gold dropped by one normal enemy. */
export const goldPerKill = (gw: number) => Math.round(6 + gw * 0.9 + gw ** 1.35 * 0.02);
/** Bonus gold for clearing the wave. */
export const goldPerWave = (gw: number) => Math.round(10 + gw * 1.5);
/** XP each active champion earns for clearing a wave. */
export const heroXpPerWave = (gw: number) => Math.round(55 + gw * 6.5);
/** Player XP for clearing a wave. */
export const playerXpPerWave = (gw: number) => Math.round(12 + gw * 0.6);
/** Wave-clear reward multiplier for special waves. */
export const waveRewardMult = (wave: number) =>
  wave === BALANCE.wave.bossAt ? 6 : wave === BALANCE.wave.midbossAt ? 3 : wave % BALANCE.wave.eliteEvery === 0 ? 1.5 : 1;

/** Starstones from boss waves (spent on ascension from M2). */
export const starstonesFor = (stage: number, wave: number) =>
  wave === BALANCE.wave.bossAt ? 10 + stage * 5 : wave === BALANCE.wave.midbossAt ? 4 + stage * 2 : 0;

/** XP needed to go from `level` to `level + 1`. */
export const heroXpToNext = (level: number) => Math.round(40 + 30 * level ** 1.55);
export const playerXpToNext = (level: number) => Math.round(80 + 45 * level ** 1.3);
export const PLAYER_LEVEL_CAP = 1000;
