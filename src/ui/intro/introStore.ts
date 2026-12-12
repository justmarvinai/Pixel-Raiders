import { create } from 'zustand';
import type { IntroLine } from '@/data/intro';
import { IntroDirector, type IntroUi } from '@/game/intro';
import type { BattleScene } from '@/render/scene';
import type { SceneDriver } from '../BattleCanvas';
import { useUi } from '../uiStore';

interface IntroState {
  narration: string[] | null;
  talk: IntroLine[] | null;
  tip: string | null;
  /** Continue after the current narration or dialogue. */
  next: (() => void) | null;
}

const idle: IntroState = { narration: null, talk: null, tip: null, next: null };
export const useIntro = create<IntroState>()(() => idle);

const ask = (patch: Partial<IntroState>) =>
  new Promise<void>((resolve) =>
    useIntro.setState({
      ...patch,
      next: () => {
        useIntro.setState({ narration: null, talk: null, next: null });
        resolve();
      },
    }),
  );

const introUi: IntroUi = {
  narrate: (lines) => ask({ narration: lines }),
  talk: (lines) => ask({ talk: lines }),
  tip: (tip) => useIntro.setState({ tip }),
  done: () => finishIntro(),
};

/** On to the starter choice (also used by the skip button). */
export function finishIntro() {
  useIntro.setState(idle);
  useUi.setState({ screen: 'starter' });
}

/** Runs the prologue on a freshly created scene. */
export function startIntro(scene: BattleScene): SceneDriver {
  useIntro.setState(idle);
  const director = new IntroDirector(scene, introUi);
  void director.run();
  return {
    dispose() {
      director.dispose();
      useIntro.setState(idle);
    },
  };
}
