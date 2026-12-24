import { createBurnerGiver, type Dollars, type Giver } from '@tiptoe/sdk';
import { client } from '../client.ts';
import { loadGiverSecret, saveGiverSecret } from './storage.ts';
import { toNumber } from './money.ts';

let giver: Giver | null = null;

/** This browser's own test account, made on first use so nobody needs a wallet. */
export function getGiver(): Giver {
  if (!giver) {
    const burner = createBurnerGiver(loadGiverSecret() ?? undefined);
    saveGiverSecret(burner.secret);
    giver = burner;
  }
  return giver;
}

/** Tops the test account up when it cannot cover `amount`. */
export async function ensureTestDollars(amount: Dollars): Promise<void> {
  const { address } = getGiver();
  const has = await client.balance(address).catch(() => '0');
  if (toNumber(has) < toNumber(amount)) await client.faucet(address);
}
