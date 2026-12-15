import { useEffect, useState } from 'react';
import { audio } from '@/audio/audio';
import { BALANCE } from '@/data/balance';
import { CURRENCIES, type CurrencyId } from '@/data/currencies';
import { CAMP, MERCHANT, type CampUpgrade, type OfferDef } from '@/data/merchant';
import type { Account } from '@/engine/account';
import { msUntil, type Clock } from '@/engine/calendar';
import { buyCheck, campCheck, shelf, shelfKey, soldNow, wavesToRestock, type ShelfId } from '@/engine/merchant';
import { fmt, fmtUntil, pct } from '@/game/format';
import { shopSeed, useGame } from '@/game/store';
import { Purse, refuse, useAccount } from '../heroes/parts';
import { Button, Icon } from '../kit';
import { MenuScreen } from '../menu/Menu';
import { CurrencyTip, rewardFeedback, useClock } from '../rewards';
import { Tip } from '../tooltip';

const SHELVES: { id: ShelfId; name: string; when: string }[] = [
  { id: 'wave', name: 'Wave shelf', when: `New offers every ${MERCHANT.wave.everyWaves} waves cleared` },
  { id: 'hourly', name: 'Hourly shelf', when: 'New offers every full hour' },
  { id: 'daily', name: 'Daily shelf', when: 'New offers at midnight, German time' },
];

/** How long until a shelf turns over: waves for the wave shelf, time for the others. */
function untilNext(id: ShelfId, acc: Account, clock: Clock): string {
  if (id === 'hourly') return fmtUntil(msUntil(clock, 'hour'));
  if (id === 'daily') return fmtUntil(msUntil(clock, 'berlinDay'));
  const n = wavesToRestock(acc.stats.waves);
  return `${n} wave${n > 1 ? 's' : ''} to go`;
}

function buy(el: HTMLElement, id: ShelfId, offer: OfferDef) {
  if (!useGame.getState().buyOffer(id, offer.id)) return refuse(el);
  rewardFeedback(el, { [offer.item]: offer.amount }, 'buy');
}

/**
 * The Merchant: three shelves that turn over on their own clocks (every few
 * waves cleared, every hour, every German day; each offer sells once), one tab
 * each, and the camp upgrades that make time away pay more. Gems and Gold only.
 */
export function MerchantMenu() {
  const acc = useAccount();
  const clock = useClock();
  const seed = useGame((s) => shopSeed(s));
  const [tab, setTab] = useState<ShelfId>('wave');
  const def = SHELVES.find((s) => s.id === tab)!;
  const size = MERCHANT[tab].size;
  const offers = shelf(tab, shelfKey(tab, clock, acc.stats.waves), seed);
  const sold = soldNow(acc, tab, clock);

  // Fresh shelves arrive on time while the menu is open.
  useEffect(() => {
    useGame.getState().tick(clock);
  }, [clock.hour, clock.berlinDay]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <MenuScreen id="merchant" title="Merchant" tone="market">
      <div className="mn-page mc-page">
        <div className="mc-body">
          <div className="mc-main">
            <div className="mn-tabs" data-tut="shop-tabs">
              {SHELVES.map((s) => {
                const left = MERCHANT[s.id].size - soldNow(acc, s.id, clock).length;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`mn-tab fx-tab ${tab === s.id ? 'is-on' : ''}`}
                    onMouseEnter={() => audio.ui('hover')}
                    onClick={() => {
                      audio.ui('click');
                      setTab(s.id);
                    }}
                  >
                    {s.name}
                    <span className="mc-tab-left">{left > 0 ? `${left}/${MERCHANT[s.id].size}` : 'Sold out'}</span>
                  </button>
                );
              })}
              <span className="mn-gap" />
              <span className="mc-purses">
                <Purse id="gems" />
                <Purse id="gold" />
              </span>
            </div>
            <section className="mc-shelf mn-pane">
              <div className="mc-shelf-head">
                <span className="mc-greeting">Wares for the road. Gems and Gold only; every offer sells once.</span>
                <span className="mn-gap" />
                <span className="mc-when">
                  {def.when} · <b>{untilNext(tab, acc, clock)}</b>
                </span>
              </div>
              <div className={`mc-offers ${size > 5 ? 'is-rows' : 'is-row'}`}>
                {offers.map((o) => (
                  <Offer key={`${tab}:${o.id}`} acc={acc} shelf={tab} offer={o} sold={sold.includes(o.id)} big={size <= 5} />
                ))}
                {Array.from({ length: size - offers.length }, (_, i) => (
                  <div key={`gap-${i}`} className="mc-offer is-empty" />
                ))}
              </div>
            </section>
          </div>
          <section className="mc-camp mn-pane" data-tut="shop-camp">
            <div className="mn-label">Camp upgrades</div>
            <p className="mc-camp-intro">While the game is closed, the camp keeps a share of the march going. Build it up to earn more, for longer.</p>
            <CampCard acc={acc} which="awayCap" />
            <CampCard acc={acc} which="awayRate" />
            <div className="mc-camp-now">
              <Icon name="clock" scale={2} />
              <span>
                Your camp now: up to <b>{CAMP_VALUE.awayCap.at(acc.upgrades.awayCap)}</b> away, at <b>{CAMP_VALUE.awayRate.at(acc.upgrades.awayRate)}</b> of battle income.
              </span>
            </div>
          </section>
        </div>
      </div>
    </MenuScreen>
  );
}

function Offer({ acc, shelf, offer, sold, big }: { acc: Account; shelf: ShelfId; offer: OfferDef; sold: boolean; big: boolean }) {
  const c = CURRENCIES[offer.item];
  const check = buyCheck(acc, shelf, offer);
  const [payWith, price] = Object.entries(check.cost)[0] as [CurrencyId, number];
  return (
    <div className={`mc-offer ${sold ? 'is-sold' : ''}`}>
      <Tip block tip={<CurrencyTip id={offer.item} note={sold ? 'Sold. The shelf restocks when it turns over.' : 'Sells once while this shelf is up.'} />}>
        <div className="mc-offer-art">
          <Icon name={c.icon} scale={big ? 8 : 5} />
          <span className="mc-amount">×{fmt(offer.amount)}</span>
        </div>
      </Tip>
      <div className="mc-offer-name">{offer.amount > 1 ? (c.plural ?? `${c.name}s`) : c.name}</div>
      <p className="mc-offer-desc">{c.desc}</p>
      {sold ? (
        <div className="mc-sold">
          <Icon name="check" scale={2} /> Sold
        </div>
      ) : (
        <Tip
          tip={
            <>
              <b>
                Buy for {fmt(price)} {CURRENCIES[payWith].name}
              </b>
              {!check.ok && <p className="bad-text">{check.reason}</p>}
              {payWith === 'gold' && <p className="dim">Gold prices follow how far the squad has marched.</p>}
            </>
          }
        >
          <Button silent kind="iron" className={check.ok ? '' : 'is-off'} onClick={(e) => buy(e.currentTarget, shelf, offer)}>
            <Icon name={CURRENCIES[payWith].icon} scale={2} />
            {fmt(price)}
          </Button>
        </Tip>
      )}
    </div>
  );
}

const CAMP_VALUE: Record<CampUpgrade, { label: string; at: (tier: number) => string }> = {
  awayCap: { label: 'Keeps going for up to', at: (t) => `${BALANCE.away.capHours[t]} h` },
  awayRate: { label: 'Share of battle income', at: (t) => pct(BALANCE.away.rate[t]) },
};

function CampCard({ acc, which }: { acc: Account; which: CampUpgrade }) {
  const def = CAMP[which];
  const check = campCheck(acc, which);
  const value = CAMP_VALUE[which];
  const tiers = def.gems.length;
  const buyIt = (el: HTMLElement) => {
    if (!useGame.getState().buyCamp(which)) return refuse(el);
    rewardFeedback(el, {}, 'camp');
  };
  return (
    <div className="mc-up">
      <div className="mc-up-name">{def.name}</div>
      <p className="mc-up-desc">{def.desc}</p>
      <div className="mc-up-value">
        <span className="mc-up-label">{value.label}</span>
        <b>{value.at(check.tier)}</b>
        {!check.max && (
          <>
            <Icon name="arrow_right" scale={2} />
            <b className="mc-up-next">{value.at(check.tier + 1)}</b>
          </>
        )}
      </div>
      <div className="mc-up-foot">
        <span className="mc-pips">
          {Array.from({ length: tiers }, (_, i) => (
            <i key={i === check.tier ? `on-${i}` : i} className={i <= check.tier ? (i === check.tier && i > 0 ? 'is-on is-new' : 'is-on') : ''} />
          ))}
        </span>
        <span className="mn-gap" />
        {check.max ? (
          <span className="mc-max">
            <Icon name="check" scale={2} /> Fully built
          </span>
        ) : (
          <Tip
            tip={
              <>
                <b>
                  Build for {fmt(check.cost.gems ?? 0)} {CURRENCIES.gems.name}
                </b>
                {!check.ok && <p className="bad-text">{check.reason}</p>}
                <p className="dim">Applies from the next time you come back.</p>
              </>
            }
          >
            <Button silent className={check.ok ? 'hz-go' : 'is-off'} onClick={(e) => buyIt(e.currentTarget)}>
              <Icon name="gem" scale={2} />
              {fmt(check.cost.gems ?? 0)}
            </Button>
          </Tip>
        )}
      </div>
    </div>
  );
}
