import { useEffect, useLayoutEffect, useRef } from 'react';
import { BattleDirector } from '@/game/director';
import { useGame } from '@/game/store';
import { BattleScene } from '@/render/scene';
import { VIEW } from '@/render/config';
import { useStage } from './stage';
import { live } from './uiStore';

/** Where the battlefield sits on the 1920x1080 stage. */
export const FIELD = { x: 216, y: 72, w: VIEW.w, h: VIEW.h };

/**
 * Hosts the Pixi canvas. It lives outside the scaled stage and is sized in
 * device pixels, so the battle renders 1:1 instead of being resampled by CSS.
 */
export function BattleCanvas() {
  const stage = useStage();
  const host = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<BattleScene | null>(null);
  const sizeRef = useRef({ w: FIELD.w, h: FIELD.h });

  const wPx = Math.max(1, Math.round(FIELD.w * stage.scale * stage.dpr));
  const hPx = Math.max(1, Math.round(FIELD.h * stage.scale * stage.dpr));
  sizeRef.current = { w: wPx, h: hPx };

  useEffect(() => {
    let dead = false;
    let scene: BattleScene | null = null;
    let director: BattleDirector | null = null;
    void BattleScene.create(host.current!).then((s) => {
      if (dead) {
        s.destroy();
        return;
      }
      scene = s;
      sceneRef.current = s;
      s.resize(sizeRef.current.w, sizeRef.current.h);
      const settings = useGame.getState().settings;
      s.shakeEnabled = settings.screenShake;
      s.numbersEnabled = settings.damageNumbers;
      director = new BattleDirector(s);
      live.scene = s;
      live.director = director;
      void director.run();
    });
    const unsub = useGame.subscribe((g) => {
      if (!scene) return;
      scene.shakeEnabled = g.settings.screenShake;
      scene.numbersEnabled = g.settings.damageNumbers;
    });
    return () => {
      dead = true;
      unsub();
      director?.dispose();
      scene?.destroy();
      sceneRef.current = null;
      live.scene = null;
      live.director = null;
    };
  }, []);

  useLayoutEffect(() => {
    sceneRef.current?.resize(wPx, hPx);
  }, [wPx, hPx]);

  const snap = (v: number) => Math.round(v * stage.dpr) / stage.dpr;
  return (
    <div
      ref={host}
      className="battle-canvas"
      style={{ left: snap(stage.left + FIELD.x * stage.scale), top: snap(stage.top + FIELD.y * stage.scale), width: wPx / stage.dpr, height: hPx / stage.dpr }}
    />
  );
}
