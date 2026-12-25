import type { Fund, HistoryPoint, Stretch, Timestamp } from '@tiptoe/sdk';
import { formatDollars, toNumber } from './money.ts';
import { isDemo } from './time.ts';

export interface GrowthPoint {
  time: Timestamp;
  value: number;
  putIn: number;
}

const DAY = 86_400;
const LOOK_BACK = [
  { id: '1D', seconds: DAY, words: 'in the past day' },
  { id: '1W', seconds: 7 * DAY, words: 'in the past week' },
  { id: '1M', seconds: 30 * DAY, words: 'in the past month' },
  { id: '1Y', seconds: 365 * DAY, words: 'in the past year' },
] as const;

export type LookBack = (typeof LOOK_BACK)[number]['id'] | 'all';

/** What the server noted, up to the value on screen. */
export function pastPoints(fund: Fund, history: HistoryPoint[]): GrowthPoint[] {
  const points = history.map(({ time, value, putIn }) => ({ time, value: toNumber(value), putIn: toNumber(putIn) }));
  // Without a price for all it holds, there is no value to end on. An emptied fund is worth nothing,
  // which is not a fall in the market.
  if (fund.value === null || toNumber(fund.value) === 0) return points;
  const latest = { time: fund.pricedAt, value: toNumber(fund.value), putIn: toNumber(fund.putIn) };
  return [...points.filter(({ time }) => time < latest.time), latest];
}

/** Only the ranges this fund is old enough to fill. */
export function lookBacks(fund: Fund, points: GrowthPoint[]): LookBack[] {
  const span = points.length ? points.at(-1)!.time - points[0]!.time : 0;
  const filled = isDemo(fund) ? [] : LOOK_BACK.filter(({ seconds }) => span > seconds);
  return [...filled.map(({ id }) => id), 'all'];
}

/** The points in a range, starting from the last one before it. */
export function within(points: GrowthPoint[], range: LookBack): GrowthPoint[] {
  const look = LOOK_BACK.find(({ id }) => id === range);
  if (!look || !points.length) return points;
  const start = points.at(-1)!.time - look.seconds;
  const first = points.findLastIndex(({ time }) => time <= start);
  return points.slice(Math.max(0, first));
}

export const rangeWords = (range: LookBack) => LOOK_BACK.find(({ id }) => id === range)?.words ?? '';

/** Growth alone: money the family added in between is taken out. */
export const gain = (from: GrowthPoint | null, to: GrowthPoint) =>
  to.value - to.putIn - (from ? from.value - from.putIn : 0);

/** "Up $4.26 (0.3%) on the $1,300 put in." */
export function growthLine(point: GrowthPoint): string {
  const putIn = `${formatDollars(point.putIn)} put in`;
  const change = gain(null, point);
  if (Math.abs(change) < 0.01) return `${putIn}.`;
  const percent = ((Math.abs(change) / point.putIn) * 100).toFixed(1);
  const share = percent === '0.0' ? '' : ` (${percent}%)`;
  return `${change > 0 ? 'Up' : 'Down'} ${formatDollars(Math.abs(change).toFixed(2))}${share} on the ${putIn}.`;
}

/** Today, then every birthday until the fund opens, if the years ahead went like one run of past years. */
export function futurePoints(fund: Fund, at: Timestamp, { points: months }: Stretch): GrowthPoint[] {
  const already = toNumber(fund.putIn);
  const halfMonth = fund.yearLength / 24;
  const years = Math.round((fund.unlock - fund.createdAt) / fund.yearLength);
  const birthdays = Array.from({ length: years }, (_, year) => fund.createdAt + (year + 1) * fund.yearLength);
  return [at, ...birthdays.filter((birthday) => birthday > at)].map((time) => {
    // Months are counted from today, so the nearest one stands in for the birthday.
    const { value, added } = months.findLast((month) => month.time <= time + halfMonth)!;
    return { time, value, putIn: already + added };
  });
}
