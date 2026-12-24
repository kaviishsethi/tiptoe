import type { Activity, Fund } from '@tiptoe/sdk';
import { useCallback, useEffect, useState } from 'react';
import { client } from '../client.ts';
import { isDemo } from './time.ts';
import { errorMessage } from './useAction.ts';

export interface LiveFund {
  fund: Fund | null;
  activity: Activity[];
  /** Set when the latest read failed. The last good figures stay on screen. */
  error: string | null;
  refresh: () => Promise<void>;
}

/** Reads a fund and keeps it fresh while the page is open. */
export function useFund(id: string): LiveFund {
  const [fund, setFund] = useState<Fund | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      // In this order the figures still show when only the history can't be read.
      setFund(await client.getFund(id));
      setActivity(await client.getActivity(id));
      setError(null);
    } catch (reason) {
      setError(errorMessage(reason));
    }
  }, [id]);

  const pause = fund && isDemo(fund) ? 6_000 : 20_000;
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, pause);
    return () => clearInterval(timer);
  }, [refresh, pause]);

  return { fund, activity, error, refresh };
}
