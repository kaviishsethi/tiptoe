import { Address, nativeToScVal, scValToNative, xdr } from '@stellar/stellar-sdk';
import {
  deployments,
  readPrices,
  readVault,
  server,
  vaultOperation,
  type ChainFund,
  type ChainMonthly,
  type Quote,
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
  readonly #ended = new Set<number>();
  #trading = false;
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
    const now = Math.floor(Date.now() / 1000);
    const count = Number(await readVault<bigint>('funds'));
    const ids = Array.from({ length: count }, (_, i) => i + 1).filter((id) => !this.#ended.has(id));
    const funds = await entries<ChainFund>(ids.map((id) => ['Fund', u64(id)]));

    const open = ids.flatMap((id, i) => {
      const state = funds[i];
      if (state && now >= Number(state.unlock)) this.#ended.add(id);
      return state && now < Number(state.unlock) ? [{ id, state }] : [];
    });
    // Side by side, so a dead price feed never holds up a gift.
    await Promise.all([this.#collect(open, now), this.#watch(open, now)]);
  }

  async #collect(open: { id: number; state: ChainFund }[], now: number) {
    const gifts = open.flatMap(({ id, state }) =>
      Array.from({ length: state.monthlies }, (_, index) => ({ fund: BigInt(id), index })),
    );
    const found = await entries<ChainMonthly>(
      gifts.map(({ fund, index }) => ['Monthly', u64(fund), xdr.ScVal.scvU32(index)]),
    );
    for (const [i, gift] of gifts.entries()) {
      if (!found[i] || now < Number(found[i].next_due)) continue;
      await this.#account.send(vaultOperation('collect', gift)).catch(report);
    }
  }

  /** Notes what each fund is worth, then sets off a round of trades. */
  async #watch(open: { id: number; state: ChainFund }[], now: number) {
    if (!open.length) return;
    const prices = await readPrices();
    for (const { id, state } of open) this.#history.record(id, state, prices, now);

    // Not waited for: a trade takes seconds to settle, and values and gifts carry on meanwhile.
    if (this.#trading) return;
    this.#trading = true;
    void this.#trade(open, prices, now)
      .catch(report)
      .finally(() => (this.#trading = false));
  }

  /** Trades where the mix has drifted, one fund at a time. */
  async #trade(open: { id: number; state: ChainFund }[], prices: Quote[], now: number) {
    for (const { id, state } of open) {
      if (state.agent !== this.#agent.account.address || typeof decide(state, prices, now) === 'string') continue;
      await this.#agent.run(BigInt(id)).catch(report);
    }
  }
}

/** Another keeper may get to a gift first, and the network has off moments. Neither should
 * stop the rest, and the next look tries again. */
const report = (error: { message?: string }) => console.warn('keeper:', error.message ?? error);

const u64 = (value: number | bigint) => nativeToScVal(value, { type: 'u64' });

/** Reads the vault's stored entries straight from the ledger, many at a time. */
async function entries<T>(keys: [name: string, ...parts: xdr.ScVal[]][]): Promise<(T | undefined)[]> {
  const ledgerKeys = keys.map(([name, ...parts]) =>
    xdr.LedgerKey.contractData(
      new xdr.LedgerKeyContractData({
        contract: Address.fromString(deployments.vault).toScAddress(),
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
