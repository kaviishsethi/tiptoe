/**
 * Puts a fresh set of contracts on testnet and records their addresses in the SDK.
 * The deployer gets no powers over them, so its key is made here and thrown away.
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
import { contractAddress, server, submit } from '@tiptoe/sdk/internal';

/** Reflector's testnet exchange rate feed, from developers.stellar.org/docs/data/oracles. */
const REFLECTOR_FX = 'CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W';

/** Millionths taken from each trade. See contracts/market. */
const SPREADS = { fair: 1_000, costly: 9_000, unfair: 50_000 };

/** The network's limit on how far ahead an entry can be paid for, less one. */
const MAX_LEDGERS = 3_110_399;

/** Rent for all that code: up to 2,000 test XLM of the 10,000 a new account gets. */
const RENT_LIMIT = 20_000_000_000;

const TOKENS = [
  ['Tiptoe Test Dollar', 'tUSD'],
  ['Tiptoe Test Stocks', 'tSTOCKS'],
  ['Tiptoe Test Bills', 'tBILLS'],
  ['Tiptoe Test Gold', 'tGOLD'],
];

const root = new URL('../../', import.meta.url).pathname;
const wasmPath = (name: string) => `${root}target/wasm32v1-none/release/tiptoe_${name}.wasm`;
const wasm = (name: string) => readFileSync(wasmPath(name));

const deployer = Keypair.random();
const send = (operation: xdr.Operation, options?: Parameters<typeof submit>[3]) =>
  submit(deployer.publicKey(), operation, async (tx) => tx.sign(deployer), options);

async function upload(name: string) {
  await send(Operation.uploadContractWasm({ wasm: wasm(name) }));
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

const parentWasm = await upload('parent');
const tokenWasm = await upload('token');
const pricesWasm = await upload('prices');
const marketWasm = await upload('market');
const vaultWasm = await upload('vault');
const burglarWasm = await upload('burglar');

// The tokens must name the markets that may mint them, and the markets the tokens they
// trade, so the market addresses are worked out before either exists.
const salts = { fair: randomBytes(32), costly: randomBytes(32), unfair: randomBytes(32) };
const planned = Object.values(salts).map((salt) =>
  contractAddress(Address.fromString(deployer.publicKey()), salt),
);

const tokens: string[] = [];
for (const [name, symbol] of TOKENS) {
  tokens.push(await create(tokenWasm, [text(name!), text(symbol!), list(planned)]));
}
const prices = await create(pricesWasm, [address(REFLECTOR_FX)]);

const markets: Record<string, string> = {};
for (const [name, spread] of Object.entries(SPREADS)) {
  const args = [address(prices), list(tokens), nativeToScVal(spread, { type: 'u32' })];
  markets[name] = await create(marketWasm, args, salts[name as keyof typeof salts]);
}

const spec = contract.Spec.fromWasm(wasm('vault'));
const setup = { parent_wasm: parentWasm, prices, markets: Object.values(markets), tokens };
const vault = await create(vaultWasm, spec.funcArgsToScVals('__constructor', { setup }));
const burglar = await create(burglarWasm, []);

// Keeps the shared code and contracts live for about 180 days, the longest Stellar allows.
// After that it is archived, and the next transaction to use it pays to restore it.
const code = [parentWasm, tokenWasm, pricesWasm, marketWasm, vaultWasm, burglarWasm].map((wasmHash) =>
  xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({ hash: wasmHash })),
);
const shared = [vault, prices, burglar, ...Object.values(markets), ...tokens].map((id) =>
  new Contract(id).getFootprint(),
);
await send(Operation.extendFootprintTtl({ extendTo: MAX_LEDGERS }), {
  resources: new SorobanDataBuilder().setReadOnly([...code, ...shared]).build(),
  maxFee: RENT_LIMIT,
});

const [cash, stocks, bills, gold] = tokens;
const hex = (wasmHash: Uint8Array) => Buffer.from(wasmHash).toString('hex');
const deployments = {
  vault,
  prices,
  burglar,
  markets,
  tokens: { cash, stocks, bills, gold },
  /** sha256 of each contract's code, to compare with a local build. */
  code: { vault: hex(vaultWasm), parent: hex(parentWasm), market: hex(marketWasm), prices: hex(pricesWasm), token: hex(tokenWasm), burglar: hex(burglarWasm) },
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
export const vaultSpec = ${JSON.stringify(spec.entries.map((entry) => entry.toXdr('base64')), null, 2)};
`,
);
console.log('\nDeployed on Stellar testnet', deployments);
