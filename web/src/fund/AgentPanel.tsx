import type { TxResult } from '@tiptoe/sdk';
import { useState } from 'react';
import { client } from '../client.ts';
import { keyFromCode } from '../lib/recovery.ts';
import { useAction } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';
import type { FundView } from './fundView.ts';

export function AgentPanel({ view }: { view: FundView }) {
  const { fund, record, refresh, confirm } = view;
  const [answer, setAnswer] = useState<{ text: string; tx?: TxResult } | null>(null);
  const isOn = fund.agent !== null;

  const look = useAction(async () => {
    setAnswer(await client.runAgent(fund.id));
    await refresh();
  });
  const toggle = useAction(async () => {
    const tx = await client.setAgent({ fundId: fund.id, enabled: !isOn, key: keyFromCode(record.code!) });
    setAnswer(null);
    await confirm(isOn ? 'The AI is paused.' : 'The AI is back on.', tx);
  });
  const signing = 'Signing with your key and sending it to Stellar. This usually takes 5 to 20 seconds.';

  return (
    <section className="panel">
      <h2>{isOn ? 'The AI is minding the mix' : 'The AI is paused'}</h2>
      <p>
        {isOn
          ? 'It can move money between approved funds. It can’t take any out. Day to day it follows fixed rules: aim for the middle of each range in the plan.'
          : 'The mix stays exactly as it is until you turn it back on. Family can still add money.'}
      </p>
      <p>
        Its trades have cost {fund.lossUsed.toFixed(2)}% of the fund this year. At {fund.plan.lossCap}% the contract
        stops it trading.
      </p>
      <div role="status">
        {answer && (
          <blockquote className="agent-answer">
            {answer.text}{' '}
            {answer.tx && (
              <a href={answer.tx.url} target="_blank" rel="noreferrer">
                See the trade
              </a>
            )}
          </blockquote>
        )}
      </div>
      <div className="actions">
        {isOn && (
          <Action
            state={look.state}
            onRun={() => void look.run()}
            disabled={toggle.state.status === 'working'}
            working="The AI is comparing the mix with your plan. If it trades, Stellar takes 5 to 20 seconds."
          >
            Ask it to look now
          </Action>
        )}
        <Action
          state={toggle.state}
          onRun={() => void toggle.run()}
          quiet
          disabled={look.state.status === 'working'}
          working={signing}
        >
          {isOn ? 'Pause the AI' : 'Turn the AI back on'}
        </Action>
      </div>
    </section>
  );
}
