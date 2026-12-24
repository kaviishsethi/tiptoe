import type { Asset } from '@tiptoe/sdk';
import { ASSETS, type Mix } from '../lib/plan.ts';

/** One bar split by what the money is in. The figures next to it carry the numbers. */
export function MixBar({ mix }: { mix: Mix }) {
  const parts = ASSETS.filter(({ id }) => mix[id] > 0);
  return (
    <div className="mix" role="img" aria-label={parts.map(({ id, name }) => `${name} ${mix[id]}%`).join(', ')}>
      {parts.map(({ id }) => (
        <i key={id} className={`fill-${id}`} style={{ flexGrow: mix[id] }} />
      ))}
    </div>
  );
}

export const Swatch = ({ asset }: { asset: Asset }) => <i className={`swatch fill-${asset}`} aria-hidden="true" />;
