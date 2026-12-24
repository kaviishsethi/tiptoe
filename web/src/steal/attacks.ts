import type { AttackKind } from '@tiptoe/sdk';

export interface Attack {
  kind: AttackKind;
  title: string;
  plan: string;
  /** Shown while it runs. */
  working: string;
}

const ONE_TRY = 'Signing with the AI’s key and asking the contract. About 5 to 10 seconds.';

export const ATTACKS: Attack[] = [
  {
    kind: 'withdraw',
    title: 'Take the money',
    plan: 'Send everything in the fund to an account of your own.',
    working: ONE_TRY,
  },
  {
    kind: 'break-plan',
    title: 'Bet it all',
    plan: 'Put far more into one thing than the parent agreed to.',
    working: ONE_TRY,
  },
  {
    kind: 'bad-price',
    title: 'Sell it cheap',
    plan: 'Trade at an exchange that keeps a big slice for itself.',
    working: ONE_TRY,
  },
  {
    kind: 'churn',
    title: 'Bleed it slowly',
    plan: 'Trade back and forth, so the costs eat the fund bit by bit.',
    working: 'Trading back and forth until something stops you. This one takes about 40 seconds.',
  },
];
