import { Link } from 'wouter';

export function StealInvite({ fundId }: { fundId: string }) {
  return (
    <section className="steal-invite dark">
      <h2>What if someone steals the AI’s key?</h2>
      <p>You try. We’ll hand you the real one.</p>
      <Link href={`/fund/${encodeURIComponent(fundId)}/steal`} className="button">
        Try to steal it
      </Link>
    </section>
  );
}
