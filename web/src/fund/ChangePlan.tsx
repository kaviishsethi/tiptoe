import { worstYear, type PlanDraft } from '@tiptoe/sdk';
import { useState } from 'react';
import { client } from '../client.ts';
import { withoutName } from '../lib/names.ts';
import { ASSETS, fitPlan, stageAt, stageMix, stagesByAge, type Mix } from '../lib/plan.ts';
import { keyFromCode } from '../lib/recovery.ts';
import { approvedPlan } from '../lib/storage.ts';
import { now, yearsSince } from '../lib/time.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import { Dialog } from '../ui/Dialog.tsx';
import { Lock } from '../ui/Icons.tsx';
import { MixBar, Swatch } from '../ui/MixBar.tsx';
import { PlanSource, PlanWarnings } from '../ui/PlanNotes.tsx';
import { BadYear } from '../ui/PlanSummary.tsx';
import type { FundView } from './fundView.ts';

interface ChangePlanProps {
  view: FundView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ChangePlan({ view, open, onOpenChange }: ChangePlanProps) {
  const { fund, record, remember, confirm } = view;
  const [words, setWords] = useState('');
  const [draft, setDraft] = useState<PlanDraft | null>(null);

  const ask = useAction(async () => {
    const age = record.age! + yearsSince(fund, now());
    const unlockAge = record.age! + Math.round((fund.unlock - fund.createdAt) / fund.yearLength);
    setDraft(
      await client.draftPlan({
        words: withoutName(words.trim(), record.name),
        childAge: Math.min(age, unlockAge - 1),
        unlockAge,
        current: stagesByAge(fund.plan, (time) => record.age! + (time - fund.createdAt) / fund.yearLength, now()),
      }),
    );
  });

  const approve = useAction(async () => {
    const plan = fitPlan(draft!.plan, now(), fund.unlock);
    const tx = await client.setPlan({ fundId: fund.id, plan, key: keyFromCode(record.code!) });
    remember({ approved: approvedPlan(draft!) });
    onOpenChange(false);
    setDraft(null);
    setWords('');
    await confirm('The new plan is in force.', tx);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={draft ? 'Shift the plan?' : 'Change the plan'}>
      {draft ? (
        <>
          <PlanWarnings warnings={draft.warnings} />
          <p>{draft.explanation}</p>
          <PlanSource source={draft.source} />
          <BeforeAfter view={view} draft={draft} />
          <BadYear stage={draft.plan.stages[0]!} />
          <Action
            state={approve.state}
            onRun={() => void approve.run()}
            working="Signing with your key and sending it to Stellar. This usually takes 5 to 20 seconds."
          >
            Approve change
          </Action>
          <p className="locked">
            <Lock /> Needs your quantum-safe key
          </p>
          <button type="button" className="text-link" onClick={() => setDraft(null)}>
            Ask for something else
          </button>
        </>
      ) : (
        <>
          <div className="field">
            <label htmlFor="change-plan">What’s changed, or what would you like instead?</label>
            <textarea
              id="change-plan"

              rows={3}
              maxLength={400}
              placeholder="We’d like it a bit safer now."
              value={words}
              onChange={(event) => setWords(event.target.value)}
            />
            <p className="note">Please leave names out. Nothing changes until you’ve seen it and signed.</p>
          </div>
          <Action
            state={ask.state}
            onRun={() => void ask.run()}
            disabled={!words.trim()}
            working="Working out a new plan. This can take up to 30 seconds."
          >
            Show me a new plan
          </Action>
        </>
      )}
    </Dialog>
  );
}

function BeforeAfter({ view, draft }: { view: FundView; draft: PlanDraft }) {
  const stages = [stageAt(view.fund.plan, now()), draft.plan.stages[0]!];
  const [before, after] = stages.map(stageMix) as [Mix, Mix];
  const shown = ASSETS.filter(({ id }) => before[id] > 0 || after[id] > 0);
  return (
    <div className="before-after">
      <p>Now</p>
      <MixBar mix={before} />
      <p>After</p>
      <MixBar mix={after} />
      <table>
        <thead>
          <tr>
            <td />
            <th scope="col">Now</th>
            <th scope="col">After</th>
          </tr>
        </thead>
        <tbody>
          {shown.map(({ id, name }) => (
            <tr key={id}>
              <th scope="row">
                <Swatch asset={id} /> {name}
              </th>
              <td>{before[id]}%</td>
              <td>{after[id]}%</td>
            </tr>
          ))}
          <tr>
            <th scope="row">Fall in its worst year</th>
            {stages.map(worstYear).map(({ year, fall }, index) => (
              <td key={index}>{fall > 0.5 ? `${Math.round(fall)}% (${year})` : 'None'}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
