import { audio } from '@/audio/audio';
import { featureOpen } from '@/data/features';
import { PATH } from '@/data/quests';
import { TUTORIAL_DONE } from '@/data/tutorial';
import { measure, pathCurrent } from '@/engine/quests';
import { fmt, roman } from '@/game/format';
import { useGame } from '@/game/store';
import { useAccount } from '../heroes/parts';
import { Bar, Button, Icon } from '../kit';
import { Tip } from '../tooltip';
import { openQuests } from '../uiStore';
import { claimPathStep } from './parts';

/**
 * The current step of the Path of the Raider on the battle screen, under the
 * income box: what to do next, how far it is, and Claim once it is done. A
 * click opens the questline in Quests (once Quests are open).
 */
export function PathTracker() {
  const acc = useAccount();
  const tutorial = useGame((s) => s.flags.tutorial);
  const cur = pathCurrent(acc);
  if (tutorial !== TUTORIAL_DONE || !cur) return null;
  const { chapter, step } = cur;
  const value = measure(acc, step.goal.measure);
  const ready = value >= step.goal.target;
  const canOpen = featureOpen('quests', acc.player.level);
  return (
    <Tip
      block
      className="path-host"
      tip={
        <>
          <b>Path of the Raider</b>
          <p>{step.hint}</p>
          <p className="dim">
            Chapter {roman(PATH.indexOf(chapter) + 1)}, {chapter.name}: step {chapter.steps.indexOf(step) + 1} of {chapter.steps.length}.
          </p>
          {canOpen && <p className="dim">Click to see the whole chapter in Quests.</p>}
        </>
      }
    >
      <div
        className={`path-box f-hud ${ready ? 'is-ready' : ''} ${canOpen ? 'is-link' : ''}`}
        data-tut="path-tracker"
        onClick={() => {
          if (!canOpen) return;
          audio.ui('click');
          openQuests('path');
        }}
      >
        <div className="path-head">
          <Icon name="menu_quests" scale={2} />
          <span>Path of the Raider</span>
        </div>
        <div className="path-step">{step.name}</div>
        {ready ? (
          <Button
            silent
            small
            className="path-claim"
            onClick={(e) => {
              e.stopPropagation();
              claimPathStep(e.currentTarget);
            }}
          >
            Claim reward
          </Button>
        ) : (
          <div className="path-progress">
            <Bar value={Math.min(1, value / step.goal.target)} color="var(--accent2)" height={12} />
            <span>
              {fmt(Math.min(value, step.goal.target))} / {fmt(step.goal.target)}
            </span>
          </div>
        )}
      </div>
    </Tip>
  );
}
