import { vaultOf, type Activity } from '@tiptoe/sdk';
import { contractUrl, explorerUrl } from '../lib/explorer.ts';
import { isDemo } from '../lib/time.ts';
import { hasOldKey, type FundView } from './fundView.ts';
import { SecondKey } from './SecondKey.tsx';

/** What only a guardian's key can sign, and what only the AI's can, as the activity names them. */
const GUARDIAN = ['created', 'plan', 'agent'];
const AI = ['rebalance'];

/** The vault, the keys it obeys, and where to check each. */
export function FundKey({ view }: { view: FundView }) {
  const { fund, activity, mine } = view;
  const years = Math.round((fund.unlock - fund.createdAt) / fund.yearLength);
  const last = (kinds: string[]) =>
    activity.reduce<Activity | null>(
      (latest, one) => (kinds.includes(one.kind) && (!latest || one.time > latest.time) ? one : latest),
      null,
    );
  const two = fund.keys.length > 1;
  /** Where a key is kept. A demo makes the parent's without showing its words. */
  const kept = (place: number) => {
    const yours = place === mine;
    const browser = yours ? 'this browser' : place ? 'their browser' : 'the parent’s browser';
    return place || !isDemo(fund) ? `${browser} and in ${yours ? 'your' : 'their'} 24 words` : browser;
  };
  const oldAi = hasOldKey(fund);
  const unlockYear = new Date(fund.unlock * 1000).getUTCFullYear();
  return (
    <section className="fund-key">
      <div>
        <h2>{oldAi ? 'Locked with a quantum-safe key' : 'A vault with quantum-safe keys'}</h2>
        <p>
          {!isDemo(fund) && unlockYear > 2035
            ? `This fund opens in ${unlockYear}. NIST will disallow today’s usual signatures after 2035. `
            : `This money waits ${years === 1 ? 'a year' : `${years} years`}. NIST will disallow today’s usual signatures after 2035. `}
          {oldAi
            ? 'The key that takes this money out is built to hold up past then.'
            : 'Every key that can move what’s in this vault is built to hold up past then.'}
        </p>
      </div>
      <dl>
        <dt>The vault</dt>
        <dd>
          Holds the money, on Stellar. It has no key of its own, and nobody can change its rules.{' '}
          <Check href={contractUrl(vaultOf(fund.id))}>See the vault</Check>
        </dd>
        <dt>{mine === 0 ? 'Your key' : 'Parent’s key'}</dt>
        <dd>
          <p>
            Approves the plan, and takes the money out once it opens. It’s kept in {kept(0)}, never with us.{' '}
            <Signed by={fund.parentAccount} last={two ? null : last(GUARDIAN)} />
          </p>
          {mine === 1 && <SecondKey view={view} />}
        </dd>
        {(two || mine === 0) && (
          <>
            <dt>{mine === 1 ? 'Your key' : two ? 'Second guardian’s key' : 'Second guardian'}</dt>
            <dd>
              {two ? (
                <p>
                  Can do all of that too, alone. It’s kept in {kept(1)}, never with us.{' '}
                  <Signed by={fund.parentAccount} last={null} />
                </p>
              ) : (
                <p>Nobody yet. If your key is lost for good, the money stays locked for good.</p>
              )}
              {mine === 0 && <SecondKey view={view} />}
            </dd>
          </>
        )}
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
        <dd>
          ML-DSA-65, a NIST post-quantum standard checked directly by Stellar Protocol 30. Each public key is 1,952
          bytes and each signature is 3,309 bytes.
        </dd>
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
