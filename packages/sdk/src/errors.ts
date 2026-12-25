import { TiptoeError, type TiptoeErrorCode } from './types.ts';

/** VaultError in contracts/vault, then PriceError in contracts/prices, by number. A price refused
 * inside a trade reaches us under its own number, so one table reads them both. */
const REFUSALS: Record<number, [name: string, code: TiptoeErrorCode, message: string]> = {
  1: ['UnknownFund', 'not-found', 'There is no fund with that number.'],
  2: ['BadPlan', 'outside-plan', 'The fund will not accept that plan.'],
  3: ['BadDate', 'unknown', 'The unlock date must be in the future and at most 30 years away.'],
  4: ['BadAmount', 'unknown', 'The amount must be more than zero.'],
  5: ['Locked', 'locked', 'This money is locked until the unlock date.'],
  6: ['Ended', 'unknown', 'The unlock date has passed, so this fund takes no more money.'],
  7: ['NoAgent', 'unknown', 'Trading is turned off for this fund.'],
  8: ['UnknownMarket', 'unknown', 'That is not an approved place to trade.'],
  9: ['SameAsset', 'unknown', 'A trade needs two different assets.'],
  10: ['NotEnough', 'not-enough-money', 'The fund does not hold that much.'],
  11: ['StalePrice', 'stale-price', 'There is no fresh price, so trading has stopped.'],
  12: ['BadPrice', 'bad-price', 'The price was more than 1% worse than the market.'],
  13: ['OutsidePlan', 'outside-plan', 'That would take the fund outside the approved plan.'],
  14: ['LossCap', 'loss-cap', 'Trading has already cost as much as the plan allows this year.'],
  15: ['PlanEnded', 'outside-plan', 'The plan has run out, so trading has stopped.'],
  16: ['UnknownMonthly', 'not-found', 'That monthly gift does not exist.'],
  17: ['NotDue', 'unknown', 'That monthly gift is not due yet.'],
  101: ['NoPrice', 'stale-price', 'A price source has no price. Nothing trades until it does.'],
  102: [
    'StalePrice',
    'stale-price',
    'One of gold’s two price sources is out of date. Nothing trades until it is fresh.',
  ],
  103: [
    'PricesDisagree',
    'stale-price',
    'Gold’s two price sources are too far apart to trust. Nothing trades until they agree.',
  ],
};

/** A TiptoeError that also carries the contract's own name for the refusal. */
export class Refusal extends TiptoeError {
  constructor(
    code: TiptoeErrorCode,
    message: string,
    public refusal: string,
  ) {
    super(code, message);
  }
}

/** Reads the first line of a host error, e.g. "HostError: Error(Contract, #13)". */
export function toTiptoeError(hostError: string): TiptoeError {
  const [, type, detail] = /Error\((\w+), #?(\w+)\)/.exec(hostError) ?? [];
  const refusal = type === 'Contract' ? REFUSALS[Number(detail)] : undefined;
  if (refusal) return new Refusal(refusal[1], refusal[2], refusal[0]);
  if (type === 'Auth') {
    return new Refusal('wrong-key', 'That key is not allowed to do this.', 'Unauthorized');
  }
  return new TiptoeError('unknown', `The network refused this (${type ?? 'no reason given'}).`);
}

/** Makes sure nothing but a TiptoeError leaves the SDK. */
export async function safely<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof TiptoeError) throw error;
    throw new TiptoeError('network', 'Could not reach the network. Please try again.');
  }
}
