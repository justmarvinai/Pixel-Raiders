import type { Drops } from './currencies';

/**
 * Daily and weekly quests, challenge chapters and the Path of the Raider
 * questline. Every goal reads a lifetime counter (a tally) or the state of the
 * account (a measure); the rules are in src/engine/quests.ts.
 */

/** Lifetime counters the save keeps. Quests count the part of a tally earned in their day or week. */
export const TALLY_IDS = [
  'kills',
  'waves',
  'elites',
  'bosses',
  'wipes',
  /** Training rounds won and training dummies beaten (after a wipe). */
  'trainingRounds',
  'dummies',
  'playSeconds',
  'summons',
  'summonStone',
  'summonArcane',
  'summonAstral',
  'summonMythic',
  /** Champion levels gained. */
  'levels',
  'ascends',
  'awakens',
  'skillUps',
  /** Gear upgrade attempts, successful or not. */
  'upgrades',
  'enhances',
  'gearAwakens',
  /** Items the player sold or salvaged (drops the auto-sell filter catches do not count). */
  'scrapped',
  /** Merchant offers and camp upgrades bought. */
  'purchases',
  'dailyChests',
  'weeklyChests',
  /** Raid Keys used, and raid bosses killed. */
  'raids',
  'raidKills',
  /** Artifacts found in raid chests. */
  'artifacts',
] as const;
export type TallyId = (typeof TALLY_IDS)[number];
export type Tally = Record<TallyId, number>;

/** Numbers read from the account rather than counted. */
export type StateMeasure =
  /** Waves cleared on the march: Stage 2 cleared = 200. */
  | 'cleared'
  | 'commander'
  | 'owned'
  | 'ownedEpic'
  | 'ownedLegendary'
  | 'squadSize'
  | 'squadPower'
  /** Highest level, stars and blue stars among your champions. */
  | 'heroLevel'
  | 'heroStars'
  | 'heroAwaken'
  /** Pieces worn by champions in the squad. */
  | 'gearWorn'
  /** Best upgrade level, stars and awakening among your items. */
  | 'gearLevel'
  | 'gearStars'
  | 'gearAwaken'
  /** Artifacts worn by champions in the squad, and kinds of artifact owned. */
  | 'artifactsWorn'
  | 'artifactKinds';
export type MeasureId = TallyId | StateMeasure;

export interface Goal {
  measure: MeasureId;
  target: number;
}

// ----------------------------------------------------------- daily, weekly

/**
 * Training counts for the daily and weekly quests (not for challenges, the
 * Path or events): a round won counts as a wave cleared, a dummy as an enemy
 * defeated, so the dailies keep paying while a squad builds up for a wall.
 */
export const QUEST_TRAINING_TALLY: Partial<Record<TallyId, TallyId>> = { waves: 'trainingRounds', kills: 'dummies' };

export interface QuestDef {
  id: string;
  name: string;
  /** Counted from the start of the day or week (plus its training share, `QUEST_TRAINING_TALLY`). */
  tally: TallyId;
  target: number;
  reward: Drops;
}

export interface QuestSet {
  quests: QuestDef[];
  /** Quests to claim before the chest opens (any of them). */
  need: number;
  chest: Drops;
}

/** Reset at local midnight. Twelve quests; any ten open the chest. */
export const DAILY: QuestSet = {
  quests: [
    { id: 'd_waves', name: 'Clear 30 waves', tally: 'waves', target: 30, reward: { gems: 10, shard_stone: 1 } },
    { id: 'd_kills', name: 'Defeat 120 enemies', tally: 'kills', target: 120, reward: { gems: 10, star_ore: 10 } },
    { id: 'd_elites', name: 'Beat 3 elites', tally: 'elites', target: 3, reward: { gems: 10, star_ore: 15 } },
    { id: 'd_play', name: 'Play for 20 minutes', tally: 'playSeconds', target: 1200, reward: { gems: 10, soulfire: 10 } },
    { id: 'd_levels', name: 'Gain 10 champion levels', tally: 'levels', target: 10, reward: { gems: 10, shard_stone: 1 } },
    { id: 'd_summon', name: 'Summon 3 champions', tally: 'summons', target: 3, reward: { gems: 10, soulfire: 10 } },
    { id: 'd_upgrade', name: 'Upgrade gear 3 times', tally: 'upgrades', target: 3, reward: { gems: 10, star_ore: 10 } },
    { id: 'd_enhance', name: 'Enhance gear once', tally: 'enhances', target: 1, reward: { gems: 10, star_ore: 15 } },
    { id: 'd_scrap', name: 'Sell or salvage 5 items', tally: 'scrapped', target: 5, reward: { gems: 10, shard_stone: 1 } },
    { id: 'd_buy', name: 'Buy something from the Merchant', tally: 'purchases', target: 1, reward: { gems: 10, soulfire: 10 } },
    { id: 'd_waves_more', name: 'Clear 100 waves', tally: 'waves', target: 100, reward: { gems: 20, shard_stone: 2 } },
    { id: 'd_kills_more', name: 'Defeat 400 enemies', tally: 'kills', target: 400, reward: { gems: 20, soulfire: 15 } },
  ],
  need: 10,
  chest: { gems: 60, shard_arcane: 1, soulfire: 20 },
};

/** Reset on Monday at local midnight. */
export const WEEKLY: QuestSet = {
  quests: [
    { id: 'w_waves', name: 'Clear 400 waves', tally: 'waves', target: 400, reward: { gems: 50, shard_arcane: 1 } },
    { id: 'w_bosses', name: 'Beat 4 bosses', tally: 'bosses', target: 4, reward: { gems: 50, tome_rare: 1 } },
    { id: 'w_summon', name: 'Summon 25 champions', tally: 'summons', target: 25, reward: { gems: 50, soulfire: 50 } },
    { id: 'w_upgrade', name: 'Upgrade gear 30 times', tally: 'upgrades', target: 30, reward: { gems: 50, star_ore: 60 } },
    { id: 'w_daily', name: 'Open the daily chest on 4 days', tally: 'dailyChests', target: 4, reward: { gems: 80, tome_epic: 1 } },
  ],
  need: 5,
  chest: { gems: 400, shard_astral: 2, shard_mythic: 1, tome_epic: 2, tome_legendary: 1, aether: 5, soulfire: 100 },
};

// -------------------------------------------------------------- challenges

export interface ChallengeTier {
  id: string;
  name: string;
  goal: Goal;
  reward: Drops;
}

export interface ChallengeChapter {
  id: string;
  name: string;
  icon: string;
  desc: string;
  /** What to do for the next tier, in a few words. */
  hint: string;
  tiers: ChallengeTier[];
}

const tier = (id: string, name: string, measure: MeasureId, target: number, reward: Drops): ChallengeTier => ({ id, name, goal: { measure, target }, reward });

/** Long-term goals in six chapters, open from the start. Tiers can be claimed in any order. */
export const CHALLENGES: ChallengeChapter[] = [
  {
    id: 'campaign',
    name: 'Campaign',
    icon: 'menu_battle',
    desc: 'March through the stages of the rift.',
    hint: 'Keep the squad marching: stronger champions clear more waves.',
    tiers: [
      tier('cmp_25', 'Clear wave 25', 'cleared', 25, { gems: 20 }),
      tier('cmp_50', 'Beat the warlord of Stage 1', 'cleared', 50, { gems: 20 }),
      tier('cmp_s1', 'Clear Stage 1', 'cleared', 100, { gems: 30 }),
      tier('cmp_s2', 'Clear Stage 2', 'cleared', 200, { gems: 40 }),
      tier('cmp_s3', 'Clear Stage 3', 'cleared', 300, { gems: 50, shard_arcane: 1 }),
      tier('cmp_s5', 'Clear Stage 5', 'cleared', 500, { gems: 75, tome_epic: 1, skill_point: 2 }),
      tier('cmp_s7', 'Clear Stage 7', 'cleared', 700, { gems: 100, shard_arcane: 2, skill_point: 2 }),
      tier('cmp_s10', 'Clear Stage 10', 'cleared', 1000, { gems: 150, shard_astral: 1, skill_point: 3 }),
      tier('cmp_s13', 'Clear Stage 13', 'cleared', 1300, { gems: 200, tome_legendary: 1, skill_point: 3 }),
      tier('cmp_s16', 'Clear Stage 16', 'cleared', 1600, { gems: 250, shard_astral: 1, skill_point: 4 }),
      tier('cmp_s20', 'Clear Stage 20', 'cleared', 2000, { gems: 300, shard_mythic: 1, skill_point: 5 }),
    ],
  },
  {
    id: 'collection',
    name: 'Collection',
    icon: 'menu_heroes',
    desc: 'Gather champions under your banner.',
    hint: 'Summon with every shard you find.',
    tiers: [
      tier('col_5', 'Own 5 champions', 'owned', 5, { gems: 20 }),
      tier('col_10', 'Own 10 champions', 'owned', 10, { gems: 30 }),
      tier('col_e3', 'Own 3 Epic champions', 'ownedEpic', 3, { gems: 40 }),
      tier('col_15', 'Own 15 champions', 'owned', 15, { gems: 40 }),
      tier('col_20', 'Own 20 champions', 'owned', 20, { gems: 60, shard_arcane: 1 }),
      tier('col_l1', 'Own a Legendary champion', 'ownedLegendary', 1, { gems: 75, skill_point: 1 }),
      tier('col_e6', 'Own 6 Epic champions', 'ownedEpic', 6, { gems: 80, shard_arcane: 1 }),
      tier('col_25', 'Own 25 champions', 'owned', 25, { gems: 100, shard_astral: 1, skill_point: 2 }),
      tier('col_30', 'Own 30 champions', 'owned', 30, { gems: 150, shard_astral: 1, skill_point: 2 }),
      tier('col_l3', 'Own 3 Legendary champions', 'ownedLegendary', 3, { gems: 200, shard_mythic: 1, skill_point: 3 }),
      tier('col_35', 'Own 35 champions', 'owned', 35, { gems: 250, shard_mythic: 1, skill_point: 3 }),
      tier('col_40', 'Own 40 champions', 'owned', 40, { gems: 500, shard_mythic: 2, skill_point: 5 }),
    ],
  },
  {
    id: 'power',
    name: 'Power',
    icon: 'power',
    desc: 'Grow the strength of the squad.',
    hint: 'Level, ascend and gear the five champions in the squad.',
    tiers: [
      tier('pow_1', 'Reach squad power 1,500', 'squadPower', 1500, { gems: 20 }),
      tier('pow_2', 'Reach squad power 4,000', 'squadPower', 4000, { gems: 30 }),
      tier('pow_3', 'Reach squad power 8,000', 'squadPower', 8000, { gems: 40 }),
      tier('pow_4', 'Reach squad power 15,000', 'squadPower', 15000, { gems: 60 }),
      tier('pow_5', 'Reach squad power 25,000', 'squadPower', 25000, { gems: 80, shard_arcane: 1, skill_point: 1 }),
      tier('pow_6', 'Reach squad power 40,000', 'squadPower', 40000, { gems: 100, shard_astral: 1, skill_point: 2 }),
      tier('pow_7', 'Reach squad power 60,000', 'squadPower', 60000, { gems: 150, tome_legendary: 1, skill_point: 2 }),
      tier('pow_8', 'Reach squad power 75,000', 'squadPower', 75000, { gems: 200, shard_mythic: 1, skill_point: 3 }),
      tier('pow_9', 'Reach squad power 95,000', 'squadPower', 95000, { gems: 300, shard_mythic: 1, skill_point: 3 }),
    ],
  },
  {
    id: 'forge',
    name: 'Forge',
    icon: 'slot_weapon',
    desc: 'Make your gear count.',
    hint: 'Dress the squad, then upgrade and enhance what they wear.',
    tiers: [
      tier('frg_w6', 'Wear 6 pieces of gear in the squad', 'gearWorn', 6, { gems: 20, star_ore: 10 }),
      tier('frg_l4', 'Upgrade a piece of gear to +4', 'gearLevel', 4, { gems: 20 }),
      tier('frg_w18', 'Wear 18 pieces of gear in the squad', 'gearWorn', 18, { gems: 30, star_ore: 20 }),
      tier('frg_l8', 'Upgrade a piece of gear to +8', 'gearLevel', 8, { gems: 40, star_ore: 30 }),
      tier('frg_w30', 'Dress the whole squad (30 pieces)', 'gearWorn', 30, { gems: 50, aether: 2 }),
      tier('frg_s4', 'Own a 4★ piece of gear', 'gearStars', 4, { gems: 50 }),
      tier('frg_l12', 'Upgrade a piece of gear to +12', 'gearLevel', 12, { gems: 75, aether: 3 }),
      tier('frg_a1', 'Awaken a piece of gear', 'gearAwaken', 1, { gems: 75 }),
      tier('frg_s5', 'Own a 5★ piece of gear', 'gearStars', 5, { gems: 100, skill_point: 2 }),
      tier('frg_l16', 'Upgrade a piece of gear to +16', 'gearLevel', 16, { gems: 150, aether: 5, skill_point: 2 }),
      tier('frg_s6', 'Own a 6★ piece of gear', 'gearStars', 6, { gems: 200, skill_point: 3 }),
      tier('frg_l20', 'Upgrade a piece of gear to +20', 'gearLevel', 20, { gems: 250, aether: 8, skill_point: 3 }),
    ],
  },
  {
    id: 'summoning',
    name: 'Summoning',
    icon: 'menu_summon',
    desc: 'Answer the call of the Gate.',
    hint: 'Every summon counts, whatever the shard.',
    tiers: [
      tier('sum_10', 'Summon 10 champions', 'summons', 10, { gems: 20 }),
      tier('sum_25', 'Summon 25 champions', 'summons', 25, { gems: 30 }),
      tier('sum_50', 'Summon 50 champions', 'summons', 50, { gems: 40 }),
      tier('sum_astral', 'Summon with an Astral Shard', 'summonAstral', 1, { gems: 30 }),
      tier('sum_100', 'Summon 100 champions', 'summons', 100, { gems: 60, shard_arcane: 1 }),
      tier('sum_mythic', 'Summon with a Mythic Shard', 'summonMythic', 1, { gems: 50 }),
      tier('sum_250', 'Summon 250 champions', 'summons', 250, { gems: 80, shard_astral: 1 }),
      tier('sum_500', 'Summon 500 champions', 'summons', 500, { gems: 120, shard_astral: 1, skill_point: 2 }),
      tier('sum_1000', 'Summon 1,000 champions', 'summons', 1000, { gems: 150, shard_mythic: 1, skill_point: 3 }),
      tier('sum_2000', 'Summon 2,000 champions', 'summons', 2000, { gems: 200, shard_mythic: 1, skill_point: 3 }),
      tier('sum_3500', 'Summon 3,500 champions', 'summons', 3500, { gems: 300, shard_mythic: 2, skill_point: 5 }),
    ],
  },
  {
    id: 'mastery',
    name: 'Mastery',
    icon: 'star',
    desc: 'Raise champions to their peak.',
    hint: 'Ascend, awaken and upgrade the skills of your best champions.',
    tiers: [
      tier('mst_skill', 'Upgrade a skill', 'skillUps', 1, { gems: 20 }),
      tier('mst_l25', 'Raise a champion to level 25', 'heroLevel', 25, { gems: 20 }),
      tier('mst_asc', 'Ascend a champion', 'ascends', 1, { gems: 30, tome_rare: 1 }),
      tier('mst_awk', 'Awaken a champion', 'heroAwaken', 1, { gems: 40 }),
      tier('mst_l50', 'Raise a champion to level 50', 'heroLevel', 50, { gems: 50 }),
      tier('mst_skill10', 'Upgrade skills 10 times', 'skillUps', 10, { gems: 50, tome_rare: 2 }),
      tier('mst_asc5', 'Ascend champions 5 times', 'ascends', 5, { gems: 60, tome_epic: 1 }),
      tier('mst_s5', 'Raise a champion to 5★', 'heroStars', 5, { gems: 100, skill_point: 2 }),
      tier('mst_l80', 'Raise a champion to level 80', 'heroLevel', 80, { gems: 100 }),
      tier('mst_awk3', 'Awaken a champion to 3 blue stars', 'heroAwaken', 3, { gems: 120 }),
      tier('mst_s6', 'Raise a champion to 6★', 'heroStars', 6, { gems: 200, tome_legendary: 1, skill_point: 3 }),
      tier('mst_l100', 'Raise a champion to level 100', 'heroLevel', 100, { gems: 250, skill_point: 3 }),
      tier('mst_awk6', 'Awaken a champion to 6 blue stars', 'heroAwaken', 6, { gems: 300, skill_point: 3 }),
    ],
  },
];

// ------------------------------------------------------- Path of the Raider

export interface PathStep {
  id: string;
  name: string;
  goal: Goal;
  reward: Drops;
  /** A champion who joins with the reward (a duplicate turns into Soulfire, as a summon would). */
  champion?: string;
  /** Where to go or what to do, shown with the step. */
  hint: string;
}

export interface PathChapter {
  id: string;
  name: string;
  steps: PathStep[];
}

const step = (id: string, name: string, measure: MeasureId, target: number, reward: Drops, hint: string, champion?: string): PathStep => ({
  id,
  name,
  goal: { measure, target },
  reward,
  hint,
  ...(champion ? { champion } : {}),
});

/**
 * The questline that guides the first hours, one step at a time. The first
 * chapter ends with a guaranteed Legendary, Raijaku (who answers no shard),
 * at the end of Stage 3: about 1.2-1.4 hours of play for the simulated player
 * (npm run sim), a little more for a real one.
 */
export const PATH: PathChapter[] = [
  {
    id: 'banner',
    name: 'The Broken Banner',
    steps: [
      step('p1_w10', 'Clear wave 10', 'cleared', 10, { shard_stone: 2 }, 'The squad fights by itself. The tracker at the top shows the wave.'),
      step('p1_summon', 'Summon 5 champions', 'summons', 5, { shard_stone: 3 }, 'Open Summon and spend your Stone Shards.'),
      step('p1_squad', 'Field a full squad of 5', 'squadSize', 5, { gems: 20 }, 'Open Raiders and drag champions onto the squad slots.'),
      step('p1_w25', 'Clear wave 25', 'cleared', 25, { gems: 20 }, 'Keep marching. Every tenth wave is an elite pack.'),
      step('p1_gear', 'Wear 6 pieces of gear in the squad', 'gearWorn', 6, { star_ore: 15 }, 'The Inventory opens at Commander level 3. Auto-equip in a champion’s Gear tab dresses them.'),
      step('p1_w50', 'Beat the warlord of wave 50', 'cleared', 50, { shard_arcane: 1 }, 'Wave 50 is a boss. Only the bosses of waves 50 and 100 drop the Starstones that ascend champions.'),
      step('p1_up4', 'Upgrade a piece of gear to +4', 'gearLevel', 4, { gems: 30 }, 'Pick an item in the Inventory and upgrade it with gold.'),
      step('p1_s1', 'Clear Stage 1', 'cleared', 100, { gems: 30 }, 'The stage boss waits at wave 100.'),
      step('p1_asc', 'Ascend a champion', 'ascends', 1, { gems: 30 }, 'A champion at its level cap ascends on its page in Raiders, with Starstones.'),
      step('p1_skill', 'Upgrade a skill', 'skillUps', 1, { tome_rare: 1 }, 'Open a champion’s Skills tab in Raiders. Tomes come from bosses.'),
      step('p1_lv15', 'Reach Commander level 15', 'commander', 15, { gems: 30 }, 'Every cleared wave gives Commander XP.'),
      step('p1_s2', 'Clear Stage 2', 'cleared', 200, { shard_arcane: 1 }, 'March on through the second stage.'),
      step('p1_power', 'Reach squad power 10,000', 'squadPower', 10000, { gems: 40 }, 'Level, ascend and gear the squad.'),
      step('p1_s3', 'Clear Stage 3', 'cleared', 300, { gems: 50 }, 'At the end of the chapter, Raijaku, Storm Oni joins your banner.', 'raijaku'),
    ],
  },
  {
    id: 'wilds',
    name: 'Storm over the Wilds',
    steps: [
      step('p2_s4', 'Clear Stage 4', 'cleared', 400, { gems: 40 }, 'March on.'),
      step('p2_own20', 'Own 20 champions', 'owned', 20, { gems: 40 }, 'Summon with every shard you find.'),
      step('p2_up8', 'Upgrade a piece of gear to +8', 'gearLevel', 8, { star_ore: 40 }, 'Upgrades past +8 can fail, but a failure never harms the item.'),
      step('p2_s5', 'Clear Stage 5', 'cleared', 500, { gems: 50, tome_epic: 1 }, 'March on.'),
      step('p2_awk', 'Awaken a champion', 'heroAwaken', 1, { gems: 50 }, 'Soulfire from duplicate summons awakens a champion on its page in Raiders.'),
      step('p2_lv40', 'Reach Commander level 40', 'commander', 40, { gems: 50 }, 'Every cleared wave gives Commander XP.'),
      step('p2_s6', 'Clear Stage 6', 'cleared', 600, { gems: 50, shard_arcane: 1 }, 'March on.'),
      step('p2_power', 'Reach squad power 28,000', 'squadPower', 28000, { gems: 60 }, 'Gear sets and ascensions lift the whole squad.'),
      step('p2_s7', 'Clear Stage 7', 'cleared', 700, { gems: 100, shard_mythic: 1 }, 'At the end of the chapter: a Mythic Shard.'),
    ],
  },
  {
    id: 'echo',
    name: 'The Echo of the Gate',
    steps: [
      step('p3_s8', 'Clear Stage 8', 'cleared', 800, { gems: 60, shard_arcane: 1 }, 'March on.'),
      step('p3_own25', 'Own 25 champions', 'owned', 25, { gems: 60 }, 'Summon with every shard you find.'),
      step('p3_up12', 'Upgrade a piece of gear to +12', 'gearLevel', 12, { aether: 3 }, 'The Merchant sells materials when the drops run dry.'),
      step('p3_s9', 'Clear Stage 9', 'cleared', 900, { gems: 80, tome_legendary: 1 }, 'March on.'),
      step('p3_s5', 'Raise a champion to 5★', 'heroStars', 5, { gems: 100 }, 'Ascend your best champion: Starstones from bosses, gold from everywhere.'),
      step('p3_lv60', 'Reach Commander level 60', 'commander', 60, { gems: 80 }, 'Every cleared wave gives Commander XP.'),
      step('p3_s10', 'Clear Stage 10', 'cleared', 1000, { gems: 200, shard_mythic: 2 }, 'At the end of the chapter: two Mythic Shards.'),
    ],
  },
];

/** Every step in order; the save keeps the index of the next one. */
export const PATH_STEPS: { chapter: PathChapter; step: PathStep; index: number }[] = PATH.flatMap((chapter) => chapter.steps.map((step) => ({ chapter, step }))).map((x, index) => ({ ...x, index }));
