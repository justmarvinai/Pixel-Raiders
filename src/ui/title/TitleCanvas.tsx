import { useEffect, useRef } from 'react';
import { STAGE, useStage } from '../stage';
import { loadTitleArt } from './art';
import { TitleScene } from './scene';

/** The animated backdrop. `settled` skips the opening camera move; `onLoaded` fires once the art is on screen. */
export function TitleCanvas({ settled, onLoaded }: { settled: boolean; onLoaded: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<TitleScene | null>(null);
  const box = useStage();
  const latest = useRef({ settled, onLoaded });

  useEffect(() => {
    latest.current = { settled, onLoaded };
    if (settled) scene.current?.skipIntro();
  }, [settled, onLoaded]);

  useEffect(() => {
    let alive = true;
    void loadTitleArt().then(
      (art) => {
        if (!alive || !canvas.current) return;
        scene.current = new TitleScene(canvas.current, art);
        if (latest.current.settled) scene.current.skipIntro();
        scene.current.start();
        latest.current.onLoaded();
      },
      // Without the art the menu still has to work.
      () => alive && latest.current.onLoaded(),
    );
    return () => {
      alive = false;
      scene.current?.stop();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const x = ((e.clientX - box.left) / box.scale / STAGE.w) * 2 - 1;
      const y = ((e.clientY - box.top) / box.scale / STAGE.h) * 2 - 1;
      scene.current?.setPointer(x, y);
    };
    window.addEventListener('mousemove', onMove);
    return () => window.removeEventListener('mousemove', onMove);
  }, [box.left, box.top, box.scale]);

  return <canvas ref={canvas} className="tt-canvas" />;
}
