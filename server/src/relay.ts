import { Address, Operation, inspectAuthEntry, xdr } from '@stellar/stellar-sdk';
import { TiptoeError, WORLDS } from '@tiptoe/sdk/internal';
import type { ServerAccount } from './account.ts';

/** The calls a parent makes. Givers pay their own way, and the agent pays from its own account. */
const PARENT_CALLS = new Set(['create_fund', 'set_plan', 'set_agent', 'withdraw']);

const refuse = () => new TiptoeError('unknown', 'This server only passes on signed Tiptoe calls.');

/**
 * Checks that this is one parent call to one of our vaults, with exactly one approval, for exactly
 * that call. The vault does the real checking; this only stops people spending our fees
 * on something else.
 */
export function parentOperation(callXdr: string, authXdr: string): xdr.Operation {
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
    !WORLDS.some(({ vault }) => vault === Address.fromScAddress(call.contractAddress).toString()) ||
    !PARENT_CALLS.has(String(call.functionName)) ||
    credentialType !== 'addressV2' ||
    !address?.startsWith('C') ||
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

export async function relay(account: ServerAccount, callXdr: string, authXdr: string) {
  const { txHash } = await account.send(parentOperation(callXdr, authXdr));
  return { txHash };
}
