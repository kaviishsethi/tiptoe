import { Address, StrKey, TransactionBuilder, scValToNative, type Transaction, type xdr } from '@stellar/stellar-sdk';
import { readActivity } from './activity.ts';
import { PASSPHRASE, confirm, read, server, submit } from './chain.ts';
import { deployments } from './deployments.ts';
import { safely } from './errors.ts';
import { PER_PERCENT, UNIT, toDollars, toUnits } from './money.ts';
import { fromChainPlan, planProblem, toChainPlan } from './plan.ts';
import {
  TiptoeError,
  type Activity,
  type Fund,
  type Giver,
  type QuantumKey,
  type Plan,
  type TiptoeClient,
  type TiptoeErrorCode,
  type TxResult,
} from './types.ts';
import {
  ASSETS,
  DEMO_YEAR,
  YEAR,
  approve,
  idOf,
  locate,
  parentAddress,
  readFund,
  readPrices,
  readVault,
  vaultCall,
  vaultOperation,
  vaultResult,
  worldFor,
  type ChainMonthly,
  type Place,
  type World,
} from './vault.ts';

/** The network lets a token allowance last 3,110,400 ledgers, about 180 days. This leaves a
 * little room for the ledgers that pass before the transaction lands. */
const ALLOWANCE_LEDGERS = 3_110_000;

export function createClient({ serverUrl }: { serverUrl: string }): TiptoeClient {
  async function api<T>(path: string, body?: object): Promise<T> {
    const response = await fetch(new URL(path, serverUrl), {
      method: body ? 'POST' : 'GET',
      headers: body && { 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    }).catch(() => null);
    // The server always answers in JSON. Anything else came from something in between.
    const answer: unknown = await response?.json().catch(() => null);
    if (!response || !answer) {
      throw new TiptoeError('network', 'Could not reach the Tiptoe server. Is it running?');
    }
    if (response.ok) return answer as T;
    const { code, message } = answer as { code: TiptoeErrorCode; message: string };
    throw new TiptoeError(code, message);
  }

  /** The parent signs here, a call built from their own arguments and never taken from the
   * server, which only pays the fee and passes it on. */
  async function asParent(key: QuantumKey, account: string, world: World, method: string, args: object) {
    const call = vaultCall(world, method, args);
    const auth = await approve(key, account, call);
    const { txHash } = await api<{ txHash: string }>('/api/relay', {
      call: call.toXdr('base64'),
      auth: auth.toXdr('base64'),
    });
    return confirm(txHash);
  }

  return guard({
    draftPlan: (request) => api('/api/plan', request),

    async createFund({ key, plan, unlock, demo }) {
      checkPlan(plan, unlock);
      const { agent } = await api<{ agent: string }>('/api/agent');
      const args = { parent_key: key.publicKey, agent, unlock, demo, plan: toChainPlan(plan) };
      const world = worldFor(demo, Math.floor(Date.now() / 1000));
      const result = await asParent(key, parentAddress(world, key.publicKey), world, 'create_fund', args);
      const fund = vaultResult<bigint>('create_fund', result.returned!);
      return { ...receipt(result), fundId: idOf({ world, fund }) };
    },

    async getFund(id) {
      const place = locate(id);
      const { world, fund } = place;
      const [state, prices, lossUsed] = await Promise.all([
        readFund(place),
        readPrices(world),
        readVault<number>(world, 'loss_used', { fund }),
      ]);
      const worth = state.units.map((units, i) => (units * prices[i]!.price) / UNIT);
      const total = worth.reduce((sum, value) => sum + value, 0n);
      return {
        id,
        parentAccount: state.parent,
        agent: state.agent ?? null,
        createdAt: Number(state.created),
        unlock: Number(state.unlock),
        yearLength: state.demo ? DEMO_YEAR : YEAR,
        value: toDollars(total),
        putIn: toDollars(state.put_in.at(-1) ?? 0n),
        holdings: ASSETS.map((asset, i) => ({
          asset,
          value: toDollars(worth[i]!),
          share: total ? Number((worth[i]! * 10_000n) / total) / 100 : 0,
          price: toDollars(prices[i]!.price),
          priceSource: prices[i]!.live ? 'live' : 'simulated',
          priceTime: Number(prices[i]!.time),
        })),
        plan: fromChainPlan(state.plan),
        lossUsed: lossUsed / PER_PERCENT,
        monthly: await readMonthly(place, state.monthlies),
      };
    },

    async getActivity(id) {
      const [onChain, blocked] = await Promise.all([
        readActivity(locate(id)),
        // Failed transactions leave no event, so the server keeps the attempts it made.
        api<Activity[]>(`/api/funds/${checked(id)}/blocked`),
      ]);
      return [...onChain, ...blocked].sort((a, b) => b.time - a.time);
    },

    getHistory: async (id) => api(`/api/funds/${checked(id)}/history`),

    async faucet(address) {
      await api('/api/faucet', { address });
    },

    balance: async (address) => toDollars(await cashOf(address)),

    async deposit({ fundId: id, amount, giver }) {
      const units = toUnits(amount);
      if ((await cashOf(giver.address)) < units) {
        throw new TiptoeError('not-enough-money', 'This account does not have that much.');
      }
      const { world, fund } = locate(id);
      return receipt(await asGiver(giver, world, 'deposit', { from: giver.address, fund, amount: units }));
    },

    async startMonthly({ fundId: id, amount, giver }) {
      const place = locate(id);
      const { world, fund } = place;
      const { monthlies } = await readFund(place);
      // A second one would double the gift, and the allowance is shared between them.
      if ((await readMonthly(place, monthlies)).some(({ from }) => from === giver.address)) {
        throw new TiptoeError('unknown', 'You already give monthly. Stop that first to change it.');
      }
      const { sequence } = await server.getLatestLedger();
      const expires = sequence + ALLOWANCE_LEDGERS;
      const args = { from: giver.address, fund, amount: toUnits(amount), expires };
      const result = await asGiver(giver, world, 'start_monthly', args);
      const index = vaultResult<number>('start_monthly', result.returned!);
      return { ...receipt(result), monthlyId: `${id}-${index}` };
    },

    async stopMonthly({ monthlyId, giver }) {
      const [id, index] = monthlyId.split('-');
      const { world, fund } = locate(id!);
      return receipt(await asGiver(giver, world, 'stop_monthly', { fund, index: Number(index) }));
    },

    async setPlan({ fundId: id, plan, key }) {
      const place = locate(id);
      const { parent, unlock } = await readFund(place);
      checkPlan(plan, Number(unlock));
      const args = { fund: place.fund, plan: toChainPlan(plan) };
      return receipt(await asParent(key, parent, place.world, 'set_plan', args));
    },

    async setAgent({ fundId: id, enabled, key }) {
      const place = locate(id);
      const agent = enabled ? (await api<{ agent: string }>('/api/agent')).agent : undefined;
      const { parent } = await readFund(place);
      return receipt(await asParent(key, parent, place.world, 'set_agent', { fund: place.fund, agent }));
    },

    async withdraw({ fundId: id, to, key }) {
      if (!StrKey.isValidEd25519PublicKey(to) && !StrKey.isValidContract(to)) {
        throw new TiptoeError('unknown', 'That is not a Stellar address.');
      }
      const place = locate(id);
      const { parent } = await readFund(place);
      return receipt(await asParent(key, parent, place.world, 'withdraw', { fund: place.fund, to }));
    },

    runAgent: (id) => api(`/api/funds/${checked(id)}/agent`, {}),
    attack: (id, kind) => api(`/api/funds/${checked(id)}/attack`, { kind }),

    async askEarly({ fundId: id, to, key }) {
      const place = locate(id);
      const { parent } = await readFund(place);
      const auth = await approve(key, parent, vaultCall(place.world, 'withdraw', { fund: place.fund, to }));
      return api(`/api/funds/${checked(id)}/early`, { to, auth: auth.toXdr('base64') });
    },
  });
}

/** Makes every method reject with a TiptoeError, whatever went wrong inside. */
function guard(client: TiptoeClient): TiptoeClient {
  const guarded = Object.entries(client).map(([name, method]) => [
    name,
    (...args: unknown[]) => safely(() => (method as (...args: unknown[]) => Promise<unknown>)(...args)),
  ]);
  return Object.fromEntries(guarded) as TiptoeClient;
}

/** The id, once it is known to name a fund somewhere. Anything else never reaches a URL. */
const checked = (id: string) => idOf(locate(id));

function checkPlan(plan: Plan, unlock: number) {
  const problem = planProblem(plan, unlock);
  if (problem) throw new TiptoeError('outside-plan', problem);
}

/** Drops the raw return value, which means nothing outside this package. */
const receipt = ({ txHash, url }: TxResult): TxResult => ({ txHash, url });

/** Givers are ordinary accounts: they sign the whole transaction and pay their own fee. */
const asGiver = (giver: Giver, world: World, method: string, args: object) =>
  submit(giver.address, vaultOperation(world, method, args), async (tx) => {
    const signed = await giver.signTransaction(tx.toXDR());
    return TransactionBuilder.fromXDR(signed, PASSPHRASE) as Transaction;
  });

async function cashOf(address: string): Promise<bigint> {
  const value: xdr.ScVal = await read(deployments.cash, 'balance', new Address(address).toScVal());
  return scValToNative(value);
}

/** Gifts are numbered from 0; the ones that were stopped are gone. */
async function readMonthly(place: Place, count: number): Promise<Fund['monthly']> {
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
