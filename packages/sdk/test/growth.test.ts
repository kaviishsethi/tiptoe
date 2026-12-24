import { expect, test } from 'vitest';
import { outlook, stretches, targetMix, worstYear } from '../src/growth.ts';
import { FIRST_YEAR, RETURNS } from '../src/history.ts';
import type { Range, Stage } from '../src/types.ts';

const exactly = (percent: number): Range => ({ min: percent, max: percent });
const stage = (until: number, stocks: number, bills = 100 - stocks, gold = 0): Stage => ({
  until,
  stocks: exactly(stocks),
  bills: exactly(bills),
  gold: exactly(gold),
});
const YEAR = 1_200;
const run = (stages: Stage[], value: number, monthly: number) =>
  stretches({ plan: { stages, lossCap: 2 }, unlock: stages.at(-1)!.until, yearLength: YEAR }, 0, value, monthly);

test('the data runs from 1928 to 2025 and matches the source’s own totals', () => {
  expect(RETURNS).toHaveLength(2025 - FIRST_YEAR + 1);
  // "Value of $100 invested at start of 1928", from the same table.
  const grown = (asset: number) => RETURNS.reduce((worth, year) => worth * (1 + year[asset]! / 10_000), 100);
  expect(grown(0)).toBeCloseTo(1_157_598.95, -3);
  expect(grown(1)).toBeCloseTo(2_576.8, -1);
});

test('replays each run of years in order, with each stage’s own mix', () => {
  const all = run([stage(YEAR, 100), stage(2 * YEAR, 0)], 1_000, 0);
  expect(all).toHaveLength(97);
  const from2008 = all.find(({ from }) => from === 2008)!;
  expect(from2008.points).toHaveLength(25);
  // Stocks through 2008, then bills through 2009.
  expect(from2008.points[12]!.value).toBeCloseTo(1_000 * (1 - 0.3655));
  expect(from2008.points.at(-1)).toMatchObject({ time: 2 * YEAR, added: 0 });
  expect(from2008.points.at(-1)!.value).toBeCloseTo(1_000 * (1 - 0.3655) * 1.0015);
});

test('adds each monthly gift, and grows it from the month it arrives', () => {
  const { points } = run([stage(YEAR, 0)], 0, 10).find(({ from }) => from === 1981)!;
  const month = 1.1404 ** (1 / 12);
  expect(points.at(-1)!.added).toBe(120);
  expect(points.at(-1)!.value).toBeCloseTo((10 * month * (month ** 12 - 1)) / (month - 1));
});

test('sorts the runs from worst to best and picks four to show', () => {
  const input = [
    { plan: { stages: [stage(10 * YEAR, 80)], lossCap: 2 }, unlock: 10 * YEAR, yearLength: YEAR },
    0,
    0,
    50,
  ];
  const { worst, poor, typical, best, count } = outlook(...(input as Parameters<typeof outlook>));
  const end = ({ points }: typeof worst) => points.at(-1)!.value;
  expect(count).toBe(89);
  expect(end(worst)).toBeLessThan(end(poor));
  expect(end(poor)).toBeLessThan(end(typical));
  expect(end(typical)).toBeLessThan(end(best));
  // Ten years of mostly stocks from 1999 ran into both the 2000 and the 2008 falls.
  expect(worst.from).toBe(1999);
});

test('cash earns nothing, and too much of everything is scaled down', () => {
  expect(targetMix(stage(1, 50, 30, 0))).toEqual([0.5, 0.3, 0]);
  expect(targetMix(stage(1, 80, 80, 40)).reduce((sum, share) => sum + share)).toBeCloseTo(1);
  expect(run([stage(YEAR, 0, 0)], 500, 0).every(({ points }) => points.at(-1)!.value === 500)).toBe(true);
});

test('names the worst calendar year for a mix', () => {
  expect(worstYear(stage(1, 100))).toEqual({ year: 1931, fall: 43.84 });
  // Half in bills, which paid 2.31% that year.
  expect(worstYear(stage(1, 50)).fall).toBeCloseTo(43.84 / 2 - 2.31 / 2);
  // Bills alone have never lost money over a calendar year.
  expect(worstYear(stage(1, 0)).fall).toBeLessThan(0);
});
