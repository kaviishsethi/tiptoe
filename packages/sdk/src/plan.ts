/** The plan as the web app sees it (percent) and as the vault stores it (millionths). */
import { PER_PERCENT } from './money.ts';
import type { Plan, Range, Stage, Timestamp } from './types.ts';

/** The same limits as contracts/vault/src/plan.rs. */
export const MAX_STAGES = 10;
export const MAX_LOSS_CAP = 5;

export const INVESTED = ['stocks', 'bills', 'gold'] as const;

/** Why the vault would refuse this plan, or null if it would not. */
export function planProblem({ stages, lossCap }: Plan, unlock: Timestamp): string | null {
  if (stages.length === 0 || stages.length > MAX_STAGES) {
    return `A plan needs between 1 and ${MAX_STAGES} stages.`;
  }
  if (!(lossCap >= 0 && lossCap <= MAX_LOSS_CAP)) {
    return `The trading loss limit must be between 0% and ${MAX_LOSS_CAP}%.`;
  }
  let last = 0;
  for (const stage of stages) {
    const ranges = INVESTED.map((asset) => stage[asset]);
    if (!ranges.every(({ min, max }) => min >= 0 && min <= max && max <= 100)) {
      return 'Every range must run from low to high, between 0% and 100%.';
    }
    if (ranges.reduce((sum, { min }) => sum + min, 0) > 100) {
      return 'The lowest shares in a stage add up to more than 100%.';
    }
    if (!Number.isInteger(stage.until) || stage.until <= last) return 'Stages must be in date order.';
    last = stage.until;
  }
  return last < unlock ? 'The plan must last until the unlock date.' : null;
}

export interface ChainPlan {
  stages: { until: bigint; stocks: Range; bills: Range; gold: Range }[];
  loss_cap: number;
}

export function toChainPlan(plan: Plan): ChainPlan {
  const range = ({ min, max }: Range) => ({
    min: Math.round(min * PER_PERCENT),
    max: Math.round(max * PER_PERCENT),
  });
  return {
    stages: plan.stages.map((stage) => ({
      until: BigInt(stage.until),
      stocks: range(stage.stocks),
      bills: range(stage.bills),
      gold: range(stage.gold),
    })),
    loss_cap: Math.round(plan.lossCap * PER_PERCENT),
  };
}

export function fromChainPlan(plan: ChainPlan): Plan {
  const range = ({ min, max }: Range) => ({ min: min / PER_PERCENT, max: max / PER_PERCENT });
  return {
    stages: plan.stages.map(
      (stage): Stage => ({
        until: Number(stage.until),
        stocks: range(stage.stocks),
        bills: range(stage.bills),
        gold: range(stage.gold),
      }),
    ),
    lossCap: plan.loss_cap / PER_PERCENT,
  };
}
