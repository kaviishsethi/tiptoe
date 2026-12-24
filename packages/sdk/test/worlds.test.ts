import { expect, test } from 'vitest';
import { DEMO_YEAR, FIRST_YEAR, RETURNS, WORLDS, demoWorld, idOf, locate, replayYear } from '../src/internal.ts';

const [real, a, b] = WORLDS;
const REPLAY = RETURNS.length * DEMO_YEAR;

test('a fund’s id says which world it lives in', () => {
  expect(locate('12')).toEqual({ world: real, fund: 12n });
  expect(locate('a12')).toEqual({ world: a, fund: 12n });
  expect(idOf({ world: b!, fund: 3n })).toBe('b3');
  for (const wrong of ['', 'a', 'z1', '1a', '-1', 'a1/../2', '1'.repeat(19)]) {
    expect(() => locate(wrong)).toThrow('no fund with that number');
  }
});

test('demo worlds replay one calendar year a minute, half a replay apart', () => {
  expect(replayYear({ world: real! }, 0)).toBeNull();
  expect(replayYear({ world: a! }, 0)).toBe(FIRST_YEAR);
  expect(replayYear({ world: a! }, DEMO_YEAR - 1)).toBe(FIRST_YEAR);
  expect(replayYear({ world: a! }, 80 * DEMO_YEAR)).toBe(2008);
  expect(replayYear({ world: a! }, REPLAY)).toBe(FIRST_YEAR);
  expect(replayYear({ world: b! }, 0)).toBe(FIRST_YEAR + RETURNS.length / 2);
});

test('a new demo fund always gets at least half a replay before prices start over', () => {
  for (let now = 1_800_000_000; now < 1_800_000_000 + 2 * REPLAY; now += 7) {
    const world = demoWorld(now);
    const left = REPLAY - ((now + world.phase!) % REPLAY);
    expect(left).toBeGreaterThanOrEqual(REPLAY / 2);
  }
  // Longer than the 30 years the vault lets any fund run.
  expect(REPLAY / 2).toBeGreaterThanOrEqual(30 * DEMO_YEAR);
});
