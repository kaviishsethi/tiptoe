import { serve } from '@hono/node-server';
import { createQuantumKey } from '@tiptoe/sdk';
import OpenAI from 'openai';
import { ServerAccount } from './account.ts';
import { Agent } from './agent.ts';
import { createApp } from './app.ts';
import { DATA_FOLDER, loadEnv } from './env.ts';
import { History } from './history.ts';
import { Keeper } from './keeper.ts';

export const PORT = Number(process.env.PORT ?? 8787);

/** Starts the API and the keeper. Resolves with a function that stops both. */
export async function start(): Promise<() => void> {
  const env = loadEnv();
  const agent = new Agent(new ServerAccount(env.agentFees), createQuantumKey(Buffer.from(env.agentSeed, 'hex')));
  // A parent is waiting, and the starter plan is there if this takes too long.
  const ai = env.openaiKey ? new OpenAI({ apiKey: env.openaiKey, timeout: 45_000, maxRetries: 1 }) : null;
  const history = new History(DATA_FOLDER);
  const keeper = new Keeper(new ServerAccount(env.keeper), agent, history);
  const { fetch } = createApp({ agent, relayer: new ServerAccount(env.relay), ai, history });

  return new Promise((resolve, reject) => {
    // Only this machine can reach it: its accounts pay for whatever it is asked to do.
    const http = serve({ fetch, port: PORT, hostname: '127.0.0.1' }, () => {
      console.log(`Tiptoe server on http://localhost:${PORT} (plans: ${ai ? 'AI' : 'starter plan only'})`);
      keeper.start();
      resolve(() => {
        keeper.stop();
        http.close();
      });
    });
    http.once('error', reject);
  });
}
