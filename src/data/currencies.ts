/** Currencies the player can hold. Later milestones add shards, tomes and gear materials. */
export type CurrencyId = 'gold' | 'gems' | 'starstones';

export interface CurrencyDef {
  id: CurrencyId;
  name: string;
  /** Icon name in the UI atlas. */
  icon: string;
  desc: string;
}

export const CURRENCIES: Record<CurrencyId, CurrencyDef> = {
  gold: { id: 'gold', name: 'Gold', icon: 'gold', desc: 'Dropped by every enemy. Spent on upgrades of all kinds.' },
  gems: { id: 'gems', name: 'Gems', icon: 'gem', desc: 'Rare. Earned from quests, challenges and events.' },
  starstones: { id: 'starstones', name: 'Starstones', icon: 'starstone', desc: 'Dropped by the bosses of wave 50 and 100. Used to ascend champions.' },
};

export const CURRENCY_ORDER: CurrencyId[] = ['gold', 'gems', 'starstones'];
