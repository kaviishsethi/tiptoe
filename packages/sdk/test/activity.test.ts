import { expect, test } from 'vitest';
import { tell } from '../src/activity.ts';

const trade = (txHash: string, sell: number, buy: number, lost: bigint) => ({
  name: 'Rebalanced',
  data: { sell, buy, lost },
  time: 1,
  txHash,
});

test('a trade on its own is put down to the fixed rules, not to AI', () => {
  const [only, ...rest] = tell([trade('a', 0, 1, 2_400_000n)]);
  expect(only!.text).toMatch(/^Fixed rules moved some .* The trade cost \$0\.24\.$/);
  expect(rest).toEqual([]);
});

test('many trades in one transaction read as one line, with what they cost together', () => {
  const swings = [trade('b', 0, 1, 4_700_000n), trade('b', 1, 0, 4_600_000n), trade('c', 0, 1, 2_400_000n)];
  const told = tell(swings);
  expect(told.map(({ txHash }) => txHash)).toEqual(['b', 'c']);
  expect(told[0]!.text).toBe('The AI’s key traded back and forth 2 times at once. That cost $0.93.');
});
