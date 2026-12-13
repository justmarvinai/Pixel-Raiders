import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audio } from '@/audio/audio';
import { CURRENT_MILESTONE, STUDIO } from '@/data/features';
import { MUSIC, SFX, TITLE_SOUND } from '@/data/fx';
import { stageAt } from '@/data/stages';
import { useGame } from '@/game/store';
import type { Settings } from '@/game/types';
import { SettingsPanel } from './panels/SettingsPanel';
import { STAGE, useStage } from './stage';
import { loadTitleArt } from './title/art';
import { StudioIdent } from './title/Ident';
import { Logo } from './title/Logo';
import { Menu, type MenuItem } from './title/Menu';
import { CreditsPanel, NewGameConfirm } from './title/panels';
import { TitleCanvas } from './title/TitleCanvas';
import type { TitleScene } from './title/scene';
import { enterGame, openModal, useUi } from './uiStore';

/** Seconds from the first frame until the sword lands and until the menu appears (pairs with title.css). */
const SWORD_AT = 2.7;
const MENU_AT = 3.3;
/** The fade to black when leaving, in ms. */
const LEAVE_MS = 520;

/** The studio ident plays once per launch. */
let identSeen = false;

/** Start-up: the studio ident (which also waits for the click that lets the page play sound), then the main menu. */
export function TitleScreen({ ready }: { ready: boolean }) {
  const [ident, setIdent] = useState(!identSeen);
  const done = useCallback(() => {
    identSeen = true;
    setIdent(false);
  }, []);
  // The scene's layers load while the ident plays.
  useEffect(() => void loadTitleArt().catch(() => {}), []);
  return ident ? <StudioIdent ready={ready} onDone={done} /> : <MainMenu ready={ready} />;
}

/**
 * Main menu. The scene opens on the sky, tilts down to the camp, the logo is forged, then the
 * menu fades in. Any key or click skips straight to the menu. The music starts with the
 * opening, so its first big hit lands with the sword.
 */
function MainMenu({ ready }: { ready: boolean }) {
  const started = useGame((s) => s.flags.started);
  const name = useGame((s) => s.player.name);
  const level = useGame((s) => s.player.level);
  const run = useGame((s) => s.run);
  const modal = useUi((s) => s.modal);
  const box = useStage();
  const root = useRef<HTMLDivElement>(null);

  const [live, setLive] = useState(false);
  const [menu, setMenu] = useState(false);
  const [skipped, setSkipped] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const gone = useRef(false);

  const onLoaded = useCallback(() => setLive(true), []);

  // Music and the camp at night begin with the opening.
  useEffect(() => {
    if (!live) return;
    audio.music(MUSIC.title);
    audio.ambience(TITLE_SOUND.ambience);
  }, [live]);

  // Thunder follows the rift's lightning; a falling shard rushes past.
  const timers = useRef<number[]>([]);
  const sceneSounds = useMemo<TitleScene['on']>(
    () => ({
      bolt: () => timers.current.push(window.setTimeout(() => audio.sfx(TITLE_SOUND.thunder, { volume: 0.85 }), TITLE_SOUND.thunderDelayMs)),
      meteor: () => audio.sfx(TITLE_SOUND.shard, { volume: 0.9 }),
    }),
    [],
  );
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // The sword lands with a clang, where the browser already lets the page make sound.
  useEffect(() => {
    if (!live || menu) return;
    const id = setTimeout(() => navigator.userActivation?.hasBeenActive && audio.sfx(SFX.block, { volume: 0.6 }), SWORD_AT * 1000);
    return () => clearTimeout(id);
  }, [live, menu]);

  // The menu follows the logo.
  useEffect(() => {
    if (!live || menu) return;
    const id = setTimeout(() => setMenu(true), MENU_AT * 1000);
    return () => clearTimeout(id);
  }, [live, menu]);

  // Any key or click during the opening jumps to the menu.
  useEffect(() => {
    if (menu) return;
    const skip = () => {
      setSkipped(true);
      setMenu(true);
    };
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
    return () => {
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, [menu]);

  // The logo and menu lean a little against the pointer.
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const x = ((e.clientX - box.left) / box.scale / STAGE.w) * 2 - 1;
      const y = ((e.clientY - box.top) / box.scale / STAGE.h) * 2 - 1;
      root.current?.style.setProperty('--px', String(Math.max(-1, Math.min(1, x))));
      root.current?.style.setProperty('--py', String(Math.max(-1, Math.min(1, y))));
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, [box.left, box.top, box.scale]);

  useEffect(() => {
    if (!confirm) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setConfirm(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirm]);

  const leave = useCallback((fresh: boolean) => {
    if (gone.current) return;
    gone.current = true;
    audio.ui('open');
    audio.sfx(TITLE_SOUND.start, { volume: 0.8 });
    setConfirm(false);
    setLeaving(true);
    setTimeout(() => {
      const g = useGame.getState();
      if (fresh) {
        // A new journey keeps the player's sound and display choices.
        const { music, sfx, ambience, muted, screenShake, damageNumbers, autoSkills } = g.settings;
        g.hardReset();
        const next = useGame.getState();
        for (const [k, v] of Object.entries({ music, sfx, ambience, muted, screenShake, damageNumbers, autoSkills })) next.setSetting(k as keyof Settings, v);
      } else g.applyAway((Date.now() - g.lastSeen) / 1000);
      enterGame();
    }, LEAVE_MS);
  }, []);

  const where = `${stageAt(run.stage).def.name} · Stage ${run.stage} · Wave ${run.wave}`;

  const items = useMemo<MenuItem[]>(() => {
    const click = (fn: () => void) => () => {
      audio.ui('click');
      fn();
    };
    const list: MenuItem[] = [];
    if (started)
      list.push({
        id: 'continue',
        label: 'Continue',
        note: (
          <>
            Commander {name} · Lv {level}
            <br />
            {where}
          </>
        ),
        onPick: () => leave(false),
      });
    list.push({ id: 'new', label: 'New Game', onPick: started ? click(() => setConfirm(true)) : () => leave(false) });
    list.push({ id: 'settings', label: 'Settings', onPick: click(() => openModal({ kind: 'settings' })) });
    list.push({ id: 'credits', label: 'Credits', onPick: click(() => openModal({ kind: 'credits' })) });
    return list;
  }, [started, name, level, where, leave]);

  const overlay = confirm || modal !== null;

  return (
    <div ref={root} className={`tt ${live ? 'is-live' : ''} ${skipped ? 'is-skip' : ''} ${menu ? 'is-menu' : ''} ${leaving ? 'is-leaving' : ''}`}>
      <TitleCanvas settled={skipped} onLoaded={onLoaded} on={sceneSounds} />
      <div className="tt-vignette" />
      <Logo />
      {menu && ready && !leaving && <Menu key={started ? 'saved' : 'fresh'} items={items} active={!overlay} />}
      {menu && !ready && <div className="tt-loading">Loading...</div>}
      <div className="tt-foot">
        {STUDIO.name} · v0.0.1 · M{CURRENT_MILESTONE}
      </div>
      {menu && ready && <div className="tt-hint">Arrows to choose · Enter to confirm</div>}
      <div className="tt-curtain" />
      {modal?.kind === 'settings' && <SettingsPanel />}
      {modal?.kind === 'credits' && <CreditsPanel />}
      {confirm && <NewGameConfirm name={name} where={where} onCancel={() => setConfirm(false)} onConfirm={() => leave(true)} />}
    </div>
  );
}
