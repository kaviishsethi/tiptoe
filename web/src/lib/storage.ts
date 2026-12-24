import { DEPLOYMENT, type Dollars, type PlanDraft } from '@tiptoe/sdk';
import type { Fall, Purpose } from '../start/purposes.ts';

export type ApprovedPlan = Pick<PlanDraft, 'explanation' | 'source'>;

/** What this browser knows about a fund. Names, ages and recovery codes are kept here and nowhere else. */
export interface FundRecord {
  id: string;
  name: string;
  /** Age when the fund was made. */
  age?: number;
  /** The parent's 24 words. Missing for family members. */
  code?: string;
  /** What the parent was told when they approved the plan. */
  approved?: ApprovedPlan;
  opensAt?: number;
}

/** The unfinished "Start a fund" conversation, kept so a refresh loses nothing. */
export interface StartDraft {
  name: string;
  age: number;
  opensAt: number;
  purpose?: Purpose;
  fall?: Fall;
  /** Anything they added in their own words. */
  extra: string;
  /** All of it as the sentences the plan was written from. */
  words: string;
  goal: Dollars | null;
  changes: string[];
  draft?: PlanDraft;
  code?: string;
  codeSaved?: boolean;
}

function read<T>(key: string): T | null {
  const text = localStorage.getItem(key);
  return text ? (JSON.parse(text) as T) : null;
}
const write = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

/** Fund numbers start again with each deployment, so each keeps its own list. */
const FUNDS = `tiptoe.funds.${DEPLOYMENT.slice(-8)}`;
const START = 'tiptoe.start';
const GIVER = 'tiptoe.giver';

export const loadFunds = (): FundRecord[] => read(FUNDS) ?? [];
export const loadFund = (id: string) => loadFunds().find((fund) => fund.id === id);

/** Adds a fund, or fills in what is newly known about one. */
export function saveFund(fund: Partial<FundRecord> & { id: string }): FundRecord {
  const funds = loadFunds();
  const merged = { name: '', ...funds.find(({ id }) => id === fund.id), ...fund };
  write(FUNDS, [merged, ...funds.filter(({ id }) => id !== fund.id)]);
  return merged;
}

export const approvedPlan = ({ explanation, source }: PlanDraft): ApprovedPlan => ({ explanation, source });

export const loadStart = () => read<StartDraft>(START);
export const saveStart = (draft: StartDraft) => write(START, draft);
export const clearStart = () => localStorage.removeItem(START);

export const loadGiverSecret = () => read<string>(GIVER);
export const saveGiverSecret = (secret: string) => write(GIVER, secret);
