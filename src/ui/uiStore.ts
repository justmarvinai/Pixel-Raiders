import { create } from 'zustand';
import type { BattleDirector } from '@/game/director';
import type { BattleScene } from '@/render/scene';

export type Modal = { kind: 'settings' } | { kind: 'tools' } | { kind: 'locked'; feature: string } | null;

interface UiState {
  screen: 'title' | 'game';
  modal: Modal;
}

export const useUi = create<UiState>()(() => ({ screen: 'title', modal: null }));
export const openModal = (modal: Modal) => useUi.setState({ modal });
export const closeModal = () => useUi.setState({ modal: null });

/** The live battle, for UI controls. Null until the scene has loaded. */
export const live: { director: BattleDirector | null; scene: BattleScene | null } = { director: null, scene: null };
