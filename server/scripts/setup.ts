/** Makes and funds the server's testnet accounts, gives the AI its quantum-safe key, and writes it all to .env. */
import { randomBytes } from 'node:crypto';
import { appendFileSync, chmodSync, existsSync } from 'node:fs';
import { Address, Contract, Keypair, Operation, SorobanDataBuilder, hash, xdr } from '@stellar/stellar-sdk';
import { createQuantumKey } from '@tiptoe/sdk';
import { MAX_LEDGERS, deployments, read, server, submit } from '@tiptoe/sdk/internal';
import { ServerAccount } from '../src/account.ts';
import { Agent } from '../src/agent.ts';
import { ACCOUNTS, AGENT_SEED, ENV_FILE, loadEnv } from '../src/env.ts';

if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

/** What .env already has, or something new that is then kept there. */
function kept(name: string, make: () => string) {
  if (!process.env[name]) {
    process.env[name] = make();
    appendFileSync(ENV_FILE, `${name}=${process.env[name]}\n`, { mode: 0o600 });
  }
  return process.env[name]!;
}

for (const name of ACCOUNTS) {
  const address = Keypair.fromSecret(kept(name, () => Keypair.random().secret())).publicKey();
  // Testnet is wiped a few times a year, so an old key may need funding again.
  const funded = await server.getAccount(address).then(
    () => true,
    () => false,
  );
  if (!funded) await server.fundAddress(address);
  console.log(`${name.padEnd(17)} ${address} ${funded ? 'ready' : 'funded'}`);
}
kept(AGENT_SEED, () => randomBytes(32).toString('hex'));
chmodSync(ENV_FILE, 0o600);

// The AI's account runs the same code as a parent's: it answers to one ML-DSA-65 key.
const { agentFees, agentSeed } = loadEnv();
const key = createQuantumKey(Buffer.from(agentSeed, 'hex'));
const payer = new ServerAccount(agentFees);
const agent = new Agent(payer, key);
const exists = await read(agent.address, 'public_key').then(
  () => true,
  () => false,
);
if (!exists) {
  await payer.send(
    Operation.createCustomContract({
      address: Address.fromString(payer.address),
      wasmHash: Buffer.from(deployments.code.parent, 'hex'),
      salt: hash(key.publicKey),
      constructorArgs: [xdr.ScVal.scvBytes(key.publicKey)],
    }),
  );
}
// Paid for as long as Stellar allows, about 180 days. Running this again starts that over.
await submit(payer.address, Operation.extendFootprintTtl({ extendTo: MAX_LEDGERS }), payer.sign, {
  resources: new SorobanDataBuilder().setReadOnly([new Contract(agent.address).getFootprint()]).build(),
});
console.log(`${AGENT_SEED.padEnd(17)} ${agent.address} ${exists ? 'ready' : 'created'}, the AI's quantum-safe account`);

if (!process.env.OPENAI_API_KEY) {
  console.log('\nNo OPENAI_API_KEY in .env: plans will come from the starter plan, not the AI.');
}
console.log('\nNext: npm run dev');
