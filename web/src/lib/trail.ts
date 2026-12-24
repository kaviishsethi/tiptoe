import type { Mark } from '@tiptoe/sdk';
import { toNumber } from './money.ts';

export interface Step {
  year: number;
  total: number;
}

/**
 * One step per fund year up to now. Each is the total put in by then, so prints never shrink.
 * Years nobody added to repeat the year before, and years before the first dollar have no print.
 */
export function stepsFromMarks(marks: Mark[], currentYear: number): Step[] {
  const totals = new Map(marks.map((mark) => [mark.year, toNumber(mark.total)]));
  const last = Math.max(currentYear, ...totals.keys());
  const steps: Step[] = [];
  let total = 0;
  for (let year = 0; year <= last; year++) {
    total = totals.get(year) ?? total;
    if (total > 0) steps.push({ year, total });
  }
  return steps;
}
