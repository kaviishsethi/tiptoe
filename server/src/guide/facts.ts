/**
 * What the guide knows about a fund. Every figure is worked out here or in the SDK, never by a
 * model, and written the way it should be read out. Nothing here names anyone.
 */
import {
  INVESTED,
  LIVE_PRICES,
  outlook,
  replayYearOf,
  worstYear,
  type Activity,
  type Fund,
} from '@tiptoe/sdk/internal';

/** What the Future screen assumes when nobody has promised anything. */
export const USUAL_GIFT = 50;
const RECENT = 10;

const exact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const dollars = (amount: number) => (Number.isInteger(amount) ? whole : exact).format(amount);
const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const range = ({ min, max }: { min: number; max: number }) => `${min}% to ${max}%`;

const isDemo = (fund: Fund) => replayYearOf(fund.id, 0) !== null;
export const hasOpened = (fund: Fund, now: number) => now >= fund.unlock;
const yearsUntil = (fund: Fund, time: number, now: number) => {
  const years = Math.max(0, (time - now) / fund.yearLength);
  return `${years.toFixed(1)} years${isDemo(fund) ? ' of demo time' : ''}`;
};
const stageNow = (fund: Fund, now: number) =>
  fund.plan.stages.find(({ until }) => now < until) ?? fund.plan.stages.at(-1)!;

/** "in 3 min 20 s" for a demo, a date for a real fund. */
export function opening(fund: Fund, now: number): string {
  if (!isDemo(fund)) return `on ${date.format(fund.unlock * 1000)}`;
  const left = Math.max(0, fund.unlock - now);
  return `in ${left >= 60 ? `${Math.floor(left / 60)} min ` : ''}${left % 60} s`;
}

/** Set while the price contract will not quote something, which stops trading for every real fund. */
const unpriced = (fund: Fund) => fund.holdings.find(({ priceSource }) => priceSource === 'none')?.asset;
export const noValue = (fund: Fund) =>
  `Nobody can say what it is worth right now, because ${unpriced(fund)} has no trusted price.`;

export function change(value: string, putIn: string): string {
  const gained = Number((Number(value) - Number(putIn)).toFixed(2));
  return gained === 0 ? 'level with what was put in' : `${gained > 0 ? 'up' : 'down'} ${dollars(Math.abs(gained))}`;
}

/** What losing a key means, which depends on whether there is another. */
export const ifKeyLost = ({ keys }: Fund) =>
  keys.length > 1
    ? 'If one guardian loses their key and its 24 words, the other can replace it from the Fund screen. If both guardians lose theirs, nobody can ever open the fund.'
    : 'The 24 words bring a lost key back. If the parent loses the words as well, nobody can ever open the fund. While they still have the key, they can give a second guardian one of their own from the Fund screen.';

export function snapshot(fund: Fund, agent: string, now: number) {
  const replayed = replayYearOf(fund.id, now);
  const stage = stageNow(fund, now);
  const opened = hasOpened(fund, now);
  return {
    kind:
      replayed === null
        ? 'A real-time fund on Stellar testnet, with test money.'
        : 'A sped-up demo fund with test money. One minute counts as a year.',
    guardians:
      fund.keys.length > 1
        ? 'Two, each with a key of their own. Either one alone can change the plan, pause trading, take the money out after the opening date, and replace or remove the other’s key.'
        : 'One, the parent, who holds the only key.',
    if_a_key_is_lost: ifKeyLost(fund),
    opened,
    opens: opened ? 'It has already opened. Only a guardian’s key can take the money out.' : opening(fund, now),
    worth: fund.value === null ? noValue(fund) : dollars(Number(fund.value)),
    put_in: dollars(Number(fund.putIn)),
    compared_with_put_in:
      fund.value === null
        ? 'not known right now'
        : Number(fund.value) || !Number(fund.putIn)
          ? change(fund.value, fund.putIn)
          : 'everything has been taken out',
    mix: fund.holdings.map(({ asset, value, share, priceSource }) => ({
      asset,
      worth: value === null ? 'not known right now' : dollars(Number(value)),
      share: share === null ? 'not known right now' : `${share.toFixed(1)}%`,
      plan_allows_now: asset === 'cash' ? 'whatever the other three leave' : range(stage[asset]),
      price:
        asset === 'cash'
          ? 'test dollars, which never change in price'
          : {
              none: 'no trusted price right now',
              live: LIVE_PRICES[asset],
              replayed: `replayed from what really happened in ${replayed}`,
              fixed: '',
            }[priceSource],
    })),
    plan: fund.plan.stages
      .filter(({ until }) => until > now)
      .map(({ until, ...ranges }) => ({
        lasts_until: `${yearsUntil(fund, until, now)} from now`,
        ...Object.fromEntries(INVESTED.map((asset) => [asset, range(ranges[asset])])),
      })),
    lost_to_trading_this_year: `${fund.lossUsed.toFixed(2)}% of the fund. Trading stops at ${fund.plan.lossCap}%.`,
    trading: opened
      ? 'finished, because the fund has opened'
      : fund.agent === agent
        ? unpriced(fund)
          ? `stopped until ${unpriced(fund)} has a trusted price. The fund still opens on its date.`
          : 'on, by fixed rules that aim for the middle of each range. AI does not pick the trades.'
        : fund.agent === null
          ? 'paused by a guardian'
          : 'waiting for a guardian to approve the AI’s new key',
    monthly_gifts: fund.monthly.map(({ amount }) => dollars(Number(amount))),
  };
}

/** What the worst year on record did to the mix the plan aims for now. */
export function badYear(fund: Fund, now: number) {
  const { year, fall } = worstYear(stageNow(fund, now));
  return { year, fall: Math.round(fall) };
}

/** The same estimate as the Future screen, or a sentence saying why there is none. */
export function future(fund: Fund, now: number, monthly: number | null) {
  if (hasOpened(fund, now)) return 'The fund has already opened, so there is nothing left to estimate.';
  if (fund.value === null) return `${noValue(fund)} There is no estimate until it has one.`;
  const promised = fund.monthly.reduce((sum, { amount }) => sum + Number(amount), 0);
  const added = monthly ?? (promised || USUAL_GIFT);
  const look = outlook(fund, fund.pricedAt, Number(fund.value), added);
  const { points } = look.typical;
  const years = Math.ceil((points.length - 1) / 12);
  const run = ({ from, points }: typeof look.worst) => ({
    as_if_it_were: years === 1 ? `${from}` : `${from} to ${from + years - 1}`,
    worth_when_it_opens: whole.format(points.at(-1)!.value),
  });
  return {
    added_each_month: dollars(added),
    put_in_by_then: whole.format(Number(fund.putIn) + points.at(-1)!.added),
    bad_run: run(look.worst),
    typical_run: run(look.typical),
    good_run: run(look.best),
    how: `This plan replayed through all ${look.count} runs of ${years} ${years === 1 ? 'year' : 'years in a row'} since 1928. An estimate, not a promise.`,
  };
}

export const recent = (activity: Activity[], now: number) =>
  activity.slice(0, RECENT).map(({ time, text }) => ({ when: ago(now - time), what: text }));

function ago(seconds: number): string {
  const minutes = Math.max(0, Math.round(seconds / 60));
  if (minutes < 120) return `${minutes} min ago`;
  return minutes < 2880 ? `${Math.round(minutes / 60)} hours ago` : `${Math.round(minutes / 1440)} days ago`;
}
