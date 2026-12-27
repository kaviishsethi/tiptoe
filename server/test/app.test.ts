import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Keypair, xdr } from '@stellar/stellar-sdk';
import { createQuantumKey } from '@tiptoe/sdk';
import { WORLDS, approve, keysCall, parentAddress, server, vaultCall } from '@tiptoe/sdk/internal';
import { beforeAll, expect, test, vi } from 'vitest';
import { ServerAccount } from '../src/account.ts';
import { Agent } from '../src/agent.ts';
import { createApp } from '../src/app.ts';
import { earlyApproval } from '../src/attack.ts';
import { keysOperation, parentOperation } from '../src/relay.ts';

const account = () => new ServerAccount(Keypair.random().secret());
const agent = () => new Agent(account(), createQuantumKey(new Uint8Array(32).fill(5)));
const app = (site: string | null = null) =>
  createApp({ agent: agent(), relayer: account(), ai: null, history: { read: () => [] }, site });
const post = (to: ReturnType<typeof app>, path: string, body: string, type = 'application/json') =>
  to.request(path, { method: 'POST', headers: { 'content-type': type }, body });

const plan = JSON.stringify({ words: 'hello', childAge: 6, unlockAge: 18 });

test('drafts a plan', async () => {
  const response = await post(app(), '/api/plan', plan);
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ source: 'starter' });
});

test.each([
  ['another content type, which any web page could send', plan, 'text/plain'],
  ['broken JSON', '{"words":"SECRETWORD', undefined],
  ['an opening age in the past', JSON.stringify({ words: 'SECRETWORD', childAge: 18, unlockAge: 6 }), undefined],
  ['words of the wrong kind', JSON.stringify({ words: ['SECRETWORD'], childAge: 6, unlockAge: 18 }), undefined],
  ['far too much', JSON.stringify({ words: 'SECRETWORD'.repeat(10_000), childAge: 6, unlockAge: 18 }), undefined],
])('refuses %s without repeating it', async (_, body, type) => {
  const response = await post(app(), '/api/plan', body, type);
  expect(response.status).toBe(400);
  expect(await response.text()).not.toContain('SECRETWORD');
});

test('stops after ten plans a minute', async () => {
  const one = app();
  for (let i = 0; i < 10; i++) expect((await post(one, '/api/plan', plan)).status).toBe(200);
  const response = await post(one, '/api/plan', plan);
  expect(response.status).toBe(429);
  expect(await response.json()).toMatchObject({ code: 'rate-limited' });
});

test('limits each visitor separately so concurrent users do not block each other', async () => {
  const one = app();
  const fromIp = (ip: string) =>
    one.request('/api/plan', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: plan,
    });
  for (let i = 0; i < 10; i++) expect((await fromIp('203.0.113.1')).status).toBe(200);
  expect((await fromIp('203.0.113.1')).status).toBe(429);
  expect((await fromIp('203.0.113.2')).status).toBe(200);
});

test('status reports contracts, hashes and AI mode without failing when offline', async () => {
  const simulate = vi.spyOn(server, 'simulateTransaction').mockRejectedValue(new Error('offline'));
  try {
    const response = await app().request('/api/status');
    expect(response.status).toBe(200);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body).toMatchObject({
      service: 'tiptoe',
      network: 'Stellar Testnet (Protocol 30)',
      signatureScheme: 'ML-DSA-65 (FIPS 204 / CAP-0087)',
      ai: { active: false, model: null },
      contracts: { vault: WORLDS[0]!.vault, prices: WORLDS[0]!.prices },
      funds: null,
      livePrices: null,
    });
  } finally {
    simulate.mockRestore();
  }
});

test('no other site may read answers', async () => {
  const { headers } = await app().request('/api/agent', { headers: { origin: 'https://example.com' } });
  expect(headers.get('access-control-allow-origin')).toBeNull();
});

test('refuses a question for the guide without repeating it', async () => {
  const messages = [{ from: 'family', text: 'SECRETWORD'.repeat(50) }];
  const response = await post(app(), '/api/funds/a1/guide', JSON.stringify({ messages }));
  expect(response.status).toBe(400);
  expect(await response.text()).not.toContain('SECRETWORD');
});

test('serves the built web app on every screen’s address, and never in place of an API answer', async () => {
  const site = mkdtempSync(join(tmpdir(), 'tiptoe-'));
  writeFileSync(join(site, 'index.html'), 'THE APP');
  writeFileSync(join(site, 'icon.svg'), 'ICON');
  const text = async (path: string) => (await app(site).request(path)).text();
  for (const path of ['/', '/demo', '/fund/a12/plan']) expect(await text(path)).toBe('THE APP');
  expect(await text('/icon.svg')).toBe('ICON');
  expect(await text('/api/agent')).toContain('agent');
  for (const path of ['/api/nothing', '/assets/old.js', '/../package.json', '/%2e%2e/package.json']) {
    expect((await app(site).request(path)).status).toBe(404);
  }
  expect((await app().request('/demo')).status).toBe(404);
});

const key = createQuantumKey(new Uint8Array(32));
const [real, demo] = WORLDS;
const to = Keypair.random().publicKey();
const signed = async (method: string, args: object, world = real!) =>
  (await approve(key, parentAddress(world, key.publicKey), vaultCall(world, method, args))).toXdr('base64');
const call = (method: string, args: object, world = real!) => vaultCall(world, method, args).toXdr('base64');

beforeAll(() => {
  vi.spyOn(server, 'getLatestLedger').mockResolvedValue({ sequence: 1_000 } as never);
});

test('the relay passes on a parent’s signed call and nothing else', async () => {
  const withdraw = { fund: 1n, to };
  const approval = await signed('withdraw', withdraw);
  expect(() => parentOperation(call('withdraw', withdraw), approval)).not.toThrow();

  const refused = 'only passes on signed Tiptoe calls';
  // Signed for one fund, sent for another.
  expect(() => parentOperation(call('withdraw', { fund: 2n, to }), approval)).toThrow(refused);
  // A vault call that is not a parent's to make.
  // Signed for one world's vault, sent to another's.
  expect(() => parentOperation(call('withdraw', withdraw, demo), approval)).toThrow(refused);
  const there = await signed('withdraw', withdraw, demo);
  expect(() => parentOperation(call('withdraw', withdraw, demo), there)).not.toThrow();
  const trade = { fund: 1n, market: real!.markets.fair, sell: 0, buy: 1, amount: 1n, min_out: 0n };
  expect(() => parentOperation(call('rebalance', trade), approval)).toThrow(refused);
  const signedTrade = await signed('rebalance', trade);
  expect(() => parentOperation(call('rebalance', trade), signedTrade)).toThrow(refused);
  expect(() => parentOperation('AAAA', 'AAAA')).toThrow(refused);
});

test('the relay pays to change the keys of a fund’s own account and of no other', async () => {
  const owner = parentAddress(real!, key.publicKey);
  const elsewhere = parentAddress(demo!, key.publicKey);
  const change = keysCall(owner, [key.publicKey]);
  const [changeXdr, approval] = [change.toXdr('base64'), (await approve(key, owner, change)).toXdr('base64')];
  expect(() => keysOperation(owner, changeXdr, approval)).not.toThrow();

  const refused = 'only passes on signed Tiptoe calls';
  // An account that does not own the fund they named, even though it did sign.
  expect(() => keysOperation(elsewhere, changeXdr, approval)).toThrow(refused);
  // The owner’s account, approved by some other contract.
  const other = (await approve(key, elsewhere, change)).toXdr('base64');
  expect(() => keysOperation(owner, changeXdr, other)).toThrow(refused);
  // Signed for one set of keys, sent with another.
  const swapped = keysCall(owner, [new Uint8Array(1952)]).toXdr('base64');
  expect(() => keysOperation(owner, swapped, approval)).toThrow(refused);
  // Any other call, on the account or on the vault.
  const read = new xdr.InvokeContractArgs({ contractAddress: change.contractAddress, functionName: 'keys', args: [] });
  const signedRead = (await approve(key, owner, read)).toXdr('base64');
  expect(() => keysOperation(owner, read.toXdr('base64'), signedRead)).toThrow(refused);
  const withdraw = { fund: 1n, to };
  const signedWithdraw = await signed('withdraw', withdraw);
  expect(() => keysOperation(owner, call('withdraw', withdraw), signedWithdraw)).toThrow(refused);
  // The ordinary relay knows only the vaults.
  expect(() => parentOperation(changeXdr, approval)).toThrow(refused);
});

test('a change of keys is checked against the owner the vault names for that fund', async () => {
  const owner = parentAddress(demo!, key.publicKey);
  const change = keysCall(owner, [key.publicKey]);
  const auth = (await approve(key, owner, change)).toXdr('base64');
  const simulate = vi.spyOn(server, 'simulateTransaction');
  simulate.mockResolvedValue({ error: 'HostError: Error(Contract, #1)' } as never);
  // No such fund, so nothing says whose account this is.
  const response = await post(app(), '/api/funds/a9/keys', JSON.stringify({ call: change.toXdr('base64'), auth }));
  expect(response.status).toBe(404);
  expect(simulate).toHaveBeenCalledTimes(1);
  simulate.mockRestore();
});

test('the AI’s account is a new one whenever the account code is', () => {
  const { address, payer } = agent();
  expect(address).toMatch(/^C/);
  expect(new Agent(payer, createQuantumKey(new Uint8Array(32).fill(5))).address).toBe(address);
  // Not where the same payer and key alone would put it, which is where the older code runs.
  expect(address).not.toBe(
    parentAddress({ ...real!, vault: payer.address }, createQuantumKey(new Uint8Array(32).fill(5)).publicKey),
  );
});

test('an early ask is sent only for a demo fund that is still locked, approved in its parent’s name', async () => {
  const place = { world: demo!, fund: 1n };
  const withdraw = { fund: 1n, to };
  const parent = parentAddress(demo!, key.publicKey);
  const state = { demo: true, unlock: 1_000n, parent };
  const approval = await signed('withdraw', withdraw, demo);
  const ask = (changes: object = {}, approved = approval, at = 900) =>
    earlyApproval({ ...state, ...changes }, place, to, approved, at);

  expect(() => ask()).not.toThrow();
  // Anyone else's quantum-safe key may sign in the parent's name. The vault is what refuses it.
  const stranger = createQuantumKey(new Uint8Array(32).fill(9));
  const forged = (await approve(stranger, parent, vaultCall(demo!, 'withdraw', withdraw))).toXdr('base64');
  expect(() => ask({}, forged)).not.toThrow();

  expect(() => ask({ demo: false })).toThrow('demo funds');
  expect(() => ask({}, approval, 980)).toThrow('about to open');
  expect(() => ask({ parent: demo!.vault })).toThrow('different fund');
  expect(() => earlyApproval(state, { world: demo!, fund: 2n }, to, approval, 900)).toThrow('only passes on');
  expect(() => earlyApproval(state, place, 'nowhere', approval, 900)).toThrow('not a Stellar address');
});
