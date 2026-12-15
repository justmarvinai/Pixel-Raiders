import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useGame } from '@/game/store';

/** The whole UI is authored on a fixed 1920x1080 canvas and scaled to the window. */
export const STAGE = { w: 1920, h: 1080 };

export interface StageBox {
  scale: number;
  left: number;
  top: number;
  dpr: number;
}

function measure(): StageBox {
  const dpr = window.devicePixelRatio || 1;
  const scale = Math.min(window.innerWidth / STAGE.w, window.innerHeight / STAGE.h);
  // Snap the origin to device pixels so pixel art does not land between them.
  const snap = (v: number) => Math.round(v * dpr) / dpr;
  return { scale, left: snap((window.innerWidth - STAGE.w * scale) / 2), top: snap((window.innerHeight - STAGE.h * scale) / 2), dpr };
}

const StageContext = createContext<StageBox>({ scale: 1, left: 0, top: 0, dpr: 1 });
export const useStage = () => useContext(StageContext);

export function StageProvider({ children }: { children: ReactNode }) {
  const [box, setBox] = useState(measure);
  useEffect(() => {
    const update = () => setBox(measure());
    window.addEventListener('resize', update);
    const mq = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    mq.addEventListener('change', update);
    return () => {
      window.removeEventListener('resize', update);
      mq.removeEventListener('change', update);
    };
  }, []);
  return <StageContext.Provider value={box}>{children}</StageContext.Provider>;
}

/** The scaled 1920x1080 surface. Clicks pass through wherever nothing is drawn. */
export function Stage({ children }: { children: ReactNode }) {
  const { scale, left, top } = useStage();
  // The player's shake and flash strengths, for the CSS animations that shake or flash (the summon burst).
  const shake = useGame((s) => s.settings.shake);
  const flash = useGame((s) => s.settings.flashes);
  return (
    <div id="stage" style={{ transform: `translate(${left}px, ${top}px) scale(${scale})`, ['--shake' as string]: shake, ['--flash' as string]: flash }}>
      {children}
    </div>
  );
}
