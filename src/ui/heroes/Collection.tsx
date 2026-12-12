import { useMemo, useState } from 'react';
import { audio } from '@/audio/audio';
import { AFFINITIES, AFFINITY_ORDER } from '@/data/affinities';
import { BASE_STARS } from '@/data/balance';
import { CHAMPIONS } from '@/data/champions';
import { SHARD_ORDER, SHARDS } from '@/data/summon';
import type { Affinity, ChampionDef, Rarity, Role } from '@/data/types';
import { championPower, type ChampionProgress } from '@/engine/stats';
import { fmt } from '@/game/format';
import { useGame } from '@/game/store';
import { AffinityIcon, AffinityTip, ChampionSprite, Icon } from '../kit';
import { Tip } from '../tooltip';
import { StarRow } from './parts';
import { RARITY_INFO, RARITY_ORDER, ROLE_INFO, ROLE_ORDER, SORTS, type SortKey } from './text';

/** A champion nobody owns yet is judged as a fresh copy. */
export const freshProgress = (def: ChampionDef): ChampionProgress => ({ level: 1, xp: 0, stars: BASE_STARS[def.rarity], awaken: 0, skillLv: [0, 0] });

/** "Stone Shard (5%), Arcane Shard (20%)": the shards that can call a rarity. */
export function shardsFor(rarity: Rarity): string {
  const list = SHARD_ORDER.filter((id) => (SHARDS[id].rates[rarity] ?? 0) > 0).map((id) => `${SHARDS[id].name} (${SHARDS[id].rates[rarity]}%)`);
  return list.length ? list.join(', ') : 'no shard yet';
}

function toggle<T>(set: Set<T>, v: T): Set<T> {
  const next = new Set(set);
  if (next.has(v)) next.delete(v);
  else next.add(v);
  return next;
}

function Chip({ on, onClick, tip, children }: { on: boolean; onClick: () => void; tip: React.ReactNode; children: React.ReactNode }) {
  return (
    <Tip tip={tip}>
      <button
        type="button"
        className={`icon-btn hz-chip ${on ? 'is-on' : ''}`}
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

function SortSelect({ value, onChange }: { value: SortKey; onChange: (v: SortKey) => void }) {
  const [open, setOpen] = useState(false);
  const current = SORTS.find((s) => s.id === value) ?? SORTS[0];
  return (
    <div className="hz-sort" onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        className={`icon-btn hz-sort-btn ${open ? 'is-on' : ''}`}
        onMouseEnter={() => audio.ui('hover')}
        onClick={() => {
          audio.ui('click');
          setOpen(!open);
        }}
      >
        <span className="dim">Sort</span>
        <span>{current.name}</span>
        <Icon name={open ? 'arrow_up' : 'arrow_down'} scale={2} />
      </button>
      {open && (
        <div className="hz-sort-list f-tooltip">
          {SORTS.map((s) => (
            <button
              type="button"
              key={s.id}
              className={`hz-sort-item ${s.id === value ? 'is-on' : ''}`}
              onMouseEnter={() => audio.ui('hover')}
              onClick={() => {
                audio.ui('click');
                onChange(s.id);
                setOpen(false);
              }}
            >
              {s.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Card({ def, p, slot, selected, onSelect }: { def: ChampionDef; p: ChampionProgress | undefined; slot: number; selected: boolean; onSelect: () => void }) {
  const owned = !!p;
  return (
    <Tip
      tip={
        owned ? (
          <>
            <b className={`rar-${def.rarity}`}>{def.name}</b>
            <p className="dim">
              {def.title} · {RARITY_INFO[def.rarity].name} {ROLE_INFO[def.role].name}
            </p>
            <p>
              <Icon name="power" scale={2} /> {fmt(championPower(def, p))} power{slot >= 0 ? ` · squad slot ${slot + 1}` : ''}
            </p>
          </>
        ) : (
          <>
            <b className={`rar-${def.rarity}`}>{def.name}</b>
            <p className="dim">
              {def.title} · {RARITY_INFO[def.rarity].name} {ROLE_INFO[def.role].name}
            </p>
            <p>Not yet summoned. Answers the call of: {shardsFor(def.rarity)}.</p>
          </>
        )
      }
    >
      <button
        type="button"
        className={`hz-card f-card_${def.rarity} ${owned ? '' : 'is-locked'} ${selected ? 'is-selected' : ''} ${slot >= 0 ? 'in-squad' : ''}`}
        onMouseEnter={() => audio.ui('hover')}
        onClick={() => {
          audio.ui('click');
          onSelect();
        }}
      >
        <span className="hz-card-art">
          <ChampionSprite def={def} scale={4} />
          {!owned && (
            <span className="hz-card-lock">
              <Icon name="lock" scale={3} />
            </span>
          )}
        </span>
        <span className="hz-card-badges">
          <AffinityIcon affinity={def.affinity} />
          <Icon name={`role_${def.role}`} scale={2} />
        </span>
        {owned && <span className="hz-card-level">Lv {p.level}</span>}
        {slot >= 0 && <span className="hz-card-slot">{slot + 1}</span>}
        <span className={`hz-card-name ${owned ? `rar-${def.rarity}` : ''}`}>{def.name}</span>
        <StarRow stars={(p ?? freshProgress(def)).stars} awaken={p?.awaken ?? 0} dim={!owned} />
      </button>
    </Tip>
  );
}

export function Collection({ selected, onSelect }: { selected: string; onSelect: (id: string) => void }) {
  const heroes = useGame((s) => s.heroes);
  const team = useGame((s) => s.team);
  const [rarities, setRarities] = useState<Set<Rarity>>(new Set());
  const [affinities, setAffinities] = useState<Set<Affinity>>(new Set());
  const [roles, setRoles] = useState<Set<Role>>(new Set());
  const [sort, setSort] = useState<SortKey>('power');

  const owned = CHAMPIONS.filter((c) => heroes[c.id]).length;

  const list = useMemo(() => {
    const rank = (r: Rarity) => RARITY_ORDER.indexOf(r);
    const power = (c: ChampionDef) => championPower(c, heroes[c.id] ?? freshProgress(c));
    const by: Record<SortKey, (a: ChampionDef, b: ChampionDef) => number> = {
      power: (a, b) => power(b) - power(a),
      level: (a, b) => (heroes[b.id]?.level ?? 0) - (heroes[a.id]?.level ?? 0) || power(b) - power(a),
      rarity: (a, b) => rank(a.rarity) - rank(b.rarity) || power(b) - power(a),
      name: (a, b) => a.name.localeCompare(b.name),
    };
    return CHAMPIONS.filter((c) => (rarities.size === 0 || rarities.has(c.rarity)) && (affinities.size === 0 || affinities.has(c.affinity)) && (roles.size === 0 || roles.has(c.role))).sort(
      (a, b) => Number(!!heroes[b.id]) - Number(!!heroes[a.id]) || (heroes[a.id] ? by[sort](a, b) : rank(a.rarity) - rank(b.rarity) || a.name.localeCompare(b.name)),
    );
  }, [heroes, rarities, affinities, roles, sort]);

  return (
    <div className="hz-collection">
      <div className="hz-filters">
        <Tip
          tip={
            <>
              <b>Collection</b>
              <p>Champions that have answered your call, out of everyone who can.</p>
            </>
          }
        >
          <div className="hz-count">
            <Icon name="menu_heroes" scale={2} />
            <span>
              <b>{owned}</b> / {CHAMPIONS.length}
            </span>
          </div>
        </Tip>
        <div className="hz-chips">
          {RARITY_ORDER.map((r) => (
            <Chip
              key={r}
              on={rarities.has(r)}
              onClick={() => setRarities(toggle(rarities, r))}
              tip={
                <>
                  <b className={`rar-${r}`}>{RARITY_INFO[r].name}</b>
                  <p>{RARITY_INFO[r].kit}</p>
                  <p className="dim">Click to show only these.</p>
                </>
              }
            >
              <span className={`hz-gem is-${r}`} />
            </Chip>
          ))}
        </div>
        <div className="hz-chips">
          {AFFINITY_ORDER.map((a) => (
            <Chip
              key={a}
              on={affinities.has(a)}
              onClick={() => setAffinities(toggle(affinities, a))}
              tip={
                <>
                  <AffinityTip affinity={a} />
                  <p className="dim">Click to show only {AFFINITIES[a].name} champions.</p>
                </>
              }
            >
              <AffinityIcon affinity={a} />
            </Chip>
          ))}
        </div>
        <div className="hz-chips">
          {ROLE_ORDER.map((r) => (
            <Chip
              key={r}
              on={roles.has(r)}
              onClick={() => setRoles(toggle(roles, r))}
              tip={
                <>
                  <b>{ROLE_INFO[r].name}</b>
                  <p>{ROLE_INFO[r].desc}</p>
                  <p className="dim">Click to show only these.</p>
                </>
              }
            >
              <Icon name={`role_${r}`} scale={2} />
            </Chip>
          ))}
        </div>
        <SortSelect value={sort} onChange={setSort} />
      </div>
      <div className="hz-grid-wrap">
        <div className="hz-grid" data-tut="heroes-grid">
          {list.map((c) => (
            <Card key={c.id} def={c} p={heroes[c.id]} slot={team.indexOf(c.id)} selected={selected === c.id} onSelect={() => onSelect(c.id)} />
          ))}
          {list.length === 0 && <div className="hz-empty">No champion matches these filters.</div>}
        </div>
      </div>
    </div>
  );
}
