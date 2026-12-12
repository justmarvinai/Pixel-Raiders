import type { ChampionDef } from '../types';
import { COMMON } from './common';
import { EPIC } from './epic';
import { LEGENDARY } from './legendary';
import { RARE } from './rare';

/**
 * Champion roster. One record per champion; kits are built from effect primitives.
 * Multipliers are fractions of the scaling stat (ATK unless `stat` says otherwise).
 */
export const CHAMPIONS: ChampionDef[] = [...LEGENDARY, ...EPIC, ...RARE, ...COMMON];

export const CHAMPION_BY_ID = Object.fromEntries(CHAMPIONS.map((c) => [c.id, c])) as Record<string, ChampionDef>;

export { RENAMED_CHAMPIONS, currentChampionId } from './renamed';
