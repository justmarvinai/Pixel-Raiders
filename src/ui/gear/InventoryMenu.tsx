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
import { t, tn } from '@/game/text';
import { Button, Icon } from '../kit';
import { popRewards } from '../rewards';
import { T } from '../text';
import { Tip } from '../tooltip';
import { useUi, type InventoryTab } from '../uiStore';
import { ARTIFACT_RULES } from '@/data/artifacts';
import { ArtifactsTab } from '../artifacts/ArtifactsTab';
import { Purse, refuse, toggle } from '../heroes/parts';
import { GEAR_RARITY_NAME, GEAR_RARITY_ORDER } from '../heroes/text';
import { MenuScreen, useEscapeBack } from '../menu/Menu';
import { Select, Toggle, type Option } from '../menu/Select';
import { ItemPanel, precious, type Notice } from './ItemPanel';
import { MassPanel, type MassKind } from './MassPanel';
import { GearTile, emblemArt } from './parts';

type SortKey = 'newest' | 'rarity' | 'stars' | 'level' | 'set' | 'slot';
// The option lists are built when shown, so their names are in the player's language.
const sortOptions = (): Option<SortKey>[] => [
  { id: 'newest', name: t('Newest') },
  { id: 'rarity', name: t('Rarity') },
  { id: 'stars', name: t('Stars') },
  { id: 'level', name: t('Level') },
  { id: 'set', name: t('Set') },
  { id: 'slot', name: t('Slot') },
];

const slotOptions = (): Option<GearSlot | 'all'>[] => [{ id: 'all', name: t('All') }, ...GEAR_SLOTS.map((s) => ({ id: s, name: t(SLOT_NAMES[s]), icon: <Icon name={`slot_${s}`} scale={2} /> }))];
const rarityOptions = (): Option<GearRarity | 'all'>[] => [{ id: 'all', name: t('All') }, ...GEAR_RARITY_ORDER.map((r) => ({ id: r, name: GEAR_RARITY_NAME[r], icon: <span className={`hz-gem is-${r}`} /> }))];
const gearSetOptions = (): Option<GearSetId | 'all'>[] => [
  { id: 'all', name: t('All') },
  ...SET_ORDER.map((id) => ({ id, name: t(GEAR_SETS[id].name), icon: <img className="px" src={emblemArt(id)} width={32} height={32} alt="" draggable={false} /> })),
];
const autoSellOptions = (): Option<string>[] => [
  { id: '0', name: t('Off') },
  { id: '1', name: t('Common') },
  { id: '2', name: t('Up to Rare') },
  { id: '3', name: t('Up to Epic') },
];

const rank = (r: GearRarity) => GEAR_RARITY_ORDER.length - GEAR_RARITY_ORDER.indexOf(r);

const invTabs = (): { id: InventoryTab; name: string }[] => [
  { id: 'gear', name: t('Gear') },
  { id: 'artifacts', name: t('Artifacts') },
];

/** Nothing selected: where gear comes from and what the materials do. */
function Guide() {
  return (
    <div className="ip ip-guide mn-pane">
      <h3>{t('The armoury')}</h3>
      <p>
        {t('Waves drop gear: {chance} of normal waves, every elite, {midboss} pieces from the wave {wave} boss and {boss} from the stage boss.', { chance: pct(GEAR_DROPS.waves.normal.chance), midboss: GEAR_DROPS.waves.midboss.count, wave: BALANCE.wave.midbossAt, boss: GEAR_DROPS.waves.boss.count })}
      </p>
      <p className="accent-text">{t('Pick an item on the left to look after it.')}</p>
      <h3>{t('Materials')}</h3>
      <div className="ip-guide-list">
        {GEAR_MATERIALS.map((id) => (
          <div key={id} className="ip-guide-row">
            <Icon name={CURRENCIES[id].icon} scale={2} />
            <div>
              <b>{t(CURRENCIES[id].name)}</b>
              <p>{t(CURRENCIES[id].desc)}</p>
            </div>
            <Purse id={id} />
          </div>
        ))}
      </div>
      <p className="dim">{t('Upgrading can fail, but a failure never harms the item and makes the next try likelier. Locked items are safe from selling and salvaging.')}</p>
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
      show({ icon: 'gold', text: tn(ids.length, 'Sold {n} item for {gold} Gold', 'Sold {n} items for {gold} Gold', { gold: fmt(gold) }) });
    } else {
      const got = g.salvageGear(ids);
      audio.sfx(GEAR_SFX.salvage, { volume: 0.8 });
      audio.ui('coin');
      popRewards(el, got);
      show({
        icon: 'star_ore',
        text: got.aether
          ? tn(ids.length, 'Salvaged {n} item: +{ore} Star Ore, +{aether} Aether', 'Salvaged {n} items: +{ore} Star Ore, +{aether} Aether', { ore: fmt(got.star_ore ?? 0), aether: got.aether })
          : tn(ids.length, 'Salvaged {n} item: +{ore} Star Ore', 'Salvaged {n} items: +{ore} Star Ore', { ore: fmt(got.star_ore ?? 0) }),
      });
    }
    setChecked(new Set());
    setArmed(null);
  };

  const autoSquad = (el: HTMLElement) => {
    const g = useGame.getState();
    const n = g.autoEquip(g.team);
    if (n === 0) {
      audio.ui('mark');
      show({ icon: 'menu_heroes', text: t('The squad already wears the best gear in the bag') });
      return;
    }
    audio.sfx(GEAR_SFX.equip, { volume: 0.8 });
    audio.ui('levelUp', 0.4);
    el.animate([{ filter: 'brightness(1.6)' }, { filter: 'none' }], { duration: 300, easing: 'steps(3)' });
    show({ icon: 'menu_heroes', text: tn(n, 'Auto-equip changed {n} slot', 'Auto-equip changed {n} slots') });
  };

  const tabs = (
    <div className="mn-tabs inv-tabs">
      {invTabs().map((it) => (
        <Tip
          key={it.id}
          tip={
            it.id === 'gear' ? (
              t('Weapons and armour: upgrade, enhance and awaken them.')
            ) : (
              <>
                <b>{t('Artifacts')}</b>
                <p>{t('One per champion with {n} blue stars: strong boons, each paid for with a bane.', { n: ARTIFACT_RULES.awaken })}</p>
                {!raidsOpen && <p className="dim">{t('They come from raid chests: the Raids open later.')}</p>}
              </>
            )
          }
        >
          <button
            type="button"
            className={`mn-tab fx-tab ${tab === it.id ? 'is-on' : ''}`}
            data-tut={`inv-tab-${it.id}`}
            onMouseEnter={() => audio.ui('hover')}
            onClick={() => {
              if (tab === it.id) return;
              audio.ui('tick');
              endBulk();
              setTab(it.id);
            }}
          >
            {it.id === 'artifacts' && !raidsOpen && <Icon name="lock" scale={2} />}
            {it.name}
            {it.id === 'artifacts' && freshArtifacts > 0 && <span className="qz-dot">{freshArtifacts}</span>}
          </button>
        </Tip>
      ))}
    </div>
  );

  return (
    <MenuScreen id="inventory" title={t('Inventory')} tone="armoury">
      <div className="mn-page inv">
        {tab === 'artifacts' ? (
          <ArtifactsTab tabs={tabs} focus={askedTab === 'artifacts' ? focus : null} onNotice={show} />
        ) : (
          <>
            <div className="inv-bag">
              {tabs}
              <div className="mn-toolbar">
                <Select label={t('Slot')} all="all" value={slot} options={slotOptions()} onChange={setSlot} />
                <Select label={t('Rarity')} all="all" value={rarity} options={rarityOptions()} onChange={setRarity} />
                <Select label={t('Set')} all="all" value={setFilter} options={gearSetOptions()} onChange={setSetFilter} />
                <span className="mn-gap" />
                <Toggle on={hideWorn} onChange={setHideWorn} tip={t('Hide the items champions are wearing.')}>
                  {t('Hide worn')}
                </Toggle>
                <Select label={t('Sort')} value={sort} options={sortOptions()} onChange={setSort} right />
              </div>

              <div className="inv-scroll">
                <div className="inv-grid" data-tut="inv-grid">
                  {list.map((g) => (
                    <GearTile key={g.id} item={g} selected={!picking && g.id === selected} checked={picking ? checked.has(g.id) : undefined} className={picking && !free(g) ? 'is-blocked' : ''} onClick={(el) => click(g, el)} />
                  ))}
                </div>
                {list.length === 0 && (
                  <div className="mn-empty">
                    <p>{gear.length === 0 ? t('No gear yet. Waves drop it as the squad fights on.') : t('No items match these filters.')}</p>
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
                        {t('Clear the filters')}
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="inv-foot" data-tut="inv-foot">
                {picking ? (
                  <>
                    <span className="mn-label">
                      <T text="{n} picked" values={{ n: <b>{chosen.length}</b> }} />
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
                      {t('All shown')}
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
                      {t('None')}
                    </button>
                    <span className="mn-gap" />
                    <span className="dim">{mass === 'sell' ? t('Worth {gold} Gold', { gold: fmt(chosenGold) }) : t('Worth {ore} Star Ore', { ore: fmt(chosenOre) })}</span>
                    <Button small kind="iron" onClick={endBulk}>
                      {t('Done')}
                    </Button>
                  </>
                ) : (
                  <>
                    <Tip
                      tip={
                        <>
                          <b>{t('Bag')}</b>
                          <p>{t('Items nobody wears. When the bag is full, new drops are sold on the spot.')}</p>
                          <p className="dim">
                            {t('{shown} of {total} items shown, worn ones included.', { shown: list.length, total: gear.length })}
                          </p>
                        </>
                      }
                    >
                      <span className={`mn-label ${bag >= GEAR.bagSize ? 'inv-full' : ''}`}>
                        {t('Bag')}{' '}
                        <span className="num">
                          <b>{bag}</b> / {GEAR.bagSize}
                        </span>
                      </span>
                    </Tip>
                    <Select
                      label={t('Auto-sell')}
                      value={String(autoSell)}
                      options={autoSellOptions()}
                      onChange={(v) => useGame.getState().setAutoSell(Number(v))}
                      tip={
                        <>
                          <b>{t('Auto-sell')}</b>
                          <p>{t('Sells new drops of the chosen rarities the moment they drop, for gold. Items you already own are never touched.')}</p>
                        </>
                      }
                    />
                    <span className="mn-gap" />
                    <Tip
                      tip={
                        <>
                          <b>{t('Mass Sell')}</b>
                          <p>{t('Sell many items for gold at once: choose them by rarity, stars, level, slot, set and stats, or tick them by hand. Worn and locked items are never touched.')}</p>
                        </>
                      }
                    >
                      <Button small silent onClick={() => startMass('sell')}>
                        {t('Mass Sell')}
                      </Button>
                    </Tip>
                    <Tip
                      tip={
                        <>
                          <b>{t('Mass Salvage')}</b>
                          <p>{t('Salvage many items for Star Ore at once, chosen the same way. Your Mass Sell and Mass Salvage filters are kept apart and remembered.')}</p>
                        </>
                      }
                    >
                      <Button small silent kind="iron" onClick={() => startMass('salvage')}>
                        {t('Mass Salvage')}
                      </Button>
                    </Tip>
                    <Tip
                      tip={
                        <>
                          <b>{t('Auto-equip the squad')}</b>
                          <p>{t('Each squad champion, in squad order, puts on the strongest gear from the bag (set effects included). Gear on champions outside the squad is left alone.')}</p>
                        </>
                      }
                    >
                      <Button small kind="iron" silent onClick={(e) => autoSquad(e.currentTarget)}>
                        {t('Auto-equip squad')}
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
