import type { ReactNode } from 'react';
import type { Drops } from '@/data/currencies';
import { addDrops } from '@/data/economy';
import type { MeasureId } from '@/data/quests';
import { QUEST_SETS, questReady, type Period } from '@/engine/quests';
import { fmt } from '@/game/format';
import { accountOf, useGame } from '@/game/store';
import { t } from '@/game/text';
import { refuse } from '../heroes/parts';
import { Bar, Button, Icon } from '../kit';
import { Reward, rewardFeedback } from '../rewards';
import { openModal } from '../uiStore';

/** How a goal's numbers read: play time in minutes or hours, everything else as a count. */
function goalText(measure: MeasureId | undefined, value: number, target: number): string {
  if (measure !== 'playSeconds') return `${fmt(value)} / ${fmt(target)}`;
  const hours = target >= 3600;
  const unit = hours ? 3600 : 60;
  const values = { value: fmt(Math.floor(value / unit)), target: fmt(target / unit) };
  return hours ? t('{value} / {target} h', values) : t('{value} / {target} min', values);
}

/** Progress toward a target: a thin bar and "value / target". */
export function GoalBar({ value, target, done = false, measure }: { value: number; target: number; done?: boolean; measure?: MeasureId }) {
  const shown = done ? target : Math.min(value, target);
  const ready = !done && value >= target;
  return (
    <div className={`qz-goal ${done ? 'is-done' : ready ? 'is-ready' : ''}`}>
      <Bar value={target > 0 ? shown / target : 1} color={done ? 'var(--panel3)' : ready ? 'var(--ember3)' : 'var(--accent2)'} height={12} />
      <span className="qz-goal-num">{goalText(measure, shown, target)}</span>
    </div>
  );
}

/**
 * One goal in a list (a quest, a challenge tier): what to do, how far it is,
 * what it pays, and Claim once it is reached. Only a reached goal shows a button.
 */
export function GoalRow({
  name,
  value,
  target,
  reward,
  claimed,
  onClaim,
  extra,
  note,
  measure,
}: {
  name: string;
  value: number;
  target: number;
  reward: Drops;
  claimed: boolean;
  onClaim: (el: HTMLElement) => void;
  extra?: ReactNode;
  /** A small line after the name (what else counts). */
  note?: string;
  /** What the goal counts, for how its numbers read. */
  measure?: MeasureId;
}) {
  const ready = !claimed && value >= target;
  return (
    <div className={`qz-row ${claimed ? 'is-done' : ready ? 'is-ready' : ''}`}>
      <div className="qz-row-main">
        <div className="qz-row-name">
          {name}
          {note && <span className="qz-row-note">{note}</span>}
        </div>
        <GoalBar value={value} target={target} done={claimed} measure={measure} />
      </div>
      <div className="qz-row-reward">
        <Reward drops={reward} />
        {extra}
      </div>
      <div className="qz-row-act">
        {claimed ? (
          <span className="qz-claimed">
            <Icon name="check" scale={2} /> {t('Claimed')}
          </span>
        ) : ready ? (
          <Button silent className="hz-go" onClick={(e) => onClaim(e.currentTarget)}>
            {t('Claim')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

/** Claim the current Path of the Raider step; a champion who joins gets a reveal. */
export function claimPathStep(el: HTMLElement) {
  const res = useGame.getState().claimPath();
  if (!res) return refuse(el);
  rewardFeedback(el, res.reward, 'chest');
  if (res.joined) openModal({ kind: 'joined', id: res.joined.id, soulfire: res.joined.soulfire });
  if (res.artifact) openModal({ kind: 'artifactGift', itemId: res.artifact.id });
}

export function claimQuest(el: HTMLElement, period: Period, id: string) {
  const out = useGame.getState().claimQuest(period, id);
  if (!out) return refuse(el);
  rewardFeedback(el, out);
}

export function claimChest(el: HTMLElement, period: Period) {
  const out = useGame.getState().claimChest(period);
  if (!out) return refuse(el);
  rewardFeedback(el, out, 'chest');
}

/** Claim every quest of a day or week that is ready (the chest stays a click of its own). */
export function claimAllQuests(el: HTMLElement, period: Period) {
  const g = useGame.getState();
  const acc = accountOf(g);
  const out: Drops = {};
  for (const q of QUEST_SETS[period].quests) {
    if (!questReady(acc, period, q)) continue;
    const r = g.claimQuest(period, q.id);
    if (r) addDrops(out, r);
  }
  if (Object.keys(out).length === 0) return refuse(el);
  rewardFeedback(el, out);
}
