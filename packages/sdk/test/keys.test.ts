import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { Keypair } from '@stellar/stellar-sdk';
import { expect, test } from 'vitest';
import { createBurnerGiver, createParentKey, ownsFund, type Fund } from '../src/index.ts';
import { WORLDS, parentAddress } from '../src/internal.ts';

const seed = new Uint8Array(32).fill(7);
const message = new TextEncoder().encode('payload');

test('the same seed always gives the same key', () => {
  expect(createParentKey(seed).publicKey).toEqual(createParentKey(seed).publicKey);
  expect(createParentKey(seed).publicKey).toHaveLength(1952);
  expect(() => createParentKey(new Uint8Array(31))).toThrow('32 bytes');
});

test('a signature only verifies as one made for Tiptoe', async () => {
  const key = createParentKey(seed);
  const signature = await key.sign(message);
  const context = new TextEncoder().encode('tiptoe-v1');
  expect(ml_dsa65.verify(signature, message, key.publicKey, { context })).toBe(true);
  expect(ml_dsa65.verify(signature, message, key.publicKey)).toBe(false);
});

test('a key knows its own fund', () => {
  const key = createParentKey(seed);
  const [real, demo] = WORLDS;
  const fund = { id: '7', parentAccount: parentAddress(real!, key.publicKey) } as Fund;
  expect(ownsFund(key, fund)).toBe(true);
  expect(ownsFund(createParentKey(new Uint8Array(32)), fund)).toBe(false);
  // Each vault makes its own account for a key, so the same key is another owner elsewhere.
  expect(ownsFund(key, { ...fund, id: `${demo!.id}7` })).toBe(false);
});

test('a burner giver comes back from its secret', () => {
  const secret = Keypair.random().secret();
  expect(createBurnerGiver(secret)).toMatchObject({ secret, address: Keypair.fromSecret(secret).publicKey() });
});
