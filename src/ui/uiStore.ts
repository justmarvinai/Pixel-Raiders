import { create } from 'zustand';
import type { RaidId } from '@/data/raids';
import type { BattleDirector } from '@/game/director';
import { useHud } from '@/game/hud';
import type { RaidDirector } from '@/game/raid';
import { useGame, type RaidResult } from '@/game/store';
import type { BattleScene } from '@/render/scene';

export type Modal =
  | { kind: 'settings' }
  | { kind: 'help' }
  | { kind: 'tools' }
  | { kind: 'credits' }
  | { kind: 'locked'; feature: string }
  /** A champion joined from the Path of the Raider (`soulfire` > 0: a duplicate, turned into Soulfire). */
  | { kind: 'joined'; id: string; soulfire: number }
  /** An artifact from the Path of the Raider (the item's id). */
  | { kind: 'artifactGift'; itemId: number }
  /** The Raids pause the march: asked before entering while it runs. */
  | { kind: 'raidPause' }
  /** A try cut short when the game closed, fought to its end on this start. */
  | { kind: 'raidReport'; result: RaidResult }
  | null;
/** title -> (first time: intro -> starter) -> game, and game <-> raid for a raid try. */
export type Screen = 'title' | 'intro' | 'starter' | 'game' | 'raid';
/** Feature screens opened from the side menu while the battle keeps running (the Raids pause it). */
export type WindowId = 'heroes' | 'summon' | 'inventory' | 'quests' | 'challenges' | 'merchant' | 'events' | 'skilltree' | 'raids';
/** The tabs of the Quests menu. */
export type QuestTab = 'path' | 'day' | 'week';
/** The tabs of the Inventory menu. */
export type InventoryTab = 'gear' | 'artifacts';

interface UiState {
  screen: Screen;
  modal: Modal;
  window: WindowId | null;
  /** Champion the Raiders menu should show when it opens. */
  heroFocus: string | null;
  /** Item the Inventory should show when it opens (gear and artifacts share ids). */
  itemFocus: number | null;
  /** Tab the Inventory should show when it opens. */
  invTab: InventoryTab;
  /** Tab the Quests menu should show when it opens (null: the first with something to claim). */
  questFocus: QuestTab | null;
  /** The raid picked in the Raids menu, kept while a try is fought. */
  raidFocus: RaidId | null;
}

/** The testing tools: in development and preview builds, and in the release with ?tools in the address. */
export const TOOLS = __TOOLS__ || (typeof location !== 'undefined' && new URLSearchParams(location.search).has('tools'));

export const useUi = create<UiState>()(() => ({ screen: 'title', modal: null, window: null, heroFocus: null, itemFocus: null, invTab: 'gear', questFocus: null, raidFocus: null }));
export const openModal = (modal: Modal) => useUi.setState({ modal });
export const closeModal = () => useUi.setState({ modal: null });
export const openWindow = (window: WindowId, heroFocus: string | null = null) => useUi.setState({ window, heroFocus, itemFocus: null, invTab: 'gear', questFocus: null, modal: null });
export const openInventory = (itemFocus: number | null = null) => useUi.setState({ window: 'inventory', itemFocus, invTab: 'gear', heroFocus: null, questFocus: null, modal: null });
/** The Inventory on its Artifacts tab, showing one artifact if given. */
export const openArtifacts = (itemFocus: number | null = null) => useUi.setState({ window: 'inventory', itemFocus, invTab: 'artifacts', heroFocus: null, questFocus: null, modal: null });
export const openQuests = (questFocus: QuestTab | null = null) => useUi.setState({ window: 'quests', questFocus, heroFocus: null, itemFocus: null, modal: null });
export const closeWindow = () => useUi.setState({ window: null, heroFocus: null, itemFocus: null, questFocus: null });

/**
 * Leave the title screen: a new game starts with the intro, a started one goes straight to the battle.
 * A raid try the game closed on is fought to its end first, and its chest shown.
 */
export function enterGame() {
  const g = useGame.getState();
  const report = g.flags.started ? g.settleRaid() : null;
  useUi.setState({ screen: g.flags.started ? 'game' : 'intro', modal: report ? { kind: 'raidReport', result: report } : null, window: null });
}

/** The live battle (or raid try), for UI controls. Null until the scene has loaded. */
export const live: { director: BattleDirector | null; raid: RaidDirector | null; scene: BattleScene | null } = { director: null, raid: null, scene: null };

// ------------------------------------------------------------------ raids

/** The march was paused by going into the Raids: coming out of them starts it again. */
let marchHeld = false;

/** Open the Raids. The march pauses while you are there (asked first in the side menu). */
export function enterRaids() {
  if (!useHud.getState().paused) {
    live.director?.setPaused(true);
    marchHeld = true;
  }
  openWindow('raids');
}

/** The side-menu features that open a menu straight away (the Raids ask first: see openFeature). */
const MENUS: string[] = ['heroes', 'summon', 'inventory', 'quests', 'challenges', 'merchant', 'events', 'skilltree'] satisfies WindowId[];

/** Open a side-menu feature by its id. The Raids pause the march, so that is asked first while it runs. */
export function openFeature(id: string) {
  if (id === 'raids') {
    if (useHud.getState().paused) enterRaids();
    else openModal({ kind: 'raidPause' });
  } else if (MENUS.includes(id)) openWindow(id as WindowId);
}

/** A Raid Key was spent on `id`: the raid screen takes over from the march. */
export const fightRaid = (id: RaidId) => useUi.setState({ screen: 'raid', raidFocus: id, window: null, modal: null });

/** Back from a try to the Raids menu, where the march waits. */
export const leaveRaid = () => useUi.setState({ screen: 'game', window: 'raids', modal: null });

useUi.subscribe((s, prev) => {
  if (marchHeld && prev.window === 'raids' && s.window !== 'raids' && s.screen === 'game') {
    marchHeld = false;
    live.director?.setPaused(false);
  }
});
