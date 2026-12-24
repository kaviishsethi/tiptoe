/** Reads the vault, builds calls to it, and signs them with the parent's key. */
import { Address, Operation, authorizeInvocation, contract, hash, scValToNative, xdr } from '@stellar/stellar-sdk';
import { PASSPHRASE, contractAddress, read, server } from './chain.ts';
import { deployments } from './deployments.ts';
import type { ChainPlan } from './plan.ts';
import type { Asset, Fund, ParentKey } from './types.ts';
import { vaultSpec } from './vault-spec.ts';

const spec = new contract.Spec(vaultSpec);

/** In the contract's `Asset` order: the position is the number it uses. */
export const ASSETS = ['cash', 'stocks', 'bills', 'gold'] as const satisfies Asset[];

/** Seconds in a fund year, as in contracts/vault/src/fund.rs. */
export const YEAR = 31_557_600;
export const DEMO_YEAR = 60;

/** How long a parent's signature stays good: 60 ledgers, about 5 minutes. */
const SIGNATURE_LEDGERS = 60;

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

export const vaultCall = (method: string, args: object) =>
  new xdr.InvokeContractArgs({
    contractAddress: Address.fromString(deployments.vault).toScAddress(),
    functionName: method,
    args: spec.funcArgsToScVals(method, args),
  });

export const vaultOperation = (
  method: string,
  args: object,
  auth?: xdr.SorobanAuthorizationEntry[],
) =>
  Operation.invokeHostFunction({
    func: xdr.HostFunction.hostFunctionTypeInvokeContract(vaultCall(method, args)),
    auth,
  });

/** What the vault returned, as plain values. Calls that can fail wrap theirs in a Result. */
export function vaultResult<T>(method: string, value: xdr.ScVal): T {
  const result = spec.funcResToNative(method, value);
  return result instanceof contract.Ok ? result.unwrap() : result;
}

export async function readVault<T>(method: string, args: object = {}): Promise<T> {
  const params = spec.funcArgsToScVals(method, args);
  return vaultResult(method, await read(deployments.vault, method, ...params));
}

export const readFund = (fund: bigint) => readVault<ChainFund>('fund', { fund });

/** Every asset's price, in `ASSETS` order. */
export const readPrices = () =>
  Promise.all(
    ASSETS.map(async (_, asset): Promise<Quote> =>
      scValToNative(await read(deployments.prices, 'quote', xdr.ScVal.scvU32(asset))),
    ),
  );

/** The vault creates each parent account at an address fixed by its first public key. */
export const parentAddress = (publicKey: Uint8Array) =>
  contractAddress(Address.fromString(deployments.vault), hash(publicKey));

/**
 * Signs one exact vault call with the parent's key. What gets signed is built here, from
 * the caller's own arguments, and never taken from a server.
 */
export async function approve(key: ParentKey, account: string, method: string, args: object) {
  const { sequence } = await server.getLatestLedger();
  return authorizeInvocation({
    publicKey: account,
    networkPassphrase: PASSPHRASE,
    validUntilLedgerSeq: sequence + SIGNATURE_LEDGERS,
    invocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        vaultCall(method, args),
      ),
      subInvocations: [],
    }),
    signer: async (_preimage, payload) => ({
      signatureScVal: xdr.ScVal.scvBytes(await key.sign(payload)),
    }),
  });
}

/** Whether this key opens this fund, so mistyped recovery words are caught straight away. */
export const ownsFund = (key: ParentKey, fund: Fund) => parentAddress(key.publicKey) === fund.parentAccount;
