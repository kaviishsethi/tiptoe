import type { PlanDraft } from '@tiptoe/sdk';

export function PlanWarnings({ warnings }: { warnings: string[] }) {
  if (warnings.length === 0) return null;
  return (
    <ul className="warnings">
      {warnings.map((warning) => (
        <li key={warning}>{warning}</li>
      ))}
    </ul>
  );
}

export function PlanSource({ source }: { source: PlanDraft['source'] }) {
  return (
    <p className="note">
      {source === 'ai'
        ? 'AI wrote this plan from your words. The bad-year and monthly figures are worked out by ordinary code.'
        : 'This is a starter plan made from fixed rules. AI did not write it, and it doesn’t use what you wrote.'}
    </p>
  );
}
