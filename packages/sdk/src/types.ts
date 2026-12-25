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
  /** Null while the fund holds some and it has no price. */
  value: Dollars | null;
  /** Share of the fund, 0-100. Null while the fund's value is. */
  share: number | null;
  /** A real-time fund's prices are `live` and a demo fund's are `replayed` from history. A test
   * dollar is `fixed` at $1. `none` when the price contract will not quote it, which also stops all trading. */
  priceSource: 'live' | 'replayed' | 'fixed' | 'none';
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
  /** The ML-DSA-65 public keys that account answers to, one or two. Each can act alone. */
  keys: Uint8Array[];
  agent: string | null;
  createdAt: Timestamp;
  unlock: Timestamp;
  /** Seconds per "year": 31557600, or 60 for a sped-up demo fund. */
  yearLength: number;
  /** Null while something it holds has no price. */
  value: Dollars | null;
  /** The ledger's clock when `value` was worked out. */
  pricedAt: Timestamp;
  putIn: Dollars;
  holdings: Holding[];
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

/** An ML-DSA-65 key. A parent's never leaves their browser; the AI's is on the server. */
export interface QuantumKey {
  publicKey: Uint8Array;
  sign(message: Uint8Array): Promise<Uint8Array>;
}

/** The public keys a fund's owner answers to: never none, never more than two. */
export type GuardianKeys = [first: Uint8Array, second?: Uint8Array];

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

/** One turn of a conversation with the guide. Must not contain names. */
export interface GuideMessage {
  from: 'family' | 'guide';
  text: string;
}

export interface GuideReply {
  text: string;
  /** `fixed` answers are put together by code. AI did not write them. */
  source: 'ai' | 'fixed';
  /** A plan they asked for. Nothing changes until the parent signs it. */
  draft?: PlanDraft;
  /** The last trade, if they had the mix checked and money moved. */
  tx?: TxResult;
}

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
    key: QuantumKey;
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

  /** Guardians only: each needs one of the fund's quantum-safe keys. */
  setPlan(input: { fundId: string; plan: Plan; key: QuantumKey }): Promise<TxResult>;
  setAgent(input: { fundId: string; enabled: boolean; key: QuantumKey }): Promise<TxResult>;
  withdraw(input: { fundId: string; to: string; key: QuantumKey }): Promise<TxResult>;
  /** Makes `keys` the only ones that open the fund: adds a second, replaces a lost one or removes one. */
  setKeys(input: { fundId: string; keys: GuardianKeys; key: QuantumKey }): Promise<TxResult>;

  /** Checks the fund's mix now and trades if the rules say so. Resolves with what happened and why. */
  runAgent(fundId: string): Promise<{ text: string; tx?: TxResult }>;
  /** Questions to start from, and whether AI will answer or only these have answers. */
  openGuide(fundId: string): Promise<{ source: GuideReply['source']; questions: string[] }>;
  /**
   * `messages` is the conversation so far, ending with their question. `startAge` is the child's age
   * when the fund was made, sent only from the parent's browser: it lets the guide draft a new plan.
   */
  askGuide(input: { fundId: string; messages: GuideMessage[]; startAge?: number }): Promise<GuideReply>;
  /** Demo funds only. */
  attack(fundId: string, kind: AttackKind): Promise<AttackResult>;
  /**
   * Demo funds only, before they open. Asks for the money with this key, a guardian's or any
   * other, and puts the contract's refusal on the ledger.
   */
  askEarly(input: { fundId: string; to: string; key: QuantumKey }): Promise<Answer>;
}
