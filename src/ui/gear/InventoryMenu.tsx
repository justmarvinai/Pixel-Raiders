import { useEffect, useMemo, useState } from 'react';
import { audio } from '@/audio/audio';
import { CURRENCIES, GEAR_MATERIALS } from '@/data/currencies';
import { GEAR_SFX } from '@/data/fx';
import { BALANCE } from '@/data/balance';
import { GEAR, GEAR_DROPS, GEAR_SETS, GEAR_SLOTS, SET_ORDER, SLOT_NAMES } from '@/data/gear';
import { featureOpen } from '@/data/features';
import type { GearFilter, GearRarity, GearSetId, GearSlot } from '@/data/types';
import { bagCount, massPick } from '@/engine/account';
import { salvageOre, sellValue, type GearItem } from '@/engine/gear';
import { fmt, pct } from '@/game/format';
import { useGame } from '@/game/store';
import { Button, Icon } from '../kit';
import { popRewards } from '../rewards';
import { Tip } from '../tooltip';
import { useUi, type InventoryTab } from '../uiStore';
import { ArtifactsTab } from '../artifacts/ArtifactsTab';
import { Purse, refuse, toggle } from '../heroes/parts';
import { GEAR_RARITY_NAME, GEAR_RARITY_ORDER } from '../heroes/text';
import { MenuScreen, useEscapeBack } from '../menu/Menu';
import { Select, Toggle, type Option } from '../menu/Select';
import { ItemPanel, precious, type Notice } from './ItemPanel';
import { MassPanel, type MassKind } from './MassPanel';
import { GearTile, emblemArt } from './parts';

type SortKey = 'newest' | 'rarity' | 'stars' | 'level' | 'set' | 'slot';
const SORTS: Option<SortKey>[] = [
  { id: 'newest', name: 'Newest' },
  { id: 'rarity', name: 'Rarity' },
  { id: 'stars', name: 'Stars' },
  { id: 'level', name: 'Level' },
  { id: 'set', name: 'Set' },
  { id: 'slot', name: 'Slot' },
];

const SLOT_OPTIONS: Option<GearSlot | 'all'>[] = [{ id: 'all', name: 'All' }, ...GEAR_SLOTS.map((s) => ({ id: s, name: SLOT_NAMES[s], icon: <Icon name={`slot_${s}`} scale={2} /> }))];
const RARITY_OPTIONS: Option<GearRarity | 'all'>[] = [{ id: 'all', name: 'All' }, ...GEAR_RARITY_ORDER.map((r) => ({ id: r, name: GEAR_RARITY_NAME[r], icon: <span className={`hz-gem is-${r}`} /> }))];
const SET_OPTIONS: Option<GearSetId | 'all'>[] = [
  { id: 'all', name: 'All' },
  ...SET_ORDER.map((id) => ({ id, name: GEAR_SETS[id].name, icon: <img className="px" src={emblemArt(id)} width={32} height={32} alt="" draggable={false} /> })),
];
const AUTO_SELL: Option<string>[] = [
  { id: '0', name: 'Off' },
  { id: '1', name: 'Common' },
  { id: '2', name: 'Up to Rare' },
  { id: '3', name: 'Up to Epic' },
];

const rank = (r: GearRarity) => GEAR_RARITY_ORDER.length - GEAR_RARITY_ORDER.indexOf(r);

const INV_TABS: { id: InventoryTab; name: string }[] = [
  { id: 'gear', name: 'Gear' },
  { id: 'artifacts', name: 'Artifacts' },
];

/** Nothing selected: where gear comes from and what the materials do. */
function Guide() {
  return (
    <div className="ip ip-guide mn-pane">
      <h3>The armoury</h3>
      <p>
        Waves drop gear: {pct(GEAR_DROPS.waves.normal.chance)} of normal waves, every elite, {GEAR_DROPS.waves.midboss.count} pieces from the wave {BALANCE.wave.midbossAt} boss and {GEAR_DROPS.waves.boss.count} from the stage boss.
      </p>
      <p className="accent-text">Pick an item on the left to look after it.</p>
      <h3>Materials</h3>
      <div className="ip-guide-list">
        {GEAR_MATERIALS.map((id) => (
          <div key={id} className="ip-guide-row">
            <Icon name={CURRENCIES[id].icon} scale={2} />
            <div>
              <b>{CURRENCIES[id].name}</b>
              <p>{CURRENCIES[id].desc}</p>
            </div>
            <Purse id={id} />
          </div>
        ))}
      </div>
      <p className="dim">Upgrading can fail, but a failure never harms the item and makes the next try likelier. Locked items are safe from selling and salvaging.</p>
    </div>
  );
}

/**
 * The Inventory menu: every item the account owns, worn or in the bag, on the
 * left; one item and its workshop on the right; selling and salvaging many at
 * once from the footer. A second tab holds the artifacts.
 */
export function InventoryMenu() {
  const gear = useGame((s) => s.gear);
  const autoSell = useGame((s) => s.autoSell);
  const focus = useUi((s) => s.itemFocus);
  const askedTab = useUi((s) => s.invTab);
  const [tab, setTab] = useState<InventoryTab>(askedTab);
  const [seenTab, setSeenTab] = useState(askedTab);
  const freshArtifacts = useGame((s) => s.artifacts.filter((a) => a.fresh).length);
  const raidsOpen = useGame((s) => featureOpen('raids', s.player.level));
  const [selected, setSelected] = useState<number | null>(focus);
  const [seen, setSeen] = useState(focus);
  const [slot, setSlot] = useState<GearSlot | 'all'>('all');
  const [rarity, setRarity] = useState<GearRarity | 'all'>('all');
  const [setFilter, setSetFilter] = useState<GearSetId | 'all'>('all');
  const [sort, setSort] = useState<SortKey>('newest');
  const [hideWorn, setHideWorn] = useState(false);
  const [mass, setMass] = useState<MassKind | null>(null);
  const picking = mass !== null;
  const massFilters = useGame((s) => s.massFilters);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [armed, setArmed] = useState<MassKind | null>(null);
  const [notice, setNotice] = useState<(Notice & { n: number }) | null>(null);

  // Asked for another item while open (a champion's gear).
  if (focus !== seen) {
    setSeen(focus);
    if (focus != null) setSelected(focus);
  }
  if (askedTab !== seenTab) {
    setSeenTab(askedTab);
    setTab(askedTab);
  }

  useEffect(
    () => () => {
      // Everything shown counts as seen once the menu closes.
      const g = useGame.getState();
      g.seeGear(g.gear.filter((x) => x.fresh).map((x) => x.id));
    },
    [],
  );
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(null), 3000);
    return () => window.clearTimeout(t);
  }, [armed]);

  const endBulk = () => {
    setMass(null);
    setChecked(new Set());
    setArmed(null);
  };
  /** Tick what a Mass Sell or Mass Salvage filter takes. */
  const pickBy = (filter: GearFilter) => {
    setChecked(new Set(massPick({ gear: useGame.getState().gear }, filter).map((g) => g.id)));
    setArmed(null);
  };
  const startMass = (kind: MassKind) => {
    audio.ui('open');
    setMass(kind);
    pickBy(useGame.getState().massFilters[kind]);
  };
  useEscapeBack(picking ? endBulk : null);

  const list = useMemo(() => {
    const by: Record<SortKey, (a: GearItem, b: GearItem) => number> = {
      newest: (a, b) => b.id - a.id,
      rarity: (a, b) => rank(b.rarity) - rank(a.rarity) || b.stars - a.stars || b.level - a.level,
      stars: (a, b) => b.stars - a.stars || rank(b.rarity) - rank(a.rarity) || b.level - a.level,
      level: (a, b) => b.level - a.level || b.stars - a.stars || rank(b.rarity) - rank(a.rarity),
      set: (a, b) => SET_ORDER.indexOf(a.set) - SET_ORDER.indexOf(b.set) || GEAR_SLOTS.indexOf(a.slot) - GEAR_SLOTS.indexOf(b.slot),
      slot: (a, b) => GEAR_SLOTS.indexOf(a.slot) - GEAR_SLOTS.indexOf(b.slot) || rank(b.rarity) - rank(a.rarity) || b.stars - a.stars,
    };
    return gear
      .filter((g) => (slot === 'all' || g.slot === slot) && (rarity === 'all' || g.rarity === rarity) && (setFilter === 'all' || g.set === setFilter) && !(hideWorn && g.owner))
      .sort((a, b) => by[sort](a, b) || b.id - a.id);
  }, [gear, slot, rarity, setFilter, sort, hideWorn]);

  const item = selected != null ? gear.find((g) => g.id === selected) : undefined;
  const bag = bagCount({ gear });
  const chosen = gear.filter((g) => checked.has(g.id));
  const chosenGold = chosen.reduce((n, g) => n + sellValue(g), 0);
  const chosenOre = chosen.reduce((n, g) => n + salvageOre(g), 0);
  const free = (g: GearItem) => !g.locked && !g.owner;
  const filtered = slot !== 'all' || rarity !== 'all' || setFilter !== 'all' || hideWorn;

  const show = (n: Notice) => setNotice((prev) => ({ ...n, n: (prev?.n ?? 0) + 1 }));
  const click = (g: GearItem, el: HTMLElement) => {
    if (!picking) {
      audio.ui('click');
      setSelected(g.id);
      return;
    }
    if (!free(g)) return refuse(el);
    audio.ui('tick');
    setChecked(toggle(checked, g.id));
    setArmed(null);
  };
  const bulk = (kind: MassKind, el: HTMLElement) => {
    if (chosen.length === 0) return refuse(el);
    if (chosen.some(precious) && armed !== kind) {
      audio.ui('mark');
      setArmed(kind);
      return;
    }
    const g = useGame.getState();
    const ids = chosen.map((x) => x.id);
    if (kind === 'sell') {
      const gold = g.sellGear(ids);
      audio.sfx(GEAR_SFX.sell, { volume: 0.8 });
      audio.ui('coin');
      popRewards(el, { gold });
      show({ icon: 'gold', text: `Sold ${ids.length} item${ids.length > 1 ? 's' : ''} for ${fmt(gold)} Gold` });
    } else {
      const got = g.salvageGear(ids);
      audio.sfx(GEAR_SFX.salvage, { volume: 0.8 });
      audio.ui('coin');
      popRewards(el, got);
      show({ icon: 'star_ore', text: `Salvaged ${ids.length} item${ids.length > 1 ? 's' : ''}: +${fmt(got.star_ore ?? 0)} Star Ore${got.aether ? `, +${got.aether} Aether` : ''}` });
    }
    setChecked(new Set());
    setArmed(null);
  };

  const autoSquad = (el: HTMLElement) => {
    const g = useGame.getState();
    const n = g.autoEquip(g.team);
    if (n === 0) {
      audio.ui('mark');
      show({ icon: 'menu_heroes', text: 'The squad already wears the best gear in the bag' });
      return;
    }
    audio.sfx(GEAR_SFX.equip, { volume: 0.8 });
    audio.ui('levelUp', 0.4);
    el.animate([{ filter: 'brightness(1.6)' }, { filter: 'none' }], { duration: 300, easing: 'steps(3)' });
    show({ icon: 'menu_heroes', text: `Auto-equip changed ${n} slot${n > 1 ? 's' : ''}` });
  };

  const tabs = (
    <div className="mn-tabs inv-tabs">
      {INV_TABS.map((t) => (
        <Tip
          key={t.id}
          tip={
            t.id === 'gear' ? (
              'Weapons and armour: upgrade, enhance and awaken them.'
            ) : (
              <>
                <b>Artifacts</b>
                <p>One per champion with 3 blue stars: strong boons, each paid for with a bane.</p>
                {!raidsOpen && <p className="dim">They come from raid chests: the Raids open later.</p>}
              </>
            )
          }
        >
          <button
            type="button"
            className={`mn-tab fx-tab ${tab === t.id ? 'is-on' : ''}`}
            data-tut={`inv-tab-${t.id}`}
            onMouseEnter={() => audio.ui('hover')}
            onClick={() => {
              if (tab === t.id) return;
              audio.ui('tick');
              endBulk();
              setTab(t.id);
            }}
          >
            {t.id === 'artifacts' && !raidsOpen && <Icon name="lock" scale={2} />}
            {t.name}
            {t.id === 'artifacts' && freshArtifacts > 0 && <span className="qz-dot">{freshArtifacts}</span>}
          </button>
        </Tip>
      ))}
    </div>
  );

  return (
    <MenuScreen id="inventory" title="Inventory" tone="armoury">
      <div className="mn-page inv">
        {tab === 'artifacts' ? (
          <ArtifactsTab tabs={tabs} focus={askedTab === 'artifacts' ? focus : null} onNotice={show} />
        ) : (
          <>
            <div className="inv-bag">
              {tabs}
              <div className="mn-toolbar">
                <Select label="Slot" all="all" value={slot} options={SLOT_OPTIONS} onChange={setSlot} />
                <Select label="Rarity" all="all" value={rarity} options={RARITY_OPTIONS} onChange={setRarity} />
                <Select label="Set" all="all" value={setFilter} options={SET_OPTIONS} onChange={setSetFilter} />
                <span className="mn-gap" />
                <Toggle on={hideWorn} onChange={setHideWorn} tip="Hide the items champions are wearing.">
                  Hide worn
                </Toggle>
                <Select label="Sort" value={sort} options={SORTS} onChange={setSort} right />
              </div>

              <div className="inv-scroll">
                <div className="inv-grid" data-tut="inv-grid">
                  {list.map((g) => (
                    <GearTile key={g.id} item={g} selected={!picking && g.id === selected} checked={picking ? checked.has(g.id) : undefined} className={picking && !free(g) ? 'is-blocked' : ''} onClick={(el) => click(g, el)} />
                  ))}
                </div>
                {list.length === 0 && (
                  <div className="mn-empty">
                    <p>{gear.length === 0 ? 'No gear yet. Waves drop it as the squad fights on.' : 'No items match these filters.'}</p>
                    {filtered && (
                      <button
                        type="button"
                        className="mn-link"
                        onClick={() => {
                          setSlot('all');
                          setRarity('all');
                          setSetFilter('all');
                          setHideWorn(false);
                        }}
                      >
                        Clear the filters
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="inv-foot" data-tut="inv-foot">
                {picking ? (
                  <>
                    <span className="mn-label">
                      <b>{chosen.length}</b> picked
                    </span>
                    <button
                      type="button"
                      className="mn-link"
                      onClick={() => {
                        audio.ui('tick');
                        setChecked(new Set(list.filter(free).map((g) => g.id)));
                        setArmed(null);
                      }}
                    >
                      All shown
                    </button>
                    <button
                      type="button"
                      className="mn-link"
                      onClick={() => {
                        audio.ui('tick');
                        setChecked(new Set());
                        setArmed(null);
                      }}
                    >
                      None
                    </button>
                    <span className="mn-gap" />
                    <span className="dim">{mass === 'sell' ? `Worth ${fmt(chosenGold)} Gold` : `Worth ${fmt(chosenOre)} Star Ore`}</span>
                    <Button small kind="iron" onClick={endBulk}>
                      Done
                    </Button>
                  </>
                ) : (
                  <>
                    <Tip
                      tip={
                        <>
                          <b>Bag</b>
                          <p>Items nobody wears. When the bag is full, new drops are sold on the spot.</p>
                          <p className="dim">
                            {list.length} of {gear.length} items shown, worn ones included.
                          </p>
                        </>
                      }
                    >
                      <span className={`mn-label ${bag >= GEAR.bagSize ? 'inv-full' : ''}`}>
                        Bag{' '}
                        <span className="num">
                          <b>{bag}</b> / {GEAR.bagSize}
                        </span>
                      </span>
                    </Tip>
                    <Select
                      label="Auto-sell"
                      value={String(autoSell)}
                      options={AUTO_SELL}
                      onChange={(v) => useGame.getState().setAutoSell(Number(v))}
                      tip={
                        <>
                          <b>Auto-sell</b>
                          <p>Sells new drops of the chosen rarities the moment they drop, for gold. Items you already own are never touched.</p>
                        </>
                      }
                    />
                    <span className="mn-gap" />
                    <Tip
                      tip={
                        <>
                          <b>Mass Sell</b>
                          <p>Sell many items for gold at once: choose them by rarity, stars, level, slot, set and stats, or tick them by hand. Worn and locked items are never touched.</p>
                        </>
                      }
                    >
                      <Button small silent onClick={() => startMass('sell')}>
                        Mass Sell
                      </Button>
                    </Tip>
                    <Tip
                      tip={
                        <>
                          <b>Mass Salvage</b>
                          <p>Salvage many items for Star Ore at once, chosen the same way. Your Mass Sell and Mass Salvage filters are kept apart and remembered.</p>
                        </>
                      }
                    >
                      <Button small silent kind="iron" onClick={() => startMass('salvage')}>
                        Mass Salvage
                      </Button>
                    </Tip>
                    <Tip
                      tip={
                        <>
                          <b>Auto-equip the squad</b>
                          <p>Each squad champion, in squad order, puts on the strongest gear from the bag (set effects included). Gear on champions outside the squad is left alone.</p>
                        </>
                      }
                    >
                      <Button small kind="iron" silent onClick={(e) => autoSquad(e.currentTarget)}>
                        Auto-equip squad
                      </Button>
                    </Tip>
                  </>
                )}
              </div>
            </div>

            <div className="inv-side">
              {mass ? (
                <MassPanel
                  kind={mass}
                  filter={massFilters[mass]}
                  onFilter={(f) => {
                    useGame.getState().setMassFilter(mass, f);
                    pickBy(f);
                  }}
                  chosen={chosen}
                  armed={armed === mass}
                  onRun={(el) => bulk(mass, el)}
                />
              ) : item ? (
                <ItemPanel item={item} onNotice={show} />
              ) : (
                <Guide />
              )}
            </div>
          </>
        )}
      </div>

      {notice && (
        <div key={notice.n} className="inv-notice f-tooltip" onAnimationEnd={() => setNotice(null)}>
          <Icon name={notice.icon} scale={2} />
          {notice.text}
        </div>
      )}
    </MenuScreen>
  );
}
