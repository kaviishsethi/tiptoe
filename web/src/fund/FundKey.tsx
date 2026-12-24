import { vaultOf, type Activity } from '@tiptoe/sdk';
import { contractUrl, explorerUrl } from '../lib/explorer.ts';
import { isDemo } from '../lib/time.ts';
import { hasOldKey, type FundView } from './fundView.ts';

/** What only the parent's key can sign, and what only the AI's can, as the activity names them. */
const PARENT = ['created', 'plan', 'agent'];
const AI = ['rebalance'];

/** The vault, the two keys it obeys, and where to check each. */
export function FundKey({ view }: { view: FundView }) {
  const { fund, activity, record } = view;
  const isParent = Boolean(record.code);
  const years = Math.round((fund.unlock - fund.createdAt) / fund.yearLength);
  const last = (kinds: string[]) =>
    activity.reduce<Activity | null>(
      (latest, one) => (kinds.includes(one.kind) && (!latest || one.time > latest.time) ? one : latest),
      null,
    );
  const kept = isDemo(fund)
    ? ''
    : isParent
      ? ' and in the 24 words you wrote down'
      : ' and in 24 words they wrote down';
  const oldAi = hasOldKey(fund);
  return (
    <section className="fund-key">
      <div>
        <h2>{oldAi ? 'Locked with a quantum-safe key' : 'A vault with quantum-safe keys'}</h2>
        <p>
          This money waits {years === 1 ? 'a year' : `${years} years`}. By then, quantum computers may be able to forge
          the signatures most accounts use today.{' '}
          {oldAi
            ? 'The key that takes this money out is a kind built to hold up against them.'
            : 'Every key that can move what’s in this vault is a kind built to hold up against them.'}
        </p>
      </div>
      <dl>
        <dt>The vault</dt>
        <dd>
          Holds the money, on Stellar. It has no key of its own, and nobody can change its rules.{' '}
          <Check href={contractUrl(vaultOf(fund.id))}>See the vault</Check>
        </dd>
        <dt>{isParent ? 'Your key' : 'Parent’s key'}</dt>
        <dd>
          Approves the plan, and takes the money out once it opens. It’s kept in{' '}
          {isParent ? 'this browser' : 'the parent’s browser'}
          {kept}, never with us. <Signed by={fund.parentAccount} last={last(PARENT)} />
        </dd>
        <dt>AI’s key</dt>
        <dd>
          {fund.agent === null ? (
            'Turned off, so nothing trades.'
          ) : oldAi ? (
            'An older, ordinary kind that no longer trades. The parent can approve its new one under Plan.'
          ) : (
            <>
              Trades inside the plan. It can’t take money out. <Signed by={fund.agent} last={last(AI)} />
            </>
          )}
        </dd>
        <dt>Kind of key</dt>
        <dd>ML-DSA-65, a US government standard for signatures meant to outlast quantum computers.</dd>
      </dl>
    </section>
  );
}

/** The key's account on Stellar, and the last thing it signed while the network still remembers one. */
function Signed({ by, last }: { by: string; last: Activity | null }) {
  return (
    <>
      <Check href={contractUrl(by)}>See its account</Check>
      {last && (
        <>
          {' or '}
          <Check href={explorerUrl(last.txHash)}>what it last signed</Check>
        </>
      )}
    </>
  );
}

const Check = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
);
