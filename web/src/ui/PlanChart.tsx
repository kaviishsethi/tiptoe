import type { Plan, Timestamp } from '@tiptoe/sdk';
import { ASSETS, stageMix } from '../lib/plan.ts';
import { Swatch } from './MixBar.tsx';
import { Token } from './Token.tsx';

interface PlanChartProps {
  plan: Plan;
  start: Timestamp;
  /** The child's age at a moment, or null when this browser doesn't know it. */
  ageAt: (time: Timestamp) => number | null;
  /** Left out while the fund is only a plan. */
  fundId?: string;
}

/** The mix at each stage, left to right as the child grows. Wider columns last longer. */
export function PlanChart({ plan, start, ageAt, fundId }: PlanChartProps) {
  const stages = plan.stages.map((stage, index) => {
    const from = index === 0 ? start : plan.stages[index - 1]!.until;
    return {
      stage,
      mix: stageMix(stage),
      lasts: stage.until - from,
      label: stageLabel(ageAt(from), ageAt(stage.until), index),
    };
  });
  const used = ASSETS.filter(({ id }) => stages.some(({ mix }) => mix[id] > 0));

  return (
    <figure className="plan-chart">
      <ol className="plan-columns">
        {stages.map(({ stage, mix, lasts, label }) => (
          <li key={stage.until} style={{ flexGrow: lasts }}>
            <div className="plan-column">
              {used
                .filter(({ id }) => mix[id] > 0)
                .map(({ id, name }) => (
                  <div key={id} className={`fill-${id}`} style={{ flexGrow: mix[id] }}>
                    <span className="sr-only">{name}</span> {mix[id]}%
                  </div>
                ))}
            </div>
            <b>{label}</b>
          </li>
        ))}
      </ol>
      <figcaption>
        <ul className="legend">
          {used.map(({ id, name, about }) => (
            <li key={id}>
              <Swatch asset={id} />
              <div>
                <b>{name}</b>
                <Token asset={id} fundId={fundId} />
                {about}
              </div>
            </li>
          ))}
        </ul>
        <p className="note">
          These are Tiptoe’s own test tokens. Each is named after the asset on Stellar it stands in for.
        </p>
      </figcaption>
    </figure>
  );
}

function stageLabel(from: number | null, to: number | null, index: number): string {
  if (from === null || to === null) return `Part ${index + 1}`;
  // The word joiners keep a range on one line in a narrow column.
  return `Age ${from}\u2060–\u2060${to}`;
}
