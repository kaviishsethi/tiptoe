import {
  ASSETS,
  INVESTED,
  Refusal,
  TiptoeError,
  UNIT,
  allPriced,
  approve,
  contractAddress,
  deployments,
  readFund,
  readPrices,
  toDollars,
  vaultCall,
  vaultOperation,
  worthOf,
  type ChainFund,
  type Place,
  type QuantumKey,
  type Quote,
  type TxResult,
} from '@tiptoe/sdk/internal';
import { Address, hash, type xdr } from '@stellar/stellar-sdk';
import type { ServerAccount } from './account.ts';

/** Shares are in millionths, as on chain. */
const WHOLE = 1_000_000;
/** Kept in cash so that rounding and trading costs never leave a trade short. */
const SPARE_CASH = 10_000;
/** Inside the plan, a smaller drift than this is not worth paying to fix. */
const WORTH_FIXING = 30_000;
const SMALLEST_TRADE = UNIT;
/** The vault's limit on the age of a price, in seconds. */
const MAX_PRICE_AGE = 900;
/** Enough to move between four assets. */
const MAX_TRADES = 4;

export interface Trade {
  sell: number;
  buy: number;
  /** Units of the asset sold. */
  amount: bigint;
  /** Test dollars, for the explanation. */
  worth: bigint;
}

/**
 * Decides the next trade from the plan and the prices alone, so anyone can check it: aim
 * for the middle of each range, and swap what is furthest over for what is furthest under.
 * Returns a reason instead when there is nothing to do.
 */
export function decide(fund: ChainFund, quotes: (Quote | TiptoeError)[], now: number): Trade | string {
  const refused = quotes.find((quote) => quote instanceof TiptoeError);
  if (refused) return refused.message;
  const priced = allPriced(quotes);
  if (priced.some(({ time }) => Number(time) + MAX_PRICE_AGE < now)) {
    return 'One of the prices is too old to trade on, so nothing moves until there is a fresh one.';
  }
  const worth = worthOf(fund.units, priced);
  const total = worth.reduce((sum, value) => sum + value, 0n);
  if (total < SMALLEST_TRADE) return 'There is no money in the fund yet.';
  const stage = fund.plan.stages.find(({ until }) => now < Number(until));
  if (!stage) return 'The plan has ended, so trading has stopped.';

  const ranges = INVESTED.map((asset) => stage[asset]);
  const least = ranges.reduce((sum, { min }) => sum + min, 0);
  const room = ranges.reduce((sum, { max, min }) => sum + max - min, 0);
  // Halfway up every range, or less when the middles add up to more than there is.
  const up = room ? Math.max(0, Math.min(0.5, (WHOLE - SPARE_CASH - least) / room)) : 0;
  const invested = ranges.map(({ min, max }) => Math.round(min + (max - min) * up));
  const targets = [WHOLE - invested.reduce((sum, share) => sum + share, 0), ...invested];

  const over = worth.map((value, i) => value - (total * BigInt(targets[i]!)) / BigInt(WHOLE));
  const furthest = (sign: bigint) => over.reduce((best, value, i) => (value * sign > over[best]! * sign ? i : best), 0);
  const [sell, buy] = [furthest(1n), furthest(-1n)];
  const size = over[sell]! < -over[buy]! ? over[sell]! : -over[buy]!;

  const outside = ranges.some(({ min, max }, i) => {
    const share = Number((worth[i + 1]! * BigInt(WHOLE)) / total);
    return share < min || share > max;
  });
  const drift = Number((size * BigInt(WHOLE)) / total);
  if (size < SMALLEST_TRADE || (!outside && drift < WORTH_FIXING)) {
    return 'The mix is inside the plan, so nothing was moved.';
  }
  return { sell, buy, amount: (size * UNIT) / priced[sell]!.price, worth: size };
}

/**
 * Carries out what `decide` says, with the AI's key. No model picks a trade. It signs with an ML-DSA-65 key of its own, checked by the same
 * contract that checks a parent's. An ordinary account pays the fees and can do nothing else.
 */
export class Agent {
  /** The account that funds let trade. `npm run setup` creates it. */
  readonly address: string;
  /** Part of that address, with the contract's code in it: new code means a new account for the
   * same key, so an address always runs the code this deployment expects. */
  readonly salt: Uint8Array;
  readonly #key: QuantumKey;

  constructor(
    readonly payer: ServerAccount,
    key: QuantumKey,
  ) {
    this.#key = key;
    this.salt = hash(Buffer.concat([Buffer.from(deployments.code.parent, 'hex'), key.publicKey]));
    this.address = contractAddress(Address.fromString(payer.address), this.salt);
  }

  approve = (call: xdr.InvokeContractArgs, within?: xdr.InvokeContractArgs[]) =>
    approve(this.#key, this.address, call, within);

  /** Looks at a fund and trades until its mix is right. The payer is held throughout,
   * so two looks at the same fund never act on the same money. */
  run(place: Place): Promise<{ text: string; tx?: TxResult }> {
    return this.payer.exclusive(async () => {
      const moves: string[] = [];
      let tx: TxResult | undefined;
      const answer = (rest: string) => ({ text: [...moves, rest].join(' ').trim(), ...(tx && { tx }) });

      while (moves.length < MAX_TRADES) {
        const state = await readFund(place);
        if (state.agent !== this.address) {
          return answer('This fund has not given the AI’s key permission to trade.');
        }
        const trade = decide(state, await readPrices(place.world), Math.floor(Date.now() / 1000));
        if (typeof trade === 'string') return answer(moves.length ? 'The mix now matches the plan.' : trade);

        const { sell, buy, amount, worth } = trade;
        // No least amount is asked for: a demo price moves between deciding and trading, and
        // the vault itself refuses any trade more than 1% worse than the price at that moment.
        const { world, fund } = place;
        const args = { fund, market: world.markets.fair, sell, buy, amount, min_out: 0n };
        try {
          const approval = await this.approve(vaultCall(world, 'rebalance', args));
          const { txHash, url } = await this.payer.sendNow(vaultOperation(world, 'rebalance', args, [approval]));
          tx = { txHash, url };
        } catch (error) {
          // A price can go missing after the look that chose this trade. That is not the vault's rule at work.
          if (error instanceof TiptoeError && error.code === 'stale-price') return answer(error.message);
          if (error instanceof Refusal) return answer(`The vault refused the trade: ${error.message}`);
          throw error;
        }
        moves.push(`Moved $${toDollars(worth)} from ${ASSETS[sell]} into ${ASSETS[buy]}.`);
      }
      return answer('');
    });
  }
}
