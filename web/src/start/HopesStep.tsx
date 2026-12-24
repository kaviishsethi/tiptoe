import { useState } from 'react';
import { client } from '../client.ts';
import { parseDollars } from '../lib/money.ts';
import { withoutName } from '../lib/names.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import { AmountField } from '../ui/AmountField.tsx';
import { Choices } from '../ui/Choices.tsx';
import { FALLS, PURPOSES } from './purposes.ts';
import type { StepProps } from './StartFlow.tsx';

export function HopesStep({ draft, update, goTo }: StepProps) {
  const [extra, setExtra] = useState(draft.extra);
  const [goalText, setGoalText] = useState(draft.goal ? String(Number(draft.goal)) : '');
  const goal = parseDollars(goalText);
  const goalIsWrong = goalText.trim() !== '' && goal === null;
  const purpose = PURPOSES.find(({ id }) => id === draft.purpose);
  const fall = FALLS.find(({ id }) => id === draft.fall);

  const { state, run } = useAction(async () => {
    const words = [purpose!.words, fall!.words, extra.trim()].filter(Boolean).join(' ');
    const plan = await client.draftPlan({
      words: withoutName(words, draft.name),
      childAge: draft.age,
      unlockAge: draft.opensAt,
      ...(goal && { goal }),
    });
    update({ words, extra: extra.trim(), goal, changes: [], draft: plan });
    goTo('plan');
  });

  return (
    <>
      <h1>What’s it for?</h1>
      <Choices
        name="purpose"
        question="Pick the closest. It can change later."
        options={PURPOSES}
        value={draft.purpose}
        onChange={(id) => update({ purpose: id })}
      />
      <Choices
        name="fall"
        question="Say a bad year turned $1,000 into $700. How would that feel?"
        options={FALLS}
        value={draft.fall}
        onChange={(id) => update({ fall: id })}
      />
      <div className="extras">
        <AmountField
          label="Aiming for an amount?"
          value={goalText}
          onChange={setGoalText}
          placeholder="Optional"
          hint={goalIsWrong ? 'Please use a plain amount, such as 20000.' : undefined}
        />
        <div className="field">
          <label htmlFor="extra">Anything else to plan around?</label>
          <input
            id="extra"
            maxLength={400}
            placeholder="Optional, in your own words"
            value={extra}
            onChange={(event) => setExtra(event.target.value)}
            autoComplete="off"
          />
        </div>
      </div>
      <Action
        state={state}
        onRun={() => void run()}
        disabled={!purpose || !fall || goalIsWrong}
        working="Working out your plan. This can take up to 30 seconds."
      >
        Write our plan
      </Action>
      <p className="note">AI reads your answers to write the plan. We take {draft.name}’s name out first.</p>
    </>
  );
}
