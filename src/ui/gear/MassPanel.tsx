import type { ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { ALL_MAINS, GEAR, GEAR_SETS, GEAR_SLOTS, GEAR_STATS, MASS_FILTER, SET_ORDER, SLOT_NAMES, SUB_STATS } from '@/data/gear';
import type { GearFilter, GearRarity, GearStat } from '@/data/types';
import { salvageOre, sellValue, type GearItem } from '@/engine/gear';
import { fmt, pct } from '@/game/format';
import { t, tn } from '@/game/text';
import { Button, Icon } from '../kit';
import { Tip } from '../tooltip';
import { Purse, toggle } from '../heroes/parts';
import { GEAR_RARITY_NAME, GEAR_RARITY_ORDER } from '../heroes/text';
import { T } from '../text';
import { emblemArt } from './parts';

export type MassKind = 'sell' | 'salvage';

const LEVELS = [0, ...GEAR.subLevels];
const STARS = Array.from({ length: GEAR.maxStars }, (_, i) => i + 1);

const statName = (s: GearStat) => t(GEAR_STATS[s].label);

/** Add or take one value from a list, keeping the data's order. */
function flip<T>(list: readonly T[], v: T, order: readonly T[]): T[] {
  const next = toggle(new Set(list), v);
  return order.filter((x) => next.has(x));
}

function Chip({ on, tip, onClick, children, className = '' }: { on: boolean; tip: ReactNode; onClick: () => void; children: ReactNode; className?: string }) {
  return (
    <Tip tip={tip}>
      <button
        type="button"
        className={`mp-chip ${on ? 'is-on' : ''} ${className}`}
        onMouseEnter={() => audio.ui('hover')}
        onClick={() => {
          audio.ui('tick');
          onClick();
        }}
      >
        {children}
      </button>
    </Tip>
  );
}

function Row({ label, tip, all, children }: { label: string; tip: string; all?: { on: () => void; off: () => void }; children: ReactNode }) {
  return (
    <div className="mp-row">
      <Tip tip={tip}>
        <span className="mp-label">{label}</span>
      </Tip>
      <div className="mp-chips">{children}</div>
      {all && (
        <span className="mp-all">
          <button
            type="button"
            className="mn-link"
            onClick={() => {
              audio.ui('tick');
              all.on();
            }}
          >
            {t('All')}
          </button>
          <button
            type="button"
            className="mn-link"
            onClick={() => {
              audio.ui('tick');
              all.off();
            }}
          >
            {t('None')}
          </button>
        </span>
      )}
    </div>
  );
}

/**
 * Mass Sell and Mass Salvage: filters that tick the matching items of the bag
 * (on the left, where single items can still be ticked or unticked by hand),
 * and the button that sells or salvages what is ticked.
 */
export function MassPanel({ kind, filter, onFilter, chosen, armed, onRun }: { kind: MassKind; filter: GearFilter; onFilter: (f: GearFilter) => void; chosen: GearItem[]; armed: boolean; onRun: (el: HTMLElement) => void }) {
  const set = (patch: Partial<GearFilter>) => onFilter({ ...filter, ...patch });
  const sell = kind === 'sell';
  const gold = chosen.reduce((n, g) => n + sellValue(g), 0);
  const ore = chosen.reduce((n, g) => n + salvageOre(g), 0);
  const aether = chosen.reduce((n, g) => n + GEAR.salvage.aether[g.rarity], 0);

  return (
    <div className="ip mp mn-pane">
      <div className="mp-head">
        <Icon name={sell ? 'gold' : 'star_ore'} scale={3} />
        <h3>{sell ? t('Mass Sell') : t('Mass Salvage')}</h3>
        <span className="mn-gap" />
        <Purse id={sell ? 'gold' : 'star_ore'} />
      </div>
      <p className="mp-intro">{t('Choose what goes. Matching items in the bag are ticked on the left, where a click changes your mind about one. Worn and locked items are never touched.')}</p>

      <Row label={t('Rarity')} tip={t('Items of the ticked rarities go.')}>
        {GEAR_RARITY_ORDER.map((r: GearRarity) => (
          <Chip key={r} on={filter.rarities.includes(r)} tip={t('{rarity} items', { rarity: GEAR_RARITY_NAME[r] })} onClick={() => set({ rarities: flip(filter.rarities, r, GEAR_RARITY_ORDER) })}>
            <span className={`hz-gem is-${r}`} />
            <span className={`rar-${r}`}>{GEAR_RARITY_NAME[r]}</span>
          </Chip>
        ))}
      </Row>
      <Row label={t('Stars')} tip={t('Items with at most this many stars go.')}>
        {STARS.map((n) => (
          <Chip key={n} on={n <= filter.maxStars} className="is-step" tip={tn(n, 'Items of {n} star', 'Items of up to {n} stars')} onClick={() => set({ maxStars: n })}>
            {n}
            <Icon name="star" scale={2} />
          </Chip>
        ))}
      </Row>
      <Row label={t('Level')} tip={t('Items upgraded at most this far go. +0 means never upgraded.')}>
        {LEVELS.map((n) => (
          <Chip key={n} on={n <= filter.maxLevel} className="is-step" tip={n === 0 ? t('Only items never upgraded') : t('Items up to +{level}', { level: n })} onClick={() => set({ maxLevel: n })}>
            +{n}
          </Chip>
        ))}
      </Row>
      <Row label={t('Slot')} tip={t('Items for the ticked slots go.')} all={{ on: () => set({ slots: [...GEAR_SLOTS] }), off: () => set({ slots: [] }) }}>
        {GEAR_SLOTS.map((s) => (
          <Chip key={s} on={filter.slots.includes(s)} className="is-icon" tip={t(SLOT_NAMES[s])} onClick={() => set({ slots: flip(filter.slots, s, GEAR_SLOTS) })}>
            <Icon name={`slot_${s}`} scale={2} />
          </Chip>
        ))}
      </Row>
      <Row label={t('Set')} tip={t('Items of the ticked sets go. Untick a set to keep it.')} all={{ on: () => set({ sets: [...SET_ORDER] }), off: () => set({ sets: [] }) }}>
        {SET_ORDER.map((id) => (
          <Chip key={id} on={filter.sets.includes(id)} className="is-icon" tip={t(GEAR_SETS[id].name)} onClick={() => set({ sets: flip(filter.sets, id, SET_ORDER) })}>
            <img className="px" src={emblemArt(id)} width={32} height={32} alt="" draggable={false} />
          </Chip>
        ))}
      </Row>
      <Row label={t('Main stat')} tip={t('Items whose main stat is ticked go.')} all={{ on: () => set({ mains: [...ALL_MAINS] }), off: () => set({ mains: [] }) }}>
        {ALL_MAINS.map((s) => (
          <Chip key={s} on={filter.mains.includes(s)} tip={t('Main stat {stat}', { stat: statName(s) })} onClick={() => set({ mains: flip(filter.mains, s, ALL_MAINS) })}>
            <Icon name={GEAR_STATS[s].icon} scale={2} />
            {statName(s)}
          </Chip>
        ))}
      </Row>
      <Row label={t('Keep if')} tip={t('An item with any of the ticked substats stays, whatever else matches.')}>
        {SUB_STATS.map((s) => (
          <Chip key={s} on={filter.keepSubs.includes(s)} className="is-keep" tip={t('Keep items with a {stat} substat', { stat: statName(s) })} onClick={() => set({ keepSubs: flip(filter.keepSubs, s, SUB_STATS) })}>
            <Icon name={GEAR_STATS[s].icon} scale={2} />
            {statName(s)}
          </Chip>
        ))}
      </Row>

      <div className="mp-foot">
        <div className="mp-sum">
          <span className="mn-label">
            {chosen.length === 1 ? <T text="{n} item ticked" values={{ n: <b>{chosen.length}</b> }} /> : <T text="{n} items ticked" values={{ n: <b>{chosen.length}</b> }} />}
          </span>
          {sell ? (
            <span className="mp-pay">
              <Icon name="gold" scale={2} /> +{fmt(gold)}
            </span>
          ) : (
            <Tip tip={t('Epic items give Aether Crystals {epic} of the time, Legendary ones {legendary}.', { epic: pct(GEAR.salvage.aether.epic), legendary: pct(GEAR.salvage.aether.legendary) })}>
              <span className="mp-pay">
                <Icon name="star_ore" scale={2} /> +{fmt(ore)}
                {aether > 0 && (
                  <>
                    <Icon name="aether" scale={2} /> ~{aether.toFixed(1)}
                  </>
                )}
              </span>
            </Tip>
          )}
          <button
            type="button"
            className="mn-link"
            onClick={() => {
              audio.ui('tick');
              onFilter({ ...MASS_FILTER });
            }}
          >
            {t('Reset filters')}
          </button>
        </div>
        <Tip
          tip={
            <>
              <b>{sell ? t('Sell the ticked items') : t('Salvage the ticked items')}</b>
              <p>{sell ? t('They turn into gold.') : t('They turn into Star Ore, and Epic or Legendary ones sometimes into Aether Crystals.')} {t('This cannot be undone.')}</p>
              {armed && <p className="hz-reason">{t('Some of them are Epic or better, upgraded or awakened: click again to go ahead.')}</p>}
            </>
          }
        >
          <Button silent kind={armed ? 'red' : sell ? 'ember' : 'iron'} className={chosen.length ? 'hz-go' : 'is-off'} onClick={(e) => onRun(e.currentTarget)}>
            {armed ? t('Sure?') : sell ? t('Sell') : t('Salvage')} {chosen.length || ''}
          </Button>
        </Tip>
      </div>
    </div>
  );
}
