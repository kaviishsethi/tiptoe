import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { Keypair, scValToNative, type xdr } from '@stellar/stellar-sdk';
import { expect, test, vi } from 'vitest';
import { createBurnerGiver, createQuantumKey, placeOf } from '../src/index.ts';
import { WORLDS, approve, keysCall, parentAddress, server } from '../src/internal.ts';

const seed = new Uint8Array(32).fill(7);
const message = new TextEncoder().encode('payload');

test('the same seed always gives the same key', () => {
  expect(createQuantumKey(seed).publicKey).toEqual(createQuantumKey(seed).publicKey);
  expect(createQuantumKey(seed).publicKey).toHaveLength(1952);
  expect(() => createQuantumKey(new Uint8Array(31))).toThrow('32 bytes');
});

test('a signature only verifies as one made for Tiptoe', async () => {
  const key = createQuantumKey(seed);
  const signature = await key.sign(message);
  const context = new TextEncoder().encode('tiptoe-v1');
  expect(ml_dsa65.verify(signature, message, key.publicKey, { context })).toBe(true);
  expect(ml_dsa65.verify(signature, message, key.publicKey)).toBe(false);
});

test('a key finds itself among a fund’s guardians, whichever place it has', () => {
  const [first, second, stranger] = [1, 2, 3].map((fill) => createQuantumKey(new Uint8Array(32).fill(fill)));
  const fund = { keys: [first!.publicKey, Uint8Array.from(second!.publicKey)] };
  expect([first!, second!, stranger!].map((key) => placeOf(key, fund))).toEqual([0, 1, -1]);
  // A key that was removed is no guardian any more, though the account is still at the address it gave.
  expect(placeOf(first!, { keys: [second!.publicKey] })).toBe(-1);
});

test('a signature says which key made it, and changing the keys names one or two', async () => {
  vi.spyOn(server, 'getLatestLedger').mockResolvedValue({ sequence: 1_000 } as never);
  const [key, other] = [createQuantumKey(seed), createQuantumKey(new Uint8Array(32))];
  const account = parentAddress(WORLDS[0]!, key.publicKey);
  const alone = keysCall(account, [key.publicKey]);
  const both = keysCall(account, [key.publicKey, other.publicKey]);
  expect(alone.args.map((arg) => arg.type)).toEqual(['scvBytes', 'scvVoid']);
  expect(both.args.map((arg) => arg.type)).toEqual(['scvBytes', 'scvBytes']);

  // The contract takes a struct, which has to be a map with its names in order.
  const { credentials } = await approve(other, account, both);
  const signature = (credentials.value as xdr.SorobanAddressCredentials).signature;
  const signed = scValToNative(signature) as Record<string, Uint8Array>;
  expect(Object.keys(signed)).toEqual(['public_key', 'signature']);
  expect([...signed.public_key!]).toEqual([...other.publicKey]);
  expect(signed.signature).toHaveLength(3309);
});

test('a burner giver comes back from its secret', () => {
  const secret = Keypair.random().secret();
  expect(createBurnerGiver(secret)).toMatchObject({ secret, address: Keypair.fromSecret(secret).publicKey() });
});
