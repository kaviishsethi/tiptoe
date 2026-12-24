import type { Activity, Fund, HistoryPoint, Timestamp, TxResult } from '@tiptoe/sdk';
import type { FundRecord } from '../lib/storage.ts';
import { yearsSince } from '../lib/time.ts';

/** Everything the panels on a fund's page share. */
export interface FundView {
  fund: Fund;
  activity: Activity[];
  activityError: string | null;
  history: HistoryPoint[];
  record: FundRecord;
  /** Changes what this browser remembers about the fund. */
  remember: (changes: Partial<FundRecord>) => void;
  refresh: () => Promise<void>;
  /** Shows a confirmation with a link to the transaction, then reads the fund again. */
  confirm: (text: string, tx?: TxResult) => Promise<void>;
}

/** The child's age at a moment, or null when this browser wasn't told it. */
export function ageAt({ fund, record }: Pick<FundView, 'fund' | 'record'>, time: Timestamp): number | null {
  if (record.age === undefined) return null;
  return record.age + Math.round((time - fund.createdAt) / fund.yearLength);
}

/** Seconds the contract's clock can run behind ours: it only moves when a ledger closes. */
const LEDGER_LAG = 10;

export const secondsUntilOpen = (fund: Fund, at: Timestamp) => Math.max(0, fund.unlock + LEDGER_LAG - at);
export const isOpen = (fund: Fund, at: Timestamp) => secondsUntilOpen(fund, at) === 0;

/** The fund year we are in. The last one is the birthday the fund opens on. */
export const currentYear = (fund: Fund, at: Timestamp) =>
  isOpen(fund, at) ? Math.round((fund.unlock - fund.createdAt) / fund.yearLength) : yearsSince(fund, at);

export function yearLabel({ name, age }: FundRecord, year: number): string {
  if (age === undefined) return `Year ${year + 1}`;
  return name ? `${name}, ${age + year}` : `Age ${age + year}`;
}
