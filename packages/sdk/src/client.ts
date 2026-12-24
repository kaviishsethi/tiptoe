import { TiptoeError, type TiptoeClient } from './types.ts';

export function createClient(_options: { serverUrl: string }): TiptoeClient {
  throw new TiptoeError('unknown', 'The Tiptoe client is still being built.');
}
