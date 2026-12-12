import { useMemo, useState, type ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { CHAMPION_BY_ID } from '@/data/champions';
import { featureLock } from '@/data/features';
import { GEAR_SFX } from '@/data/fx';
import { GEAR_SETS, GEAR_SLOTS, SLOT_NAMES } from '@/data/gear';
import type { GearSlot } from '@/data/types';
import { gearTotals, type GearItem } from '@/engine/gear';
import { useGame } from '@/game/store';
import { lockText } from '../SideMenu';
import { Button, Icon } from '../kit';
import { Tip } from '../tooltip';
import { openInventory } from '../uiStore';
import { Chip, SortSelect, refuse } from '../heroes/parts';
import { RARITY_ORDER } from '../heroes/text';
import { Compare, Delta, EmptySlot, GearTile, ItemStats, SetList, TotalsList, itemName, powerDelta, setChanges, useWorn, withItem } from './parts';

/** Small text buttons for block headers. */
function Mini({ tip, onClick, children, className = '' }: { tip: ReactNode; onClick: (el: HTMLElement) => void; children: ReactNode; className?: string }) {
  return (
    <Tip tip={tip}>
      <button type="button" className={`icon-btn hz-mini ${className}`} onMouseEnter={() => audio.ui('hover')} onClick={(e) => onClick(e.currentTarget)}>
        {children}
      </button>
    </Tip>
  );
}

/**
 * A champion's Gear tab: six slots, the sets they make and everything the gear
 * adds. Clicking a slot opens the picker on the left.
 */
export function HeroGear({ heroId, owned, picking, onPick, tabs }: { heroId: string; owned: boolean; picking: GearSlot | null; onPick: (slot: GearSlot | null) => void; tabs: ReactNode }) {
  const level = useGame((s) => s.player.level);
  const worn = useWorn(heroId);
  const lock = featureLock('inventory', level);
  const def = CHAMPION_BY_ID[heroId];
  const bySlot = Object.fromEntries(worn.map((g) => [g.slot, g])) as Partial<Record<GearSlot, GearItem>>;
  const totals = useMemo(() => gearTotals(worn), [worn]);

  const auto = (el: HTMLElement) => {
    const n = useGame.getState().autoEquip([heroId]);
    if (n === 0) {
      audio.ui('mark');
      el.animate([{ filter: 'brightness(1.6)' }, { filter: 'none' }], { duration: 300, easing: 'steps(3)' });
      return;
    }
    audio.sfx(GEAR_SFX.equip, { volume: 0.8 });
    audio.ui('levelUp', 0.4);
  };
  const strip = (el: HTMLElement) => {
    if (useGame.getState().unequipAll(heroId) === 0) return refuse(el);
    audio.sfx(GEAR_SFX.unequip, { volume: 0.8 });
    onPick(null);
  };

  const open = owned && !lock;
  return (
    <div className="hz-skills hg f-inset">
      <div className="hz-skills-head">
        {tabs}
        {open && (
          <span className="hg-tools">
            <Mini
              tip={
                <>
                  <b>Auto-equip</b>
                  <p>Puts on the strongest gear from the bag for {def.name}, set effects included. Items other champions wear are left alone.</p>
                </>
              }
              onClick={auto}
            >
              Auto-equip
            </Mini>
            <Mini tip="Take everything off: it goes back to the bag." onClick={strip}>
              Unequip all
            </Mini>
            <Mini
              tip="Open the Inventory to upgrade, sell and salvage."
              onClick={() => {
                audio.ui('open');
                openInventory(picking ? (bySlot[picking]?.id ?? null) : null);
              }}
            >
              Inventory <Icon name="arrow_right" scale={2} />
            </Mini>
          </span>
        )}
      </div>
      {!open ? (
        <div className="hg-closed">
          <Icon name="menu_inventory" scale={4} />
          <p>{lock ? `Gear opens with the Inventory. ${lockText(lock)}` : `Summon ${def.name} to dress them in gear.`}</p>
        </div>
      ) : (
        <>
          <div className="hg-slots">
            {GEAR_SLOTS.map((slot) => {
              const item = bySlot[slot];
              const pick = () => {
                audio.ui(picking === slot ? 'close' : 'open');
                onPick(picking === slot ? null : slot);
              };
              return item ? (
                <GearTile key={slot} item={item} showOwner={false} selected={picking === slot} onClick={pick} />
              ) : (
                <Tip key={slot} tip={`Empty ${SLOT_NAMES[slot]} slot: pick something to wear.`}>
                  <EmptySlot slot={slot} selected={picking === slot} onClick={pick} />
                </Tip>
              );
            })}
          </div>
          <div className="hg-info">
            <div className="hg-col">
              <div className="hg-col-head dim">Sets</div>
              <SetList items={worn} />
            </div>
            <div className="hg-col">
              <div className="hg-col-head dim">Gear adds</div>
              <TotalsList totals={totals} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

type PickSort = 'power' | 'rarity' | 'stars' | 'level';
const PICK_SORTS: { id: PickSort; name: string }[] = [
  { id: 'power', name: 'Power gain' },
  { id: 'rarity', name: 'Rarity' },
  { id: 'stars', name: 'Stars' },
  { id: 'level', name: 'Level' },
];
const rank = (g: GearItem) => RARITY_ORDER.length - RARITY_ORDER.indexOf(g.rarity);

/** Everything that fits one slot of a champion, best first, with what it would change. */
export function GearPicker({ heroId, slot, onClose }: { heroId: string; slot: GearSlot; onClose: () => void }) {
  const def = CHAMPION_BY_ID[heroId];
  const p = useGame((s) => s.heroes[heroId]);
  const gear = useGame((s) => s.gear);
  const worn = useWorn(heroId);
  const [withOthers, setWithOthers] = useState(false);
  const [sort, setSort] = useState<PickSort>('power');
  const current = worn.find((g) => g.slot === slot);

  const rows = useMemo(() => {
    const list = gear.filter((g) => g.slot === slot && g.owner !== heroId && (withOthers || !g.owner)).map((item) => ({ item, gain: powerDelta(def, p, worn, item) }));
    const by: Record<PickSort, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
      power: (a, b) => b.gain - a.gain,
      rarity: (a, b) => rank(b.item) - rank(a.item) || b.gain - a.gain,
      stars: (a, b) => b.item.stars - a.item.stars || b.gain - a.gain,
      level: (a, b) => b.item.level - a.item.level || b.gain - a.gain,
    };
    return list.sort(by[sort]);
  }, [gear, slot, heroId, withOthers, def, p, worn, sort]);

  if (!def || !p) return null;

  const equip = (item: GearItem) => {
    useGame.getState().equipGear(item.id, heroId);
    audio.sfx(GEAR_SFX.equip, { volume: 0.8 });
    audio.ui('mark', 0.6);
  };
  const unequip = () => {
    if (!current || !useGame.getState().unequipGear(current.id)) return;
    audio.sfx(GEAR_SFX.unequip, { volume: 0.8 });
  };

  return (
    <div className="hz-collection gp">
      <div className="hz-filters gp-head">
        <span className="gp-title">
          <Icon name={`slot_${slot}`} scale={2} />
          <span>
            {SLOT_NAMES[slot]} for <b className={`rar-${def.rarity}`}>{def.name}</b>
          </span>
        </span>
        <span className="gp-tools">
          <Chip on={withOthers} onClick={() => setWithOthers(!withOthers)} tip={withOthers ? 'Hide items other champions wear' : 'Also show items other champions wear (they would move over)'}>
            <Icon name="menu_heroes" scale={2} />
          </Chip>
          <SortSelect value={sort} options={PICK_SORTS} onChange={setSort} />
          <Tip tip="Back to the collection">
            <button
              type="button"
              className="icon-btn hz-chip"
              onMouseEnter={() => audio.ui('hover')}
              onClick={() => {
                audio.ui('close');
                onClose();
              }}
            >
              <Icon name="cross" scale={2} />
            </button>
          </Tip>
        </span>
      </div>

      {current && (
        <div className="gp-current f-inset">
          <GearTile item={current} showOwner={false} />
          <div className="gp-stats">
            <ItemStats item={current} />
          </div>
          <div className="gp-side">
            <span className="accent-text">Wearing now</span>
            <span className="gp-btns">
              <Button small kind="red" silent onClick={unequip}>
                Unequip
              </Button>
              <Button
                small
                kind="blue"
                onClick={() => {
                  audio.ui('open');
                  openInventory(current.id);
                }}
              >
                Upgrade
              </Button>
            </span>
          </div>
        </div>
      )}

      <div className="hz-grid-wrap">
        <div className="gp-list">
          {rows.map(({ item, gain }) => {
            const after = withItem(worn, item);
            const { gained, lost } = setChanges(worn, after);
            const owner = item.owner ? CHAMPION_BY_ID[item.owner] : null;
            return (
              <div key={item.id} className="gp-row">
                <GearTile item={item} tip={<Compare def={def} p={p} before={worn} after={after} title={`${def.name} with ${itemName(item)}`} />} onClick={() => equip(item)} />
                <div className="gp-stats">
                  <ItemStats item={item} />
                </div>
                <div className="gp-side">
                  <span className="gp-gain">
                    <Icon name="power" scale={2} /> <Delta v={gain} />
                  </span>
                  {gained.map((s) => (
                    <span key={`g-${s.set}`} className="gc-gain gp-note">
                      Completes {GEAR_SETS[s.set].name}
                    </span>
                  ))}
                  {lost.map((s) => (
                    <span key={`l-${s.set}`} className="gc-loss gp-note">
                      Breaks {GEAR_SETS[s.set].name}
                    </span>
                  ))}
                  {owner && <span className="dim gp-note">Worn by {owner.name}</span>}
                  <Button small kind={gain > 0 ? 'ember' : 'blue'} silent className={gain > 0 ? 'hz-go' : ''} onClick={() => equip(item)}>
                    {owner ? 'Take' : 'Equip'}
                  </Button>
                </div>
              </div>
            );
          })}
          {rows.length === 0 && (
            <div className="hz-empty">
              No {SLOT_NAMES[slot].toLowerCase()} {withOthers ? 'anywhere' : 'in the bag'} yet.
              <br />
              <span className="dim">Waves drop gear as the squad fights on.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
