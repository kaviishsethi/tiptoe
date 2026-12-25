import { contract, nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk';
import { beforeEach, expect, test, vi } from 'vitest';
import { UNIT, WORLDS, describeFund, readPrices, server, toChainPlan, toTiptoeError } from '../src/internal.ts';
import { vaultSpec } from '../src/vault-spec.ts';

const NOW = 1_800_000_000;
const REFUSED = 'HostError: Error(Contract, #102)\n\nEvent log (newest first):';
const place = { world: WORLDS[0]!, fund: 1n };
const range = (min: number, max: number) => ({ min, max });
const spec = new contract.Spec(vaultSpec);

const quote = (dollars: number, live = false) =>
  nativeToScVal(
    { price: BigInt(dollars) * UNIT, time: BigInt(NOW), live },
    { type: { price: ['symbol', 'i128'], time: ['symbol', 'u64'], live: ['symbol'] } },
  );
const chainFund = (units: bigint[]) =>
  spec.nativeToScVal(
    {
      parent: WORLDS[0]!.vault,
      agent: undefined,
      demo: false,
      created: BigInt(NOW),
      unlock: BigInt(NOW + 100),
      plan: toChainPlan({
        lossCap: 2,
        stages: [{ until: NOW + 100, stocks: range(20, 40), bills: range(40, 60), gold: range(5, 20) }],
      }),
      units,
      put_in: [100n * UNIT],
      losses: [],
      monthlies: 0,
    },
    xdr.ScSpecTypeDef.scSpecTypeUdt(new xdr.ScSpecTypeUdt({ name: 'Fund' })),
  );

const KEYS = [new Uint8Array(1952).fill(1), new Uint8Array(1952).fill(2)];

/** Stands in for the network. `gold` is what the price contract answers for gold. */
function chain({ gold, units = [10n, 0n, 0n, 1n] }: { gold: () => object; units?: bigint[] }) {
  vi.spyOn(server, 'simulateTransaction').mockImplementation(async (tx) => {
    const [operation] = tx.operations as [{ func: xdr.HostFunction }];
    const { functionName, args } = operation.func.value as xdr.InvokeContractArgs;
    const answer = (retval: xdr.ScVal) => ({ result: { retval }, transactionData: {} });
    switch (String(functionName)) {
      case 'fund':
        return answer(chainFund(units.map((whole) => whole * UNIT))) as never;
      case 'keys':
        return answer(nativeToScVal(KEYS)) as never;
      case 'loss_used':
        return answer(xdr.ScVal.scvU32(0)) as never;
      default: {
        const asset = scValToNative(args[0]!) as number;
        return (asset === 3 ? gold() : answer(quote([1, 100, 1][asset]!))) as never;
      }
    }
  });
}
const refuses = () => ({ error: REFUSED });
const quotes = () => ({ result: { retval: quote(40, true) }, transactionData: {} });

beforeEach(() => void vi.restoreAllMocks());

test.each([
  [101, 'NoPrice', 'no price'],
  [102, 'StalePrice', 'out of date'],
  [103, 'PricesDisagree', 'too far apart'],
])('says in plain words why gold has no price: error %i', (number, refusal, words) => {
  const error = toTiptoeError(`HostError: Error(Contract, #${number})`);
  expect(error).toMatchObject({ code: 'stale-price', refusal, message: expect.stringContaining(words) });
});

test('values a fund whose every price is known', async () => {
  chain({ gold: quotes });
  const fund = await describeFund(place);
  expect(fund).toMatchObject({ value: '50.00', putIn: '100.00', pricedAt: NOW });
  expect(fund.holdings[3]).toEqual({ asset: 'gold', value: '40.00', share: 80, priceSource: 'live' });
});

test('lists every key that opens a fund', async () => {
  chain({ gold: quotes });
  const { keys } = await describeFund(place);
  expect(keys.map((key) => [...key])).toEqual(KEYS.map((key) => [...key]));
});

test('still shows a fund when gold has no price, without a value for it or for the whole', async () => {
  chain({ gold: refuses });
  const fund = await describeFund(place);
  expect(fund).toMatchObject({ value: null, putIn: '100.00', pricedAt: NOW });
  expect(fund.holdings[0]).toEqual({ asset: 'cash', value: '10.00', share: null, priceSource: 'fixed' });
  expect(fund.holdings[3]).toEqual({ asset: 'gold', value: null, share: null, priceSource: 'none' });
});

test('knows what a fund without gold is worth, even when gold has no price', async () => {
  chain({ gold: refuses, units: [10n, 0n, 90n, 0n] });
  const fund = await describeFund(place);
  expect(fund.value).toBe('100.00');
  expect(fund.holdings[3]).toEqual({ asset: 'gold', value: '0.00', share: 0, priceSource: 'none' });
});

test('does not take a network that is down for a price that was refused', async () => {
  vi.useFakeTimers();
  chain({ gold: () => Promise.reject(new TypeError('fetch failed')) as never });
  const looked = expect(readPrices(WORLDS[0]!)).rejects.toThrow('fetch failed');
  await vi.runAllTimersAsync();
  await looked;
  vi.useRealTimers();
});
