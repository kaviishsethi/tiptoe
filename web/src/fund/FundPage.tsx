import type { TxResult } from '@tiptoe/sdk';
import { useEffect, useState } from 'react';
import { Redirect } from 'wouter';
import { possessive } from '../lib/names.ts';
import { loadFund, saveFund, type FundRecord } from '../lib/storage.ts';
import { isDemo } from '../lib/time.ts';
import { useFund } from '../lib/useFund.ts';
import { Frame } from '../ui/Frame.tsx';
import { Tick } from '../ui/Icons.tsx';
import { Waiting } from '../ui/Waiting.tsx';
import { Walk } from '../ui/Walk.tsx';
import { FundBar, TABS, type Tab } from './FundBar.tsx';
import type { FundView } from './fundView.ts';
import { FutureTab } from './FutureTab.tsx';
import { OverviewTab } from './OverviewTab.tsx';
import { PlanTab } from './PlanTab.tsx';
import { SafetyTab } from './SafetyTab.tsx';

const SCREENS = { overview: OverviewTab, future: FutureTab, plan: PlanTab, safety: SafetyTab };

export function FundPage({ id, tab: asked = 'overview' }: { id: string; tab?: string }) {
  const tab = TABS.find((name) => name === asked) as Tab | undefined;
  const [record, setRecord] = useState<FundRecord>(() => loadFund(id) ?? { id, name: '' });
  const { fund, error, activity, activityError, history, refresh } = useFund(id);
  const [done, setDone] = useState<{ text: string; tx?: TxResult } | null>(null);

  useEffect(() => {
    document.title = `${possessive(record.name)} fund | Tiptoe`;
    return () => {
      document.title = 'Tiptoe';
    };
  }, [record.name]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  // It floats over the page, so it leaves by itself. The activity list keeps the link.
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), 14_000);
    return () => clearTimeout(timer);
  }, [done]);

  if (!tab) return <Redirect to={`/fund/${encodeURIComponent(id)}`} replace />;
  const bar = <FundBar record={record} tab={tab} />;

  if (!fund && !error) {
    return (
      <Waiting bar={bar}>{`Reading ${possessive(record.name).replace('This', 'this')} fund from Stellar`}</Waiting>
    );
  }
  if (!fund) {
    return (
      <Frame bar={bar} backdrop={<Walk birthdays={0} along={0} />}>
        <div className="start">
          <h1>We couldn’t read {possessive(record.name).replace('This', 'this')} fund</h1>
          <p role="alert">{error}</p>
          <button type="button" className="button" onClick={() => void refresh()}>
            Try again
          </button>
        </div>
      </Frame>
    );
  }

  const view: FundView = {
    fund,
    activity,
    activityError,
    history,
    record,
    remember: (changes) => setRecord(saveFund({ ...changes, id })),
    refresh,
    confirm: async (text, tx) => {
      await refresh();
      setDone({ text, tx });
      // Money lands on the sand at the top, so go and watch.
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
  };

  const Screen = SCREENS[tab];
  return (
    <Frame bar={bar} demo={isDemo(fund)}>
      <div className="confirmed" role="status">
        {done && (
          <p>
            <Tick /> <span>{done.text}</span>
            {done.tx && (
              <a href={done.tx.url} target="_blank" rel="noreferrer">
                See it on Stellar
              </a>
            )}
          </p>
        )}
      </div>
      {error && (
        <p className="problem" role="status">
          <b>These figures may be out of date.</b> {error}
        </p>
      )}
      <Screen view={view} />
    </Frame>
  );
}
