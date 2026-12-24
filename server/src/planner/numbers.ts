/** The sums in a plan. They are worked out here, never by a model. */
import { YEAR, type Dollars, type Plan, type Range, type Stage, type Timestamp } from '@tiptoe/sdk/internal';

/**
 * Yearly growth used to work out a monthly amount. Set below the long-run averages, so the
 * answer errs towards saving more. Averages for 1928-2025: US stocks 10.0%, 3-month
 * treasury bills 3.4%, gold 5.6%.
 * Source: Aswath Damodaran, NYU Stern, "Historical Returns on Stocks, Bonds and Bills",
 * pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histretSP.html, read December 2026.
 */
export const GROWTH = { stocks: 0.07, bills: 0.03, gold: 0.03 };

/** What US stocks lost in 2008, the second worst year in the same data (1931 was -43.8%).
 * Bills and gold rose a little that year; that is not counted on here. */
export const BAD_YEAR_STOCKS = 0.37;

const middle = ({ min, max }: Range) => (min + max) / 200;

const yearlyGrowth = (stage: Stage) =>
  middle(stage.stocks) * GROWTH.stocks + middle(stage.bills) * GROWTH.bills + middle(stage.gold) * GROWTH.gold;

/** Percent, if the fund held as much in stocks as its first stage allows. */
export const badYear = (plan: Plan) => Math.round(plan.stages[0]!.stocks.max * BAD_YEAR_STOCKS);

/** What to put in each month, starting now, to have `goal` on `unlock`. Rounds up. */
export function monthlyFor(goal: Dollars, plan: Plan, now: Timestamp, unlock: Timestamp): Dollars {
  const months = Math.max(1, Math.round((unlock - now) / (YEAR / 12)));
  // What $1 a month grows to, one month at a time, with each stage's own growth.
  let grown = 0;
  for (let month = 0; month < months; month++) {
    const time = now + (month * YEAR) / 12;
    const stage = plan.stages.find(({ until }) => time < until) ?? plan.stages.at(-1)!;
    grown = (grown + 1) * (1 + yearlyGrowth(stage)) ** (1 / 12);
  }
  return (Math.ceil((Number(goal) / grown) * 100) / 100).toFixed(2);
}
