import { useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { CHAMPIONS, CHAMPION_BY_ID } from '@/data/champions';
import { GEAR_SFX } from '@/data/fx';
import { GEAR, GEAR_SETS, SLOT_NAMES } from '@/data/gear';
import type { Drops } from '@/data/currencies';
import { awakenGearCheck, enhanceGearCheck, upgradeGearCheck } from '@/engine/account';
import { mainValue, salvageOre, sellValue, upgradeChance, type GearItem } from '@/engine/gear';
import { championPower } from '@/engine/stats';
import { fmt, pct } from '@/game/format';
import { useGame } from '@/game/store';
import { Bar, Button, ChampionSprite, Icon, Stars } from '../kit';
import { Tip } from '../tooltip';
import { Price, Purse, refuse, useAccount, useTreeTotals } from '../heroes/parts';
import { GEAR_RARITY_NAME } from '../heroes/text';
import { BackLink } from '../menu/Menu';
import { useArtifactBy } from '../artifacts/parts';
import { LinkButton } from './HeroGear';
import { Compare, Delta, GEAR_PX, ItemStats, SetLine, gearArt, itemName, statParts, useWornBy, withItem } from './parts';

/** Something to show briefly in the window: a sale, a salvage. */
export type Notice = { icon: string; text: string };

type Fx = { kind: 'up' | 'fail' | 'enhance' | 'awaken'; text: string; n: number };

/** Items worth a second click before they are sold or salvaged. */
export const precious = (g: GearItem) => g.rarity === 'epic' || g.rarity === 'legendary' || g.rarity === 'mythical' || g.level >= 10 || g.stars >= 5 || g.awaken > 0;

/** The next level that adds or boosts a substat. */
const nextMilestone = (level: number) => GEAR.subLevels.find((l) => l > level) ?? GEAR.maxLevel;

type Work = 'upgrade' | 'enhance' | 'awaken';
const WORK: { id: Work; name: string }[] = [
  { id: 'upgrade', name: 'Upgrade' },
  { id: 'enhance', name: 'Enhance' },
  { id: 'awaken', name: 'Awaken' },
];

/** Who could wear the item, with what it would do to their power. */
function ChooseChampion({ item, onDone }: { item: GearItem; onDone: () => void }) {
  const heroes = useGame((s) => s.heroes);
  const team = useGame((s) => s.team);
  const worn = useWornBy();
  const arts = useArtifactBy();
  const tree = useTreeTotals();
  const rows = CHAMPIONS.filter((c) => heroes[c.id] && c.id !== item.owner)
    .map((def) => {
      const p = heroes[def.id];
      const mine = worn[def.id] ?? [];
      const now = championPower(def, p, mine, tree, arts[def.id]);
      return { def, p, mine, now, gain: championPower(def, p, withItem(mine, item), tree, arts[def.id]) - now, slot: team.indexOf(def.id) };
    })
    .sort((a, b) => Number(b.slot >= 0) - Number(a.slot >= 0) || (a.slot >= 0 && b.slot >= 0 ? a.slot - b.slot : b.gain - a.gain));

  const equip = (heroId: string) => {
    useGame.getState().equipGear(item.id, heroId);
    audio.sfx(GEAR_SFX.equip, { volume: 0.8 });
    audio.ui('mark', 0.6);
    onDone();
  };

  return (
    <div className="ip-choose">
      <div className="ip-choose-head">
        <BackLink onClick={onDone}>Back</BackLink>
        <span>{item.owner ? 'Move to…' : 'Equip on…'}</span>
        <span className="dim">Power change if they wear it</span>
      </div>
      <div className="ip-choose-list">
        {rows.map(({ def, p, mine, now, gain, slot }) => (
          <Tip key={def.id} block tip={<Compare def={def} p={p} before={mine} after={withItem(mine, item)} artifact={arts[def.id]} title={`${def.name} with ${itemName(item)}`} />}>
            <button
              type="button"
              className="ip-choose-row"
              onMouseEnter={() => audio.ui('hover')}
              onClick={() => {
                audio.ui('click');
                equip(def.id);
              }}
            >
              <ChampionSprite def={def} scale={2} />
              <span className={`ip-choose-name rar-${def.rarity}`}>{def.name}</span>
              <span className="dim">Lv {p.level}</span>
              {slot >= 0 ? <span className="ip-squad-tag">Squad {slot + 1}</span> : <span />}
              <span className="ip-choose-power">
                <Icon name="power" scale={2} />
                {fmt(now)}
              </span>
              <Delta v={gain} />
            </button>
          </Tip>
        ))}
        {rows.length === 0 && <p className="dim ip-choose-none">Nobody else to give it to yet.</p>}
      </div>
    </div>
  );
}

/**
 * One item in full: stats, set, who wears it, and the three upgrade tracks
 * (upgrade, enhance, awaken), then selling and salvaging.
 */
export function ItemPanel({ item, onNotice }: { item: GearItem; onNotice: (n: Notice) => void }) {
  const acc = useAccount();
  const g = useGame.getState;
  const [fx, setFx] = useState<Fx | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [armed, setArmed] = useState<'sell' | 'salvage' | null>(null);
  const [work, setWork] = useState<Work>('upgrade');

  useEffect(() => {
    setChoosing(false);
    setArmed(null);
    setFx(null);
    if (item.fresh) g().seeGear([item.id]);
  }, [item.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!armed) return;
    const t = window.setTimeout(() => setArmed(null), 3000);
    return () => window.clearTimeout(t);
  }, [armed]);

  const play = (kind: Fx['kind'], text: string) => setFx((prev) => ({ kind, text, n: (prev?.n ?? 0) + 1 }));
  const owner = item.owner ? CHAMPION_BY_ID[item.owner] : null;
  const up = upgradeGearCheck(acc, item.id);
  const enh = enhanceGearCheck(acc, item.id);
  const awk = awakenGearCheck(acc, item.id);
  const maxed = item.level >= GEAR.maxLevel;
  const target = nextMilestone(item.level);
  const blocked = item.locked ? 'Locked items cannot be sold or salvaged. Unlock it first.' : owner ? `${owner.name} is wearing it. Unequip it first.` : null;
  const gold = sellValue(item);
  const ore = salvageOre(item);
  const aetherChance = GEAR.salvage.aether[item.rarity];

  const attempt = (el: HTMLElement, to: number) => {
    let ok = 0;
    let failed = 0;
    for (;;) {
      const cur = g().gear.find((x) => x.id === item.id);
      if (!cur || cur.level >= to) break;
      const res = g().upgradeGear(item.id);
      if (res === null) break;
      if (res === 'success') ok++;
      else failed++;
      if (to === cur.level + 1 && res === 'fail') break;
    }
    if (ok + failed === 0) return refuse(el);
    const now = g().gear.find((x) => x.id === item.id)!;
    if (ok > 0) {
      audio.sfx(GEAR_SFX.upgrade, { volume: 0.9 });
      audio.ui('levelUp', 0.5);
      play('up', failed > 0 ? `+${now.level}! (${failed} failed)` : `+${now.level}!`);
    } else {
      audio.sfx(GEAR_SFX.upgradeFail, { volume: 0.9 });
      play('fail', `Failed: next try ${pct(upgradeChance(now))}`);
    }
  };

  const doEnhance = (el: HTMLElement) => {
    if (!g().enhanceGear(item.id)) return refuse(el);
    audio.sfx(GEAR_SFX.enhance, { volume: 0.9 });
    audio.ui('levelUp');
    play('enhance', `${item.stars + 1} stars!`);
  };
  const doAwaken = (el: HTMLElement) => {
    if (!g().awakenGear(item.id)) return refuse(el);
    audio.sfx(GEAR_SFX.awaken, { volume: 0.9 });
    audio.ui('victory', 0.6);
    play('awaken', 'Awakened!');
  };
  const doLock = () => {
    g().lockGear(item.id, !item.locked);
    audio.sfx(GEAR_SFX.lock, { volume: 0.8 });
    audio.ui('tick');
  };
  const doUnequip = () => {
    if (!g().unequipGear(item.id)) return;
    audio.sfx(GEAR_SFX.unequip, { volume: 0.8 });
    audio.ui('close', 0.6);
  };
  const dispose = (kind: 'sell' | 'salvage', el: HTMLElement) => {
    if (blocked) return refuse(el);
    if (precious(item) && armed !== kind) {
      audio.ui('mark');
      setArmed(kind);
      return;
    }
    if (kind === 'sell') {
      const got = g().sellGear([item.id]);
      audio.sfx(GEAR_SFX.sell, { volume: 0.8 });
      audio.ui('coin');
      onNotice({ icon: 'gold', text: `Sold ${itemName(item)} for ${fmt(got)} Gold` });
    } else {
      const got: Drops = g().salvageGear([item.id]);
      audio.sfx(GEAR_SFX.salvage, { volume: 0.8 });
      audio.ui('coin');
      onNotice({ icon: 'star_ore', text: `Salvaged ${itemName(item)}: +${fmt(got.star_ore ?? 0)} Star Ore${got.aether ? `, +${got.aether} Aether Crystal` : ''}` });
    }
  };

  const nextMain = maxed ? null : statParts(item.main, mainValue({ ...item, level: item.level + 1 }));
  const nowMain = statParts(item.main, mainValue(item));
  const starMain = item.stars < GEAR.maxStars ? statParts(item.main, mainValue({ ...item, stars: item.stars + 1 })) : null;
  const awakenSub = item.awaken < GEAR.maxAwaken && (GEAR.awaken.subAt as readonly number[]).includes(item.awaken + 1);
  const subNote = maxed ? '' : (GEAR.subLevels as readonly number[]).includes(item.level + 1) ? (item.subs.length < GEAR.maxSubs ? ' · new substat' : ' · boosts a substat') : '';

  return (
    <div className="ip mn-pane">
      <div className="ip-head">
        <div className={`ip-art is-${item.rarity}`}>
          <img className="px" src={gearArt(item.set, item.slot)} width={GEAR_PX * 3} height={GEAR_PX * 3} alt="" draggable={false} />
          {fx && (
            <span key={fx.n} className={`ip-fx is-${fx.kind}`}>
              {fx.kind !== 'fail' && (
                <span className={`hz-burst is-${fx.kind === 'awaken' ? 'awaken' : 'ascend'}`}>
                  {Array.from({ length: 8 }, (_, i) => (
                    <i key={i} />
                  ))}
                </span>
              )}
              <span className="ip-fx-text">{fx.text}</span>
            </span>
          )}
        </div>
        <div className="ip-id">
          <div className={`ip-name rar-${item.rarity}`}>{itemName(item)}</div>
          <div className="ip-kind">
            {GEAR_RARITY_NAME[item.rarity]} {SLOT_NAMES[item.slot].toLowerCase()} · {GEAR_SETS[item.set].name} set
          </div>
          <Tip
            tip={
              <>
                <b>Stars</b>
                <p>Gold stars set the item's tier: Enhance adds one. Blue stars come from Awaken.</p>
              </>
            }
          >
            <Stars count={item.stars} awaken={item.awaken} max={GEAR.maxStars} scale={2} />
          </Tip>
          <Tip
            block
            tip={
              <>
                <b>Upgrade level</b>
                <p>
                  Each level raises the main stat. At +{GEAR.subLevels.join(', +')} the item gains a substat, or boosts one once it has {GEAR.maxSubs}.
                </p>
              </>
            }
          >
            <Bar value={item.level / GEAR.maxLevel} color="linear-gradient(#ffd766, #c8892a)" height={24} className="ip-level">
              +{item.level} / {GEAR.maxLevel}
            </Bar>
          </Tip>
        </div>
        <Tip
          tip={
            <>
              <b>{item.locked ? 'Unlock' : 'Lock'}</b>
              <p>Locked items cannot be sold or salvaged, one by one or in bulk.</p>
            </>
          }
        >
          <button type="button" className={`icon-btn f-plate ip-lock ${item.locked ? 'is-on' : ''}`} onMouseEnter={() => audio.ui('hover')} onClick={doLock}>
            <Icon name="lock" scale={2} />
          </button>
        </Tip>
      </div>

      <div className="ip-owner">
        {owner ? (
          <>
            <ChampionSprite def={owner} scale={2} />
            <span>
              Worn by <span className={`rar-${owner.rarity}`}>{owner.name}</span>
            </span>
          </>
        ) : (
          <span className="dim">In the bag: nobody wears it.</span>
        )}
        <span className="mn-gap" />
        {owner && (
          <LinkButton tip="Take it off: it goes back to the bag." onClick={doUnequip}>
            Unequip
          </LinkButton>
        )}
        {!choosing && (
          <Button small kind="iron" onClick={() => setChoosing(true)}>
            {owner ? 'Move to…' : 'Equip on…'}
          </Button>
        )}
      </div>

      {choosing ? (
        <ChooseChampion item={item} onDone={() => setChoosing(false)} />
      ) : (
        <>
          <div className="ip-info">
            <div className="ip-col">
              <h3>Stats</h3>
              <ItemStats item={item} />
            </div>
            <div className="ip-col">
              <h3>Set</h3>
              <SetLine set={item.set} />
            </div>
          </div>

          <div className="ip-work">
            <div className="mn-tabs">
              {WORK.map((w) => (
                <button
                  type="button"
                  key={w.id}
                  className={`mn-tab fx-tab ${work === w.id ? 'is-on' : ''}`}
                  onMouseEnter={() => audio.ui('hover')}
                  onClick={() => {
                    if (work === w.id) return;
                    audio.ui('tick');
                    setWork(w.id);
                  }}
                >
                  {w.name}
                </button>
              ))}
            </div>

            {work === 'upgrade' && (
              <div className="ip-work-body">
                <div className="ip-work-head">
                  <span>{maxed ? 'Fully upgraded.' : <>+{item.level} → <b>+{item.level + 1}</b>, <b>{pct(up.chance)}</b> chance{subNote}</>}</span>
                  <Purse id="gold" />
                </div>
                <p className="ip-work-text">
                  {maxed ? (
                    'Enhance and Awaken still make it stronger.'
                  ) : (
                    <>
                      {nowMain.label} {nowMain.value} → {nextMain?.value}
                      {item.fails > 0 && <span className="dim"> · {item.fails} failed so far</span>}
                    </>
                  )}
                </p>
                {!maxed && (
                  <div className="ip-work-foot">
                    <Price cost={up.cost} />
                    <span className="mn-gap" />
                    {target > item.level + 1 && (
                      <Tip
                        tip={
                          <>
                            <b>Upgrade to +{target}</b>
                            <p>Keeps trying until the item reaches +{target} or the gold runs out. Every failed try makes the next one likelier.</p>
                          </>
                        }
                      >
                        <Button small silent kind="iron" className={up.ok ? '' : 'is-off'} onClick={(e) => attempt(e.currentTarget, target)}>
                          To +{target}
                        </Button>
                      </Tip>
                    )}
                    <Tip
                      tip={
                        <>
                          <b>Upgrade</b>
                          <p>A failure costs the gold but never harms the item, and raises the chance of the next try.</p>
                          <p className="dim">
                            Rarer gear is dearer to upgrade: {GEAR_RARITY_NAME[item.rarity]} items cost ×{GEAR.upgrade.rarityCost[item.rarity]} the gold of Common ones.
                          </p>
                          {!up.ok && <p className="hz-reason">{up.reason}</p>}
                        </>
                      }
                    >
                      <Button small silent className={up.ok ? '' : 'is-off'} onClick={(e) => attempt(e.currentTarget, item.level + 1)}>
                        Upgrade
                      </Button>
                    </Tip>
                  </div>
                )}
              </div>
            )}

            {work === 'enhance' && (
              <div className="ip-work-body">
                <div className="ip-work-head">
                  <span>{item.stars >= GEAR.maxStars ? 'Six stars: the highest tier.' : <>{item.stars} → <b>{item.stars + 1} stars</b>, every stat grows</>}</span>
                  <Purse id="star_ore" />
                </div>
                {item.stars < GEAR.maxStars && (
                  <>
                    <p className="ip-work-text">
                      {nowMain.label} {nowMain.value} → {starMain?.value}
                    </p>
                    <div className="ip-work-foot">
                      <Price cost={enh.cost} />
                      <span className="mn-gap" />
                      <Tip
                        tip={
                          <>
                            <b>Enhance</b>
                            <p>Raises the star tier. Main stat and substats all grow. Star Ore comes from elites, bosses and salvaging.</p>
                            {!enh.ok && <p className="hz-reason">{enh.reason}</p>}
                          </>
                        }
                      >
                        <Button small silent className={enh.ok ? '' : 'is-off'} onClick={(e) => doEnhance(e.currentTarget)}>
                          Enhance
                        </Button>
                      </Tip>
                    </div>
                  </>
                )}
              </div>
            )}

            {work === 'awaken' && (
              <div className="ip-work-body">
                <div className="ip-work-head">
                  <span>{item.awaken >= GEAR.maxAwaken ? 'Fully awakened.' : <>Blue star <b>{item.awaken + 1}</b> of {GEAR.maxAwaken}</>}</span>
                  <Purse id="aether" />
                </div>
                {item.awaken < GEAR.maxAwaken && (
                  <>
                    <p className="ip-work-text">
                      Main stat +{pct(GEAR.awaken.mainPct)}
                      {awakenSub ? `, substats +${pct(GEAR.awaken.subPct)}` : ''}
                    </p>
                    <div className="ip-work-foot">
                      <Price cost={awk.cost} />
                      <span className="mn-gap" />
                      <Tip
                        tip={
                          <>
                            <b>Awaken</b>
                            <p>
                              Each blue star adds {pct(GEAR.awaken.mainPct)} to the main stat; at {GEAR.awaken.subAt.join(' and ')} the substats grow {pct(GEAR.awaken.subPct)} as well. Aether Crystals drop from bosses and
                              from salvaging Epic and Legendary gear.
                            </p>
                            {!awk.ok && <p className="hz-reason">{awk.reason}</p>}
                          </>
                        }
                      >
                        <Button small silent className={awk.ok ? '' : 'is-off'} onClick={(e) => doAwaken(e.currentTarget)}>
                          Awaken
                        </Button>
                      </Tip>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </>
      )}

      <div className="ip-foot">
        <span className="ip-hint dim">{blocked ?? 'Gear changes reach the battle from the next wave.'}</span>
        <Tip
          tip={
            <>
              <b>Sell</b>
              <p>Turn the item into gold for good.</p>
              {blocked && <p className="hz-reason">{blocked}</p>}
            </>
          }
        >
          <Button small silent kind={armed === 'sell' ? 'red' : 'ember'} className={blocked ? 'is-off' : ''} onClick={(e) => dispose('sell', e.currentTarget)}>
            {armed === 'sell' ? 'Sure? Sell' : 'Sell'} <Icon name="gold" scale={2} /> {fmt(gold)}
          </Button>
        </Tip>
        <Tip
          tip={
            <>
              <b>Salvage</b>
              <p>Break the item down into Star Ore{aetherChance > 0 ? `, with a ${pct(aetherChance)} chance of an Aether Crystal` : ''}.</p>
              {blocked && <p className="hz-reason">{blocked}</p>}
            </>
          }
        >
          <Button small silent kind={armed === 'salvage' ? 'red' : 'iron'} className={blocked ? 'is-off' : ''} onClick={(e) => dispose('salvage', e.currentTarget)}>
            {armed === 'salvage' ? 'Sure? Salvage' : 'Salvage'} <Icon name="star_ore" scale={2} /> {fmt(ore)}
            {aetherChance > 0 && <Icon name="aether" scale={2} />}
          </Button>
        </Tip>
      </div>
    </div>
  );
}
