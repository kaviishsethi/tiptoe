/** A fund as every screen shows it, read from the ledger. */
import { PER_PERCENT, toDollars } from './money.ts';
import { fromChainPlan } from './plan.ts';
import { TiptoeError, type Fund } from './types.ts';
import {
  ASSETS,
  DEMO_YEAR,
  YEAR,
  idOf,
  readFund,
  readKeys,
  readPrices,
  readVault,
  totalOf,
  worthOf,
  type ChainMonthly,
  type Place,
} from './vault.ts';

export async function describeFund(place: Place): Promise<Fund> {
  const { world, fund } = place;
  const [[state, keys], prices, lossUsed] = await Promise.all([
    readFund(place).then(async (state) => [state, await readKeys(state.parent)] as const),
    readPrices(world),
    readVault<number>(world, 'loss_used', { fund }),
  ]);
  const worth = worthOf(state.units, prices);
  const total = totalOf(worth);
  return {
    id: idOf(place),
    parentAccount: state.parent,
    keys,
    agent: state.agent ?? null,
    createdAt: Number(state.created),
    unlock: Number(state.unlock),
    yearLength: state.demo ? DEMO_YEAR : YEAR,
    value: total === null ? null : toDollars(total),
    pricedAt: Number(prices[0].time),
    putIn: toDollars(state.put_in.at(-1) ?? 0n),
    holdings: ASSETS.map((asset, i) => {
      const [value, quote] = [worth[i]!, prices[i]!];
      return {
        asset,
        value: value === null ? null : toDollars(value),
        share: value === null || total === null ? null : total ? Number((value * 10_000n) / total) / 100 : 0,
        priceSource:
          quote instanceof TiptoeError ? 'none' : asset === 'cash' ? 'fixed' : quote.live ? 'live' : 'replayed',
      };
    }),
    plan: fromChainPlan(state.plan),
    lossUsed: lossUsed / PER_PERCENT,
    monthly: await readMonthly(place, state.monthlies),
  };
}

/** Gifts are numbered from 0; the ones that were stopped are gone. */
export async function readMonthly(place: Place, count: number): Promise<Fund['monthly']> {
  const { world, fund } = place;
  const all = await Promise.all(
    Array.from({ length: count }, async (_, index) => {
      const gift = await readVault<ChainMonthly>(world, 'monthly', { fund, index }).catch((error) => {
        if (error instanceof TiptoeError && error.code === 'not-found') return null;
        throw error;
      });
      return (
        gift && {
          id: `${idOf(place)}-${index}`,
          from: gift.from,
          amount: toDollars(gift.amount),
          nextDue: Number(gift.next_due),
        }
      );
    }),
  );
  return all.filter((gift) => gift !== null);
}
