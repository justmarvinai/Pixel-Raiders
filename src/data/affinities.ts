import type { Affinity } from './types';

export interface AffinityDef {
  id: Affinity;
  name: string;
  /** Icon name in the UI atlas. */
  icon: string;
  color: string;
  desc: string;
}

/**
 * Affinities decide who has the upper hand in a fight (numbers in BALANCE.affinity).
 * They are independent of what a champion's skills look like.
 */
export const AFFINITIES: Record<Affinity, AffinityDef> = {
  might: { id: 'might', name: 'Might', icon: 'af_might', color: '#e0503c', desc: 'Strong against Guile, weak against Arcana.' },
  guile: { id: 'guile', name: 'Guile', icon: 'af_guile', color: '#4cc46a', desc: 'Strong against Arcana, weak against Might.' },
  arcana: { id: 'arcana', name: 'Arcana', icon: 'af_arcana', color: '#4c9cf0', desc: 'Strong against Might, weak against Guile.' },
  rift: { id: 'rift', name: 'Rift', icon: 'af_rift', color: '#a56cf0', desc: 'Neutral: never at an advantage, never at a disadvantage.' },
};

export const AFFINITY_ORDER: Affinity[] = ['might', 'guile', 'arcana', 'rift'];
