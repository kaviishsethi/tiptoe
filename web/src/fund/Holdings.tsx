import { LIVE_PRICES, type Fund } from '@tiptoe/sdk';
import { formatDollars, toNumber } from '../lib/money.ts';
import { ASSETS, assetName, type Mix } from '../lib/plan.ts';
import { Token } from '../ui/Token.tsx';
import { MixBar, Swatch } from '../ui/MixBar.tsx';

export function Holdings({ fund }: { fund: Fund }) {
  const held = ASSETS.flatMap(({ id }) =>
    fund.holdings.filter(({ asset, value }) => asset === id && (value === null || toNumber(value) > 0)),
  );
  const share = (asset: string) => held.find((holding) => holding.asset === asset)?.share ?? 0;
  const mix: Mix = { stocks: share('stocks'), bills: share('bills'), gold: share('gold'), cash: share('cash') };

  return (
    <section>
      <h2>What it’s invested in</h2>
      {held.length === 0 ? (
        <p>
          {toNumber(fund.putIn) > 0
            ? 'Nothing now. It has all been taken out.'
            : 'Nothing yet. Money you add goes in as cash, then fixed rules spread it across the plan.'}
        </p>
      ) : (
        <>
          {fund.value !== null && <MixBar mix={roundMix(mix)} />}
          <table className="holdings">
            <tbody>
              {held.map(({ asset, value, share: percent, priceSource }) => (
                <tr key={asset}>
                  <th scope="row">
                    <Swatch asset={asset} /> {assetName(asset)}
                    <small>
                      <Token asset={asset} fundId={fund.id} />
                      {asset !== 'cash' &&
                        {
                          none: 'No trusted price right now',
                          live: LIVE_PRICES[asset],
                          replayed: 'Replayed price',
                          fixed: '',
                        }[priceSource]}
                    </small>
                  </th>
                  <td>{percent !== null && `${Math.round(percent)}%`}</td>
                  <td>{value === null ? 'Not known' : formatDollars(value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p className="note">
        These are Tiptoe’s own test tokens. Each is named after the asset on Stellar it stands in for.
      </p>
    </section>
  );
}

const roundMix = (mix: Mix): Mix => ({
  stocks: Math.round(mix.stocks),
  bills: Math.round(mix.bills),
  gold: Math.round(mix.gold),
  cash: Math.round(mix.cash),
});
