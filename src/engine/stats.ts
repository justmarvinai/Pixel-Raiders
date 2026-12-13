import { AWAKEN_STAT, LEVEL_ACC_RES, LEVEL_CAP, LEVEL_GROWTH, RARITY_STAT, ROLE_BASE, STAR_STAT, powerOf } from '@/data/balance';
import type { ChampionDef, SkillDef, Stats } from '@/data/types';
import { applyGear, gearPowerBonus, gearTotals, zeroTotals, type GearItem } from './gear';
import { treePowerBonus, treeStats, type TreeTotals } from './skilltree';

/** A champion as the player owns it. */
export interface ChampionProgress {
  level: number;
  xp: number;
  stars: number;
  /** Blue stars, 0..6. */
  awaken: number;
  /** Upgrade steps bought per skill: [basic, skill]. */
  skillLv: number[];
}

/** Stats of a champion before gear and Skill Tree bonuses. */
export function championStats(def: ChampionDef, p: Pick<ChampionProgress, 'level' | 'stars' | 'awaken'>): Stats {
  const base = ROLE_BASE[def.role];
  const bias = def.statBias ?? {};
  const scale = RARITY_STAT[def.rarity] * (1 + LEVEL_GROWTH * (p.level - 1)) * STAR_STAT[p.stars] * (1 + AWAKEN_STAT * p.awaken);
  const flat = LEVEL_ACC_RES * (p.level - 1);
  return {
    hp: Math.round(base.hp * (bias.hp ?? 1) * scale),
    atk: Math.round(base.atk * (bias.atk ?? 1) * scale),
    def: Math.round(base.def * (bias.def ?? 1) * scale),
    spd: Math.round(base.spd * (bias.spd ?? 1)),
    critRate: Math.round(base.critRate * (bias.critRate ?? 1)),
    critDmg: Math.round(base.critDmg * (bias.critDmg ?? 1)),
    acc: Math.round(base.acc * (bias.acc ?? 1) + flat),
    res: Math.round(base.res * (bias.res ?? 1) + flat),
  };
}

/**
 * Stats with the champion's gear (`gear` = the items it wears) and the Skill
 * Tree, which adds to them as gear does.
 */
export function heroStats(def: ChampionDef, p: Pick<ChampionProgress, 'level' | 'stars' | 'awaken'>, gear: readonly GearItem[] = [], tree?: TreeTotals): Stats {
  const base = championStats(def, p);
  if (!gear.length && !tree) return base;
  const totals = gear.length ? gearTotals(gear) : zeroTotals();
  if (tree) for (const [k, v] of Object.entries(treeStats(tree)) as [keyof ReturnType<typeof treeStats>, number][]) totals[k] += v;
  return applyGear(base, totals);
}

export const levelCap = (stars: number) => LEVEL_CAP[stars];

/** One rating for a champion: stats with gear and the Skill Tree, plus skill upgrades, set effects and the tree's battle bonuses. */
export function championPower(def: ChampionDef, p: ChampionProgress, gear: readonly GearItem[] = [], tree?: TreeTotals): number {
  const skillBonus = 1 + 0.02 * p.skillLv.reduce((a, b) => a + b, 0);
  return Math.round(powerOf(heroStats(def, p, gear, tree)) * skillBonus * (1 + gearPowerBonus(gear) + (tree ? treePowerBonus(tree) : 0)));
}

/** Bake bought upgrade steps into a skill. Returns a new SkillDef. */
export function upgradedSkill(skill: SkillDef, steps: number): SkillDef {
  const ups = (skill.upgrades ?? []).slice(0, steps);
  if (ups.length === 0) return skill;
  const dmg = 1 + ups.reduce((a, u) => a + (u.dmgPct ?? 0), 0);
  const chance = ups.reduce((a, u) => a + (u.chancePct ?? 0), 0);
  const heal = 1 + ups.reduce((a, u) => a + (u.healPct ?? 0), 0);
  const cd = ups.reduce((a, u) => a + (u.cooldown ?? 0), 0);
  return {
    ...skill,
    cooldown: Math.max(skill.cooldown > 0 ? 1 : 0, skill.cooldown + cd),
    effects: skill.effects.map((e) => {
      switch (e.type) {
        case 'damage':
          return { ...e, mult: e.mult * dmg };
        case 'status':
          return e.chance != null && e.chance < 1 ? { ...e, chance: Math.min(1, e.chance + chance) } : e;
        case 'heal':
          return {
            ...e,
            pctMaxHp: e.pctMaxHp != null ? e.pctMaxHp * heal : undefined,
            atkMult: e.atkMult != null ? e.atkMult * heal : undefined,
            ofDamage: e.ofDamage != null ? e.ofDamage * heal : undefined,
          };
        case 'shield':
          return { ...e, pctMaxHp: e.pctMaxHp * heal };
        default:
          return e;
      }
    }),
  };
}
