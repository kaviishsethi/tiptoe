/** The only interface between the web app and everything behind it. */

export type Asset = 'cash' | 'stocks' | 'bills' | 'gold';

/** Whole test dollars as a decimal string, e.g. "3650.00". Never a float. */
export type Dollars = string;

/** Unix seconds. */
export type Timestamp = number;

/** Percent range, 0-100. */
export interface Range {
  min: number;
  max: number;
}

/** The mix allowed until `until`. The last stage ends at or after the unlock date. */
export interface Stage {
  until: Timestamp;
  stocks: Range;
  bills: Range;
  gold: Range;
}

export interface Plan {
  stages: Stage[];
  /** Most that trading (not markets) may lose in any 365 days, in percent. */
  lossCap: number;
}

export interface PlanRequest {
  /** The family's own words. Must not contain names. */
  words: string;
  childAge: number;
  unlockAge: number;
  goal?: Dollars;
  /** The plan they want changed, if there is one. */
  current?: (Omit<Stage, 'until'> & { untilAge: number })[];
}

export interface PlanDraft {
  plan: Plan;
  /** Plain-language reasons, for a parent to read. */
  explanation: string;
  /** Needed each month to reach the goal in three of four past runs of years, if a goal was given. Computed by code. */
  monthly?: Dollars;
  /** Shown above everything else on the approval screen. */
  warnings: string[];
  source: 'ai' | 'starter';
}

export interface Holding {
  asset: Asset;
  value: Dollars;
  /** Share of the fund, 0-100. */
  share: number;
  price: Dollars;
  priceSource: 'live' | 'simulated';
  priceTime: Timestamp;
}

/** Total put in by the end of each fund year. This is the footprint chart. */
export interface Mark {
  year: number;
  total: Dollars;
}

/** What a fund was worth at one moment, and the total paid in by then. */
export interface HistoryPoint {
  time: Timestamp;
  value: Dollars;
  putIn: Dollars;
}

export interface Monthly {
  id: string;
  from: string;
  amount: Dollars;
  nextDue: Timestamp;
}

export interface Fund {
  id: string;
  parentAccount: string;
  agent: string | null;
  createdAt: Timestamp;
  unlock: Timestamp;
  /** Seconds per "year": 31557600, or 60 for a sped-up demo fund. */
  yearLength: number;
  value: Dollars;
  putIn: Dollars;
  holdings: Holding[];
  marks: Mark[];
  plan: Plan;
  /** Trading loss used in the last 365 days, in percent of the fund. */
  lossUsed: number;
  monthly: Monthly[];
}

export interface Activity {
  kind: 'created' | 'deposit' | 'monthly' | 'skipped' | 'rebalance' | 'plan' | 'agent' | 'withdraw' | 'blocked';
  time: Timestamp;
  /** Plain sentence, ready to show. */
  text: string;
  txHash: string;
}

export interface TxResult {
  txHash: string;
  /** Block explorer link. */
  url: string;
}

/** Holds the parent's ML-DSA-65 key. The seed never leaves the browser. */
export interface ParentKey {
  publicKey: Uint8Array;
  sign(message: Uint8Array): Promise<Uint8Array>;
}

/** An ordinary Stellar account that puts money in. */
export interface Giver {
  address: string;
  signTransaction(xdr: string): Promise<string>;
  signAuthEntry?(xdr: string): Promise<string>;
}

export type AttackKind = 'withdraw' | 'break-plan' | 'bad-price' | 'churn';

export interface AttackResult {
  kind: AttackKind;
  blocked: boolean;
  /** Plain sentence: what was tried and which rule stopped it. */
  text: string;
  /** Contract error name, e.g. "OutsidePlan". */
  error: string;
  /** Present when the failed attempt reached the ledger; otherwise it was refused in simulation. */
  tx?: TxResult;
}

/** What the contract answered to one request for the money. */
export type Answer = Omit<AttackResult, 'kind'>;

export type TiptoeErrorCode =
  | 'locked'
  | 'wrong-key'
  | 'outside-plan'
  | 'bad-price'
  | 'loss-cap'
  | 'stale-price'
  | 'not-enough-money'
  | 'not-found'
  | 'rate-limited'
  | 'network'
  | 'unknown';

/** Every client method rejects with this. `message` is safe to show. */
export class TiptoeError extends Error {
  constructor(
    public code: TiptoeErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'TiptoeError';
  }
}

export interface TiptoeClient {
  draftPlan(request: PlanRequest): Promise<PlanDraft>;

  createFund(input: {
    key: ParentKey;
    plan: Plan;
    unlock: Timestamp;
    demo: boolean;
  }): Promise<TxResult & { fundId: string }>;
  getFund(id: string): Promise<Fund>;
  getActivity(id: string): Promise<Activity[]>;
  /** Past values, oldest first, from when the server first saw the fund. */
  getHistory(id: string): Promise<HistoryPoint[]>;

  /** Creates or tops up a testnet account with test dollars. */
  faucet(address: string): Promise<void>;
  balance(address: string): Promise<Dollars>;
  deposit(input: { fundId: string; amount: Dollars; giver: Giver }): Promise<TxResult>;
  startMonthly(input: { fundId: string; amount: Dollars; giver: Giver }): Promise<TxResult & { monthlyId: string }>;
  stopMonthly(input: { monthlyId: string; giver: Giver }): Promise<TxResult>;

  /** Parent-only calls: each needs the quantum-safe key. */
  setPlan(input: { fundId: string; plan: Plan; key: ParentKey }): Promise<TxResult>;
  setAgent(input: { fundId: string; enabled: boolean; key: ParentKey }): Promise<TxResult>;
  withdraw(input: { fundId: string; to: string; key: ParentKey }): Promise<TxResult>;

  /** Asks the agent to look at the fund now. Resolves with what it did and why. */
  runAgent(fundId: string): Promise<{ text: string; tx?: TxResult }>;
  /** Demo funds only. */
  attack(fundId: string, kind: AttackKind): Promise<AttackResult>;
  /**
   * Demo funds only, before they open. Asks for the money with this key, the parent's or any
   * other, and puts the contract's refusal on the ledger.
   */
  askEarly(input: { fundId: string; to: string; key: ParentKey }): Promise<Answer>;
}
