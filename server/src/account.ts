import { Keypair, type Transaction, type xdr } from '@stellar/stellar-sdk';
import { FailedOnLedger, submit } from '@tiptoe/sdk/internal';

/**
 * One of the server's own testnet accounts. Its transactions go out one at a time,
 * because the network numbers them and takes one contract call per account per ledger.
 */
export class ServerAccount {
  readonly address: string;
  readonly #key: Keypair;
  #last: Promise<unknown> = Promise.resolve();

  constructor(secret: string) {
    this.#key = Keypair.fromSecret(secret);
    this.address = this.#key.publicKey();
  }

  sign = async (tx: Transaction) => tx.sign(this.#key);

  /** Waits its turn, then holds the account until `work` is done. */
  exclusive<T>(work: () => Promise<T>): Promise<T> {
    const turn = this.#last.then(work);
    this.#last = turn.catch(() => undefined);
    return turn;
  }

  /**
   * Only for use inside `exclusive`. A call can pass in simulation and still fail if, say,
   * a new price was posted in between. That changes nothing, so it is safe to try again
   * once, and if there is a lasting reason the second simulation says what it is.
   */
  sendNow = (operation: xdr.Operation, options?: Parameters<typeof submit>[3]) => {
    const attempt = () => submit(this.address, operation, this.sign, options);
    return attempt().catch((error) => {
      if (error instanceof FailedOnLedger) return attempt();
      throw error;
    });
  };

  send = (operation: xdr.Operation) => this.exclusive(() => this.sendNow(operation));
}
