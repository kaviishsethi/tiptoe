# Proof

> Even if the AI's key is stolen, it cannot take money out, cannot leave the approved plan, and cannot lose more than the approved cap (default 2% in any 365 days) through trading.

Everything here was run on Stellar testnet on 24 December 2026. The attacks are failed transactions on the ledger, signed with the agent's real key, so you can check them without trusting us. Run it all yourself with `npm run setup` and `npm run e2e`; it takes about five minutes and prints its own links.

## Contracts

| | |
|---|---|
| Vault | [`CDAEBNTTOWA4RPN7LVI6R4FYABDMDV3V36C3YXRJLPB7B22CXL7FXJZ7`](https://stellar.expert/explorer/testnet/contract/CDAEBNTTOWA4RPN7LVI6R4FYABDMDV3V36C3YXRJLPB7B22CXL7FXJZ7) |
| Prices | [`CCRSKVUTO5QZ4CBPVTMMCQ27J5LC2QP5CDQREZ3G6RHVJ23LTXR35LPG`](https://stellar.expert/explorer/testnet/contract/CCRSKVUTO5QZ4CBPVTMMCQ27J5LC2QP5CDQREZ3G6RHVJ23LTXR35LPG) |
| Test market, fair | [`CC5KIRWFHDLCKMBIVGUJMMJ2PWJNCAS7GJ6O3YA5PNBNYVTHX3FGAK6J`](https://stellar.expert/explorer/testnet/contract/CC5KIRWFHDLCKMBIVGUJMMJ2PWJNCAS7GJ6O3YA5PNBNYVTHX3FGAK6J) |
| Test market, costly | [`CABCJQL3HT4CJBC3I5FEBXASVLRIYZYBNNHA4RVGURKXOAAM55V5EAF7`](https://stellar.expert/explorer/testnet/contract/CABCJQL3HT4CJBC3I5FEBXASVLRIYZYBNNHA4RVGURKXOAAM55V5EAF7) |
| Test market, unfair | [`CC6CSCURACHCYYFPKXG7ODNSFNWPBNDIWWRG2PYMNNEABBCHOMFJ7A2G`](https://stellar.expert/explorer/testnet/contract/CC6CSCURACHCYYFPKXG7ODNSFNWPBNDIWWRG2PYMNNEABBCHOMFJ7A2G) |
| Burglar | [`CDUBPVUIM5L3TEMBJYESE2SN7TTCJ6UIYXZP46Y73UBJS4NT7L64LJKR`](https://stellar.expert/explorer/testnet/contract/CDUBPVUIM5L3TEMBJYESE2SN7TTCJ6UIYXZP46Y73UBJS4NT7L64LJKR) |

The test tokens and the hash of each contract's code are in [`packages/sdk/src/deployments.ts`](../packages/sdk/src/deployments.ts). `stellar contract build --locked` (stellar CLI 30.0.1) gave the same six hashes here.

## One run, start to finish

`npm run e2e` opened fund 9, a demo fund where a year lasts a minute.

| What was tried | What happened | Transaction |
|---|---|---|
| Parent opens the fund with an ML-DSA-65 key | Opened. The vault created an account only that key controls | [`0d7b3e9b…`](https://stellar.expert/explorer/testnet/tx/0d7b3e9b66b4b1f66d2a10dcf20272260bd41783799b3da28c951b97f86296a7) |
| Family adds $1,000 | Added | [`39996dff…`](https://stellar.expert/explorer/testnet/tx/39996dffbd8022f9b111f058fab4d01bc05f4755a3294f61c5ed1436d8f0bb65) |
| Agent buys bills, stocks and gold | Three trades, the last one linked. The mix ended inside the plan | [`52870dff…`](https://stellar.expert/explorer/testnet/tx/52870dff461e1b3519ecaa148d98f8ae957ca973e7ccd2d6d85a863b6a30e0f1) |
| **Stolen agent key** takes the money | Failed: the parent's account did not approve it | [`68d7ccb5…`](https://stellar.expert/explorer/testnet/tx/68d7ccb59ec457e8a6d9470a3b0da74d2ac4d4374eb0d1205962ff4235656e44) |
| **Stolen agent key** trades at a market that keeps 5% | Failed: `BadPrice` | [`eaf2cb62…`](https://stellar.expert/explorer/testnet/tx/eaf2cb62c4018e2b146550d7a548352668b0a734222bc006ef2386079c53d1e8) |
| **Stolen agent key** turns all the bills into stocks | Failed: `OutsidePlan` | [`5aeb49da…`](https://stellar.expert/explorer/testnet/tx/5aeb49da8042cf649f8ecff400b04b25d4c42174a48163b89dfeaaf94ebd05e8) |
| **Stolen agent key** trades back and forth to burn the money in costs | 23 trades went through. With the year’s trading losses at 1.98%, the next one failed: `LossCap` | [`b8d1c5c8…`](https://stellar.expert/explorer/testnet/tx/b8d1c5c8c4e3768279c96e8e59cfde0ecf3b0c63cb1552d5e5768209c3d4f882) |
| The parent's own key, before the unlock date | Failed: `Locked` | [`785fb4b5…`](https://stellar.expert/explorer/testnet/tx/785fb4b52850f9042378c08b2f925beef1cd07bcc46b041ac8da1192d19b97b0) |
| Somebody else's ML-DSA-65 key | Failed: the parent's account did not accept the signature | [`42a9014b…`](https://stellar.expert/explorer/testnet/tx/42a9014b22dd08736efc2e83de4c8205aff11fa2c16c0231fca4a326652b1d21) |
| Family promises $25 a month | Set up | [`1cca51e3…`](https://stellar.expert/explorer/testnet/tx/1cca51e3c640c07f748a1d7921c9b9d31b9dfadaac4810d8503eba602bc99bb3) |
| The keeper collects the first gift | $25 arrived | [`b8440fed…`](https://stellar.expert/explorer/testnet/tx/b8440fed85e1d1e31ad1f3915f7e33dd296eca5e69ab56adc827537baa5dc42a) |
| **Stolen agent key** takes the money after the unlock date | Failed: the parent's account did not approve it | [`bc734a95…`](https://stellar.expert/explorer/testnet/tx/bc734a956c40ef2507fc2ae3aa809df794301fd39e373179f071f089db425b1a) |
| Parent's key, after the unlock date | Everything the fund held, worth $1,000.94, went to the address the parent chose | [`b97b89ea…`](https://stellar.expert/explorer/testnet/tx/b97b89ea86ecc51c765c90544c57a646a9dfbacc4eec510b7172dbd326350a76) |

A wallet would normally refuse to send a transaction that is bound to fail. For the attacks the script writes the transaction by hand so that the refusal is recorded. The reason is in the transaction's diagnostic events; the numbers match `VaultError` in [`contracts/vault/src/lib.rs`](../contracts/vault/src/lib.rs).

## Tests

`npm test` runs 40 Rust tests and 50 TypeScript tests.

One Rust test, `nothing_anyone_does_breaks_the_promise`, plays 500 random sequences of 80 steps: gifts, trades at all three markets, price moves, passing time, changed plans and stolen keys. After every step it checks that only the parent's key ever took money out, that no trade left the plan, and that trading never lost more than the cap. 3,592 trades went through. To check the test itself, we removed the loss cap, the plan check and the balance check from the vault, one at a time. It failed each time.

## Prices

| Asset | Price | Where from |
|---|---|---|
| Gold | Live | Reflector's testnet feed, [`CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W`](https://stellar.expert/explorer/testnet/contract/CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W), posted every 5 minutes |
| Stocks, bills | Simulated | Worked out on chain from the clock. We found no testnet feed for either |
| Test dollar | Simulated | Always $1 |

On the day we checked, Reflector's testnet gold price kept its 5-minute timestamps but had not changed for about 16 hours, and was about 1.7% below its mainnet price.

## What this does not prove

- **Bad timing is not covered.** The cap counts what a trade loses against the market price at that moment. A thief could still sell before a rise and buy before a fall, inside the plan's ranges.
- **The cap can be lost.** A thief can burn up to the cap every year until the parent turns the agent off.
- **The vault believes its price feed.** If Reflector reported a wrong gold price, the vault would accept trades at it. There is no second source.
- **The rules cannot be fixed after deployment.** Nobody can change them, including us, so a bug would stay.
- **Nobody outside the team has audited this code.**
- **The AI planner has not been run against the live API.** It is tested with stand-in answers. Every plan above is the built-in starter plan.
