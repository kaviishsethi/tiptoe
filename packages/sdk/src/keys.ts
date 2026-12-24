import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { Keypair, Networks, TransactionBuilder } from '@stellar/stellar-sdk';
import type { Giver, QuantumKey } from './types.ts';

/** Must match CONTEXT in contracts/parent: a signature made for anything else does not verify there. */
const CONTEXT = new TextEncoder().encode('tiptoe-v1');

/** Derives an ML-DSA-65 key, a parent's or the AI's, from a 32-byte seed. The seed stays inside this closure. */
export function createQuantumKey(seed: Uint8Array): QuantumKey {
  if (seed.length !== 32) throw new Error('The seed must be 32 bytes.');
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
