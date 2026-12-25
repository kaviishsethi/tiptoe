import type { Fund, Timestamp } from '@tiptoe/sdk';

/** Matches the contract's real-time year, in seconds. */
export const YEAR = 31_557_600;
export const DEMO_YEAR = 60;

export const now = (): Timestamp => Math.floor(Date.now() / 1000);

export const isDemo = (fund: Pick<Fund, 'yearLength'>) => fund.yearLength < YEAR;

const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const formatDate = (time: Timestamp) => longDate.format(time * 1000);

const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** A moment on a chart: the time of day when the whole chart is a day or two, the date otherwise. */
export function formatMoment(time: Timestamp, points: { time: Timestamp }[]): string {
  const span = points.at(-1)!.time - points[0]!.time;
  return span < 2 * 86_400 ? `at ${clock.format(time * 1000)}` : `on ${shortDate.format(time * 1000)}`;
}

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const month = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' });

/** Four evenly spaced times to name under a chart. `last` names the end. */
export function evenMoments(points: { time: Timestamp }[], last: string): { time: Timestamp; label: string }[] {
  const from = points[0]!.time;
  const span = points.at(-1)!.time - from;
  const format = span < 2 * 86_400 ? clock : span < 300 * 86_400 ? day : month;
  return [0, 1, 2, 3].map((third) => {
    const time = from + (span * third) / 3;
    return { time, label: third === 3 ? last : format.format(time * 1000) };
  });
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function formatAgo(time: Timestamp, at: Timestamp): string {
  const seconds = Math.max(0, at - time);
  if (seconds < 45) return 'just now';
  if (seconds < 3600) return relative.format(-Math.round(seconds / 60), 'minute');
  if (seconds < 86_400) return relative.format(-Math.round(seconds / 3600), 'hour');
  if (seconds < 7 * 86_400) return relative.format(-Math.round(seconds / 86_400), 'day');
  return formatDate(time);
}

/** "3 min 20 s", for counting down a sped-up fund. */
export function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `${rest} s`;
  return rest === 0 ? `${minutes} min` : `${minutes} min ${rest} s`;
}

/** Whole fund years that have passed since the fund was made. */
export function yearsSince(fund: Pick<Fund, 'createdAt' | 'yearLength'>, at: Timestamp): number {
  return Math.max(0, Math.floor((at - fund.createdAt) / fund.yearLength));
}
