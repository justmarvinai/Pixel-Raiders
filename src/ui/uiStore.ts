import { create } from 'zustand';
import type { BattleDirector } from '@/game/director';
import { useGame } from '@/game/store';
import type { BattleScene } from '@/render/scene';

export type Modal =
  | { kind: 'settings' }
  | { kind: 'tools' }
  | { kind: 'credits' }
  | { kind: 'locked'; feature: string }
  /** A champion joined from the Path of the Raider (`soulfire` > 0: a duplicate, turned into Soulfire). */
  | { kind: 'joined'; id: string; soulfire: number }
  | null;
/** title -> (first time: intro -> starter) -> game */
export type Screen = 'title' | 'intro' | 'starter' | 'game';
/** Feature screens opened from the side menu while the battle keeps running. */
export type WindowId = 'heroes' | 'summon' | 'inventory' | 'quests' | 'challenges' | 'merchant' | 'events' | 'skilltree';
/** The tabs of the Quests menu. */
export type QuestTab = 'path' | 'day' | 'week';

interface UiState {
  screen: Screen;
  modal: Modal;
  window: WindowId | null;
  /** Champion the Raiders menu should show when it opens. */
  heroFocus: string | null;
  /** Item the Inventory should show when it opens. */
  itemFocus: number | null;
  /** Tab the Quests menu should show when it opens (null: the first with something to claim). */
  questFocus: QuestTab | null;
}

export const useUi = create<UiState>()(() => ({ screen: 'title', modal: null, window: null, heroFocus: null, itemFocus: null, questFocus: null }));
export const openModal = (modal: Modal) => useUi.setState({ modal });
export const closeModal = () => useUi.setState({ modal: null });
export const openWindow = (window: WindowId, heroFocus: string | null = null) => useUi.setState({ window, heroFocus, itemFocus: null, questFocus: null, modal: null });
export const openInventory = (itemFocus: number | null = null) => useUi.setState({ window: 'inventory', itemFocus, heroFocus: null, questFocus: null, modal: null });
export const openQuests = (questFocus: QuestTab | null = null) => useUi.setState({ window: 'quests', questFocus, heroFocus: null, itemFocus: null, modal: null });
export const closeWindow = () => useUi.setState({ window: null, heroFocus: null, itemFocus: null, questFocus: null });

/** Leave the title screen: a new game starts with the intro, a started one goes straight to the battle. */
export const enterGame = () => useUi.setState({ screen: useGame.getState().flags.started ? 'game' : 'intro', modal: null, window: null });

/** The live battle, for UI controls. Null until the scene has loaded. */
export const live: { director: BattleDirector | null; scene: BattleScene | null } = { director: null, scene: null };
