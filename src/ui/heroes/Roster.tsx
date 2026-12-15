import { useMemo } from 'react';
import { audio } from '@/audio/audio';
import { AFFINITIES, AFFINITY_ORDER } from '@/data/affinities';
import { ARTIFACTS, type ArtifactId } from '@/data/artifacts';
import { BALANCE } from '@/data/balance';
import { CHAMPIONS, CHAMPION_BY_ID } from '@/data/champions';
import { featureOpen } from '@/data/features';
import { GEAR_SFX } from '@/data/fx';
import type { Affinity, ChampionDef, Rarity, Role } from '@/data/types';
import { artifactOf, placesOf } from '@/engine/artifacts';
import { championPower } from '@/engine/stats';
import { fmt } from '@/game/format';
import { teamPower, useGame } from '@/game/store';
import { t, tn } from '@/game/text';
import type { SaveData } from '@/game/types';
import { AffinityIcon, Button, ChampionSprite, Icon } from '../kit';
import { popRewards } from '../rewards';
import { T } from '../text';
import { Tip } from '../tooltip';
import { live } from '../uiStore';
import { useArtifactBy } from '../artifacts/parts';
import { useWornBy } from '../gear/parts';
import { Select, Toggle, type Option } from '../menu/Select';
import { dropClass, type SquadDrag } from './drag';
import { ChampionTip } from './ChampionTip';
import { StarRow, freshProgress, shardsFor, useTreeTotals } from './parts';
import { RARITY_INFO, RARITY_ORDER, ROLE_INFO, ROLE_ORDER, SORTS, type SortKey } from './text';

/** How the roster is filtered and sorted. Kept by the menu, so it survives a visit to a champion. */
export interface RosterView {
  rarity: Rarity | 'all';
  role: Role | 'all';
  affinity: Affinity | 'all';
  sort: SortKey;
  /** Also list champions nobody has summoned yet. */
  unsummoned: boolean;
}

export const ROSTER_VIEW: RosterView = { rarity: 'all', role: 'all', affinity: 'all', sort: 'power', unsummoned: false };

// The names are getters, so the lists show the player's language (they are made before it is set).
const RARITY_OPTIONS: Option<RosterView['rarity']>[] = [{ id: 'all', get name() { return t('All'); } }, ...RARITY_ORDER.map((r) => ({ id: r, get name() { return RARITY_INFO[r].name; }, icon: <span className={`hz-gem is-${r}`} /> }))];
const ROLE_OPTIONS: Option<RosterView['role']>[] = [{ id: 'all', get name() { return t('All'); } }, ...ROLE_ORDER.map((r) => ({ id: r, get name() { return ROLE_INFO[r].name; }, icon: <Icon name={`role_${r}`} scale={2} /> }))];
const AFFINITY_OPTIONS: Option<RosterView['affinity']>[] = [{ id: 'all', get name() { return t('All'); } }, ...AFFINITY_ORDER.map((a) => ({ id: a, get name() { return t(AFFINITIES[a].name); }, icon: <AffinityIcon affinity={a} /> }))];

/** Affinity and role at a glance, in the lower corners of a portrait. */
export function Tags({ def, className }: { def: ChampionDef; className: string }) {
  return (
    <span className={`hz-tags ${className}`}>
      <span className="hz-tag">
        <AffinityIcon affinity={def.affinity} />
      </span>
      <span className="hz-tag">
        <Icon name={`role_${def.role}`} scale={2} />
      </span>
    </span>
  );
}

/** The champions the roster shows, in its order: owned first, then the rest by rarity. */
export function useRosterList(view: RosterView): ChampionDef[] {
  const heroes = useGame((s) => s.heroes);
  const worn = useWornBy();
  const arts = useArtifactBy();
  const tree = useTreeTotals();
  return useMemo(() => {
    const rank = (r: Rarity) => RARITY_ORDER.indexOf(r);
    const power = (c: ChampionDef) => championPower(c, heroes[c.id] ?? freshProgress(c), worn[c.id], tree, arts[c.id]);
    const by: Record<SortKey, (a: ChampionDef, b: ChampionDef) => number> = {
      power: (a, b) => power(b) - power(a),
      level: (a, b) => (heroes[b.id]?.stars ?? 0) - (heroes[a.id]?.stars ?? 0) || (heroes[b.id]?.level ?? 0) - (heroes[a.id]?.level ?? 0) || power(b) - power(a),
      rarity: (a, b) => rank(a.rarity) - rank(b.rarity) || power(b) - power(a),
      name: (a, b) => a.name.localeCompare(b.name),
    };
    return CHAMPIONS.filter(
      (c) =>
        (view.unsummoned || heroes[c.id]) &&
        (view.rarity === 'all' || c.rarity === view.rarity) &&
        (view.role === 'all' || c.role === view.role) &&
        (view.affinity === 'all' || c.affinity === view.affinity),
    ).sort((a, b) => Number(!!heroes[b.id]) - Number(!!heroes[a.id]) || (heroes[a.id] ? by[view.sort](a, b) : rank(a.rarity) - rank(b.rarity) || a.name.localeCompare(b.name)));
  }, [heroes, worn, arts, view, tree]);
}

/** Auto Equip all: every squad champion in the gear with the best raw stats, from the bag and the squad's own. */
function AutoEquipAll() {
  // Gear arrives with the Inventory; until then there is nothing to equip.
  const open = useGame((s) => featureOpen('inventory', s.player.level));
  if (!open) return null;
  const run = (el: HTMLElement) => {
    const g = useGame.getState;
    const before = teamPower(g());
    const n = g().autoEquipSquad();
    if (n === 0) {
      audio.ui('mark');
      el.animate([{ filter: 'brightness(1.6)' }, { filter: 'none' }], { duration: 300, easing: 'steps(3)' });
      popRewards(el, {}, [{ icon: 'check', text: t('Already the best') }]);
      return;
    }
    audio.sfx(GEAR_SFX.equip, { volume: 0.8 });
    audio.ui('levelUp', 0.4);
    const gain = teamPower(g()) - before;
    popRewards(el, {}, [
      { icon: 'slot_weapon', text: tn(n, '{n} piece changed', '{n} pieces changed') },
      { icon: 'power', text: t('{gain} power', { gain: `${gain >= 0 ? '+' : ''}${fmt(gain)}` }) },
    ]);
  };
  return (
    <Tip
      tip={
        <>
          <b>{t('Auto Equip all')}</b>
          <p>{t('Puts the gear with the highest stats on every champion in the squad: the bag and what the squad wears are shared out, the biggest gain first.')}</p>
          <p className="dim">{t('Only the raw stats of each piece count, not set effects, so a set can break. Gear on the bench stays where it is.')}</p>
        </>
      }
    >
      <Button small silent kind="iron" className="hs-auto" onClick={(e) => run(e.currentTarget)}>
        {t('Auto Equip all')}
      </Button>
    </Tip>
  );
}

type Cell = { kind: 'hero'; i: number; id: string } | { kind: 'banner'; id: string; artifact: ArtifactId } | { kind: 'free'; i: number };

/** The squad's places in order: each champion, the extra place of a Warlord's Banner bearer right after it, then the free ones. */
function squadCells(team: readonly string[], artifacts: SaveData['artifacts']): Cell[] {
  const cells: Cell[] = [];
  team.forEach((id, i) => {
    cells.push({ kind: 'hero', i, id });
    const artifact = artifactOf({ artifacts }, id);
    for (let k = 1; k < placesOf(artifact); k++) cells.push({ kind: 'banner', id, artifact: artifact! });
  });
  for (let i = team.length; cells.length < BALANCE.team.max; i++) cells.push({ kind: 'free', i });
  return cells;
}

/** The squad in formation order, large: click a champion to open it, drag to rearrange, the arrows swap neighbours. */
function SquadBand({ onOpen, dnd }: { onOpen: (id: string) => void; dnd: SquadDrag }) {
  const team = useGame((s) => s.team);
  const heroes = useGame((s) => s.heroes);
  const artifacts = useGame((s) => s.artifacts);
  const power = useGame((s) => teamPower(s));
  const max = BALANCE.team.max;
  const cells = squadCells(team, artifacts);
  const filled = cells.filter((c) => c.kind !== 'free').length;

  const swap = (i: number) => {
    if (!team[i] || !team[i + 1]) {
      audio.ui('error');
      return;
    }
    const next = [...team];
    [next[i], next[i + 1]] = [next[i + 1], next[i]];
    audio.ui('tick');
    useGame.getState().setTeam(next);
    live.director?.restart();
  };

  return (
    <div className="hs mn-pane">
      <div className="hs-side">
        <Tip
          tip={
            <>
              <b>{t('Squad')}</b>
              <p>{t('The squad has {max} places. Slot 1 stands in the front line; later slots stand further back. Only the squad earns XP.', { max })}</p>
              <p>{t('A champion carrying a Warlord\'s Banner fills two places.')}</p>
              <p className="dim">{t('Squad power adds up the power of everyone in it.')}</p>
            </>
          }
        >
          <div className="hs-info">
            <span className="mn-label">
              {t('Squad')}{' '}
              <span className="num">
                <b>{filled}</b> / {max}
              </span>
            </span>
            <span className="hs-power">
              <Icon name="power" scale={2} />
              {fmt(power)}
            </span>
          </div>
        </Tip>
        <AutoEquipAll />
      </div>
      <div className="hs-slots">
        {cells.map((cell, n) => {
          if (cell.kind === 'banner') {
            const art = ARTIFACTS[cell.artifact];
            const who = CHAMPION_BY_ID[cell.id];
            return (
              <div className="hs-cell" key={`banner-${cell.id}`}>
                <Tip
                  tip={
                    <>
                      <b className={`rar-${art.rarity}`}>{t(art.name)}</b>
                      <p>{t('{name} carries it, so it fills two places. {boon}.', { name: who ? t(who.name) : '', boon: t(art.boons[0]) })}</p>
                      <p className="dim">{t('Take it off on {name}\'s Gear tab to free the place.', { name: who ? t(who.name) : '' })}</p>
                    </>
                  }
                >
                  <span className="hs-slot is-empty is-banner">
                    <span className="hs-art">
                      <Icon name={art.icon} scale={4} />
                    </span>
                    <span className={`hs-name rar-${art.rarity}`}>{t('Banner')}</span>
                  </span>
                </Tip>
              </div>
            );
          }
          const i = cell.i;
          const id = cell.kind === 'hero' ? cell.id : undefined;
          const def = id ? CHAMPION_BY_ID[id] : undefined;
          const p = id ? heroes[id] : undefined;
          return (
            <div className={`hs-cell ${dropClass(dnd, String(i))}`} key={n} data-drop={i}>
              {n > 0 && (
                <Tip tip={team[i] ? t('Swap slots {a} and {b}', { a: i, b: i + 1 }) : t('Nothing to swap yet')}>
                  <button type="button" className={`hs-swap ${team[i] ? '' : 'is-off'}`} onMouseEnter={() => audio.ui('hover')} onClick={() => swap(i - 1)}>
                    <Icon name="arrow_left" scale={2} />
                    <Icon name="arrow_right" scale={2} />
                  </button>
                </Tip>
              )}
              {def && p ? (
                <Tip tip={<ChampionTip def={def} note={i === 0 ? t('Slot {n}, the front line. Click to open; drag to move, or onto empty space below to take off the squad.', { n: i + 1 }) : t('Slot {n}. Click to open; drag to move, or onto empty space below to take off the squad.', { n: i + 1 })} />}>
                  <button
                    type="button"
                    className={`hs-slot is-${def.rarity} ${dnd.drag?.id === def.id ? 'is-carried' : ''}`}
                    onMouseEnter={() => audio.ui('hover')}
                    onPointerDown={(e) => dnd.begin(e, def.id)}
                    onClick={() => {
                      audio.ui('click');
                      onOpen(def.id);
                    }}
                  >
                    <span className={`hs-art fx-card_${def.rarity}`}>
                      <ChampionSprite def={def} scale={4} />
                      <span className="hs-num">{i + 1}</span>
                      <Tags def={def} className="hs-tags" />
                    </span>
                    <span className={`hs-name rar-${def.rarity}`}>{t(def.name)}</span>
                    <span className="hs-level">{t('Lv {level}', { level: p.level })}</span>
                  </button>
                </Tip>
              ) : (
                <Tip tip={t('Slot {n} is free. Drag a champion here, or open one below and press Add to squad.', { n: i + 1 })}>
                  <span className="hs-slot is-empty">
                    <span className="hs-art">
                      <Icon name="plus" scale={2} />
                      <span className="hs-num">{i + 1}</span>
                    </span>
                    <span className="hs-name">{t('Free')}</span>
                  </span>
                </Tip>
              )}
            </div>
          );
        })}
      </div>
      <p className="hs-hint">
        {dnd.drag ? (
          <T text="Drop on a slot to place or swap,{br}on empty space below to take off the squad." values={{ br: <br /> }} />
        ) : (
          <>
            {t('Drag champions to arrange the squad.')}
            <br />
            {t('Slot 1 is the front line. A change restarts the wave.')}
          </>
        )}
      </p>
    </div>
  );
}

function Card({ def, slot, pick, onOpen, dnd }: { def: ChampionDef; slot: number; pick: boolean; onOpen: () => void; dnd: SquadDrag }) {
  const p = useGame((s) => s.heroes[def.id]);
  const owned = !!p;
  const drop = `card:${def.id}`;
  return (
    <Tip
      tip={
        <ChampionTip
          def={def}
          note={
            owned
              ? slot >= 0
                ? t('In the squad, slot {n}. Click to open; drag onto a squad slot to move.', { n: slot + 1 })
                : t('On the bench. Click to open; drag onto a squad slot to deploy.')
              : t('Not summoned yet. Answers to: {shards}.', { shards: shardsFor(def.rarity) })
          }
        />
      }
    >
      <button
        type="button"
        className={`hr-card fx-card_${def.rarity} is-${def.rarity} ${owned ? '' : 'is-locked'} ${owned ? dropClass(dnd, drop) : ''} ${dnd.drag?.id === def.id ? 'is-carried' : ''}`}
        data-tut={pick ? 'heroes-pick' : undefined}
        data-drop={owned ? drop : 'none'}
        onMouseEnter={() => audio.ui('hover')}
        onPointerDown={owned ? (e) => dnd.begin(e, def.id) : undefined}
        onClick={() => {
          audio.ui('click');
          onOpen();
        }}
      >
        <span className="hr-card-art">
          <ChampionSprite def={def} scale={4} />
        </span>
        <Tags def={def} className="hr-card-tags" />
        {slot >= 0 && <span className="hr-card-slot">{slot + 1}</span>}
        {owned && <span className="hr-card-level">{t('Lv {level}', { level: p.level })}</span>}
        <span className={`hr-card-name ${owned ? `rar-${def.rarity}` : ''}`}>{t(def.name)}</span>
        {owned ? <StarRow stars={p.stars} awaken={p.awaken} /> : <span className="hr-card-note">{t('Not summoned')}</span>}
      </button>
    </Tip>
  );
}

/** The roster page of the Raiders menu: the squad on top, then everyone you own. */
export function Roster({ view, onView, list, onOpen, dnd }: { view: RosterView; onView: (view: RosterView) => void; list: ChampionDef[]; onOpen: (id: string) => void; dnd: SquadDrag }) {
  const heroes = useGame((s) => s.heroes);
  const team = useGame((s) => s.team);
  const owned = CHAMPIONS.filter((c) => heroes[c.id]).length;
  const set = (patch: Partial<RosterView>) => onView({ ...view, ...patch });
  const filtered = view.rarity !== 'all' || view.role !== 'all' || view.affinity !== 'all';
  // The tour points at the first owned champion who is not in the squad yet.
  const bench = list.find((c) => heroes[c.id] && !team.includes(c.id))?.id;

  return (
    <div className="mn-page hr">
      <SquadBand onOpen={onOpen} dnd={dnd} />
      <div className="mn-toolbar hr-tools">
        <Tip
          tip={
            <>
              <b>{t('Collection')}</b>
              <p>{t('Champions that have answered your call, out of everyone who can.')}</p>
            </>
          }
        >
          <span className="mn-label">
            {t('Champions')}{' '}
            <span className="num">
              <b>{owned}</b> / {CHAMPIONS.length}
            </span>
          </span>
        </Tip>
        <Select label={t('Rarity')} all="all" value={view.rarity} options={RARITY_OPTIONS} onChange={(rarity) => set({ rarity })} />
        <Select label={t('Role')} all="all" value={view.role} options={ROLE_OPTIONS} onChange={(role) => set({ role })} />
        <Select label={t('Affinity')} all="all" value={view.affinity} options={AFFINITY_OPTIONS} onChange={(affinity) => set({ affinity })} />
        <span className="mn-gap" />
        <Toggle on={view.unsummoned} onChange={(unsummoned) => set({ unsummoned })} tip={t('Also list the champions you have not summoned yet, to see who is out there.')}>
          {t('Show unsummoned')}
        </Toggle>
        <Select label={t('Sort')} value={view.sort} options={SORTS} onChange={(sort) => set({ sort })} right />
      </div>
      <div className={`hr-scroll ${dropClass(dnd, 'bench')}`} data-drop="bench">
        <div className="hr-grid">
          {list.map((c) => (
            <Card key={c.id} def={c} slot={team.indexOf(c.id)} pick={c.id === bench} onOpen={() => onOpen(c.id)} dnd={dnd} />
          ))}
        </div>
        {list.length === 0 && (
          <div className="mn-empty">
            <p>{t('No champion matches these filters.')}</p>
            {filtered && (
              <button type="button" className="mn-backlink" onClick={() => set({ rarity: 'all', role: 'all', affinity: 'all' })}>
                {t('Clear the filters')}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
