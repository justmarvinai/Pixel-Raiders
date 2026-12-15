import { useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { BALANCE } from '@/data/balance';
import { MENU_SOUND, MUSIC } from '@/data/fx';
import { RAID_BY_ID } from '@/data/raids';
import { TRAINING_AMBIENCE, stageAt } from '@/data/stages';
import { useHud } from '@/game/hud';
import { useRaid } from '@/game/raid';
import { maxSpeed } from '@/game/save';
import { startAutosave, useGame } from '@/game/store';
import { startTicker } from '@/game/ticker';
import { startBackgroundBeat } from './background';
import { BattleCanvas } from './BattleCanvas';
import { BattleHud } from './BattleHud';
import { HeroBar } from './HeroBar';
import { initKit } from './kit';
import { SideMenu } from './SideMenu';
import { Stage, StageProvider } from './stage';
import { TitleScreen } from './TitleScreen';
import { TooltipLayer, hideTip } from './tooltip';
import { TopBar } from './TopBar';
import { TOOLS, closeModal, closeWindow, live, openModal, useUi } from './uiStore';
import { RaidPausePanel, RaidReportPanel } from './raids/RaidPanels';
import { RaidScreen, startRaid } from './raids/RaidScreen';
import { RaidsMenu } from './raids/RaidsMenu';
import { InventoryMenu } from './gear/InventoryMenu';
import { MerchantMenu } from './merchant/MerchantMenu';
import { ChallengesMenu } from './quests/ChallengesMenu';
import { EventsMenu } from './quests/EventsMenu';
import { JoinedPanel } from './quests/Joined';
import { ArtifactGiftPanel } from './artifacts/ArtifactGift';
import { QuestsMenu } from './quests/QuestsMenu';
import { RewardPops } from './rewards';
import { SkillTreeMenu } from './skilltree/SkillTreeMenu';
import { HeroesMenu } from './heroes/HeroesMenu';
import { IntroScreen } from './intro/IntroScreen';
import { startIntro } from './intro/introStore';
import { StarterScreen } from './intro/StarterScreen';
import { Tutorial } from './tutorial/Tutorial';
import { SummonScreen } from './summon/SummonScreen';
import { AwayPanel, LockedPanel } from './panels/OtherPanels';
import { HelpPanel } from './panels/HelpPanel';
import { SettingsPanel } from './panels/SettingsPanel';
import { ToolsPanel } from './panels/ToolsPanel';

/** Music and ambience follow what is on screen. */
function useSoundscape() {
  const screen = useUi((s) => s.screen);
  const menu = useUi((s) => s.window);
  const raid = useUi((s) => s.raidFocus);
  const settings = useGame((s) => s.settings);
  const stage = useGame((s) => s.run.stage);
  const mode = useGame((s) => s.run.mode);
  const bossWave = useGame((s) => s.run.wave === BALANCE.wave.bossAt || s.run.wave === BALANCE.wave.midbossAt);

  useEffect(() => {
    audio.setVolumes({ music: settings.music, sfx: settings.sfx, ambience: settings.ambience, muted: settings.muted });
  }, [settings.music, settings.sfx, settings.ambience, settings.muted]);

  useEffect(() => {
    // The title screen starts its own music and ambience when its opening begins.
    if (screen === 'title') return;
    if (screen === 'raid' && raid) {
      audio.music(RAID_BY_ID[raid].music);
      audio.ambience(RAID_BY_ID[raid].ambience);
    } else if (screen !== 'game') {
      audio.music(MUSIC.intro);
      audio.ambience(null);
    } else if (menu === 'summon') {
      audio.music(MUSIC.summon);
      audio.ambience(null);
    } else if (menu) {
      audio.music(MENU_SOUND.music);
      audio.ambience(MENU_SOUND.ambience);
    } else {
      const training = mode === 'training';
      audio.music(training ? MUSIC.camp : bossWave ? MUSIC.boss : stageAt(stage).def.music);
      audio.ambience(training ? TRAINING_AMBIENCE : stageAt(stage).def.ambience);
    }
  }, [screen, stage, mode, bossWave, menu, raid]);

  // The battle keeps running behind every menu, but out of earshot.
  useEffect(() => {
    audio.battleQuiet = menu !== null;
  }, [menu]);
}

function useHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
      const ui = useUi.getState();
      if (e.key === 'Escape') {
        if (useGame.getState().away) useGame.getState().dismissAway();
        else if (ui.modal) closeModal();
        else if (ui.window) closeWindow();
        return;
      }
      if (ui.screen !== 'game' && ui.screen !== 'raid') return;
      const raid = ui.screen === 'raid';
      const g = useGame.getState();
      switch (e.key.toLowerCase()) {
        case ' ':
          e.preventDefault();
          if (raid) live.raid?.setPaused(!useRaid.getState().paused);
          else live.director?.setPaused(!useHud.getState().paused);
          break;
        case '1':
        case '2':
        case '3': {
          const sp = Number(e.key);
          if (sp <= maxSpeed(g)) g.setSetting('speed', sp);
          else audio.ui('error');
          break;
        }
        case 'r':
          if (!raid) live.director?.retry();
          break;
        case 'a':
          // Raids always fight on auto skills: the plan is the formation.
          if (raid) break;
          g.setSetting('autoSkills', !g.settings.autoSkills);
          audio.ui('click');
          break;
        case 'm':
          g.setSetting('muted', !g.settings.muted);
          break;
        case 'f':
          if (document.fullscreenElement) void document.exitFullscreen();
          else void document.documentElement.requestFullscreen().catch(() => {});
          break;
        case 'h':
          if (ui.modal?.kind === 'help') closeModal();
          else openModal({ kind: 'help' });
          break;
        case 't':
          if (!TOOLS) break;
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

/**
 * Play time, and what happens while the tab is hidden: the battle keeps running
 * on a background beat at normal speed. Only if that is impossible does hidden
 * time count as time away.
 */
function usePresence(active: boolean) {
  useEffect(() => {
    if (!active) return;
    let hiddenAt = 0;
    let stopBeat: (() => void) | null = null;
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible' || stopBeat) useGame.getState().touch(Date.now(), 1);
    }, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        stopBeat = startBackgroundBeat((ms) => live.scene?.advance(ms, BALANCE.hiddenSpeed));
        if (!stopBeat) hiddenAt = Date.now();
      } else {
        stopBeat?.();
        stopBeat = null;
        if (hiddenAt) useGame.getState().applyAway((Date.now() - hiddenAt) / 1000);
        hiddenAt = 0;
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    const stopTicker = startTicker();
    return () => {
      stopTicker();
      clearInterval(tick);
      stopBeat?.();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [active]);
}

function GameScreen() {
  const modal = useUi((s) => s.modal);
  const win = useUi((s) => s.window);
  useEffect(() => hideTip, [modal, win]);
  return (
    <>
      <BattleHud />
      <TopBar />
      <SideMenu />
      <HeroBar />
      {win === 'heroes' && <HeroesMenu />}
      {win === 'summon' && <SummonScreen />}
      {win === 'inventory' && <InventoryMenu />}
      {win === 'quests' && <QuestsMenu />}
      {win === 'challenges' && <ChallengesMenu />}
      {win === 'merchant' && <MerchantMenu />}
      {win === 'events' && <EventsMenu />}
      {win === 'skilltree' && <SkillTreeMenu />}
      {win === 'raids' && <RaidsMenu />}
      {modal?.kind === 'settings' && <SettingsPanel />}
      {modal?.kind === 'help' && <HelpPanel />}
      {modal?.kind === 'tools' && TOOLS && <ToolsPanel />}
      {modal?.kind === 'locked' && <LockedPanel feature={modal.feature} />}
      {modal?.kind === 'joined' && <JoinedPanel id={modal.id} soulfire={modal.soulfire} />}
      {modal?.kind === 'artifactGift' && <ArtifactGiftPanel itemId={modal.itemId} />}
      {modal?.kind === 'raidPause' && <RaidPausePanel />}
      {modal?.kind === 'raidReport' && <RaidReportPanel result={modal.result} />}
      <AwayPanel />
      <Tutorial />
      <RewardPops />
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
  usePresence(screen === 'game' || screen === 'raid');

  return (
    <StageProvider>
      {screen === 'game' && <BattleCanvas key="game" />}
      {screen === 'intro' && <BattleCanvas key="intro" start={startIntro} />}
      {screen === 'raid' && <BattleCanvas key="raid" start={startRaid} />}
      <Stage>
        {screen === 'title' && <TitleScreen ready={ready} />}
        {screen === 'intro' && <IntroScreen />}
        {screen === 'starter' && <StarterScreen />}
        {screen === 'game' && <GameScreen />}
        {screen === 'raid' && <RaidScreen />}
        <TooltipLayer />
      </Stage>
    </StageProvider>
  );
}
