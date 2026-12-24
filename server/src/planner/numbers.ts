/** The sums in a plan. They are worked out here, never by a model. */
import { YEAR, outlook, type Dollars, type Plan, type Timestamp } from '@tiptoe/sdk/internal';

/**
 * What to put in each month, starting now, to have `goal` on `unlock` in three out of four of
 * the runs of years since 1928. Rounds up.
 */
export function monthlyFor(goal: Dollars, plan: Plan, now: Timestamp, unlock: Timestamp): Dollars {
  const oneDollar = outlook({ plan, unlock, yearLength: YEAR }, now, 0, 1).poor.points.at(-1)!.value;
  return (Math.ceil((Number(goal) / oneDollar) * 100) / 100).toFixed(2);
}
