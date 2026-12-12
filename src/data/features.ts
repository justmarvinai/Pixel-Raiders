/** Who makes the game: shown in the start-up ident, on the title screen and in the credits. */
export const STUDIO = { name: 'PALLY GAMES', year: 2026 } as const;

/** The side menu. `milestone` marks when a feature unlocks during development (see ROADMAP.md). */
export const CURRENT_MILESTONE = 2;

export interface FeatureDef {
  id: string;
  name: string;
  /** Icon name in the UI atlas. */
  icon: string;
  /** Available when <= CURRENT_MILESTONE. */
  milestone: number;
  desc: string;
}

export const FEATURES: FeatureDef[] = [
  { id: 'battle', name: 'Battle', icon: 'menu_battle', milestone: 1, desc: 'The endless march. Your squad fights on its own, wave after wave.' },
  { id: 'heroes', name: 'Heroes', icon: 'menu_heroes', milestone: 2, desc: 'Your champions: level them, ascend their stars, awaken them and upgrade their skills.' },
  { id: 'summon', name: 'Summon', icon: 'menu_summon', milestone: 2, desc: 'Spend shards at the Summoning Gate to call new champions to your banner.' },
  { id: 'inventory', name: 'Inventory', icon: 'menu_inventory', milestone: 3, desc: 'Gear with stats and set bonuses. Upgrade it, enhance it, awaken it.' },
  { id: 'quests', name: 'Quests', icon: 'menu_quests', milestone: 4, desc: 'Daily, weekly and milestone goals that pay out shards, gems and materials.' },
  { id: 'challenges', name: 'Challenges', icon: 'menu_challenges', milestone: 4, desc: 'Special fights with rules of their own and one-time rewards.' },
  { id: 'events', name: 'Events', icon: 'menu_events', milestone: 4, desc: 'Timed events on a fixed calendar, with their own reward tracks.' },
  { id: 'skilltree', name: 'Skill Tree', icon: 'menu_skilltree', milestone: 5, desc: 'A huge tree of account-wide bonuses. One point per player level.' },
];
