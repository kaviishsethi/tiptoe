import { YEAR, type PlanDraft, type PlanRequest } from '@tiptoe/sdk/internal';
import type OpenAI from 'openai';
import { z } from 'zod';
import { aiPlan } from './ai.ts';
import { badYear, monthlyFor } from './numbers.ts';
import { starterPlan } from './starter.ts';

const Range = z.object({ min: z.number().int().min(0).max(100), max: z.number().int().min(0).max(100) });

export const PlanRequestBody = z
  .object({
    words: z.string().max(2_000),
    childAge: z.number().int().min(0).max(40),
    unlockAge: z.number().int().max(60),
    goal: z
      .string()
      .regex(/^\d{1,9}(\.\d{1,2})?$/)
      .optional(),
    current: z
      .array(z.object({ untilAge: z.number().int().max(60), stocks: Range, bills: Range, gold: Range }))
      .max(5)
      .optional(),
  })
  .refine(({ childAge, unlockAge }) => unlockAge > childAge && unlockAge - childAge <= 30, {
    message: 'The fund must open between 1 and 30 years from now.',
  });

const SHORT_YEARS = 5;
const LARGE_MONTHLY = 1_000;

/** Turns a family's words into a plan. `client` is null when there is no API key. */
export async function draftPlan(
  client: Pick<OpenAI, 'responses'> | null,
  request: PlanRequest,
  now: number,
): Promise<PlanDraft> {
  const years = request.unlockAge - request.childAge;
  const unlock = now + years * YEAR;
  const warnings: string[] = [];

  let draft: Pick<PlanDraft, 'plan' | 'explanation' | 'source'> = {
    ...starterPlan(now, unlock),
    source: 'starter',
  };
  if (client) {
    try {
      draft = { ...(await aiPlan(client, request, now, unlock)), source: 'ai' };
    } catch (error) {
      // Only the kind of error, such as AuthenticationError: a message could quote the family's words.
      console.warn('plan: fell back to the starter plan:', error instanceof Error ? error.constructor.name : 'unknown');
      warnings.push('The AI could not write a plan that passed our checks, so this is the starter plan.');
    }
  }

  const { goal } = request;
  const monthly = goal && Number(goal) > 0 ? monthlyFor(goal, draft.plan, now, unlock) : undefined;
  if (years < SHORT_YEARS) {
    warnings.push(
      `${years === 1 ? 'One year is' : `${years} years is`} not long to recover from a fall in the market.`,
    );
  }
  if (Number(monthly) > LARGE_MONTHLY) {
    warnings.push('This goal needs a lot each month. A smaller goal or a later date would be easier.');
  }
  return { ...draft, badYear: badYear(draft.plan), warnings, ...(monthly && { monthly }) };
}
