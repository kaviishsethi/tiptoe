import { Address, nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk';
import {
  WORLDS,
  idOf,
  readPrices,
  readVault,
  server,
  vaultOperation,
  type ChainFund,
  type ChainMonthly,
  type Place,
  type Quote,
  type World,
} from '@tiptoe/sdk/internal';
import type { ServerAccount } from './account.ts';
import { decide, type Agent } from './agent.ts';
import type { History } from './history.ts';

const PAUSE = 3_000;
/** The most entries the network's servers return at once. */
const BATCH = 200;

/**
 * Collects monthly gifts as they fall due and lets the agent look at every fund it works
 * for, and notes what each fund is worth. It holds no special powers: anyone may collect a gift that is due.
 */
export class Keeper {
  readonly #account: ServerAccount;
  readonly #agent: Agent;
  readonly #history: History;
  /** Funds past their unlock date take no gifts and make no trades, so they are left out. */
  readonly #ended = new Set<string>();
  /** The worlds with a round of trades under way. */
  readonly #trading = new Set<World>();
  #timer?: NodeJS.Timeout;
  #stopped = false;

  constructor(account: ServerAccount, agent: Agent, history: History) {
    this.#account = account;
    this.#agent = agent;
    this.#history = history;
  }

  start() {
    const loop = async () => {
      await this.tick().catch(report);
      if (!this.#stopped) this.#timer = setTimeout(loop, PAUSE);
    };
    void loop();
  }

  stop() {
    this.#stopped = true;
    clearTimeout(this.#timer);
  }

  async tick() {
    // Side by side, so trouble in one world never holds up another.
    const looked = await Promise.allSettled(WORLDS.map((world) => this.#look(world)));
    for (const result of looked) if (result.status === 'rejected') report(result.reason);
  }

  async #look(world: World) {
    const now = Math.floor(Date.now() / 1000);
    const count = Number(await readVault<bigint>(world, 'funds'));
    const places = Array.from({ length: count }, (_, i) => ({ world, fund: BigInt(i + 1) })).filter(
      (place) => !this.#ended.has(idOf(place)),
    );
    const funds = await entries<ChainFund>(
      world,
      places.map(({ fund }) => ['Fund', u64(fund)]),
    );

    const open = places.flatMap((place, i) => {
      const state = funds[i];
      if (state && now >= Number(state.unlock)) this.#ended.add(idOf(place));
      return state && now < Number(state.unlock) ? [{ place, state }] : [];
    });
    if (!open.length) return;
    // Side by side, so a dead price feed never holds up a gift.
    await Promise.all([this.#collect(world, open, now), this.#watch(world, open, now)]);
  }

  async #collect(world: World, open: Open[], now: number) {
    const gifts = open.flatMap(({ place, state }) =>
      Array.from({ length: state.monthlies }, (_, index) => ({ fund: place.fund, index })),
    );
    const found = await entries<ChainMonthly>(
      world,
      gifts.map(({ fund, index }) => ['Monthly', u64(fund), xdr.ScVal.scvU32(index)]),
    );
    for (const [i, gift] of gifts.entries()) {
      if (!found[i] || now < Number(found[i].next_due)) continue;
      await this.#account.send(vaultOperation(world, 'collect', gift)).catch(report);
    }
  }

  /** Notes what each fund is worth, then sets off a round of trades. */
  async #watch(world: World, open: Open[], now: number) {
    const prices = await readPrices(world);
    // Dated by the ledger's own clock, which is what the prices were worked out from. It moves
    // every five seconds or so, and two looks inside one ledger see the same prices.
    const priced = Number(prices[0]!.time);
    for (const { place, state } of open) this.#history.record(place, state, prices, priced);

    // Not waited for: a trade takes seconds to settle, and values and gifts carry on meanwhile.
    if (this.#trading.has(world)) return;
    this.#trading.add(world);
    void this.#trade(open, prices, now)
      .catch(report)
      .finally(() => this.#trading.delete(world));
  }

  /** Trades where the mix has drifted, one fund at a time. */
  async #trade(open: Open[], prices: Quote[], now: number) {
    for (const { place, state } of open) {
      if (state.agent !== this.#agent.account.address || typeof decide(state, prices, now) === 'string') continue;
      await this.#agent.run(place).catch(report);
    }
  }
}

type Open = { place: Place; state: ChainFund };

/** Another keeper may get to a gift first, and the network has off moments. Neither should
 * stop the rest, and the next look tries again. */
const report = (error: { message?: string }) => console.warn('keeper:', error.message ?? error);

const u64 = (value: number | bigint) => nativeToScVal(value, { type: 'u64' });

/** Reads a vault's stored entries straight from the ledger, many at a time. */
async function entries<T>(world: World, keys: [name: string, ...parts: xdr.ScVal[]][]): Promise<(T | undefined)[]> {
  const ledgerKeys = keys.map(([name, ...parts]) =>
    xdr.LedgerKey.contractData(
      new xdr.LedgerKeyContractData({
        contract: Address.fromString(world.vault).toScAddress(),
        key: xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(name), ...parts]),
        durability: xdr.ContractDataDurability.persistent,
      }),
    ),
  );
  const found = new Map<string, T>();
  for (let from = 0; from < ledgerKeys.length; from += BATCH) {
    const { entries } = await server.getLedgerEntries(...ledgerKeys.slice(from, from + BATCH));
    for (const { key, val } of entries) {
      if (val.type === 'contractData') found.set(key.toXdr('base64'), scValToNative(val.contractData.val));
    }
  }
  return ledgerKeys.map((key) => found.get(key.toXdr('base64')));
}
