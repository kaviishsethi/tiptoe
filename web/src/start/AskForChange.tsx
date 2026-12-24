import type { PlanDraft } from '@tiptoe/sdk';
import { useState } from 'react';
import type { ActionState } from '../lib/useAction.ts';
import { Action } from '../ui/Action.tsx';

interface AskForChangeProps {
  source: PlanDraft['source'];
  state: ActionState;
  /** Asks for a new draft, with one more wish from the family if they typed one. */
  onAsk: (change?: string) => void;
}

const WORKING = 'Working out a new plan. This can take up to 30 seconds.';

export function AskForChange({ source, state, onAsk }: AskForChangeProps) {
  const [change, setChange] = useState('');

  if (source === 'starter') {
    return (
      <section className="ask-change">
        <p>The AI isn’t available right now. You can use this starter plan and change it later, or ask the AI again.</p>
        <Action state={state} onRun={() => onAsk()} quiet working={WORKING}>
          Ask the AI again
        </Action>
      </section>
    );
  }
  return (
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
      <Action state={state} onRun={() => onAsk(change.trim())} quiet disabled={!change.trim()} working={WORKING}>
        Redo the plan
      </Action>
    </section>
  );
}
