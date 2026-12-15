import { useLayoutEffect, useRef, useState } from 'react';
import { audio } from '@/audio/audio';
import type { Drops } from '@/data/currencies';
import { addDrops } from '@/data/economy';
import { CHALLENGES, type ChallengeTier } from '@/data/quests';
import { challengeClaimed, challengeReady, measure } from '@/engine/quests';
import { accountOf, useGame } from '@/game/store';
import { t } from '@/game/text';
import { refuse, useAccount } from '../heroes/parts';
import { Button, Icon } from '../kit';
import { MenuScreen } from '../menu/Menu';
import { rewardFeedback } from '../rewards';
import { GoalRow } from './parts';

function claimTier(el: HTMLElement, id: string) {
  const out = useGame.getState().claimChallenge(id);
  if (!out) return refuse(el);
  rewardFeedback(el, out);
}

/** Claim every reached tier of a chapter. */
function claimAll(el: HTMLElement, tiers: ChallengeTier[]) {
  const g = useGame.getState();
  const acc = accountOf(g);
  const out: Drops = {};
  for (const t of tiers) {
    if (!challengeReady(acc, t)) continue;
    const r = g.claimChallenge(t.id);
    if (r) addDrops(out, r);
  }
  if (Object.keys(out).length === 0) return refuse(el);
  rewardFeedback(el, out, 'chest');
}

/**
 * Challenges: long-term goals in six chapters. The chapters are on the left with
 * how far each is; the open chapter lists its tiers, the next one in view.
 */
export function ChallengesMenu() {
  const acc = useAccount();
  const [open, setOpen] = useState(() => (CHALLENGES.find((c) => c.tiers.some((t) => challengeReady(acc, t))) ?? CHALLENGES[0]).id);
  const chapter = CHALLENGES.find((c) => c.id === open) ?? CHALLENGES[0];
  const ready = chapter.tiers.filter((t) => challengeReady(acc, t)).length;
  const list = useRef<HTMLDivElement>(null);

  // Open a chapter at its first tier still to claim.
  useLayoutEffect(() => {
    const el = list.current;
    const row = el?.querySelector<HTMLElement>('.qz-row:not(.is-done)');
    if (el) el.scrollTop = row ? Math.max(0, row.offsetTop - el.offsetTop - 12) : 0;
  }, [open]);

  return (
    <MenuScreen id="challenges" title={t('Challenges')} tone="road">
      <div className="mn-page cz-page">
        <nav className="cz-chapters" data-tut="cz-chapters">
          {CHALLENGES.map((c) => {
            const done = c.tiers.filter((t) => challengeClaimed(acc, t.id)).length;
            const n = c.tiers.filter((t) => challengeReady(acc, t)).length;
            return (
              <button
                key={c.id}
                type="button"
                className={`cz-chapter ${c.id === open ? 'is-on' : ''} ${done === c.tiers.length ? 'is-complete' : ''}`}
                onMouseEnter={() => audio.ui('hover')}
                onClick={() => {
                  audio.ui('click');
                  setOpen(c.id);
                }}
              >
                <span className="cz-chapter-icon">
                  <Icon name={c.icon} scale={3} />
                </span>
                <span className="cz-chapter-text">
                  <span className="cz-chapter-name">{t(c.name)}</span>
                  <span className="cz-chapter-count">
                    {done} / {c.tiers.length}
                  </span>
                </span>
                {n > 0 && <span className="qz-dot">{n}</span>}
              </button>
            );
          })}
        </nav>
        <section className="cz-tiers mn-pane" data-tut="cz-tiers">
          <header className="cz-head">
            <span className="cz-head-icon">
              <Icon name={chapter.icon} scale={4} />
            </span>
            <div className="cz-head-text">
              <div className="cz-head-name">{t(chapter.name)}</div>
              <p>{t(chapter.desc)}</p>
              <p className="dim">{t(chapter.hint)}</p>
            </div>
            {ready > 1 && (
              <Button silent onClick={(e) => claimAll(e.currentTarget, chapter.tiers)}>
                {t('Claim all ({n})', { n: ready })}
              </Button>
            )}
          </header>
          <div className="qz-list cz-list" ref={list}>
            {chapter.tiers.map((tier) => (
              <GoalRow key={tier.id} name={t(tier.name)} measure={tier.goal.measure} value={measure(acc, tier.goal.measure)} target={tier.goal.target} reward={tier.reward} claimed={challengeClaimed(acc, tier.id)} onClaim={(el) => claimTier(el, tier.id)} />
            ))}
          </div>
        </section>
      </div>
    </MenuScreen>
  );
}
