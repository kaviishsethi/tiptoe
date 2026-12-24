/** Turns the vault's events into plain sentences. */
import { contract, nativeToScVal, type rpc } from '@stellar/stellar-sdk';
import { server } from './chain.ts';
import { deployments } from './deployments.ts';
import { UNIT, toDollars } from './money.ts';
import type { Activity } from './types.ts';
import { ASSETS, readFund } from './vault.ts';
import { vaultSpec } from './vault-spec.ts';

const spec = new contract.Spec(vaultSpec);

/** The network's servers look through this many ledgers for one request. */
const WINDOW = 10_000;
/** A little faster than real ledgers, which take about 5 seconds, so none are missed. */
const LEDGER_SECONDS = 4;
/** Ledgers to spare at each end, as the network moves on between requests. */
const MARGIN = 10;
const NEWEST = 100;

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
    `The AI moved some ${ASSETS[sell]} into ${ASSETS[buy]}. The trade cost ${
      lost < UNIT / 100n ? 'less than a cent' : money(lost)
    }.`,
  ],
  PlanSet: () => ['plan', 'The parent approved a new plan.'],
  AgentSet: ({ agent }) => ['agent', `The parent turned the AI ${agent ? 'on' : 'off'}.`],
  Withdrawn: () => ['withdraw', 'The parent opened the fund and took everything out.'],
};

/** The network's servers keep events for about a week, so this is a recent history, not
 * the record: every figure a fund shows comes from storage. Oldest first. */
export async function readActivity(fund: bigint): Promise<Activity[]> {
  const [{ latestLedger, oldestLedger }, { created }] = await Promise.all([server.getHealth(), readFund(fund)]);
  const age = Math.ceil((Date.now() / 1000 - Number(created)) / LEDGER_SECONDS);
  const first = Math.max(oldestLedger + MARGIN, latestLedger - age - MARGIN);
  const windows = Math.ceil((latestLedger - first + 1) / WINDOW);

  const topics = [['*', nativeToScVal(fund, { type: 'u64' }).toXdr('base64')]];
  const filters: rpc.Api.EventFilter[] = [{ type: 'contract', contractIds: [deployments.vault], topics }];
  const pages = await Promise.all(
    Array.from({ length: windows }, (_, i) => {
      const startLedger = first + i * WINDOW;
      return server.getEvents({ startLedger, endLedger: startLedger + WINDOW, filters, limit: 1_000 });
    }),
  );

  return pages
    .flatMap(({ events }) => events)
    .flatMap((event) => {
      const parsed = spec.parseEvent(event.topic, event.value);
      const sentence = parsed && SENTENCES[parsed.name];
      if (!sentence) return [];
      const [kind, text] = sentence(parsed.data);
      return { kind, text, time: Date.parse(event.ledgerClosedAt) / 1000, txHash: event.txHash };
    })
    .slice(-NEWEST);
}
