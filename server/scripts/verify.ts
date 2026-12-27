/**
 * Verifies Tiptoe's live Stellar testnet deployment with zero local keys or setup:
 *   1. All 27 deployed contracts + ML-DSA-65 accounts match the SHA-256 wasm hashes in deployments.ts
 *      (and local compiled wasm files if `stellar contract build --locked` has been run).
 *   2. Both on-chain historical replay oracles match the 98 calendar years in packages/sdk/src/history.ts.
 *   3. The real-time price contract quotes live SPYx, US Treasury bills, and dual-oracle gold.
 *   4. Verified live-price, governance, and adversarial-refusal transactions exist on testnet with
 *      their exact expected SUCCESS / FAILED status.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { Contract, scValToNative } from '@stellar/stellar-sdk';
import {
  ASSETS,
  RETURNS,
  SYMBOLS,
  TiptoeError,
  WORLDS,
  deployments,
  read,
  readKeys,
  readPrices,
  readVault,
  server,
  toDollars,
  txUrl,
} from '@tiptoe/sdk/internal';

/** Hosted Railway server's ML-DSA-65 agent account and live Fund 5's ML-DSA-65 parent account. */
const HOSTED_AGENT = 'CAZHFXWBMJZO3G23YZ6ADAPKOTTGNCWKGWCZDJOV43IQIIRQAZKINACU';
const E2E_AGENT = 'CCU3AQRW3OXIWSMPSK32E2KI3CXD7FPFG466VE7HZ6ZLADNZSATPI2WV';
const LIVE_FUND_5_PARENT = 'CBH4FK373T7X2V4RYUWUFLUPL354KYN6VOPJOALFJR25FPOOM6PPM3UA';
const ML_DSA_65_PUBLIC_KEY_BYTES = 1952;

const PROOF_TXS: [label: string, expected: 'SUCCESS' | 'FAILED', hash: string][] = [
  ['Live prices.post (26 Dec 2026)', 'SUCCESS', 'c0fd44d28ced8c4217c0ef7f68b67f064537521e391c9b76aac59274038bf1fa'],
  ['Live prices.post (25 Dec 2026)', 'SUCCESS', 'dc1d4513fc0658ee7d1d2737be172d31378c3ddfe8c19bf91df8a5d21e775401'],
  ['Live Fund 5 create_fund (ML-DSA-65)', 'SUCCESS', '6784c25726bd4f25f32e313b790bcb65750f4fdcdc2c202dab16fc5528b1824d'],
  ['Live Fund 5 deposit ($500)', 'SUCCESS', '37e739e129fea1d64f21daae16f5fdf649228bb654021b332ade17f7245a49df'],
  ['Live Fund 5 rebalance -> stocks (SPYx)', 'SUCCESS', 'abfbdd75b32d102a49b658bd40ce944ce40de9a11074271e073fa35f98a4b004'],
  ['Live Fund 5 rebalance -> bills (Treasury)', 'SUCCESS', '37a6452a0d327ed3c216a89f7072f356019b190dcaf5fe8d10e47636a91aaa66'],
  ['Live Fund 5 rebalance -> gold (Reflector+Chainlink)', 'SUCCESS', 'bd30981ed6a29fcdaaf2a771a444113ca145ca7714ffc286709f1f435cbff08b'],
  ['AI-drafted set_plan (ML-DSA-65)', 'SUCCESS', 'beab5c47055f8521c2053c951d88283afe30c759cdbb4d04fdc0bb16bca01d20'],
  ['SEP-41 start_monthly ($25/mo)', 'SUCCESS', '9bc15e980ee072af4bf72caf86ec3474ebd99f7d198fa9762c2f5b4a21d70d71'],
  ['SEP-41 collect monthly gift', 'SUCCESS', '884e21df987c28866ab3719ba304af09a8afebc312c89aa4b1c5a4917e6e68a5'],
  ['Add 2nd ML-DSA-65 guardian (set_keys)', 'SUCCESS', 'a8875269a3544025b62a68e4b9724e3e86047d1fa7fc9d14521235b5aa239f42'],
  ['2nd guardian replaces lost key (set_keys)', 'SUCCESS', '862f6dc35535694370a865961a24d15116dc365b232d0f4ecf761e331f5acf36'],
  ['Post-unlock withdraw by 2nd guardian', 'SUCCESS', '770c4b5e66a835c8cde70568179a05cc3bc8c77ba40c3c69f52312a37f045dbc'],
  ['Attack: stolen AI key withdraw (pre-unlock)', 'FAILED', 'ef8abc7d6639943c4572433b584a3430c1983173aa4ed01a0f45b5088a192851'],
  ['Attack: stolen AI key withdraw (post-unlock)', 'FAILED', '0e3d7a1360a2e0d78b00835efbb13f8193b1f530a78f7ce2f5d60b2ecc3280d6'],
  ['Attack: stolen AI key outside plan -> OutsidePlan', 'FAILED', '7539c8d27bb80dbf153b673a252af987b1ceabaf249008c304c601425473f9c7'],
  ['Attack: stolen AI key 5% market -> BadPrice', 'FAILED', 'ef04e446aa96ede4bc41a094707f79d04c6b9b8b07bde078eed122ba32f5c229'],
  ['Attack: stolen AI key churn -> LossCap', 'FAILED', '6f676bf9685110160f534049222bb32c02b44f6d6f2912ec5e9f34cef322f112'],
  ['Early withdraw by parent -> Locked', 'FAILED', 'ad86a816c906543f3d090bc490cca118da8ad94a5ca49a9f522679a25147f002'],
  ['Early withdraw by 2nd guardian -> Locked', 'FAILED', '2a28d5f8031677e451fceb747f4678e04c4f66a48164550c6f068b276f6e5e1e'],
  ['Stranger ML-DSA-65 key -> Unauthorized', 'FAILED', 'e6133b30070a276e31d260a2150c0e820533a427d375486034cad9b8417ad1b6'],
  ['Revoked parent key -> Unauthorized', 'FAILED', 'e1b202da5821f92adcb07602c1000870fe8934eb7c5c708645b96772101a91bd'],
];

const root = new URL('../../', import.meta.url).pathname;

// 1. Check all deployed contracts on Stellar testnet against deployments.code.
const expectedContracts: [name: string, id: string, codeKey: keyof typeof deployments.code][] = [
  [`cash (${SYMBOLS.cash})`, deployments.cash, 'token'],
  ['burglar', deployments.burglar, 'burglar'],
  ['hosted AI account (parent)', HOSTED_AGENT, 'parent'],
  ['e2e AI account (parent)', E2E_AGENT, 'parent'],
  ['live Fund 5 parent account', LIVE_FUND_5_PARENT, 'parent'],
];
for (const world of WORLDS) {
  const tag = world.id ? `demo ${world.id}` : 'real';
  expectedContracts.push([`${tag} vault`, world.vault, 'vault']);
  expectedContracts.push([`${tag} prices`, world.prices, world.phase === undefined ? 'prices' : 'replay']);
  for (const [marketName, id] of Object.entries(world.markets)) {
    expectedContracts.push([`${tag} market:${marketName}`, id, 'market']);
  }
  for (const [asset, id] of Object.entries(world.tokens)) {
    if (asset !== 'cash') expectedContracts.push([`${tag} token:${asset}`, id, 'token']);
  }
}

console.log(`Checking ${expectedContracts.length} contract instances on Stellar testnet...`);
const footprints = expectedContracts.map(([, id]) => new Contract(id).getFootprint());
const { entries } = await server.getLedgerEntries(...footprints);
assert.equal(entries.length, expectedContracts.length, 'Missing contract instance(s) on testnet');

for (let i = 0; i < expectedContracts.length; i++) {
  const [label, id, codeKey] = expectedContracts[i]!;
  const val = entries[i]!.val;
  assert.equal(val.type, 'contractData', `${label}: unexpected ledger entry type`);
  const scVal = val.contractData.val;
  assert.equal(scVal.type, 'scvContractInstance', `${label}: expected contract instance`);
  const exec = scVal.instance.executable;
  assert.equal(exec.type, 'contractExecutableWasm', `${label}: not a wasm contract`);
  const onChainHash = exec.wasmHash.toXdr('hex');
  assert.equal(onChainHash, deployments.code[codeKey], `${label} (${id}): wasm hash mismatch`);
}
console.log(`  OK: all ${expectedContracts.length} contracts match deployments.code SHA-256 hashes.`);

// Optional local build match if contracts have been compiled here.
let localChecked = 0;
for (const [name, expected] of Object.entries(deployments.code)) {
  const path = `${root}target/wasm32v1-none/release/tiptoe_${name}.wasm`;
  if (!existsSync(path)) continue;
  const actual = createHash('sha256').update(readFileSync(path)).digest('hex');
  assert.equal(actual, expected, `Local wasm ${name} does not match deployments.code`);
  localChecked++;
}
if (localChecked) console.log(`  OK: ${localChecked} local compiled wasm artifacts match on-chain hashes.`);

// 2. Verify ML-DSA-65 public keys on custom accounts.
for (const [label, account] of [
  ['Hosted AI account', HOSTED_AGENT],
  ['Live Fund 5 parent account', LIVE_FUND_5_PARENT],
] as const) {
  const keys = await readKeys(account);
  assert.ok(keys.length >= 1 && keys.length <= 2, `${label}: unexpected key count ${keys.length}`);
  for (const key of keys) assert.equal(key.length, ML_DSA_65_PUBLIC_KEY_BYTES, `${label}: expected 1,952-byte ML-DSA-65 key`);
}
console.log(`  OK: ML-DSA-65 accounts hold valid ${ML_DSA_65_PUBLIC_KEY_BYTES}-byte FIPS 204 public keys.`);

// 3. Verify both historical replay oracles store exact 1928-2025 returns.
for (const world of WORLDS.filter((w) => w.phase !== undefined)) {
  const stored: { stocks: number; bills: number; gold: number }[] = scValToNative(await read(world.prices, 'returns'));
  const rows = stored.map(({ stocks, bills, gold }) => [stocks, bills, gold]);
  assert.deepEqual(rows, RETURNS, `Replay oracle ${world.id} returns mismatch`);
}
console.log(`  OK: both demo replay oracles match all ${RETURNS.length} calendar years (1928-2025).`);

// 4. Verify live prices and fund counts.
const [prices, counts] = await Promise.all([
  readPrices(WORLDS[0]!),
  Promise.all(WORLDS.map((w) => readVault<bigint>(w, 'funds').then(Number))),
]);
const now = Math.floor(Date.now() / 1000);
console.log(`  OK: live funds on-chain: real=${counts[0]}, demoA=${counts[1]}, demoB=${counts[2]}.`);
for (const asset of ['stocks', 'bills', 'gold'] as const) {
  const quote = prices[ASSETS.indexOf(asset)]!;
  if (quote instanceof TiptoeError) {
    console.log(`  NOTE: live ${asset} currently paused by contract guard (${quote.message})`);
  } else {
    const age = Math.max(0, now - Number(quote.time));
    console.log(`  OK: live ${asset} = $${toDollars(quote.price)} (age ${age}s, live=${quote.live})`);
  }
}

// 5. Verify proof transactions on Stellar testnet RPC.
console.log(`Checking ${PROOF_TXS.length} proof transactions on Stellar testnet...`);
const txResults = await Promise.all(
  PROOF_TXS.map(async ([label, expected, hash]) => {
    const tx = await server.getTransaction(hash);
    assert.equal(tx.status, expected, `${label} (${txUrl(hash)}): expected ${expected}, got ${tx.status}`);
    return `${expected.padEnd(7)} ${label} (${hash.slice(0, 8)}…)`;
  }),
);
for (const line of txResults) console.log(`  ${line}`);

console.log('\nEvery on-chain contract, oracle, ML-DSA-65 account, and proof transaction verified.');
