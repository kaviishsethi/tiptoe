/** Builds calls to the vault, and the parent's approval of them. */
import {
  Address,
  Operation,
  authorizeInvocation,
  contract,
  hash,
  xdr,
} from '@stellar/stellar-sdk';
import { PASSPHRASE, contractAddress, read, server } from './chain.ts';
import { deployments } from './deployments.ts';
import type { ParentKey } from './types.ts';
import { vaultSpec } from './vault-spec.ts';

const spec = new contract.Spec(vaultSpec);

/** How long a parent's signature stays good, in 5-second ledgers: about 5 minutes. */
const SIGNATURE_LEDGERS = 60;

export const vaultCall = (method: string, args: object) =>
  new xdr.InvokeContractArgs({
    contractAddress: Address.fromString(deployments.vault).toScAddress(),
    functionName: method,
    args: spec.funcArgsToScVals(method, args),
  });

export const vaultOperation = (method: string, args: object, auth?: xdr.SorobanAuthorizationEntry[]) =>
  Operation.invokeHostFunction({
    func: xdr.HostFunction.hostFunctionTypeInvokeContract(vaultCall(method, args)),
    auth,
  });

export async function readVault<T>(method: string, args: object): Promise<T> {
  const value = await read(deployments.vault, method, ...spec.funcArgsToScVals(method, args));
  return spec.funcResToNative(method, value).unwrap?.() ?? spec.funcResToNative(method, value);
}

/** The vault creates each parent account at an address fixed by its first public key. */
export const parentAddress = (publicKey: Uint8Array) =>
  contractAddress(Address.fromString(deployments.vault), hash(publicKey));

/**
 * Signs one exact vault call with the parent's key. What gets signed is built here,
 * from the same arguments, and never taken from a server.
 */
export async function approve(key: ParentKey, account: string, method: string, args: object) {
  const { sequence } = await server.getLatestLedger();
  const entry = await authorizeInvocation({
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
  return entry;
}
