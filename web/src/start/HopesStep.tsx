import { useState } from 'react';
import { client } from '../client.ts';
import { parseDollars } from '../lib/money.ts';
import { withoutName } from '../lib/names.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import { AmountField } from '../ui/AmountField.tsx';
import type { StepProps } from './StartFlow.tsx';

const EXAMPLES = [
  'University, and we’d rather be careful.',
  'A first home. Ups and downs are fine, there’s plenty of time.',
  'Not sure yet. Somewhere in the middle.',
];

export function HopesStep({ draft, update, goTo }: StepProps) {
  const [words, setWords] = useState(draft.words);
  const [goalText, setGoalText] = useState(draft.goal ? String(Number(draft.goal)) : '');
  const goal = parseDollars(goalText);
  const goalIsWrong = goalText.trim() !== '' && goal === null;

  const { state, run } = useAction(async () => {
    const sent = withoutName(words.trim(), draft.name);
    const plan = await client.draftPlan({
      words: sent,
      childAge: draft.age,
      unlockAge: draft.opensAt,
      ...(goal && { goal }),
    });
    update({ words: words.trim(), goal, changes: [], draft: plan });
    goTo('plan');
  });

  return (
    <>
      <h1>What do you hope it’s for?</h1>
      <div className="field">
        <label htmlFor="hopes">And how would you feel if it dropped for a year or two? Say it your way.</label>
        <textarea
          id="hopes"
          className="hand-input"
          rows={3}
          maxLength={600}
          value={words}
          onChange={(event) => setWords(event.target.value)}
        />
        <div className="chips">
          {EXAMPLES.map((example) => (
            <button key={example} type="button" className="chip" onClick={() => setWords(example)}>
              {example}
            </button>
          ))}
        </div>
        <p className="note">
          The AI reads this to write your plan, so please leave names out. If you type {draft.name} by accident, we take
          it out before it is sent.
        </p>
      </div>
      <AmountField
        label="Is there an amount you’re aiming for? You can skip this."
        value={goalText}
        onChange={setGoalText}
        hint={goalIsWrong ? 'Please use a plain amount, such as 20000.' : undefined}
      />
      <Action
        state={state}
        onRun={() => void run()}
        disabled={!words.trim() || goalIsWrong}
        working="Reading what you wrote and working out a plan. This can take up to 20 seconds."
      >
        Write our plan
      </Action>
    </>
  );
}
