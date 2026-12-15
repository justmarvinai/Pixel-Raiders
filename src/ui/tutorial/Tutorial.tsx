import { useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { BALANCE } from '@/data/balance';
import { FEATURES, featureOpen } from '@/data/features';
import { GUIDES, GUIDE_SEEN, TIPS, TUTORIAL, TUTORIAL_DONE, type TutorialPlace } from '@/data/tutorial';
import { hud, useHud } from '@/game/hud';
import { useGame } from '@/game/store';
import { t } from '@/game/text';
import { Button, Icon } from '../kit';
import { STAGE, useStage } from '../stage';
import { openFeature, useUi } from '../uiStore';

/** What a bubble points at: a `data-tut` target, the side it sits on, and a stand-in while the target is off screen. */
interface Pointer {
  target?: string;
  place?: TutorialPlace;
  alt?: { target: string; place: TutorialPlace };
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const speedStage = (speed: number) => BALANCE.speeds.find((s) => s.speed === speed)?.after ?? 0;
/** A tour text with the Commander's name and the stages that unlock the battle speeds filled in. */
export const fill = (text: string, name: string) => text.replaceAll('{name}', name).replaceAll('{x2}', String(speedStage(2))).replaceAll('{x3}', String(speedStage(3)));

/**
 * Where a step's `data-tut` element sits, in stage pixels, and on which side the
 * bubble goes: the target if it is on screen, else the alternative. Re-measured
 * while visible, since menus open, close and change page.
 */
function useTarget(step: Pointer | null): { box: Box | null; place: TutorialPlace | undefined } {
  const stage = useStage();
  const [found, setFound] = useState<{ box: Box; alt: boolean } | null>(null);
  const target = step?.target;
  const alt = step?.alt?.target;
  useEffect(() => {
    if (!target) {
      setFound(null);
      return;
    }
    const at = (name: string | undefined): Box | null => {
      const r = name ? document.querySelector(`[data-tut="${name}"]`)?.getBoundingClientRect() : undefined;
      return r && r.width > 0 ? { x: (r.left - stage.left) / stage.scale, y: (r.top - stage.top) / stage.scale, w: r.width / stage.scale, h: r.height / stage.scale } : null;
    };
    const measure = () => {
      const main = at(target);
      const other = main ? null : at(alt);
      const next = main ? { box: main, alt: false } : other ? { box: other, alt: true } : null;
      setFound((prev) => {
        if (!prev || !next || prev.alt !== next.alt) return next;
        const a = prev.box;
        const b = next.box;
        return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h) < 1 ? prev : next;
      });
    };
    measure();
    const id = setInterval(measure, 250);
    return () => clearInterval(id);
  }, [target, alt, stage]);
  return { box: found?.box ?? null, place: found?.alt ? step?.alt?.place : step?.place };
}

const BUBBLE = { w: 560, gap: 26 };

function bubbleStyle(box: Box | null, place: TutorialPlace | undefined): React.CSSProperties {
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

function Bubble({ title, text, box, place, action, footer }: { title: string; text: string; box: Box | null; place?: TutorialPlace; action: React.ReactNode; footer?: React.ReactNode }) {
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

/** A menu's first-visit guide: which step of it is showing, kept per menu so a new menu starts at its first. */
function useGuide(win: string | null) {
  const [at, setAt] = useState<{ win: string | null; i: number }>({ win: null, i: 0 });
  return { i: at.win === win ? at.i : 0, go: (i: number) => setAt({ win, i }) };
}

/**
 * The guided tour, the menus' first-visit guides and one-off tips. Lives above the
 * game screen; never blocks the game underneath. Tips and guides wait while the
 * player has them turned off in the settings.
 */
export function Tutorial() {
  const stepId = useGame((s) => s.flags.tutorial);
  const name = useGame((s) => s.player.name);
  const level = useGame((s) => s.player.level);
  const setFlag = useGame((s) => s.setFlag);
  const seeTip = useGame((s) => s.seeTip);
  const seen = useGame((s) => s.flags.tips);
  const tipsOn = useGame((s) => s.settings.tips);
  const summons = useGame((s) => s.stats.summons);
  const squad = useGame((s) => s.team.length);
  const win = useUi((s) => s.window);
  const modal = useUi((s) => s.modal);
  const away = useGame((s) => s.away);
  const tip = useHud((s) => s.tips[0]);
  const guideAt = useGuide(win);

  const index = TUTORIAL.findIndex((s) => s.id === stepId);
  const step = index >= 0 ? TUTORIAL[index] : null;
  const screen = win ?? 'battle';
  const free = tipsOn && !modal && !away;
  const visible = free && !!step && step.screen === screen;
  const guide = free && win && stepId === TUTORIAL_DONE && !seen.includes(GUIDE_SEEN(win)) ? (GUIDES[win] ?? null) : null;
  const guideStep = guide?.[Math.min(guideAt.i, guide.length - 1)] ?? null;
  const { box, place } = useTarget(visible ? step : guideStep);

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
          title={fill(t(step.title), name)}
          text={fill(t(step.text), name)}
          box={box}
          place={place}
          footer={
            <Button small kind="iron" className="tut-skip" onClick={() => setFlag('tutorial', TUTORIAL_DONE)}>
              {t('Skip the tour')}
            </Button>
          }
          action={
            step.wait ? (
              <span className="tut-wait">
                <Icon name="arrow_right" scale={2} /> {t('Your move')}
              </span>
            ) : (
              <Button
                small
                className="tut-next"
                onClick={() => {
                  if (last) audio.ui('levelUp');
                  go(index + 1);
                }}
              >
                {last ? t('Onward') : t('Next')}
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

  if (win && guide && guideStep) {
    const i = guide.indexOf(guideStep);
    const last = i === guide.length - 1;
    const close = () => seeTip(GUIDE_SEEN(win));
    return (
      <div className="tut">
        <Bubble
          title={t(guideStep.title)}
          text={t(guideStep.text)}
          box={box}
          place={place}
          footer={
            !last && (
              <Button small kind="iron" className="tut-skip" onClick={close}>
                {t('Skip')}
              </Button>
            )
          }
          action={
            <Button small className="tut-next" onClick={() => (last ? close() : guideAt.go(i + 1))}>
              {last ? t('Got it') : t('Next')}
            </Button>
          }
        />
        {guide.length > 1 && (
          <span className="tut-count">
            {i + 1} / {guide.length}
          </span>
        )}
      </div>
    );
  }

  // Tips wait until the tour is not on screen.
  const tipDef = tip ? TIPS[tip] : null;
  if (tipDef && free && !win) {
    const feature = tipDef.open && featureOpen(tipDef.open, level) ? FEATURES.find((f) => f.id === tipDef.open) : undefined;
    return (
      <div className="tut">
        <Bubble
          title={t(tipDef.title)}
          text={t(tipDef.text)}
          box={null}
          footer={
            feature && (
              <Button small kind="iron" className="tut-skip" onClick={() => hud.dismissTip()}>
                {t('Later')}
              </Button>
            )
          }
          action={
            feature ? (
              <Button
                small
                className="tut-next"
                onClick={() => {
                  hud.dismissTip();
                  openFeature(feature.id);
                }}
              >
                {t('Open {name}', { name: t(feature.name) })}
              </Button>
            ) : (
              <Button small className="tut-next" onClick={() => hud.dismissTip()}>
                {t('Got it')}
              </Button>
            )
          }
        />
      </div>
    );
  }
  return null;
}
