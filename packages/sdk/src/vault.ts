/** Reads the vault, builds calls to it, and signs them with a quantum-safe key. */
import {
  Address,
  Operation,
  authorizeInvocation,
  contract,
  hash,
  nativeToScVal,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk';
import { PASSPHRASE, contractAddress, read, server } from './chain.ts';
import { deployments } from './deployments.ts';
import { FIRST_YEAR, RETURNS } from './history.ts';
import { UNIT } from './money.ts';
import type { ChainPlan } from './plan.ts';
import { TiptoeError, type Asset, type Fund, type GuardianKeys, type QuantumKey } from './types.ts';
import { vaultSpec } from './vault-spec.ts';

const spec = new contract.Spec(vaultSpec);

/** In the contract's `Asset` order: the position is the number it uses. */
export const ASSETS = ['cash', 'stocks', 'bills', 'gold'] as const satisfies Asset[];

/** What `npm run deploy` calls each token: the name of the asset on Stellar's main network that it
 * stands in for. USDC is Circle's dollar, SPXA the Janus Henderson Anemoy S&P 500 Fund, USTBL Spiko's
 * US T-Bills fund and XAUM Matrixdock's gold. The tokens here are Tiptoe's own, and worth nothing. */
export const SYMBOLS = { cash: 'USDC', stocks: 'SPXA', bills: 'USTBL', gold: 'XAUM' } as const satisfies Record<
  Asset,
  string
>;

/** Seconds in a fund year, as in contracts/vault/src/fund.rs. */
export const YEAR = 31_557_600;
export const DEMO_YEAR = 60;

/** How long a signature stays good: 60 ledgers, about 5 minutes. */
const SIGNATURE_LEDGERS = 60;

/**
 * One vault with its own prices, markets and tokens. The same vault code runs in each. The
 * first holds real funds, on real time. The others hold demo funds, and their prices replay
 * one real year of returns every minute (contracts/replay).
 */
export interface World {
  /** Starts every fund number in this world: "" for real funds, a letter for a demo world. */
  id: string;
  vault: string;
  prices: string;
  markets: { fair: string; costly: string; unfair: string };
  tokens: Record<Asset, string>;
  /** Seconds into its replay this world's prices are at Unix time 0. */
  phase?: number;
}

export const WORLDS: readonly World[] = deployments.worlds;

/** A fund and the world it lives in. Its public id is the two together: "12", "a12". */
export interface Place {
  world: World;
  fund: bigint;
}

export function locate(id: string): Place {
  const [, letter, number] = /^([a-z]?)(\d{1,18})$/.exec(id) ?? [];
  const world = WORLDS.find((world) => world.id === letter);
  if (!world || !number) throw new TiptoeError('not-found', 'There is no fund with that number.');
  return { world, fund: BigInt(number) };
}

export const idOf = ({ world, fund }: Place) => `${world.id}${fund}`;

/** A replay lasts as many demo years as there are years of returns, then starts over. */
const REPLAY = RETURNS.length * DEMO_YEAR;

const replayed = (world: World, time: number) => (time + world.phase!) % REPLAY;

/** The calendar year a demo world's prices are replaying at `time`, or null for real funds. */
export const replayYear = ({ world }: Pick<Place, 'world'>, time: number) =>
  world.phase === undefined ? null : FIRST_YEAR + Math.floor(replayed(world, time) / DEMO_YEAR);

/** The vault lets a fund run 30 of its years. One more covers the time it takes to open. */
const LONGEST_LIFE = 31 * DEMO_YEAR;

/** Where a new demo fund goes: the world replaying the most recent years that still has room
 * for the fund's whole life before its replay starts over, so the years run in order. With
 * two worlds half a replay apart, one always has. */
export function demoWorld(now: number): World {
  const left = (world: World) => REPLAY - replayed(world, now);
  return WORLDS.filter((world) => world.phase !== undefined && left(world) >= LONGEST_LIFE).reduce((a, b) =>
    left(b) < left(a) ? b : a,
  );
}

export const worldFor = (demo: boolean, now: number) => (demo ? demoWorld(now) : WORLDS[0]!);

/** For the web app: the year a fund's prices are replaying, and the year a new demo fund would start in. */
export const replayYearOf = (fundId: string, time: number) => replayYear(locate(fundId), time);
export const demoYear = (now: number) => replayYear({ world: demoWorld(now) }, now)!;

/** For the web app: the one token a fund holds of an asset. Without a fund, the one a new real fund would. */
export const tokenOf = (asset: Asset, fundId?: string) => ({
  symbol: SYMBOLS[asset],
  contract: (fundId === undefined ? WORLDS[0]! : locate(fundId).world).tokens[asset],
});

/** For the web app: the contract that holds a fund. */
export const vaultOf = (fundId: string) => locate(fundId).world.vault;

export interface ChainFund {
  parent: string;
  agent: string | undefined;
  demo: boolean;
  created: bigint;
  unlock: bigint;
  plan: ChainPlan;
  units: bigint[];
  put_in: bigint[];
  monthlies: number;
}

export interface ChainMonthly {
  from: string;
  amount: bigint;
  next_due: bigint;
}

export interface Quote {
  price: bigint;
  time: bigint;
  live: boolean;
}

export const vaultCall = (world: World, method: string, args: object) =>
  new xdr.InvokeContractArgs({
    contractAddress: Address.fromString(world.vault).toScAddress(),
    functionName: method,
    args: spec.funcArgsToScVals(method, args),
  });

export const vaultOperation = (world: World, method: string, args: object, auth?: xdr.SorobanAuthorizationEntry[]) =>
  Operation.invokeHostFunction({
    func: xdr.HostFunction.hostFunctionTypeInvokeContract(vaultCall(world, method, args)),
    auth,
  });

/** What the vault returned, as plain values. Calls that can fail wrap theirs in a Result. */
export function vaultResult<T>(method: string, value: xdr.ScVal): T {
  const result = spec.funcResToNative(method, value);
  return result instanceof contract.Ok ? result.unwrap() : result;
}

export async function readVault<T>(world: World, method: string, args: object = {}): Promise<T> {
  const params = spec.funcArgsToScVals(method, args);
  return vaultResult(method, await read(world.vault, method, ...params));
}

export const readFund = ({ world, fund }: Place) => readVault<ChainFund>(world, 'fund', { fund });

/** In `ASSETS` order. An asset the price contract will not quote has its refusal here instead.
 * A test dollar always has a quote, dated by the ledger's own clock. */
export type Prices = [cash: Quote, ...invested: (Quote | TiptoeError)[]];

const readQuote = async (world: World, asset: number): Promise<Quote> =>
  scValToNative(await read(world.prices, 'quote', xdr.ScVal.scvU32(asset)));

/** Only the contract's own refusal stands in for a quote. Not reaching the network still throws. */
export const readPrices = (world: World): Promise<Prices> =>
  Promise.all([
    readQuote(world, 0),
    ...[1, 2, 3].map((asset) =>
      readQuote(world, asset).catch((error) => {
        if (error instanceof TiptoeError) return error;
        throw error;
      }),
    ),
  ]);

/** For work that needs every price, as each trade does. Throws the first refusal. */
export const allPriced = (prices: (Quote | TiptoeError)[]): Quote[] =>
  prices.map((quote) => {
    if (quote instanceof TiptoeError) throw quote;
    return quote;
  });

/** What each holding is worth. Null when the fund holds some of an asset that has no price. */
export function worthOf(units: bigint[], prices: Quote[]): bigint[];
export function worthOf(units: bigint[], prices: (Quote | TiptoeError)[]): (bigint | null)[];
export function worthOf(units: bigint[], prices: (Quote | TiptoeError)[]) {
  return units.map((held, i) => {
    const quote = prices[i]!;
    if (!held) return 0n;
    return quote instanceof TiptoeError ? null : (held * quote.price) / UNIT;
  });
}

/** Null unless every part is known: a sum with one missing would look like a fall. */
export const totalOf = (worth: (bigint | null)[]) =>
  worth.reduce<bigint | null>((sum, value) => (sum === null || value === null ? null : sum + value), 0n);

/** A vault creates each parent's account itself, from the key a fund is opened with. The account
 * keeps that address when its keys change. */
export const parentAddress = (world: World, publicKey: Uint8Array) =>
  contractAddress(Address.fromString(world.vault), hash(publicKey));

/** The one or two keys an account answers to. */
export const readKeys = async (account: string): Promise<Uint8Array[]> => scValToNative(await read(account, 'keys'));

/** Asks an account to answer to these keys and no others. */
export const keysCall = (account: string, [first, second]: GuardianKeys) =>
  new xdr.InvokeContractArgs({
    contractAddress: Address.fromString(account).toScAddress(),
    functionName: 'set_keys',
    args: [xdr.ScVal.scvBytes(first), second ? xdr.ScVal.scvBytes(second) : xdr.ScVal.scvVoid()],
  });

const invocation = (
  call: xdr.InvokeContractArgs,
  within: xdr.InvokeContractArgs[] = [],
): xdr.SorobanAuthorizedInvocation =>
  new xdr.SorobanAuthorizedInvocation({
    function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(call),
    subInvocations: within.map((inner) => invocation(inner)),
  });

/**
 * Signs one exact call with the key that controls `account`, and any calls it makes in turn
 * that need the same approval.
 */
export async function approve(
  key: QuantumKey,
  account: string,
  call: xdr.InvokeContractArgs,
  within?: xdr.InvokeContractArgs[],
) {
  const { sequence } = await server.getLatestLedger();
  return authorizeInvocation({
    publicKey: account,
    networkPassphrase: PASSPHRASE,
    validUntilLedgerSeq: sequence + SIGNATURE_LEDGERS,
    invocation: invocation(call, within),
    signer: async (_preimage, payload) => ({
      // `Signature` in contracts/parent: the key that signed, then what it signed.
      signatureScVal: nativeToScVal(
        { public_key: key.publicKey, signature: await key.sign(payload) },
        { type: { public_key: ['symbol'], signature: ['symbol'] } },
      ),
    }),
  });
}

/** Where this key stands among the ones that open this fund, or -1 when it is not one of them. */
export const placeOf = ({ publicKey }: QuantumKey, { keys }: Pick<Fund, 'keys'>) =>
  keys.findIndex((key) => key.length === publicKey.length && key.every((byte, i) => byte === publicKey[i]));
