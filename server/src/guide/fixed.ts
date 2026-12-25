import { INVESTED, LIVE_PRICES, replayYearOf, type Fund } from '@tiptoe/sdk/internal';
import { badYear, change, dollars, future, hasOpened, ifKeyLost, noValue, opening } from './facts.ts';

const NAMES = { stocks: 'Stocks', bills: 'Treasury bills', gold: 'Gold' };

/** Where a real-time fund's prices come from, for each one that has a price now. */
const priceKinds = (fund: Fund) =>
  INVESTED.filter((asset) => fund.holdings.some((held) => held.asset === asset && held.priceSource === 'live'))
    .map((asset) => `${NAMES[asset]}: ${LIVE_PRICES[asset]}.`)
    .join(' ');

/** Answers put together by code from the fund's own figures, for when there is no AI. */
const ANSWERS: Record<string, (fund: Fund, now: number) => string> = {
  'Can we take the money out now?': (fund, now) =>
    hasOpened(fund, now)
      ? 'The fund has opened. A guardian’s key can take the money out, and nobody else’s can.'
      : `No. The fund opens ${opening(fund, now)}, and that date can never change. Until then nobody can take money out. ` +
        'Not you, not family, not the AI’s key and not us. After that, only a guardian’s key can.',

  'How is it doing?': (fund, now) => {
    if (!Number(fund.putIn)) return 'Nothing has been put in yet. The story starts with the first gift.';
    if (fund.value === null) {
      return `The family put in ${dollars(Number(fund.putIn))}. ${noValue(fund)} Nothing trades until it has one, and the money stays in the fund.`;
    }
    if (!Number(fund.value)) return `The family put in ${dollars(Number(fund.putIn))}, and it has all been taken out.`;
    const year = replayYearOf(fund.id, now);
    const prices = year === null ? priceKinds(fund) : `This is a demo, and its prices are replaying ${year}.`;
    return `It is worth ${dollars(Number(fund.value))} today. The family put in ${dollars(Number(fund.putIn))}, so it is ${change(fund.value, fund.putIn)}. ${prices}`;
  },

  'What could go wrong?': (fund, now) => {
    const { year, fall } = badYear(fund, now);
    const past =
      fall > 0
        ? `In ${year}, its worst year since 1928, the mix this fund aims for now fell about ${fall}%.`
        : 'The mix this fund aims for now has not had a losing year since 1928, but it still could.';
    return (
      `Markets can fall, and nothing here protects against that. ${past} Trades can also be badly timed. ` +
      'And if every key to the fund is lost along with its 24 words, nobody can ever open it.'
    );
  },

  'What might it be worth when it opens?': (fund, now) => {
    const look = future(fund, now, null);
    if (typeof look === 'string') return look;
    return (
      `If the family adds ${look.added_each_month} a month, that makes ${look.put_in_by_then} put in by the time it opens. ` +
      `A bad run of past years would have left ${look.bad_run.worth_when_it_opens}, a typical one ${look.typical_run.worth_when_it_opens} ` +
      `and a good one ${look.good_run.worth_when_it_opens}. This is an estimate, not a promise.`
    );
  },

  'What if a key is lost?': ifKeyLost,
};

export const QUESTIONS = Object.keys(ANSWERS);

export const fixedAnswer = (question: string, fund: Fund, now: number) =>
  ANSWERS[question]?.(fund, now) ??
  'Questions in your own words need an AI key, and this copy of Tiptoe has none. The questions listed here still have answers.';
