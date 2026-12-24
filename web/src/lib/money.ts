import type { Dollars } from '@tiptoe/sdk';

export const toNumber = (amount: Dollars) => Number(amount);

const whole = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const exact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

/** "$3,650", or "$3,650.25" when there are cents. */
export function formatDollars(amount: Dollars | number): string {
  const value = Number(amount);
  return Number.isInteger(value) ? whole.format(value) : exact.format(value);
}

export const formatWhole = (amount: number) => whole.format(amount);

const short = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});
/** "$2.5K", for the side of a chart. */
export const formatShort = (amount: number) => short.format(amount);

/** Accepts what people type ("1,200", "$50"). Returns null unless it is a positive amount in dollars and cents. */
export function parseDollars(typed: string): Dollars | null {
  const cleaned = typed.replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned) || Number(cleaned) <= 0) return null;
  return Number(cleaned).toFixed(2);
}
