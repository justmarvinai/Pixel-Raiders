/** Builds the combatants for a wave: the player's squad and the enemy pack. */
import { BALANCE } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { ENEMIES } from '@/data/enemies';
import { ENEMY_BASE, earlyBossHp, enemyAccRes, enemyMult, waveSize } from '@/data/scaling';
import { stageAt } from '@/data/stages';
import type { EnemyDef, StageDef } from '@/data/types';
import type { UnitSpec } from './battle';
import { Rng, hashSeed } from './rng';
import type { ArtifactId } from '@/data/artifacts';
import { artifactPassives, type Front } from './artifacts';
import { gearPassives, type GearItem } from './gear';
import { freshSkills, treePassive, type TreeTotals } from './skilltree';
import { heroStats, upgradedSkill, type ChampionProgress } from './stats';

export type WaveKind = 'normal' | 'elite' | 'midboss' | 'boss' | 'training';

export function waveKind(wave: number): WaveKind {
  if (wave === BALANCE.wave.bossAt) return 'boss';
  if (wave === BALANCE.wave.midbossAt) return 'midboss';
  if (wave % BALANCE.wave.eliteEvery === 0) return 'elite';
  return 'normal';
}

/** What a champion brings into a fight besides itself. */
export interface HeroKit {
  /** Skill cooldowns carried over from the last wave. */
  cooldowns?: number[];
  /** The items it wears. */
  gear?: readonly GearItem[];
  tree?: TreeTotals;
  /** The artifact it wears, and where the fight is (some artifacts work only on the march or only in raids). */
  artifact?: ArtifactId;
  front?: Front;
}

/** A champion as the battle sees it: stats with gear, the Skill Tree and its artifact, upgraded skills, passives (its own, gear sets, the tree, the artifact). */
export function heroSpec(id: string, progress: ChampionProgress, slot: number, kit: HeroKit = {}): UnitSpec {
  const { cooldowns, gear = [], tree, artifact, front = 'march' } = kit;
  const def = CHAMPION_BY_ID[id];
  if (!def) throw new Error(`Unknown champion ${id}`);
  const skills = [upgradedSkill(def.basic, progress.skillLv[0] ?? 0)];
  const treeBonus = tree ? treePassive(tree) : null;
  if (def.skill) skills.push(upgradedSkill(def.skill, progress.skillLv[1] ?? 0));
  return {
    uid: `h:${id}`,
    defId: id,
    name: def.name,
    side: 'hero',
    slot,
    affinity: def.affinity,
    rank: 'hero',
    stats: heroStats(def, progress, gear, tree, artifact),
    skills,
    passives: [...(def.passive ? [def.passive] : []), ...gearPassives(gear), ...(treeBonus ? [treeBonus] : []), ...artifactPassives(artifact, front)],
    cooldowns: tree && freshSkills(tree) ? undefined : cooldowns,
    view: { sprite: def.sprite, scale: 1, tint: def.tint },
  };
}

/** `hp` scales HP on top of the wave's multiplier (the early bosses). */
function enemySpec(def: EnemyDef, stage: StageDef, stageNumber: number, mult: number, slot: number, index: number, name?: string, hp = 1): UnitSpec {
  const accRes = enemyAccRes(stageNumber);
  return {
    uid: `e:${index}:${def.id}`,
    defId: def.id,
    name: name ?? def.name,
    side: 'enemy',
    slot,
    affinity: def.affinity ?? stage.affinity,
    rank: def.rank,
    stats: {
      hp: Math.round(ENEMY_BASE.hp * def.stat.hp * mult * hp),
      atk: Math.round(ENEMY_BASE.atk * def.stat.atk * mult),
      def: Math.round(ENEMY_BASE.def * def.stat.def * mult),
      spd: Math.round(ENEMY_BASE.spd * def.stat.spd),
      critRate: def.stat.critRate ?? ENEMY_BASE.critRate,
      critDmg: def.stat.critDmg ?? ENEMY_BASE.critDmg,
      acc: (def.stat.acc ?? ENEMY_BASE.acc) + accRes,
      res: (def.stat.res ?? ENEMY_BASE.res) + accRes,
    },
    skills: [def.basic, ...(def.skills ?? [])],
    passives: def.passive ? [def.passive] : [],
    signature: stage.signature,
    signatureTurns: stage.signatureTurns,
    view: { sprite: def.sprite, scale: def.scale, tint: def.tint },
  };
}

export interface WavePlan {
  kind: WaveKind;
  enemies: UnitSpec[];
  /** For battle RNG; same wave always plays the same opening. */
  seed: number;
  bossName?: string;
}

/** The enemy pack for a stage (1-based, endless) and wave (1..100). Deterministic. */
export function buildWave(stageNumber: number, wave: number): WavePlan {
  const { def: stage } = stageAt(stageNumber);
  const seed = hashSeed('wave', stageNumber, wave);
  const rng = new Rng(seed);
  const mult = enemyMult(stageNumber, wave);
  const kind = waveKind(wave);
  const ids: { id: string; name?: string; hp?: number }[] = [];

  if (kind === 'boss') {
    ids.push({ id: stage.escort }, { id: stage.boss, hp: earlyBossHp(stageNumber) }, { id: stage.escort });
  } else if (kind === 'midboss') {
    ids.push({ id: stage.escort }, { id: stage.midboss, hp: earlyBossHp(stageNumber) }, { id: stage.escort });
  } else if (kind === 'elite') {
    const adds = rng.int(2, 3);
    ids.push({ id: stage.elite });
    for (let i = 0; i < adds; i++) ids.push({ id: rng.pick(stage.pool) });
  } else {
    const { min, max } = waveSize(wave);
    const n = rng.int(min, max);
    for (let i = 0; i < n; i++) ids.push({ id: rng.pick(stage.pool) });
  }

  const enemies = ids.map((e, i) => enemySpec(ENEMIES[e.id], stage, stageNumber, mult, i, i, e.name, e.hp));
  const boss = enemies.find((e) => e.rank === 'boss' || e.rank === 'midboss');
  return { kind, enemies, seed, bossName: boss?.name };
}

/** A hand-made pack (the prologue, later challenges): explicit enemies at a fixed multiplier. */
export function buildScripted(stage: StageDef, ids: { id: string; name?: string }[], mult: number, seed: number): WavePlan {
  const enemies = ids.map((e, i) => enemySpec(ENEMIES[e.id], stage, 1, mult, i, i, e.name));
  const boss = enemies.find((e) => e.rank === 'boss' || e.rank === 'midboss');
  const kind: WaveKind = boss ? (boss.rank === 'boss' ? 'boss' : 'midboss') : enemies.some((e) => e.rank === 'elite') ? 'elite' : 'normal';
  return { kind, enemies, seed, bossName: boss?.name };
}

/** Training-mode pack: dummies scaled to the farm wave. `round` varies the seed. */
export function buildTraining(stageNumber: number, wave: number, round: number): WavePlan {
  const { def: stage } = stageAt(stageNumber);
  const mult = enemyMult(stageNumber, Math.max(1, wave)) * BALANCE.training.dummyHp;
  const enemies = Array.from({ length: BALANCE.training.dummies }, (_, i) => enemySpec(ENEMIES.dummy, stage, stageNumber, mult, i, i));
  return { kind: 'training', enemies, seed: hashSeed('training', stageNumber, wave, round) };
}
