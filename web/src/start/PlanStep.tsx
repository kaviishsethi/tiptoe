import { client } from '../client.ts';
import { formatDollars, toNumber } from '../lib/money.ts';
import { withoutName } from '../lib/names.ts';
import { stagesByAge } from '../lib/plan.ts';
import { newRecoveryCode } from '../lib/recovery.ts';
import { now, YEAR } from '../lib/time.ts';
import { useAction } from '../lib/useAction.ts';
import { BadYear } from '../ui/BadYear.tsx';
import { ExactLimits } from '../ui/ExactLimits.tsx';
import { PlanChart } from '../ui/PlanChart.tsx';
import { PlanSource, PlanWarnings } from '../ui/PlanNotes.tsx';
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

  const ageAt = (time: number) => draft.age + Math.round((time - start) / YEAR);
  return (
    <div className="columns">
      <section className="column plan">
        <h1>A plan for {draft.name}</h1>
        <PlanWarnings warnings={plan.warnings} />
        <p className="lead">{plan.explanation}</p>
        <PlanChart plan={plan.plan} start={start} ageAt={ageAt} />
        <PlanSource source={plan.source} />
      </section>
      <aside className="aside">
        <section className="card">
          <h2>Before you say yes</h2>
          <BadYear stage={plan.plan.stages[0]!} />
          {plan.monthly && draft.goal && (
            <p>
              <b>Add about {formatDollars(Math.ceil(toNumber(plan.monthly)))} a month</b> to aim for{' '}
              {formatDollars(draft.goal)}. That much got there in three out of four runs of years since 1928. It is an
              estimate, not a promise.
            </p>
          )}
          <button type="button" className="button" onClick={accept} disabled={state.status === 'working'}>
            This looks right
          </button>
          <ExactLimits plan={plan.plan} ageAt={ageAt} />
        </section>
        <AskForChange
          key={draft.changes.join()}
          source={plan.source}
          state={state}
          onAsk={(change) => void run(change)}
        />
      </aside>
    </div>
  );
}
