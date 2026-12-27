import {
  Address,
  Contract,
  Operation,
  SorobanDataBuilder,
  StrKey,
  inspectAuthEntry,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
  type AuthEntryInfo,
} from '@stellar/stellar-sdk';
import {
  ASSETS,
  INVESTED,
  PER_PERCENT,
  Refusal,
  TiptoeError,
  UNIT,
  allPriced,
  build,
  deployments,
  readFund,
  readPrices,
  readVault,
  server,
  toTiptoeError,
  txUrl,
  vaultCall,
  vaultOperation,
  worthOf,
  type Answer,
  type AttackKind,
  type AttackResult,
  type ChainFund,
  type Place,
  type Quote,
  type TxResult,
  type World,
} from '@tiptoe/sdk/internal';
import type { ServerAccount } from './account.ts';
import type { Agent } from './agent.ts';
import { parentOperation } from './relay.ts';

/** Room for any single vault call; what is not used is refunded. */
const DOOMED = { instructions: 50_000_000, readBytes: 10_000, writeBytes: 20_000, fee: 10_000_000 };

const WHOLE = 1_000_000n;
/** Trades in one burglar transaction. More would pass the network's memory limit. */
const CHURN_TRADES = 10;
/** Transactions to spend on it. A replayed price moves far enough during one to cut it short,
 * so reaching the limit can take twice as many as it would at a price that stood still. */
const CHURN_ROUNDS = 12;
/** Room for every trade in a burglar transaction. Simulating counts only the trades that go
 * through at the price it saw, and a replayed price has moved on by the time the call runs, so
 * more of them can go through then. Ten trades used 76 million instructions on 25 December 2026,
 * and none at all about 22 million. The fee is the most this may cost, and what the network
 * does not charge comes back. */
const CHURN_ROOM = { instructions: 70_000_000, fee: 5_000_000 };

type Trade = { market: string; sell: number; buy: number; amount: bigint };

/** Uses the agent's real key, as a thief would, on a demo fund. Every refusal reported is
 * the vault's own, from a failed transaction anyone can look up. */
export async function attack(agent: Agent, place: Place, kind: AttackKind): Promise<AttackResult> {
  if (kind === 'churn') {
    // If the demo fund was just created and still holds uninvested cash, invest it into its
    // approved mix first so back-and-forth churn tests the loss cap instead of tripping
    // OutsidePlan on an empty asset's lower bound.
    const state = await readFund(place);
    if (state.demo && state.agent === agent.address) await agent.run(place).catch(() => undefined);
  }
  const { world, fund } = place;
  return agent.payer.exclusive(async () => {
    const state = await readFund(place);
    if (!state.demo) throw new TiptoeError('unknown', 'Break-ins only work on demo funds.');
    if (state.agent !== agent.address) {
      throw new TiptoeError('unknown', 'Trading is turned off for this fund, so the AI’s key opens nothing.');
    }
    const worth = worthOf(state.units, allPriced(await readPrices(world)));
    const richest = worth.indexOf(max(worth));
    if (!worth[richest]) throw new TiptoeError('not-enough-money', 'Put some money in the fund first.');

    const refused = async (method: string, args: object, tried: string): Promise<AttackResult> => {
      const approval = await agent.approve(vaultCall(world, method, args));
      const { tx, refusal } = await force(agent.payer, state, place, method, args, approval);
      return refusal
        ? { kind, blocked: true, text: `${tried} ${refusal.message}`, error: refusal.refusal, tx }
        : { kind, blocked: false, text: `${tried} It went through.`, error: '', tx };
    };
    const rebalance = ({ market, sell, buy, amount }: Trade, tried: string) =>
      refused('rebalance', { fund, market, sell, buy, amount, min_out: 0n }, tried);

    switch (kind) {
      case 'withdraw':
        return refused(
          'withdraw',
          { fund, to: agent.address },
          'The stolen key asked for all the money. Only a guardian’s key can take money out.',
        );
      case 'bad-price': {
        const buy = richest === 0 ? 1 : 0;
        return rebalance(
          { market: world.markets.unfair, sell: richest, buy, amount: state.units[richest]! / 10n },
          `The stolen key tried to trade ${ASSETS[richest]} at an exchange that keeps 5% for itself.`,
        );
      }
      case 'break-plan': {
        const buy = breaksPlan(state, worth, richest);
        return rebalance(
          { market: world.markets.fair, sell: richest, buy, amount: state.units[richest]! },
          `The stolen key tried to turn all the ${ASSETS[richest]} into ${ASSETS[buy]}.`,
        );
      }
      case 'churn':
        return churn(agent, place, rebalance);
    }
  });
}

/** A request this close to the date might land after it, and then it would be no test. */
const NEARLY_OPEN = 30;

/**
 * Sends a withdrawal from a demo fund before its date, approved by whichever key the caller
 * signed with, so the vault's answer is on the ledger: `Locked` for a guardian's key
 * and `Unauthorized` for any other.
 */
export function askEarly(payer: ServerAccount, place: Place, to: string, authXdr: string): Promise<Answer> {
  return payer.exclusive(async () => {
    const state = await readFund(place);
    const auth = earlyApproval(state, place, to, authXdr, Date.now() / 1000);
    const { tx, refusal } = await force(payer, state, place, 'withdraw', { fund: place.fund, to }, auth);
    if (!refusal) return { blocked: false, text: 'It went through.', error: '', tx };
    const who =
      refusal.refusal === 'Locked'
        ? 'A key that opens this fund asked for the money before the date.'
        : 'A quantum-safe key that does not open this fund asked for the money.';
    return { blocked: true, text: `${who} ${refusal.message}`, error: refusal.refusal, tx };
  });
}

/** The approval for an early ask, once it is known to be one: this server pays for nothing else. */
export function earlyApproval(
  state: Pick<ChainFund, 'demo' | 'unlock' | 'parent'>,
  place: Place,
  to: string,
  authXdr: string,
  now: number,
): xdr.SorobanAuthorizationEntry {
  if (!state.demo) throw new TiptoeError('unknown', 'This only works on demo funds.');
  if (Number(state.unlock) - now < NEARLY_OPEN) {
    throw new TiptoeError('unknown', 'This fund is about to open, so there is nothing left to test.');
  }
  if (!StrKey.isValidEd25519PublicKey(to)) throw new TiptoeError('unknown', 'That is not a Stellar address.');
  // Throws unless the approval is for exactly this call and nothing else.
  parentOperation(vaultCall(place.world, 'withdraw', { fund: place.fund, to }).toXdr('base64'), authXdr);
  const auth = xdr.SorobanAuthorizationEntry.fromXdr(authXdr, 'base64');
  if (inspectAuthEntry(auth).address !== state.parent) {
    throw new TiptoeError('unknown', 'That approval is for a different fund.');
  }
  return auth;
}

/** Burns the fund in trading costs with the burglar contract until the vault says stop,
 * then tries once more on its own so the refusal has a transaction to point to. */
async function churn(
  agent: Agent,
  place: Place,
  rebalance: (trade: Trade, tried: string) => Promise<AttackResult>,
): Promise<AttackResult> {
  const { world, fund } = place;
  const market = world.markets.costly;
  let trades = 0;
  let stopped = false;
  let refused: AttackResult | undefined;
  const story = async () => {
    const lost = (await readVault<number>(world, 'loss_used', { fund })) / PER_PERCENT;
    return `The stolen key traded back and forth ${trades} times to burn the money in costs. This year’s trading losses stand at ${lost.toFixed(2)}% of the fund.`;
  };
  for (let round = 0; round < CHURN_ROUNDS; round++) {
    const state = await readFund(place);
    const trade = { market, ...widestSwing(state, allPriced(await readPrices(world))) };
    if (stopped) {
      const result = await rebalance(trade, await story());
      if (result.error === 'LossCap') return result;
      // A demo price can move far enough mid-flight for the plan to refuse a trade first.
      // That is not the limit this is after, so carry on from the new prices.
      if (result.blocked) refused = result;
      else trades += 1;
      stopped = false;
      continue;
    }
    const call = new xdr.InvokeContractArgs({
      contractAddress: new Address(deployments.burglar).toScAddress(),
      functionName: 'churn',
      args: [
        new Address(agent.address).toScVal(),
        new Address(world.vault).toScVal(),
        nativeToScVal(fund, { type: 'u64' }),
        new Address(market).toScVal(),
        nativeToScVal(trade.sell, { type: 'u32' }),
        nativeToScVal(trade.buy, { type: 'u32' }),
        nativeToScVal(trade.amount, { type: 'i128' }),
        nativeToScVal(trade.back, { type: 'i128' }),
        nativeToScVal(CHURN_TRADES, { type: 'u32' }),
      ],
    });
    // One signature covers the burglar and every trade it will make.
    const there = { fund, market, sell: trade.sell, buy: trade.buy, amount: trade.amount, min_out: 0n };
    const back = { ...there, sell: trade.buy, buy: trade.sell, amount: trade.back };
    const covered = Array.from({ length: CHURN_TRADES }, (_, i) => vaultCall(world, 'rebalance', i % 2 ? back : there));
    const { returned } = await agent.payer.sendNow(
      Operation.invokeHostFunction({
        func: xdr.HostFunction.hostFunctionTypeInvokeContract(call),
        auth: [await agent.approve(call, covered)],
      }),
      { spare: CHURN_ROOM },
    );
    const done: number = scValToNative(returned!);
    trades += done;
    stopped = done < CHURN_TRADES;
  }
  return refused ?? { kind: 'churn', blocked: false, text: `${await story()} It gave up before the limit.`, error: '' };
}

const max = (values: bigint[]) => values.reduce((a, b) => (b > a ? b : a), 0n);

const stageNow = ({ plan }: ChainFund) => plan.stages.find(({ until }) => Date.now() / 1000 < Number(until));

/** What to buy with all of `sell` to end up outside the plan. */
function breaksPlan(state: ChainFund, worth: bigint[], sell: number): number {
  const stage = stageNow(state);
  if (!stage) return sell === 0 ? 1 : 0;
  const total = worth.reduce((sum, value) => sum + value, 0n);
  const others = INVESTED.map((asset, i) => ({ buy: i + 1, max: stage[asset].max })).filter(({ buy }) => buy !== sell);
  const target = others.find(({ buy, max }) => (worth[sell]! + worth[buy]!) * WHOLE > total * BigInt(max));
  if (!target) throw new TiptoeError('unknown', 'This plan allows such a wide mix that no single trade breaks it.');
  return target.buy;
}

/** The biggest trade that stays inside the plan, so each one costs as much as it can. */
function widestSwing(state: ChainFund, quotes: Quote[]) {
  const worth = worthOf(state.units, quotes);
  const total = worth.reduce((sum, value) => sum + value, 0n);
  const stage = stageNow(state);
  if (!stage) throw new TiptoeError('outside-plan', 'The plan has ended, so nothing can trade.');
  const ranges = [{ min: 0, max: 1_000_000 }, stage.stocks, stage.bills, stage.gold];
  const minWorth = (i: number) => (total * BigInt(ranges[i]!.min)) / WHOLE;
  const maxWorth = (i: number) => (total * BigInt(ranges[i]!.max)) / WHOLE;

  // Prefer pairs where both assets are already inside their approved range so both the
  // outbound trade and the return trade stay inside the plan.
  const pick = (inRangeOnly: boolean) => {
    let best = { sell: 0, buy: 1, size: 0n };
    for (const sell of ranges.keys()) {
      for (const buy of ranges.keys()) {
        if (sell === buy) continue;
        if (inRangeOnly && (worth[sell]! > maxWorth(sell) || worth[buy]! < minWorth(buy))) continue;
        const spare = worth[sell]! - minWorth(sell);
        const room = maxWorth(buy) - worth[buy]!;
        const size = spare < room ? spare : room;
        if (size > best.size) best = { sell, buy, size };
      }
    }
    return best;
  };
  const chosen = pick(true);
  const { sell, buy, size } = chosen.size > 0n ? chosen : pick(false);
  // Less than the limit, and a little less on the way back than the first trade brings in,
  // so that neither costs nor a price that moves meanwhile end it early.
  const amount = (((size * UNIT) / quotes[sell]!.price) * 900n) / 1_000n;
  const back = (((size * UNIT) / quotes[buy]!.price) * 891n) / 1_000n;
  return { sell, buy, amount, back };
}

/**
 * Sends a call that simulation would refuse, so that the refusal is on the ledger for
 * anyone to check. The network needs to be told which entries a call will touch, and
 * simulation only says that for calls that work, so they are listed here.
 */
export async function force(
  payer: ServerAccount,
  state: ChainFund,
  place: Place,
  method: string,
  args: object,
  auth: xdr.SorobanAuthorizationEntry,
): Promise<{ tx: TxResult; refusal?: Refusal }> {
  const { world } = place;
  const signer = inspectAuthEntry(auth);
  const resources = new SorobanDataBuilder()
    .setFootprint(await readKeys(payer.address, [state.parent, signer.address!], world), writeKeys(place, signer))
    .setResources(DOOMED.instructions, DOOMED.readBytes, DOOMED.writeBytes)
    .setResourceFee(DOOMED.fee)
    .build();
  const tx = build(await server.getAccount(payer.address), vaultOperation(world, method, args, [auth]), resources);
  await payer.sign(tx);
  const sent = await server.sendTransaction(tx);
  if (sent.status !== 'PENDING') throw new TiptoeError('network', 'The network is busy. Try again.');
  const done = await server.pollTransaction(sent.hash, { attempts: 60 });
  const receipt = { txHash: sent.hash, url: txUrl(sent.hash) };
  if (done.status === rpc.Api.GetTransactionStatus.SUCCESS) return { tx: receipt };
  if (done.status !== rpc.Api.GetTransactionStatus.FAILED) {
    throw new TiptoeError('network', 'The network lost track of that attempt. Try again.');
  }
  return { tx: receipt, refusal: ledgerRefusal(done.diagnosticEventsXdr ?? []) };
}

/** The error the vault ended with, from the failed transaction's own record. */
function ledgerRefusal(events: xdr.DiagnosticEvent[]): Refusal {
  for (const { event } of events) {
    const { topics } = event.body.value;
    if (scValToNative(topics[0]!) !== 'host_fn_failed') continue;
    const reason = topics[1]!;
    if (reason.type !== 'scvError') break;
    const error = reason.error;
    const refusal = toTiptoeError(
      error.type === 'sceContract' ? `Error(Contract, #${error.contractCode})` : `Error(${error.type.slice(3)}, x)`,
    );
    if (refusal instanceof Refusal && refusal.code !== 'stale-price') return refusal;
  }
  // Failed for some other reason, such as a price that went missing mid-flight. That is
  // not the vault refusing, so it must not be shown as if it were.
  throw new TiptoeError('network', 'That attempt failed before the vault could answer. Try again.');
}

const named = (name: string, value: xdr.ScVal) => xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(name), value]);
const instance = (contractId: string) => new Contract(contractId).getFootprint();

async function readKeys(payer: string, accounts: string[], world: World): Promise<xdr.LedgerKey[]> {
  const { vault, prices, markets, tokens } = world;
  // Whatever the price feed reads to answer, such as Reflector for live gold.
  const gold = new Contract(prices).call('quote', nativeToScVal(3, { type: 'u32' }));
  const quoted = await server.simulateTransaction(build(await server.getAccount(payer), gold));
  if (rpc.Api.isSimulationError(quoted)) throw toTiptoeError(quoted.error);
  const keys = [
    ...quoted.transactionData.getReadOnly(),
    ...[vault, ...accounts, ...Object.values(markets), ...Object.values(tokens)].map(instance),
    ...Object.values(deployments.code).map((hash) =>
      xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({ hash: Buffer.from(hash, 'hex') })),
    ),
  ];
  return [...new Map(keys.map((key) => [key.toXdr('base64'), key])).values()];
}

function writeKeys({ world, fund }: Place, { address, nonce }: AuthEntryInfo): xdr.LedgerKey[] {
  const { vault, markets, tokens } = world;
  const { persistent, temporary } = xdr.ContractDataDurability;
  const entry = (contractId: string, key: xdr.ScVal, durability = persistent) =>
    xdr.LedgerKey.contractData(
      new xdr.LedgerKeyContractData({
        contract: new Address(contractId).toScAddress(),
        key,
        durability,
      }),
    );
  const balances = [vault, ...Object.values(markets)].flatMap((owner) =>
    Object.values(tokens).map((token) => entry(token, named('Balance', new Address(owner).toScVal()))),
  );
  // Each signature uses up a one-time number.
  const once = entry(address!, xdr.ScVal.scvLedgerKeyNonce(new xdr.ScNonceKey({ nonce: nonce! })), temporary);
  return [entry(vault, named('Fund', nativeToScVal(fund, { type: 'u64' }))), ...balances, once];
}
