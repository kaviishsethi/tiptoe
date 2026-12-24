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
  const result = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(result)) throw toTiptoeError(result.error);
  return result;
}

/** Asks a contract a question without sending a transaction. */
export async function read(contractId: string, method: string, ...args: xdr.ScVal[]) {
  const operation = new Contract(contractId).call(method, ...args);
  const { result } = await simulate(build(new Account(NOBODY, '0'), operation));
  return result!.retval;
}

/** Prepares, signs, sends and waits. Throws a TiptoeError unless it succeeded. */
export async function submit(
  source: string,
  operation: xdr.Operation,
  sign: (tx: Transaction) => Promise<Transaction | void>,
  { resources, maxFee = MAX_FEE }: { resources?: xdr.SorobanTransactionData; maxFee?: number } = {},
): Promise<TxResult & { returned?: xdr.ScVal }> {
  const tx = build(await server.getAccount(source), operation, resources);
  const prepared = rpc.assembleTransaction(tx, await simulate(tx)).build();
  if (Number(prepared.fee) > maxFee) {
    throw new TiptoeError('network', 'Network fees are unusually high. Try again later.');
  }
  return send((await sign(prepared)) ?? prepared);
}

async function send(tx: Transaction) {
  const sent = await server.sendTransaction(tx);
  if (sent.status !== 'PENDING') {
    throw new TiptoeError('network', `The network did not take the transaction (${sent.status}).`);
  }
  const done = await server.pollTransaction(sent.hash, { attempts: TIMEOUT_SECONDS });
  if (done.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new TiptoeError('network', `Transaction ${sent.hash} did not go through (${done.status}).`);
  }
  return { txHash: sent.hash, url: txUrl(sent.hash), returned: done.returnValue };
}
