import { tokenOf, type Asset } from '@tiptoe/sdk';
import { contractUrl } from '../lib/explorer.ts';
import { tracks } from '../lib/plan.ts';

/** Exactly what the fund holds for one part of the mix: what it follows, and the token itself.
 * Without a fund number, it is the token a new fund would hold. */
export function Token({ asset, fundId }: { asset: Asset; fundId?: string }) {
  const { symbol, contract } = tokenOf(asset, fundId);
  return (
    <span className="token">
      {tracks(asset)}
      <a href={contractUrl(contract)} target="_blank" rel="noreferrer" aria-label={`${symbol} on Stellar`}>
        {symbol}
      </a>
    </span>
  );
}
