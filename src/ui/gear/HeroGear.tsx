import { useMemo, useState, type ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { CHAMPION_BY_ID } from '@/data/champions';
import { featureLock } from '@/data/features';
import { ARTIFACTS, ARTIFACT_RULES } from '@/data/artifacts';
import { GEAR_SFX } from '@/data/fx';
import { GEAR_SETS, GEAR_SLOTS, SLOT_NAMES } from '@/data/gear';
import type { GearSlot } from '@/data/types';
import { gearTotals, type GearItem } from '@/engine/gear';
import { artifactOf } from '@/engine/artifacts';
import { useGame } from '@/game/store';
import { lockText } from '../SideMenu';
import { Button, Icon } from '../kit';
import { Tip } from '../tooltip';
import { openInventory } from '../uiStore';
import { refuse, useTreeTotals } from '../heroes/parts';
import { GEAR_RARITY_ORDER } from '../heroes/text';
import { BackLink } from '../menu/Menu';
import { Select, Toggle } from '../menu/Select';
import { ArtifactEffects, ArtifactSlotEmpty, ArtifactTile, useArtifactSource } from '../artifacts/parts';
import { Compare, Delta, EmptySlot, GearTile, ItemStats, SetList, TotalsList, itemName, powerDelta, setChanges, useWorn, withItem } from './parts';

/** What a click on the Gear tab can open a picker for: a gear slot or the artifact. */
export type Pickable = GearSlot | 'artifact';

/** A quiet text button for secondary actions. */
export function LinkButton({ tip, onClick, children }: { tip: ReactNode; onClick: (el: HTMLElement) => void; children: ReactNode }) {
  return (
    <Tip tip={tip}>
      <button type="button" className="mn-link" onMouseEnter={() => audio.ui('hover')} onClick={(e) => onClick(e.currentTarget)}>
        {children}
      </button>
    </Tip>
  );
}

/**
 * A champion's Gear tab: six slots and the artifact, the sets they make and
 * everything they add. Clicking a slot swaps the tab for the picker of that slot.
 */
export function HeroGear({ heroId, owned, picking, onPick }: { heroId: string; owned: boolean; picking: Pickable | null; onPick: (slot: Pickable | null) => void }) {
  const level = useGame((s) => s.player.level);
  const worn = useWorn(heroId);
  const artifact = useGame((s) => s.artifacts.find((a) => a.owner === heroId));
  const awaken = useGame((s) => s.heroes[heroId]?.awaken ?? 0);
  const source = useArtifactSource();
  const lock = featureLock('inventory', level);
  const def = CHAMPION_BY_ID[heroId];
  const bySlot = Object.fromEntries(worn.map((g) => [g.slot, g])) as Partial<Record<GearSlot, GearItem>>;
  const totals = useMemo(() => gearTotals(worn), [worn]);

  if (!owned || lock) {
    return (
      <div className="hc-tab hg-closed">
        <Icon name="menu_inventory" scale={4} />
        <p>{lock ? `Gear opens with the Inventory. ${lockText(lock)}` : `Summon ${def.name} to dress them in gear.`}</p>
      </div>
    );
  }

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
  };
  const canWear = awaken >= ARTIFACT_RULES.awaken;
  const pickArtifact = (el: HTMLElement) => {
    if (!canWear) return refuse(el);
    audio.ui('open');
    onPick('artifact');
  };
  const art = artifact ? ARTIFACTS[artifact.def] : null;

  return (
    <div className="hc-tab hg">
      <div className="mn-toolbar">
        <p className="dim">Click a slot to choose what {def.name} wears.</p>
        <span className="mn-gap" />
        <LinkButton tip="Take everything off: it goes back to the bag." onClick={strip}>
          Unequip all
        </LinkButton>
        <LinkButton
          tip="Open the Inventory to upgrade, sell and salvage."
          onClick={() => {
            audio.ui('open');
            openInventory(null);
          }}
        >
          Inventory <Icon name="arrow_right" scale={2} />
        </LinkButton>
        <Tip
          tip={
            <>
              <b>Auto-equip</b>
              <p>Puts on the strongest gear from the bag for {def.name}, set effects included. Items other champions wear are left alone.</p>
            </>
          }
        >
          <Button small silent kind="iron" onClick={(e) => auto(e.currentTarget)}>
            Auto-equip
          </Button>
        </Tip>
      </div>
      <div className="hg-slots">
        {GEAR_SLOTS.map((slot) => {
          const item = bySlot[slot];
          const pick = () => {
            audio.ui('open');
            onPick(slot);
          };
          return item ? (
            <GearTile key={slot} item={item} showOwner={false} selected={picking === slot} onClick={pick} />
          ) : (
            <Tip key={slot} tip={`Empty ${SLOT_NAMES[slot].toLowerCase()} slot: pick something to wear.`}>
              <EmptySlot slot={slot} selected={picking === slot} onClick={pick} />
            </Tip>
          );
        })}
        <span className="hg-sep" />
        {artifact ? (
          <ArtifactTile item={artifact} showOwner={false} selected={picking === 'artifact'} onClick={pickArtifact} />
        ) : (
          <Tip
            tip={
              <>
                <b>Artifact</b>
                <p>One artifact per champion: one or two strong boons, paid for with one or two banes.</p>
                {canWear ? (
                  <p className="accent-text">Empty: pick an artifact to wear.</p>
                ) : (
                  <p className="hz-reason">
                    Needs {ARTIFACT_RULES.awaken} blue stars: {def.name} has {awaken}. Awaken it on the Overview tab.
                  </p>
                )}
                <p className="dim">{source}</p>
              </>
            }
          >
            <ArtifactSlotEmpty locked={!canWear} selected={picking === 'artifact'} onClick={pickArtifact} />
          </Tip>
        )}
      </div>
      <div className="hg-info">
        <div className="hg-col">
          <h3>Sets</h3>
          <SetList items={worn} />
        </div>
        <div className="hg-col">
          <h3>Gear adds</h3>
          <TotalsList totals={totals} />
        </div>
        <div className="hg-col">
          <h3>Artifact</h3>
          {art ? (
            <div className="hg-art">
              <b className={`rar-${art.rarity}`}>{art.name}</b>
              <ArtifactEffects def={art} />
            </div>
          ) : (
            <p className="dim gs-none">{canWear ? `None worn. ${source}` : `Opens at ${ARTIFACT_RULES.awaken} blue stars (${def.name} has ${awaken}).`}</p>
          )}
        </div>
      </div>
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
const rank = (g: GearItem) => GEAR_RARITY_ORDER.length - GEAR_RARITY_ORDER.indexOf(g.rarity);

/** Everything that fits one slot of a champion, best first, with what it would change. */
export function GearPicker({ heroId, slot, onClose }: { heroId: string; slot: GearSlot; onClose: () => void }) {
  const def = CHAMPION_BY_ID[heroId];
  const p = useGame((s) => s.heroes[heroId]);
  const gear = useGame((s) => s.gear);
  const artifact = useGame((s) => artifactOf(s, heroId));
  const worn = useWorn(heroId);
  const tree = useTreeTotals();
  const [withOthers, setWithOthers] = useState(false);
  const [sort, setSort] = useState<PickSort>('power');
  const current = worn.find((g) => g.slot === slot);

  const rows = useMemo(() => {
    if (!def || !p) return [];
    const list = gear.filter((g) => g.slot === slot && g.owner !== heroId && (withOthers || !g.owner)).map((item) => ({ item, gain: powerDelta(def, p, worn, item, tree, artifact) }));
    const by: Record<PickSort, (a: (typeof list)[number], b: (typeof list)[number]) => number> = {
      power: (a, b) => b.gain - a.gain,
      rarity: (a, b) => rank(b.item) - rank(a.item) || b.gain - a.gain,
      stars: (a, b) => b.item.stars - a.item.stars || b.gain - a.gain,
      level: (a, b) => b.item.level - a.item.level || b.gain - a.gain,
    };
    return list.sort(by[sort]);
  }, [gear, slot, heroId, withOthers, def, p, worn, sort, tree, artifact]);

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
    <div className="hc-tab gp">
      <div className="mn-toolbar">
        <BackLink onClick={onClose}>All gear</BackLink>
        <span className="gp-title">
          <Icon name={`slot_${slot}`} scale={2} />
          <span>
            {SLOT_NAMES[slot]} for <b className={`rar-${def.rarity}`}>{def.name}</b>
          </span>
        </span>
        <span className="mn-gap" />
        <Toggle on={withOthers} onChange={setWithOthers} tip="Also list items other champions wear. Taking one moves it over.">
          Worn by others
        </Toggle>
        <Select label="Sort" value={sort} options={PICK_SORTS} onChange={setSort} right />
      </div>

      {current && (
        <div className="gp-row is-current mn-pane">
          <GearTile item={current} showOwner={false} />
          <div className="gp-stats">
            <ItemStats item={current} upcoming={false} />
          </div>
          <div className="gp-side">
            <span className="accent-text">Wearing now</span>
            <span className="gp-btns">
              <LinkButton
                tip="Open this item in the Inventory to upgrade it."
                onClick={() => {
                  audio.ui('open');
                  openInventory(current.id);
                }}
              >
                Upgrade
              </LinkButton>
              <Button small kind="red" silent onClick={unequip}>
                Unequip
              </Button>
            </span>
          </div>
        </div>
      )}

      <div className="gp-list">
        {rows.map(({ item, gain }) => {
          const after = withItem(worn, item);
          const { gained, lost } = setChanges(worn, after);
          const owner = item.owner ? CHAMPION_BY_ID[item.owner] : null;
          return (
            <div key={item.id} className="gp-row">
              <GearTile item={item} tip={<Compare def={def} p={p} before={worn} after={after} artifact={artifact} title={`${def.name} with ${itemName(item)}`} />} onClick={() => equip(item)} />
              <div className="gp-stats">
                <ItemStats item={item} upcoming={false} />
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
                <Button small kind={gain > 0 ? 'ember' : 'iron'} silent onClick={() => equip(item)}>
                  {owner ? 'Take' : 'Equip'}
                </Button>
              </div>
            </div>
          );
        })}
        {rows.length === 0 && (
          <div className="mn-empty">
            No {SLOT_NAMES[slot].toLowerCase()} {withOthers ? 'anywhere' : 'in the bag'} yet.
            <br />
            <span className="dim">Waves drop gear as the squad fights on.</span>
          </div>
        )}
      </div>
    </div>
  );
}
