import { TiptoeError } from '@tiptoe/sdk/internal';
import type { MiddlewareHandler } from 'hono';

const MINUTE = 60_000;

/** At most `perMinute` requests in any minute, whoever sends them: what is being protected
 * is one set of server accounts and one API bill. */
export function limiter(perMinute: number): MiddlewareHandler {
  const recent: number[] = [];
  return async (_, next) => {
    const now = Date.now();
    while (recent.length && recent[0]! <= now - MINUTE) recent.shift();
    if (recent.length >= perMinute) {
      throw new TiptoeError('rate-limited', 'That is a lot of requests. Wait a minute and try again.');
    }
    recent.push(now);
    await next();
  };
}
