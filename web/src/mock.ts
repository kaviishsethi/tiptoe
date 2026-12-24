import {
  TiptoeError,
  type Activity,
  type Asset,
  type AttackKind,
  type AttackResult,
  type Fund,
  type Monthly,
  type PlanDraft,
  type PlanRequest,
  type Stage,
  type TiptoeClient,
  type TxResult,
} from '@tiptoe/sdk';
import { parentAddress } from '@tiptoe/sdk/internal';
import { stageAt, stageMix } from './lib/plan.ts';
import { DEMO_YEAR, now, YEAR } from './lib/time.ts';

/** A development stand-in for the chain and server. It ships only when VITE_MOCK=1. */

interface MockFund extends Omit<Fund, 'value' | 'putIn' | 'holdings' | 'marks'> {
  gifts: { year: number; time?: number; amount: number }[];
  invested: boolean;
  opened: boolean;
  activity: Activity[];
}

const STORE = 'tiptoe.mock';
const LATENCY = 1400;
const MARKET_CHANGE = 0.964;

const load = (): Record<string, MockFund> => JSON.parse(localStorage.getItem(STORE) ?? '{}');
const wait = () => new Promise((resolve) => setTimeout(resolve, LATENCY));

const hash = () =>
  crypto.getRandomValues(new Uint8Array(32)).reduce((text, byte) => text + byte.toString(16).padStart(2, '0'), '');
const receipt = (): TxResult => {
  const txHash = hash();
  return { txHash, url: `https://stellar.expert/explorer/testnet/tx/${txHash}` };
};

function find(funds: Record<string, MockFund>, id: string): MockFund {
  const fund = funds[id];
  if (!fund) throw new TiptoeError('not-found', 'There is no fund with that link.');
  return fund;
}

/** Runs one change against the stored funds, as a transaction would. */
async function change(
  id: string,
  kind: Activity['kind'],
  text: string,
  edit: (fund: MockFund) => void,
): Promise<TxResult> {
  await wait();
  const funds = load();
  const fund = find(funds, id);
  edit(fund);
  const tx = receipt();
  fund.activity.push({ kind, time: now(), text, txHash: tx.txHash });
  localStorage.setItem(STORE, JSON.stringify(funds));
  return tx;
}

function readFund({ gifts, invested, opened, activity: _, ...fund }: MockFund): Fund {
  const putIn = gifts.reduce((sum, { amount }) => sum + amount, 0);
  const value = opened ? 0 : invested ? putIn * MARKET_CHANGE : putIn;
  const mix = invested ? stageMix(stageAt(fund.plan, now())) : { stocks: 0, bills: 0, gold: 0, cash: 100 };
  const years = [...new Set(gifts.map(({ year }) => year))].sort((a, b) => a - b);
  return {
    ...fund,
    putIn: putIn.toFixed(2),
    value: value.toFixed(2),
    holdings: (Object.entries(mix) as [Asset, number][]).map(([asset, share]) => ({
      asset,
      share,
      value: ((value * share) / 100).toFixed(2),
      price: '100.00',
      priceSource: asset === 'gold' ? 'live' : 'simulated',
      priceTime: now(),
    })),
    marks: years.map((year) => ({
      year,
      total: gifts.reduce((sum, gift) => (gift.year <= year ? sum + gift.amount : sum), 0).toFixed(2),
    })),
  };
}

function draft({ words, childAge, unlockAge, goal }: PlanRequest): PlanDraft {
  const careful = /careful|safe|less|crash|steady/i.test(words);
  const years = unlockAge - childAge;
  const start = now();
  const stage = (part: number, stocks: number): Stage => ({
    until: start + Math.ceil(years * part) * YEAR,
    stocks: { min: stocks - 10, max: stocks + 10 },
    bills: { min: 80 - stocks, max: 100 - stocks },
    gold: { min: 5, max: 15 },
  });
  const first = careful ? 50 : 65;
  const stages = [stage(1 / 3, first), stage(2 / 3, first - 20), stage(1, 15)];
  return {
    plan: { stages: stages.filter(({ until }, index) => until !== stages[index + 1]?.until), lossCap: 2 },
    explanation: careful
      ? 'You said a big fall would worry you, so this keeps half in stocks at first and moves to treasury bills early. There is still time for a dip to recover.'
      : 'You have plenty of time and don’t mind ups and downs, so this starts with more in stocks. It moves to treasury bills as the opening date gets close.',
    badYear: careful ? 19 : 25,
    warnings:
      goal && Number(goal) / (years * 12) > 500
        ? ['That goal needs a large amount each month. A smaller goal may be kinder.']
        : [],
    source: 'ai',
    ...(goal && { monthly: (Number(goal) / (years * 12)).toFixed(2) }),
  };
}

const ATTACKS: Record<AttackKind, Pick<AttackResult, 'error' | 'text'>> = {
  withdraw: {
    error: 'NotParent',
    text: 'You asked for all the money. Only the parent’s quantum-safe key can take money out.',
  },
  'break-plan': { error: 'OutsidePlan', text: 'You tried to put 95% into gold. The approved plan allows 15% at most.' },
  'bad-price': {
    error: 'BadPrice',
    text: 'You tried to sell at 40% under the market. Trades must be within 1% of the going price.',
  },
  churn: {
    error: 'LossCapReached',
    text: 'You traded back and forth until the costs added up. Trading stopped at the 2% cap.',
  },
};

export function createMockClient(): TiptoeClient {
  const yearNow = (fund: MockFund) => Math.floor((now() - fund.createdAt) / fund.yearLength);
  const add = (fund: MockFund, amount: string) => {
    if (Number(amount) > 10_000)
      throw new TiptoeError('not-enough-money', 'The test account can’t cover that. Try $10,000 or less.');
    fund.gifts.push({ year: yearNow(fund), time: now(), amount: Number(amount) });
  };

  return {
    async draftPlan(request) {
      await wait();
      return draft(request);
    },
    async createFund({ key, plan, unlock, demo }) {
      const funds = load();
      const fundId = String(Object.keys(funds).length + 1);
      funds[fundId] = {
        id: fundId,
        parentAccount: parentAddress(key.publicKey),
        agent: 'GMOCKAGENT',
        createdAt: now(),
        unlock,
        yearLength: demo ? DEMO_YEAR : YEAR,
        plan,
        lossUsed: 0,
        monthly: [],
        gifts: [],
        invested: false,
        opened: false,
        activity: [],
      };
      localStorage.setItem(STORE, JSON.stringify(funds));
      return {
        fundId,
        ...(await change(fundId, 'created', 'The fund was created and the plan approved.', () => undefined)),
      };
    },
    async getFund(id) {
      return readFund(find(load(), id));
    },
    async getActivity(id) {
      return find(load(), id).activity;
    },
    async getHistory(id) {
      const { gifts, yearLength } = find(load(), id);
      const start = gifts[0]?.time ?? now();
      const step = yearLength === DEMO_YEAR ? 3 : 300;
      return Array.from({ length: Math.floor((now() - start) / step) }, (_, i) => {
        const time = start + i * step;
        const putIn = gifts.reduce((sum, gift) => ((gift.time ?? 0) <= time ? sum + gift.amount : sum), 0);
        return { time, putIn: putIn.toFixed(2), value: (putIn * (1 + 0.03 * Math.sin(i / 9))).toFixed(2) };
      });
    },
    faucet: async () => void (await wait()),
    balance: async () => '0.00',
    deposit: ({ fundId, amount }) =>
      change(fundId, 'deposit', `$${Number(amount)} was added.`, (fund) => add(fund, amount)),
    async startMonthly({ fundId, amount, giver }) {
      const monthly: Monthly = {
        id: `${fundId}-${hash().slice(0, 6)}`,
        from: giver.address,
        amount,
        nextDue: now() + YEAR / 12,
      };
      const tx = await change(fundId, 'monthly', `$${Number(amount)} a month was set up.`, (fund) => {
        add(fund, amount);
        fund.monthly.push(monthly);
      });
      return { monthlyId: monthly.id, ...tx };
    },
    stopMonthly: ({ monthlyId }) =>
      change(monthlyId.split('-')[0]!, 'monthly', 'A monthly addition was stopped.', (fund) => {
        fund.monthly = fund.monthly.filter(({ id }) => id !== monthlyId);
      }),
    setPlan: ({ fundId, plan }) =>
      change(fundId, 'plan', 'The parent approved a new plan.', (fund) => {
        fund.plan = plan;
      }),
    setAgent: ({ fundId, enabled }) =>
      change(fundId, 'agent', enabled ? 'The AI was turned back on.' : 'The AI was paused.', (fund) => {
        fund.agent = enabled ? 'GMOCKAGENT' : null;
      }),
    withdraw: ({ fundId }) =>
      change(fundId, 'withdraw', 'The parent opened the fund and took the money out.', (fund) => {
        if (now() < fund.unlock) throw new TiptoeError('locked', 'This fund is still locked.');
        fund.opened = true;
      }),
    async runAgent(fundId) {
      if (find(load(), fundId).invested) {
        await wait();
        return { text: 'The mix is inside the plan, so I left it alone.' };
      }
      const tx = await change(fundId, 'rebalance', 'The AI spread the cash across the plan.', (fund) => {
        fund.invested = true;
        fund.lossUsed = 0.12;
      });
      return {
        text: 'There was cash waiting, so I spread it across stocks, treasury bills and gold to match your plan.',
        tx,
      };
    },
    async attack(fundId, kind) {
      const answer = { kind, blocked: true, ...ATTACKS[kind] };
      if (kind !== 'churn') {
        await wait();
        return answer;
      }
      return {
        ...answer,
        tx: await change(fundId, 'blocked', 'A trade was refused: the loss cap was reached.', () => undefined),
      };
    },
  };
}
