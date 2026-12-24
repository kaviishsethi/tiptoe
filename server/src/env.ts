import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Where past fund values are kept. */
export const DATA_FOLDER = fileURLToPath(new URL('../data', import.meta.url));
export const ENV_FILE = fileURLToPath(new URL('../../.env', import.meta.url));

/** Ordinary testnet accounts `npm run setup` makes. They pay network fees and have no say over any fund. */
export const ACCOUNTS = ['AGENT_FEES_SECRET', 'RELAY_SECRET', 'KEEPER_SECRET'] as const;
/** The seed of the AI's own key, which is the only one that can trade. */
export const AGENT_SEED = 'AGENT_SEED';

export function loadEnv() {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const secret = (name: (typeof ACCOUNTS)[number] | typeof AGENT_SEED) => {
    const value = process.env[name];
    if (!value) throw new Error(`${name} is not set. Run \`npm run setup\` first.`);
    return value;
  };
  return {
    agentSeed: secret(AGENT_SEED),
    agentFees: secret('AGENT_FEES_SECRET'),
    relay: secret('RELAY_SECRET'),
    keeper: secret('KEEPER_SECRET'),
    /** Without it, everyone gets the starter plan. */
    openaiKey: process.env.OPENAI_API_KEY || undefined,
  };
}
