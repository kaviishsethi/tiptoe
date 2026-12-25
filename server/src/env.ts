import { appendFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ENV_FILE = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

/** Only this machine can reach the server unless HOST says otherwise. */
export const HOST = process.env.HOST || '127.0.0.1';
export const PORT = Number(process.env.PORT || 8787);
/** Where past fund values are kept. */
export const DATA_FOLDER = process.env.DATA_FOLDER || fileURLToPath(new URL('../data', import.meta.url));
/** The web app, once `npm run build` has made it. */
export const SITE = fileURLToPath(new URL('../../web/dist', import.meta.url));

/** Ordinary testnet accounts `npm run setup` makes. They pay network fees and have no say over any fund. */
export const ACCOUNTS = ['AGENT_FEES_SECRET', 'RELAY_SECRET', 'KEEPER_SECRET'] as const;
/** The seed of the AI's own key, which is the only one that can trade. */
export const AGENT_SEED = 'AGENT_SEED';
/** The account the real-time price contract takes stock and bill prices from. `npm run deploy` makes it. */
export const POSTER = 'PRICE_POSTER_SECRET';

/** What .env already has, or something new that is then kept there. */
export function kept(name: string, make: () => string) {
  if (!process.env[name]) {
    process.env[name] = make();
    appendFileSync(ENV_FILE, `${name}=${process.env[name]}\n`, { mode: 0o600 });
  }
  return process.env[name]!;
}

export function loadEnv() {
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
    /** Only the server that keeps the deployment's prices going has it. Others read what it posts. */
    poster: process.env[POSTER] || undefined,
    /** Without it, everyone gets the starter plan and the guide's fixed answers. */
    openaiKey: process.env.OPENAI_API_KEY || undefined,
  };
}
