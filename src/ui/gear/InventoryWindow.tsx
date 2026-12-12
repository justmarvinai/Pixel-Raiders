import { useEffect, useMemo, useState } from 'react';
import { audio } from '@/audio/audio';
import { CURRENCIES, GEAR_MATERIALS } from '@/data/currencies';
import { GEAR_SFX } from '@/data/fx';
import { BALANCE } from '@/data/balance';
import { GEAR, GEAR_DROPS, GEAR_SETS, GEAR_SLOTS, SET_ORDER, SLOT_NAMES } from '@/data/gear';
import type { GearSetId, GearSlot, Rarity } from '@/data/types';
import { bagCount } from '@/engine/account';
import { salvageOre, sellValue, type GearItem } from '@/engine/gear';
import { fmt, pct } from '@/game/format';
import { useGame } from '@/game/store';
import { FIELD } from '../BattleCanvas';
import { Button, Icon } from '../kit';
import { Tip } from '../tooltip';
import { closeWindow, useUi } from '../uiStore';
import { Chip, Purse, SortSelect, refuse, toggle } from '../heroes/parts';
import { RARITY_INFO, RARITY_ORDER } from '../heroes/text';
import { ItemPanel, precious, type Notice } from './ItemPanel';
import { GearTile } from './parts';

type SortKey = 'newest' | 'rarity' | 'stars' | 'level' | 'set' | 'slot';
const SORTS: { id: SortKey; name: string }[] = [
  { id: 'newest', name: 'Newest' },
  { id: 'rarity', name: 'Rarity' },
  { id: 'stars', name: 'Stars' },
  { id: 'level', name: 'Level' },
  { id: 'set', name: 'Set' },
  { id: 'slot', name: 'Slot' },
];

type SetFilter = GearSetId | 'all';
const SET_OPTIONS: { id: SetFilter; name: string }[] = [{ id: 'all', name: 'All sets' }, ...SET_ORDER.map((id) => ({ id, name: GEAR_SETS[id].name }))];

const AUTO_SELL: { id: string; name: string }[] = [
  { id: '0', name: 'Off' },
  { id: '1', name: 'Common' },
  { id: '2', name: 'Up to Rare' },
  { id: '3', name: 'Up to Epic' },
];

const rank = (r: Rarity) => RARITY_ORDER.length - RARITY_ORDER.indexOf(r);

/** Nothing selected: what the bag is and what the materials do. */
function Guide() {
  return (
    <div className="ip ip-guide">
      <p className="accent-text ip-guide-title">The armoury</p>
      <p>
        Waves drop gear: {pct(GEAR_DROPS.waves.normal.chance)} of normal waves, every elite, {GEAR_DROPS.waves.midboss.count} pieces from the wave {BALANCE.wave.midbossAt} boss and {GEAR_DROPS.waves.boss.count} from the stage boss. Pick an
        item to look after it.
      </p>
      <div className="ip-guide-list">
        {GEAR_MATERIALS.map((id) => (
          <div key={id} className="ip-guide-row f-inset">
            <Icon name={CURRENCIES[id].icon} scale={3} />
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
 * The Inventory: every item the account owns, worn or in the bag, with filters,
 * one item in detail on the right, and bulk selling and salvaging.
 */
export function InventoryWindow() {
  const gear = useGame((s) => s.gear);
  const autoSell = useGame((s) => s.autoSell);
  const focus = useUi((s) => s.itemFocus);
  const [selected, setSelected] = useState<number | null>(() => focus ?? null);
  const [slots, setSlots] = useState<Set<GearSlot>>(new Set());
  const [rarities, setRarities] = useState<Set<Rarity>>(new Set());
  const [setFilter, setSetFilter] = useState<SetFilter>('all');
  const [sort, setSort] = useState<SortKey>('newest');
  const [hideWorn, setHideWorn] = useState(false);
  const [picking, setPicking] = useState(false);
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [armed, setArmed] = useState<'sell' | 'salvage' | null>(null);
  const [notice, setNotice] = useState<(Notice & { n: number }) | null>(null);

  useEffect(() => {
    audio.ui('open');
    // Everything shown counts as seen once the window closes.
    return () => {
      const g = useGame.getState();
      g.seeGear(g.gear.filter((x) => x.fresh).map((x) => x.id));
    };
  }, []);
  useEffect(() => {
    if (focus != null) setSelected(focus);
  }, [focus]);
  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(null), 3000);
    return () => window.clearTimeout(t);
  }, [armed]);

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
      .filter((g) => (slots.size === 0 || slots.has(g.slot)) && (rarities.size === 0 || rarities.has(g.rarity)) && (setFilter === 'all' || g.set === setFilter) && !(hideWorn && g.owner))
      .sort((a, b) => by[sort](a, b) || b.id - a.id);
  }, [gear, slots, rarities, setFilter, sort, hideWorn]);

  const item = selected != null ? gear.find((g) => g.id === selected) : undefined;
  const bag = bagCount({ gear });
  const chosen = gear.filter((g) => checked.has(g.id));
  const chosenGold = chosen.reduce((n, g) => n + sellValue(g), 0);
  const chosenOre = chosen.reduce((n, g) => n + salvageOre(g), 0);
  const free = (g: GearItem) => !g.locked && !g.owner;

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
  const bulk = (kind: 'sell' | 'salvage', el: HTMLElement) => {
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
      show({ icon: 'gold', text: `Sold ${ids.length} item${ids.length > 1 ? 's' : ''} for ${fmt(gold)} Gold` });
    } else {
      const got = g.salvageGear(ids);
      audio.sfx(GEAR_SFX.salvage, { volume: 0.8 });
      audio.ui('coin');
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

  return (
    <section className="hz inv f-panel" style={{ left: FIELD.x, top: FIELD.y, width: FIELD.w, height: FIELD.h }}>
      <header className="hz-head">
        <div className="hz-title f-banner">Inventory</div>
        <Tip
          tip={
            <>
              <b>Bag</b>
              <p>Items nobody wears. When the bag is full, new drops are sold on the spot.</p>
            </>
          }
        >
          <span className={`inv-bag ${bag >= GEAR.bagSize ? 'is-full' : ''}`}>
            <Icon name="menu_inventory" scale={2} />
            {bag} / {GEAR.bagSize}
          </span>
        </Tip>
        <span className="inv-purses">
          {GEAR_MATERIALS.map((id) => (
            <Purse key={id} id={id} />
          ))}
        </span>
        <Tip
          tip={
            <>
              <b>Auto-sell</b>
              <p>Sells new drops of the chosen rarities the moment they drop, for gold. Items you already own are never touched.</p>
            </>
          }
        >
          <SortSelect
            label="Auto-sell"
            value={String(autoSell)}
            options={AUTO_SELL}
            onChange={(v) => {
              useGame.getState().setAutoSell(Number(v));
            }}
          />
        </Tip>
        <Tip tip="Back to the battle (Esc)">
          <button
            type="button"
            className="icon-btn hz-close"
            onMouseEnter={() => audio.ui('hover')}
            onClick={() => {
              audio.ui('close');
              closeWindow();
            }}
          >
            <Icon name="cross" scale={3} />
          </button>
        </Tip>
      </header>

      <div className="hz-body">
        <div className="hz-collection inv-list">
          <div className="hz-filters">
            <div className="hz-chips">
              {GEAR_SLOTS.map((slot) => (
                <Chip key={slot} on={slots.has(slot)} onClick={() => setSlots(toggle(slots, slot))} tip={SLOT_NAMES[slot]}>
                  <Icon name={`slot_${slot}`} scale={2} />
                </Chip>
              ))}
            </div>
            <div className="hz-chips">
              {[...RARITY_ORDER].reverse().map((r) => (
                <Chip key={r} on={rarities.has(r)} onClick={() => setRarities(toggle(rarities, r))} tip={RARITY_INFO[r].name}>
                  <span className={`hz-gem is-${r}`} />
                </Chip>
              ))}
            </div>
            <SortSelect label="Set" value={setFilter} options={SET_OPTIONS} onChange={setSetFilter} />
            <SortSelect value={sort} options={SORTS} onChange={setSort} />
          </div>

          <div className="hz-grid-wrap">
            <div className="hz-grid inv-grid">
              {list.map((g) => (
                <GearTile
                  key={g.id}
                  item={g}
                  selected={!picking && g.id === selected}
                  checked={picking ? checked.has(g.id) : undefined}
                  className={picking && !free(g) ? 'is-blocked' : ''}
                  onClick={(el) => click(g, el)}
                />
              ))}
              {list.length === 0 && <div className="hz-empty">{gear.length === 0 ? 'No gear yet. Waves drop it as the squad fights on.' : 'No items match these filters.'}</div>}
            </div>
          </div>

          <div className="inv-foot">
            {picking ? (
              <>
                <span className="inv-count">
                  <b>{chosen.length}</b> selected
                </span>
                <Button
                  small
                  onClick={() => {
                    setChecked(new Set(list.filter(free).map((g) => g.id)));
                    setArmed(null);
                  }}
                >
                  All shown
                </Button>
                <Button
                  small
                  onClick={() => {
                    setChecked(new Set());
                    setArmed(null);
                  }}
                >
                  None
                </Button>
                <span className="inv-gap" />
                <Button small silent kind={armed === 'sell' ? 'red' : 'ember'} className={chosen.length ? '' : 'is-off'} onClick={(e) => bulk('sell', e.currentTarget)}>
                  {armed === 'sell' ? 'Sure? Sell' : 'Sell'} <Icon name="gold" scale={2} /> {fmt(chosenGold)}
                </Button>
                <Button small silent kind={armed === 'salvage' ? 'red' : 'blue'} className={chosen.length ? '' : 'is-off'} onClick={(e) => bulk('salvage', e.currentTarget)}>
                  {armed === 'salvage' ? 'Sure? Salvage' : 'Salvage'} <Icon name="star_ore" scale={2} /> {fmt(chosenOre)}
                </Button>
                <Button
                  small
                  kind="blue"
                  onClick={() => {
                    setPicking(false);
                    setChecked(new Set());
                    setArmed(null);
                  }}
                >
                  Done
                </Button>
              </>
            ) : (
              <>
                <span className="inv-count">
                  <b>{list.length}</b> of {gear.length} items
                </span>
                <Chip on={hideWorn} onClick={() => setHideWorn(!hideWorn)} tip={hideWorn ? 'Show worn items too' : 'Hide items champions are wearing'} className="inv-worn">
                  <Icon name="menu_heroes" scale={2} />
                </Chip>
                <span className="inv-gap" />
                <Tip
                  tip={
                    <>
                      <b>Auto-equip the squad</b>
                      <p>Each squad champion, in squad order, puts on the strongest gear from the bag (set effects included). Gear on champions outside the squad is left alone.</p>
                    </>
                  }
                >
                  <Button small kind="blue" silent onClick={(e) => autoSquad(e.currentTarget)}>
                    Auto-equip squad
                  </Button>
                </Tip>
                <Tip
                  tip={
                    <>
                      <b>Sell or salvage many</b>
                      <p>Tick items, then sell them for gold or salvage them for Star Ore. Worn and locked items cannot be picked.</p>
                    </>
                  }
                >
                  <Button
                    small
                    onClick={() => {
                      setPicking(true);
                      setChecked(new Set());
                    }}
                  >
                    Sell or salvage many
                  </Button>
                </Tip>
              </>
            )}
          </div>
        </div>

        <div className="hz-detail">{item ? <ItemPanel item={item} onNotice={show} /> : <Guide />}</div>
      </div>

      {notice && (
        <div key={notice.n} className="inv-notice f-tooltip" onAnimationEnd={() => setNotice(null)}>
          <Icon name={notice.icon} scale={2} />
          {notice.text}
        </div>
      )}
    </section>
  );
}
