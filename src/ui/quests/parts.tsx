import type { ReactNode } from 'react';
import type { Drops } from '@/data/currencies';
import { addDrops } from '@/data/economy';
import { QUEST_SETS, questReady, type Period } from '@/engine/quests';
import { fmt } from '@/game/format';
import { accountOf, useGame } from '@/game/store';
import { refuse } from '../heroes/parts';
import { Bar, Button, Icon } from '../kit';
import { Reward, rewardFeedback } from '../rewards';
import { openModal } from '../uiStore';

/** Progress toward a target: a thin bar and "value / target". */
export function GoalBar({ value, target, done = false }: { value: number; target: number; done?: boolean }) {
  const shown = done ? target : Math.min(value, target);
  const ready = !done && value >= target;
  return (
    <div className={`qz-goal ${done ? 'is-done' : ready ? 'is-ready' : ''}`}>
      <Bar value={target > 0 ? shown / target : 1} color={done ? 'var(--panel3)' : ready ? 'var(--ember3)' : 'var(--accent2)'} height={12} />
      <span className="qz-goal-num">
        {fmt(shown)} / {fmt(target)}
      </span>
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
}) {
  const ready = !claimed && value >= target;
  return (
    <div className={`qz-row ${claimed ? 'is-done' : ready ? 'is-ready' : ''}`}>
      <div className="qz-row-main">
        <div className="qz-row-name">
          {name}
          {note && <span className="qz-row-note">{note}</span>}
        </div>
        <GoalBar value={value} target={target} done={claimed} />
      </div>
      <div className="qz-row-reward">
        <Reward drops={reward} />
        {extra}
      </div>
      <div className="qz-row-act">
        {claimed ? (
          <span className="qz-claimed">
            <Icon name="check" scale={2} /> Claimed
          </span>
        ) : ready ? (
          <Button silent className="hz-go" onClick={(e) => onClaim(e.currentTarget)}>
            Claim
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
