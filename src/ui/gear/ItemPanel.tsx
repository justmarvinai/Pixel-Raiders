import { useEffect, useState, type ReactNode } from 'react';
import { audio } from '@/audio/audio';
import { CHAMPIONS, CHAMPION_BY_ID } from '@/data/champions';
import { GEAR_SFX } from '@/data/fx';
import { GEAR, GEAR_SETS, SLOT_NAMES } from '@/data/gear';
import type { CurrencyId, Drops } from '@/data/currencies';
import { awakenGearCheck, enhanceGearCheck, upgradeGearCheck } from '@/engine/account';
import { mainValue, salvageOre, sellValue, upgradeChance, type GearItem } from '@/engine/gear';
import { championPower } from '@/engine/stats';
import { fmt, pct } from '@/game/format';
import { useGame } from '@/game/store';
import { Bar, Button, ChampionSprite, Icon, Stars } from '../kit';
import { Tip } from '../tooltip';
import { Price, Purse, refuse, useAccount } from '../heroes/parts';
import { RARITY_INFO } from '../heroes/text';
import { Compare, Delta, GEAR_PX, ItemStats, SetLine, gearArt, itemName, statParts, useWornBy, withItem } from './parts';

/** Something to show briefly in the window: a sale, a salvage. */
export type Notice = { icon: string; text: string };

type Fx = { kind: 'up' | 'fail' | 'enhance' | 'awaken'; text: string; n: number };

/** Items worth a second click before they are sold or salvaged. */
export const precious = (g: GearItem) => g.rarity === 'epic' || g.rarity === 'legendary' || g.level >= 10 || g.stars >= 5 || g.awaken > 0;

/** The next level that adds or boosts a substat. */
const nextMilestone = (level: number) => GEAR.subLevels.find((l) => l > level) ?? GEAR.maxLevel;

function Card({ icon, title, purse, children }: { icon: string; title: string; purse?: CurrencyId; children: ReactNode }) {
  return (
    <div className="hz-action ip-card f-inset">
      <div className="hz-action-head">
        <Icon name={icon} scale={2} />
        <span>{title}</span>
        {purse && <Purse id={purse} />}
      </div>
      {children}
    </div>
  );
}

/** Who could wear the item, with what it would do to their power. */
function ChooseChampion({ item, onDone }: { item: GearItem; onDone: () => void }) {
  const heroes = useGame((s) => s.heroes);
  const team = useGame((s) => s.team);
  const worn = useWornBy();
  const rows = CHAMPIONS.filter((c) => heroes[c.id] && c.id !== item.owner)
    .map((def) => {
      const p = heroes[def.id];
      const mine = worn[def.id] ?? [];
      const now = championPower(def, p, mine);
      return { def, p, mine, now, gain: championPower(def, p, withItem(mine, item)) - now, slot: team.indexOf(def.id) };
    })
    .sort((a, b) => Number(b.slot >= 0) - Number(a.slot >= 0) || (a.slot >= 0 && b.slot >= 0 ? a.slot - b.slot : b.gain - a.gain));

  const equip = (heroId: string) => {
    useGame.getState().equipGear(item.id, heroId);
    audio.sfx(GEAR_SFX.equip, { volume: 0.8 });
    audio.ui('mark', 0.6);
    onDone();
  };

  return (
    <div className="ip-choose f-inset">
      <div className="ip-choose-head">
        <span className="accent-text">Equip on…</span>
        <span className="dim">Power change if they wear it</span>
        <button
          type="button"
          className="icon-btn ip-choose-close"
          onMouseEnter={() => audio.ui('hover')}
          onClick={() => {
            audio.ui('close');
            onDone();
          }}
        >
          <Icon name="cross" scale={2} />
        </button>
      </div>
      <div className="ip-choose-list">
        {rows.map(({ def, p, mine, now, gain, slot }) => (
          <Tip key={def.id} block tip={<Compare def={def} p={p} before={mine} after={withItem(mine, item)} title={`${def.name} with ${itemName(item)}`} />}>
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
    <div className="ip">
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
            <span className={`hz-gem is-${item.rarity}`} />
            {RARITY_INFO[item.rarity].name} {SLOT_NAMES[item.slot]} · {GEAR_SETS[item.set].name} set
          </div>
          <div className="ip-stars">
            <Tip
              tip={
                <>
                  <b>Stars</b>
                  <p>Gold stars set the item's tier: Enhance adds one. Blue stars come from Awaken.</p>
                </>
              }
            >
              <Stars count={item.stars} awaken={item.awaken} max={GEAR.maxStars} scale={3} />
            </Tip>
          </div>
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
          <button type="button" className={`icon-btn ip-lock ${item.locked ? 'is-on' : ''}`} onMouseEnter={() => audio.ui('hover')} onClick={doLock}>
            <Icon name="lock" scale={3} />
          </button>
        </Tip>
      </div>

      {choosing ? (
        <ChooseChampion item={item} onDone={() => setChoosing(false)} />
      ) : (
        <>
          <div className="ip-mid">
            <div className="ip-box f-inset">
              <div className="ip-box-head accent-text">Stats</div>
              <ItemStats item={item} />
            </div>
            <div className="ip-side">
              <div className="ip-box f-inset">
                <div className="ip-box-head accent-text">Set</div>
                <SetLine set={item.set} />
              </div>
              <div className="ip-box ip-owner f-inset">
                <div className="ip-box-head accent-text">{owner ? 'Worn by' : 'In the bag'}</div>
                <div className="ip-owner-row">
                  {owner ? (
                    <>
                      <ChampionSprite def={owner} scale={2} />
                      <span className={`rar-${owner.rarity}`}>{owner.name}</span>
                    </>
                  ) : (
                    <span className="dim">Nobody wears it.</span>
                  )}
                  <span className="ip-owner-btns">
                    {owner && (
                      <Button small kind="red" silent onClick={doUnequip}>
                        Unequip
                      </Button>
                    )}
                    <Button small kind="blue" onClick={() => setChoosing(true)}>
                      {owner ? 'Move' : 'Equip on…'}
                    </Button>
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="hz-actions ip-actions">
            <Card icon="plus" title="Upgrade" purse="gold">
              {maxed ? (
                <p className="hz-action-info">Fully upgraded. Enhance and Awaken still make it stronger.</p>
              ) : (
                <>
                  <p className="hz-action-info">
                    +{item.level} → <b>+{item.level + 1}</b> · <b>{pct(up.chance)}</b> chance{subNote}
                    <br />
                    {nowMain.label} {nowMain.value} → {nextMain?.value}
                    {item.fails > 0 && <span className="dim"> · {item.fails} failed</span>}
                  </p>
                  <div className="hz-action-foot">
                    <Price cost={up.cost} />
                    <span className="ip-btns">
                      {target > item.level + 1 && (
                        <Tip
                          tip={
                            <>
                              <b>Upgrade to +{target}</b>
                              <p>Keeps trying until the item reaches +{target} or the gold runs out. Every failed try makes the next one likelier.</p>
                            </>
                          }
                        >
                          <Button small silent kind="blue" className={up.ok ? '' : 'is-off'} onClick={(e) => attempt(e.currentTarget, target)}>
                            To +{target}
                          </Button>
                        </Tip>
                      )}
                      <Tip
                        tip={
                          <>
                            <b>Upgrade</b>
                            <p>A failure costs the gold but never harms the item, and raises the chance of the next try.</p>
                            {!up.ok && <p className="hz-reason">{up.reason}</p>}
                          </>
                        }
                      >
                        <Button small silent className={up.ok ? 'hz-go' : 'is-off'} onClick={(e) => attempt(e.currentTarget, item.level + 1)}>
                          Upgrade
                        </Button>
                      </Tip>
                    </span>
                  </div>
                </>
              )}
            </Card>

            <Card icon="star" title="Enhance" purse="star_ore">
              {item.stars >= GEAR.maxStars ? (
                <p className="hz-action-info">Six stars: the highest tier.</p>
              ) : (
                <>
                  <p className="hz-action-info">
                    {item.stars} → <b>{item.stars + 1} stars</b>, every stat grows
                    <br />
                    {nowMain.label} {nowMain.value} → {starMain?.value}
                  </p>
                  <div className="hz-action-foot">
                    <Price cost={enh.cost} />
                    <Tip
                      tip={
                        <>
                          <b>Enhance</b>
                          <p>Raises the star tier. Main stat and substats all grow. Star Ore comes from elites, bosses and salvaging.</p>
                          {!enh.ok && <p className="hz-reason">{enh.reason}</p>}
                        </>
                      }
                    >
                      <Button small silent className={enh.ok ? 'hz-go' : 'is-off'} onClick={(e) => doEnhance(e.currentTarget)}>
                        Enhance
                      </Button>
                    </Tip>
                  </div>
                </>
              )}
            </Card>

            <Card icon="star_blue" title="Awaken" purse="aether">
              {item.awaken >= GEAR.maxAwaken ? (
                <p className="hz-action-info">Fully awakened.</p>
              ) : (
                <>
                  <p className="hz-action-info">
                    Blue star <b>{item.awaken + 1}</b> of {GEAR.maxAwaken}
                    <br />
                    Main stat +{pct(GEAR.awaken.mainPct)}
                    {awakenSub ? `, substats +${pct(GEAR.awaken.subPct)}` : ''}
                  </p>
                  <div className="hz-action-foot">
                    <Price cost={awk.cost} />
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
                      <Button small silent kind="blue" className={awk.ok ? 'hz-go' : 'is-off'} onClick={(e) => doAwaken(e.currentTarget)}>
                        Awaken
                      </Button>
                    </Tip>
                  </div>
                </>
              )}
            </Card>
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
          <Button small silent kind={armed === 'salvage' ? 'red' : 'blue'} className={blocked ? 'is-off' : ''} onClick={(e) => dispose('salvage', e.currentTarget)}>
            {armed === 'salvage' ? 'Sure? Salvage' : 'Salvage'} <Icon name="star_ore" scale={2} /> {fmt(ore)}
            {aetherChance > 0 && <Icon name="aether" scale={2} />}
          </Button>
        </Tip>
      </div>
    </div>
  );
}
