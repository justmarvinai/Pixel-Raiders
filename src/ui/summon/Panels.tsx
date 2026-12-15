import { useState } from 'react';
import { audio } from '@/audio/audio';
import { CHAMPIONS } from '@/data/champions';
import { CURRENCIES, type CurrencyId } from '@/data/currencies';
import { EVENT_SHARDS, SHARDS, SHARD_ORDER, SUMMON, type ShardId } from '@/data/summon';
import type { Rarity } from '@/data/types';
import { fmt } from '@/game/format';
import { useGame } from '@/game/store';
import { t, tn } from '@/game/text';
import { Purse } from '../heroes/parts';
import { RARITY_INFO } from '../heroes/text';
import { Button, Icon } from '../kit';
import { T } from '../text';
import { Tip } from '../tooltip';
import { ShardArt } from './art';
import { RARITY_RANK } from './ritual';

/** Rarities a shard can call, best first. */
const offered = (id: ShardId) => (Object.keys(SHARDS[id].rates) as Rarity[]).sort((a, b) => RARITY_RANK.indexOf(b) - RARITY_RANK.indexOf(a));

/** A gift shard: broken one at a time, gone once used. */
export const isGift = (id: ShardId) => EVENT_SHARDS.includes(id);

type Held = Partial<Record<CurrencyId, number>>;

/** The shards on the list: gift shards while the player holds one, then the Gate's own. */
export const listedShards = (held: Held): ShardId[] => [...EVENT_SHARDS.filter((id) => (held[SHARDS[id].currency] ?? 0) > 0), ...SHARD_ORDER];

/** The shard picked when the Gate opens: the first on the list the player holds. */
export const firstShard = (held: Held): ShardId => listedShards(held).find((id) => (held[SHARDS[id].currency] ?? 0) > 0) ?? SHARD_ORDER[0];

/** The shards with what the player holds of each; a gift shard comes first, marked. */
export function ShardList({ selected, onSelect }: { selected: ShardId; onSelect: (id: ShardId) => void }) {
  const currencies = useGame((s) => s.currencies);
  return (
    <aside className="sm-side-panel sm-shards f-panel">
      <div className="sm-panel-title">{t('Shards')}</div>
      {listedShards(currencies).map((id) => {
        const def = SHARDS[id];
        const have = currencies[def.currency] ?? 0;
        const top = offered(id)[0];
        const gift = isGift(id);
        return (
          <Tip
            key={id}
            block
            tip={
              <>
                <b style={{ color: def.color }}>{t(def.name)}</b>
                <p>{t(CURRENCIES[def.currency].desc)}</p>
              </>
            }
          >
            <button
              type="button"
              className={`sm-shard-row ${gift ? 'is-gift' : ''} ${id === selected ? 'is-selected' : ''} ${have > 0 ? '' : 'is-empty'}`}
              style={{ ['--shard' as string]: def.color }}
              onMouseEnter={() => audio.ui('hover')}
              onClick={() => {
                audio.ui('click');
                onSelect(id);
              }}
            >
              <ShardArt id={id} zoom={2} />
              <span className="sm-shard-text">
                <span className="sm-shard-name">{t(def.name)}</span>
                <span className={`sm-shard-best rar-${top}`}>{gift ? t('Guaranteed {rarity}', { rarity: RARITY_INFO[top].name }) : `${RARITY_INFO[top].name} ${def.rates[top]}%`}</span>
              </span>
              <span className="sm-shard-count">{fmt(have)}</span>
              {gift && <span className="sm-shard-gift">{t('Gift')}</span>}
            </button>
          </Tip>
        );
      })}
    </aside>
  );
}

/** Chances, pity and what happens to duplicates for the selected shard. All numbers come from data. */
export function RatesPanel({ shard }: { shard: ShardId }) {
  const def = SHARDS[shard];
  const count = useGame((s) => s.pity[shard] ?? 0);
  const heroes = useGame((s) => s.heroes);
  const list = offered(shard);
  const left = def.pity ? Math.max(1, def.pity.after - count) : 0;
  return (
    <aside className="sm-side-panel sm-rates f-panel">
      <div className="sm-panel-title" style={{ color: def.color }}>
        {t(def.name)}
      </div>
      <p className="sm-rates-desc">{t(CURRENCIES[def.currency].desc)}</p>
      <div className="sm-rates-head">{t('Chances')}</div>
      {list.map((r) => (
        <Tip
          key={r}
          block
          tip={
            <>
              <b className={`rar-${r}`}>{RARITY_INFO[r].name}</b>
              <p>{RARITY_INFO[r].kit}</p>
              <p className="dim">
                {t('A duplicate becomes {amount} {currency}.', { amount: SUMMON.duplicateSoulfire[r], currency: t(CURRENCIES.soulfire.name) })}
              </p>
            </>
          }
        >
          <div className={`sm-rate r-${r}`}>
            <span className="sm-rate-name">{RARITY_INFO[r].name}</span>
            <span className="sm-rate-bar">
              <i style={{ width: `${def.rates[r]}%` }} />
            </span>
            <span className="sm-rate-pct">{def.rates[r]}%</span>
          </div>
        </Tip>
      ))}
      {def.pity && (
        <Tip
          block
          tip={
            <>
              <b>{t('Bad-luck protection')}</b>
              <p>
                {tn(
                  def.pity.after - 1,
                  '{n} summon with this shard without a {rarity} champion guarantee one on the next. The count starts again whenever a {rarity} answers.',
                  '{n} summons with this shard without a {rarity} champion guarantee one on the next. The count starts again whenever a {rarity} answers.',
                  { rarity: RARITY_INFO[def.pity.rarity].name },
                )}
              </p>
              <p className="dim">
                {t('{count} of {total} so far.', { count, total: def.pity.after })}
              </p>
            </>
          }
        >
          <div className="sm-pity">
            <span>
              <T text="Guaranteed {rarity} within {summons}" values={{ rarity: <b className={`rar-${def.pity.rarity}`}>{RARITY_INFO[def.pity.rarity].name}</b>, summons: tn(left, '{n} summon', '{n} summons') }} />
            </span>
            <span className={`sm-pity-bar r-${def.pity.rarity}`}>
              <i style={{ width: `${(count / def.pity.after) * 100}%` }} />
            </span>
          </div>
        </Tip>
      )}
      <div className="sm-rates-head">{t('Who can answer')}</div>
      {list.map((r) => {
        const pool = CHAMPIONS.filter((c) => c.rarity === r && !c.questOnly);
        const owned = pool.filter((c) => heroes[c.id]).length;
        return (
          <div key={r} className={`sm-pool r-${r}`}>
            <span className="sm-rate-name">{RARITY_INFO[r].name}</span>
            <span className="sm-pool-count">
              {t('{owned} / {total} owned', { owned, total: pool.length })}
            </span>
          </div>
        );
      })}
      <div className="sm-dupes">
        <Tip
          tip={
            <>
              <b>{t('Duplicates')}</b>
              <p>{t('A champion you already own does not join twice. The Gate pays {currency} instead, used to awaken champions.', { currency: t(CURRENCIES.soulfire.name) })}</p>
              <div className="sm-dupe-list">
                {[...RARITY_RANK].reverse().map((r) => (
                  <span key={r}>
                    <b className={`rar-${r}`}>{RARITY_INFO[r].name}</b>
                    <span>
                      <Icon name={CURRENCIES.soulfire.icon} scale={2} /> {SUMMON.duplicateSoulfire[r]}
                    </span>
                  </span>
                ))}
              </div>
            </>
          }
        >
          <span className="sm-dupes-info">
            <Icon name="info" scale={2} />
            {t('Duplicates become Soulfire')}
          </span>
        </Tip>
        <Purse id="soulfire" />
      </div>
    </aside>
  );
}

/**
 * The summon buttons: one and ten, or a single one for a gift shard. A press
 * with no shards is refused with a reason instead of being dead.
 */
export function SummonBar({ shard, onSummon }: { shard: ShardId; onSummon: (count: number) => void }) {
  const def = SHARDS[shard];
  const have = useGame((s) => s.currencies[def.currency] ?? 0);
  const gift = isGift(shard);
  const [refused, setRefused] = useState(0);
  const multi = Math.max(1, Math.min(SUMMON.multi, have));
  const none = have < 1;
  const press = (count: number) => {
    if (none) {
      audio.ui('error');
      setRefused((n) => n + 1);
      return;
    }
    onSummon(count);
  };
  const tip = (count: number) =>
    none ? (
      <>
        <b>{t('No {shards}', { shards: t(CURRENCIES[def.currency].plural) })}</b>
        <p>{t('Elite waves, bosses and commander levels bring shards.')}</p>
      </>
    ) : (
      <>
        <b>
          {tn(count, 'Summon one champion', 'Summon {n} champions')}
        </b>
        <p>
          {t('Breaks {n} {shard}. You hold {have}.', { n: count, shard: t(count === 1 ? def.name : CURRENCIES[def.currency].plural), have: fmt(have) })}
        </p>
      </>
    );
  return (
    <div key={refused} className={`sm-bar ${refused ? 'is-refused' : ''}`}>
      {gift ? (
        <Tip tip={tip(1)}>
          <Button large silent className={`sm-go sm-go-gift ${none ? 'is-off' : ''}`} data-tut="summon-go" onClick={() => press(1)}>
            <span className="sm-go-text">{t('Summon a {rarity}', { rarity: RARITY_INFO[offered(shard)[0]].name })}</span>
            <span className="sm-go-cost">
              <Icon name={CURRENCIES[def.currency].icon} scale={2} />1
            </span>
          </Button>
        </Tip>
      ) : (
        <>
          <Tip tip={tip(1)}>
            <Button kind="iron" large silent className={`sm-go ${none ? 'is-off' : ''}`} onClick={() => press(1)}>
              <span className="sm-go-text">{t('Summon x{n}', { n: 1 })}</span>
              <span className="sm-go-cost">
                <Icon name={CURRENCIES[def.currency].icon} scale={2} />1
              </span>
            </Button>
          </Tip>
          <Tip tip={tip(multi)}>
            <Button large silent className={`sm-go sm-go-multi ${none ? 'is-off' : ''}`} data-tut="summon-go" onClick={() => press(multi)}>
              <span className="sm-go-text">{t('Summon x{n}', { n: none ? SUMMON.multi : multi })}</span>
              <span className="sm-go-cost">
                <Icon name={CURRENCIES[def.currency].icon} scale={2} />
                {none ? SUMMON.multi : multi}
              </span>
            </Button>
          </Tip>
        </>
      )}
    </div>
  );
}
