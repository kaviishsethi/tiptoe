import { appendFileSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { UNIT, WORLDS, toTiptoeError, type ChainFund, type Quote } from '@tiptoe/sdk/internal';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { History } from '../src/history.ts';

let folder: string;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'tiptoe-history-'));
});
afterEach(() => rmSync(folder, { recursive: true }));

const [real, demo] = WORLDS;
const one = { world: real!, fund: 1n };
const prices = [1n, 2n, 1n, 4n].map((dollars) => ({ price: dollars * UNIT, time: 0n, live: false })) as Quote[];
const fund = (paid: bigint[], stocks: bigint, demo = false) =>
  ({ put_in: paid.map((dollars) => dollars * UNIT), units: [0n, stocks * UNIT, 0n, 0n], demo }) as ChainFund;

test('notes a value every five minutes, and at once when money comes in', () => {
  const history = new History(folder);
  history.record(one, fund([100n], 50n), prices, 1_000);
  history.record(one, fund([100n], 60n), prices, 1_000 + 299);
  history.record(one, fund([100n], 60n), prices, 1_000 + 300);
  history.record(one, fund([150n], 90n), prices, 1_000 + 301);
  expect(history.read(one)).toEqual([
    { time: 1_000, value: '100.00', putIn: '100.00' },
    { time: 1_300, value: '120.00', putIn: '100.00' },
    { time: 1_301, value: '180.00', putIn: '150.00' },
  ]);
});

test('keeps up with a demo fund, whose year is a minute', () => {
  const history = new History(folder);
  for (const time of [0, 2, 3, 6]) history.record(one, fund([100n], 50n, true), prices, time);
  expect(history.read(one).map(({ time }) => time)).toEqual([0, 3, 6]);
});

test('carries on after a restart, and skips a line cut short', () => {
  new History(folder).record(one, fund([100n], 50n), prices, 1_000);
  const [vault] = readdirSync(folder);
  appendFileSync(join(folder, vault!, '1.csv'), '2000,10');
  const history = new History(folder);
  history.record(one, fund([100n], 50n), prices, 1_001);
  expect(history.read(one)).toHaveLength(1);
});

test('has nothing for a fund it never saw, or one nobody has paid into', () => {
  const history = new History(folder);
  history.record(one, fund([], 0n), prices, 1_000);
  expect(history.read(one)).toEqual([]);
  expect(history.read({ ...one, fund: 2n })).toEqual([]);
});

test('keeps each world’s fund 1 apart', () => {
  const history = new History(folder);
  history.record(one, fund([100n], 50n), prices, 1_000);
  expect(history.read({ world: demo!, fund: 1n })).toEqual([]);
});

test('writes nothing while gold in the fund has no price, and carries on when it has one again', () => {
  const history = new History(folder);
  const refused = [...prices.slice(0, 3), toTiptoeError('HostError: Error(Contract, #102)')];
  const holding = { ...fund([100n], 50n), units: [0n, 50n * UNIT, 0n, UNIT] } as ChainFund;
  history.record(one, holding, prices, 1_000);
  history.record(one, holding, refused, 2_000);
  history.record(one, holding, prices, 3_000);
  expect(history.read(one).map(({ time, value }) => [time, value])).toEqual([
    [1_000, '104.00'],
    [3_000, '104.00'],
  ]);
  // A fund with no gold in it is still worth exactly what its other prices say.
  const two = { ...one, fund: 2n };
  history.record(two, fund([100n], 50n), refused, 2_000);
  expect(history.read(two)).toHaveLength(1);
});
