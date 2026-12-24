import type { Plan, Stage } from '@tiptoe/sdk';
import { YEAR } from '../lib/time.ts';

const CHILD_AGE = 4;
const ALLOWED_DRIFT = 8;

const around = (percent: number) => ({ min: percent - ALLOWED_DRIFT, max: percent + ALLOWED_DRIFT });

const until = (age: number, stocks: number, bills: number, gold: number): Stage => ({
  until: (age - CHILD_AGE) * YEAR,
  stocks: around(stocks),
  bills: around(bills),
  gold: around(gold),
});

export const EXAMPLE_PLAN: Plan = {
  lossCap: 2,
  stages: [until(9, 65, 25, 10), until(14, 45, 45, 10), until(18, 15, 75, 10)],
};
