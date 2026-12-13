import { MUSIC } from './fx';
import type { StageDef } from './types';

/**
 * Stage themes in play order. After the last one the list repeats as higher
 * cycles (stage 11 = "Greenreach Plains II"), each cycle in its own light
 * (`CYCLE_LOOKS`) and with stronger enemies.
 * `backdrop` must exist in public/assets/backdrops (see tools/art/backdrops),
 * `music` and `ambience` in public/assets/audio/audio.json.
 */
export const STAGES: StageDef[] = [
  {
    id: 'plains',
    name: 'Greenreach Plains',
    backdrop: 'plains',
    affinity: 'rift',
    signature: 'shock',
    ambience: 'forest_day',
    music: MUSIC.battle,
    pool: ['footsoldier', 'wretch', 'archer', 'marauder', 'husk'],
    escort: 'footsoldier',
    elite: 'warleader',
    midboss: 'garrow',
    boss: 'varn',
    gearSets: ['warcry', 'swiftfoot', 'bulwark'],
  },
  {
    id: 'forest',
    name: 'Whisperwood',
    backdrop: 'forest',
    affinity: 'guile',
    signature: 'poison',
    ambience: 'forest_day_rain',
    music: 'music_forest',
    pool: ['wretch', 'skitterfang', 'lurker', 'cultist', 'husk', 'marauder'],
    escort: 'wretch',
    elite: 'thornback',
    midboss: 'thornhide',
    boss: 'rootmother',
    gearSets: ['keen_eye', 'truesight', 'lifedrinker'],
  },
  {
    id: 'desert',
    name: 'Scorched Dunes',
    backdrop: 'desert',
    affinity: 'might',
    signature: 'burn',
    ambience: 'beach',
    music: 'music_desert',
    pool: ['footsoldier', 'thrall', 'marauder', 'cultist', 'archer', 'husk'],
    escort: 'footsoldier',
    elite: 'dune_reaver',
    midboss: 'khet',
    boss: 'sutekh',
    gearSets: ['ember_guard', 'executioner', 'relentless'],
  },
  {
    id: 'cave',
    name: 'Hollowdeep Caverns',
    backdrop: 'cave',
    affinity: 'arcana',
    signature: 'weaken',
    ambience: 'cave',
    music: 'music_cave',
    pool: ['wretch', 'cultist', 'cultist', 'skitterfang', 'thrall', 'husk'],
    escort: 'wretch',
    elite: 'gloomcaller',
    midboss: 'gloom_warden',
    boss: 'devourer',
    gearSets: ['ironhide', 'warding', 'stunlock'],
  },
  {
    id: 'swamp',
    name: 'Mirefen',
    backdrop: 'swamp',
    affinity: 'guile',
    signature: 'slow',
    ambience: 'forest_night_rain',
    music: 'music_swamp',
    pool: ['footsoldier', 'thrall', 'cultist', 'husk', 'husk', 'lurker'],
    escort: 'footsoldier',
    elite: 'bog_brute',
    midboss: 'murl',
    boss: 'matron',
    gearSets: ['immortal', 'retaliation', 'warcry'],
  },
  {
    id: 'tundra',
    name: 'Frostspire Tundra',
    backdrop: 'tundra',
    affinity: 'arcana',
    signature: 'freeze',
    // Two frozen turns in a row would be no fun.
    signatureTurns: 1,
    ambience: 'cave_storm',
    music: 'music_tundra',
    pool: ['footsoldier', 'wretch', 'thrall', 'archer', 'cultist', 'husk'],
    escort: 'wretch',
    elite: 'rimeguard',
    midboss: 'hrothgar',
    boss: 'ysvara',
    gearSets: ['warding', 'ironhide', 'swiftfoot'],
  },
  {
    id: 'volcano',
    name: 'Emberfall',
    backdrop: 'volcano',
    affinity: 'might',
    signature: 'armorBreak',
    ambience: 'volcano',
    music: 'music_volcano',
    pool: ['footsoldier', 'marauder', 'thrall', 'skitterfang', 'cultist', 'husk'],
    escort: 'footsoldier',
    elite: 'ashbound',
    midboss: 'gorrak',
    boss: 'magmaros',
    gearSets: ['ember_guard', 'stunlock', 'executioner'],
  },
  {
    id: 'coast',
    name: 'Sunken Coast',
    backdrop: 'coast',
    affinity: 'guile',
    signature: 'bleed',
    ambience: 'sea',
    music: 'music_coast',
    pool: ['wretch', 'marauder', 'lurker', 'archer', 'cultist', 'husk'],
    escort: 'wretch',
    elite: 'corsair',
    midboss: 'saltgrave',
    boss: 'kraag',
    gearSets: ['lifedrinker', 'retaliation', 'swiftfoot'],
  },
  {
    id: 'graveyard',
    name: 'Gravemoor',
    backdrop: 'graveyard',
    affinity: 'arcana',
    signature: 'curse',
    ambience: 'forest_night',
    music: 'music_graveyard',
    pool: ['footsoldier', 'archer', 'thrall', 'cultist', 'husk', 'husk'],
    escort: 'footsoldier',
    elite: 'bone_knight',
    midboss: 'morrow',
    boss: 'mortheon',
    gearSets: ['immortal', 'truesight', 'keen_eye'],
  },
  {
    id: 'citadel',
    name: 'Skyreach Citadel',
    backdrop: 'citadel',
    affinity: 'rift',
    signature: 'mark',
    ambience: 'beach_storm',
    music: 'music_citadel',
    pool: ['footsoldier', 'wretch', 'marauder', 'skitterfang', 'archer', 'cultist', 'husk'],
    escort: 'footsoldier',
    elite: 'templar',
    midboss: 'aurel',
    boss: 'ithriel',
    gearSets: ['bulwark', 'relentless', 'warcry'],
  },
];

/** Scene used while in training mode. */
export const TRAINING_BACKDROP = 'training';
export const TRAINING_AMBIENCE = 'forest_day';

export interface CycleLook {
  name: string;
  /** Multiplies the sky layer (0xRRGGBB). */
  sky: number;
  /** Multiplies every other backdrop layer. */
  land: number;
}

/**
 * The light each cycle of the ten themes is seen in: Cycle I as drawn, then
 * dusk, night and a blood moon, and round again. Tints multiply the backdrop
 * (light enough that the darkest themes still read); units keep their colours.
 */
export const CYCLE_LOOKS: CycleLook[] = [
  { name: 'Day', sky: 0xffffff, land: 0xffffff },
  { name: 'Dusk', sky: 0xffb48c, land: 0xf2d2be },
  { name: 'Night', sky: 0x7c8ad2, land: 0xa6b0e0 },
  { name: 'Blood Moon', sky: 0xe07878, land: 0xe0b4b0 },
];

/** The theme of a stage (1-based, endless) and which cycle of the themes it is in. */
export function stageAt(stageNumber: number): { def: StageDef; cycle: number } {
  const i = (stageNumber - 1) % STAGES.length;
  return { def: STAGES[i], cycle: Math.floor((stageNumber - 1) / STAGES.length) + 1 };
}

export const cycleLook = (cycle: number): CycleLook => CYCLE_LOOKS[(cycle - 1) % CYCLE_LOOKS.length];
