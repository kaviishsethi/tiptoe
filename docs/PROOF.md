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

`npm run e2e` opened fund b2, a demo fund in demo vault b. Its prices replayed 1973 onwards. Its plan was written by OpenAI's GPT-6 Luna from a family's words (the script printed `ai: 2 stages, $980.53 a month`).

| What was tried | What happened | Transaction |
|---|---|---|
| Parent opens the fund with an ML-DSA-65 key | Opened. The vault created an account only that key controls | [`30d53032…`](https://stellar.expert/explorer/testnet/tx/30d53032048c3873a18aa5e1547d4a3722705a80ce8281474ccd571f23e7137a) |
| Family adds $1,000 | Added | [`3d919757…`](https://stellar.expert/explorer/testnet/tx/3d91975706ac036bacfadb6464090f1554895f940f0abde5fc6ad69577b34096) |
| Agent buys bills, stocks and gold | Three trades, the last one linked. The mix ended inside the plan | [`d09715cd…`](https://stellar.expert/explorer/testnet/tx/d09715cd3bbc2872c638ea9cd5b129e17fd3ac783f604806f049f600cb69a39e) |
| **Stolen agent key** takes the money | Failed: the parent's account did not approve it | [`125141b4…`](https://stellar.expert/explorer/testnet/tx/125141b47988fd600ada90d5dc2c6b8b713a3748a89f14f82de8f17407c70f38) |
| **Stolen agent key** trades at a market that keeps 5% | Failed: `BadPrice` | [`343e8850…`](https://stellar.expert/explorer/testnet/tx/343e885053bc860a3faa8abec13c34e7e7dc8cf14eb8cbb1c8b40c2acbe4ddd2) |
| **Stolen agent key** turns all the bills into stocks | Failed: `OutsidePlan` | [`0297f39d…`](https://stellar.expert/explorer/testnet/tx/0297f39d7db7e5d0e0606237e65ddf7e9fbbf3eb1fd6d2a29ec701b429f36b9f) |
| **Stolen agent key** trades back and forth to burn the money in costs | 23 trades went through. With the year’s trading losses at 1.94%, the next one failed: `LossCap` | [`4efe14d9…`](https://stellar.expert/explorer/testnet/tx/4efe14d913c0c2fa7c61d5c65744cb8d05cf9a792505d4e4545e930f00768bb0) |
| The parent's own key, before the unlock date | Failed: `Locked` | [`e9dfc785…`](https://stellar.expert/explorer/testnet/tx/e9dfc785055a4e0e91933b80d7e2b38950e2fd83a435a5a11e7cd9677e5284e1) |
| Somebody else's ML-DSA-65 key | Failed: the parent's account did not accept the signature | [`83db728e…`](https://stellar.expert/explorer/testnet/tx/83db728e698a83a79c008c78c0817cf4adb761f224ddf52bf730a5aaa3205226) |
| Family promises $25 a month | Set up | [`eaf2de57…`](https://stellar.expert/explorer/testnet/tx/eaf2de57c0821a7ffeb3db0dbfd51fd0b025ed5e6e2655f0ff900cf525a7c274) |
| The keeper collects the first gift | $25 arrived | [`7e207149…`](https://stellar.expert/explorer/testnet/tx/7e20714936954591c69afdb12bb22d9e8002409b05c5d0bc1aa3dde400047163) |
| **Stolen agent key** takes the money after the unlock date | Failed: the parent's account did not approve it | [`e1fd5b6b…`](https://stellar.expert/explorer/testnet/tx/e1fd5b6b1b880ce5230510f62f00101c34fdc3cf17b80db470711b885a154d01) |
| Parent's key, after the unlock date | Everything the fund held, worth $1,245.87 after $1,025 put in, went to the address the parent chose | [`c20cc7eb…`](https://stellar.expert/explorer/testnet/tx/c20cc7ebe9d2ec1a999c423a2f4a7674c1491480b4a62682604a1f6966941cac) |

The fund grew because of where its replay happened to start. In 1973 and 1974 stocks fell hard, but gold rose steeply and bills paid about 7% a year, so this mix came out ahead. A different stretch would have ended lower, and some end below what was put in.

A wallet would normally refuse to send a transaction that is bound to fail. For the attacks the script writes the transaction by hand so that the refusal is recorded. The reason is in the transaction's diagnostic events; the numbers match `VaultError` in [`contracts/vault/src/lib.rs`](../contracts/vault/src/lib.rs).

## Tests

`npm test` runs 45 Rust tests and 67 TypeScript tests.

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
