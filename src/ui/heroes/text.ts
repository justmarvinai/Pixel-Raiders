import type { GearRarity, Rarity, Role, StatKey } from '@/data/types';
import { t } from '@/game/text';

/**
 * Labels and one-line explanations used by the Raiders menu. Wording only; every number comes from src/data.
 * The texts are getters, so each read is in the player's language (these records exist before the language is set).
 */

export const RARITY_ORDER: Rarity[] = ['legendary', 'epic', 'rare', 'common'];
export const ROLE_ORDER: Role[] = ['attacker', 'defender', 'support', 'controller'];

export const RARITY_INFO: Record<Rarity, { name: string; kit: string }> = {
  common: { get name() { return t('Common'); }, get kit() { return t('Fights with a basic attack.'); } },
  rare: { get name() { return t('Rare'); }, get kit() { return t('Fights with a basic attack.'); } },
  epic: { get name() { return t('Epic'); }, get kit() { return t('Basic attack and one skill.'); } },
  legendary: { get name() { return t('Legendary'); }, get kit() { return t('Basic attack, a skill and a passive.'); } },
};

/** Gear goes one rarity further than champions: Mythical, from Raids. Rarest first. */
export const GEAR_RARITY_ORDER: GearRarity[] = ['mythical', ...RARITY_ORDER];
export const GEAR_RARITY_NAME: Record<GearRarity, string> = {
  get mythical() { return t('Mythical'); },
  get legendary() { return t('Legendary'); },
  get epic() { return t('Epic'); },
  get rare() { return t('Rare'); },
  get common() { return t('Common'); },
};

export const ROLE_INFO: Record<Role, { name: string; desc: string }> = {
  attacker: { get name() { return t('Attacker'); }, get desc() { return t('Built to deal damage.'); } },
  defender: { get name() { return t('Defender'); }, get desc() { return t('Tough. Takes the hits and protects the squad.'); } },
  support: { get name() { return t('Support'); }, get desc() { return t('Heals, shields and strengthens allies.'); } },
  controller: { get name() { return t('Controller'); }, get desc() { return t('Weakens and disables enemies.'); } },
};

export const STAT_ORDER: StatKey[] = ['hp', 'atk', 'def', 'spd', 'critRate', 'critDmg', 'acc', 'res'];

export const STAT_INFO: Record<StatKey, { name: string; icon: string; desc: string; unit?: string; sign?: string }> = {
  hp: { get name() { return t('Health'); }, icon: 'hp', get desc() { return t('How much damage the champion can take before falling.'); } },
  atk: { get name() { return t('Attack'); }, icon: 'atk', get desc() { return t('Most damage scales with it.'); } },
  def: { get name() { return t('Defense'); }, icon: 'def', get desc() { return t('Reduces the damage of every hit taken.'); } },
  spd: { get name() { return t('Speed'); }, icon: 'spd', get desc() { return t('Fills the turn meter. Faster champions act more often.'); } },
  critRate: { get name() { return t('Critical rate'); }, icon: 'crit_rate', get desc() { return t('Chance for a hit to be critical.'); }, unit: '%' },
  critDmg: { get name() { return t('Critical damage'); }, icon: 'crit_dmg', get desc() { return t('Bonus damage of a critical hit.'); }, unit: '%', sign: '+' },
  acc: { get name() { return t('Accuracy'); }, icon: 'acc', get desc() { return t('Helps debuffs land on enemies.'); } },
  res: { get name() { return t('Resistance'); }, icon: 'res', get desc() { return t('Helps shrug off enemy debuffs.'); } },
};

export type SortKey = 'power' | 'level' | 'rarity' | 'name';
export const SORTS: { id: SortKey; name: string }[] = [
  { id: 'power', get name() { return t('Power'); } },
  { id: 'level', get name() { return t('Stars & level'); } },
  { id: 'rarity', get name() { return t('Rarity'); } },
  { id: 'name', get name() { return t('Name'); } },
];
