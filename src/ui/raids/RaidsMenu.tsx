import { useMemo, useState } from 'react';
import { audio } from '@/audio/audio';
import { BALANCE } from '@/data/balance';
import backdrops from '../../../public/assets/backdrops/backdrops.json';
import { CHAMPION_BY_ID } from '@/data/champions';
import { AFFINITIES } from '@/data/affinities';
import { CURRENCIES } from '@/data/currencies';
import { RAID_BY_ID, RAID_PLACES, RAID_ROWS, RAID_SQUAD, RAIDS, type RaidDef, type RaidId } from '@/data/raids';
import { STATUSES } from '@/data/statuses';
import type { Affinity, ChampionDef, PassiveDef, Role, SkillDef } from '@/data/types';
import { heroPower } from '@/engine/account';
import { artifactOf, placesFilled, placesOf as artifactPlaces } from '@/engine/artifacts';
import { ARTIFACTS } from '@/data/artifacts';
import { chestTier, raidAffinity, raidBeaten, raidBlock, raidClosed, suggestLineup, type Lineup } from '@/engine/raids';
import { fmt } from '@/game/format';
import { raidLineup, useGame } from '@/game/store';
import { t, tn } from '@/game/text';
import { DragGhost, dropClass, useCarry, type SquadDrag } from '../heroes/drag';
import { refuse, useAccount } from '../heroes/parts';
import { Tags } from '../heroes/Roster';
import { ROLE_INFO } from '../heroes/text';
import { AffinityIcon, Button, ChampionSprite, Icon, SkillIcon, UnitSprite, asset } from '../kit';
import { MenuScreen } from '../menu/Menu';
import { useClock } from '../rewards';
import { T } from '../text';
import { Tip } from '../tooltip';
import { fightRaid, useUi } from '../uiStore';
import { ChestLadder, KeyRow, RaidAffinityTip, affinityTactic, blockText } from './parts';
import type { Clock } from '@/engine/calendar';

const BACKDROPS = backdrops as Record<string, { layers: { file: string }[] }>;

/** The raid's own arena behind the menu, dimmed (the Raids are away from the march). */
function RaidBackdrop({ id }: { id: string }) {
  const layers = BACKDROPS[id]?.layers;
  if (!layers) return <div className="rd-bg is-empty" />;
  return (
    <div className="rd-bg">
      {layers.map((l) => (
        <img key={l.file} className="px" src={asset(`backdrops/${l.file}`)} alt="" draggable={false} />
      ))}
    </div>
  );
}

/** -1, 0 or 1: how a champion's affinity fares against the boss's. */
function edge(hero: Affinity, boss: Affinity): -1 | 0 | 1 {
  const beats = BALANCE.affinity.beats;
  return beats[hero] === boss ? 1 : beats[boss] === hero ? -1 : 0;
}

/** The row a champion goes to when clicked in, by role: the toughest in front, healers at the back. */
const ROLE_ROW: Record<Role, number> = { defender: 0, attacker: 1, controller: 1, support: 2 };

const placesOf = (row: number) => RAID_PLACES.flatMap((r, i) => (r === row ? [i] : []));

/** `id` to `place`: whoever stood there trades places with it (or steps out, if it came from the roster). */
function put(lineup: Lineup, id: string, place: number): Lineup {
  const next = [...lineup];
  const from = next.indexOf(id);
  if (from >= 0) next[from] = next[place];
  next[place] = id;
  return next;
}

const without = (lineup: Lineup, id: string): Lineup => lineup.map((x) => (x === id ? null : x));

/** The first free place for a champion: its role's row, then any row. */
function freePlace(lineup: Lineup, def: ChampionDef): number {
  const pref = placesOf(ROLE_ROW[def.role]).find((p) => !lineup[p]);
  return pref ?? lineup.findIndex((x) => !x);
}

export function RaidsMenu() {
  const level = useGame((s) => s.player.level);
  const focus = useUi((s) => s.raidFocus);
  const open = RAIDS.filter((r) => level >= r.level);
  const [id, setId] = useState<RaidId>(focus ?? open[open.length - 1]?.id ?? RAIDS[0].id);
  const raid = RAID_BY_ID[id];
  const clock = useClock();
  const affinity = raidAffinity(raid, clock.berlinDay);

  const pick = (next: RaidId) => {
    audio.ui('click');
    setId(next);
    useUi.setState({ raidFocus: next });
  };

  return (
    <MenuScreen id="raids" title={t('Raids')} backdrop={<RaidBackdrop id={raid.backdrop} />}>
      <div className="mn-page rd">
        <div className="rd-left" data-tut="raid-bosses">
          <div className="mn-label">{t('Raid bosses')}</div>
          {RAIDS.map((r) => (
            <RaidCard key={r.id} raid={r} on={r.id === id} onPick={() => pick(r.id)} clock={clock} />
          ))}
          <Rules raid={raid} affinity={affinity} />
        </div>
        <BossPane raid={raid} affinity={affinity} clock={clock} />
        <Formation raid={raid} affinity={affinity} clock={clock} />
      </div>
    </MenuScreen>
  );
}

function RaidCard({ raid, on, onPick, clock }: { raid: RaidDef; on: boolean; onPick: () => void; clock: Clock }) {
  const level = useGame((s) => s.player.level);
  const raids = useGame((s) => s.raids);
  const locked = level < raid.level;
  const closed = raidClosed(raids, raid.id, clock);
  const best = raids.best[raid.id] ?? 0;
  const tier = chestTier(raid, best, best >= raid.boss.stats.hp);
  return (
    <Tip
      block
      tip={
        <>
          <b>{t(raid.name)}</b>
          <p className="dim">
            {t('{place} · opens at Commander level {level}', { place: t(raid.place), level: raid.level })}
          </p>
          <p>{t(raid.lore)}</p>
        </>
      }
    >
      <button
        type="button"
        className={`rd-card mn-pane ${on ? 'is-on' : ''} ${locked ? 'is-locked' : ''}`}
        onMouseEnter={() => audio.ui('hover')}
        onClick={onPick}
      >
        <span className="rd-card-art">
          <UnitSprite sprite={raid.boss.sprite} dir="south-west" scale={3} />
        </span>
        <span className="rd-card-text">
          <span className="rd-card-name">
            {t(raid.boss.name)}
            <AffinityIcon affinity={raidAffinity(raid, clock.berlinDay)} />
          </span>
          <span className="rd-card-sub">{t(raid.place)}</span>
          <span className={`rd-card-status ${closed ? 'is-closed' : ''}`}>
            {locked ? (
              <>
                <Icon name="lock" scale={2} /> {t('Commander level {level}', { level: raid.level })}
              </>
            ) : closed ? (
              t('Beaten today')
            ) : best > 0 ? (
              tier > 0 ? t('Best {best} · {chest}', { best: fmt(best), chest: t(raid.chests[tier - 1].name) }) : t('Best {best}', { best: fmt(best) })
            ) : (
              t('Not tried yet')
            )}
          </span>
          <span className="rd-card-pays">
            {raid.pays.map((c) => (
              <Icon key={c} name={CURRENCIES[c].icon} scale={2} />
            ))}
            <Icon name="menu_inventory" scale={2} />
            <span className="rar-mythical">{t('Mythical')}</span>
          </span>
        </span>
      </button>
    </Tip>
  );
}

/** How every raid works, in a few lines, and what this one asks of the squad. */
function Rules({ raid, affinity }: { raid: RaidDef; affinity: Affinity }) {
  return (
    <div className="rd-pane rd-rules mn-pane">
      <div className="mn-label">{t('Tactics')}</div>
      <ul>
        <li>{affinityTactic(affinity)}</li>
        {raid.tips.map((tip) => (
          <li key={tip}>{t(tip)}</li>
        ))}
      </ul>
      <div className="mn-label">{t('Every raid')}</div>
      <ul className="dim">
        <li>{t(STATUSES.raidEnrage.desc)}</li>
        <li>{t('A kill pays the Mythic Hoard and unlocks Suggest and Skip for that boss. It returns at midnight, German time, with a new affinity.')}</li>
      </ul>
    </div>
  );
}

function BossSkill({ raid, skill, passive, label }: { raid: RaidDef; skill?: SkillDef; passive?: PassiveDef; label: string }) {
  const s = skill ?? passive!;
  return (
    <div className="rd-skill">
      <SkillIcon element={raid.boss.element} glyph={s.icon} passive={!!passive} scale={2} />
      <div className="rd-skill-text">
        <div className="rd-skill-head">
          <span className="rd-skill-name">{t(s.name)}</span>
          <span className="dim">{label}</span>
        </div>
        <p>{t(s.desc)}</p>
      </div>
    </div>
  );
}

function BossPane({ raid, affinity, clock }: { raid: RaidDef; affinity: Affinity; clock: Clock }) {
  const b = raid.boss;
  return (
    <div className="rd-boss mn-pane">
      <div className="rd-boss-head">
        <div className="rd-boss-names">
          <span className="rd-boss-title">{t(raid.title)}</span>
          <span className="rd-boss-name">{t(b.name)}</span>
        </div>
        <Tip tip={<RaidAffinityTip raid={raid} affinity={affinity} clock={clock} />}>
          <span className="rd-boss-aff">
            <AffinityIcon affinity={affinity} scale={3} />
            <span className="rd-boss-aff-text">
              <small>{t('Today')}</small>
              <b style={{ color: AFFINITIES[affinity].color }}>{t(AFFINITIES[affinity].name)}</b>
            </span>
          </span>
        </Tip>
        <Tip
          tip={
            <>
              <b>{t(b.name)}</b>
              <p>
                {t('{hp} HP · ATK {atk} · DEF {def} · SPD {spd}', { hp: fmt(b.stats.hp), atk: fmt(b.stats.atk), def: fmt(b.stats.def), spd: b.stats.spd })}
              </p>
              <p className="dim">
                {t('Accuracy {acc} against your champions’ Resistance; Resistance {res} against your Accuracy.', { acc: b.stats.acc, res: b.stats.res })}
              </p>
            </>
          }
        >
          <span className="rd-boss-hp">
            <Icon name="hp" scale={2} /> {fmt(b.stats.hp)}
          </span>
        </Tip>
      </div>
      <p className="rd-lore">{t(raid.lore)}</p>
      <div className="mn-label">{t('Abilities')}</div>
      <div className="rd-skills">
        <BossSkill raid={raid} skill={b.basic} label={t('Basic attack')} />
        {b.skills.map((s) => (
          <BossSkill key={s.id} raid={raid} skill={s} label={tn(s.cooldown, 'Cooldown {n} turn', 'Cooldown {n} turns')} />
        ))}
        <BossSkill raid={raid} passive={b.passive} label={t('Passive')} />
      </div>
      <div className="mn-label">
        {t('Chests')} <span className="mn-label-note">{t('one per try: damage never adds up')}</span>
      </div>
      <ChestLadder raid={raid} />
    </div>
  );
}

// -------------------------------------------------------------- formation

function Formation({ raid, affinity, clock }: { raid: RaidDef; affinity: Affinity; clock: Clock }) {
  const acc = useAccount();
  const raids = useGame((s) => s.raids);
  const lineup = useMemo(() => raidLineup({ ...acc, raids }, raid.id), [acc, raids, raid.id]);
  const [sel, setSel] = useState<number | null>(null);
  const set = (next: Lineup) => useGame.getState().setRaidLineup(raid.id, next);

  /** Whether a formation fits in the raid's places (a Warlord's Banner bearer fills two). */
  const fits = (next: Lineup) => placesFilled(acc, next) <= RAID_SQUAD;

  const dnd = useCarry({
    allowed: (id, target) => (target?.startsWith('place:') ? lineup[Number(target.slice(6))] !== id && fits(put(lineup, id, Number(target.slice(6)))) : target === 'bench' && lineup.includes(id)),
    drop: (id, target) => {
      if (target?.startsWith('place:')) {
        const next = put(lineup, id, Number(target.slice(6)));
        if (!fits(next)) {
          audio.ui('error');
          setSel(null);
          return;
        }
        set(next);
        audio.ui('mark');
      } else if (target === 'bench' && lineup.includes(id)) {
        set(without(lineup, id));
        audio.ui('close');
      } else audio.ui('close');
      setSel(null);
    },
  });

  const owned = useMemo(() => Object.keys(acc.heroes).sort((a, b) => heroPower(acc, b) - heroPower(acc, a)), [acc]);
  const power = lineup.reduce((sum, id) => sum + (id ? heroPower(acc, id) : 0), 0);
  const block = raidBlock(acc, raids, raid, lineup, clock);
  const count = lineup.filter(Boolean).length;
  const filled = placesFilled(acc, lineup);
  const banner = lineup.some((id) => !!id && artifactPlaces(artifactOf(acc, id)) > 1);
  const beaten = raidBeaten(raids, raid.id);

  const clickCard = (id: string, el: HTMLElement) => {
    if (sel !== null) {
      const next = put(lineup, id, sel);
      setSel(null);
      if (!fits(next)) return refuse(el);
      set(next);
      audio.ui('mark');
      return;
    }
    if (lineup.includes(id)) {
      set(without(lineup, id));
      audio.ui('close');
      return;
    }
    const at = freePlace(lineup, CHAMPION_BY_ID[id]);
    if (at < 0 || !fits(put(lineup, id, at))) return refuse(el);
    set(put(lineup, id, at));
    audio.ui('mark');
  };

  const fight = (el: HTMLElement) => {
    if (block || !useGame.getState().beginRaid(raid.id)) return refuse(el);
    audio.ui('boss');
    fightRaid(raid.id);
  };

  return (
    <div className="rd-form mn-pane" data-tut="raid-form">
      <DragGhost dnd={dnd} />
      <div className="rd-form-head">
        <div className="mn-label">{t('Formation')}</div>
        <Tip
          tip={
            <>
              <b>{t('Formation power')}</b>
              <p>{t('The champions’ power added up, gear and Skill Tree included. Rows, sets and skills against this boss matter as much.')}</p>
            </>
          }
        >
          <span className="rd-power">
            <Icon name="power" scale={2} /> {fmt(power)}
          </span>
        </Tip>
        <Tip
          tip={
            <>
              <b>{t('Places')}</b>
              <p>{t('The formation has {n} places. A champion carrying a Warlord\'s Banner fills two.', { n: RAID_SQUAD })}</p>
            </>
          }
        >
          <span className={`rd-count ${filled >= RAID_SQUAD ? 'is-full' : 'dim'}`}>
            {filled} / {RAID_SQUAD}
          </span>
        </Tip>
        <span className="mn-gap" />
        <Tip
          tip={
            beaten ? (
              t('A formation from your strongest champions: defenders in front, supports at the back.')
            ) : (
              <>
                <b>{t('Suggest is locked')}</b>
                <p>{t('Beat {boss} once with a formation of your own, and the game will suggest formations for this raid from then on.', { boss: t(raid.boss.name) })}</p>
              </>
            )
          }
        >
          <Button
            small
            kind="iron"
            className={beaten ? '' : 'is-off'}
            onClick={(e) => {
              if (!beaten) return refuse(e.currentTarget);
              set(suggestLineup(acc));
              setSel(null);
              audio.ui('mark');
            }}
          >
            {!beaten && <Icon name="lock" scale={2} />}
            {t('Suggest')}
          </Button>
        </Tip>
        <Button
          small
          kind="iron"
          onClick={() => {
            set(Array(RAID_SQUAD).fill(null));
            setSel(null);
            audio.ui('close');
          }}
        >
          {t('Clear')}
        </Button>
      </div>

      <div className="rd-rows">
        {[2, 1, 0].map((row) => (
          <div key={row} className={`rd-row is-${RAID_ROWS[row].id}`}>
            <Tip
              block
              tip={
                <>
                  <b>{t(RAID_ROWS[row].name)}</b>
                  <p>{t(RAID_ROWS[row].desc)}</p>
                </>
              }
            >
              <div className="rd-row-head">
                <Icon name={RAID_ROWS[row].icon} scale={2} />
                <span>{t(RAID_ROWS[row].name)}</span>
              </div>
            </Tip>
            {placesOf(row).map((place) => (
              <Slot
                key={place}
                affinity={affinity}
                id={lineup[place]}
                place={place}
                sel={sel === place}
                dnd={dnd}
                onClick={() => {
                  audio.ui('click');
                  setSel(sel === place ? null : place);
                }}
                onRemove={() => {
                  const id = lineup[place];
                  if (!id) return;
                  set(without(lineup, id));
                  if (sel === place) setSel(null);
                  audio.ui('close');
                }}
              />
            ))}
          </div>
        ))}
        <div className="rd-rows-boss">
          <UnitSprite sprite={raid.boss.sprite} dir="south-west" scale={3} />
        </div>
      </div>

      <p className="rd-hint dim">
        {sel !== null
          ? t('Now pick a champion below for the chosen place.')
          : banner && filled >= RAID_SQUAD
            ? t('The formation is full: the Banner bearer fills two places, so one place stays open.')
            : t('Click a champion to add or remove them, or drag them onto a place. Right-click a place to empty it.')}
      </p>

      <div className={`rd-roster ${dropClass(dnd, 'bench')}`} data-drop="bench">
        {owned.map((id) => (
          <RosterCard key={id} raid={raid} affinity={affinity} id={id} at={lineup.indexOf(id)} power={heroPower(acc, id)} dnd={dnd} onClick={(el) => clickCard(id, el)} />
        ))}
      </div>

      <div className="rd-fight" data-tut="raid-fight">
        <KeyRow clock={clock} />
        <span className="rd-block">{block ? blockText(block, raid, clock) : tn(count, 'Fight {boss} with {n} champion.', 'Fight {boss} with {n} champions.', { boss: t(raid.boss.name) })}</span>
        <Tip tip={block ? blockText(block, raid, clock) : t('Spend a Raid Key on a try. Only this try’s damage counts for its chest.')}>
          <Button kind="ember" className={`rd-fight-btn ${block ? 'is-off' : ''}`} silent onClick={(e) => fight(e.currentTarget)}>
            {t('Fight')} <Icon name="raid_key" scale={2} /> 1
          </Button>
        </Tip>
      </div>
    </div>
  );
}

function Slot({ affinity, id, place, sel, dnd, onClick, onRemove }: { affinity: Affinity; id: string | null; place: number; sel: boolean; dnd: SquadDrag; onClick: () => void; onRemove: () => void }) {
  const def = id ? CHAMPION_BY_ID[id] : null;
  const artifact = useGame((s) => (id ? artifactOf(s, id) : undefined));
  const art = artifact ? ARTIFACTS[artifact] : null;
  const drop = `place:${place}`;
  const row = RAID_ROWS[RAID_PLACES[place]];
  const body = (
    <div
      className={`rd-slot ${def ? `is-${def.rarity}` : 'is-empty'} ${sel ? 'is-sel' : ''} ${dropClass(dnd, drop)} ${def && dnd.drag?.id === def.id ? 'is-carried' : ''}`}
      data-drop={drop}
      onMouseEnter={() => audio.ui('hover')}
      onPointerDown={def ? (e) => dnd.begin(e, def.id) : undefined}
      onClick={onClick}
      onContextMenu={(e) => {
        e.preventDefault();
        onRemove();
      }}
    >
      {def ? (
        <>
          <ChampionSprite def={def} dir="south-east" scale={3} className="rd-slot-art" />
          <span className={`rd-slot-name rar-${def.rarity}`}>{t(def.name)}</span>
          <Edge hero={def.affinity} boss={affinity} />
          {art && (
            <span className={`rd-slot-artifact card-artifact is-${art.rarity}`}>
              <Icon name={art.icon} scale={2} />
            </span>
          )}
          <button
            type="button"
            className="rd-slot-x"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
          >
            <Icon name="cross" scale={2} />
          </button>
        </>
      ) : (
        <span className="rd-slot-empty">+</span>
      )}
    </div>
  );
  if (!def) return body;
  return (
    <Tip
      tip={
        <>
          <b className={`rar-${def.rarity}`}>{t(def.name)}</b>
          <p className="dim">
            {ROLE_INFO[def.role].name} · {t(row.name)}
          </p>
          <p>{t(row.desc)}</p>
          {art && (
            <p>
              {(art.places ?? 1) > 1 ? (
                <T text="Wears {artifact}: fills {n} places." values={{ artifact: <span className={`rar-${art.rarity}`}>{t(art.name)}</span>, n: art.places }} />
              ) : (
                <T text="Wears {artifact}." values={{ artifact: <span className={`rar-${art.rarity}`}>{t(art.name)}</span> }} />
              )}
            </p>
          )}
        </>
      }
    >
      {body}
    </Tip>
  );
}

/** A small arrow: this champion's affinity has the upper (or lower) hand against the boss. */
function Edge({ hero, boss }: { hero: Affinity; boss: Affinity }) {
  const e = edge(hero, boss);
  if (e === 0) return null;
  return <span className={`rd-edge ${e > 0 ? 'is-up' : 'is-down'}`}>{e > 0 ? '▲' : '▼'}</span>;
}

function RosterCard({ raid, affinity, id, at, power, dnd, onClick }: { raid: RaidDef; affinity: Affinity; id: string; at: number; power: number; dnd: SquadDrag; onClick: (el: HTMLElement) => void }) {
  const def = CHAMPION_BY_ID[id];
  const p = useGame((s) => s.heroes[id]);
  const e = edge(def.affinity, affinity);
  return (
    <Tip
      tip={
        <>
          <b className={`rar-${def.rarity}`}>{t(def.name)}</b>
          <p className="dim">
            {t('{role} · Lv {level} · power {power}', { role: ROLE_INFO[def.role].name, level: p.level, power: fmt(power) })}
          </p>
          {e !== 0 && <p className={e > 0 ? 'good-text' : 'bad-text'}>{e > 0 ? t('Strong against {boss} today: more damage, more crits, less taken.', { boss: t(raid.boss.name) }) : t('Weak against {boss} today: less damage, more taken.', { boss: t(raid.boss.name) })}</p>}
          <p>{at >= 0 ? t('In the {row}. Click to take them out.', { row: t(RAID_ROWS[RAID_PLACES[at]].name) }) : t('Click to add, or drag onto a place.')}</p>
        </>
      }
    >
      <button
        type="button"
        className={`rd-pick is-${def.rarity} ${at >= 0 ? 'is-in' : ''} ${dnd.drag?.id === id ? 'is-carried' : ''}`}
        onMouseEnter={() => audio.ui('hover')}
        onPointerDown={(ev) => dnd.begin(ev, id)}
        onClick={(ev) => onClick(ev.currentTarget)}
      >
        <span className="rd-pick-art">
          <ChampionSprite def={def} scale={3} />
        </span>
        <Tags def={def} className="rd-pick-tags" />
        <span className="rd-pick-name">{t(def.name)}</span>
        <span className="rd-pick-power">{fmt(power)}</span>
        {e !== 0 && <Edge hero={def.affinity} boss={affinity} />}
        {at >= 0 && <span className="rd-pick-row">{t(RAID_ROWS[RAID_PLACES[at]].name).split(' ')[0]}</span>}
      </button>
    </Tip>
  );
}
