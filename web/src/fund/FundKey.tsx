import type { Activity } from '@tiptoe/sdk';
import { contractUrl, explorerUrl } from '../lib/explorer.ts';
import { isDemo } from '../lib/time.ts';
import type { FundView } from './fundView.ts';

/** What the parent's key has signed, from the fund's activity. Each needed an ML-DSA-65 signature to go through. */
const SIGNED: Partial<Record<Activity['kind'], string>> = {
  created: 'To open this fund and approve its plan.',
  plan: 'To approve a new plan.',
  agent: 'To turn the AI on or off.',
};

/** The one key that can open the fund: what is special about it, and where to check. */
export function FundKey({ view }: { view: FundView }) {
  const { fund, activity, record } = view;
  const years = Math.round((fund.unlock - fund.createdAt) / fund.yearLength);
  const last = activity
    .filter(({ kind }) => SIGNED[kind])
    .reduce<Activity | null>((a, b) => (a && a.time > b.time ? a : b), null);
  const browser = record.code ? 'In this browser' : 'In the parent’s browser';
  const words = record.code ? 'the 24 words you wrote down' : '24 words they wrote down';
  const kept = isDemo(fund) ? `${browser}.` : `${browser} and in ${words}.`;
  return (
    <section className="fund-key">
      <div>
        <h2>Locked with a quantum-safe key</h2>
        <p>
          This money waits {years === 1 ? 'a year' : `${years} years`}. By then, quantum computers may be able to forge
          the signatures most accounts use today. This fund only opens with a kind built to hold up against them.
        </p>
      </div>
      <dl>
        <dt>Kind</dt>
        <dd>ML-DSA-65, a US government standard for signatures meant to outlast quantum computers.</dd>
        <dt>Checked by</dt>
        <dd>
          Stellar itself, whenever the plan changes or the money comes out.{' '}
          <a href={contractUrl(fund.parentAccount)} target="_blank" rel="noreferrer">
            See the account it guards
          </a>
        </dd>
        {last && (
          <>
            <dt>Last used</dt>
            <dd>
              {SIGNED[last.kind]}{' '}
              <a href={explorerUrl(last.txHash)} target="_blank" rel="noreferrer">
                See it on Stellar
              </a>
            </dd>
          </>
        )}
        <dt>Kept</dt>
        <dd>{kept} Never with us.</dd>
      </dl>
    </section>
  );
}
