import { expect, test } from 'vitest';
import { estimateGrowth } from '../src/growth.ts';
import type { Range, Stage } from '../src/types.ts';

const exactly = (percent: number): Range => ({ min: percent, max: percent });
const stage = (until: number, stocks: number): Stage => ({
  until,
  stocks: exactly(stocks),
  bills: exactly(100 - stocks),
  gold: exactly(0),
});

test('compounds each stage at its own rate', () => {
  const plan = { stages: [stage(1_200, 100), stage(2_400, 0)], lossCap: 2 };
  const points = estimateGrowth({ plan, unlock: 2_400, yearLength: 1_200 }, 0, 1_000, 0);
  expect(points).toHaveLength(25);
  expect(points[12]!.value).toBeCloseTo(1_000 * 1.07);
  expect(points.at(-1)!.value).toBeCloseTo(1_000 * 1.07 * 1.03);
  expect(points.at(-1)).toMatchObject({ time: 2_400, added: 0 });
});

test('adds each monthly gift, and grows it from the month it arrives', () => {
  const plan = { stages: [stage(1_200, 0)], lossCap: 2 };
  const last = estimateGrowth({ plan, unlock: 1_200, yearLength: 1_200 }, 0, 0, 10).at(-1)!;
  const month = 1.03 ** (1 / 12);
  expect(last.added).toBe(120);
  expect(last.value).toBeCloseTo((10 * month * (month ** 12 - 1)) / (month - 1));
});
