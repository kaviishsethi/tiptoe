import { useLocation } from 'wouter';
import { client } from '../client.ts';
import { fitPlan } from '../lib/plan.ts';
import { keyFromCode } from '../lib/recovery.ts';
import { approvedPlan, clearStart, saveFund } from '../lib/storage.ts';
import { formatDate, now, YEAR } from '../lib/time.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import { Lock } from '../ui/Icons.tsx';
import { BadYear } from '../ui/BadYear.tsx';
import { ConfirmCode, RecoveryCode } from './RecoveryCode.tsx';
import type { StepProps } from './StartFlow.tsx';

export function ApproveStep({ draft, update, checking, setChecking }: StepProps) {
  const code = draft.code!;

  if (draft.codeSaved) return <Sign draft={draft} code={code} />;
  if (checking) {
    return (
      <ConfirmCode code={code} onConfirmed={() => update({ codeSaved: true })} onBack={() => setChecking(false)} />
    );
  }
  return <RecoveryCode code={code} onSaved={() => setChecking(true)} />;
}

function Sign({ draft, code }: Pick<StepProps, 'draft'> & { code: string }) {
  const [, navigate] = useLocation();
  const unlock = now() + (draft.opensAt - draft.age) * YEAR;
  const { plan } = draft.draft!;

  const { state, run } = useAction(async () => {
    const { fundId } = await client.createFund({
      key: keyFromCode(code),
      plan: fitPlan(plan, now(), unlock),
      unlock,
      demo: false,
    });
    saveFund({
      id: fundId,
      name: draft.name,
      age: draft.age,
      opensAt: draft.opensAt,
      code,
      approved: approvedPlan(draft.draft!),
    });
    clearStart();
    navigate(`/fund/${fundId}`, { replace: true });
  });

  return (
    <>
      <h1>Ready to sign?</h1>
      <p className="lead">Your signature does three things, and only your key can do them.</p>
      <ul className="ticks">
        <li>
          <b>Approves the plan.</b> Fixed rules can then move money between approved funds with the AI’s key. That key
          can’t take any out.
        </li>
        <li>
          <b>Locks the money until {formatDate(unlock)}.</b> That date can never change.
        </li>
        <li>
          <b>Makes you the only one who can open it.</b> Not family, not the AI, not us. You can give a second guardian
          a key later.
        </li>
      </ul>
      <BadYear stage={plan.stages[0]!} />
      <Action
        state={state}
        onRun={() => void run()}
        working="Signing with your key and creating the fund on Stellar. This usually takes 5 to 20 seconds."
      >
        Approve and create the fund
      </Action>
      <p className="locked">
        <Lock /> Needs your quantum-safe key
      </p>
    </>
  );
}
