import { AWAKEN_STAT, BASE_STARS, LEVEL_ACC_RES, LEVEL_CAP, LEVEL_GROWTH, RARITY_STAT, ROLE_BASE, STAR_STAT, powerOf } from '@/data/balance';
import { heroXpToNext } from '@/data/scaling';
import type { ChampionDef, SkillDef, Stats } from '@/data/types';
import type { ArtifactId } from '@/data/artifacts';
import { artifactPower, artifactStats } from './artifacts';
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

export const levelCap = (stars: number) => LEVEL_CAP[stars];

/**
 * The stretch of the level curves a star covers, from `from` (at level 1) to
 * `to` (at its cap). Ascending starts a champion again at level 1 without
 * making it weaker: on the first star of its rarity it climbs the curves from
 * level 1, and every star it ascends to after that covers the stretch from the
 * last star's cap to its own. A champion that ascended from 3 to 4 stars is
 * at 40 on the curves at level 1 and at 65 at its cap.
 */
export function starStretch(def: Pick<ChampionDef, 'rarity'>, stars: number): { from: number; to: number } {
  const to = LEVEL_CAP[stars];
  return stars <= BASE_STARS[def.rarity] ? { from: 1, to } : { from: LEVEL_CAP[stars - 1], to };
}

/** Where a champion stands on the level curves (see `starStretch`): its level on its first star, more after ascending. */
export function growthLevel(def: Pick<ChampionDef, 'rarity'>, p: Pick<ChampionProgress, 'level' | 'stars'>): number {
  const { from, to } = starStretch(def, p.stars);
  return to > 1 ? from + ((p.level - 1) * (to - from)) / (to - 1) : p.level;
}

/** The level on a star that stands where `growth` does on the curves (with a fraction; between 1 and the cap). */
export function levelForGrowth(def: Pick<ChampionDef, 'rarity'>, stars: number, growth: number): number {
  const { from, to } = starStretch(def, stars);
  const level = to > from ? 1 + ((growth - from) * (to - 1)) / (to - from) : 1;
  return Math.max(1, Math.min(to, level));
}

/** XP from a champion's level to the next: what the curve asks for the stretch that level covers. */
export function heroXpNeed(def: Pick<ChampionDef, 'rarity'>, p: Pick<ChampionProgress, 'level' | 'stars'>): number {
  const { from, to } = starStretch(def, p.stars);
  const step = to > 1 ? (to - from) / (to - 1) : 1;
  return Math.max(1, Math.round(heroXpToNext(growthLevel(def, p)) * step));
}

/** Stats of a champion before gear and Skill Tree bonuses. */
export function championStats(def: ChampionDef, p: Pick<ChampionProgress, 'level' | 'stars' | 'awaken'>): Stats {
  const base = ROLE_BASE[def.role];
  const bias = def.statBias ?? {};
  const grown = growthLevel(def, p) - 1;
  const scale = RARITY_STAT[def.rarity] * (1 + LEVEL_GROWTH * grown) * STAR_STAT[p.stars] * (1 + AWAKEN_STAT * p.awaken);
  const flat = LEVEL_ACC_RES * grown;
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
 * Stats with the champion's gear (`gear` = the items it wears), the Skill Tree
 * and its artifact, which all add to them as gear does.
 */
export function heroStats(def: ChampionDef, p: Pick<ChampionProgress, 'level' | 'stars' | 'awaken'>, gear: readonly GearItem[] = [], tree?: TreeTotals, artifact?: ArtifactId): Stats {
  const base = championStats(def, p);
  if (!gear.length && !tree && !artifact) return base;
  const totals = gear.length ? gearTotals(gear) : zeroTotals();
  if (tree) for (const [k, v] of Object.entries(treeStats(tree)) as [keyof ReturnType<typeof treeStats>, number][]) totals[k] += v;
  for (const [k, v] of Object.entries(artifactStats(artifact)) as [keyof typeof totals, number][]) totals[k] += v;
  return applyGear(base, totals);
}

/**
 * One rating for a champion: stats with gear, the Skill Tree and its artifact,
 * plus skill upgrades, set effects, the tree's battle bonuses and what the
 * artifact does in battle.
 */
export function championPower(def: ChampionDef, p: ChampionProgress, gear: readonly GearItem[] = [], tree?: TreeTotals, artifact?: ArtifactId): number {
  const skillBonus = 1 + 0.02 * p.skillLv.reduce((a, b) => a + b, 0);
  const bonus = gearPowerBonus(gear) + (tree ? treePowerBonus(tree) : 0) + artifactPower(artifact);
  return Math.round(powerOf(heroStats(def, p, gear, tree, artifact)) * skillBonus * Math.max(0.1, 1 + bonus));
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
