import type { GearRarity, Rarity, Role, StatKey } from '@/data/types';

/** Labels and one-line explanations used by the Raiders menu. Wording only; every number comes from src/data. */

export const RARITY_ORDER: Rarity[] = ['legendary', 'epic', 'rare', 'common'];
export const ROLE_ORDER: Role[] = ['attacker', 'defender', 'support', 'controller'];

export const RARITY_INFO: Record<Rarity, { name: string; kit: string }> = {
  common: { name: 'Common', kit: 'Fights with a basic attack.' },
  rare: { name: 'Rare', kit: 'Fights with a basic attack.' },
  epic: { name: 'Epic', kit: 'Basic attack and one skill.' },
  legendary: { name: 'Legendary', kit: 'Basic attack, a skill and a passive.' },
};

/** Gear goes one rarity further than champions: Mythical, from Raids. Rarest first. */
export const GEAR_RARITY_ORDER: GearRarity[] = ['mythical', ...RARITY_ORDER];
export const GEAR_RARITY_NAME: Record<GearRarity, string> = { mythical: 'Mythical', legendary: 'Legendary', epic: 'Epic', rare: 'Rare', common: 'Common' };

export const ROLE_INFO: Record<Role, { name: string; desc: string }> = {
  attacker: { name: 'Attacker', desc: 'Built to deal damage.' },
  defender: { name: 'Defender', desc: 'Tough. Takes the hits and protects the squad.' },
  support: { name: 'Support', desc: 'Heals, shields and strengthens allies.' },
  controller: { name: 'Controller', desc: 'Weakens and disables enemies.' },
};

export const STAT_ORDER: StatKey[] = ['hp', 'atk', 'def', 'spd', 'critRate', 'critDmg', 'acc', 'res'];

export const STAT_INFO: Record<StatKey, { name: string; icon: string; desc: string; unit?: string; sign?: string }> = {
  hp: { name: 'Health', icon: 'hp', desc: 'How much damage the champion can take before falling.' },
  atk: { name: 'Attack', icon: 'atk', desc: 'Most damage scales with it.' },
  def: { name: 'Defense', icon: 'def', desc: 'Reduces the damage of every hit taken.' },
  spd: { name: 'Speed', icon: 'spd', desc: 'Fills the turn meter. Faster champions act more often.' },
  critRate: { name: 'Critical rate', icon: 'crit_rate', desc: 'Chance for a hit to be critical.', unit: '%' },
  critDmg: { name: 'Critical damage', icon: 'crit_dmg', desc: 'Bonus damage of a critical hit.', unit: '%', sign: '+' },
  acc: { name: 'Accuracy', icon: 'acc', desc: 'Helps debuffs land on enemies.' },
  res: { name: 'Resistance', icon: 'res', desc: 'Helps shrug off enemy debuffs.' },
};

export type SortKey = 'power' | 'level' | 'rarity' | 'name';
export const SORTS: { id: SortKey; name: string }[] = [
  { id: 'power', name: 'Power' },
  { id: 'level', name: 'Stars & level' },
  { id: 'rarity', name: 'Rarity' },
  { id: 'name', name: 'Name' },
];

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
