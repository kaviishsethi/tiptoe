import { serveStatic } from '@hono/node-server/serve-static';
import {
  TiptoeError,
  describeFund,
  idOf,
  locate,
  readActivity,
  readFund,
  safely,
  type Activity,
  type Answer,
  type AttackKind,
  type Place,
} from '@tiptoe/sdk/internal';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import type OpenAI from 'openai';
import { z } from 'zod';
import type { ServerAccount } from './account.ts';
import type { Agent } from './agent.ts';
import { askEarly, attack } from './attack.ts';
import { faucet } from './faucet.ts';
import { GuideBody, askGuide, openGuide } from './guide/index.ts';
import type { History } from './history.ts';
import { limiter } from './limit.ts';
import { PlanRequestBody, draftPlan } from './planner/index.ts';
import { keysOperation, parentOperation, relay } from './relay.ts';
import { createStatusReader } from './status.ts';

/** A new fund, with its key and signature, is about 15 kB. */
const MAX_BODY = 32 * 1024;
/** Failed attempts kept to show in the activity list. They are lost on restart; the
 * transactions themselves are on the ledger for good. */
const MAX_BLOCKED = 500;

const STATUS = { 'not-found': 404, 'rate-limited': 429, network: 502 } as Record<string, 404 | 429 | 502>;

const RelayBody = z.object({ call: z.string(), auth: z.string() });
const FaucetBody = z.object({ address: z.string() });
const EarlyBody = z.object({ to: z.string(), auth: z.string() });
const AttackBody = z.object({ kind: z.enum(['withdraw', 'break-plan', 'bad-price', 'churn'] satisfies AttackKind[]) });

export interface Services {
  agent: Agent;
  relayer: ServerAccount;
  /** Null when there is no API key. */
  ai: Pick<OpenAI, 'responses'> | null;
  history: Pick<History, 'read'>;
  /** The folder of the built web app, or null to serve only the API. */
  site: string | null;
}

export function createApp({ agent, relayer, ai, history, site }: Services) {
  const app = new Hono();
  const blocked: { id: string; activity: Activity }[] = [];
  const readStatus = createStatusReader(agent.address, Boolean(ai));

  app.use(bodyLimit({ maxSize: MAX_BODY, onError: () => fail(new TiptoeError('unknown', 'That is too large.')) }));
  // The network's client can throw plain objects, which Hono would not pass to onError.
  app.use((_, next) => safely(next));
  app.onError((error) => {
    if (error instanceof TiptoeError) return fail(error);
    console.error(error);
    return fail(new TiptoeError('network', 'Something went wrong on the server. Please try again.'));
  });
  app.notFound(() => fail(new TiptoeError('not-found', 'There is nothing here.')));

  app.get('/api/agent', (c) => c.json({ agent: agent.address }));
  app.get('/api/status', async (c) => c.json(await readStatus()));

  app.post('/api/plan', limiter(10, 60), async (c) =>
    c.json(await draftPlan(ai, await body(c, PlanRequestBody), Math.floor(Date.now() / 1000))),
  );

  app.post('/api/relay', limiter(20, 120), async (c) => {
    const { call, auth } = await body(c, RelayBody);
    return c.json(await relay(relayer, parentOperation(call, auth)));
  });

  app.post(`/api/funds/${FUND}/keys`, limiter(10, 60), async (c) => {
    const { call, auth } = await body(c, RelayBody);
    const { parent } = await readFund(fundOf(c));
    return c.json(await relay(relayer, keysOperation(parent, call, auth)));
  });

  app.post('/api/faucet', limiter(10, 60), async (c) => {
    const { address } = await body(c, FaucetBody);
    await faucet(relayer, address);
    return c.json({});
  });

  app.post(`/api/funds/${FUND}/agent`, limiter(20, 120), async (c) => c.json(await agent.run(fundOf(c))));

  /** Keeps a refusal that reached the ledger, to show in the fund's activity. */
  const remember = (fund: Place, result: Answer) => {
    if (!result.blocked || !result.tx) return;
    const time = Math.floor(Date.now() / 1000);
    blocked.push({ id: idOf(fund), activity: { kind: 'blocked', time, text: result.text, txHash: result.tx.txHash } });
    if (blocked.length > MAX_BLOCKED) blocked.shift();
  };

  app.post(`/api/funds/${FUND}/attack`, limiter(12, 80), async (c) => {
    const fund = fundOf(c);
    const { kind } = await body(c, AttackBody);
    const result = await attack(agent, fund, kind);
    remember(fund, result);
    return c.json(result);
  });

  app.post(`/api/funds/${FUND}/early`, limiter(10, 60), async (c) => {
    const fund = fundOf(c);
    const { to, auth } = await body(c, EarlyBody);
    const result = await askEarly(relayer, fund, to, auth);
    remember(fund, result);
    return c.json(result);
  });

  const blockedOn = (fund: Place) => blocked.filter(({ id }) => id === idOf(fund)).map(({ activity }) => activity);
  app.get(`/api/funds/${FUND}/blocked`, (c) => c.json(blockedOn(fundOf(c))));

  app.get(`/api/funds/${FUND}/guide`, (c) => c.json(openGuide(ai)));

  app.post(`/api/funds/${FUND}/guide`, limiter(12, 80), async (c) => {
    const place = fundOf(c);
    const desk = {
      agent: agent.address,
      fund: () => describeFund(place),
      activity: async () => [...(await readActivity(place)), ...blockedOn(place)].sort((a, b) => b.time - a.time),
      trade: () => agent.run(place),
    };
    return c.json(await askGuide(ai, desk, await body(c, GuideBody)));
  });

  app.get(`/api/funds/${FUND}/history`, (c) => c.json(history.read(fundOf(c))));

  if (site) {
    app.use(serveStatic({ root: site }));
    // Every other path without a dot is a screen of the app, which finds its own way from there.
    const screen = serveStatic({ root: site, path: 'index.html' });
    app.get('*', (c, next) => (/^\/api\/|\./.test(c.req.path) ? next() : screen(c, next)));
  }

  return app;
}

/** A fund's id: a number, after a letter if it lives in a demo world. */
const FUND = ':id{[a-z]?\\d{1,18}}';

const fundOf = (c: Context) => locate(c.req.param('id')!);

const fail = ({ code, message }: TiptoeError) => Response.json({ code, message }, { status: STATUS[code] ?? 400 });

/** Reads and checks a JSON body. Its content never appears in an error or a log. */
async function body<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  // Browsers send other types to any site without asking first, which would let a page
  // the user happens to visit spend from this server.
  if (!c.req.header('content-type')?.startsWith('application/json')) {
    throw new TiptoeError('unknown', 'Send JSON.');
  }
  const parsed = schema.safeParse(await c.req.json().catch(() => undefined));
  if (parsed.success) return parsed.data;
  const { message, path } = parsed.error.issues[0]!;
  throw new TiptoeError('unknown', path.length ? `Check ${path.join('.')}: ${message}` : message);
}
