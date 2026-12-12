/**
 * The Merchant: what the two shelves offer, prices, buying, and the camp
 * upgrades for away rewards. Pure; the shelves are seeded per account and
 * period, so they are the same after a reload and differ between games.
 */
import { BALANCE } from '@/data/balance';
import type { Drops } from '@/data/currencies';
import { CAMP, MERCHANT, type CampUpgrade, type OfferDef } from '@/data/merchant';
import { goldPerKill, goldPerWave, waveSize } from '@/data/scaling';
import { addCurrencies, tally, type Account, type Check } from './account';
import type { Clock } from './calendar';
import { Rng, hashSeed } from './rng';

export type ShelfId = 'hourly' | 'daily';

/** Gold one normal wave pays at the furthest point reached: the unit of the Merchant's gold prices. */
export function waveGold(cleared: number): number {
  const gw = cleared + 1;
  const size = waveSize((cleared % BALANCE.wave.perStage) + 1);
  return goldPerWave(gw) + goldPerKill(gw) * ((size.min + size.max) / 2);
}

export function priceOf(offer: OfferDef, cleared: number): Drops {
  return 'gems' in offer.price ? { gems: offer.price.gems } : { gold: Math.round(offer.price.goldWaves * waveGold(cleared)) };
}

/** The period a shelf belongs to: the hour, or the German day. */
export const shelfKey = (id: ShelfId, clock: Clock) => (id === 'hourly' ? clock.hour : clock.berlinDay);

/** The offers on a shelf for one period, picked by weight without repeats. */
export function shelf(id: ShelfId, key: number, seed: number): OfferDef[] {
  const def = MERCHANT[id];
  const rng = new Rng(hashSeed('shelf', id, key, seed));
  const pool = [...def.offers];
  const out: OfferDef[] = [];
  while (out.length < def.size && pool.length > 0) {
    let roll = rng.next() * pool.reduce((n, o) => n + o.weight, 0);
    const i = Math.max(
      0,
      pool.findIndex((o) => (roll -= o.weight) < 0),
    );
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

/** A new hour or German day brings a full shelf. */
export function rollShop(acc: Account, clock: Clock) {
  if (acc.shop.hour !== clock.hour) acc.shop = { ...acc.shop, hour: clock.hour, hourly: [] };
  if (acc.shop.day !== clock.berlinDay) acc.shop = { ...acc.shop, day: clock.berlinDay, daily: [] };
}

const sold = (acc: Account, id: ShelfId) => (id === 'hourly' ? acc.shop.hourly : acc.shop.daily);
const canPay = (acc: Account, cost: Drops) => (Object.entries(cost) as [keyof Drops, number][]).every(([c, n]) => (acc.currencies[c] ?? 0) >= n);

export function buyCheck(acc: Account, id: ShelfId, offer: OfferDef): Check {
  const cost = priceOf(offer, acc.cleared);
  if (sold(acc, id).includes(offer.id)) return { ok: false, reason: 'Sold out', cost };
  if (!canPay(acc, cost)) return { ok: false, reason: 'gems' in cost ? 'Not enough Gems' : 'Not enough Gold', cost };
  return { ok: true, cost };
}

/** Buy an offer from the shelf of the current period (call rollShop first). */
export function buyOffer(acc: Account, id: ShelfId, offerId: string, clock: Clock, seed: number): OfferDef | null {
  const offer = shelf(id, shelfKey(id, clock), seed).find((o) => o.id === offerId);
  if (!offer || !buyCheck(acc, id, offer).ok) return null;
  const cost = priceOf(offer, acc.cleared);
  addCurrencies(acc, Object.fromEntries(Object.entries(cost).map(([c, n]) => [c, -n])));
  addCurrencies(acc, { [offer.item]: offer.amount });
  acc.shop = id === 'hourly' ? { ...acc.shop, hourly: [...acc.shop.hourly, offer.id] } : { ...acc.shop, daily: [...acc.shop.daily, offer.id] };
  tally(acc, 'purchases');
  return offer;
}

// --------------------------------------------------------------------- camp

const CAMP_LIMIT: Record<CampUpgrade, number> = { awayCap: BALANCE.away.capHours.length - 1, awayRate: BALANCE.away.rate.length - 1 };

export interface CampCheck extends Check {
  /** The tier the account is at, and whether it is the last. */
  tier: number;
  max: boolean;
}

export function campCheck(acc: Account, which: CampUpgrade): CampCheck {
  const tier = acc.upgrades[which];
  if (tier >= CAMP_LIMIT[which]) return { ok: false, reason: 'Fully upgraded', cost: {}, tier, max: true };
  const cost: Drops = { gems: CAMP[which].gems[tier + 1] };
  if (!canPay(acc, cost)) return { ok: false, reason: 'Not enough Gems', cost, tier, max: false };
  return { ok: true, cost, tier, max: false };
}

export function buyCamp(acc: Account, which: CampUpgrade): boolean {
  const c = campCheck(acc, which);
  if (!c.ok) return false;
  addCurrencies(acc, { gems: -(c.cost.gems ?? 0) });
  acc.upgrades = { ...acc.upgrades, [which]: c.tier + 1 };
  tally(acc, 'purchases');
  return true;
}
