import { existsSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { createQuantumKey } from '@tiptoe/sdk';
import OpenAI from 'openai';
import { ServerAccount } from './account.ts';
import { Agent } from './agent.ts';
import { createApp } from './app.ts';
import { DATA_FOLDER, HOST, PORT, SITE, loadEnv } from './env.ts';
import { History } from './history.ts';
import { Keeper } from './keeper.ts';
import { Poster } from './poster.ts';

/** Starts the API, the built web app if there is one, the keeper, and the price poster if this server has its key. Resolves with a function that stops it all. */
export async function start(): Promise<() => void> {
  const env = loadEnv();
  const agent = new Agent(new ServerAccount(env.agentFees), createQuantumKey(Buffer.from(env.agentSeed, 'hex')));
  // A parent is waiting, and the starter plan is there if this takes too long.
  const ai = env.openaiKey ? new OpenAI({ apiKey: env.openaiKey, timeout: 45_000, maxRetries: 1 }) : null;
  const history = new History(DATA_FOLDER);
  const keeper = new Keeper(new ServerAccount(env.keeper), agent, history);
  const poster = env.poster ? new Poster(new ServerAccount(env.poster)) : null;
  const site = existsSync(SITE) ? SITE : null;
  const { fetch } = createApp({ agent, relayer: new ServerAccount(env.relay), ai, history, site });

  return new Promise((resolve, reject) => {
    // Its accounts and its API key pay for whatever it is asked to do. By default only this machine can ask.
    // With HOST set anyone who reaches it can, and the limits in app.ts are all that holds the bill down.
    const http = serve({ fetch, port: PORT, hostname: HOST }, () => {
      console.log(
        `Tiptoe server on http://${HOST}:${PORT} (${ai ? 'AI plans and guide' : 'no AI key: starter plan and fixed answers'}${site ? ', with the web app' : ''})`,
      );
      keeper.start();
      poster?.start();
      resolve(() => {
        keeper.stop();
        poster?.stop();
        http.close();
      });
    });
    http.once('error', reject);
  });
}
