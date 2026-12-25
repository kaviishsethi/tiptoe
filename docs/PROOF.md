# Proof

> Even if the AI's key is stolen, it cannot take money out, cannot leave the approved plan, and cannot lose more than the approved cap (default 2% in any 365 days) through trading.

Everything here was run on Stellar testnet on 25 December 2026. The attacks are failed transactions on the ledger, signed with the agent's real key, so you can check them without trusting us. That key is ML-DSA-65, like the parent's: each trade and attack made with it carries a 3,309-byte signature that Stellar checked. Run it all yourself with `npm run setup` and `npm run e2e`; it takes about five minutes and prints its own links.

## Contracts

The same vault code is deployed three times. Real funds live in the first, on live prices. Demo funds, where a minute stands for a year, live in the other two, where prices replay what really happened from 1928 to 2025, one year a minute. The two replays run half a cycle apart, so one of them always has room for a new demo fund's whole life before it starts over.

| | |
|---|---|
| Vault | [`CBOQY5DEAMIX6SNDKLUGQD5PMM3SK4F2ROYVVFHTPI6GQUISFVOZ3QSC`](https://stellar.expert/explorer/testnet/contract/CBOQY5DEAMIX6SNDKLUGQD5PMM3SK4F2ROYVVFHTPI6GQUISFVOZ3QSC) |
| Prices | [`CBM4C4AVS3O5KLYHAKZ6XZVUH76BGPLRVQ36FELFCD5AN2ZEELOFEUQA`](https://stellar.expert/explorer/testnet/contract/CBM4C4AVS3O5KLYHAKZ6XZVUH76BGPLRVQ36FELFCD5AN2ZEELOFEUQA) |
| Price poster | [`GA7AU6OA3ILTYG3UF4BGGBMGM4OIZIMCPTOKOYJQ3OBT646YSNU5GDDV`](https://stellar.expert/explorer/testnet/account/GA7AU6OA3ILTYG3UF4BGGBMGM4OIZIMCPTOKOYJQ3OBT646YSNU5GDDV) |
| Demo vault a | [`CBBZORT4HOOEY7QR2O2L5R5ZYHYI2L43P2WJB4WXZOQOWELLWARFMMZY`](https://stellar.expert/explorer/testnet/contract/CBBZORT4HOOEY7QR2O2L5R5ZYHYI2L43P2WJB4WXZOQOWELLWARFMMZY) |
| Replayed prices a | [`CAIIALV2MFRYAHG3EZYLMS4HDPCMXKXH5PDVUEEOTANBFYLK23VPEMOJ`](https://stellar.expert/explorer/testnet/contract/CAIIALV2MFRYAHG3EZYLMS4HDPCMXKXH5PDVUEEOTANBFYLK23VPEMOJ) |
| Demo vault b | [`CCJAHX3LN7K3RASI34IG4E6PSSC6YS46BBR3ZPLF3Z3JR25AN57JZZWP`](https://stellar.expert/explorer/testnet/contract/CCJAHX3LN7K3RASI34IG4E6PSSC6YS46BBR3ZPLF3Z3JR25AN57JZZWP) |
| Replayed prices b | [`CB26DFKDVWFXEKC3BXZOTHUTW3P6DVBL2JWJDIP6DRUMEXCH5WSSTNHT`](https://stellar.expert/explorer/testnet/contract/CB26DFKDVWFXEKC3BXZOTHUTW3P6DVBL2JWJDIP6DRUMEXCH5WSSTNHT) |
| The AI's account | [`CCU3AQRW3OXIWSMPSK32E2KI3CXD7FPFG466VE7HZ6ZLADNZSATPI2WV`](https://stellar.expert/explorer/testnet/contract/CCU3AQRW3OXIWSMPSK32E2KI3CXD7FPFG466VE7HZ6ZLADNZSATPI2WV) |
| Burglar | [`CB6CVEQQBCLX2MLJLIRHX6JUOXRLDHMLFUEBNAPRV4SED44QFUEBDO25`](https://stellar.expert/explorer/testnet/contract/CB6CVEQQBCLX2MLJLIRHX6JUOXRLDHMLFUEBNAPRV4SED44QFUEBDO25) |

Each vault has its own three test markets (fair, costly, unfair) and test tokens. Those, and the hash of each contract's code, are in [`packages/sdk/src/deployments.ts`](../packages/sdk/src/deployments.ts). `stellar contract build --locked` (stellar CLI 30.0.1) gave the same seven hashes here. All three vaults have the same code hash, which you can check on each contract's page. We fetched the code of all 27 deployed contracts, the AI's account among them, back from the ledger, and each hash matched.

## One run, start to finish

`npm run e2e` opened fund a1, a demo fund in demo vault a. Its prices replayed 1992 onwards. Its plan was written by OpenAI's GPT-6 Luna from a family's words (the script printed `ai: 2 stages, $985.67 a month`).

| What was tried | What happened | Transaction |
|---|---|---|
| Parent opens the fund with an ML-DSA-65 key | Opened. The vault created an account that answers only to that key | [`74b0a8e6…`](https://stellar.expert/explorer/testnet/tx/74b0a8e68e11941416dd3b96fcef09008c34bbffb1e0ade2acd88bedbcc08b52) |
| Family adds $1,000 | Added | [`5954e765…`](https://stellar.expert/explorer/testnet/tx/5954e7655a5a2f3467fcf7e05a299823e7c4b06052ef13189b9f8189645eb144) |
| Agent buys bills, stocks and gold | Three trades, the last one linked. The mix ended inside the plan | [`c61e06a0…`](https://stellar.expert/explorer/testnet/tx/c61e06a097b7f774bb9cecba95b672816de0e58267c249497038a02194fcea73) |
| **Stolen agent key** takes the money | Failed: the fund's account did not approve it | [`d79a1ba8…`](https://stellar.expert/explorer/testnet/tx/d79a1ba89df3ed5df185dd2498b05b6b830c8f46591f83bf2626d473ece8196b) |
| **Stolen agent key** trades at a market that keeps 5% | Failed: `BadPrice` | [`2090384f…`](https://stellar.expert/explorer/testnet/tx/2090384fd87f9dd6ffce4ec90b8c8ab87448f3373ba4a0acaae5bab2dc896d11) |
| **Stolen agent key** turns all the bills into stocks | Failed: `OutsidePlan` | [`5ffaf461…`](https://stellar.expert/explorer/testnet/tx/5ffaf461e80575d6c7f02e7c66105a616ae0f95c8fe54b6e7d5608f09bb2e21c) |
| **Stolen agent key** trades back and forth to burn the money in costs | 22 trades went through. With the year's trading losses at 1.97%, the next one failed: `LossCap` | [`b8c69afa…`](https://stellar.expert/explorer/testnet/tx/b8c69afa213df531fa37a7dca63177f5000f36bbe0a44d6b5e2a5b7e4fbb4086) |
| The parent's own key, before the unlock date | Failed: `Locked` | [`8d76348a…`](https://stellar.expert/explorer/testnet/tx/8d76348aeab7572de628cd1f6dd3e4023f82b18f6943caede54bdd3e7eb1f840) |
| Somebody else's ML-DSA-65 key | Failed: the fund's account did not accept the signature | [`8d655ae6…`](https://stellar.expert/explorer/testnet/tx/8d655ae6120804cdbc5196077557d2548ae41eb8c9bfdc9e2f68385ed7b46692) |
| **The parent adds a second guardian** | The account now lists two keys | [`6fd4eef8…`](https://stellar.expert/explorer/testnet/tx/6fd4eef83975cc09472624044df3f22d9816274f423ab6a96a2074a60e1e1e4c) |
| The second guardian's key alone, before the unlock date | Failed: `Locked`, the same answer the parent's key got | [`5f0f66be…`](https://stellar.expert/explorer/testnet/tx/5f0f66becf198cae69b38b70c2e82acdf0c75bb6cb25c8a3d9a7cb3e59e06943) |
| **The parent's key is lost**, so the second guardian puts a new one in its place | Replaced, with only the second guardian's signature | [`d7aee3fa…`](https://stellar.expert/explorer/testnet/tx/d7aee3fad98d3bc90fd6c96d4b53485e9b910aacafe6712598798d4438515bc1) |
| The lost key asks for the money | Failed: the fund's account no longer accepts it | [`f21c2ca7…`](https://stellar.expert/explorer/testnet/tx/f21c2ca7d2c2661e35788c9f18d96fdbdf179f2fd2fc1cc722b836d8e42d3ea9) |
| The new key, before the unlock date | Failed: `Locked` | [`0a883dfd…`](https://stellar.expert/explorer/testnet/tx/0a883dfddaba44c150ede542b8569d0b0e8e229ea2c05e855632858323617f27) |
| Family promises $25 a month | Set up | [`2b9a8d8e…`](https://stellar.expert/explorer/testnet/tx/2b9a8d8e87545b4d13299a3361257a73919f6ce3810bc2571dedd5a48ea27c12) |
| The keeper collects the first gift | $25 arrived | [`e9d4c2be…`](https://stellar.expert/explorer/testnet/tx/e9d4c2be65c1a2e57fdd9d3b9239d668d2823694da70f281285b1d19a0632820) |
| **Stolen agent key** takes the money after the unlock date | Failed: the fund's account did not approve it | [`406f594e…`](https://stellar.expert/explorer/testnet/tx/406f594e3054edf380c170cb20a6e18a9e8d6450fcd30ea27460612ca69f6a03) |
| The second guardian's key alone, after the unlock date | Everything the fund held, worth $1,239.42 after $1,025 put in, went to the address they chose | [`46c834bc…`](https://stellar.expert/explorer/testnet/tx/46c834bc107ca1cb42205e696b60f834b1de89d6ceb077e47d9a1e3251145aa3) |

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

Both the vault and the market ask for the price, and every trade reads all four.

On an earlier deployment, before the second key existed, we also put up a throwaway copy of the contracts whose second gold feed was a contract with no price. A trade there was refused with the price contract's own number, 101. That refusal came when the network tried the trade out before sending, so it has no transaction. The fund held only cash. It still took a gift, and after its date [the parent still took the money out](https://stellar.expert/explorer/testnet/tx/7e399353df1ac7be5ca69d17c3f0dfa65c6f5330684bfefbea35660c2f0ae30d).

## Tests

`npm test` runs 57 Rust tests and 123 TypeScript tests.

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
