import { TiptoeError, type Dollars } from './types.ts';

/** Tokens and prices have 7 decimals on chain. */
export const UNIT = 10_000_000n;

/** Shares and percentages are millionths on chain: 1% is 10,000. */
export const PER_PERCENT = 10_000;

/** "12.5" to 125000000n. Rejects anything that is not a plain positive amount. */
export function toUnits(dollars: Dollars): bigint {
  const match = /^(\d{1,12})(?:\.(\d{1,2}))?$/.exec(dollars);
  if (!match) throw new TiptoeError('unknown', 'Enter an amount like 25 or 25.50.');
  return BigInt(match[1]!) * UNIT + BigInt((match[2] ?? '').padEnd(2, '0')) * (UNIT / 100n);
}

/** Rounds down to the cent, so a screen never shows more than there is. */
export function toDollars(units: bigint): Dollars {
  const cents = units / (UNIT / 100n);
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
}
