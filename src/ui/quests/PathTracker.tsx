import { audio } from '@/audio/audio';
import { CURRENCIES, type CurrencyId } from '@/data/currencies';
import { featureOpen } from '@/data/features';
import { PATH } from '@/data/quests';
import { TUTORIAL_DONE } from '@/data/tutorial';
import { measure, pathCurrent } from '@/engine/quests';
import { fmt, roman } from '@/game/format';
import { useGame } from '@/game/store';
import { useAccount } from '../heroes/parts';
import { Icon } from '../kit';
import { ArtifactReward } from '../artifacts/parts';
import { ChampionReward, Reward } from '../rewards';
import { Tip } from '../tooltip';
import { openQuests } from '../uiStore';
import { claimPathStep } from './parts';

/**
 * The current step of the Path of the Raider, hanging under the treasury as the
 * "Next" tag: what to do, how far along it is and what it pays, and Claim once it
 * is done. A click opens the questline in Quests (once Quests are open).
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
  const pay = (Object.entries(step.reward) as [CurrencyId, number][]).filter(([, n]) => n > 0);
  return (
    <Tip
      block
      className="goal-host"
      tip={
        <>
          <b>Path of the Raider</b>
          <p>{step.hint}</p>
          <div className="tip-gifts">
            <span className="dim">Reward</span>
            <Reward drops={step.reward} />
            {step.champion && <ChampionReward id={step.champion} />}
            {step.artifact && <ArtifactReward id={step.artifact} />}
          </div>
          <p className="dim">
            Chapter {roman(PATH.indexOf(chapter) + 1)}, {chapter.name}: step {chapter.steps.indexOf(step) + 1} of {chapter.steps.length}.
          </p>
          {ready ? <p className="accent-text">Done: click to claim the reward.</p> : canOpen && <p className="dim">Click to see the whole chapter in Quests.</p>}
        </>
      }
    >
      <div
        className={`goal fx-goal_ash ${ready ? 'is-ready' : ''} ${ready || canOpen ? 'is-link' : ''}`}
        data-tut="path-tracker"
        onMouseEnter={() => (ready || canOpen) && audio.ui('hover')}
        onClick={(e) => {
          if (ready) return claimPathStep(e.currentTarget);
          if (!canOpen) return;
          audio.ui('click');
          openQuests('path');
        }}
      >
        <div className="goal-end fx-goal_ember">
          <span>{ready ? 'Claim' : 'Next'}</span>
        </div>
        <div className="goal-body">
          <div className="goal-name">{step.name}</div>
          <div className="goal-line">
            {ready ? (
              <span className="goal-done">Done! Reward</span>
            ) : (
              <>
                <span className="goal-bar">
                  <i style={{ width: `${Math.min(1, value / step.goal.target) * 100}%` }} />
                </span>
                <span className="num">
                  {fmt(Math.min(value, step.goal.target))}/{fmt(step.goal.target)}
                </span>
              </>
            )}
            {pay.slice(0, 1).map(([id, n]) => (
              <span key={id} className="goal-pay">
                <Icon name={CURRENCIES[id].icon} scale={2} />
                <span className="num">{fmt(n)}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </Tip>
  );
}
