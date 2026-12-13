import type { Affinity, Mods, Rarity, Role, Stats } from './types';

/** Global balance knobs. See docs/BALANCE.md before changing. */
export const BALANCE = {
  team: { max: 5, min: 1 },

  combat: {
    /** damage = raw * S / (S + DEF * defWeight), S = attacker's scaling stat in ATK terms. */
    defWeight: 1,
    /** How much of each stat counts as 1 ATK when a skill scales with it. */
    statAsAtk: { atk: 1, def: 1.5, hp: 0.09 },
    variance: 0.05,
    critRateCap: 100,
    /** Turn meter is 0..100. Initial random head start so equal speeds do not move in lockstep. */
    startMeterJitter: 12,
    /** Counterattacks deal this fraction of a normal basic attack. */
    counterDamage: 0.75,
    /** Percent-max-HP damage on elites/bosses is capped at source ATK x this, per stack. */
    dotCapAtkMult: 2.2,
    /** Hard stop for a single wave (about 9 minutes at x1). */
    maxTurns: 900,
    /**
     * Bosses gain this much damage per turn (all units' turns) after `enrageAfterTurns`.
     * A turn is about 0.6 s at x1, so the pressure starts after three minutes and
     * ends a hopeless boss fight at around five.
     */
    enrageAfterTurns: 300,
    enragePerTurn: 0.015,
    /** `executeDmgPct` (Skill Tree) applies to targets below this share of their HP. */
    executeBelow: 0.3,
  },

  affinity: {
    advantageDmg: 1.25,
    advantageCrit: 15,
    disadvantageDmg: 0.8,
    /** key beats value; Rift has no entry and is neutral both ways. */
    beats: { might: 'guile', guile: 'arcana', arcana: 'might' } as Partial<Record<Affinity, Affinity>>,
  },

  resist: { base: 0.03, perPoint: 1 / 400, min: 0.03, max: 0.85 },

  wave: {
    perStage: 100,
    midbossAt: 50,
    bossAt: 100,
    eliteEvery: 10,
    /** Fraction of missing HP restored between waves (1 = fresh fight every wave). */
    healBetweenWaves: 1,
    /** Skill cooldowns carry over from wave to wave, so every wave does not open with a full volley. */
    carryCooldowns: true,
  },

  training: {
    /** Fraction of the last cleared wave's rewards per training round. */
    goldRate: 0.25,
    xpRate: 0.4,
    dummies: 3,
    /** Dummy HP as a multiple of a normal enemy on the farm wave. */
    dummyHp: 1.6,
    /**
     * Auto-retry once squad power has grown enough since the wipe. How much is
     * enough depends on how close the fight was (see `retryPowerGain`): a wave
     * lost with the enemy nearly dead needs `min`, a hopeless one `max`.
     */
    retryGain: { min: 0.03, max: 0.3 },
    /** ...or after this many training rounds regardless, so a lucky run can happen. */
    autoRetryRounds: 40,
  },

  /**
   * Rewards for time away (game closed; a hidden tab keeps fighting): a fraction
   * of what the squad was earning per second while playing, for at most the cap.
   * Both grow in tiers (upgrades arrive with the player progression systems);
   * index 0 is the start. The share stays within 5–20% of active play.
   */
  away: {
    minSeconds: 60,
    capHours: [1, 4, 8, 12, 18, 24, 32, 48],
    rate: [0.05, 0.075, 0.1, 0.125, 0.15, 0.2],
    /** Seconds one cleared wave is assumed to take when estimating active earnings. */
    waveSeconds: 14,
  },

  /** Battle speeds and the stage the player must have cleared to use each (0: from the start). */
  speeds: [
    { speed: 1, after: 0 },
    { speed: 2, after: 1 },
    { speed: 3, after: 25 },
  ],
  /** Speed of the battle while its tab is hidden: faster speeds are for watched play. */
  hiddenSpeed: 1,
} as const;

/** Level cap for each star count (index = stars). */
export const LEVEL_CAP = [0, 10, 25, 40, 65, 80, 100] as const;
export const MAX_STARS = 6;
export const BASE_STARS: Record<Rarity, number> = { common: 1, rare: 2, epic: 3, legendary: 4 };

/** Role templates at level 1, legendary quality. */
export const ROLE_BASE: Record<Role, Stats> = {
  attacker: { hp: 900, atk: 100, def: 60, spd: 105, critRate: 15, critDmg: 50, acc: 10, res: 10 },
  defender: { hp: 1300, atk: 70, def: 95, spd: 95, critRate: 10, critDmg: 50, acc: 10, res: 30 },
  support: { hp: 1100, atk: 75, def: 75, spd: 108, critRate: 10, critDmg: 50, acc: 20, res: 30 },
  controller: { hp: 1000, atk: 85, def: 70, spd: 110, critRate: 10, critDmg: 50, acc: 40, res: 20 },
};

/** HP/ATK/DEF multiplier by rarity. */
export const RARITY_STAT: Record<Rarity, number> = { common: 0.72, rare: 0.82, epic: 0.92, legendary: 1 };

/** HP/ATK/DEF multiplier by star count (index = stars). */
export const STAR_STAT = [0, 1, 1.1, 1.21, 1.33, 1.46, 1.6] as const;

/** HP/ATK/DEF growth per level above 1 (linear). Level 100 = x7.93. */
export const LEVEL_GROWTH = 0.07;
/** ACC and RES gained per level. */
export const LEVEL_ACC_RES = 0.5;
/** HP/ATK/DEF bonus per blue star. */
export const AWAKEN_STAT = 0.05;

export const ZERO_MODS: Mods = {
  hpPct: 0,
  atkPct: 0,
  defPct: 0,
  spdPct: 0,
  critRate: 0,
  critDmg: 0,
  acc: 0,
  res: 0,
  dmgDealtPct: 0,
  dmgTakenPct: 0,
  healReceivedPct: 0,
  lifesteal: 0,
  counter: 0,
  bossDmgPct: 0,
  advDmgPct: 0,
  executeDmgPct: 0,
  healDonePct: 0,
};

/** Single display rating for a stat block. */
export function powerOf(s: Stats): number {
  return Math.round(powerScore(s));
}

/** The rating before rounding, for comparing small differences. */
export function powerScore(s: Stats): number {
  const offence = s.atk * (1 + (Math.min(s.critRate, 100) / 100) * (s.critDmg / 100)) * (s.spd / 100);
  const defence = s.hp * (1 + s.def / 300);
  return Math.sqrt(offence * defence) * 0.6 + (s.acc + s.res) * 2;
}
