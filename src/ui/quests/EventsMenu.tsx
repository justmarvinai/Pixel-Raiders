import { useEffect } from 'react';
import { CURRENCIES } from '@/data/currencies';
import { EVENTS, type EventDef } from '@/data/events';
import type { RuleMods } from '@/data/rules';
import { SHARDS } from '@/data/summon';
import { dayStart, eventAt, eventSchedule, type Clock, type EventSlot } from '@/engine/calendar';
import { accountEvent, eventPoints } from '@/engine/quests';
import { fmt, fmtUntil } from '@/game/format';
import { useGame } from '@/game/store';
import { t, tn } from '@/game/text';
import { refuse, useAccount } from '../heroes/parts';
import { RARITY_INFO, RARITY_ORDER } from '../heroes/text';
import { Button, Icon } from '../kit';
import { MenuScreen } from '../menu/Menu';
import { Reward, rewardFeedback, useClock } from '../rewards';
import { T } from '../text';
import { Tip } from '../tooltip';

/** What an event changes about the rules, in words, with an icon each. */
export function modLines(mods: Partial<RuleMods> | undefined): { icon: string; text: string }[] {
  const out: { icon: string; text: string }[] = [];
  if (!mods) return out;
  if (mods.gold && mods.gold !== 1) out.push({ icon: 'gold', text: t('Gold from waves and enemies ×{mult}', { mult: mods.gold }) });
  if (mods.summon) {
    const shard = SHARDS[mods.summon.shard];
    const top = RARITY_ORDER.find((r) => (shard.rates[r] ?? 0) > 0) ?? 'legendary';
    out.push({ icon: CURRENCIES[shard.currency].icon, text: t('{shards} call a {rarity} ×{mult} as often', { shards: t(CURRENCIES[shard.currency].plural), rarity: RARITY_INFO[top].name, mult: mods.summon.mult }) });
  }
  if (mods.upgradeGold && mods.upgradeGold !== 1) out.push({ icon: 'slot_weapon', text: t('Gear upgrades cost {pct}% less gold', { pct: Math.round((1 - mods.upgradeGold) * 100) }) });
  if (mods.gearRolls && mods.gearRolls !== 1) out.push({ icon: 'menu_inventory', text: t('Waves drop gear ×{mult}', { mult: mods.gearRolls }) });
  return out;
}

const dateOf = (slot: EventSlot, clock: Clock) => new Date(dayStart(slot.start, clock.offset)).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

function claimTrack(el: HTMLElement) {
  const out = useGame.getState().claimEvent();
  if (Object.keys(out).length === 0) return refuse(el);
  rewardFeedback(el, out, 'chest');
}

/**
 * Events: the one running now (what it changes, how points come, the reward
 * track) and the calendar of the next ones. A fixed four-week rotation on the
 * local calendar, no server.
 */
export function EventsMenu() {
  const acc = useAccount();
  const clock = useClock();
  const slot = eventAt(clock.day);

  // The event of the day starts for the account as soon as the menu opens, and on time while it is open.
  useEffect(() => {
    useGame.getState().tick(clock);
  }, [clock.day]); // eslint-disable-line react-hooks/exhaustive-deps

  const def: EventDef = accountEvent(acc) ?? slot.def;
  const points = accountEvent(acc) ? eventPoints(acc) : 0;
  const claimed = acc.quests.event.claimed;
  const reached = def.track.filter((t) => points >= t.points).length;
  const ready = Math.max(0, reached - claimed);
  const mods = modLines(def.mods);
  const next = eventSchedule(clock.day, 4).slice(1);

  return (
    <MenuScreen id="events" title={t('Events')} tone="festival">
      <div className="mn-page ev-page">
        <section className="ev-now mn-pane" data-tut="ev-now">
          <Icon name={def.icon} scale={6} className="ev-now-art" />
          <div className="ev-now-text">
            <div className="mn-label">
              <T text="Running now · ends in {time}" values={{ time: <b>{fmtUntil(dayStart(slot.end, clock.offset) - clock.now)}</b> }} />
            </div>
            <div className="ev-now-name">{t(def.name)}</div>
            <p>{t(def.desc)}</p>
            {mods.length > 0 && (
              <div className="ev-mods">
                {mods.map((m) => (
                  <span key={m.text} className="ev-mod">
                    <Icon name={m.icon} scale={2} />
                    {m.text}
                  </span>
                ))}
              </div>
            )}
          </div>
          <Tip
            tip={
              <>
                <b>{t('Event points')}</b>
                <p>{t(def.pointsText)}</p>
                <p className="dim">{t('Only what you do while the event runs counts. Rewards you reach but do not claim are paid out when it ends.')}</p>
              </>
            }
          >
            <div className="ev-points">
              <div className="mn-label">{t('Your points')}</div>
              <div className="ev-points-num">{fmt(points)}</div>
              <p>{t(def.pointsText)}</p>
            </div>
          </Tip>
        </section>

        <section className="ev-track mn-pane" data-tut="ev-track">
          <div className="ev-track-head">
            <span className="mn-label">{t('Reward track')}</span>
            <span className="mn-gap" />
            {ready > 0 ? (
              <Button silent className="hz-go" onClick={(e) => claimTrack(e.currentTarget)}>
                {tn(ready, 'Claim {n} reward', 'Claim {n} rewards')}
              </Button>
            ) : (
              <span className="ev-track-note">{claimed >= def.track.length ? t('Every reward claimed. Well raided!') : t('{n} points to the next reward', { n: fmt(def.track[reached]?.points - points) })}</span>
            )}
          </div>
          <div className="ev-nodes">
            {def.track.map((t, i) => {
              const prev = i === 0 ? 0 : def.track[i - 1].points;
              const fill = Math.max(0, Math.min(1, (points - prev) / (t.points - prev)));
              const state = i < claimed ? 'is-done' : points >= t.points ? 'is-ready' : '';
              return (
                <div key={t.points} className={`ev-node ${state}`}>
                  <Reward drops={t.reward} className="ev-node-reward" />
                  <div className="ev-node-line">
                    <span className="ev-seg">
                      <i style={{ width: `${fill * 100}%` }} />
                    </span>
                    <span className="ev-node-mark">{i < claimed ? <Icon name="check" scale={2} /> : i + 1}</span>
                  </div>
                  <div className="ev-node-points">{fmt(t.points)}</div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="ev-next mn-pane">
          <div className="mn-label">{t('Coming up')}</div>
          <div className="ev-next-list">
            {next.map((s) => {
              const e = EVENTS[s.def.id];
              const lines = modLines(e.mods);
              return (
                <Tip
                  key={s.key}
                  block
                  tip={
                    <>
                      <b>{t(e.name)}</b>
                      <p>{t(e.desc)}</p>
                      <p className="dim">{t(e.pointsText)}</p>
                    </>
                  }
                >
                  <div className="ev-next-item">
                    <Icon name={e.icon} scale={3} />
                    <div className="ev-next-text">
                      <div className="ev-next-name">{t(e.name)}</div>
                      <div className="ev-next-when">{t('{date} · {days} days · in {time}', { date: dateOf(s, clock), days: s.end - s.start, time: fmtUntil(dayStart(s.start, clock.offset) - clock.now) })}</div>
                      <div className="ev-next-mods">{lines.length ? lines.map((l) => l.text).join(' · ') : t('Points and rewards only')}</div>
                    </div>
                  </div>
                </Tip>
              );
            })}
          </div>
        </section>
      </div>
    </MenuScreen>
  );
}
