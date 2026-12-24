import { createClient, type TiptoeClient } from '@tiptoe/sdk';

export const client: TiptoeClient = createClient({
  serverUrl: import.meta.env.VITE_SERVER_URL ?? 'http://localhost:8787',
});
