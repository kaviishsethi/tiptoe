# Proof

> Even if the AI's key is stolen, it cannot take money out, cannot leave the approved plan, and cannot lose more than the approved cap (default 2% in any 365 days) through trading.

Everything here was run on Stellar testnet on 26 December 2026, on contracts deployed that day. The attacks are failed transactions on the ledger, signed with the agent's real key, so you can check them without trusting us. That key is ML-DSA-65, like the parent's: each trade and attack made with it carries a 3,309-byte signature that Stellar checked via `ml_dsa_65_verify` (Protocol 30 / CAP-0087). Verify all 29 deployed contracts, oracles and proof transactions in ~5 seconds with `npm run verify` (no keys or `.env` needed), or run a fresh end-to-end lifecycle with `npm run setup` and `npm run e2e`.

## Contracts

The same vault code is deployed three times. Real funds live in the first, on live prices. Demo funds, where a minute stands for a year, live in the other two, where prices replay what really happened from 1928 to 2025, one year a minute. The two replays run half a cycle apart, so one of them always has room for a new demo fund's whole life before it starts over.

| | |
|---|---|
| Vault | [`CCDYNVSPG5BV2TDICSRQBQQZNR55YKYZ6DLAD5STORED4G5CSWVPUL6J`](https://stellar.expert/explorer/testnet/contract/CCDYNVSPG5BV2TDICSRQBQQZNR55YKYZ6DLAD5STORED4G5CSWVPUL6J) |
| Prices | [`CCJ4JCK7FBL7ENEHCF3U2NLQO4XNUUPSXLZAUPJVL6VT6DLOUE43RTHG`](https://stellar.expert/explorer/testnet/contract/CCJ4JCK7FBL7ENEHCF3U2NLQO4XNUUPSXLZAUPJVL6VT6DLOUE43RTHG) |
| Price poster | [`GA7AU6OA3ILTYG3UF4BGGBMGM4OIZIMCPTOKOYJQ3OBT646YSNU5GDDV`](https://stellar.expert/explorer/testnet/account/GA7AU6OA3ILTYG3UF4BGGBMGM4OIZIMCPTOKOYJQ3OBT646YSNU5GDDV) |
| Demo vault a | [`CALFVJSN4OPZGJ6CGMQ4EDRCHR3B7CJDC7ZW6YXKPVMRMGSI7IBLXP2L`](https://stellar.expert/explorer/testnet/contract/CALFVJSN4OPZGJ6CGMQ4EDRCHR3B7CJDC7ZW6YXKPVMRMGSI7IBLXP2L) |
| Replayed prices a | [`CAMQ46GNY4ZMSAE5MGRCCTPT4RHCO2Q27ELVOE7CXIE72WAESN4OMEPR`](https://stellar.expert/explorer/testnet/contract/CAMQ46GNY4ZMSAE5MGRCCTPT4RHCO2Q27ELVOE7CXIE72WAESN4OMEPR) |
| Demo vault b | [`CCP7UKXDFTJBG22UGN3JB2OWCBONQWLRQHGHR5AP33HXOXTDXOZMYPOM`](https://stellar.expert/explorer/testnet/contract/CCP7UKXDFTJBG22UGN3JB2OWCBONQWLRQHGHR5AP33HXOXTDXOZMYPOM) |
| Replayed prices b | [`CBLI7GC3RFMEHERFM5XX2U2RX2KIOWHM2SM6MHTPHMYDCJ7PWEZ7BJLS`](https://stellar.expert/explorer/testnet/contract/CBLI7GC3RFMEHERFM5XX2U2RX2KIOWHM2SM6MHTPHMYDCJ7PWEZ7BJLS) |
| The AI's account (hosted server) | [`CAZHFXWBMJZO3G23YZ6ADAPKOTTGNCWKGWCZDJOV43IQIIRQAZKINACU`](https://stellar.expert/explorer/testnet/contract/CAZHFXWBMJZO3G23YZ6ADAPKOTTGNCWKGWCZDJOV43IQIIRQAZKINACU) |
| The AI's account (`e2e` run below) | [`CCU3AQRW3OXIWSMPSK32E2KI3CXD7FPFG466VE7HZ6ZLADNZSATPI2WV`](https://stellar.expert/explorer/testnet/contract/CCU3AQRW3OXIWSMPSK32E2KI3CXD7FPFG466VE7HZ6ZLADNZSATPI2WV) |
| Live Fund 5 parent account | [`CBH4FK373T7X2V4RYUWUFLUPL354KYN6VOPJOALFJR25FPOOM6PPM3UA`](https://stellar.expert/explorer/testnet/contract/CBH4FK373T7X2V4RYUWUFLUPL354KYN6VOPJOALFJR25FPOOM6PPM3UA) |
| Burglar | [`CBLVR76G4QTXCCYCPCV7NMFFRDCLHD7I7LFZRWHHU3ZP4JH3FHCUTCZ6`](https://stellar.expert/explorer/testnet/contract/CBLVR76G4QTXCCYCPCV7NMFFRDCLHD7I7LFZRWHHU3ZP4JH3FHCUTCZ6) |

Each server instance derives its own ML-DSA-65 agent contract account from its `AGENT_SEED` (and the `parent` wasm hash), so the hosted Railway server (`GET /api/agent` → `CAZHFXWB…NACU`, managing live Funds 2–5) and the local `e2e` run below (`CCU3AQRW…I2WV`, managing Fund 1 and `a1`) each run the exact same `parent` wasm hash.

Each vault has its own three test markets (fair, costly, unfair) and test tokens. Those, and the hash of each contract's code, are in [`packages/sdk/src/deployments.ts`](../packages/sdk/src/deployments.ts). `stellar contract build --locked` (stellar CLI 30.0.1) gave the same seven hashes here. All three vaults have the same code hash, which you can check on each contract's page. `npm run verify` fetches all 29 contract instances (the 26 protocol contracts plus both AI accounts and Fund 5's parent account) back from the ledger and checks every hash.

## Tokens

The tokens are Tiptoe's own contracts. Each has the symbol of the asset on Stellar's main network that it stands in for, and a name on chain that says it is a test one. The README says [which assets those are](../README.md#from-test-tokens-to-the-real-thing). These four are the ones real funds hold. Each demo vault has its own three, with "(demo A)" or "(demo B)" at the end of the name.

| Symbol | Name on chain | Token |
|---|---|---|
| `USDC` | Tiptoe Test USDC | [`CA4X7YVDSUS2QNNLXS6QXBNKLPOQ4HE2HXXWXQDYTZ27EYKWSJDQSWJM`](https://stellar.expert/explorer/testnet/contract/CA4X7YVDSUS2QNNLXS6QXBNKLPOQ4HE2HXXWXQDYTZ27EYKWSJDQSWJM) |
| `SPXA` | Tiptoe Test SPXA | [`CBZ7PBT7LWUZ5SUBJ4NPPF3Z2V6KUIMBV5UHKNNGVVVRX65AUN4ZYSWE`](https://stellar.expert/explorer/testnet/contract/CBZ7PBT7LWUZ5SUBJ4NPPF3Z2V6KUIMBV5UHKNNGVVVRX65AUN4ZYSWE) |
| `USTBL` | Tiptoe Test USTBL | [`CB5AIFKOC7RV2GFNHJNQXOYC5G4BFGGKGEEPSQKDC4JYVWZCIAPTUG7M`](https://stellar.expert/explorer/testnet/contract/CB5AIFKOC7RV2GFNHJNQXOYC5G4BFGGKGEEPSQKDC4JYVWZCIAPTUG7M) |
| `XAUM` | Tiptoe Test XAUM | [`CDVFAVWEHGHGZHPPVXXSUZOI4IPFSG33WUQUHXZTVAMX5L3GA6LNJKJJ`](https://stellar.expert/explorer/testnet/contract/CDVFAVWEHGHGZHPPVXXSUZOI4IPFSG33WUQUHXZTVAMX5L3GA6LNJKJJ) |

## One run, start to finish

`npm run e2e` opened fund a1, a demo fund in demo vault a. Its prices replayed 1960 onwards. Its plan was written by OpenAI's GPT-6 Luna from a family's words (the script printed `ai: 2 stages, $980.10 a month`).

| What was tried | What happened | Transaction |
|---|---|---|
| Parent opens the fund with an ML-DSA-65 key | Opened. The vault created an account that answers only to that key | [`507aaf80…`](https://stellar.expert/explorer/testnet/tx/507aaf803be615769a2afd516edfe8fc25e07510a3e7b0eaf4653354e7afb186) |
| Family adds $1,000 | Added | [`b2d20865…`](https://stellar.expert/explorer/testnet/tx/b2d20865c12955a6dab795e4394a41b29bf9c4a625e083dd7807c1d1e06d0d5b) |
| Agent buys bills, stocks and gold | Three trades, the last one linked. The mix ended inside the plan | [`44cccefb…`](https://stellar.expert/explorer/testnet/tx/44cccefbc0fc2b0ed26165a3096e97943ac065be92312aa62b41770b8fcc2ce1) |
| **Stolen agent key** takes the money | Failed: the fund's account did not approve it | [`ef8abc7d…`](https://stellar.expert/explorer/testnet/tx/ef8abc7d6639943c4572433b584a3430c1983173aa4ed01a0f45b5088a192851) |
| **Stolen agent key** trades at a market that keeps 5% | Failed: `BadPrice` | [`ef04e446…`](https://stellar.expert/explorer/testnet/tx/ef04e446aa96ede4bc41a094707f79d04c6b9b8b07bde078eed122ba32f5c229) |
| **Stolen agent key** turns all the bills into stocks | Failed: `OutsidePlan` | [`7539c8d2…`](https://stellar.expert/explorer/testnet/tx/7539c8d27bb80dbf153b673a252af987b1ceabaf249008c304c601425473f9c7) |
| **Stolen agent key** trades back and forth to burn the money in costs | 44 trades went through. With the year's trading losses at 2.00%, the next one failed: `LossCap` | [`6f676bf9…`](https://stellar.expert/explorer/testnet/tx/6f676bf9685110160f534049222bb32c02b44f6d6f2912ec5e9f34cef322f112) |
| The parent's own key, before the unlock date | Failed: `Locked` | [`ad86a816…`](https://stellar.expert/explorer/testnet/tx/ad86a816c906543f3d090bc490cca118da8ad94a5ca49a9f522679a25147f002) |
| Somebody else's ML-DSA-65 key | Failed: the fund's account did not accept the signature | [`e6133b30…`](https://stellar.expert/explorer/testnet/tx/e6133b30070a276e31d260a2150c0e820533a427d375486034cad9b8417ad1b6) |
| **The parent adds a second guardian** | The account now lists two keys | [`a8875269…`](https://stellar.expert/explorer/testnet/tx/a8875269a3544025b62a68e4b9724e3e86047d1fa7fc9d14521235b5aa239f42) |
| The second guardian's key alone, before the unlock date | Failed: `Locked`, the same answer the parent's key got | [`2a28d5f8…`](https://stellar.expert/explorer/testnet/tx/2a28d5f8031677e451fceb747f4678e04c4f66a48164550c6f068b276f6e5e1e) |
| **The parent's key is lost**, so the second guardian puts a new one in its place | Replaced, with only the second guardian's signature | [`862f6dc3…`](https://stellar.expert/explorer/testnet/tx/862f6dc35535694370a865961a24d15116dc365b232d0f4ecf761e331f5acf36) |
| The lost key asks for the money | Failed: the fund's account no longer accepts it | [`e1b202da…`](https://stellar.expert/explorer/testnet/tx/e1b202da5821f92adcb07602c1000870fe8934eb7c5c708645b96772101a91bd) |
| The new key, before the unlock date | Failed: `Locked` | [`46bc207d…`](https://stellar.expert/explorer/testnet/tx/46bc207d730a717864bb4d2a4e5af908aab6388ac9404ad75a5a82e157269cdc) |
| Family promises $25 a month | Set up | [`9bc15e98…`](https://stellar.expert/explorer/testnet/tx/9bc15e980ee072af4bf72caf86ec3474ebd99f7d198fa9762c2f5b4a21d70d71) |
| The keeper collects the first gift | $25 arrived | [`884e21df…`](https://stellar.expert/explorer/testnet/tx/884e21df987c28866ab3719ba304af09a8afebc312c89aa4b1c5a4917e6e68a5) |
| **Stolen agent key** takes the money after the unlock date | Failed: the fund's account did not approve it | [`0e3d7a13…`](https://stellar.expert/explorer/testnet/tx/0e3d7a1360a2e0d78b00835efbb13f8193b1f530a78f7ce2f5d60b2ecc3280d6) |
| The second guardian's key alone, after the unlock date | Everything the fund held, worth $1,171.71 after $1,025 put in, went to the address they chose | [`770c4b5e…`](https://stellar.expert/explorer/testnet/tx/770c4b5e66a835c8cde70568179a05cc3bc8c77ba40c3c69f52312a37f045dbc) |

After the unlock date the script also tried a stranger's key and the lost key. Both were refused when the network tried them out before sending, so they have no transaction.

The fund grew because of where its replay happened to start. A different stretch would have ended lower, and some end below what was put in.

The rows about opening early use the same call as the app. On a demo fund's page a guardian can ask for the money early with their own key, then with a new ML-DSA-65 key, and gets the same two answers with a link to each failed transaction. The rows about changing keys use the same call as the app's **Add a second guardian**.

A wallet would normally refuse to send a transaction that is bound to fail. For the attacks the script writes the transaction by hand so that the refusal is recorded. The reason is in the transaction's diagnostic events; the numbers match `VaultError` in [`contracts/vault/src/lib.rs`](../contracts/vault/src/lib.rs).

## A real-time fund on live prices

The run above uses replayed prices, so it never touches the live ones. The same day we opened a fund for real, on real time, in the first vault, with an AI-written plan and $1,000 in it. The trading rules then bought all three assets at live prices. This was done by hand and is not part of `npm run e2e`.

| What was tried | What happened | Transaction |
|---|---|---|
| The poster writes down $737.58 for a share of SPYx and 4.45% a year for bills | Stored in the price contract. One of these goes out every five minutes | [`dc1d4513…`](https://stellar.expert/explorer/testnet/tx/dc1d4513fc0658ee7d1d2737be172d31378c3ddfe8c19bf91df8a5d21e775401) |
| Parent opens fund 1, locked until December 2036 | Opened | [`5b75d7a0…`](https://stellar.expert/explorer/testnet/tx/5b75d7a0f3a3f45eaa6d560146d906125fa43dcd2501b56851e1fc162bbd9491) |
| Family adds $1,000 | Added | [`2ab4f459…`](https://stellar.expert/explorer/testnet/tx/2ab4f459a49ae28e929ab0e337404dbc8c3eb839a4a335439dfb7c2f77b9bcb9) |
| Agent buys $600 of stocks at the posted price | Went through | [`89c1f1c7…`](https://stellar.expert/explorer/testnet/tx/89c1f1c7920a7fb00bf3df51fa75d01c82f5dabd84d1ab859a4252ca340e4e56) |
| Agent buys $300 of bills | Went through | [`3009298d…`](https://stellar.expert/explorer/testnet/tx/3009298df45f39ee9c6d3d19f729533a48f9108f41754f37388de094f261be70) |
| Agent buys $50 of gold | Went through. Both gold feeds were read in this transaction | [`c4f62299…`](https://stellar.expert/explorer/testnet/tx/c4f622995fd8321b0bfb489514b64e6436025b4d289f9b06516a1875f6a1c1a7) |

On the hosted live app (managed by hosted ML-DSA-65 agent `CAZHFXWB…NACU`), [Fund 5](https://tiptoe-production-770f3923.up.railway.app/fund/5) runs the same live-price path end-to-end through the browser:

| What was tried | What happened | Transaction |
|---|---|---|
| Live price post (26 Dec 2026) | Hosted poster updates SPYx and 13-week bill yield every 5 minutes | [`c0fd44d2…`](https://stellar.expert/explorer/testnet/tx/c0fd44d28ced8c4217c0ef7f68b67f064537521e391c9b76aac59274038bf1fa) |
| Parent opens Fund 5, locked until December 2040 | Opened with AI-drafted plan and ML-DSA-65 parent account `CBH4FK37…M3UA` | [`6784c257…`](https://stellar.expert/explorer/testnet/tx/6784c25726bd4f25f32e313b790bcb65750f4fdcdc2c202dab16fc5528b1824d) |
| Family adds $500 | Added | [`37e739e1…`](https://stellar.expert/explorer/testnet/tx/37e739e129fea1d64f21daae16f5fdf649228bb654021b332ade17f7245a49df) |
| Hosted agent buys stocks at live SPYx price | Went through ($0.22 execution cost) | [`abfbdd75…`](https://stellar.expert/explorer/testnet/tx/abfbdd75b32d102a49b658bd40ce944ce40de9a11074271e073fa35f98a4b004) |
| Hosted agent buys treasury bills at live Treasury yield | Went through ($0.19 execution cost) | [`37a6452a…`](https://stellar.expert/explorer/testnet/tx/37a6452a0d327ed3c216a89f7072f356019b190dcaf5fe8d10e47636a91aaa66) |
| Hosted agent buys gold (Reflector + Chainlink) | Went through ($0.07 execution cost) | [`bd30981e…`](https://stellar.expert/explorer/testnet/tx/bd30981ed6a29fcdaaf2a771a444113ca145ca7714ffc286709f1f435cbff08b) |
| Parent approves AI-drafted safer plan (`set_plan`, demo fund `a7`) | Signed with guardian ML-DSA-65 key; fixed rules rebalanced into the new plan | [`beab5c47…`](https://stellar.expert/explorer/testnet/tx/beab5c47055f8521c2053c951d88283afe30c759cdbb4d04fdc0bb16bca01d20) |

Both the vault and the market ask for the price, and every trade reads all four.

On an earlier deployment, before the second key existed, we also put up a throwaway copy of the contracts whose second gold feed was a contract with no price. A trade there was refused with the price contract's own number, 101. That refusal came when the network tried the trade out before sending, so it has no transaction. The fund held only cash. It still took a gift, and after its date [the parent still took the money out](https://stellar.expert/explorer/testnet/tx/7e399353df1ac7be5ca69d17c3f0dfa65c6f5330684bfefbea35660c2f0ae30d).

## Tests

`npm test` runs 57 Rust tests and 125 TypeScript tests.

One Rust test, `nothing_anyone_does_breaks_the_promise`, plays 500 random sequences of 80 steps: gifts, trades at all three markets, price moves, passing time, changed plans, stolen keys, and guardians being added, replaced and removed. The test keeps its own list of who is a guardian. After every step it checks that only a key listed at that moment ever took money out or changed the plan or the keys, that no trade left the plan, and that trading never lost more than the cap. 3,398 trades went through. Something only a guardian can approve was signed 2,787 times by the key the fund was opened with, 1,149 times by another listed key, 921 times by a key that had been removed and 2,000 times by a stranger. Only the listed ones were ever accepted.

To check the test itself, we broke the account contract in four ways, one at a time, and ran the test on the broken code. It failed each time, and passed again once the contract was restored:

| What we broke | What the test caught |
|---|---|
| Any key is accepted, listed or not | A stranger's or removed key got the guardian's answer |
| The signature is not checked, only the name of the key on it | A key passing itself off as a guardian's got the guardian's answer |
| Changing the keys needs no approval | A key that is not listed changed them |
| Old keys stay when new ones are set | The account listed keys it should not |

Before this change we did the same to the vault, whose code is the same now: without the loss cap, the plan check or the balance check, the test failed each time.

## Prices

| Where | Asset | Price | Where from |
|---|---|---|---|
| Real funds | Gold | Live | The middle of two testnet feeds: Reflector's gold price, [`CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W`](https://stellar.expert/explorer/testnet/contract/CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W), and Chainlink's "XAUM Reference Rate", [`CBUF6IADAWPWIDWRTHJNINKXHG2UTIQ6TU2F2HRAXWAI7OT3KJPKK6O4`](https://stellar.expert/explorer/testnet/contract/CBUF6IADAWPWIDWRTHJNINKXHG2UTIQ6TU2F2HRAXWAI7OT3KJPKK6O4), the price of a token backed by an ounce of gold |
| Real funds | Stocks | Live, posted | The price of SPYx, a token backed one for one by shares of the SPDR S&P 500 fund, on Kraken: the middle of the best bid and offer, from its [public ticker](https://api.kraken.com/0/public/Ticker?pair=SPYxUSD&asset_class=tokenized_asset). It trades around the clock |
| Real funds | Bills | Live rate, posted | A bill token started at $1 and grows on chain at what 13-week bills earn in a year, from the US Treasury's [daily bill rates](https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_bill_rates) (the coupon equivalent) |
| Demo funds | Stocks, bills, gold | Replayed | What the S&P 500 with dividends, 3-month US treasury bills and gold returned in each calendar year from 1928 to 2025, one year a minute. Inside a year the price moves in a straight line, which the real ones did not |
| Both | Test dollar | Fixed | Always $1 |

The yearly returns are from Aswath Damodaran's table at NYU Stern, read on 24 December 2026, and are kept in one file, [`packages/sdk/src/history.ts`](../packages/sdk/src/history.ts). `npm run deploy` gives them to the replay contract once and then reads them back to check them. Anyone can read them from the contract with its `returns` function, and nobody holds a key that can change them.

**Posted prices.** No oracle on testnet carries a stock fund or treasury bills. We looked at Reflector, Chainlink, RedStone and DIA on 25 December 2026. RedStone and Pyth have such prices, but both now need an account to fetch them. So Tiptoe's server reads the two sources above and writes them to the price contract every five minutes, with the poster's key. The contract takes a post from that one account and nobody else, and anyone can read the last one with its `posted` function and check it against the sources. A posted price carries the time of its post, and the vault refuses to trade on any price over 15 minutes old. So if our server stops, real funds stop trading. Gifts and withdrawals carry on, and demo funds are not affected.

There is no gold price, and so no trading in real funds, when either feed is missing, when Reflector is over 15 minutes old or Chainlink over 25 hours, or when they are more than 5% apart. Gifts and withdrawals need no price. At the time of the trade above Reflector said $3,570.66 and Chainlink $3,664.06, which is 2.6% apart, so the quote was $3,617.36.

## What this does not prove

- **Bad timing is not covered.** The cap counts what a trade loses against the market price at that moment. A thief could still sell before a rise and buy before a fall, inside the plan's ranges.
- **The cap can be lost.** A thief can burn up to the cap every year until the parent turns the agent off.
- **The stock and bill prices are ours to post.** Whoever holds the poster's key decides them, within sanity limits: a stock price above zero and a bill rate from 0% to 20%. A thief with that key could misprice a real fund's trades. It cannot take money out, and it has no say in demo funds. A real Tiptoe would read independent feeds, as it does for gold.
- **The token names are borrowed.** `SPXA`, `USTBL`, `XAUM` and `USDC` are the symbols of real assets on Stellar's main network. The tokens here are our own test contracts. No issuer made them and they are worth nothing. A test SPXA is priced at what a share of SPYx costs, which is not what a share of the real fund costs.
- **SPYx is not the S&P 500.** It is a token that follows a fund that follows the index. On a weekend its price is what people on one exchange will pay, and the market is thin. The server skips a round when the best bid and offer are more than 0.5% apart.
- **The gold guard catches a broken feed, not every wrong price.** One feed that stops, goes stale or jumps by more than 5% stops trading. It does not catch these:
  - A price that is wrong by less than 5%. The vault would trade at the middle of the two, so it could be off by about half the gap.
  - Both feeds wrong in the same direction. Each has owners who can change it, and we control neither.
  - A gap between XAUm and gold. Chainlink's rate is for the token, and it stands in for the price of gold itself.
  - A late price. Reflector stamps its testnet gold price every 5 minutes, but the number has only been changing every one to three days. Its time stamp does not show that. The 5% allowance is that wide because of it, and a quick move in gold could still stop trading for a while.
- **A second key does not help if both are lost.** Nobody can then open the fund, and that includes us. A fund with one guardian still depends on one key and its 24 words.
- **Either guardian can act alone.** One can take all the money after the date, or remove the other at any time, without asking. The one who was removed gets no warning. A second guardian must be somebody trusted with all of it.
- **The contract cannot tell whether anybody holds a new key.** If the 24 words were copied down wrong, the account still lists that key. The app asks the two of them to try the words together.
- **The rules cannot be fixed after deployment.** Nobody can change them, including us, so a bug would stay.
- **Nobody outside the team has audited this code.**
- **A replayed past is not a forecast.** The demo shows what one stretch of years did to a fund. It says nothing about the years ahead.
- **The AI's plan is checked, not proven wise.** Code rejects any plan the contract would reject and works out the money figures itself, but whether a mix suits a family is the parent's call.
