import { UNIT, toTiptoeError, type ChainFund, type Quote } from '@tiptoe/sdk/internal';
import { expect, test } from 'vitest';
import { decide } from '../src/agent.ts';

const NOW = 1_800_000_000;
const WHOLE = 1_000_000;
const PRICES = [1, 97.31, 1.02, 3570.66];

const range = (min: number, max: number) => ({ min, max });
const quotes = (time = NOW): Quote[] =>
  PRICES.map((price) => ({ price: BigInt(Math.round(price * Number(UNIT))), time: BigInt(time), live: false }));
const fund = (
  dollars: number,
  stage = { stocks: range(200_000, 400_000), bills: range(500_000, 700_000), gold: range(0, 100_000) },
) =>
  ({
    units: [BigInt(dollars) * UNIT, 0n, 0n, 0n],
    plan: { loss_cap: 20_000, stages: [{ until: BigInt(NOW + 100), ...stage }] },
  }) as ChainFund;

/** Fills trades as the fair test exchange does, until the agent is done. */
function settle(state: ChainFund) {
  const units = [...state.units];
  for (let trades = 0; ; trades++) {
    const trade = decide({ ...state, units }, quotes(), NOW);
    if (typeof trade === 'string') return { units, trades, reason: trade };
    expect(trades).toBeLessThan(4);
    const { sell, buy, amount } = trade;
    const out = (amount * quotes()[sell]!.price * 999n) / (quotes()[buy]!.price * 1_000n);
    expect(amount).toBeLessThanOrEqual(units[sell]!);
    units[sell]! -= amount;
    units[buy]! += out;
  }
}

test('brings any fund inside any plan in at most four trades, then rests', () => {
  let seed = 1;
  const random = (limit: number) => (seed = (seed * 48_271) % 2_147_483_647) % (limit + 1);
  for (let i = 0; i < 2_000; i++) {
    // Three ranges whose lowest shares leave a little for cash.
    let left = 950_000;
    const [stocks, bills, gold] = Array.from({ length: 3 }, () => {
      const min = random(left);
      left -= min;
      return range(min, Math.min(WHOLE, min + 50_000 + random(250_000)));
    }) as [ReturnType<typeof range>, ReturnType<typeof range>, ReturnType<typeof range>];
    const { units } = settle(fund(100 + random(100_000), { stocks, bills, gold }));

    const worth = units.map((held, asset) => Number(held) * PRICES[asset]!);
    const total = worth.reduce((sum, value) => sum + value, 0);
    for (const [asset, { min, max }] of [stocks, bills, gold].entries()) {
      const share = (worth[asset + 1]! / total) * WHOLE;
      expect(share).toBeGreaterThanOrEqual(min - 1);
      expect(share).toBeLessThanOrEqual(max + 1);
    }
  }
});

test.each([
  ['an old price', fund(100), NOW - 901, 'too old'],
  ['an empty fund', fund(0), NOW, 'no money'],
  ['a finished plan', { ...fund(100), plan: { loss_cap: 0, stages: [] } } as unknown as ChainFund, NOW, 'ended'],
])('does nothing with %s', (_, state, time, reason) => {
  expect(decide(state, quotes(time), NOW)).toContain(reason);
});

test.each([
  ['some gold', [10n * UNIT, 0n, 0n, UNIT]],
  ['only cash', [100n * UNIT, 0n, 0n, 0n]],
])('trades nothing in a fund with %s while gold has no trusted price, and says why', (_, units) => {
  const refused = toTiptoeError('HostError: Error(Contract, #103)');
  const [cash, stocks, bills] = quotes() as [Quote, Quote, Quote];
  expect(decide({ ...fund(0), units }, [cash, stocks, bills, refused], NOW)).toBe(refused.message);
});
