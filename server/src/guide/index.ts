import type { GuideMessage, GuideReply } from '@tiptoe/sdk/internal';
import type OpenAI from 'openai';
import { z } from 'zod';
import { LONGEST_ANSWER, aiAnswer, type Desk } from './ai.ts';
import { QUESTIONS, fixedAnswer } from './fixed.ts';

/** With these, the longest conversation is under 26 kB in any script, inside the body limit. */
const MOST_MESSAGES = 11;
const LONGEST_QUESTION = 400;

const Message = z.discriminatedUnion('from', [
  z.object({ from: z.literal('family'), text: z.string().trim().min(1).max(LONGEST_QUESTION) }),
  z.object({ from: z.literal('guide'), text: z.string().max(LONGEST_ANSWER) }),
]);
export const GuideBody = z.object({
  messages: z
    .array(Message)
    .min(1)
    .max(MOST_MESSAGES)
    .refine((messages) => messages.at(-1)?.from === 'family', { message: 'The last message must be a question.' }),
  startAge: z.number().int().min(0).max(40).optional(),
});

type Client = Pick<OpenAI, 'responses'> | null;

export const openGuide = (client: Client) => ({
  source: client ? ('ai' as const) : ('fixed' as const),
  questions: QUESTIONS,
});

/** Answers the last message. `client` is null when there is no API key. */
export async function askGuide(
  client: Client,
  desk: Desk,
  { messages, startAge }: { messages: GuideMessage[]; startAge?: number },
): Promise<GuideReply> {
  if (client) return aiAnswer(client, desk, messages, startAge);
  const fund = await desk.fund();
  return { text: fixedAnswer(messages.at(-1)!.text, fund, Math.floor(Date.now() / 1000)), source: 'fixed' };
}
