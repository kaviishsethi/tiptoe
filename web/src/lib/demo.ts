import type { TiptoeClient } from '@tiptoe/sdk';
import { ensureTestDollars, getGiver } from './giver.ts';
import { fitPlan } from './plan.ts';
import { keyFromCode, newRecoveryCode } from './recovery.ts';
import { approvedPlan, saveFund } from './storage.ts';
import { DEMO_YEAR, now } from './time.ts';

export const DEMO = {
  name: 'Mia',
  age: 12,
  opensAt: 18,
  words: 'University, and maybe a bit of adventure. A dip wouldn’t scare us, a crash would.',
  firstGift: 500,
};

export type DemoStep = 'plan' | 'key' | 'fund' | 'money';

/** Makes a sped-up fund with a first gift in it. Calls `onDone` as each step finishes. */
export async function createDemoFund(client: TiptoeClient, onDone: (step: DemoStep) => void): Promise<string> {
  const { name, age, opensAt, words } = DEMO;
  const amount = DEMO.firstGift.toFixed(2);
  const [draft] = await Promise.all([
    client.draftPlan({ words, childAge: age, unlockAge: opensAt }).then((plan) => {
      onDone('plan');
      return plan;
    }),
    ensureTestDollars(amount),
  ]);

  const code = newRecoveryCode();
  const key = keyFromCode(code);
  onDone('key');

  const start = now();
  const unlock = start + (opensAt - age) * DEMO_YEAR;
  const { fundId } = await client.createFund({ key, plan: fitPlan(draft.plan, start, unlock), unlock, demo: true });
  saveFund({ id: fundId, name, age, opensAt, code, approved: approvedPlan(draft) });
  onDone('fund');

  await client.deposit({ fundId, amount, giver: getGiver() });
  onDone('money');
  return fundId;
}
