import { create } from 'zustand';
import { audio } from '@/audio/audio';
import { INTRO_TIMING, type IntroLine, type StoryPanel } from '@/data/intro';
import { IntroDirector, type IntroUi } from '@/game/intro';
import type { BattleScene } from '@/render/scene';
import type { SceneDriver } from '../BattleCanvas';
import { useUi } from '../uiStore';

interface IntroState {
  story: StoryPanel[] | null;
  talk: { lines: IntroLine[]; onLine: (line: IntroLine) => void } | null;
  voice: { lines: string[]; onLine: () => void } | null;
  /** The chamber the squad is in (top bar), and whether its title card is up. */
  chamber: { numeral: string; name: string } | null;
  card: boolean;
  tip: string | null;
  /** Continue after the current story, dialogue or voice. */
  next: (() => void) | null;
}

const idle: IntroState = { story: null, talk: null, voice: null, chamber: null, card: false, tip: null, next: null };
export const useIntro = create<IntroState>()(() => idle);

/**
 * Shows a story, dialogue or voice and waits for the player to read on. Its `next` works once and
 * only for its own beat: a fast second click or a held key can still reach the handler of the beat
 * that just ended, and must not clear the beat that came after it (that left the field dark and
 * the prologue stuck).
 */
const ask = (patch: Partial<IntroState>) =>
  new Promise<void>((resolve) => {
    const next = () => {
      if (useIntro.getState().next !== next) return;
      useIntro.setState({ story: null, talk: null, voice: null, next: null });
      resolve();
    };
    useIntro.setState({ ...patch, next });
  });

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const introUi: IntroUi = {
  story: (story) => ask({ story }),
  talk: (lines, onLine) => ask({ talk: { lines, onLine } }),
  voice: (lines, onLine) => ask({ voice: { lines, onLine } }),
  async chamber(numeral, name) {
    useIntro.setState({ chamber: { numeral, name }, card: true });
    audio.ui('chapter');
    await wait(INTRO_TIMING.chamberIn + INTRO_TIMING.chamberHold);
    useIntro.setState({ card: false });
    await wait(INTRO_TIMING.chamberOut);
  },
  tip: (tip) => useIntro.setState({ tip }),
  music: (id) => audio.music(id),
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
