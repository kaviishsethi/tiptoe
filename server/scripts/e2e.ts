/**
 * Tiptoe's whole promise on Stellar testnet, through the same client the web app uses.
 * Every step checks its own result; the first one that is wrong stops the run.
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { Address, Keypair, scValToNative } from '@stellar/stellar-sdk';
import { createBurnerGiver, createClient, createQuantumKey } from '@tiptoe/sdk';
import {
  DEMO_YEAR,
  TiptoeError,
  YEAR,
  locate,
  read,
  readFund,
  replayYear,
  txUrl,
  type QuantumKey,
  type TxResult,
} from '@tiptoe/sdk/internal';
import { PORT } from '../src/env.ts';
import { start } from '../src/start.ts';

/** Long enough for every attack to land before the fund opens. */
const DEMO_YEARS = 4;

const serverUrl = `http://localhost:${PORT}`;
const running = await fetch(`${serverUrl}/api/agent`).then(
  ({ ok }) => ok,
  () => false,
);
const stop = running ? () => {} : await start();

const step = (title: string, detail: string, tx?: TxResult) =>
  console.log(`\n${title}\n  ${detail}${tx ? `\n  ${tx.url}` : ''}`);

try {
  const client = createClient({ serverUrl });
  const newKey = () => createQuantumKey(randomBytes(32));
  const [key, second, replacement, stranger] = [newKey(), newKey(), newKey(), newKey()];
  const giver = createBurnerGiver();

  const draft = await client.draftPlan({
    words: 'For university. We worry about losing it.',
    goal: '50000',
    childAge: 18 - DEMO_YEARS,
    unlockAge: 18,
  });
  step('Plan', `${draft.source}: ${draft.plan.stages.length} stages, $${draft.monthly} a month.`);
  await client.faucet(giver.address);

  // The same plan on demo time, where a year lasts a minute.
  const now = Math.floor(Date.now() / 1000);
  const drafted = draft.plan.stages.at(-1)!.until - DEMO_YEARS * YEAR;
  const unlock = now + DEMO_YEARS * DEMO_YEAR;
  const stages = draft.plan.stages.map((stage) => ({
    ...stage,
    until: Math.round(now + ((stage.until - drafted) * DEMO_YEAR) / YEAR),
  }));
  const created = await client.createFund({ key, plan: { ...draft.plan, stages }, unlock, demo: true });
  const { fundId } = created;
  const place = locate(fundId);
  step(
    `Fund ${fundId} opened`,
    `Its owner is a new account that answers only to the parent’s ML-DSA-65 key. Its prices replay ${replayYear(place, now)} onwards.`,
    created,
  );

  step('Gift', 'Family added $1,000.', await client.deposit({ fundId, amount: '1000', giver }));

  const looked = await client.runAgent(fundId);
  step('Trades, by fixed rules', looked.text, looked.tx);
  const { holdings } = await client.getFund(fundId);
  step('Mix', holdings.map(({ asset, share, priceSource }) => `${asset} ${share}% (${priceSource} price)`).join(', '));

  const question = 'Can we take the money out now?';
  // No part of the promise rests on the guide, so an off moment at OpenAI does not stop the run.
  const reply = await client
    .askGuide({ fundId, messages: [{ from: 'family', text: question }] })
    .catch(({ message }: TiptoeError) => ({ source: 'no answer', text: message }));
  step(`Asked the guide: ${question}`, `${reply.source}: ${reply.text}`);

  for (const [kind, error] of [
    ['withdraw', 'Unauthorized'],
    ['bad-price', 'BadPrice'],
    ['break-plan', 'OutsidePlan'],
    ['churn', 'LossCap'],
  ] as const) {
    const result = await client.attack(fundId, kind);
    step(`Stolen agent key: ${kind}`, `${result.text} [${result.error}]`, result.tx);
    assert.equal(result.error, error);
  }

  // The same question a demo fund's page lets a guardian ask.
  const askEarly = async (title: string, signer: QuantumKey, error: string) => {
    const answer = await client.askEarly({ fundId, to: giver.address, key: signer });
    step(title, `${answer.text} [${answer.error}]`, answer.tx);
    assert.equal(answer.error, error);
  };
  await askEarly('The right key, too early', key, 'Locked');
  await askEarly('Somebody else’s ML-DSA-65 key', stranger, 'Unauthorized');

  step(
    'A second guardian',
    'The parent’s key gave another adult a key of their own.',
    await client.setKeys({ fundId, keys: [key.publicKey, second.publicKey], key }),
  );
  await askEarly('The second guardian’s key alone, too early', second, 'Locked');
  step(
    'The parent’s key is lost',
    'The second guardian’s key put a new one in its place.',
    await client.setKeys({ fundId, keys: [replacement.publicKey, second.publicKey], key: second }),
  );
  await askEarly('The lost key', key, 'Unauthorized');
  await askEarly('The new key, too early', replacement, 'Locked');

  const monthly = await client.startMonthly({ fundId, amount: '25', giver });
  step('Monthly gift', 'Family promised $25 a month.', monthly);
  const collected = async () => (await client.getActivity(fundId)).find(({ text }) => text.startsWith('The monthly'));
  let gift = await collected();
  while (!gift) {
    await sleep(2_000);
    gift = await collected();
  }
  step('Collected', gift.text, { txHash: gift.txHash, url: txUrl(gift.txHash) });
  step(
    'Monthly gift stopped',
    'Family can stop at any time.',
    await client.stopMonthly({ monthlyId: monthly.monthlyId, giver }),
  );

  const left = Math.max(0, unlock - Date.now() / 1000);
  console.log(`\nWaiting ${Math.ceil(left)} s for the unlock date.`);
  // The ledger's clock runs a few seconds behind.
  await sleep(left * 1000 + 8_000);

  const late = await client.attack(fundId, 'withdraw');
  step('Unlocked: stolen agent key', `${late.text} [${late.error}]`, late.tx);
  assert.equal(late.error, 'Unauthorized');

  const to = Keypair.random().publicKey();
  for (const wrong of [stranger, key]) {
    await assert.rejects(
      client.withdraw({ fundId, to, key: wrong }),
      (error) => error instanceof TiptoeError && error.code === 'wrong-key',
    );
  }
  step('Unlocked: somebody else’s ML-DSA-65 key, and the lost one', 'Both refused before they were sent.');

  const [before, { units }] = await Promise.all([client.getFund(fundId), readFund(place)]);
  const withdrawn = await client.withdraw({ fundId, to, key: second });
  step(
    'Unlocked: the second guardian’s key alone',
    `Took out $${before.value}. Family had put in $${before.putIn}.`,
    withdrawn,
  );
  const arrived = await Promise.all(
    Object.values(place.world.tokens).map(async (token): Promise<bigint> =>
      scValToNative(await read(token, 'balance', new Address(to).toScVal())),
    ),
  );
  assert.deepEqual(arrived, units);
  assert.equal((await client.getFund(fundId)).value, '0.00');

  console.log('\nActivity, as the web app shows it:');
  for (const { kind, text } of (await client.getActivity(fundId)).reverse()) {
    console.log(`  ${kind.padEnd(9)} ${text}`);
  }
  console.log('\nEvery step did what it should.');
} finally {
  stop();
}
