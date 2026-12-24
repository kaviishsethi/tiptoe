/** What a fund could come to, judged by what really happened. Worked out here, never by a model. */
import { FIRST_YEAR, RETURNS } from './history.ts';
import { INVESTED } from './plan.ts';
import type { Plan, Stage, Timestamp } from './types.ts';

const MONTHS = 12;
/** `RETURNS` counts in hundredths of a percent. */
const WHOLE = 10_000;

/** Share of the fund in stocks, bills and gold when each sits in the middle of its range, which
 * is what the agent aims for. Scaled down if the middles come to more than the whole fund. The
 * rest is cash, which earns nothing. */
export function targetMix(stage: Stage): number[] {
  const middles = INVESTED.map((asset) => (stage[asset].min + stage[asset].max) / 200);
  const all = middles.reduce((sum, share) => sum + share, 0);
  return all > 1 ? middles.map((share) => share / all) : middles;
}

/** The calendar year since 1928 in which this stage's mix did worst, and how far it fell, in
 * percent. `fall` is 0 or less for a mix that has never had a losing year. */
export function worstYear(stage: Stage): { year: number; fall: number } {
  const mix = targetMix(stage);
  const changes = RETURNS.map((year) => mix.reduce((sum, share, i) => sum + share * year[i]!, 0) / WHOLE);
  const worst = changes.indexOf(Math.min(...changes));
  return { year: FIRST_YEAR + worst, fall: -changes[worst]! * 100 };
}

export interface Estimate {
  time: Timestamp;
  value: number;
  /** Added from now on, not counting what is already in the fund. */
  added: number;
}

/** The fund's remaining years, lived through one real run of calendar years. */
export interface Stretch {
  /** The first calendar year of the run. */
  from: number;
  /** One point now and one after each month until the fund opens. */
  points: Estimate[];
}

/**
 * Replays every run of calendar years since 1928 that is as long as the time the fund has left.
 * A gift goes in at the start of each month, each stage of the plan holds its own mix, and a
 * year's return is spread evenly over its months. Sorted from the worst ending to the best.
 */
export function stretches(
  { plan, unlock, yearLength }: { plan: Plan; unlock: Timestamp; yearLength: number },
  now: Timestamp,
  value: number,
  monthly: number,
): Stretch[] {
  const month = yearLength / MONTHS;
  const count = Math.max(1, Math.round((unlock - now) / month));
  const mixes = Array.from({ length: count }, (_, i) => {
    const time = now + i * month;
    return targetMix(plan.stages.find(({ until }) => time < until) ?? plan.stages.at(-1)!);
  });
  const monthlyGrowth = RETURNS.map((year) => year.map((change) => (1 + change / WHOLE) ** (1 / MONTHS) - 1));

  const starts = RETURNS.length - Math.ceil(count / MONTHS) + 1;
  return Array.from({ length: starts }, (_, start) => {
    const points: Estimate[] = [{ time: now, value, added: 0 }];
    let worth = value;
    for (let i = 0; i < count; i++) {
      const growth = monthlyGrowth[start + Math.floor(i / MONTHS)]!;
      worth = (worth + monthly) * (1 + mixes[i]!.reduce((sum, share, asset) => sum + share * growth[asset]!, 0));
      points.push({ time: Math.round(now + (i + 1) * month), value: worth, added: (i + 1) * monthly });
    }
    return { from: FIRST_YEAR + start, points };
  }).sort((a, b) => a.points.at(-1)!.value - b.points.at(-1)!.value);
}

/** Four of those runs, to show the spread. Three in four ended above `poor`, half above `typical`. */
export interface Outlook {
  worst: Stretch;
  poor: Stretch;
  typical: Stretch;
  best: Stretch;
  /** How many runs were replayed. */
  count: number;
}

export function outlook(...input: Parameters<typeof stretches>): Outlook {
  const all = stretches(...input);
  const at = (share: number) => all[Math.floor((all.length - 1) * share)]!;
  return { worst: at(0), poor: at(0.25), typical: at(0.5), best: at(1), count: all.length };
}
