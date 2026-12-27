/** Turns the vault's events into plain sentences. */
import { contract, nativeToScVal, type rpc } from '@stellar/stellar-sdk';
import { server } from './chain.ts';
import { UNIT, toDollars } from './money.ts';
import type { Activity } from './types.ts';
import { idOf, ASSETS, readFund, type Place } from './vault.ts';
import { vaultSpec } from './vault-spec.ts';

const spec = new contract.Spec(vaultSpec);

/** The network's servers look through this many ledgers for one request. */
const WINDOW = 10_000;
/** A little faster than real ledgers, which take about 5 seconds, so none are missed. */
const LEDGER_SECONDS = 4;
/** Ledgers to spare at each end, as the network moves on between requests. */
const MARGIN = 10;
const NEWEST = 100;
const MAX_CACHED_FUNDS = 100;

/** Keeps already-read ledger windows per fund so polling fetches only recent ledgers. */
const seen = new Map<string, { ledger: number; events: Map<string, VaultEvent> }>();

const money = (units: bigint) => `$${toDollars(units).replace(/\.00$/, '')}`;

/** How each event in contracts/vault/src/events.rs reads. `data` is the event's fields as plain values. */
const SENTENCES: Record<string, (data: any) => [Activity['kind'], string]> = {
  Created: () => ['created', 'The fund was opened and its plan approved.'],
  Deposit: ({ amount, monthly }) =>
    monthly ? ['monthly', `The monthly ${money(amount)} arrived.`] : ['deposit', `${money(amount)} was added.`],
  Skipped: ({ amount }) => ['skipped', `A monthly ${money(amount)} was skipped. Nothing is owed.`],
  MonthlyStarted: ({ amount }) => ['monthly', `A gift of ${money(amount)} a month was set up.`],
  MonthlyStopped: () => ['monthly', 'A monthly gift was stopped.'],
  Rebalanced: ({ sell, buy, lost }) => [
    'rebalance',
    `Fixed rules moved some ${ASSETS[sell]} into ${ASSETS[buy]}. The trade cost ${
      lost < UNIT / 100n ? 'less than a cent' : money(lost)
    }.`,
  ],
  PlanSet: () => ['plan', 'A new plan was approved.'],
  AgentSet: ({ agent }) => ['agent', `Trading was turned ${agent ? 'on' : 'off'}.`],
  Withdrawn: () => ['withdraw', 'The fund was opened and everything was taken out.'],
};

/** The network's servers keep events for about a week, so this is a recent history, not
 * the record: every figure a fund shows comes from storage. Oldest first. */
export async function readActivity(place: Place): Promise<Activity[]> {
  const key = idOf(place);
  const cached = seen.get(key);
  const [{ latestLedger, oldestLedger }, created] = await Promise.all([
    server.getHealth(),
    cached ? Promise.resolve(null) : readFund(place).then((fund) => Number(fund.created)),
  ]);
  const start = cached
    ? cached.ledger - MARGIN
    : latestLedger - Math.ceil((Date.now() / 1000 - created!) / LEDGER_SECONDS) - MARGIN;
  const first = Math.max(oldestLedger + MARGIN, Math.min(latestLedger, start));
  const windows = Math.max(1, Math.ceil((latestLedger - first + 1) / WINDOW));

  const topics = [['*', nativeToScVal(place.fund, { type: 'u64' }).toXdr('base64')]];
  const filters: rpc.Api.EventFilter[] = [{ type: 'contract', contractIds: [place.world.vault], topics }];
  const pages = await Promise.all(
    Array.from({ length: windows }, (_, i) => {
      const startLedger = first + i * WINDOW;
      return server.getEvents({ startLedger, endLedger: startLedger + WINDOW, filters, limit: 1_000 });
    }),
  );

  const events = cached?.events ?? new Map<string, VaultEvent>();
  for (const page of pages) {
    for (const event of page.events) {
      if (events.has(event.id)) continue;
      const parsed = spec.parseEvent(event.topic, event.value);
      if (!parsed) continue;
      const { name, data } = parsed;
      events.set(event.id, { name, data, time: Date.parse(event.ledgerClosedAt) / 1000, txHash: event.txHash });
    }
  }
  if (!cached && seen.size >= MAX_CACHED_FUNDS) seen.delete(seen.keys().next().value!);
  seen.set(key, { ledger: latestLedger, events });

  return tell([...events.values()]).slice(-NEWEST);
}

interface VaultEvent {
  name: string;
  data: any;
  time: number;
  txHash: string;
}

/** The agent sends one trade in a transaction. Many in one is somebody running its key back and
 * forth through a contract, as the break-in test does, and reads as the one thing it is. */
export function tell(events: VaultEvent[]): Activity[] {
  const trades = events.filter(({ name }) => name === 'Rebalanced');
  return events.flatMap((event) => {
    const { name, data, time, txHash } = event;
    const together = name === 'Rebalanced' ? trades.filter((trade) => trade.txHash === txHash) : [];
    if (together.length > 1) {
      if (event !== together[0]) return [];
      const lost = together.reduce((sum, trade) => sum + trade.data.lost, 0n);
      const text = `The AI’s key traded back and forth ${together.length} times at once. That cost ${money(lost)}.`;
      return [{ kind: 'rebalance' as const, text, time, txHash }];
    }
    const sentence = SENTENCES[name];
    if (!sentence) return [];
    const [kind, text] = sentence(data);
    return [{ kind, text, time, txHash }];
  });
}
