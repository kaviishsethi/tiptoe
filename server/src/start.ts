import Anthropic from '@anthropic-ai/sdk';
import { serve } from '@hono/node-server';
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
  const agent = new Agent(new ServerAccount(env.agent));
  const claude = env.anthropicKey ? new Anthropic({ apiKey: env.anthropicKey }) : null;
  const history = new History(DATA_FOLDER);
  const keeper = new Keeper(new ServerAccount(env.keeper), agent, history);
  const { fetch } = createApp({ agent, relayer: new ServerAccount(env.relay), claude, history });

  return new Promise((resolve, reject) => {
    // Only this machine can reach it: its accounts pay for whatever it is asked to do.
    const http = serve({ fetch, port: PORT, hostname: '127.0.0.1' }, () => {
      console.log(`Tiptoe server on http://localhost:${PORT} (plans: ${claude ? 'AI' : 'starter plan only'})`);
      keeper.start();
      resolve(() => {
        keeper.stop();
        http.close();
      });
    });
    http.once('error', reject);
  });
}
