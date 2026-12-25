import { Address, Operation, inspectAuthEntry, xdr } from '@stellar/stellar-sdk';
import { TiptoeError, WORLDS } from '@tiptoe/sdk/internal';
import type { ServerAccount } from './account.ts';

/** The calls a parent makes. Givers pay their own way, and the agent pays from its own account. */
const PARENT_CALLS = new Set(['create_fund', 'set_plan', 'set_agent', 'withdraw']);

const refuse = () => new TiptoeError('unknown', 'This server only passes on signed Tiptoe calls.');

/**
 * Checks that this is one parent call to one of our vaults, with exactly one approval, for exactly
 * that call. The contracts do the real checking; this only stops people spending our fees
 * on something else.
 */
export const parentOperation = (callXdr: string, authXdr: string) =>
  operation(
    callXdr,
    authXdr,
    (contract, method) => WORLDS.some(({ vault }) => vault === contract) && PARENT_CALLS.has(method),
  );

/** The same for a change of keys, which a fund's owner makes to itself. `owner` must come from one
 * of our vaults: that is what makes it a Tiptoe account and not any contract with this function. */
export const keysOperation = (owner: string, callXdr: string, authXdr: string) =>
  operation(
    callXdr,
    authXdr,
    (contract, method, signer) => contract === owner && method === 'set_keys' && signer === owner,
  );

function operation(
  callXdr: string,
  authXdr: string,
  allowed: (contract: string, method: string, signer: string) => boolean,
): xdr.Operation {
  let call: xdr.InvokeContractArgs;
  let auth: xdr.SorobanAuthorizationEntry;
  try {
    call = xdr.InvokeContractArgs.fromXdr(callXdr, 'base64');
    auth = xdr.SorobanAuthorizationEntry.fromXdr(authXdr, 'base64');
  } catch {
    throw refuse();
  }
  const { address, invocation, credentialType } = inspectAuthEntry(auth);
  const approved = xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(call);
  if (
    credentialType !== 'addressV2' ||
    !address?.startsWith('C') ||
    !allowed(Address.fromScAddress(call.contractAddress).toString(), String(call.functionName), address) ||
    invocation.subInvocations.length > 0 ||
    invocation.function.toXdr('base64') !== approved.toXdr('base64')
  ) {
    throw refuse();
  }
  return Operation.invokeHostFunction({
    func: xdr.HostFunction.hostFunctionTypeInvokeContract(call),
    auth: [auth],
  });
}

export async function relay(account: ServerAccount, operation: xdr.Operation) {
  const { txHash } = await account.send(operation);
  return { txHash };
}
