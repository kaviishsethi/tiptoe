/**
 * Puts a fresh set of contracts on testnet and records their addresses in the SDK: one
 * world for real funds and two for demo funds, all running the same vault code.
 * The deployer gets no powers over them, so its key is made here and thrown away.
 * One account does get a say: the poster, which writes the stock and bill prices no testnet
 * oracle carries. Its key is kept in .env for the server that will keep those prices going.
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import {
  Address,
  Contract,
  Keypair,
  Operation,
  SorobanDataBuilder,
  contract,
  hash,
  nativeToScVal,
  xdr,
} from '@stellar/stellar-sdk';
import {
  DEMO_YEAR,
  FIRST_YEAR,
  MAX_LEDGERS,
  RETURNS,
  SYMBOLS,
  contractAddress,
  read,
  server,
  submit,
} from '@tiptoe/sdk/internal';
import { ServerAccount } from '../src/account.ts';
import { POSTER, kept } from '../src/env.ts';
import { Poster } from '../src/poster.ts';

/** Reflector's testnet exchange rate feed, from developers.stellar.org/docs/data/oracles. */
const REFLECTOR_FX = 'CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W';

/** Chainlink's testnet proxy for all its data feeds, from the same page. */
const CHAINLINK_FEEDS = 'CBUF6IADAWPWIDWRTHJNINKXHG2UTIQ6TU2F2HRAXWAI7OT3KJPKK6O4';

/** Millionths taken from each trade. See contracts/market. */
const SPREADS = { fair: 1_000, costly: 9_000, unfair: 50_000 };

/** Rent for all that code: up to 2,000 test XLM of the 10,000 a new account gets. */
const RENT_LIMIT = 20_000_000_000;

const INVESTED = [SYMBOLS.stocks, SYMBOLS.bills, SYMBOLS.gold];

/** A token's name on chain says it is a test one, whatever asset its symbol is borrowed from. */
const testName = (symbol: string) => `Tiptoe Test ${symbol}`;

/** The real world's prices are live. Each demo world replays history,
 * and the two are half a replay apart so that one is always far from starting over. */
const WORLDS = [
  { id: '', label: '' },
  { id: 'a', label: ' (demo A)', phase: 0 },
  { id: 'b', label: ' (demo B)', phase: (RETURNS.length * DEMO_YEAR) / 2 },
];

const root = new URL('../../', import.meta.url).pathname;
const wasmPath = (name: string) => `${root}target/wasm32v1-none/release/tiptoe_${name}.wasm`;
const wasm = (name: string) => readFileSync(wasmPath(name));

const deployer = Keypair.random();
const send = (operation: xdr.Operation, options?: Parameters<typeof submit>[3]) =>
  submit(deployer.publicKey(), operation, async (tx) => tx.sign(deployer), options);

async function upload(name: string) {
  await send(Operation.uploadContractWasm({ wasm: wasm(name) }));
  console.log('code', name);
  return hash(wasm(name));
}

async function create(wasmHash: Uint8Array, constructorArgs: xdr.ScVal[], salt = randomBytes(32)) {
  const address = Address.fromString(deployer.publicKey());
  const { txHash } = await send(Operation.createCustomContract({ address, wasmHash, salt, constructorArgs }));
  const id = contractAddress(address, salt);
  console.log(id, txHash);
  return id;
}

const text = (value: string) => nativeToScVal(value);
const address = (value: string) => new Address(value).toScVal();
const list = (values: string[]) => xdr.ScVal.scvVec(values.map(address));

execFileSync('stellar', ['contract', 'build', '--locked'], { cwd: root, stdio: 'inherit' });
await server.fundAddress(deployer.publicKey());
const poster = new ServerAccount(kept(POSTER, () => Keypair.random().secret()));
await server.getAccount(poster.address).catch(() => server.fundAddress(poster.address));

const names = ['parent', 'token', 'prices', 'replay', 'market', 'vault', 'burglar'] as const;
const code = {} as Record<(typeof names)[number], Uint8Array>;
for (const name of names) code[name] = await upload(name);

// A token must name the markets that may mint it, and a market the tokens it trades, so
// the market addresses are worked out before either exists.
const salts = WORLDS.map(() => Object.keys(SPREADS).map(() => randomBytes(32)));
const planned = salts.map((world) =>
  world.map((salt) => contractAddress(Address.fromString(deployer.publicKey()), salt)),
);

// A test dollar is a dollar everywhere, so every world shares one.
const cash = await create(code.token, [text(testName(SYMBOLS.cash)), text(SYMBOLS.cash), list(planned.flat())]);
const burglar = await create(code.burglar, []);

const vaultSpec = contract.Spec.fromWasm(wasm('vault'));
const replaySpec = contract.Spec.fromWasm(wasm('replay'));
const returns = RETURNS.map(([stocks, bills, gold]) => ({ stocks, bills, gold }));

const worlds = [];
for (const [index, { id, label, phase }] of WORLDS.entries()) {
  const invested: string[] = [];
  for (const symbol of INVESTED) {
    invested.push(await create(code.token, [text(testName(symbol) + label), text(symbol), list(planned[index]!)]));
  }
  const tokens = [cash, ...invested];
  const prices =
    phase === undefined
      ? await create(code.prices, [address(REFLECTOR_FX), address(CHAINLINK_FEEDS), address(poster.address)])
      : await create(
          code.replay,
          replaySpec.funcArgsToScVals('__constructor', { first_year: FIRST_YEAR, phase, returns }),
        );
  if (phase === undefined) {
    // The first round, so the new contract has every price from the start.
    await new Poster(poster, prices).tick();
  } else {
    // The feed must hold exactly the rows the estimates use.
    const stored: typeof returns = replaySpec.funcResToNative('returns', await read(prices, 'returns'));
    const rows = stored.map(({ stocks, bills, gold }) => [stocks, bills, gold]);
    if (JSON.stringify(rows) !== JSON.stringify(RETURNS)) throw new Error('The replay holds different returns.');
  }

  const markets: Record<string, string> = {};
  for (const [at, [name, spread]] of Object.entries(SPREADS).entries()) {
    const args = [address(prices), list(tokens), nativeToScVal(spread, { type: 'u32' })];
    markets[name] = await create(code.market, args, salts[index]![at]);
  }
  const setup = { parent_wasm: code.parent, prices, markets: Object.values(markets), tokens };
  const vault = await create(code.vault, vaultSpec.funcArgsToScVals('__constructor', { setup }));

  // Keeps the contracts live for about 180 days, the longest Stellar allows. After that
  // they are archived, and the next transaction to use one pays to restore it.
  await keepLive([vault, prices, ...Object.values(markets), ...invested].map((id) => new Contract(id).getFootprint()));
  const [stocks, bills, gold] = invested;
  worlds.push({
    id,
    vault,
    prices,
    markets,
    tokens: { cash, stocks, bills, gold },
    ...(phase !== undefined && { phase }),
  });
}
await keepLive([
  ...Object.values(code).map((wasmHash) =>
    xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({ hash: wasmHash })),
  ),
  ...[cash, burglar].map((id) => new Contract(id).getFootprint()),
]);

function keepLive(entries: xdr.LedgerKey[]) {
  return send(Operation.extendFootprintTtl({ extendTo: MAX_LEDGERS }), {
    resources: new SorobanDataBuilder().setReadOnly(entries).build(),
    maxFee: RENT_LIMIT,
  });
}

const hex = (wasmHash: Uint8Array) => Buffer.from(wasmHash).toString('hex');
const deployments = {
  cash,
  burglar,
  worlds,
  /** sha256 of each contract's code, to compare with a local build. */
  code: Object.fromEntries(names.map((name) => [name, hex(code[name])])),
};
copyFileSync(wasmPath('parent'), `${root}contracts/vault/tests/parent.wasm`);
writeFileSync(
  `${root}packages/sdk/src/deployments.ts`,
  `/** Written by \`npm run deploy\`. Every contract is on Stellar testnet. */
export const deployments = ${JSON.stringify(deployments, null, 2)} as const;
`,
);
writeFileSync(
  `${root}packages/sdk/src/vault-spec.ts`,
  `/** The vault's interface, read from its wasm by \`npm run deploy\`. */
export const vaultSpec = ${JSON.stringify(
    vaultSpec.entries.map((entry) => entry.toXdr('base64')),
    null,
    2,
  )};
`,
);
console.log('\nDeployed on Stellar testnet', deployments);
console.log('\nNext: npm run setup');
