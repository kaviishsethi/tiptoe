import { expect, test } from 'vitest';
import { Refusal, fromChainPlan, planProblem, toChainPlan, toDollars, toTiptoeError, toUnits } from '../src/internal.ts';
import type { Plan } from '../src/types.ts';

const range = (min: number, max: number) => ({ min, max });
const stage = (until: number) => ({ until, stocks: range(20, 40), bills: range(50, 70), gold: range(0, 10) });
const plan: Plan = { stages: [stage(100), stage(200)], lossCap: 2 };

test('dollars survive the trip to the chain, and round down on the way back', () => {
  expect(toUnits('12.5')).toBe(125_000_000n);
  expect(toDollars(toUnits('3650.07'))).toBe('3650.07');
  expect(toDollars(19_999_999n)).toBe('1.99');
});

test.each(['', '-1', '1e3', '1.234', '1,000', ' 5', 'NaN'])('"%s" is not an amount', (text) => {
  expect(() => toUnits(text)).toThrow();
});

test('a plan survives the trip to the chain', () => {
  expect(planProblem(plan, 200)).toBeNull();
  expect(fromChainPlan(toChainPlan(plan))).toEqual(plan);
  expect(toChainPlan(plan).loss_cap).toBe(20_000);
});

test.each<[string, Partial<Plan>]>([
  ['no stages', { stages: [] }],
  ['too many stages', { stages: Array.from({ length: 11 }, (_, i) => stage(200 + i)) }],
  ['a stage that goes back in time', { stages: [stage(300), stage(200)] }],
  ['an end before the unlock date', { stages: [stage(199)] }],
  ['a range that runs backwards', { stages: [{ ...stage(200), stocks: range(40, 20) }] }],
  ['more than everything', { stages: [{ ...stage(200), bills: range(90, 95) }] }],
  ['a loss limit over 5%', { lossCap: 5.1 }],
  ['a loss limit that is not a number', { lossCap: NaN }],
])('the vault would refuse %s', (_, change) => {
  expect(planProblem({ ...plan, ...change }, 200)).toBeTruthy();
});

test('host errors become refusals with the contract’s own name', () => {
  const locked = toTiptoeError('HostError: Error(Contract, #5)\n\nEvent log: Error(Contract, #13)');
  expect(locked).toBeInstanceOf(Refusal);
  expect(locked).toMatchObject({ code: 'locked', refusal: 'Locked' });
  expect(toTiptoeError('HostError: Error(Auth, InvalidAction)').code).toBe('wrong-key');
  // Running out of resources is not the vault refusing.
  expect(toTiptoeError('HostError: Error(Budget, ExceededLimit)')).not.toBeInstanceOf(Refusal);
});
