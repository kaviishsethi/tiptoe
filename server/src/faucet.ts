import { Address, Contract, StrKey } from '@stellar/stellar-sdk';
import { TiptoeError, WORLDS, server } from '@tiptoe/sdk/internal';
import type { ServerAccount } from './account.ts';

/** Creates the account on testnet if it is new, then gives it test dollars. */
export async function faucet(account: ServerAccount, address: string) {
  if (!StrKey.isValidEd25519PublicKey(address)) {
    throw new TiptoeError('unknown', 'That is not a Stellar account address.');
  }
  const exists = await server.getAccount(address).then(
    () => true,
    () => false,
  );
  if (!exists) await server.fundAddress(address);
  // Every world shares one test dollar, and any market may hand it out.
  await account.send(new Contract(WORLDS[0]!.markets.fair).call('faucet', new Address(address).toScVal()));
}
