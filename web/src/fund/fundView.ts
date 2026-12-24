import type { Activity, Fund, Timestamp, TxResult } from '@tiptoe/sdk';
import type { FundRecord } from '../lib/storage.ts';
import { yearsSince } from '../lib/time.ts';

/** Everything the panels on a fund's page share. */
export interface FundView {
  fund: Fund;
  activity: Activity[];
  activityError: string | null;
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

/** The fund year we are in. It stops counting when the fund opens. */
export const currentYear = (fund: Fund, at: Timestamp) => yearsSince(fund, Math.min(at, fund.unlock));

export function yearLabel({ name, age }: FundRecord, year: number): string {
  if (age === undefined) return `Year ${year + 1}`;
  return name ? `${name}, ${age + year}` : `Age ${age + year}`;
}
