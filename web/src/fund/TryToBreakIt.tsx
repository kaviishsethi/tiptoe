import { Link } from 'wouter';
import { ThiefSand } from '../steal/ThiefSand.tsx';
import type { FundView } from './fundView.ts';
import { TestTheLock } from './TestTheLock.tsx';

/** For demo funds: two ways to check the contract's word. What it refuses lands in the activity below. */
export function TryToBreakIt({ view }: { view: FundView }) {
  return (
    <div className="break-in">
      <section className="steal-invite dark">
        <ThiefSand tries={0} />
        <h2>What if someone steals the AI’s key?</h2>
        <p>You try. We’ll hand you the real one.</p>
        <Link href={`/fund/${encodeURIComponent(view.fund.id)}/steal`} className="button">
          Try to steal it
        </Link>
      </section>
      {view.record.code && <TestTheLock view={view} />}
    </div>
  );
}
