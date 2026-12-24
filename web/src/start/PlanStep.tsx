import { useState } from 'react';
import { client } from '../client.ts';
import { withoutName } from '../lib/names.ts';
import { newRecoveryCode } from '../lib/recovery.ts';
import { now, YEAR } from '../lib/time.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import { PlanSource, PlanWarnings } from '../ui/PlanNotes.tsx';
import { PlanSummary } from '../ui/PlanSummary.tsx';
import type { StepProps } from './StartFlow.tsx';

export function PlanStep({ draft, update, goTo }: StepProps) {
  const [change, setChange] = useState('');
  const plan = draft.draft!;
  const start = now();

  const { state, run } = useAction(async () => {
    const changes = [...draft.changes, change.trim()];
    const words = [draft.words, ...changes.map((text) => `Change we asked for: ${text}`)].join('\n');
    const next = await client.draftPlan({
      words: withoutName(words, draft.name),
      childAge: draft.age,
      unlockAge: draft.opensAt,
      ...(draft.goal && { goal: draft.goal }),
    });
    update({ changes, draft: next });
    setChange('');
    window.scrollTo(0, 0);
  });

  function accept() {
    // The key is saved before anything is signed, so a refresh can never orphan a fund.
    update({ code: draft.code ?? newRecoveryCode() });
    goTo('approve');
  }

  return (
    <>
      <h1>A plan for {draft.name}</h1>
      <blockquote className="family-words">{[draft.words, ...draft.changes].join(' ')}</blockquote>
      <PlanWarnings warnings={plan.warnings} />
      <p className="lead">{plan.explanation}</p>
      <PlanSource source={plan.source} />
      <PlanSummary
        plan={plan.plan}
        start={start}
        ageAt={(time) => draft.age + Math.round((time - start) / YEAR)}
        badYear={plan.badYear}
        monthly={plan.monthly && draft.goal ? { amount: plan.monthly, goal: draft.goal } : undefined}
      />
      <div className="actions">
        <button type="button" className="button" onClick={accept} disabled={state.status === 'working'}>
          This looks right
        </button>
      </div>
      <section className="ask-change">
        <div className="field">
          <label htmlFor="change">Not quite? Say what you’d change.</label>
          <textarea
            id="change"
            className="hand-input"
            rows={2}
            maxLength={300}
            placeholder="A bit less in stocks, please."
            value={change}
            onChange={(event) => setChange(event.target.value)}
          />
        </div>
        <Action
          state={state}
          onRun={() => void run()}
          quiet
          disabled={!change.trim()}
          working="Writing a new plan. This can take up to 20 seconds."
        >
          Redo the plan
        </Action>
      </section>
    </>
  );
}
