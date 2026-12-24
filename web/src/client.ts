import { createClient, type TiptoeClient } from '@tiptoe/sdk';

export const usingSampleData = import.meta.env.VITE_MOCK === '1';

export const client: TiptoeClient = usingSampleData
  ? (await import('./mock.ts')).createMockClient()
  : createClient({ serverUrl: import.meta.env.VITE_SERVER_URL ?? 'http://localhost:8787' });
