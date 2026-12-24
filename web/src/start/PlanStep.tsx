import { client } from '../client.ts';
import { withoutName } from '../lib/names.ts';
import { stagesByAge } from '../lib/plan.ts';
import { newRecoveryCode } from '../lib/recovery.ts';
import { now, YEAR } from '../lib/time.ts';
import { useAction } from '../lib/useAction.ts';
import { PlanSource, PlanWarnings } from '../ui/PlanNotes.tsx';
import { PlanSummary } from '../ui/PlanSummary.tsx';
import { AskForChange } from './AskForChange.tsx';
import type { StepProps } from './StartFlow.tsx';

/** Keeps the family's words within what the server accepts. */
const MOST_CHANGES = 4;

export function PlanStep({ draft, update, goTo }: StepProps) {
  const plan = draft.draft!;
  const start = now();

  const { state, run } = useAction(async (change?: string) => {
    const changes = [...draft.changes, ...(change ? [change] : [])].slice(-MOST_CHANGES);
    const words = [draft.words, ...changes.map((text) => `Change we asked for: ${text}`)].join('\n');
    const next = await client.draftPlan({
      words: withoutName(words, draft.name),
      childAge: draft.age,
      unlockAge: draft.opensAt,
      ...(draft.goal && { goal: draft.goal }),
      ...(change && { current: stagesByAge(plan.plan, (time) => draft.age + (time - start) / YEAR, start) }),
    });
    update({ changes, draft: next });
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
      <AskForChange
        key={draft.changes.join()}
        source={plan.source}
        state={state}
        onAsk={(change) => void run(change)}
      />
    </>
  );
}
