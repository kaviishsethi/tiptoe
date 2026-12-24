import type { AttackKind } from '@tiptoe/sdk';

export const ATTACKS: { kind: AttackKind; title: string; plan: string }[] = [
  { kind: 'withdraw', title: 'Take the money', plan: 'Send everything in the fund to an account of your own.' },
  { kind: 'break-plan', title: 'Bet it all', plan: 'Put far more into one thing than the parent agreed to.' },
  { kind: 'bad-price', title: 'Sell it cheap', plan: 'Make a trade at a terrible price, with you on the other side.' },
  { kind: 'churn', title: 'Bleed it slowly', plan: 'Trade back and forth, so the costs eat the fund bit by bit.' },
];
