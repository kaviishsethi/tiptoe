/** What a fund could grow to. Worked out here, never by a model. */
import type { Plan, Range, Stage, Timestamp } from './types.ts';

/**
 * Yearly growth used for estimates. Set below the long-run averages, so they err towards
 * saving more. Averages for 1928-2025: US stocks 10.0%, 3-month treasury bills 3.4%, gold 5.6%.
 * Source: Aswath Damodaran, NYU Stern, "Historical Returns on Stocks, Bonds and Bills",
 * pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/histretSP.html, read December 2026.
 */
export const GROWTH = { stocks: 0.07, bills: 0.03, gold: 0.03 };

const MONTHS = 12;
const middle = ({ min, max }: Range) => (min + max) / 200;

const yearlyGrowth = (stage: Stage) =>
  middle(stage.stocks) * GROWTH.stocks + middle(stage.bills) * GROWTH.bills + middle(stage.gold) * GROWTH.gold;

export interface Estimate {
  time: Timestamp;
  value: number;
  /** Added from now on, not counting what is already in the fund. */
  added: number;
}

/**
 * One point now and one after each month until `unlock`. A gift goes in at the start of each
 * month, and each stage of the plan grows at its own rate.
 */
export function estimateGrowth(
  { plan, unlock, yearLength }: { plan: Plan; unlock: Timestamp; yearLength: number },
  now: Timestamp,
  value: number,
  monthly: number,
): Estimate[] {
  const month = yearLength / MONTHS;
  const count = Math.max(1, Math.round((unlock - now) / month));
  const points: Estimate[] = [{ time: now, value, added: 0 }];
  let worth = value;
  for (let i = 0; i < count; i++) {
    const time = now + i * month;
    const stage = plan.stages.find(({ until }) => time < until) ?? plan.stages.at(-1)!;
    worth = (worth + monthly) * (1 + yearlyGrowth(stage)) ** (1 / MONTHS);
    points.push({ time: Math.round(time + month), value: worth, added: (i + 1) * monthly });
  }
  return points;
}
