import { useState } from 'react';
import { Link } from 'wouter';
import { loadFunds } from '../lib/storage.ts';
import { Frame } from '../ui/Frame.tsx';
import { Walk } from '../ui/Walk.tsx';
import { FindFund } from './FindFund.tsx';
import { FundList } from './FundList.tsx';

export function FundsPage() {
  const [funds] = useState(loadFunds);

  if (funds.length === 0) {
    return (
      <Frame backdrop={<Walk birthdays={14} along={0} />}>
        <div className="start">
          <h1>Start your first fund</h1>
          <p className="lead">
            It’s for a child you love. Answer a few questions, let AI write the plan, and keep the only key.
          </p>
          <div className="actions">
            <Link href="/start" className="button">
              Start a fund
            </Link>
            <Link href="/demo" className="button quiet">
              Try a demo first
            </Link>
            <Link href="/fund/1" className="text-link">
              Look inside a live fund
            </Link>
          </div>
          <div className="aside-line">
            <p>Already have one on another phone or computer?</p>
            <FindFund />
          </div>
        </div>
      </Frame>
    );
  }

  return (
    <Frame backdrop={<Walk birthdays={14} along={0.4} across />}>
      <div className="columns funds">
        <section className="column">
          <h1>Your funds</h1>
          <FundList records={funds} />
        </section>
        <aside className="aside">
          <section className="card">
            <h2>Start another</h2>
            <p>Every child gets their own fund, plan and key.</p>
            <Link href="/start" className="button">
              Start a fund
            </Link>
            <Link href="/demo" className="button quiet">
              Make a demo fund
            </Link>
          </section>
          <section className="card">
            <h2>Missing one?</h2>
            <p>Funds are remembered by each browser. Bring one here with its link.</p>
            <FindFund />
          </section>
        </aside>
      </div>
    </Frame>
  );
}
