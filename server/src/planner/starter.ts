import type { Plan, Range, Stage, Timestamp } from '@tiptoe/sdk/internal';
import { YEAR } from '@tiptoe/sdk/internal';

/** The most trading may cost in a year, in percent. Not left to the model. */
export const LOSS_CAP = 2;

const range = (min: number, max: number): Range => ({ min, max });

/** A plain glide path: less in stocks as the date gets closer. `yearsLeft` is when each
 * stage ends, counted back from the unlock date. */
const PATH: { yearsLeft: number; mix: Pick<Stage, 'stocks' | 'bills' | 'gold'> }[] = [
  { yearsLeft: 10, mix: { stocks: range(60, 80), bills: range(10, 30), gold: range(0, 10) } },
  { yearsLeft: 5, mix: { stocks: range(40, 60), bills: range(30, 50), gold: range(0, 10) } },
  { yearsLeft: 2, mix: { stocks: range(20, 40), bills: range(50, 70), gold: range(0, 10) } },
  { yearsLeft: 0, mix: { stocks: range(0, 15), bills: range(70, 90), gold: range(0, 5) } },
];

/** The plan people get without an AI. It depends on nothing but the time left. */
export function starterPlan(now: Timestamp, unlock: Timestamp): { plan: Plan; explanation: string } {
  const stages = PATH.map(({ yearsLeft, mix }) => ({ until: unlock - yearsLeft * YEAR, ...mix })).filter(
    ({ until }) => until > now,
  );
  const { stocks } = stages[0]!;
  return {
    plan: { stages, lossCap: LOSS_CAP },
    explanation:
      `This is our standard starter plan. It looks only at how long the money has to grow, not at what you wrote. ` +
      `It begins with ${stocks.min}% to ${stocks.max}% in stocks, which rise most over long periods but can fall hard in any one year. ` +
      `As the unlock date gets closer it moves into treasury bills, so a late fall in the market does less damage.`,
  };
}
