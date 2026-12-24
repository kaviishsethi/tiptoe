import { createClient, type TiptoeClient } from '@tiptoe/sdk';

export const client: TiptoeClient = createClient({
  serverUrl: location.origin,
});
