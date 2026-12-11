import { CHAMPIONS } from './champions';
import type { CurrencyId } from './currencies';

/**
 * What a new save starts with.
 * Milestone 1 has no summoning yet, so the whole legendary roster is unlocked for testing.
 */
export const STARTER_ROSTER: string[] = CHAMPIONS.map((c) => c.id);
export const STARTER_TEAM: string[] = ['vaelzhor', 'mordrakk', 'solmara', 'nyxara', 'aetheryn'];
export const STARTER_CURRENCIES: Record<CurrencyId, number> = { gold: 0, gems: 0, starstones: 0 };
