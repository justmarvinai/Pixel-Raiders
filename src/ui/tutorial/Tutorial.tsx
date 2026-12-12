import { useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { BALANCE } from '@/data/balance';
import { TIPS, TUTORIAL, TUTORIAL_DONE, type TutorialStep } from '@/data/tutorial';
import { hud, useHud } from '@/game/hud';
import { useGame } from '@/game/store';
import { Button, Icon } from '../kit';
import { STAGE, useStage } from '../stage';
import { useUi } from '../uiStore';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const speedStage = (speed: number) => BALANCE.speeds.find((s) => s.speed === speed)?.stage ?? 1;
const fill = (text: string, name: string) => text.replaceAll('{name}', name).replaceAll('{x2}', String(speedStage(2))).replaceAll('{x3}', String(speedStage(3)));

/** Where a `data-tut` element sits, in stage pixels. Re-measured while visible, since windows open and close. */
function useTarget(target: string | undefined): Box | null {
  const stage = useStage();
  const [box, setBox] = useState<Box | null>(null);
  useEffect(() => {
    if (!target) {
      setBox(null);
      return;
    }
    const measure = () => {
      const el = document.querySelector(`[data-tut="${target}"]`);
      const r = el?.getBoundingClientRect();
      const next = r && r.width > 0 ? { x: (r.left - stage.left) / stage.scale, y: (r.top - stage.top) / stage.scale, w: r.width / stage.scale, h: r.height / stage.scale } : null;
      setBox((prev) => (prev && next && Math.abs(prev.x - next.x) + Math.abs(prev.y - next.y) + Math.abs(prev.w - next.w) + Math.abs(prev.h - next.h) < 1 ? prev : next));
    };
    measure();
    const id = setInterval(measure, 250);
    return () => clearInterval(id);
  }, [target, stage]);
  return box;
}

const BUBBLE = { w: 560, gap: 26 };

function bubbleStyle(box: Box | null, place: TutorialStep['place']): React.CSSProperties {
  if (!box) return { left: (STAGE.w - BUBBLE.w) / 2, top: 330 };
  const clampX = (x: number) => Math.max(16, Math.min(STAGE.w - BUBBLE.w - 16, x));
  const clampY = (y: number) => Math.max(16, Math.min(STAGE.h - 330, y));
  switch (place) {
    case 'right':
      return { left: clampX(box.x + box.w + BUBBLE.gap), top: clampY(box.y - 10) };
    case 'left':
      return { left: clampX(box.x - BUBBLE.w - BUBBLE.gap), top: clampY(box.y - 10) };
    case 'above':
      return { left: clampX(box.x + box.w / 2 - BUBBLE.w / 2), bottom: STAGE.h - box.y + BUBBLE.gap };
    default:
      return { left: clampX(box.x + box.w / 2 - BUBBLE.w / 2), top: clampY(box.y + box.h + BUBBLE.gap) };
  }
}

function Bubble({ title, text, box, place, action, footer }: { title: string; text: string; box: Box | null; place?: TutorialStep['place']; action: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <>
      {box && <div className="tut-ring" style={{ left: box.x - 9, top: box.y - 9, width: box.w + 18, height: box.h + 18 }} />}
      <div className={`tut-bubble f-panel ${box ? `is-${place ?? 'below'}` : 'is-centre'}`} style={{ width: BUBBLE.w, ...bubbleStyle(box, place) }}>
        <div className="tut-title">{title}</div>
        <p>{text}</p>
        <div className="tut-actions">
          {footer}
          {action}
        </div>
      </div>
    </>
  );
}

/** The guided tour and one-off tips. Lives above the game screen; never blocks the game underneath. */
export function Tutorial() {
  const stepId = useGame((s) => s.flags.tutorial);
  const name = useGame((s) => s.player.name);
  const setFlag = useGame((s) => s.setFlag);
  const summons = useGame((s) => s.stats.summons);
  const squad = useGame((s) => s.team.length);
  const win = useUi((s) => s.window);
  const modal = useUi((s) => s.modal);
  const away = useGame((s) => s.away);
  const tip = useHud((s) => s.tips[0]);

  const index = TUTORIAL.findIndex((s) => s.id === stepId);
  const step = index >= 0 ? TUTORIAL[index] : null;
  const screen = win ?? 'battle';
  const visible = !!step && step.screen === screen && !modal && !away;
  const box = useTarget(visible ? step.target : undefined);

  const go = (to: number) => {
    setFlag('tutorial', TUTORIAL[to]?.id ?? TUTORIAL_DONE);
  };

  // Steps that wait for the player move on by themselves.
  useEffect(() => {
    if (!step?.wait) return;
    const done = { summonOpen: win === 'summon', summoned: summons > 0, heroesOpen: win === 'heroes', squadGrown: squad >= 2 }[step.wait];
    if (done) setFlag('tutorial', TUTORIAL[index + 1]?.id ?? TUTORIAL_DONE);
  }, [step, index, win, summons, squad, setFlag]);

  if (visible && step) {
    const last = index === TUTORIAL.length - 1;
    return (
      <div className="tut">
        <Bubble
          title={fill(step.title, name)}
          text={fill(step.text, name)}
          box={box}
          place={step.place}
          footer={
            <button type="button" className="tut-skip" onClick={() => setFlag('tutorial', TUTORIAL_DONE)}>
              Skip the tour
            </button>
          }
          action={
            step.wait ? (
              <span className="tut-wait">
                <Icon name="arrow_right" scale={2} /> Your move
              </span>
            ) : (
              <Button
                small
                kind="blue"
                onClick={() => {
                  if (last) audio.ui('levelUp');
                  go(index + 1);
                }}
              >
                {last ? 'Onward' : 'Next'}
              </Button>
            )
          }
        />
        <span className="tut-count">
          {index + 1} / {TUTORIAL.length}
        </span>
      </div>
    );
  }

  // Tips wait until the tour is not on screen.
  const tipDef = tip ? TIPS[tip] : null;
  if (tipDef && !modal && !away && !win) {
    return (
      <div className="tut">
        <Bubble
          title={tipDef.title}
          text={tipDef.text}
          box={null}
          action={
            <Button small kind="blue" onClick={() => hud.dismissTip()}>
              Got it
            </Button>
          }
        />
      </div>
    );
  }
  return null;
}
