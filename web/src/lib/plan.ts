import type { Asset, Plan, Stage, Timestamp } from '@tiptoe/sdk';

export type Mix = Record<Asset, number>;

/** `tracks` is exactly what the token stands for, and what the past returns in every estimate are of. */
export const ASSETS: { id: Asset; name: string; tracks: string; about: string }[] = [
  {
    id: 'stocks',
    name: 'Stocks',
    tracks: 'S&P 500 index',
    about: 'A slice of about 500 of the biggest US companies. The most room to grow, and the biggest falls.',
  },
  {
    id: 'bills',
    name: 'Treasury bills',
    tracks: '3-month US treasury bills',
    about: 'Short loans to the US government. The steady part.',
  },
  { id: 'gold', name: 'Gold', tracks: 'Gold, by the ounce', about: 'Often moves differently from stocks.' },
  { id: 'cash', name: 'Cash', tracks: 'US dollars', about: 'Waiting to be put to work.' },
];

const find = (asset: Asset) => ASSETS.find(({ id }) => id === asset)!;
export const assetName = (asset: Asset) => find(asset).name;
export const tracks = (asset: Asset) => find(asset).tracks;

/** The middle of a stage's ranges, as whole percentages that add up to 100. */
export function stageMix(stage: Stage): Mix {
  const stocks = (stage.stocks.min + stage.stocks.max) / 2;
  const bills = (stage.bills.min + stage.bills.max) / 2;
  const gold = (stage.gold.min + stage.gold.max) / 2;
  const scale = 100 / Math.max(100, stocks + bills + gold);
  const mix = {
    stocks: Math.round(stocks * scale),
    gold: Math.round(gold * scale),
    cash: Math.round(Math.max(0, 100 - stocks - bills - gold)),
  };
  return { ...mix, bills: 100 - mix.stocks - mix.gold - mix.cash };
}

export const stageAt = (plan: Plan, time: Timestamp): Stage =>
  plan.stages.find((stage) => stage.until > time) ?? plan.stages[plan.stages.length - 1]!;

/**
 * Plans are drafted in real time. This stretches or squeezes one so its last stage ends at `unlock`,
 * which is how a sped-up fund gets a plan it can live through in minutes.
 */
export function fitPlan(plan: Plan, start: Timestamp, unlock: Timestamp): Plan {
  const drafted = plan.stages[plan.stages.length - 1]!.until - start;
  const stages = plan.stages.map((stage) => ({
    ...stage,
    until: Math.round(start + ((stage.until - start) / drafted) * (unlock - start)),
  }));
  return { ...plan, stages };
}

/** A plan with its stages ending at ages, not times, and without any that are over. */
export const stagesByAge = (plan: Plan, ageAt: (time: Timestamp) => number, from: Timestamp) =>
  plan.stages
    .filter(({ until }) => until > from)
    .map(({ until, stocks, bills, gold }) => ({ untilAge: Math.round(ageAt(until)), stocks, bills, gold }));
