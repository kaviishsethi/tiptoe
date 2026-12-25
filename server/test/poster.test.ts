import { expect, test } from 'vitest';
import { billRate, stockPrice } from '../src/poster.ts';

/** Kraken's answer on 25 December 2026, when the stock exchanges were shut. */
const TICKER = {
  error: [],
  result: {
    SPYxUSD: {
      a: ['737.58', '3', '3.000'],
      b: ['737.57', '7', '7.000'],
      c: ['737.58', '0.533131'],
    },
  },
};

/** Two days of the Treasury's figures for December 2026, cut down to the fields either side of the one read. */
const day = (date: string, discount: string, coupon: string) => `<entry>
<content type="application/xml">
<m:properties>
<d:QUOTE_DATE m:type="Edm.DateTime">${date}T00:00:00</d:QUOTE_DATE>
<d:CS_8WK_YIELD_AVG m:type="Edm.Double">4.38</d:CS_8WK_YIELD_AVG>
<d:CS_13WK_CLOSE_AVG m:type="Edm.Double">${discount}</d:CS_13WK_CLOSE_AVG>
<d:CS_13WK_YIELD_AVG m:type="Edm.Double">${coupon}</d:CS_13WK_YIELD_AVG>
<d:CS_17WK_YIELD_AVG m:type="Edm.Double">4.56</d:CS_17WK_YIELD_AVG>
</m:properties>
</content>
</entry>`;
const feed = (...days: string[]) => `<?xml version="1.0" encoding="utf-8"?><feed>${days.join('\n')}</feed>`;

test('a stock price is the middle of the best bid and offer', () => {
  expect(stockPrice(TICKER)).toBeCloseTo(737.575);
});

test('no stock price from an error, an empty answer or a thin market', () => {
  const book = (bid: string, offer: string) => ({ error: [], result: { SPYxUSD: { a: [offer], b: [bid] } } });
  expect(() => stockPrice({ error: ['EQuery:Unknown asset pair'], result: {} })).toThrow('no SPYx price');
  expect(() => stockPrice({ error: [] })).toThrow('no SPYx price');
  expect(stockPrice(book('700', '703.5'))).toBe(701.75);
  expect(() => stockPrice(book('700', '703.51'))).toThrow('too thin');
  expect(() => stockPrice(book('0', '0'))).toThrow('too thin');
  expect(() => stockPrice(book('703', '700'))).toThrow('too thin');
});

test('the bill rate is the latest day’s coupon equivalent for 13 weeks, whatever order the days come in', () => {
  const [earlier, later] = [day('2026-12-23', '4.33', '4.44'), day('2026-12-24', '4.34', '4.45')];
  expect(billRate(feed(earlier, later))).toBe(4.45);
  expect(billRate(feed(later, earlier))).toBe(4.45);
});

test('a month with no figures yet has no bill rate', () => {
  expect(billRate(feed())).toBeNull();
  expect(billRate(feed(day('2027-01-04', '4.30', 'N/A')))).toBeNull();
});
