import { Contract, nativeToScVal, scValToNative } from '@stellar/stellar-sdk';
import { UNIT, WORLDS, read } from '@tiptoe/sdk/internal';
import type { ServerAccount } from './account.ts';

/** A round every five minutes, as Reflector does. The vault trades on nothing older than fifteen. */
const ROUND = 300;
const LOOK_EVERY = 30_000;
/** The Treasury gives one bill rate each working day. */
const RATE_KEPT_FOR = 3_600_000;
const TIMEOUT = 15_000;

/** Kraken's public ticker for SPYx against the dollar. SPYx is a token backed one for one by shares
 * of the SPDR S&P 500 fund, and it trades around the clock. */
const KRAKEN = 'https://api.kraken.com/0/public/Ticker?pair=SPYxUSD&asset_class=tokenized_asset';
/** With the best bid and offer further apart than this there is no market to read a price from. */
const WIDEST_SPREAD = 0.005;

/** The US Treasury's own daily bill rates, a month at a time. */
const TREASURY =
  'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_bill_rates&field_tdr_date_value_month=';

/** `a` is the best offer and `b` the best bid, each with its price first. */
type Ticker = { error: string[]; result?: Record<string, { a: string[]; b: string[] }> };

/** Dollars for one SPYx: the middle of the best bid and the best offer. */
export function stockPrice(ticker: Ticker) {
  const book = Object.values(ticker.result ?? {})[0];
  if (ticker.error.length || !book) throw new Error(`Kraken has no SPYx price (${ticker.error.join(', ')}).`);
  const [bid, offer] = [Number(book.b[0]), Number(book.a[0])];
  if (!(bid > 0) || !(offer >= bid) || offer - bid > bid * WIDEST_SPREAD) {
    throw new Error(`Kraken's SPYx market is too thin to trust: bid ${book.b[0]}, offer ${book.a[0]}.`);
  }
  return (bid + offer) / 2;
}

/** What 13-week bills earn in a year, in percent, on the latest day in a month of the Treasury's
 * figures. This is its coupon equivalent, the one to compare with other yearly returns. Null for
 * a month with no figures yet. */
export function billRate(month: string) {
  const days = [...month.matchAll(/<entry>.*?<\/entry>/gs)].flatMap(([day]) => {
    const date = />(\d{4}-\d{2}-\d{2})T[^<]*<\/d:QUOTE_DATE>/.exec(day)?.[1];
    const rate = Number(/>([\d.]+)<\/d:CS_13WK_YIELD_AVG>/.exec(day)?.[1]);
    return date && Number.isFinite(rate) ? [{ date, rate }] : [];
  });
  return days.sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.rate ?? null;
}

async function fetched(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT) });
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}.`);
  return response;
}

/** The latest rate, from this month or, in a month's first days, the one before. */
async function latestBillRate(now: Date) {
  const before = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1));
  for (const month of [now, before]) {
    const stamp = month.toISOString().slice(0, 7).replace('-', '');
    // A month it has nothing for yet comes back as an error page.
    const rate = await fetched(TREASURY + stamp).then(
      async (response) => billRate(await response.text()),
      () => null,
    );
    if (rate !== null) return rate;
  }
  throw new Error('Could not read a bill rate for this month or the last from the Treasury.');
}

type Posted = { stocks: bigint; bills: bigint; bills_yearly: bigint; time: bigint };

/**
 * Writes down on chain the two prices no testnet oracle carries: a tokenized S&P 500 fund on
 * Kraken, and the US Treasury's bill rate. Only the account the price contract names as its
 * poster can. A round that cannot be read is skipped, and the vault stops trading by itself
 * once the last one is fifteen minutes old.
 */
export class Poster {
  readonly #account: ServerAccount;
  readonly #prices: string;
  #rate?: { percent: number; read: number };
  #timer?: NodeJS.Timeout;
  #stopped = false;

  /** `prices` is the real-time world's price contract, the only one that takes posts. */
  constructor(account: ServerAccount, prices = WORLDS[0]!.prices) {
    this.#account = account;
    this.#prices = prices;
  }

  start() {
    const loop = async () => {
      await this.tick().catch((error) => console.warn('poster:', error.message ?? error));
      if (!this.#stopped) this.#timer = setTimeout(loop, LOOK_EVERY);
    };
    void loop();
  }

  stop() {
    this.#stopped = true;
    clearTimeout(this.#timer);
  }

  /** Posts unless there is a round under five minutes old, from here or from another server with the same key. */
  async tick(now = Date.now()) {
    const last: Posted | null = scValToNative(await read(this.#prices, 'posted'));
    if (last && now / 1000 - Number(last.time) < ROUND) return;

    if (!this.#rate || now - this.#rate.read > RATE_KEPT_FOR) {
      // An hour-old rate is as good as today's, so a Treasury that cannot be reached holds nothing up.
      await latestBillRate(new Date(now)).then(
        (percent) => (this.#rate = { percent, read: now }),
        (error) => {
          if (!this.#rate) throw error;
        },
      );
    }
    const stocks = stockPrice((await (await fetched(KRAKEN)).json()) as Ticker);
    const amount = (value: number) => nativeToScVal(BigInt(Math.round(value * Number(UNIT))), { type: 'i128' });
    await this.#account.send(new Contract(this.#prices).call('post', amount(stocks), amount(this.#rate!.percent / 100)));
  }
}
