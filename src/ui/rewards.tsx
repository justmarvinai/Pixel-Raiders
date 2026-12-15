import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { audio } from '@/audio/audio';
import { CHAMPION_BY_ID } from '@/data/champions';
import { CURRENCIES, type CurrencyId, type Drops } from '@/data/currencies';
import { REWARD_SFX } from '@/data/fx';
import type { Clock } from '@/engine/calendar';
import { clockNow } from '@/game/clock';
import { fmt } from '@/game/format';
import { t } from '@/game/text';
import { RARITY_INFO } from './heroes/text';
import { ChampionSprite, Icon } from './kit';
import { STAGE } from './stage';
import { Tip } from './tooltip';

/**
 * What quests, challenges, the Path, events and the Merchant pay or sell: a row
 * of currencies, each explained on hover, and the feedback when a reward is
 * claimed (a sound, and the rewards rising from the button).
 */

export function CurrencyTip({ id, note }: { id: CurrencyId; note?: string }) {
  const c = CURRENCIES[id];
  return (
    <>
      <b>{t(c.name)}</b>
      <p>{t(c.desc)}</p>
      {note && <p className="dim">{note}</p>}
    </>
  );
}

/** A row of rewards. `big` for the one reward a card is about. */
export function Reward({ drops, big = false, className = '' }: { drops: Drops; big?: boolean; className?: string }) {
  const entries = (Object.entries(drops) as [CurrencyId, number][]).filter(([, n]) => n > 0);
  return (
    <span className={`rw ${big ? 'is-big' : ''} ${className}`}>
      {entries.map(([id, n]) => (
        <Tip key={id} tip={<CurrencyTip id={id} />}>
          <span className="rw-item">
            <Icon name={CURRENCIES[id].icon} scale={big ? 3 : 2} />
            <span>{fmt(n)}</span>
          </span>
        </Tip>
      ))}
    </span>
  );
}

/** A champion who comes with a reward, as a small portrait and a name. */
export function ChampionReward({ id }: { id: string }) {
  const def = CHAMPION_BY_ID[id];
  if (!def) return null;
  return (
    <Tip
      tip={
        <>
          <b className={`rar-${def.rarity}`}>
            {t(def.name)}, {t(def.title)}
          </b>
          <p className="dim">{t('{rarity} champion', { rarity: RARITY_INFO[def.rarity].name })}</p>
          <p>{t('Joins your banner. No shard calls {name}: the Path of the Raider is the only way.', { name: t(def.name) })}</p>
        </>
      }
    >
      <span className={`rw-champ rar-${def.rarity}`}>
        <ChampionSprite def={def} dir="south" scale={1} />
        <span>{t(def.name)}</span>
      </span>
    </Tip>
  );
}

// ------------------------------------------------------------------ the clock

/** The clock, updated every second while the component is on screen (for countdowns). */
export function useClock(): Clock {
  const [clock, setClock] = useState(() => clockNow());
  useEffect(() => {
    const timer = setInterval(() => setClock(clockNow()), 1000);
    return () => clearInterval(timer);
  }, []);
  return clock;
}

// ------------------------------------------------------------------ feedback

interface Pop {
  key: number;
  x: number;
  y: number;
  drops: Drops;
  /** Lines of text with an icon, for what is not a currency (a Skill Tree bonus). */
  lines?: { icon: string; text: string }[];
}
let popKey = 0;
const usePops = create<{ pops: Pop[] }>()(() => ({ pops: [] }));

/** Show rewards (or lines of text) rising from an element (positions are in stage pixels). */
export function popRewards(el: HTMLElement, drops: Drops, lines?: Pop['lines']) {
  const stage = document.getElementById('stage')?.getBoundingClientRect();
  if (!stage || (Object.keys(drops).length === 0 && !lines?.length)) return;
  const k = stage.width / STAGE.w;
  const r = el.getBoundingClientRect();
  const pop = { key: ++popKey, x: (r.left + r.width / 2 - stage.left) / k, y: (r.top - stage.top) / k, drops, lines };
  usePops.setState((s) => ({ pops: [...s.pops.slice(-5), pop] }));
}

/** The layer the rewards rise on, above every menu and panel. */
export function RewardPops() {
  const pops = usePops((s) => s.pops);
  return (
    <div className="rw-pops">
      {pops.map((p) => (
        <div
          key={p.key}
          className="rw-pop"
          style={{ left: p.x, top: p.y }}
          onAnimationEnd={(e) => e.target === e.currentTarget && usePops.setState((s) => ({ pops: s.pops.filter((x) => x.key !== p.key) }))}
        >
          {(Object.entries(p.drops) as [CurrencyId, number][]).map(([id, n], i) => (
            <span key={id} className="rw-pop-line" style={{ animationDelay: `${i * 0.12}s` }}>
              <Icon name={CURRENCIES[id].icon} scale={3} />+{fmt(n)}
            </span>
          ))}
          {p.lines?.map((l, i) => (
            <span key={`l${i}`} className="rw-pop-line is-text" style={{ animationDelay: `${i * 0.12}s` }}>
              <Icon name={l.icon} scale={2} />
              {l.text}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

export type RewardKind = 'claim' | 'chest' | 'buy' | 'camp';

/** A claim or purchase went through: its sound, a flash on the button and the rewards rising from it. */
export function rewardFeedback(el: HTMLElement | null, drops: Drops, kind: RewardKind = 'claim') {
  if (kind === 'chest') {
    audio.sfx(REWARD_SFX.chest, { volume: 0.8 });
    audio.ui('levelUp', 0.6);
  } else if (kind === 'buy') {
    audio.sfx(REWARD_SFX.buy, { volume: 0.7 });
    audio.ui('coin');
  } else if (kind === 'camp') {
    audio.sfx(REWARD_SFX.camp, { volume: 0.8 });
    audio.ui('levelUp', 0.6);
  } else audio.ui('coin');
  if (!el) return;
  el.animate([{ filter: 'brightness(1.8)' }, { filter: 'none' }], { duration: 300, easing: 'steps(3)' });
  popRewards(el, drops);
}
