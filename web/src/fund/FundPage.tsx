import { placeOf, type Fund, type PlanDraft, type TxResult } from '@tiptoe/sdk';
import { useEffect, useMemo, useState } from 'react';
import { Redirect } from 'wouter';
import { possessive } from '../lib/names.ts';
import { keyFromCode } from '../lib/recovery.ts';
import { loadFund, saveFund, type FundRecord } from '../lib/storage.ts';
import { isDemo, now } from '../lib/time.ts';
import { useFund } from '../lib/useFund.ts';
import { Frame } from '../ui/Frame.tsx';
import { Tick } from '../ui/Icons.tsx';
import { Waiting } from '../ui/Waiting.tsx';
import { Walk } from '../ui/Walk.tsx';
import { ChangePlan } from './ChangePlan.tsx';
import { FundBar, TABS, type Tab } from './FundBar.tsx';
import { hasMoney, isOpen, unpricedAssets, type FundView } from './fundView.ts';
import { FutureTab } from './FutureTab.tsx';
import { Guide } from './Guide.tsx';
import { OverviewTab } from './OverviewTab.tsx';
import { PlanTab } from './PlanTab.tsx';

const SCREENS = { overview: OverviewTab, future: FutureTab, plan: PlanTab };

export function FundPage({ id, tab: asked = 'overview' }: { id: string; tab?: string }) {
  const tab = TABS.find((name) => name === asked) as Tab | undefined;
  const [saved, setRecord] = useState<FundRecord>(() => loadFund(id) ?? { id, name: '' });
  const { fund, error, activity, activityError, history, refresh } = useFund(id);
  const key = useMemo(() => (saved.code ? keyFromCode(saved.code) : null), [saved.code]);
  const mine = key && fund ? placeOf(key, fund) : -1;
  // The other guardian can remove this browser's key. From then on it is a visitor's.
  const record = !fund || mine >= 0 ? saved : { ...saved, code: undefined };
  const [asking, setAsking] = useState(false);
  const [draft, setDraft] = useState<PlanDraft | null>(null);
  const [changing, setChanging] = useState(false);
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
    mine,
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
    <Frame bar={<FundBar record={record} tab={tab} onAsk={() => setAsking(true)} />} demo={isDemo(fund)}>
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
      <NoPrice fund={fund} />
      <Screen view={view} />
      <Guide
        view={view}
        open={asking}
        onOpenChange={setAsking}
        onDraft={(next) => {
          setAsking(false);
          setDraft(next);
          setChanging(true);
        }}
      />
      <ChangePlan key={draft?.explanation} view={view} first={draft} open={changing} onOpenChange={setChanging} />
    </Frame>
  );
}

/** The contract refuses to quote an asset when a feed is missing, stale or too far apart. Without a quote nothing trades, but gifts and the unlock date go on. */
function NoPrice({ fund }: { fund: Fund }) {
  const opened = isOpen(fund, now());
  const missing = unpricedAssets(fund);
  if (!missing || (opened && !hasMoney(fund))) return null;
  return (
    <p className="problem" role="status">
      <b>No trusted price for {missing} right now.</b>{' '}
      {opened
        ? 'The money is still here, and a guardian’s key can still take it out.'
        : 'Nothing is being traded until prices return. The money stays in the fund, and family can still add more.'}
    </p>
  );
}
