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

/** Music tracks. */
export const MUSIC = {
  battle: 'combat_campaign_depths_arena',
  calm: 'background_music_outside_combat',
} as const;
