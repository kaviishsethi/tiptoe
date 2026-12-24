import type { Activity, Fund } from '@tiptoe/sdk';
import { useCallback, useEffect, useState } from 'react';
import { client } from '../client.ts';
import { isDemo } from './time.ts';
import { errorMessage } from './useAction.ts';

export interface LiveFund {
  fund: Fund | null;
  /** Set when the latest read of the fund failed. The last good figures stay on screen. */
  error: string | null;
  activity: Activity[];
  /** The same for its history, which comes from another place and can fail alone. */
  activityError: string | null;
  refresh: () => Promise<void>;
}

/** Reads a fund and keeps it fresh while the page is open. */
export function useFund(id: string): LiveFund {
  const [fund, setFund] = useState<Fund | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [activityError, setActivityError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setFund(await client.getFund(id));
      setError(null);
    } catch (reason) {
      setError(errorMessage(reason));
    }
    try {
      setActivity(await client.getActivity(id));
      setActivityError(null);
    } catch (reason) {
      setActivityError(errorMessage(reason));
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

  return { fund, error, activity, activityError, refresh };
}
