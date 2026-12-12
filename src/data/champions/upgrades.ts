import type { SkillUpgrade } from '../types';

/** Shared skill upgrade tracks. Steps are applied in order as the player spends tomes. */
export const BASIC_UPGRADES: SkillUpgrade[] = [
  { label: 'Damage +5%', dmgPct: 0.05 },
  { label: 'Damage +5%', dmgPct: 0.05 },
  { label: 'Effect chance +10%', chancePct: 0.1 },
  { label: 'Damage +10%', dmgPct: 0.1 },
];
export const SKILL_UPGRADES: SkillUpgrade[] = [
  { label: 'Damage +10%', dmgPct: 0.1 },
  { label: 'Effect chance +10%', chancePct: 0.1 },
  { label: 'Damage +10%', dmgPct: 0.1 },
  { label: 'Cooldown -1', cooldown: -1 },
];
export const SUPPORT_UPGRADES: SkillUpgrade[] = [
  { label: 'Healing and shields +10%', healPct: 0.1 },
  { label: 'Effect chance +10%', chancePct: 0.1 },
  { label: 'Healing and shields +10%', healPct: 0.1 },
  { label: 'Cooldown -1', cooldown: -1 },
];
