/**
 * Shared effect and sound ids used by the battle presentation for generic moments
 * (anything not owned by a specific skill or status). All ids are checked against
 * the shipped asset indexes in data.test.ts.
 */
export const FX = {
  hit: 'impacts/hit-spark',
  crit: 'impacts/crit-hit',
  death: 'impacts/death-poof',
  dashDust: 'smoke/dash-dust',
  landDust: 'smoke/landing-dust',
  step: 'movement/footstep-puff',
  levelUp: 'ui/level-up',
  heal: 'ui/heal-plus',
  buff: 'ui/buff-arrow',
  debuff: 'ui/debuff-arrow',
  shieldBlock: 'impacts/block-guard',
  shieldBreak: 'arcane/shield-shatter',
  revive: 'holy/resurrect',
  cleanse: 'holy/purify',
  bossRoar: 'telegraphs/boss-roar-wave',
  mark: 'status/target-mark',
  coin: 'ui/coin-pickup',
  resist: 'impacts/parry',
  spawn: 'smoke/dust-puff',
  enrage: 'telegraphs/enrage-flare',
  rift: 'shadow/void-rift',
  riftCollapse: 'shadow/void-implosion',
  blinkOut: 'arcane/blink-out',
  /** Prologue lessons: "click here" ripples under the pointer. */
  clickHint: 'ui/click-ripple',
} as const;

/** Sound families (random numbered variant is picked at play time) for generic moments. */
export const SFX = {
  hit: 'sword_impact_hit',
  crit: 'spell_impact',
  block: 'sword_blocked',
  resist: 'sword_parry',
  death: 'rock_meteor_throw',
  step: 'dirt_run',
  land: 'dirt_land',
  bossIntro: 'gate_open',
  levelUp: 'firebuff',
  heal: 'waterspray',
  dot: 'torch_impact',
  chest: 'chest_open',
} as const;

/** Sound families for gear: the forge, the bag, the drop. */
export const GEAR_SFX = {
  equip: 'sword_unsheath',
  unequip: 'sword_sheath',
  /** Each upgrade attempt is a hammer blow; a failure rings off the anvil. */
  upgrade: 'mine',
  upgradeFail: 'sword_blocked',
  enhance: 'firebuff',
  awaken: 'ice_freeze',
  lock: 'lock_unlock',
  sell: 'chest_close',
  salvage: 'rock_wall',
  /** A drop, by its best rarity. */
  drop: { common: 'bow_put_away', rare: 'bow_take_out', epic: 'spell_impact', legendary: 'chest_open', mythical: 'chest_open' },
} as const;

/** The sounds of the title screen. Stings are rendered by `npm run music` (tools/audio/stings.ts). */
export const TITLE_SOUND = {
  /** The studio ident at start-up. */
  ident: 'ident',
  /** Night at the Raider camp with the fire crackling (mixed by `npm run assets`). */
  ambience: 'camp_night',
  /** The rift's lightning; the thunder follows the flash, as from far away. */
  thunder: 'rift_thunder',
  thunderDelayMs: 1100,
  /** A shard of the Gate falling past. */
  shard: 'shard_fall',
  /** Leaving the menu for the march. */
  start: 'sword_unsheath',
} as const;

/** Music tracks: original scores rendered by `npm run music` (tools/audio). */
export const MUSIC = {
  title: 'music_title',
  battle: 'music_battle',
  boss: 'music_boss',
  camp: 'music_camp',
  intro: 'music_intro',
  summon: 'music_summon',
  /** The two raid themes (src/data/raids.ts). */
  raidForge: 'music_raid_forge',
  raidSoul: 'music_raid_soul',
} as const;

/**
 * The sound of the Raiders and Inventory menus: back at camp at night, away from
 * the fighting (the battle runs on, out of earshot). Summon has its own music.
 */
export const MENU_SOUND = { music: MUSIC.camp, ambience: TITLE_SOUND.ambience } as const;

/** Artifacts: putting one on (a magic flare), taking it off, and finding one in a raid chest. */
export const ARTIFACT_SFX = {
  wear: 'firebuff',
  remove: 'sword_sheath',
  lock: 'lock_unlock',
  sell: 'chest_close',
  found: 'chest_open',
} as const;

/** Claiming and buying: quests, challenges, the Path, events and the Merchant. */
export const REWARD_SFX = {
  /** A chest opens: a day's or a week's quests, an event's reward track, a Path step. */
  chest: 'chest_open',
  /** Something bought from the Merchant goes into the pack. */
  buy: 'chest_close',
  /** A camp upgrade is built. */
  camp: 'mine',
  /** A champion joins from the Path of the Raider. */
  joined: 'gate_open',
} as const;

/** Learning a Skill Tree keystone: a lock turning open (the rest of the tree uses interface chimes). */
export const TREE_SFX = { keystone: 'lock_unlock' } as const;
