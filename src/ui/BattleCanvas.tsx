import { useEffect, useLayoutEffect, useRef } from 'react';
import { BattleDirector } from '@/game/director';
import { useHud } from '@/game/hud';
import { useGame } from '@/game/store';
import { t } from '@/game/text';
import { BattleScene } from '@/render/scene';
import { FIELD_AT, SCREEN, VIEW } from '@/render/config';
import { StatusTip } from './kit';
import { useStage } from './stage';
import { hideTip, showTipAt } from './tooltip';
import { live, useUi } from './uiStore';

/** Where the battlefield sits on the 1920x1080 stage (the scene itself paints the whole stage). */
export const FIELD = { x: FIELD_AT.x, y: FIELD_AT.y, w: VIEW.w, h: VIEW.h };

/** Something that runs the scene: the endless battle, or the prologue. */
export interface SceneDriver {
  dispose(): void;
}

/** The normal game: the endless march, controllable through `live.director`. */
export function startBattle(scene: BattleScene): SceneDriver {
  const director = new BattleDirector(scene);
  live.director = director;
  // Back from a raid try: the march waits until the Raids are closed.
  if (useUi.getState().window === 'raids') director.setPaused(true);
  void director.run();
  return {
    dispose() {
      director.dispose();
      live.director = null;
    },
  };
}

/**
 * Hosts the Pixi canvas. It covers the whole stage, under the HUD, but lives
 * outside the scaled stage and is sized in device pixels, so the battle renders
 * 1:1 instead of being resampled by CSS.
 */
export function BattleCanvas({ start = startBattle }: { start?: (scene: BattleScene) => SceneDriver }) {
  const stage = useStage();
  const host = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BattleScene | null>(null);
  const sizeRef = useRef({ w: SCREEN.w, h: SCREEN.h });
  const stageRef = useRef(stage);
  stageRef.current = stage;

  const wPx = Math.max(1, Math.round(SCREEN.w * stage.scale * stage.dpr));
  const hPx = Math.max(1, Math.round(SCREEN.h * stage.scale * stage.dpr));
  sizeRef.current = { w: wPx, h: hPx };

  useEffect(() => {
    let dead = false;
    let scene: BattleScene | null = null;
    let driver: SceneDriver | null = null;
    void BattleScene.create(host.current!).then((s) => {
      if (dead) {
        s.destroy();
        return;
      }
      scene = s;
      sceneRef.current = s;
      s.resize(sizeRef.current.w, sizeRef.current.h);
      const settings = useGame.getState().settings;
      s.shakeScale = settings.shake;
      s.flashScale = settings.flashes;
      s.numbersEnabled = settings.damageNumbers;
      // Buff and debuff icons above the units explain themselves on hover.
      s.onStatusHover = (info) => {
        if (!info) return hideTip();
        const u = useHud.getState().units[info.uid];
        const st = u?.statuses.find((x) => x.id === info.status);
        const g = stageRef.current;
        showTipAt(<StatusTip id={info.status} stacks={st?.stacks} turns={st?.turns} owner={u && t(u.name)} />, (info.clientX - g.left) / g.scale, (info.clientY - g.top) / g.scale);
      };
      live.scene = s;
      driver = start(s);
    });
    const unsub = useGame.subscribe((g) => {
      if (!scene) return;
      scene.shakeScale = g.settings.shake;
      scene.flashScale = g.settings.flashes;
      scene.numbersEnabled = g.settings.damageNumbers;
    });
    return () => {
      dead = true;
      unsub();
      driver?.dispose();
      scene?.destroy();
      sceneRef.current = null;
      live.scene = null;
    };
  }, [start]);

  useLayoutEffect(() => {
    sceneRef.current?.resize(wPx, hPx);
  }, [wPx, hPx]);

  const snap = (v: number) => Math.round(v * stage.dpr) / stage.dpr;
  return (
    <div
      ref={host}
      className="battle-canvas"
      style={{ left: snap(stage.left), top: snap(stage.top), width: wPx / stage.dpr, height: hPx / stage.dpr }}
    />
  );
}
