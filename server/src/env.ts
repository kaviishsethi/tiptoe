import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Where past fund values are kept. */
export const DATA_FOLDER = fileURLToPath(new URL('../data', import.meta.url));
export const ENV_FILE = fileURLToPath(new URL('../../.env', import.meta.url));

/** Testnet accounts `npm run setup` makes. The agent's is the only one that can trade. */
export const ACCOUNTS = ['AGENT_SECRET', 'RELAY_SECRET', 'KEEPER_SECRET'] as const;

export function loadEnv() {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const secret = (name: (typeof ACCOUNTS)[number]) => {
    const value = process.env[name];
    if (!value) throw new Error(`${name} is not set. Run \`npm run setup\` first.`);
    return value;
  };
  return {
    agent: secret('AGENT_SECRET'),
    relay: secret('RELAY_SECRET'),
    keeper: secret('KEEPER_SECRET'),
    /** Without it, everyone gets the starter plan. */
    anthropicKey: process.env.ANTHROPIC_API_KEY || undefined,
  };
}
