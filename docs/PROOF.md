# Proof

> Even if the AI's key is stolen, it cannot take money out, cannot leave the approved plan, and cannot lose more than the approved cap (default 2% in any 365 days) through trading.

Everything here was run on Stellar testnet on 24 December 2026. The attacks are failed transactions on the ledger, signed with the agent's real key, so you can check them without trusting us. Run it all yourself with `npm run setup` and `npm run e2e`; it takes about five minutes and prints its own links.

## Contracts

The same vault code is deployed three times. Real funds live in the first, with the live gold price. Demo funds, where a minute stands for a year, live in the other two, where prices replay what really happened from 1928 to 2025, one year a minute. The two replays run half a cycle apart, so one of them always has room for a new demo fund's whole life before it starts over.

| | |
|---|---|
| Vault | [`CAEXZO3TLVLLUGAILHEQM3SCZVBGCCBQD6DZCVDMQ5ZD6AEUD5C74SDI`](https://stellar.expert/explorer/testnet/contract/CAEXZO3TLVLLUGAILHEQM3SCZVBGCCBQD6DZCVDMQ5ZD6AEUD5C74SDI) |
| Prices | [`CAF6OUSAHGICAA4Y7AVXJX2VJZEFNYM54UMRPFQZ6JZ5DPOFVMLGQ4Z2`](https://stellar.expert/explorer/testnet/contract/CAF6OUSAHGICAA4Y7AVXJX2VJZEFNYM54UMRPFQZ6JZ5DPOFVMLGQ4Z2) |
| Demo vault a | [`CA2CZCLMRWG3NSD5AO7R2DGS6O7UZAOQLDV3VIQYYBIIF5364RTPH2MU`](https://stellar.expert/explorer/testnet/contract/CA2CZCLMRWG3NSD5AO7R2DGS6O7UZAOQLDV3VIQYYBIIF5364RTPH2MU) |
| Replayed prices a | [`CDPAWMBM2BS22CLZM677L3JK6S7VC4B4SB7YRNFVGBGXMMZGMC32OAY3`](https://stellar.expert/explorer/testnet/contract/CDPAWMBM2BS22CLZM677L3JK6S7VC4B4SB7YRNFVGBGXMMZGMC32OAY3) |
| Demo vault b | [`CAACGKOM7F6UMMLOKVHLVF7RCOPD6R333MN52TTXM2XVN7JHKCUH3EKT`](https://stellar.expert/explorer/testnet/contract/CAACGKOM7F6UMMLOKVHLVF7RCOPD6R333MN52TTXM2XVN7JHKCUH3EKT) |
| Replayed prices b | [`CBZIXDIOG4MX4QV7ZRDO4P5M3OP6FCSQAYQT6KIJALI3WXDHJ47N7BQX`](https://stellar.expert/explorer/testnet/contract/CBZIXDIOG4MX4QV7ZRDO4P5M3OP6FCSQAYQT6KIJALI3WXDHJ47N7BQX) |
| Burglar | [`CDDGX4DVJZHALA3H3BNK3PSWT4FVOVVAY4TRAARWSUVOK5BQPWBVQN36`](https://stellar.expert/explorer/testnet/contract/CDDGX4DVJZHALA3H3BNK3PSWT4FVOVVAY4TRAARWSUVOK5BQPWBVQN36) |

Each vault has its own three test markets (fair, costly, unfair) and test tokens. Those, and the hash of each contract's code, are in [`packages/sdk/src/deployments.ts`](../packages/sdk/src/deployments.ts). `stellar contract build --locked` (stellar CLI 30.0.1) gave the same seven hashes here. All three vaults have the same code hash, which you can check on each contract's page.

## One run, start to finish

`npm run e2e` opened fund a6, a demo fund in demo vault a. Its prices replayed 1963 onwards. Its plan was written by OpenAI's GPT-6 Luna from a family's words (the script printed `ai: 2 stages, $980.53 a month`).

| What was tried | What happened | Transaction |
|---|---|---|
| Parent opens the fund with an ML-DSA-65 key | Opened. The vault created an account only that key controls | [`83d5f882…`](https://stellar.expert/explorer/testnet/tx/83d5f882b04b671216ad0229accde9b1ef0da9065f47f65313a046d652c4807d) |
| Family adds $1,000 | Added | [`f140d590…`](https://stellar.expert/explorer/testnet/tx/f140d590bc651e83128217213b3f54fb44267ead217b8a9c1b7a20e8a6762ef3) |
| Agent buys bills, stocks and gold | Three trades, the last one linked. The mix ended inside the plan | [`abfe2550…`](https://stellar.expert/explorer/testnet/tx/abfe25508eb654ed5f4229963047deccefb170879b2502f2344e1cb0c5e97473) |
| **Stolen agent key** takes the money | Failed: the parent's account did not approve it | [`96152b48…`](https://stellar.expert/explorer/testnet/tx/96152b48fd2eb1630ede8bf73e0a09b65bb127da0a42f92477d3ccc7bbf83cf4) |
| **Stolen agent key** trades at a market that keeps 5% | Failed: `BadPrice` | [`3c95e2e2…`](https://stellar.expert/explorer/testnet/tx/3c95e2e27faa5d335ce3ae5b6196d6d95414c427f92a8377c1450d3975097332) |
| **Stolen agent key** turns all the bills into stocks | Failed: `OutsidePlan` | [`6257390f…`](https://stellar.expert/explorer/testnet/tx/6257390f50cf570692ee4d7f9fc5db9d4b08a598f7b0ed7033a49662a9075041) |
| **Stolen agent key** trades back and forth to burn the money in costs | 22 trades went through. With the year’s trading losses at 1.90%, the next one failed: `LossCap` | [`4c067e81…`](https://stellar.expert/explorer/testnet/tx/4c067e81f098eab5568b7370ca5945a0e7819df71bfbba62b3733a3d5743c36c) |
| The parent's own key, before the unlock date | Failed: `Locked` | [`2e63df3f…`](https://stellar.expert/explorer/testnet/tx/2e63df3fc5a3e8ca1db088d1984eee29e0f40e498eafc67b5363143e9944788e) |
| Somebody else's ML-DSA-65 key | Failed: the parent's account did not accept the signature | [`170f9761…`](https://stellar.expert/explorer/testnet/tx/170f9761abf3df028929289b03f2e0e3ae16bc3a868facdf7816c349981963cb) |
| Family promises $25 a month | Set up | [`a3e0b6af…`](https://stellar.expert/explorer/testnet/tx/a3e0b6afdd3f1f63c044a1ccadb3e8b8abc4b9c2710977167e5036b147d90d16) |
| The keeper collects the first gift | $25 arrived | [`ca8808dc…`](https://stellar.expert/explorer/testnet/tx/ca8808dc5822acc7536a2d612ef3c2fa55602b2dbcc410aed12e390baf656edb) |
| **Stolen agent key** takes the money after the unlock date | Failed: the parent's account did not approve it | [`6a65d754…`](https://stellar.expert/explorer/testnet/tx/6a65d7546c104af72de4e9379546c84311ec85fbf66e912633ad6e039bc1a2b7) |
| Parent's key, after the unlock date | Everything the fund held, worth $1,210.06 after $1,025 put in, went to the address the parent chose | [`9f19e9ed…`](https://stellar.expert/explorer/testnet/tx/9f19e9ed71521df0078b1f233f820f2694b55bf1f03e04fe9766524e868d9062) |

The fund grew because of where its replay happened to start. Stocks rose in 1963, 1964 and 1965 before falling in 1966, and bills paid 3% to 5% a year. Gold hardly moved, because the US government fixed its price in those years. A different stretch would have ended lower, and some end below what was put in.

The two rows about opening early use the same call as the app. On a demo fund's Safety tab a parent can ask for the money early with their own key, then with a new ML-DSA-65 key, and gets the same two answers with a link to each failed transaction.

A wallet would normally refuse to send a transaction that is bound to fail. For the attacks the script writes the transaction by hand so that the refusal is recorded. The reason is in the transaction's diagnostic events; the numbers match `VaultError` in [`contracts/vault/src/lib.rs`](../contracts/vault/src/lib.rs).

## Tests

`npm test` runs 45 Rust tests and 68 TypeScript tests.

One Rust test, `nothing_anyone_does_breaks_the_promise`, plays 500 random sequences of 80 steps: gifts, trades at all three markets, price moves, passing time, changed plans and stolen keys. After every step it checks that only the parent's key ever took money out, that no trade left the plan, and that trading never lost more than the cap. 3,592 trades went through. To check the test itself, we removed the loss cap, the plan check and the balance check from the vault, one at a time. It failed each time.

## Prices

| Where | Asset | Price | Where from |
|---|---|---|---|
| Real funds | Gold | Live | Reflector's testnet feed, [`CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W`](https://stellar.expert/explorer/testnet/contract/CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W), posted every 5 minutes |
| Real funds | Stocks, bills | Simulated | Worked out on chain from the clock. We found no testnet feed for either |
| Demo funds | Stocks, bills, gold | Replayed | What the S&P 500 with dividends, 3-month US treasury bills and gold returned in each calendar year from 1928 to 2025, one year a minute. Inside a year the price moves in a straight line, which the real ones did not |
| Both | Test dollar | Simulated | Always $1 |

The yearly returns are from Aswath Damodaran's table at NYU Stern, read on 24 December 2026, and are kept in one file, [`packages/sdk/src/history.ts`](../packages/sdk/src/history.ts). `npm run deploy` gives them to the replay contract once and then reads them back to check them. Anyone can read them from the contract with its `returns` function, and nobody holds a key that can change them.

On the day we checked, Reflector's testnet gold price kept its 5-minute timestamps but had not changed for about 16 hours, and was about 1.7% below its mainnet price.

## What this does not prove

- **Bad timing is not covered.** The cap counts what a trade loses against the market price at that moment. A thief could still sell before a rise and buy before a fall, inside the plan's ranges.
- **The cap can be lost.** A thief can burn up to the cap every year until the parent turns the agent off.
- **The vault believes its price feed.** If Reflector reported a wrong gold price, the vault would accept trades at it. There is no second source.
- **The rules cannot be fixed after deployment.** Nobody can change them, including us, so a bug would stay.
- **Nobody outside the team has audited this code.**
- **A replayed past is not a forecast.** The demo shows what one stretch of years did to a fund. It says nothing about the years ahead.
- **The AI's plan is checked, not proven wise.** Code rejects any plan the contract would reject and works out the money figures itself, but whether a mix suits a family is the parent's call.
