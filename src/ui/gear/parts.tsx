import { useMemo, type ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { CHAMPION_BY_ID } from '@/data/champions';
import type { ArtifactId } from '@/data/artifacts';
import { GEAR, GEAR_SETS, GEAR_STATS, SLOT_NAMES } from '@/data/gear';
import type { ChampionDef, GearSetId, GearSlot, GearStat } from '@/data/types';
import { activeSets, mainValue, setCounts, subValue, type GearItem, type GearTotals } from '@/engine/gear';
import type { TreeTotals } from '@/engine/skilltree';
import { championPower, heroStats, type ChampionProgress } from '@/engine/stats';
import { fmt } from '@/game/format';
import { useGame } from '@/game/store';
import { t } from '@/game/text';
import { ChampionSprite, Icon, asset } from '../kit';
import { Tip } from '../tooltip';
import { useTreeTotals } from '../heroes/parts';
import { GEAR_RARITY_NAME, STAT_INFO, STAT_ORDER } from '../heroes/text';

/** Gear art is 48px, shown at whole-pixel scales. */
export const GEAR_PX = 48;
export const gearArt = (set: GearSetId, slot: GearSlot) => asset(`gear/${set}/${slot}.png`);
export const emblemArt = (set: GearSetId) => asset(`gear/${set}/emblem.png`);
export const itemName = (it: Pick<GearItem, 'set' | 'slot'>) => t('{set} {slot}', { set: t(GEAR_SETS[it.set].name), slot: t(SLOT_NAMES[it.slot]) });

/** Items a champion wears, kept stable between renders. */
export function useWorn(heroId: string): GearItem[] {
  const gear = useGame((s) => s.gear);
  return useMemo(() => gear.filter((g) => g.owner === heroId), [gear, heroId]);
}

/** Every champion's worn items, by champion id. */
export function useWornBy(): Record<string, GearItem[]> {
  const gear = useGame((s) => s.gear);
  return useMemo(() => {
    const out: Record<string, GearItem[]> = {};
    for (const g of gear) if (g.owner) (out[g.owner] ??= []).push(g);
    return out;
  }, [gear]);
}

/** A champion's items with `item` in its slot instead of whatever was there. */
export const withItem = (worn: readonly GearItem[], item: GearItem) => [...worn.filter((g) => g.slot !== item.slot && g.id !== item.id), item];

/** "ATK" and "+12.5%" for a percentage stat, "ATK" and "+120" for a flat one. */
export function statParts(stat: GearStat, v: number): { label: string; value: string } {
  const def = GEAR_STATS[stat];
  const label = t(def.label.replace('%', ''));
  const sign = v < 0 ? '-' : '+';
  const a = Math.abs(v);
  if (def.pct) return { label, value: `${sign}${+(a * 100).toFixed(1)}%` };
  if (stat === 'critRate' || stat === 'critDmg') return { label, value: `${sign}${fmt(a)}%` };
  return { label, value: `${sign}${fmt(a)}` };
}

export function StatLine({ stat, value, main = false, rolls = 0 }: { stat: GearStat; value: number; main?: boolean; rolls?: number }) {
  const { label, value: text } = statParts(stat, value);
  return (
    <div className={`gs-line ${main ? 'is-main' : ''}`}>
      <Icon name={GEAR_STATS[stat].icon} scale={2} />
      <span className="gs-label">{label}</span>
      {rolls > 1 && (
        <span className="gs-rolls" title={t('Boosted {n}×', { n: rolls - 1 })}>
          {Array.from({ length: rolls - 1 }, (_, i) => (
            <i key={i} />
          ))}
        </span>
      )}
      <span className="gs-value">{text}</span>
    </div>
  );
}

/** Main stat, substats, and (with `upcoming`) the empty substat slots with the level that fills them. */
export function ItemStats({ item, upcoming = true }: { item: GearItem; upcoming?: boolean }) {
  const next = GEAR.subLevels.filter((l) => l > item.level);
  return (
    <div className="gs-stats">
      <StatLine stat={item.main} value={mainValue(item)} main />
      {item.subs.map((s) => (
        <StatLine key={s.stat} stat={s.stat} value={subValue(item, s)} rolls={s.rolls.length} />
      ))}
      {Array.from({ length: upcoming ? Math.max(0, GEAR.maxSubs - item.subs.length) : 0 }, (_, i) => (
        <div key={`empty-${i}`} className="gs-line is-empty">
          <span className="gs-slot" />
          <span className="gs-label">{next[i] != null ? t('New substat at +{level}', { level: next[i] }) : t('No more substats')}</span>
        </div>
      ))}
    </div>
  );
}

/** Gold stars, the awakened ones blue. */
export function GearStars({ stars, awaken, scale = 2, className = '' }: { stars: number; awaken: number; scale?: number; className?: string }) {
  return (
    <span className={`gt-stars ${className}`}>
      {Array.from({ length: stars }, (_, i) => (
        <Icon key={i} name={i < awaken ? 'star_blue' : 'star'} scale={scale} />
      ))}
    </span>
  );
}

/** "2/4 pieces", "Active", "Active ×2". */
function setState(set: GearSetId, have: number): string {
  const def = GEAR_SETS[set];
  const times = Math.floor(have / def.pieces);
  if (times === 0) return t('{have}/{need} pieces', { have, need: def.pieces });
  return times > 1 ? t('Active ×{n}', { n: times }) : t('Active');
}

/** A set with its bonus; with `have`, how far along it is. */
export function SetLine({ set, have }: { set: GearSetId; have?: number }) {
  const def = GEAR_SETS[set];
  const active = have != null && have >= def.pieces;
  return (
    <div className={`gs-set ${active ? 'is-active' : have != null ? 'is-partial' : ''}`}>
      <img className="px gs-emblem" src={emblemArt(set)} width={32} height={32} alt="" draggable={false} />
      <div className="gs-set-text">
        <div className="gs-set-head">
          <b>{t(def.name)}</b>
          <span>{have != null ? setState(set, have) : t('{n} pieces', { n: def.pieces })}</span>
        </div>
        <p>{t(def.desc)}</p>
      </div>
    </div>
  );
}

export function ItemTip({ item, note }: { item: GearItem; note?: string }) {
  const owner = item.owner ? CHAMPION_BY_ID[item.owner] : null;
  const set = GEAR_SETS[item.set];
  return (
    <div className="gtip">
      <b className={`rar-${item.rarity}`}>{itemName(item)}</b>
      <p className="dim">
        {t('{rarity} {slot}', { rarity: GEAR_RARITY_NAME[item.rarity], slot: t(SLOT_NAMES[item.slot]) })} · +{item.level}
      </p>
      <GearStars stars={item.stars} awaken={item.awaken} />
      <ItemStats item={item} />
      <p>
        <span className="accent-text">{t(set.name)}</span> <span className="dim">({t('{n} pieces', { n: set.pieces })}):</span> {t(set.desc)}
      </p>
      {owner && <p className="dim">{t('Worn by {name}', { name: t(owner.name) })}</p>}
      {item.locked && <p className="dim">{t('Locked: cannot be sold or salvaged.')}</p>}
      {note && <p className="accent-text">{note}</p>}
    </div>
  );
}

/** An item square: art, level, set emblem, stars, and badges. */
export function GearTile({
  item,
  selected = false,
  checked,
  showOwner = true,
  tip,
  onClick,
  className = '',
}: {
  item: GearItem;
  selected?: boolean;
  /** Multi-select mode: true/false shows a check box. */
  checked?: boolean;
  showOwner?: boolean;
  /** Tooltip; defaults to the item's own. Pass null for none. */
  tip?: ReactNode | null;
  onClick?: (el: HTMLElement) => void;
  className?: string;
}) {
  const owner = showOwner && item.owner ? CHAMPION_BY_ID[item.owner] : null;
  const tile = (
    <button
      type="button"
      className={`gt is-${item.rarity} ${selected ? 'is-selected' : ''} ${checked ? 'is-checked' : ''} ${className}`}
      onMouseEnter={() => audio.ui('hover')}
      onClick={(e) => onClick?.(e.currentTarget)}
    >
      <span className="gt-box">
        <img className="px gt-art" src={gearArt(item.set, item.slot)} width={GEAR_PX * 2} height={GEAR_PX * 2} alt="" draggable={false} />
        <span className="gt-level">+{item.level}</span>
        <img className="px gt-emblem" src={emblemArt(item.set)} width={32} height={32} alt="" draggable={false} />
        {item.locked && <Icon name="lock" scale={2} className="gt-lock" />}
        {owner && (
          <span className="gt-owner">
            <ChampionSprite def={owner} scale={1} />
          </span>
        )}
        {checked != null && <span className={`gt-check ${checked ? 'is-on' : ''}`}>{checked && <Icon name="check" scale={2} />}</span>}
      </span>
      <GearStars stars={item.stars} awaken={item.awaken} />
      {item.fresh && <span className="gt-new">{t('New')}</span>}
    </button>
  );
  if (tip === null) return tile;
  return <Tip tip={tip ?? <ItemTip item={item} />}>{tile}</Tip>;
}

/** An empty gear slot. */
export function EmptySlot({ slot, onClick, selected = false }: { slot: GearSlot; onClick?: (el: HTMLElement) => void; selected?: boolean }) {
  return (
    <button type="button" className={`gt is-empty ${selected ? 'is-selected' : ''}`} onMouseEnter={() => audio.ui('hover')} onClick={(e) => onClick?.(e.currentTarget)}>
      <span className="gt-box">
        <Icon name={`slot_${slot}`} scale={4} className="gt-glyph" />
      </span>
      <span className="gt-slot-name">{t(SLOT_NAMES[slot])}</span>
    </button>
  );
}

const TOTAL_ORDER: GearStat[] = ['hp', 'hpPct', 'atk', 'atkPct', 'def', 'defPct', 'spd', 'spdPct', 'critRate', 'critDmg', 'acc', 'res'];

/** What gear adds to a champion, set bonuses included. */
export function TotalsList({ totals }: { totals: GearTotals }) {
  const shown = TOTAL_ORDER.filter((k) => totals[k] !== 0);
  if (shown.length === 0) return <p className="dim gs-none">{t('No gear worn yet.')}</p>;
  return (
    <div className="gs-totals">
      {shown.map((k) => (
        <StatLine key={k} stat={k} value={totals[k]} />
      ))}
    </div>
  );
}

/** Sets among some items: complete ones first, then the started ones. */
export function SetList({ items }: { items: readonly GearItem[] }) {
  const counts = setCounts(items);
  const active = new Set(activeSets(items).map((s) => s.set));
  const ids = (Object.keys(counts) as GearSetId[]).sort((a, b) => Number(active.has(b)) - Number(active.has(a)) || (counts[b] ?? 0) - (counts[a] ?? 0));
  if (ids.length === 0) return <p className="dim gs-none">{t('No set pieces worn yet.')}</p>;
  return (
    <div className="gs-sets">
      {ids.map((id) => (
        <SetLine key={id} set={id} have={counts[id]} />
      ))}
    </div>
  );
}

export function Delta({ v, pct = false }: { v: number; pct?: boolean }) {
  if (v === 0) return <span className="gc-delta">=</span>;
  return (
    <span className={`gc-delta ${v > 0 ? 'is-up' : 'is-down'}`}>
      {v > 0 ? '+' : '-'}
      {fmt(Math.abs(v))}
      {pct ? '%' : ''}
    </span>
  );
}

/** Power change of a champion (wearing `artifact`) when it puts on `item`. */
export function powerDelta(def: ChampionDef, p: ChampionProgress, worn: readonly GearItem[], item: GearItem, tree?: TreeTotals, artifact?: ArtifactId): number {
  return championPower(def, p, withItem(worn, item), tree, artifact) - championPower(def, p, worn, tree, artifact);
}

/** Set bonuses that start or stop working when `before` becomes `after`. */
export function setChanges(before: readonly GearItem[], after: readonly GearItem[]) {
  const was = activeSets(before);
  const now = activeSets(after);
  return {
    gained: now.filter((s) => !was.some((x) => x.set === s.set && x.times >= s.times)),
    lost: was.filter((s) => !now.some((x) => x.set === s.set && x.times >= s.times)),
  };
}

/**
 * Every stat of a champion now and with other gear (or another artifact: `to`),
 * and the sets that start or stop working.
 */
export function Compare({
  def,
  p,
  before,
  after,
  artifact,
  to = artifact,
  title,
}: {
  def: ChampionDef;
  p: ChampionProgress;
  before: readonly GearItem[];
  after: readonly GearItem[];
  /** The artifact it wears now. */
  artifact?: ArtifactId;
  /** The artifact it would wear (the same one unless given). */
  to?: ArtifactId;
  title: string;
}) {
  const tree = useTreeTotals();
  const a = heroStats(def, p, before, tree, artifact);
  const b = heroStats(def, p, after, tree, to);
  const power = championPower(def, p, after, tree, to) - championPower(def, p, before, tree, artifact);
  const { gained, lost } = setChanges(before, after);
  return (
    <div className="gc">
      <b>{title}</b>
      <p className="gc-power">
        <Icon name="power" scale={2} /> {t('Power')} <Delta v={power} />
      </p>
      <div className="gc-grid">
        {STAT_ORDER.map((k) => (
          <span key={k} className="gc-row">
            <Icon name={STAT_INFO[k].icon} scale={2} />
            <span className="gc-from">{fmt(a[k])}</span>
            <Icon name="arrow_right" scale={2} />
            <span className="gc-to">{fmt(b[k])}</span>
            <Delta v={b[k] - a[k]} pct={STAT_INFO[k].unit === '%'} />
          </span>
        ))}
      </div>
      {gained.map((s) => (
        <p key={`g-${s.set}`} className="gc-gain">
          + {t(GEAR_SETS[s.set].name)}: {t(GEAR_SETS[s.set].desc)}
        </p>
      ))}
      {lost.map((s) => (
        <p key={`l-${s.set}`} className="gc-loss">
          − {t('{set} stops working', { set: t(GEAR_SETS[s.set].name) })}
        </p>
      ))}
    </div>
  );
}
