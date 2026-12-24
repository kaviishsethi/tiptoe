import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { Keypair, Networks, TransactionBuilder } from '@stellar/stellar-sdk';
import type { Giver, ParentKey } from './types.ts';

/** Must match CONTEXT in contracts/parent: a signature made for anything else does not verify there. */
const CONTEXT = new TextEncoder().encode('tiptoe-v1');

/** Derives the parent's ML-DSA-65 key from a 32-byte seed. The seed stays inside this closure. */
export function createParentKey(seed: Uint8Array): ParentKey {
  if (seed.length !== 32) throw new Error('The recovery seed must be 32 bytes.');
  const { publicKey, secretKey } = ml_dsa65.keygen(seed);
  return {
    publicKey,
    sign: async (message) => ml_dsa65.sign(message, secretKey, { context: CONTEXT }),
  };
}

/** A throwaway testnet account held in the browser, for people without a Stellar wallet. */
export function createBurnerGiver(secret?: string): Giver & { secret: string } {
  const pair = secret ? Keypair.fromSecret(secret) : Keypair.random();
  return {
    address: pair.publicKey(),
    secret: pair.secret(),
    async signTransaction(xdr) {
      const tx = TransactionBuilder.fromXDR(xdr, Networks.TESTNET);
      tx.sign(pair);
      return tx.toXDR();
    },
  };
}
