import {
  ASSETS,
  LIVE_PRICES,
  TiptoeError,
  WORLDS,
  deployments,
  readPrices,
  readVault,
  toDollars,
} from '@tiptoe/sdk/internal';
import { MODEL } from './planner/ai.ts';

/** Reflector SEP-40 exchange-rate oracle on Stellar testnet. */
const REFLECTOR_ORACLE = 'CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W';
/** Chainlink Data Feeds proxy on Stellar testnet (XAUM Reference Rate). */
const CHAINLINK_ORACLE = 'CBUF6IADAWPWIDWRTHJNINKXHG2UTIQ6TU2F2HRAXWAI7OT3KJPKK6O4';

/** Cache live RPC reads briefly so status checks answer fast without hammering testnet RPC. */
const CACHE_MS = 30_000;

export interface LiveStatus {
  service: 'tiptoe';
  network: 'Stellar Testnet (Protocol 30)';
  signatureScheme: 'ML-DSA-65 (FIPS 204 / CAP-0087)';
  checkedAt: string;
  ai: { active: boolean; model: string | null };
  contracts: {
    vault: string;
    prices: string;
    demoVaultA: string;
    replayA: string;
    demoVaultB: string;
    replayB: string;
    burglar: string;
    cash: string;
    hostedAgent: string;
    reflectorOracle: string;
    chainlinkOracle: string;
  };
  codeHashes: typeof deployments.code;
  funds: { real: number; demoA: number; demoB: number; total: number } | null;
  livePrices: Record<
    'stocks' | 'bills' | 'gold',
    | { price: string; updatedAt: string; ageSeconds: number; live: boolean; source: string }
    | { error: string; source: string }
  > | null;
}

export function createStatusReader(agentAddress: string, aiActive: boolean) {
  let cached: { at: number; value: LiveStatus } | null = null;
  let pending: Promise<LiveStatus> | null = null;

  const readLive = async (): Promise<LiveStatus> => {
    const now = Math.floor(Date.now() / 1000);
    const [realWorld, demoA, demoB] = WORLDS;

    const [pricesResult, countsResult] = await Promise.allSettled([
      readPrices(realWorld!),
      Promise.all(WORLDS.map((world) => readVault<bigint>(world, 'funds').then(Number))),
    ]);

    const livePrices =
      pricesResult.status === 'fulfilled'
        ? (Object.fromEntries(
            (['stocks', 'bills', 'gold'] as const).map((asset) => {
              const quote = pricesResult.value[ASSETS.indexOf(asset)]!;
              const source = LIVE_PRICES[asset];
              if (quote instanceof TiptoeError) return [asset, { error: quote.message, source }];
              const time = Number(quote.time);
              return [
                asset,
                {
                  price: toDollars(quote.price),
                  updatedAt: new Date(time * 1000).toISOString(),
                  ageSeconds: Math.max(0, now - time),
                  live: quote.live,
                  source,
                },
              ];
            }),
          ) as NonNullable<LiveStatus['livePrices']>)
        : null;

    const funds =
      countsResult.status === 'fulfilled'
        ? {
            real: countsResult.value[0]!,
            demoA: countsResult.value[1]!,
            demoB: countsResult.value[2]!,
            total: countsResult.value.reduce((sum, n) => sum + n, 0),
          }
        : null;

    return {
      service: 'tiptoe',
      network: 'Stellar Testnet (Protocol 30)',
      signatureScheme: 'ML-DSA-65 (FIPS 204 / CAP-0087)',
      checkedAt: new Date().toISOString(),
      ai: { active: aiActive, model: aiActive ? MODEL : null },
      contracts: {
        vault: realWorld!.vault,
        prices: realWorld!.prices,
        demoVaultA: demoA!.vault,
        replayA: demoA!.prices,
        demoVaultB: demoB!.vault,
        replayB: demoB!.prices,
        burglar: deployments.burglar,
        cash: deployments.cash,
        hostedAgent: agentAddress,
        reflectorOracle: REFLECTOR_ORACLE,
        chainlinkOracle: CHAINLINK_ORACLE,
      },
      codeHashes: deployments.code,
      funds,
      livePrices,
    };
  };

  return async (): Promise<LiveStatus> => {
    const now = Date.now();
    if (cached && now - cached.at < CACHE_MS) return cached.value;
    pending ??= readLive()
      .then((value) => {
        cached = { at: Date.now(), value };
        return value;
      })
      .finally(() => {
        pending = null;
      });
    return pending;
  };
}
