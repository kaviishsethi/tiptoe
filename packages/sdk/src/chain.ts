/** Everything that talks to Stellar testnet. Used by the client, the server and the scripts. */
import {
  Account,
  Address,
  Contract,
  Networks,
  StrKey,
  TransactionBuilder,
  hash,
  rpc,
  xdr,
  type Transaction,
} from '@stellar/stellar-sdk';
import { toTiptoeError } from './errors.ts';
import { TiptoeError, type TxResult } from './types.ts';

export const PASSPHRASE = Networks.TESTNET;
export const server = new rpc.Server('https://soroban-testnet.stellar.org');

/** Stops a fee spike from draining an account: 5 XLM is far above any call here. */
const MAX_FEE = 50_000_000;
const TIMEOUT_SECONDS = 60;

/** The network's limit on how far ahead an entry can be paid for, less one: about 180 days. */
export const MAX_LEDGERS = 3_110_399;

/** A fund's record can grow by a loss or a year between simulating a call and running it.
 * This is room for that. What is not used costs next to nothing. */
const SPARE = { instructions: 1_000_000, writeBytes: 500, fee: 100_000 };

/** Reads need a source account in the envelope, but it is never looked up or charged. */
const NOBODY = StrKey.encodeEd25519PublicKey(new Uint8Array(32));

export const txUrl = (txHash: string) => `https://stellar.expert/explorer/testnet/tx/${txHash}`;

/** Where a contract lands when `deployer` creates it with `salt`. */
export function contractAddress(deployer: Address, salt: Uint8Array): string {
  const preimage = xdr.HashIdPreimage.envelopeTypeContractId(
    new xdr.HashIdPreimageContractId({
      networkId: hash(PASSPHRASE),
      contractIdPreimage: xdr.ContractIdPreimage.contractIdPreimageFromAddress(
        new xdr.ContractIdPreimageFromAddress({ address: deployer.toScAddress(), salt }),
      ),
    }),
  );
  return StrKey.encodeContract(hash(preimage.toXdr()));
}

export function build(source: Account, operation: xdr.Operation, resources?: xdr.SorobanTransactionData) {
  const builder = new TransactionBuilder(source, { fee: '1000', networkPassphrase: PASSPHRASE })
    .addOperation(operation)
    .setTimeout(TIMEOUT_SECONDS);
  if (resources) builder.setSorobanData(resources);
  return builder.build();
}

async function simulate(tx: Transaction) {
  // The public server turns requests away when it is busy. Simulating changes nothing,
  // so asking once more is safe.
  const result = await server.simulateTransaction(tx).catch(async () => {
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    return server.simulateTransaction(tx);
  });
  if (rpc.Api.isSimulationError(result)) throw toTiptoeError(result.error);
  return result;
}

/** Asks a contract a question without sending a transaction. */
export async function read(contractId: string, method: string, ...args: xdr.ScVal[]) {
  const operation = new Contract(contractId).call(method, ...args);
  const { result } = await simulate(build(new Account(NOBODY, '0'), operation));
  return result!.retval;
}

function withRoom(simulated: rpc.Api.SimulateTransactionSuccessResponse, spare: typeof SPARE) {
  const { resources, resourceFee } = simulated.transactionData.build();
  simulated.transactionData
    .setResources(
      resources.instructions + spare.instructions,
      resources.diskReadBytes,
      resources.writeBytes + spare.writeBytes,
    )
    .setResourceFee(resourceFee + BigInt(spare.fee));
  return simulated;
}

/** Prepares, signs, sends and waits. Throws a TiptoeError unless it succeeded. */
export async function submit(
  source: string,
  operation: xdr.Operation,
  sign: (tx: Transaction) => Promise<Transaction | void>,
  {
    resources,
    maxFee = MAX_FEE,
    spare,
  }: {
    resources?: xdr.SorobanTransactionData;
    maxFee?: number;
    /** More room than usual, for a call that may do more work when it runs than when it was simulated. */
    spare?: Partial<typeof SPARE>;
  } = {},
): Promise<TxResult & { returned?: xdr.ScVal }> {
  const tx = build(await server.getAccount(source), operation, resources);
  const prepared = rpc.assembleTransaction(tx, withRoom(await simulate(tx), { ...SPARE, ...spare })).build();
  if (Number(prepared.fee) > maxFee) {
    throw new TiptoeError('network', 'Network fees are unusually high. Try again later.');
  }
  return send((await sign(prepared)) ?? prepared);
}

export async function send(tx: Transaction) {
  const sent = await server.sendTransaction(tx);
  if (sent.status !== 'PENDING') {
    throw new TiptoeError('network', `The network did not take the transaction (${sent.status}).`);
  }
  return confirm(sent.hash);
}

/** The transaction is in a ledger, and it changed nothing. */
export class FailedOnLedger extends TiptoeError {
  constructor(txHash: string) {
    super('network', `The network could not complete transaction ${txHash}. Nothing has changed. Please try again.`);
  }
}

/** Waits for a transaction to be in a ledger. */
export async function confirm(txHash: string): Promise<TxResult & { returned?: xdr.ScVal }> {
  const done = await server.pollTransaction(txHash, { attempts: TIMEOUT_SECONDS });
  if (done.status === rpc.Api.GetTransactionStatus.FAILED) throw new FailedOnLedger(txHash);
  if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new TiptoeError('network', `The network has not confirmed transaction ${txHash} yet.`);
  }
  return { txHash, url: txUrl(txHash), returned: done.returnValue };
}
