import {
  Address,
  Contract,
  SorobanDataBuilder,
  inspectAuthEntry,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk';
import {
  ASSETS,
  INVESTED,
  PER_PERCENT,
  Refusal,
  TiptoeError,
  UNIT,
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
  type AttackKind,
  type AttackResult,
  type ChainFund,
  type Quote,
  type TxResult,
} from '@tiptoe/sdk/internal';
import type { ServerAccount } from './account.ts';

/** Room for any single vault call; what is not used is refunded. */
const DOOMED = { instructions: 50_000_000, readBytes: 10_000, writeBytes: 20_000, fee: 10_000_000 };

const WHOLE = 1_000_000n;
/** Trades in one burglar transaction. More would pass the network's memory limit. */
const CHURN_TRADES = 10;
const CHURN_ROUNDS = 6;

type Trade = { market: string; sell: number; buy: number; amount: bigint };

/** Uses the agent's real key, as a thief would, on a demo fund. Every refusal reported is
 * the vault's own, from a failed transaction anyone can look up. */
export function attack(agent: ServerAccount, fund: bigint, kind: AttackKind): Promise<AttackResult> {
  return agent.exclusive(async () => {
    const state = await readFund(fund);
    if (!state.demo) throw new TiptoeError('unknown', 'Break-ins only work on demo funds.');
    if (state.agent !== agent.address) {
      throw new TiptoeError('unknown', 'The AI is turned off for this fund, so its key opens nothing.');
    }
    const worth = worthOf(state, await readPrices());
    const richest = worth.indexOf(max(worth));
    if (!worth[richest]) throw new TiptoeError('not-enough-money', 'Put some money in the fund first.');

    const refused = async (method: string, args: object, tried: string): Promise<AttackResult> => {
      const { tx, refusal } = await force(agent, state, fund, method, args);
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
          'The stolen key asked for all the money. Only the parent’s quantum-safe key can take money out.',
        );
      case 'bad-price': {
        const buy = richest === 0 ? 1 : 0;
        return rebalance(
          { market: deployments.markets.unfair, sell: richest, buy, amount: state.units[richest]! / 10n },
          `The stolen key tried to trade ${ASSETS[richest]} at an exchange that keeps 5% for itself.`,
        );
      }
      case 'break-plan': {
        const buy = breaksPlan(state, worth, richest);
        return rebalance(
          { market: deployments.markets.fair, sell: richest, buy, amount: state.units[richest]! },
          `The stolen key tried to turn all the ${ASSETS[richest]} into ${ASSETS[buy]}.`,
        );
      }
      case 'churn':
        return churn(agent, fund, rebalance);
    }
  });
}

/** Burns the fund in trading costs with the burglar contract until the vault says stop,
 * then tries once more on its own so the refusal has a transaction to point to. */
async function churn(
  agent: ServerAccount,
  fund: bigint,
  rebalance: (trade: Trade, tried: string) => Promise<AttackResult>,
): Promise<AttackResult> {
  const market = deployments.markets.costly;
  let trades = 0;
  let stopped = false;
  const story = async () => {
    const lost = (await readVault<number>('loss_used', { fund })) / PER_PERCENT;
    return `The stolen key traded back and forth ${trades} times to burn the money in costs. This year’s trading losses stand at ${lost.toFixed(2)}% of the fund.`;
  };
  for (let round = 0; round < CHURN_ROUNDS; round++) {
    const state = await readFund(fund);
    const trade = { market, ...widestSwing(state, await readPrices()) };
    if (stopped) {
      const result = await rebalance(trade, await story());
      if (result.blocked) return result;
      trades += 1;
      stopped = false;
      continue;
    }
    const { returned } = await agent.sendNow(
      new Contract(deployments.burglar).call(
        'churn',
        new Address(agent.address).toScVal(),
        new Address(deployments.vault).toScVal(),
        nativeToScVal(fund, { type: 'u64' }),
        new Address(market).toScVal(),
        nativeToScVal(trade.sell, { type: 'u32' }),
        nativeToScVal(trade.buy, { type: 'u32' }),
        nativeToScVal(trade.amount, { type: 'i128' }),
        nativeToScVal(trade.back, { type: 'i128' }),
        nativeToScVal(CHURN_TRADES, { type: 'u32' }),
      ),
    );
    const done: number = scValToNative(returned!);
    trades += done;
    stopped = done < CHURN_TRADES;
  }
  return { kind: 'churn', blocked: false, text: `${await story()} It gave up before the limit.`, error: '' };
}

const max = (values: bigint[]) => values.reduce((a, b) => (b > a ? b : a), 0n);

const worthOf = ({ units }: ChainFund, quotes: Quote[]) =>
  units.map((held, i) => (held * quotes[i]!.price) / UNIT);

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
  const worth = worthOf(state, quotes);
  const total = worth.reduce((sum, value) => sum + value, 0n);
  const stage = stageNow(state);
  if (!stage) throw new TiptoeError('outside-plan', 'The plan has ended, so nothing can trade.');
  const ranges = [{ min: 0, max: 1_000_000 }, stage.stocks, stage.bills, stage.gold];

  let widest = { sell: 0, buy: 1, size: 0n };
  for (const sell of ranges.keys()) {
    for (const buy of ranges.keys()) {
      const spare = worth[sell]! - (total * BigInt(ranges[sell]!.min)) / WHOLE;
      const room = (total * BigInt(ranges[buy]!.max)) / WHOLE - worth[buy]!;
      const size = spare < room ? spare : room;
      if (sell !== buy && size > widest.size) widest = { sell, buy, size };
    }
  }
  const { sell, buy, size } = widest;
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
  fund: bigint,
  method: string,
  args: object,
  auth = payerApproves(vaultCall(method, args)),
): Promise<{ tx: TxResult; refusal?: Refusal }> {
  const resources = new SorobanDataBuilder()
    .setFootprint(await readKeys(payer.address, state), writeKeys(fund, auth))
    .setResources(DOOMED.instructions, DOOMED.readBytes, DOOMED.writeBytes)
    .setResourceFee(DOOMED.fee)
    .build();
  const tx = build(await server.getAccount(payer.address), vaultOperation(method, args, [auth]), resources);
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

const payerApproves = (call: xdr.InvokeContractArgs) =>
  new xdr.SorobanAuthorizationEntry({
    credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
    rootInvocation: new xdr.SorobanAuthorizedInvocation({
      function: xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(call),
      subInvocations: [],
    }),
  });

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
    if (refusal instanceof Refusal) return refusal;
  }
  // Failed for some other reason, such as the price feed moving on mid-flight. That is
  // not the vault refusing, so it must not be shown as if it were.
  throw new TiptoeError('network', 'That attempt failed before the vault could answer. Try again.');
}

const { vault, prices, markets, tokens, code } = deployments;
const named = (name: string, value: xdr.ScVal) => xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(name), value]);
const allTokens = Object.values(tokens);
const instance = (contractId: string) => new Contract(contractId).getFootprint();

async function readKeys(payer: string, state: ChainFund): Promise<xdr.LedgerKey[]> {
  const gold = new Contract(prices).call('quote', nativeToScVal(3, { type: 'u32' }));
  const quoted = await server.simulateTransaction(build(await server.getAccount(payer), gold));
  if (rpc.Api.isSimulationError(quoted)) throw toTiptoeError(quoted.error);
  const keys = [
    ...quoted.transactionData.getReadOnly(),
    ...[vault, state.parent, ...Object.values(markets), ...allTokens].map(instance),
    ...Object.values(code).map((hash) =>
      xdr.LedgerKey.contractCode(new xdr.LedgerKeyContractCode({ hash: Buffer.from(hash, 'hex') })),
    ),
  ];
  return [...new Map(keys.map((key) => [key.toXdr('base64'), key])).values()];
}

function writeKeys(fund: bigint, auth: xdr.SorobanAuthorizationEntry): xdr.LedgerKey[] {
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
    allTokens.map((token) => entry(token, named('Balance', new Address(owner).toScVal()))),
  );
  // An account that signs separately also uses up a one-time number.
  const { address, nonce } = inspectAuthEntry(auth);
  const once =
    address && nonce !== null
      ? [entry(address, xdr.ScVal.scvLedgerKeyNonce(new xdr.ScNonceKey({ nonce })), temporary)]
      : [];
  return [entry(vault, named('Fund', nativeToScVal(fund, { type: 'u64' }))), ...balances, ...once];
}
