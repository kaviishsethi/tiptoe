import type { TxResult } from '@tiptoe/sdk';
import { useEffect, useState } from 'react';
import { possessive } from '../lib/names.ts';
import { loadFund, saveFund, type FundRecord } from '../lib/storage.ts';
import { useFund } from '../lib/useFund.ts';
import { Frame } from '../ui/Frame.tsx';
import { Tick } from '../ui/Icons.tsx';
import { FamilyFund } from './FamilyFund.tsx';
import type { FundView } from './fundView.ts';
import { ParentFund } from './ParentFund.tsx';

export function FundPage({ id }: { id: string }) {
  const [record, setRecord] = useState<FundRecord>(() => loadFund(id) ?? { id, name: '' });
  const { fund, error, activity, activityError, history, refresh } = useFund(id);
  const [done, setDone] = useState<{ text: string; tx?: TxResult } | null>(null);

  useEffect(() => {
    document.title = `${possessive(record.name)} fund | Tiptoe`;
    return () => {
      document.title = 'Tiptoe';
    };
  }, [record.name]);

  if (!fund) {
    return (
      <Frame>
        <div className="narrow">
          <h1>{possessive(record.name)} fund</h1>
          {error ? (
            <>
              <p className="problem" role="alert">
                <b>We couldn’t read this fund.</b> {error}
              </p>
              <button type="button" className="button" onClick={() => void refresh()}>
                Try again
              </button>
            </>
          ) : (
            <p role="status">Reading it from Stellar…</p>
          )}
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
    },
  };

  return (
    <Frame>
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
      {record.code ? <ParentFund view={view} /> : <FamilyFund view={view} />}
    </Frame>
  );
}
