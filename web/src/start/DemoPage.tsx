import { useState } from 'react';
import { useLocation } from 'wouter';
import { client } from '../client.ts';
import { createDemoFund, DEMO, type DemoStep } from '../lib/demo.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import { Frame } from '../ui/Frame.tsx';
import { PrintMark } from '../ui/Print.tsx';

const STEPS: { id: DemoStep; text: string }[] = [
  { id: 'plan', text: 'Turn the family’s words into a plan' },
  { id: 'key', text: 'Make a quantum-safe key in this browser' },
  { id: 'fund', text: 'Sign the plan and create the fund on Stellar' },
  { id: 'money', text: `Put in the first $${DEMO.firstGift}` },
];

export function DemoPage() {
  const [, navigate] = useLocation();
  const [done, setDone] = useState<DemoStep[]>([]);
  const { state, run } = useAction(async () => {
    setDone([]);
    const id = await createDemoFund(client, (step) => setDone((earlier) => [...earlier, step]));
    navigate(`/fund/${id}`, { replace: true });
  });
  const started = state.status !== 'idle';
  const current = STEPS.find(({ id }) => !done.includes(id));

  return (
    <Frame>
      <div className="narrow demo">
        <h1>
          Meet {DEMO.name}, {DEMO.age}
        </h1>
        <p className="lead">A made-up child with a real fund on Stellar’s test network. Her family told us:</p>
        <blockquote className="family-words">{DEMO.words}</blockquote>
        <p>
          <b>One minute here is a year.</b> {DEMO.name} turns {DEMO.opensAt} in {DEMO.opensAt - DEMO.age} minutes, so
          you can watch the prints land, add money, try to steal it, and open it.
        </p>
        <ol className="demo-steps">
          {STEPS.map(({ id, text }, index) => (
            <li key={id} className={done.includes(id) ? 'done' : started && id === current?.id ? 'now' : undefined}>
              <svg viewBox="0 0 104 100" aria-hidden="true">
                <PrintMark x={52} y={50} size={100} turn={12} left={index % 2 === 0} />
              </svg>
              {text}
              {done.includes(id) && <span className="sr-only"> (done)</span>}
            </li>
          ))}
        </ol>
        <Action
          state={state}
          onRun={() => void run()}
          working="Working on the real test network. The whole thing usually takes under a minute."
        >
          Make {DEMO.name}’s fund
        </Action>
        <p className="note">No wallet, no sign-up, no real money.</p>
      </div>
    </Frame>
  );
}
