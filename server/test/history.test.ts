import { appendFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { UNIT, type ChainFund, type Quote } from '@tiptoe/sdk/internal';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { History } from '../src/history.ts';

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'tiptoe-history-'));
});
afterEach(() => rmSync(folder, { recursive: true }));

const prices = [1n, 2n, 1n, 4n].map((dollars) => ({ price: dollars * UNIT, time: 0n, live: false })) as Quote[];
const fund = (paid: bigint[], stocks: bigint, demo = false) =>
  ({ put_in: paid.map((dollars) => dollars * UNIT), units: [0n, stocks * UNIT, 0n, 0n], demo }) as ChainFund;

test('notes a value every five minutes, and at once when money comes in', () => {
  const history = new History(folder);
  history.record(1, fund([100n], 50n), prices, 1_000);
  history.record(1, fund([100n], 60n), prices, 1_000 + 299);
  history.record(1, fund([100n], 60n), prices, 1_000 + 300);
  history.record(1, fund([150n], 90n), prices, 1_000 + 301);
  expect(history.read(1)).toEqual([
    { time: 1_000, value: '100.00', putIn: '100.00' },
    { time: 1_300, value: '120.00', putIn: '100.00' },
    { time: 1_301, value: '180.00', putIn: '150.00' },
  ]);
});

test('keeps up with a demo fund, whose year is a minute', () => {
  const history = new History(folder);
  for (const time of [0, 2, 3, 6]) history.record(1, fund([100n], 50n, true), prices, time);
  expect(history.read(1).map(({ time }) => time)).toEqual([0, 3, 6]);
});

test('carries on after a restart, and skips a line cut short', () => {
  new History(folder).record(1, fund([100n], 50n), prices, 1_000);
  const [vault] = readdirSync(folder);
  appendFileSync(join(folder, vault!, '1.csv'), '2000,10');
  const history = new History(folder);
  history.record(1, fund([100n], 50n), prices, 1_001);
  expect(history.read(1)).toHaveLength(1);
});

test('has nothing for a fund it never saw, or one nobody has paid into', () => {
  const history = new History(folder);
  history.record(1, fund([], 0n), prices, 1_000);
  expect(history.read(1)).toEqual([]);
  expect(history.read(2)).toEqual([]);
});
