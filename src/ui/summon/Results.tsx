import { AFFINITIES } from '@/data/affinities';
import { BASE_STARS } from '@/data/balance';
import { CHAMPION_BY_ID } from '@/data/champions';
import { CURRENCIES } from '@/data/currencies';
import { SHARDS, type ShardId } from '@/data/summon';
import type { SummonResult } from '@/engine/account';
import { fmt } from '@/game/format';
import { useGame } from '@/game/store';
import { t, tn } from '@/game/text';
import { plateUrl } from '../heroes/parts';
import { RARITY_INFO, ROLE_INFO } from '../heroes/text';
import { AffinityIcon, AffinityTip, Button, ChampionSprite, Icon, Stars } from '../kit';
import { T } from '../text';
import { Tip } from '../tooltip';
import { ShardArt, Strip, frameSize } from './art';

function Outcome({ result }: { result: SummonResult }) {
  return result.isNew ? (
    <span className="sm-new">{t('New')}</span>
  ) : (
    <Tip
      tip={
        <>
          <b>{t('Duplicate')}</b>
          <p>{t('You already own this champion, so the Gate paid {currency} instead.', { currency: t(CURRENCIES.soulfire.name) })}</p>
        </>
      }
    >
      <span className="sm-dupe">
        <Icon name={CURRENCIES.soulfire.icon} scale={2} />+{result.soulfire}
      </span>
    </Tip>
  );
}

const BURST = frameSize('burst');

/** The big card of a single summon: the champion steps out of the light. */
export function RevealCard({ result }: { result: SummonResult }) {
  const def = CHAMPION_BY_ID[result.id];
  if (!def) return null;
  const a = AFFINITIES[def.affinity];
  return (
    <div className={`sm-reveal r-${def.rarity}`}>
      <div className="sm-reveal-rays" />
      <div className={`sm-reveal-card f-card_${def.rarity}`}>
        <div className="sm-reveal-rarity">{RARITY_INFO[def.rarity].name}</div>
        <div className="sm-reveal-art" style={{ backgroundImage: `url(${plateUrl(def.rarity)})` }}>
          <ChampionSprite def={def} scale={8} />
          <div className="sm-reveal-burst">
            <Strip name="burst" at={{ x: BURST.w / 2, y: BURST.h / 2 }} mode="once" />
          </div>
        </div>
        <div className="sm-reveal-name">{t(def.name)}</div>
        <div className="sm-reveal-title">{t(def.title)}</div>
        <div className="sm-reveal-stars">
          <Stars count={BASE_STARS[def.rarity]} scale={3} />
        </div>
        <div className="sm-reveal-tags">
          <Tip tip={<AffinityTip affinity={def.affinity} />}>
            <span className="sm-tag">
              <AffinityIcon affinity={def.affinity} scale={2} />
              <span style={{ color: a.color }}>{t(a.name)}</span>
            </span>
          </Tip>
          <Tip
            tip={
              <>
                <b>{ROLE_INFO[def.role].name}</b>
                <p>{ROLE_INFO[def.role].desc}</p>
              </>
            }
          >
            <span className="sm-tag">
              <Icon name={`role_${def.role}`} scale={2} />
              {ROLE_INFO[def.role].name}
            </span>
          </Tip>
        </div>
        <div className="sm-reveal-kit">{RARITY_INFO[def.rarity].kit}</div>
        <div className="sm-reveal-outcome">
          {result.isNew ? (
            <span className="sm-new is-big">{t('New champion')}</span>
          ) : (
            <span className="sm-dupe is-big">
              <T text="Duplicate: {icon}+{amount} {currency}" values={{ icon: <Icon name={CURRENCIES.soulfire.icon} scale={2} />, amount: result.soulfire, currency: t(CURRENCIES.soulfire.name) }} />
            </span>
          )}
          {result.pity && <span className="sm-pity-note">{t('Guaranteed by bad-luck protection')}</span>}
        </div>
      </div>
    </div>
  );
}

function BoardCard({ result, shard, shown }: { result: SummonResult; shard: ShardId; shown: boolean }) {
  const def = CHAMPION_BY_ID[result.id];
  if (!def) return null;
  if (!shown)
    return (
      <div className="sm-card is-back">
        <ShardArt id={shard} zoom={2} />
      </div>
    );
  return (
    <Tip
      tip={
        <>
          <b className={`rar-${def.rarity}`}>{t(def.name)}</b>
          <p className="dim">
            {t(def.title)} - {RARITY_INFO[def.rarity].name} {ROLE_INFO[def.role].name}, {t(AFFINITIES[def.affinity].name)}
          </p>
          <p>{RARITY_INFO[def.rarity].kit}</p>
          {result.pity && <p className="dim">{t('Guaranteed by bad-luck protection.')}</p>}
        </>
      }
    >
      <div className={`sm-card is-front r-${def.rarity} f-card_${def.rarity}`}>
        <div className="sm-card-art" style={{ backgroundImage: `url(${plateUrl(def.rarity)})` }}>
          <ChampionSprite def={def} scale={6} />
        </div>
        <div className="sm-card-name">{t(def.name)}</div>
        <div className="sm-card-tags">
          <AffinityIcon affinity={def.affinity} scale={2} />
          <Icon name={`role_${def.role}`} scale={2} />
          <span className="sm-card-rarity">{RARITY_INFO[def.rarity].name}</span>
        </div>
        <div className="sm-card-outcome">
          <Outcome result={result} />
        </div>
        <div className="sm-card-flash" />
      </div>
    </Tip>
  );
}

/** The results of a multi-summon, turned over one by one. */
export function Board({ results, shard, shown }: { results: SummonResult[]; shard: ShardId; shown: number }) {
  return (
    <div className={`sm-board ${results.length <= 5 ? 'is-row' : ''}`}>
      {results.map((r, i) => (
        <BoardCard key={i} result={r} shard={shard} shown={i < shown} />
      ))}
    </div>
  );
}

/** Totals and what to do next. */
export function Summary({ ready, results, shard, onAgain, onDone }: { ready: boolean; results: SummonResult[]; shard: ShardId; onAgain: (count: number) => void; onDone: () => void }) {
  const def = SHARDS[shard];
  const have = useGame((s) => s.currencies[def.currency] ?? 0);
  const fresh = results.filter((r) => r.isNew).length;
  const soulfire = results.reduce((a, r) => a + r.soulfire, 0);
  const again = Math.min(results.length, have);
  return (
    <div className={`sm-summary ${ready ? 'is-ready' : ''}`}>
      {results.length > 1 && (
        <div className="sm-totals">
          <span>
            {fresh === 1 ? <T text="{n} new champion" values={{ n: <b>{fresh}</b> }} /> : <T text="{n} new champions" values={{ n: <b>{fresh}</b> }} />}
          </span>
          <span className="sm-totals-sep" />
          <span>
            <T
              text="{duplicates}: {icon}{amount} {currency}"
              values={{ duplicates: tn(results.length - fresh, '{n} duplicate', '{n} duplicates'), icon: <Icon name={CURRENCIES.soulfire.icon} scale={2} />, amount: <b>+{fmt(soulfire)}</b>, currency: t(CURRENCIES.soulfire.name) }}
            />
          </span>
        </div>
      )}
      <div className="sm-summary-actions">
        {again > 0 && (
          <Tip
            tip={
              <>
                <b>{t('Summon again')}</b>
                <p>
                  {t('Breaks {n} {shard}. You hold {have}.', { n: again, shard: t(again === 1 ? def.name : CURRENCIES[def.currency].plural), have: fmt(have) })}
                </p>
              </>
            }
          >
            <Button kind="iron" large silent className="sm-go" onClick={() => onAgain(again)}>
              <span className="sm-go-text">{t('Summon again')}</span>
              <span className="sm-go-cost">
                <Icon name={CURRENCIES[def.currency].icon} scale={2} />
                {again}
              </span>
            </Button>
          </Tip>
        )}
        <Button large className="sm-go sm-done" onClick={onDone}>
          <span className="sm-go-text">{t('Done')}</span>
        </Button>
      </div>
    </div>
  );
}
