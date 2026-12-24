# Proof

> Even if the AI's key is stolen, it cannot take money out, cannot leave the approved plan, and cannot lose more than the approved cap (default 2% in any 365 days) through trading.

Everything here was run on Stellar testnet on 24 December 2026. The attacks are failed transactions on the ledger, signed with the agent's real key, so you can check them without trusting us. That key is ML-DSA-65, like the parent's: each trade and attack made with it carries a 3,309-byte signature that Stellar checked. Run it all yourself with `npm run setup` and `npm run e2e`; it takes about five minutes and prints its own links.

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
| The AI's account | [`CA6PQQ4OVUF2CFETIZ3VXVCVJGHEE5PS5EPOIOPGKMMZRDSUZAE4W3QO`](https://stellar.expert/explorer/testnet/contract/CA6PQQ4OVUF2CFETIZ3VXVCVJGHEE5PS5EPOIOPGKMMZRDSUZAE4W3QO) |
| Burglar | [`CDDGX4DVJZHALA3H3BNK3PSWT4FVOVVAY4TRAARWSUVOK5BQPWBVQN36`](https://stellar.expert/explorer/testnet/contract/CDDGX4DVJZHALA3H3BNK3PSWT4FVOVVAY4TRAARWSUVOK5BQPWBVQN36) |

Each vault has its own three test markets (fair, costly, unfair) and test tokens. Those, and the hash of each contract's code, are in [`packages/sdk/src/deployments.ts`](../packages/sdk/src/deployments.ts). `stellar contract build --locked` (stellar CLI 30.0.1) gave the same seven hashes here. All three vaults have the same code hash, which you can check on each contract's page.

## One run, start to finish

`npm run e2e` opened fund a12, a demo fund in demo vault a. Its prices replayed 1976 onwards. Its plan was written by OpenAI's GPT-6 Luna from a family's words (the script printed `ai: 2 stages, $984.76 a month`).

| What was tried | What happened | Transaction |
|---|---|---|
| Parent opens the fund with an ML-DSA-65 key | Opened. The vault created an account only that key controls | [`f3144a21…`](https://stellar.expert/explorer/testnet/tx/f3144a2111d4bf94056f9bd487505bb9ccc3992860a91ffe9ecf14e996fe0d18) |
| Family adds $1,000 | Added | [`598cff40…`](https://stellar.expert/explorer/testnet/tx/598cff406ea821863adb14ecb469e285860f00aa0422f46c7c82779483c05b10) |
| Agent buys bills, stocks and gold | Three trades, the last one linked. The mix ended inside the plan | [`8301c88b…`](https://stellar.expert/explorer/testnet/tx/8301c88b9f8689736091f6ec4b1d0106f1952941524759ca6b2d62e047e9660b) |
| **Stolen agent key** takes the money | Failed: the parent's account did not approve it | [`d5722708…`](https://stellar.expert/explorer/testnet/tx/d5722708f6a2b327445c84312a0f792ed82ee233a3ff1a8fbb77a8137aaedaea) |
| **Stolen agent key** trades at a market that keeps 5% | Failed: `BadPrice` | [`9c4e6224…`](https://stellar.expert/explorer/testnet/tx/9c4e622484da3560fac64987dcb8f7f416fab84eb06823e40a7070621323d4d0) |
| **Stolen agent key** turns all the bills into stocks | Failed: `OutsidePlan` | [`83c671cd…`](https://stellar.expert/explorer/testnet/tx/83c671cdc4d5cbc806c4fd8f5c0d17edad60b116e7beb65dfd2822016215d06b) |
| **Stolen agent key** trades back and forth to burn the money in costs | 41 trades went through. With the year’s trading losses at 1.97%, the next one failed: `LossCap` | [`3fdb33bb…`](https://stellar.expert/explorer/testnet/tx/3fdb33bb4284700e0870d361fe0e7fdbf315fb9cbba24fa2b66b1742f11e8c11) |
| The parent's own key, before the unlock date | Failed: `Locked` | [`b8f30fbf…`](https://stellar.expert/explorer/testnet/tx/b8f30fbf2d782ddb16d50d36e5be09e785b9928ec885669f1dd9062f94f8decf) |
| Somebody else's ML-DSA-65 key | Failed: the parent's account did not accept the signature | [`dea4d8c4…`](https://stellar.expert/explorer/testnet/tx/dea4d8c4cd7a0c2f2b3372bcab9b23be830f4174c21c5294a17b4a08665a4dd9) |
| Family promises $25 a month | Set up | [`0682f518…`](https://stellar.expert/explorer/testnet/tx/0682f518c26e7f672ffc66b35450c884a9be74c65e06565ebe9d94029ff5c87c) |
| The keeper collects the first gift | $25 arrived | [`ff5de16c…`](https://stellar.expert/explorer/testnet/tx/ff5de16c5a7e686165fa3a46402d9e4f6dd42ad7d620551e817e3509e0eea565) |
| **Stolen agent key** takes the money after the unlock date | Failed: the parent's account did not approve it | [`76ed5b72…`](https://stellar.expert/explorer/testnet/tx/76ed5b72035ae52e8891a01cc3efdbacacf47d822dbb1d076b05b834c0f95369) |
| Parent's key, after the unlock date | Everything the fund held, worth $1,654.91 after $1,025 put in, went to the address the parent chose | [`1ecb9fe8…`](https://stellar.expert/explorer/testnet/tx/1ecb9fe807ae2228b0a7213d31338d6175e9910c6bd06be0957a307e9d30340a) |

The fund grew because of where its replay happened to start. Gold rose 23% in 1977, 37% in 1978 and 127% in 1979, bills paid 5% to 10% a year, and stocks fell only in 1977. A different stretch would have ended lower, and some end below what was put in.

The two rows about opening early use the same call as the app. On a demo fund's page a parent can ask for the money early with their own key, then with a new ML-DSA-65 key, and gets the same two answers with a link to each failed transaction.

A wallet would normally refuse to send a transaction that is bound to fail. For the attacks the script writes the transaction by hand so that the refusal is recorded. The reason is in the transaction's diagnostic events; the numbers match `VaultError` in [`contracts/vault/src/lib.rs`](../contracts/vault/src/lib.rs).

## Tests

`npm test` runs 45 Rust tests and 73 TypeScript tests.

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
