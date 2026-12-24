import { TiptoeError } from '@tiptoe/sdk';
import { useRef, useState } from 'react';

export type ActionState = { status: 'idle' | 'working' } | { status: 'failed'; message: string };

export const errorMessage = (error: unknown) =>
  error instanceof TiptoeError ? error.message : 'Something went wrong on our side. Please try again.';

/** Runs one async job at a time. A second click while it is working does nothing. */
export function useAction<Args extends unknown[]>(job: (...args: Args) => Promise<void>) {
  const [state, setState] = useState<ActionState>({ status: 'idle' });
  const busy = useRef(false);

  async function run(...args: Args) {
    if (busy.current) return;
    busy.current = true;
    setState({ status: 'working' });
    try {
      await job(...args);
      setState({ status: 'idle' });
    } catch (error) {
      if (!(error instanceof TiptoeError)) console.error(error);
      setState({ status: 'failed', message: errorMessage(error) });
    } finally {
      busy.current = false;
    }
  }

  return { state, run };
}
