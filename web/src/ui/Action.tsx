import { useEffect, useState, type ReactNode } from 'react';
import type { ActionState } from '../lib/useAction.ts';

/** Seconds. Longer than any estimate we give, so the two never contradict each other. */
const SLOW_AFTER = 45;

interface ActionProps {
  state: ActionState;
  onRun: () => void;
  children: ReactNode;
  /** What is happening, shown while it works. */
  working: string;
  disabled?: boolean;
  quiet?: boolean;
}

/** A button for anything slow: says what is happening, admits when it drags, and offers a retry. */
export function Action({ state, onRun, children, working, disabled = false, quiet = false }: ActionProps) {
  const busy = state.status === 'working';
  return (
    <div className="action">
      <button
        type="button"
        className={quiet ? 'button quiet' : 'button'}
        onClick={onRun}
        aria-disabled={busy}
        disabled={disabled}
      >
        {state.status === 'failed' ? 'Try again' : children}
      </button>
      <div className="action-status" role="status">
        {busy && <Working text={working} />}
        {state.status === 'failed' && (
          <p className="problem">
            <b>That didn’t go through.</b> {state.message}
          </p>
        )}
      </div>
    </div>
  );
}

export function Working({ text }: { text: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER * 1000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <p className="working">
      <span className="dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span>
        {slow ? `${text} This is taking longer than usual, but it is still going. Please keep this page open.` : text}
      </span>
    </p>
  );
}
