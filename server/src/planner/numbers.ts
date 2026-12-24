/** The sums in a plan. They are worked out here, never by a model. */
import { YEAR, estimateGrowth, type Dollars, type Plan, type Timestamp } from '@tiptoe/sdk/internal';

/** What US stocks lost in 2008, the second worst year since 1928 (1931 was -43.8%). From the
 * same data as `GROWTH`. Bills and gold rose a little that year; that is not counted on here. */
export const BAD_YEAR_STOCKS = 0.37;

/** Percent, if the fund held as much in stocks as its first stage allows. */
export const badYear = (plan: Plan) => Math.round(plan.stages[0]!.stocks.max * BAD_YEAR_STOCKS);

/** What to put in each month, starting now, to have `goal` on `unlock`. Rounds up. */
export function monthlyFor(goal: Dollars, plan: Plan, now: Timestamp, unlock: Timestamp): Dollars {
  const oneDollar = estimateGrowth({ plan, unlock, yearLength: YEAR }, now, 0, 1).at(-1)!.value;
  return (Math.ceil((Number(goal) / oneDollar) * 100) / 100).toFixed(2);
}
