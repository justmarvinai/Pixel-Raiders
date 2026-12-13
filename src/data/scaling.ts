import type { Stats } from './types';
import { BALANCE } from './balance';

/**
 * Curves: how strong enemies are on each wave and what waves pay.
 * These decide the pace of the whole game. Tune with `npm run sim`.
 */

/**
 * A normal enemy at multiplier 1, before archetype multipliers.
 *
 * Normal enemies are glass cannons on purpose: low HP so a wave resolves in a
 * few rounds (10-20 s at x1), high ATK so a squad that cannot kill fast enough
 * is wiped quickly. Bosses are the opposite (see enemies.ts): huge HP, modest
 * hits, a fight of minutes.
 */
export const ENEMY_BASE: Stats = { hp: 210, atk: 260, def: 60, spd: 92, critRate: 5, critDmg: 50, acc: 0, res: 0 };

/**
 * Enemy HP/ATK/DEF multiplier at the first wave of each stage (index 0 = stage 1).
 * The last wave of a stage (its boss) sits just under the next entry.
 * Fitted with `npm run tune` (Stages 2–10, Milestone 5) to the pace approved
 * after Milestone 4, for a player who works their gear, claims the goals and
 * spends Skill Points. Squads grow in steps (gear star tiers, ascensions, a
 * Legendary at the end of Stage 3), so the table does too.
 * Milestone 3's fit, before the goals and the tree: [0.55, 3.21, 5.69, 6.49,
 * 8.01, 11.01, 11.53, 16.12, 16.5, 17.66, 21.39].
 */
export const STAGE_START_MULT = [0.55, 3.21, 6.29, 6.29, 9.24, 11.41, 14.08, 20.68, 20.68, 27.47, 32.62];
/** Growth per stage once the table runs out, while squads still grow fast. */
export const STAGE_MULT_BEYOND = 1.08;
/**
 * The end of growth (question O2). Around Stage 18 a squad stands at 6★ level
 * 100 with its gear at 6★ +20; from then on mostly Skill Points add power, a
 * fixed bonus per point and a few points an hour. So from stage `from` on
 * enemies no longer grow by a share of their strength but by a fixed step:
 * each stage adds `step` times the strength of stage `from`, and `accRes` ACC
 * and RES instead of ENEMY_ACC_RES_PER_STAGE. A finished squad keeps
 * marching: stages slowly grow longer (about 20 minutes at ×1, 30 by Stage
 * 80), never hours.
 */
export const LATE_GROWTH = { from: 19, step: 0.01, accRes: 3 };
/**
 * HP of the bosses (waves 50 and 100) in the first stages, as a share of the
 * usual (index 0 = stage 1; later stages 1). The first boss fights introduce
 * the idea without dragging on; from Stage 4 a boss is a full wall again.
 */
export const EARLY_BOSS_HP = [0.6, 0.8, 0.9];
export const earlyBossHp = (stage: number) => EARLY_BOSS_HP[stage - 1] ?? 1;
/** ACC and RES enemies gain per stage (until LATE_GROWTH.from). */
export const ENEMY_ACC_RES_PER_STAGE = 12;

/** Late stages finished before `stage` begins (0 up to LATE_GROWTH.from). */
const lateStages = (stage: number) => Math.max(0, stage - LATE_GROWTH.from);

function stageStart(stage: number): number {
  const t = STAGE_START_MULT;
  if (stage <= t.length) return t[stage - 1];
  const late = Math.min(lateStages(stage), stage - t.length);
  return t[t.length - 1] * STAGE_MULT_BEYOND ** (stage - t.length - late) * (1 + LATE_GROWTH.step * late);
}

/** ACC and RES enemies have on a stage, on top of their own. */
export const enemyAccRes = (stage: number) =>
  ENEMY_ACC_RES_PER_STAGE * (Math.min(stage, LATE_GROWTH.from) - 1) + LATE_GROWTH.accRes * lateStages(stage);

/** Enemy stat multiplier for a stage (1-based) and wave (1..100). Linear within a stage. */
export function enemyMult(stage: number, wave: number): number {
  const a = stageStart(stage);
  const b = stageStart(stage + 1);
  return a + (b - a) * ((wave - 1) / BALANCE.wave.perStage);
}

export const globalWave = (stage: number, wave: number) => (stage - 1) * BALANCE.wave.perStage + wave;

/** How many enemies a normal wave fields. */
export function waveSize(wave: number): { min: number; max: number } {
  if (wave <= 3) return { min: 1, max: 2 };
  if (wave <= 8) return { min: 2, max: 3 };
  if (wave <= 60) return { min: 3, max: 4 };
  return { min: 3, max: 5 };
}

export const REWARD_RANK_MULT = { normal: 1, elite: 2.5, midboss: 8, boss: 20, dummy: 0, raid: 0 } as const;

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

/** XP needed to go from `level` to `level + 1`. */
export const heroXpToNext = (level: number) => Math.round(40 + 12 * level ** 2);
export const playerXpToNext = (level: number) => Math.round(80 + 45 * level ** 1.3);
export const PLAYER_LEVEL_CAP = 1000;
