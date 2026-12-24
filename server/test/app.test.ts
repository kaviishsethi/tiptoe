import { Keypair } from '@stellar/stellar-sdk';
import { createParentKey } from '@tiptoe/sdk';
import { WORLDS, approve, parentAddress, server, vaultCall } from '@tiptoe/sdk/internal';
import { beforeAll, expect, test, vi } from 'vitest';
import { ServerAccount } from '../src/account.ts';
import { Agent } from '../src/agent.ts';
import { createApp } from '../src/app.ts';
import { earlyApproval } from '../src/attack.ts';
import { parentOperation } from '../src/relay.ts';

const account = () => new ServerAccount(Keypair.random().secret());
const app = () => createApp({ agent: new Agent(account()), relayer: account(), ai: null, history: { read: () => [] } });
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

test('only the web app’s own origin may read answers', async () => {
  const origin = async (from: string) =>
    (await app().request('/api/agent', { headers: { origin: from } })).headers.get('access-control-allow-origin');
  expect(await origin('http://localhost:5173')).toBe('http://localhost:5173');
  expect(await origin('https://example.com')).not.toBe('https://example.com');
});

const key = createParentKey(new Uint8Array(32));
const [real, demo] = WORLDS;
const to = Keypair.random().publicKey();
const signed = async (method: string, args: object, world = real!) =>
  (await approve(key, parentAddress(world, key.publicKey), world, method, args)).toXdr('base64');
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
  const stranger = createParentKey(new Uint8Array(32).fill(9));
  const forged = (await approve(stranger, parent, demo!, 'withdraw', withdraw)).toXdr('base64');
  expect(() => ask({}, forged)).not.toThrow();

  expect(() => ask({ demo: false })).toThrow('demo funds');
  expect(() => ask({}, approval, 980)).toThrow('about to open');
  expect(() => ask({ parent: demo!.vault })).toThrow('different fund');
  expect(() => earlyApproval(state, { world: demo!, fund: 2n }, to, approval, 900)).toThrow('only passes on');
  expect(() => earlyApproval(state, place, 'nowhere', approval, 900)).toThrow('not a Stellar address');
});
