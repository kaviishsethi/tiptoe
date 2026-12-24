import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { UNIT, deployments, toDollars, type ChainFund, type HistoryPoint, type Quote } from '@tiptoe/sdk/internal';

/**
 * Seconds between points when nothing was paid in. The test stock price swings up and back every
 * half hour, so hourly points would all land at the same height and hide it. A demo year is a minute.
 */
const REAL_PAUSE = 300;
const DEMO_PAUSE = 3;

const LINE = /^(\d+),(\d+\.\d\d),(\d+\.\d\d)$/gm;

/**
 * What each fund was worth over time. The chain keeps what was paid in but not past values, and
 * the network drops old events after about a week, so the server writes them down as it goes.
 *
 * One small text file per fund, about 2.7 MB for a year. Files sit under the
 * vault's address, because a new deployment numbers its funds from 1 again.
 */
export class History {
  readonly #folder: string;
  readonly #last = new Map<number, HistoryPoint | undefined>();

  constructor(folder: string) {
    this.#folder = join(folder, deployments.vault);
    mkdirSync(this.#folder, { recursive: true });
  }

  /** Adds a point if money was paid in or enough time has passed. */
  record(id: number, fund: ChainFund, prices: Quote[], now: number) {
    const paid = fund.put_in.at(-1);
    if (!paid) return;
    if (!this.#last.has(id)) this.#last.set(id, this.read(id).at(-1));
    const last = this.#last.get(id);
    const putIn = toDollars(paid);
    if (last && last.putIn === putIn && now - last.time < (fund.demo ? DEMO_PAUSE : REAL_PAUSE)) return;

    const worth = fund.units.reduce((sum, units, i) => sum + (units * prices[i]!.price) / UNIT, 0n);
    const point = { time: now, value: toDollars(worth), putIn };
    appendFileSync(this.#file(id), `${point.time},${point.value},${point.putIn}\n`);
    this.#last.set(id, point);
  }

  /** Oldest first. Empty for a fund that has never been seen. */
  read(id: number): HistoryPoint[] {
    let text: string;
    try {
      text = readFileSync(this.#file(id), 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw error;
    }
    // Matching whole lines skips one cut short by a crash.
    return [...text.matchAll(LINE)].map(([, time, value, putIn]) => ({
      time: Number(time),
      value: value!,
      putIn: putIn!,
    }));
  }

  readonly #file = (id: number) => join(this.#folder, `${id}.csv`);
}
