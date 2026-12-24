/** Makes and funds the server's testnet accounts, and writes their keys to .env. */
import { appendFileSync, chmodSync, existsSync } from 'node:fs';
import { Keypair } from '@stellar/stellar-sdk';
import { server } from '@tiptoe/sdk/internal';
import { ACCOUNTS, ENV_FILE } from '../src/env.ts';

if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

for (const name of ACCOUNTS) {
  let key = process.env[name] ? Keypair.fromSecret(process.env[name]) : undefined;
  if (!key) {
    key = Keypair.random();
    appendFileSync(ENV_FILE, `${name}=${key.secret()}\n`, { mode: 0o600 });
  }
  // Testnet is wiped a few times a year, so an old key may need funding again.
  const funded = await server.getAccount(key.publicKey()).then(
    () => true,
    () => false,
  );
  if (!funded) await server.fundAddress(key.publicKey());
  console.log(`${name.padEnd(13)} ${key.publicKey()} ${funded ? 'ready' : 'funded'}`);
}
chmodSync(ENV_FILE, 0o600);
if (!process.env.ANTHROPIC_API_KEY) {
  console.log('\nNo ANTHROPIC_API_KEY in .env: plans will come from the starter plan, not the AI.');
}
console.log('\nNext: npm run dev');
