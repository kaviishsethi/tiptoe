import { TiptoeError } from '@tiptoe/sdk/internal';
import type { Context, MiddlewareHandler } from 'hono';

const MINUTE = 60_000;
const MAX_CLIENTS = 1_000;

const clientKey = (c: Context) =>
  c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || c.req.header('x-real-ip')?.trim() || 'local';

const prune = (stamps: number[], cutoff: number) => {
  while (stamps.length && stamps[0]! <= cutoff) stamps.shift();
};

/**
 * Limits each client to `perMinute` requests in a rolling minute, inside a shared global cap
 * (`globalPerMinute`) that still bounds server fees and API spend without blocking concurrent
 * visitors behind one small bucket.
 */
export function limiter(perMinute: number, globalPerMinute = perMinute * 6): MiddlewareHandler {
  const global: number[] = [];
  const byClient = new Map<string, number[]>();
  return async (c, next) => {
    const now = Date.now();
    const cutoff = now - MINUTE;
    prune(global, cutoff);
    if (global.length >= globalPerMinute) {
      throw new TiptoeError('rate-limited', 'That is a lot of requests. Wait a minute and try again.');
    }

    const key = clientKey(c);
    let recent = byClient.get(key);
    if (!recent) {
      if (byClient.size >= MAX_CLIENTS) {
        for (const [k, stamps] of byClient) {
          prune(stamps, cutoff);
          if (!stamps.length) byClient.delete(k);
        }
      }
      recent = [];
      byClient.set(key, recent);
    }
    prune(recent, cutoff);
    if (recent.length >= perMinute) {
      throw new TiptoeError('rate-limited', 'That is a lot of requests. Wait a minute and try again.');
    }

    recent.push(now);
    global.push(now);
    await next();
  };
}
