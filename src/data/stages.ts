import type { StageDef } from './types';

/**
 * Stage themes in play order. After the last one the list repeats as higher cycles.
 * `backdrop` must exist in public/assets/backdrops (see tools/art/backdrops).
 */
export const STAGES: StageDef[] = [
  {
    id: 'plains',
    name: 'Greenreach Plains',
    backdrop: 'plains',
    affinity: 'rift',
    signature: 'shock',
    ambience: 'forest_day',
    enemyTint: 0xffffff,
    pool: ['footsoldier', 'wretch', 'archer', 'marauder', 'husk'],
    escort: 'footsoldier',
    elite: 'elite',
    midboss: 'midboss',
    boss: 'boss',
    midbossName: 'Garrow the Reaver',
    gearSets: ['warcry', 'swiftfoot', 'bulwark'],
    bossName: 'Stormcaller Varn',
  },
  {
    id: 'forest',
    name: 'Whisperwood',
    backdrop: 'forest',
    affinity: 'guile',
    signature: 'poison',
    ambience: 'forest_day_rain',
    enemyTint: 0xb9e6a0,
    pool: ['wretch', 'skitterfang', 'lurker', 'cultist', 'husk', 'marauder'],
    escort: 'wretch',
    elite: 'elite',
    midboss: 'midboss',
    boss: 'boss',
    midbossName: 'Thornhide Alpha',
    gearSets: ['keen_eye', 'truesight', 'lifedrinker'],
    bossName: 'The Rootmother',
  },
  {
    id: 'desert',
    name: 'Scorched Dunes',
    backdrop: 'desert',
    affinity: 'might',
    signature: 'burn',
    ambience: 'beach',
    enemyTint: 0xffc890,
    pool: ['footsoldier', 'thrall', 'marauder', 'cultist', 'archer', 'husk'],
    escort: 'footsoldier',
    elite: 'elite',
    midboss: 'midboss',
    boss: 'boss',
    midbossName: 'Sandscour Khet',
    gearSets: ['ember_guard', 'executioner', 'relentless'],
    bossName: 'Ashen Pharaoh Sutekh',
  },
  {
    id: 'cave',
    name: 'Hollowdeep Caverns',
    backdrop: 'cave',
    affinity: 'arcana',
    signature: 'weaken',
    ambience: 'cave',
    enemyTint: 0xb0a0ff,
    pool: ['wretch', 'cultist', 'cultist', 'skitterfang', 'thrall', 'husk'],
    escort: 'wretch',
    elite: 'elite',
    midboss: 'midboss',
    boss: 'boss',
    midbossName: 'The Gloom Warden',
    gearSets: ['ironhide', 'warding', 'stunlock'],
    bossName: 'Umbral Devourer',
  },
  {
    id: 'swamp',
    name: 'Mirefen',
    backdrop: 'swamp',
    affinity: 'guile',
    signature: 'slow',
    ambience: 'forest_night_rain',
    enemyTint: 0x9ad6c0,
    pool: ['footsoldier', 'thrall', 'cultist', 'husk', 'husk', 'lurker'],
    escort: 'footsoldier',
    elite: 'elite',
    midboss: 'midboss',
    boss: 'boss',
    midbossName: 'Bogfather Murl',
    gearSets: ['immortal', 'retaliation', 'warcry'],
    bossName: 'The Drowned Matron',
  },
];

/** Scene used while in training mode. */
export const TRAINING_BACKDROP = 'training';
export const TRAINING_AMBIENCE = 'forest_day';

/** Roman numeral suffix for cycles: stage 6 = "Greenreach Plains II". */
export function stageAt(stageNumber: number): { def: StageDef; cycle: number } {
  const i = (stageNumber - 1) % STAGES.length;
  return { def: STAGES[i], cycle: Math.floor((stageNumber - 1) / STAGES.length) + 1 };
}
