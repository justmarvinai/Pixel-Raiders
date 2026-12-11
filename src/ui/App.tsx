import { useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { BALANCE } from '@/data/balance';
import { MUSIC } from '@/data/fx';
import { TRAINING_AMBIENCE, stageAt } from '@/data/stages';
import { useHud } from '@/game/hud';
import { startAutosave, useGame } from '@/game/store';
import { BattleCanvas } from './BattleCanvas';
import { BattleHud } from './BattleHud';
import { HeroBar } from './HeroBar';
import { initKit } from './kit';
import { SideMenu } from './SideMenu';
import { Stage, StageProvider } from './stage';
import { TitleScreen } from './TitleScreen';
import { TooltipLayer, hideTip } from './tooltip';
import { TopBar } from './TopBar';
import { closeModal, live, openModal, useUi } from './uiStore';
import { AwayPanel, LockedPanel } from './panels/OtherPanels';
import { SettingsPanel } from './panels/SettingsPanel';
import { ToolsPanel } from './panels/ToolsPanel';

/** Music and ambience follow what is on screen. */
function useSoundscape() {
  const screen = useUi((s) => s.screen);
  const settings = useGame((s) => s.settings);
  const stage = useGame((s) => s.run.stage);
  const mode = useGame((s) => s.run.mode);

  useEffect(() => {
    audio.setVolumes({ music: settings.music, sfx: settings.sfx, ambience: settings.ambience, muted: settings.muted });
  }, [settings.music, settings.sfx, settings.ambience, settings.muted]);

  useEffect(() => {
    if (screen === 'title') {
      audio.music(MUSIC.calm);
      audio.ambience(null);
    } else {
      audio.music(mode === 'training' ? MUSIC.calm : MUSIC.battle);
      audio.ambience(mode === 'training' ? TRAINING_AMBIENCE : stageAt(stage).def.ambience);
    }
  }, [screen, stage, mode]);
}

function useHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
      const ui = useUi.getState();
      if (e.key === 'Escape') {
        if (useGame.getState().away) useGame.getState().dismissAway();
        else closeModal();
        return;
      }
      if (ui.screen !== 'game') return;
      const g = useGame.getState();
      switch (e.key.toLowerCase()) {
        case ' ':
          e.preventDefault();
          live.director?.setPaused(!useHud.getState().paused);
          break;
        case '1':
        case '2':
        case '3': {
          const sp = Number(e.key);
          if ((BALANCE.speeds as readonly number[]).includes(sp)) g.setSetting('speed', sp);
          break;
        }
        case 'r':
          live.director?.retry();
          break;
        case 'm':
          g.setSetting('muted', !g.settings.muted);
          break;
        case 'f':
          if (document.fullscreenElement) void document.exitFullscreen();
          else void document.documentElement.requestFullscreen().catch(() => {});
          break;
        case 't':
          if (ui.modal?.kind === 'tools') closeModal();
          else openModal({ kind: 'tools' });
          break;
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** Play time, and rewards for time spent with the tab hidden (the battle cannot run there). */
function usePresence(active: boolean) {
  useEffect(() => {
    if (!active) return;
    let hiddenAt = 0;
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible') useGame.getState().touch(Date.now(), 1);
    }, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
      } else if (hiddenAt) {
        useGame.getState().applyAway((Date.now() - hiddenAt) / 1000);
        hiddenAt = 0;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [active]);
}

function GameScreen() {
  const modal = useUi((s) => s.modal);
  useEffect(() => hideTip, [modal]);
  return (
    <>
      <BattleHud />
      <TopBar />
      <SideMenu />
      <HeroBar />
      {modal?.kind === 'settings' && <SettingsPanel />}
      {modal?.kind === 'tools' && <ToolsPanel />}
      {modal?.kind === 'locked' && <LockedPanel feature={modal.feature} />}
      <AwayPanel />
    </>
  );
}

export function App() {
  const screen = useUi((s) => s.screen);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let live = true;
    void Promise.all([initKit(), audio.init(), document.fonts.ready]).then(() => live && setReady(true));
    const stop = startAutosave();
    return () => {
      live = false;
      stop();
    };
  }, []);

  useSoundscape();
  useHotkeys();
  usePresence(screen === 'game');

  return (
    <StageProvider>
      {screen === 'game' && <BattleCanvas />}
      <Stage>
        {screen === 'title' ? <TitleScreen ready={ready} /> : <GameScreen />}
        <TooltipLayer />
      </Stage>
    </StageProvider>
  );
}
