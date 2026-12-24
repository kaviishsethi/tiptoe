import { afterEach, expect, test, vi } from 'vitest';
import { createClient } from '../src/index.ts';

afterEach(() => vi.unstubAllGlobals());

test.each([
  ['a page from something in between', async () => new Response('<h1>Bad gateway</h1>', { status: 502 })],
  ['an empty reply', async () => new Response(null, { status: 500 })],
  ['no reply', () => Promise.reject(new TypeError('Failed to fetch'))],
])('blames the server, not Stellar, for %s', async (_, fetch) => {
  vi.stubGlobal('fetch', fetch);
  const client = createClient({ serverUrl: 'http://localhost' });
  await expect(client.runAgent('1')).rejects.toMatchObject({ code: 'network', message: /Tiptoe server/ });
});
