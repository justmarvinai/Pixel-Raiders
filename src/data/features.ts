import { MERCHANT } from './merchant';
import { RAID_KEYS, RAID_SQUAD, RAIDS } from './raids';

/** Who makes the game: shown in the start-up ident, on the title screen and in the credits. */
export const STUDIO = { name: 'PALLY GAMES', year: 2026 } as const;

/**
 * The side menu: each feature opens a full-screen menu over the battle. `milestone`
 * marks when a feature unlocks during development (see ROADMAP.md).
 */
export const CURRENT_MILESTONE = 6;

export interface FeatureDef {
  id: string;
  name: string;
  /** Icon name in the UI atlas. */
  icon: string;
  /** Available when <= CURRENT_MILESTONE. */
  milestone: number;
  /** Commander level that opens it (default 1). */
  level?: number;
  desc: string;
}

export const FEATURES: FeatureDef[] = [
  { id: 'heroes', name: 'Raiders', icon: 'menu_heroes', milestone: 2, desc: 'Your champions: level them, ascend their stars, awaken them and upgrade their skills.' },
  { id: 'summon', name: 'Summon', icon: 'menu_summon', milestone: 2, desc: 'Spend shards at the Summoning Gate to call new champions to your banner.' },
  { id: 'inventory', name: 'Inventory', icon: 'menu_inventory', milestone: 3, level: 3, desc: 'Gear with stats and set bonuses. Upgrade it, enhance it, awaken it.' },
  { id: 'quests', name: 'Quests', icon: 'menu_quests', milestone: 4, level: 5, desc: 'The Path of the Raider, and daily and weekly goals that pay out gems, shards and materials.' },
  { id: 'challenges', name: 'Challenges', icon: 'menu_challenges', milestone: 4, desc: 'Long-term goals in six chapters: each tier pays out and points at what to do next.' },
  { id: 'merchant', name: 'Merchant', icon: 'menu_merchant', milestone: 4, level: 10, desc: `Three rotating shelves (every ${MERCHANT.wave.everyWaves} waves, every hour, every day) and the camp upgrades. Paid with Gems and Gold.` },
  { id: 'events', name: 'Events', icon: 'menu_events', milestone: 4, level: 12, desc: 'Timed events on a fixed four-week calendar, with their own rules and reward tracks.' },
  { id: 'skilltree', name: 'Skill Tree', icon: 'menu_skilltree', milestone: 5, level: 8, desc: 'A constellation of bonuses for every champion and the whole camp. A Skill Point for every Commander level, more from challenges.' },
  {
    id: 'raids',
    name: 'Raids',
    icon: 'menu_raids',
    milestone: 6,
    level: RAIDS[0].level,
    desc: `Giant bosses for a formation of up to ${RAID_SQUAD} champions. Each try costs a Raid Key (one every ${RAID_KEYS.everyMs / 3_600_000} hours, up to ${RAID_KEYS.max}); the more damage it does, the better its chest. Mythical gear and artifacts drop here. Entering pauses the march.`,
  },
];

/** Why a feature is closed, or null when it is open. */
export function featureLock(id: string, playerLevel: number): { milestone: number } | { level: number } | null {
  const f = FEATURES.find((x) => x.id === id);
  if (!f) return null;
  if (f.milestone > CURRENT_MILESTONE) return { milestone: f.milestone };
  if (playerLevel < (f.level ?? 1)) return { level: f.level ?? 1 };
  return null;
}

export const featureOpen = (id: string, playerLevel: number) => featureLock(id, playerLevel) === null;
