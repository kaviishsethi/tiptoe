# Tiptoe

**Savings that grow up with your child.** Family adds a little each month to US stocks, treasury bills and gold. AI writes the plan, a parent approves it, fixed rules trade inside on-chain limits, and only a guardian's post-quantum key can ever take the money out.

**Why post-quantum matters here:** [NIST IR 8547](https://csrc.nist.gov/pubs/ir/8547/final) (final, October 2026) disallows today's ECDSA, EdDSA and RSA signatures after **2035**. A newborn's fund started in 2026 opens in **2044**. Tiptoe secures every fund and its trading agent with **ML-DSA-65 (FIPS 204)** smart accounts verified natively on-chain by **Stellar Protocol 30 ([CAP-0087](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0087.md))**.

[Demo video (2:35)](https://github.com/kaviishsethi/tiptoe/releases/download/demo-video/tiptoe-demo.mp4) · [Live app](https://tiptoe-production-770f3923.up.railway.app) · [Inspect live fund #1](https://tiptoe-production-770f3923.up.railway.app/fund/1) · [Live status JSON](https://tiptoe-production-770f3923.up.railway.app/api/status) · [Proof on the ledger](docs/PROOF.md) · [Design and rules](docs/SPEC.md) · [How to run](#how-to-run) · Built for **Stellar Hacks: Full Orbit** (14 to 29 December 2026)

| | |
|---|---|
| **What it does** | Locks a child's savings in an immutable Soroban vault until a chosen birthday. On-chain rules bound every rebalance by approved asset ranges, oracle price fairness (1% max slippage) and a rolling 2% yearly trading loss cap. After unlock, only a guardian's ML-DSA-65 key (1 or 2 guardians) can withdraw |
| **Who it's for** | Parents and grandparents who have never invested. No wallet, no browser extension, no sign-up, no lumens needed |
| **Try it in 2 seconds** | Open [live real-time fund #1](https://tiptoe-production-770f3923.up.railway.app/fund/1) (live S&P 500 tracker, US Treasury bills, Reflector + Chainlink gold, AI guide), or choose **Try a demo fund** on the [live app](https://tiptoe-production-770f3923.up.railway.app) to create, attack and unlock your own 6-minute fund |
| **Verify on-chain in 5 seconds** | `npm run verify` (zero keys or `.env` needed) checks all 29 live testnet contract instances against deterministic SHA-256 wasm hashes, verifies ML-DSA-65 keys, replay oracles, live prices, and 21 proof transactions on Stellar RPC |
| **Run full E2E & tests** | `npm run e2e` executes the entire promise live on Stellar testnet (~5 min) and prints Stellar Expert links. `npm test` runs 57 Rust tests (including a 40,000-step mutation-tested invariant fuzzer) and 125 TypeScript tests |
| **Status** | Live on Stellar testnet with test money and real prices. Not externally audited. See [What is finished and what is not](#what-is-finished-and-what-is-not) |

![Mia's demo fund between her 15th and 16th birthdays: worth $681.76 on the $500 put in, with a line showing how it got there and a note that the demo is replaying 1989. Below it, the vault, the parent's key and a button to add a second guardian](docs/images/fund.jpg)

**Stellar testnet only.** The tokens are Tiptoe's own SEP-41 test assets and no real money is involved. They are named `USDC`, `SPXA`, `USTBL` and `XAUM` after the assets on Stellar's main network that they stand in for ([which ones](#from-test-tokens-to-the-real-thing)), and none of those issuers made them. The prices are real: real-time funds use live gold from two testnet oracles (Reflector SEP-40 and Chainlink XAUM), a live tokenized S&P 500 price (`SPYx`) posted on-chain every 5 minutes, and the US Treasury's 13-week bill yield. Demo funds run one year per minute on an immutable on-chain oracle replaying real calendar-year returns from 1928 to 2025. Every screen labels where each price comes from.

## Judging criteria, and where to check each

The first commit is dated 23 December 2026, inside the hackathon window, and all the work is in this repo's history.

| Question | Short answer | Check it |
|---|---|---|
| **Working product.** Does it build, run and do what the README says? | Yes, on testnet. A fund is opened, paid into, traded, attacked and paid out, both on the hosted app and from a clone | Open [live fund #1](https://tiptoe-production-770f3923.up.railway.app/fund/1), or run `npm run verify` (5 seconds, no keys) and `npm run e2e` (5 minutes). See [How to run](#how-to-run) |
| **Innovation.** Is this new for Stellar, or a real twist on a known idea? | A twist. Smart accounts, agent limits and price guards all exist on Stellar, and we do not claim the first ML-DSA account. What is new is putting them to one job: a guardian's key and an agent's key that are both checked with Protocol 30's ML-DSA host function, a vault that holds its own agent to a plan, a 1% price check and a yearly loss cap counted as a share of the fund, and refused attempts that are sent to the ledger anyway so anyone can check them | [`contracts/parent/src/lib.rs`](contracts/parent/src/lib.rs#L84-L90), [`contracts/vault/src/fund.rs`](contracts/vault/src/fund.rs#L95-L138), [the refusals](#2-adversarial-refusals-recorded-on-the-ledger-stolen-real-ai-key--unauthorized-withdrawals) |
| **Market fit.** Who is it for, and would they use it? | Parents and grandparents who have never invested. They get a link, with no wallet, extension, sign-up or lumens. The nearest product, a US Trump Account, needs a US Social Security number and holds only US equity index funds. No family has used Tiptoe with real money, and it cannot take real money yet | [Who it's for](#who-its-for), [From test tokens to the real thing](#from-test-tokens-to-the-real-thing) |
| **Code quality.** Would another developer trust it and build on it? | Seven contracts with no admin and no upgrade path. Rust and TypeScript tests run in [CI](https://github.com/kaviishsethi/tiptoe/actions) on every push, with an invariant test that was itself checked against deliberately broken code. The exchange and the price feed sit behind two small traits, so a real venue and a real oracle can replace ours. Nobody outside the team has audited it | [Tests](docs/PROOF.md#tests), [`contracts/interfaces/src/lib.rs`](contracts/interfaces/src/lib.rs), [Security and threat model](#security-and-threat-model) |

## What is finished and what is not

**Finished, and running on Stellar testnet:**

- The seven contracts, with the addresses and code hashes [below](#4-deployed-contracts--external-oracles-on-stellar-testnet).
- ML-DSA-65 signatures checked on chain for every guardian and for the trading agent.
- The whole life of a fund: an AI-written plan, a parent's approval, gifts, monthly gifts, trades, a second guardian, a replaced key, the lock and the payout.
- Live gold from two oracles we do not control, Reflector and Chainlink.
- The hosted app, the AI guide and the four break-in attempts.

**A stand-in, or not done:**

- **No real money.** The four tokens are our own test tokens, named after real assets that no fund here holds.
- **The exchange is ours.** The vault trades on `market`, a test contract that prices from the oracle with a fixed spread. It is not a real trading venue.
- **We post two of the three prices.** Testnet has no feed for a stock fund or treasury bills, so our server reads public sources and posts them with one key. [Where from, and what that key could do](docs/PROOF.md#prices).
- **The server is ours too.** It runs the trading rules, the monthly collections, the fee relay and the price posts. The contracts hold the money and enforce the rules without it, but nothing trades while it is down.
- **Demo funds replay the past.** One minute is a year of real yearly returns since 1928. That is history, not a live market and not a forecast.
- **No path to real dollars is built.** No on-ramp, no identity checks, and the real `SPXA` and `USTBL` would need their issuers to approve the vault.
- **No outside audit.**

The full list of limits is in [What this does not prove](docs/PROOF.md#what-this-does-not-prove).

## The promise

> Even if the AI's key is stolen, it cannot take money out, cannot leave the approved plan, and cannot lose more than 2% in any year through trading costs.

Don't take our word for it. The app uses the **real ML-DSA-65 trading key** to run four live break-in attempts against any demo fund, submitting doomed transactions directly to Stellar testnet so every contract refusal is recorded on the public ledger.

![Four break-in attempts on Mia's demo fund, each marked Blocked with the contract's answer: Unauthorized, OutsidePlan, BadPrice and LossCap](docs/images/steal.jpg)

## Live Stellar testnet transactions and contract receipts

Every link below is a real transaction or contract on Stellar testnet (`stellar.expert`) verified programmatically by `npm run verify`. Full walkthroughs are in [docs/PROOF.md](docs/PROOF.md).

### 1. Real-time fund on live prices (Fund #1, live on the hosted app)

[Open live Fund #1 in the app](https://tiptoe-production-770f3923.up.railway.app/fund/1) — opened with an AI-drafted plan, locked until December 2040, controlled by ML-DSA-65 parent account [`CA43VH2J…JZM4`](https://stellar.expert/explorer/testnet/contract/CA43VH2JPVPFQ7BG42GW6FRG5FPLAJJ4WWGVG3G6PTX63ICB65EPJZM4) and rebalanced by hosted ML-DSA-65 agent [`CAZHFXWB…NACU`](https://stellar.expert/explorer/testnet/contract/CAZHFXWBMJZO3G23YZ6ADAPKOTTGNCWKGWCZDJOV43IQIIRQAZKINACU):

| Action | On-chain outcome | Stellar Expert receipt |
|---|---|---|
| Live oracle post (`prices.post`) | Hosted poster writes live tokenized S&P 500 price (`SPYx`) + US Treasury 13-week bill yield every 5 min | [`ffd14b64…`](https://stellar.expert/explorer/testnet/tx/ffd14b6476f6b457a35b8acdc8b6a007e1001861d193ccb9cfada164b45f46f1) |
| Parent opens Fund #1 (`create_fund`) | Vault deterministically deploys ML-DSA-65 `parent` contract account and verifies 3,309-byte signature | [`4aa606c7…`](https://stellar.expert/explorer/testnet/tx/4aa606c7263122a452b90f6fbcbd58887e014b4931cfe2b444969394b6fb665e) |
| Family deposits $500 (`deposit`) | $500 test dollars transferred into immutable vault | [`8dcd4f5e…`](https://stellar.expert/explorer/testnet/tx/8dcd4f5eb580266681b1a59b320bffed52579651d47df7c68e229122c3d2fdd5) |
| Agent buys stocks (`rebalance`) | Buys test `SPXA` at the live posted S&P 500 tracker price ($0.24 execution cost) | [`4e892937…`](https://stellar.expert/explorer/testnet/tx/4e892937c9544298bfdcb17836a5868d4a2f6ed580bbb37aaf67c13ad6a7244a) |
| Agent buys treasury bills (`rebalance`) | Buys test `USTBL` priced at live US Treasury 13-week yield ($0.17 cost) | [`1c1dcaff…`](https://stellar.expert/explorer/testnet/tx/1c1dcaff9b6bb37787a36772c7af46015ccb97e11b0d13c799ae9e48a9299fb8) |
| Agent buys gold (`rebalance`) | Reads **both Reflector SEP-40 and Chainlink XAUM** live on-chain, verifies <=5% gap, buys test `XAUM` ($0.07 cost) | [`5d83c739…`](https://stellar.expert/explorer/testnet/tx/5d83c739a82a3276c4f55e2042f7c4a82f3bc86a579638d7245cf8c13bf3b003) |

### 2. Adversarial refusals recorded on the ledger (stolen real AI key & unauthorized withdrawals)

Each transaction below was signed with a real ML-DSA-65 key and submitted although doomed, so the contract's exact refusal is verifiable in its on-chain diagnostic events:

| Attack / Test | Contract refusal | Stellar Expert receipt (FAILED as expected) |
|---|---|---|
| Stolen AI key attempts `withdraw` before unlock | `Unauthorized` | [`ef8abc7d…`](https://stellar.expert/explorer/testnet/tx/ef8abc7d6639943c4572433b584a3430c1983173aa4ed01a0f45b5088a192851) |
| Stolen AI key attempts `withdraw` **after** unlock | `Unauthorized` | [`0e3d7a13…`](https://stellar.expert/explorer/testnet/tx/0e3d7a1360a2e0d78b00835efbb13f8193b1f530a78f7ce2f5d60b2ecc3280d6) |
| Stolen AI key tries to leave approved plan ranges | `OutsidePlan` (error #13) | [`7539c8d2…`](https://stellar.expert/explorer/testnet/tx/7539c8d27bb80dbf153b673a252af987b1ceabaf249008c304c601425473f9c7) |
| Stolen AI key trades on 5%-spread unfair market | `BadPrice` (error #12) | [`ef04e446…`](https://stellar.expert/explorer/testnet/tx/ef04e446aa96ede4bc41a094707f79d04c6b9b8b07bde078eed122ba32f5c229) |
| Stolen AI key runs `burglar.churn()` back-and-forth | `LossCap` (error #14) at 2.00% after 44 trades | [`6f676bf9…`](https://stellar.expert/explorer/testnet/tx/6f676bf9685110160f534049222bb32c02b44f6d6f2912ec5e9f34cef322f112) |
| Parent's own ML-DSA-65 key asks early | `Locked` (error #5) | [`ad86a816…`](https://stellar.expert/explorer/testnet/tx/ad86a816c906543f3d090bc490cca118da8ad94a5ca49a9f522679a25147f002) |
| Second guardian's ML-DSA-65 key asks early | `Locked` (error #5) | [`2a28d5f8…`](https://stellar.expert/explorer/testnet/tx/2a28d5f8031677e451fceb747f4678e04c4f66a48164550c6f068b276f6e5e1e) |
| Stranger's ML-DSA-65 key asks for withdrawal | `Unauthorized` (`UnknownKey`) | [`e6133b30…`](https://stellar.expert/explorer/testnet/tx/e6133b30070a276e31d260a2150c0e820533a427d375486034cad9b8417ad1b6) |
| Revoked/lost parent key asks after replacement | `Unauthorized` (`UnknownKey`) | [`e1b202da…`](https://stellar.expert/explorer/testnet/tx/e1b202da5821f92adcb07602c1000870fe8934eb7c5c708645b96772101a91bd) |

### 3. Multi-guardian ML-DSA-65 governance, AI plan update, SEP-41 recurring gifts and payout

| Lifecycle event | On-chain outcome | Stellar Expert receipt |
|---|---|---|
| AI-drafted plan update approved (`set_plan`) | Guardian signs guide's safer plan with ML-DSA-65 key (demo fund `b2`) | [`34726dc6…`](https://stellar.expert/explorer/testnet/tx/34726dc6c3d423cc6264be70d7d9c80ee0abbc869ada140aae589338b0f8de7e) |
| Parent adds second guardian (`set_keys`) | Contract account updates to two ML-DSA-65 keys | [`a8875269…`](https://stellar.expert/explorer/testnet/tx/a8875269a3544025b62a68e4b9724e3e86047d1fa7fc9d14521235b5aa239f42) |
| Second guardian replaces lost key (`set_keys`) | Second guardian rotates out lost key alone; old key immediately refused | [`862f6dc3…`](https://stellar.expert/explorer/testnet/tx/862f6dc35535694370a865961a24d15116dc365b232d0f4ecf761e331f5acf36) |
| Family starts $25/mo gift (`start_monthly`) | Sets SEP-41 token allowance so money stays with giver until due | [`9bc15e98…`](https://stellar.expert/explorer/testnet/tx/9bc15e980ee072af4bf72caf86ec3474ebd99f7d198fa9762c2f5b4a21d70d71) |
| Keeper collects due monthly gift (`collect`) | Permissionless collection moves $25 without debt on missed months | [`884e21df…`](https://stellar.expert/explorer/testnet/tx/884e21df987c28866ab3719ba304af09a8afebc312c89aa4b1c5a4917e6e68a5) |
| Post-unlock full payout (`withdraw`) | Second guardian alone withdraws all 4 tokens ($1,171.71 on $1,025 put in) in one tx | [`770c4b5e…`](https://stellar.expert/explorer/testnet/tx/770c4b5e66a835c8cde70568179a05cc3bc8c77ba40c3c69f52312a37f045dbc) |

### 4. Deployed contracts & external oracles on Stellar testnet

All 26 deployed protocol contracts plus 3 ML-DSA-65 smart-account instances (hosted AI, `e2e` AI, and live Fund #1 parent — 29 live contracts verified by `npm run verify`) have **no admin and no upgrade path**. Running `stellar contract build --locked` (Stellar CLI 30.0.1) reproduces all 7 SHA-256 wasm hashes recorded in [`packages/sdk/src/deployments.ts`](packages/sdk/src/deployments.ts).

| Contract / Account | Role | Stellar Testnet Address |
|---|---|---|
| **Vault (real-time)** | Immutable rulebook & custody for live funds | [`CCDYNVSP…UL6J`](https://stellar.expert/explorer/testnet/contract/CCDYNVSPG5BV2TDICSRQBQQZNR55YKYZ6DLAD5STORED4G5CSWVPUL6J) |
| **Prices (live)** | Dual-oracle gold guard + posted SPYx & Treasury bills | [`CCJ4JCK7…RTHG`](https://stellar.expert/explorer/testnet/contract/CCJ4JCK7FBL7ENEHCF3U2NLQO4XNUUPSXLZAUPJVL6VT6DLOUE43RTHG) |
| **Demo vault a / b** | Identical vault wasm, 1 min = 1 yr, phased 49 min apart | [`CALFVJSN…XP2L`](https://stellar.expert/explorer/testnet/contract/CALFVJSN4OPZGJ6CGMQ4EDRCHR3B7CJDC7ZW6YXKPVMRMGSI7IBLXP2L) · [`CCP7UKXD…YPOM`](https://stellar.expert/explorer/testnet/contract/CCP7UKXDFTJBG22UGN3JB2OWCBONQWLRQHGHR5AP33HXOXTDXOZMYPOM) |
| **Replay oracle a / b** | Immutable 1928–2025 Damodaran returns on-chain | [`CAMQ46GN…MEPR`](https://stellar.expert/explorer/testnet/contract/CAMQ46GNY4ZMSAE5MGRCCTPT4RHCO2Q27ELVOE7CXIE72WAESN4OMEPR) · [`CBLI7GC3…BJLS`](https://stellar.expert/explorer/testnet/contract/CBLI7GC3RFMEHERFM5XX2U2RX2KIOWHM2SM6MHTPHMYDCJ7PWEZ7BJLS) |
| **AI agent account (hosted)** | ML-DSA-65 `parent` contract signing live Railway trades | [`CAZHFXWB…NACU`](https://stellar.expert/explorer/testnet/contract/CAZHFXWBMJZO3G23YZ6ADAPKOTTGNCWKGWCZDJOV43IQIIRQAZKINACU) |
| **AI agent account (`e2e`)** | ML-DSA-65 `parent` contract from the `e2e` proof run | [`CCU3AQRW…I2WV`](https://stellar.expert/explorer/testnet/contract/CCU3AQRW3OXIWSMPSK32E2KI3CXD7FPFG466VE7HZ6ZLADNZSATPI2WV) |
| **Burglar** | Multi-trade-per-tx churn attacker used on `/steal` | [`CBLVR76G…TCZ6`](https://stellar.expert/explorer/testnet/contract/CBLVR76G4QTXCCYCPCV7NMFFRDCLHD7I7LFZRWHHU3ZP4JH3FHCUTCZ6) |
| **Test dollar (`USDC`)** | Shared SEP-41 test dollar across all three worlds | [`CA4X7YVD…SWJM`](https://stellar.expert/explorer/testnet/contract/CA4X7YVDSUS2QNNLXS6QXBNKLPOQ4HE2HXXWXQDYTZ27EYKWSJDQSWJM) |
| **Reflector SEP-40 (external)** | Live testnet `XAU` gold oracle (5-min rounds) | [`CCSSOHTB…NV4W`](https://stellar.expert/explorer/testnet/contract/CCSSOHTBL3LEWUCBBEB5NJFC2OKFRC74OWEIJIZLRJBGAAU4VMU5NV4W) |
| **Chainlink proxy (external)** | Live testnet `XAUM Reference Rate` gold feed | [`CBUF6IAD…K6O4`](https://stellar.expert/explorer/testnet/contract/CBUF6IADAWPWIDWRTHJNINKXHG2UTIQ6TU2F2HRAXWAI7OT3KJPKK6O4) |

## Architecture and 2026 Stellar Protocol 30 stack

```mermaid
flowchart LR
  subgraph Browser["Browser (Zero-Wallet UX)"]
    Key["ML-DSA-65 Keygen + BIP-39 24 Words"]
    UI["React + WebGL2 Sand App"]
    Key --> UI
  end

  subgraph Server["Hono Server (server/)"]
    AI["GPT-6 Luna Planner & Guide (Propose Only)"]
    Rules["Deterministic Rebalancer (ML-DSA-65 Agent Key)"]
    Relay["Allowlisted Fee Relay + Keeper + Price Poster"]
  end

  subgraph Stellar["Stellar Testnet (Protocol 30 / Soroban)"]
    Parent["parent Contract (CustomAccountInterface + ml_dsa_65_verify)"]
    Vault["Immutable vault Contract (Plan, 1% Price Check, 2% Loss Cap, Unlock)"]
    Prices["prices / replay Oracles (Reflector SEP-40 + Chainlink XAUM + SPYx/Bills)"]
    Market["market + SEP-41 tokens + burglar"]
  end

  UI -- "Signed Auth Entries (No Child Name/DOB)" --> Relay
  UI -- "Hopes / Questions" --> AI
  Relay --> Vault
  Relay --> Parent
  Rules -- "ML-DSA-65 Signed rebalance()" --> Vault
  Vault -- "require_auth()" --> Parent
  Vault -- "quote()" --> Prices
  Vault -- "Scoped swap()" --> Market
```

| 2026 Stellar / Soroban Primitive | Source File | Role in Tiptoe |
|---|---|---|
| **Protocol 30 Post-Quantum Host Fn (`CAP-0087`)** | [`contracts/parent/src/lib.rs:84-90`](contracts/parent/src/lib.rs#L84-L90) | Calls `env.crypto().ml_dsa_65_verify` (1,952-byte pubkey, 3,309-byte signature, domain context `b"tiptoe-v1"`) for both guardian and AI agent accounts |
| **Smart Account (`CustomAccountInterface`)** | [`contracts/parent/src/lib.rs:53-94`](contracts/parent/src/lib.rs#L53-L94) | Holds 1 or 2 ML-DSA-65 keys (`set_keys` requires account's own auth; impossible to set 0 or 3 keys), enabling solo action and lost-key recovery |
| **Deterministic Factory Deployment** | [`contracts/vault/src/lib.rs:95-103`](contracts/vault/src/lib.rs#L95-L103) | `create_fund` deploys each fund's `parent` account from a pinned `parent_wasm` hash via `env.deployer().with_current_contract(salt)` so every owner is quantum-safe |
| **Scoped Sub-Contract Authorization** | [`contracts/vault/src/lib.rs:321-334`](contracts/vault/src/lib.rs#L321-L334) | `env.authorize_as_current_contract` grants a market permission to transfer only the exact sell amount for one swap, verified against actual balance delta |
| **Dual-Oracle Guard (Reflector SEP-40 + Chainlink)** | [`contracts/prices/src/lib.rs:193-231`](contracts/prices/src/lib.rs#L193-L231) | Reads `Reflector.lastprice(XAU)` (15 min max age) and `Chainlink.latest_round(XAUM)` (25 h max age), refuses if >5% apart (`PriceError` 101–103), quotes midpoint |
| **SEP-41 Token Allowance Recurring Gifts** | [`contracts/vault/src/lib.rs:145-210`](contracts/vault/src/lib.rs#L145-L210) | `start_monthly` approves a bounded allowance; permissionless `collect` pulls due gifts and skips short months with zero debt or catch-up |
| **On-Chain Historical Replay Oracle** | [`contracts/replay/src/lib.rs`](contracts/replay/src/lib.rs) | Stores 98 calendar years (1928–2025) of Damodaran returns once at deployment; two phased vaults 49 min apart prevent wrap-around mid-demo |
| **Fee Relaying & Storage TTL Management** | [`server/src/relay.ts`](server/src/relay.ts) · [`contracts/vault/src/lib.rs:369-378`](contracts/vault/src/lib.rs#L369-L378) | Allowlisted relayer pays fees for guardian calls (parents need zero XLM); contracts extend persistent and instance TTLs to max network term |
| **Stateful Invariant Fuzzing + Mutation Testing** | [`contracts/vault/tests/invariants.rs`](contracts/vault/tests/invariants.rs) | 500 random sequences × 80 steps (40,000 steps, 3,398 trades, 6,857 auth checks), verified to fail against 7 injected account/vault mutations |

## Security and threat model

Every claim is backed by contract enforcement and tests, alongside its explicit residual boundary:

| Threat | Enforced by | Proof / Verification | Explicit residual boundary |
|---|---|---|---|
| **Stolen AI key withdraws funds** | `vault::withdraw` requires `state.parent.require_auth()` ([`vault/src/lib.rs:279`](contracts/vault/src/lib.rs#L279)) | Live refused tx [`ef8abc7d…`](https://stellar.expert/explorer/testnet/tx/ef8abc7d6639943c4572433b584a3430c1983173aa4ed01a0f45b5088a192851) & [`0e3d7a13…`](https://stellar.expert/explorer/testnet/tx/0e3d7a1360a2e0d78b00835efbb13f8193b1f530a78f7ce2f5d60b2ecc3280d6) | None on vault custody |
| **Stolen AI key bets outside plan** | `plan::check_mix` exact cross-multiplied range check ([`vault/src/plan.rs:84-108`](contracts/vault/src/plan.rs#L84-L108)) | Live refused tx [`7539c8d2…`](https://stellar.expert/explorer/testnet/tx/7539c8d27bb80dbf153b673a252af987b1ceabaf249008c304c601425473f9c7) + fuzzer | Cannot stop bad market timing inside approved ranges |
| **Stolen AI key drains via bad spreads or churn** | 1% max per-trade slippage (`FAIR = 990_000`) + rolling 1-year share-based loss cap (`MAX_LOSS_CAP = 5%`, default `2%`) ([`vault/src/fund.rs:95-138`](contracts/vault/src/fund.rs#L95-L138)) | Live refused tx [`ef04e446…`](https://stellar.expert/explorer/testnet/tx/ef04e446aa96ede4bc41a094707f79d04c6b9b8b07bde078eed122ba32f5c229) & [`6f676bf9…`](https://stellar.expert/explorer/testnet/tx/6f676bf9685110160f534049222bb32c02b44f6d6f2912ec5e9f34cef322f112) + fuzzer | Up to the approved cap (2%/yr) can be burned before trading stops or parent pauses agent |
| **Early withdrawal (even by parent)** | Immutable `unlock` timestamp checked in `withdraw` ([`vault/src/lib.rs:280-282`](contracts/vault/src/lib.rs#L280-L282)) | Live refused tx [`ad86a816…`](https://stellar.expert/explorer/testnet/tx/ad86a816c906543f3d090bc490cca118da8ad94a5ca49a9f522679a25147f002) & [`2a28d5f8…`](https://stellar.expert/explorer/testnet/tx/2a28d5f8031677e451fceb747f4678e04c4f66a48164550c6f068b276f6e5e1e) | Unlock date cannot be changed even in an emergency |
| **Future quantum signature forgery** | Protocol 30 `ml_dsa_65_verify` on `parent` & agent accounts ([`parent/src/lib.rs:84-90`](contracts/parent/src/lib.rs#L84-L90)) | 1,952-byte keys & 3,309-byte sigs live on testnet | Family giver accounts, fee relayers and Stellar consensus itself still use standard signatures |
| **Lost parent key** | Optional 2nd ML-DSA-65 guardian can rotate keys via `set_keys` ([`parent/src/lib.rs:56-65`](contracts/parent/src/lib.rs#L56-L65)) | Live rotation [`862f6dc3…`](https://stellar.expert/explorer/testnet/tx/862f6dc35535694370a865961a24d15116dc365b232d0f4ecf761e331f5acf36) & revoked refusal [`e1b202da…`](https://stellar.expert/explorer/testnet/tx/e1b202da5821f92adcb07602c1000870fe8934eb7c5c708645b96772101a91bd) | Either guardian can act alone; losing all keys and 24-word backups locks the fund permanently |
| **Stale or manipulated oracle** | Dual gold feed (Reflector + Chainlink <=5% gap) + 15-min age cap; `withdraw` needs zero oracles | Unit tests + missing-feed `PriceError::NoPrice` (101) + oracle-free payout [`7e399353…`](https://stellar.expert/explorer/testnet/tx/7e399353df1ac7be5ca69d17c3f0dfa65c6f5330684bfefbea35660c2f0ae30d) | Gold guard misses <5% error or dual-feed collusion; SPYx & Treasury bills are posted by our server key until mainnet oracles (e.g. RedStone) carry them |
| **AI hallucination or prompt injection** | AI has zero signing/withdrawal tools; `<family>` sandboxing; code validates every plan (`checkAnswer`) and rejects any AI-invented dollar figure (`fault`) ([`server/src/guide/ai.ts:251-258`](server/src/guide/ai.ts#L251-L258)) | Server unit tests (`planner.test.ts`, `guide.test.ts`) | Guide prose can still be mistaken and is not financial advice |
| **Admin rug-pull / rule changes** | Zero admin key, zero upgrade hook in all 7 contracts | Deterministic SHA-256 wasm match across all 29 instances (`npm run verify`) | Unaudited contracts cannot be patched after deployment |
| **Child PII leakage** | Child name & birth date never leave browser or URL `#fragment`; stripped before AI calls (`withoutName`) | Verified in `web/src/lib/names.ts` and `server/test/app.test.ts` | Anyone holding a shared invite link can see the `#fragment` |

## How to run

You need Node 22 or newer. No wallet, no extension, no sign-up.

```sh
npm install
npm run verify  # ~5s, no keys or .env needed: verifies all 29 testnet contracts, oracles & 21 proof txs
npm run setup   # makes and funds new testnet accounts + ML-DSA-65 agent key, writes .env
npm run dev     # starts everything, then open http://localhost:5173
```

The same walkthrough works on the [live app](https://tiptoe-production-770f3923.up.railway.app) with nothing installed (or inspect [live Fund #1](https://tiptoe-production-770f3923.up.railway.app/fund/1) immediately with zero wait):

| Do this | See this |
|---|---|
| 1. Choose **Try a demo fund**, then **Make Mia's fund** | A fund opens on testnet, approved by an ML-DSA-65 key made in your browser. She turns 18 in six minutes |
| 2. Wait a few seconds | The first $500 moves from cash into the plan's mix, with a Stellar Expert link to each trade under **Activity**. Then the value follows the real historical years being replayed |
| 3. Choose **Ask the guide** and ask "Could we make it a bit safer?" | GPT-6 Luna inspects the fund via read-only tools and drafts a new plan. Nothing changes unless you choose **See the new plan** and **Approve change** with your ML-DSA-65 key |
| 4. Choose **Add a second guardian** | Another adult gets 24 words of their own. Your key signs `set_keys` to add them, and from then on either key works alone |
| 5. Choose **Try to steal it** and try all four | The contract answers `Unauthorized`, `OutsidePlan`, `BadPrice` and `LossCap`, each linked to a real failed testnet transaction |
| 6. Go back. Under **Can you open it early?**, ask with your key, then someone else's | `Locked` for yours and `Unauthorized` for the other, each a failed transaction on the ledger |
| 7. When Mia turns 18, choose **Open the fund** | Your ML-DSA-65 key withdraws all 4 tokens in one transaction |
| 8. Go home and choose **Start a fund** (or open [Fund #1](https://tiptoe-production-770f3923.up.railway.app/fund/1)) | A real-time fund trading at live Reflector+Chainlink gold, posted S&P 500 tracker and US Treasury bill prices, locked until the chosen birthday |

To run the full test and end-to-end verification suites:

```sh
npm run verify  # 5s on-chain check of contracts, wasm hashes, oracles & proof txs (no .env needed)
npm run e2e     # full lifecycle on testnet (~5 min): plan, deposit, trade, 4 attacks, 2nd guardian, monthly gift, unlock & withdraw
npm test        # 57 Rust tests (incl. 40,000-step invariant fuzzer) + 125 TypeScript tests
```

**With and without AI.** Set `OPENAI_API_KEY` in `.env` and restart to have GPT-6 Luna draft plans and power the guide. Without one you get a deterministic starter plan and five fixed guide answers computed from on-chain state, plainly labelled as non-AI. Everything else works identically.

**Hosting it.** `npm run build` and `npm start` serve both the API and built web app from one process at `http://localhost:8787` (as used by `Dockerfile`). `GET /api/status` returns live contract IDs, wasm hashes, fund counts, and live oracle quotes.

| In `.env` | |
|---|---|
| `AGENT_FEES_SECRET`, `RELAY_SECRET`, `KEEPER_SECRET`, `AGENT_SEED` | Written by `npm run setup`. The first three pay network fees. The last is the AI's ML-DSA-65 key |
| `OPENAI_API_KEY` | Optional |
| `PRICE_POSTER_SECRET` | Optional. Only the hosted server keeping real-time stock and bill prices fresh needs it; local runs read what ours posts |
| `HOST`, `PORT`, `DATA_FOLDER` | Optional, for `npm start`. `HOST=0.0.0.0` exposes the server. Leave `PORT` empty for `npm run dev`. `DATA_FOLDER` stores past fund value CSVs |

## Who it's for

A family says what they hope for in a sentence, reads a plan with its worst historical year since 1928, picks a birthday, and sends grandparents a link. No wallet to install, no ticker to pick.

The nearest thing in the US is a Trump Account: others can add to it and money generally stays locked until the year the child turns 18 ([IRS guidance](https://www.irs.gov/newsroom/treasury-irs-issue-guidance-on-trump-accounts-established-under-the-working-families-tax-cuts-notice-announces-upcoming-regulations)), restricted to US Social Security number holders and US equity index funds ([IRS proposed regulations](https://www.irs.gov/newsroom/treasury-irs-issue-proposed-regulations-on-eligible-investments-for-trump-accounts-under-the-working-families-tax-cuts)). Tiptoe is the same structure with no nationality rule, and with treasury bills and gold alongside stocks. A gift is a token transfer, so the link works the same for a grandparent in another country. Today that is true with test money only.

## From test tokens to the real thing

Each test token has the symbol of the asset on Stellar's main network that it stands in for, so a fund here holds what a real one would:

| Test token | Stands in for | On Stellar's main network |
|---|---|---|
| `SPXA` | Janus Henderson Anemoy S&P 500 Fund, the first tokenized index fund licensed by S&P Dow Jones Indices ([launch](https://centrifuge.io/blog/centrifuge-launches-spxa)) | Centrifuge says it brought all its funds to Stellar in early 2026 ([Q1 2026 recap](https://centrifuge.io/blog/centrifuge-q1-2026-recap)). We found no published Stellar address for it |
| `USTBL` | Spiko US T-Bills Money Market Fund. Its price climbs as interest builds up, which is how the test token behaves | [`CARUUX2F…F4TO`](https://stellar.expert/explorer/public/contract/CARUUX2FZNPH6DGJOEUFSIUQWYHNL5AVDV7PMVSHWL7OBYIBFC76F4TO), from [Spiko's address list](https://docs.spiko.io/documentation/tokenization/addresses) |
| `XAUM` | Matrixdock Gold (XAUm), one token for a troy ounce of vaulted gold, on Stellar since June 2026 ([announcement](https://www.matrixdock.com/blog/announcements/stellar-development-foundation-allocates-to-xaum-as-matrixdocks-tokenized)) | [`CC2RBGYN…VAGO`](https://stellar.expert/explorer/public/contract/CC2RBGYNCFBCVENIDL5BFBWPH4OUZM2UA3OD2K2N54GLMWCC4KWPVAGO), from [Matrixdock's address list](https://docs.matrixdock.com/english/gold-token-xaum/smart-contract/contract-address.md) |
| `USDC` | Circle's dollar | Issuer [`GA5ZSEJY…KZVN`](https://stellar.expert/explorer/public/asset/USDC-GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN) |

On 26 December 2026 we read `symbol` and `name` from the USTBL and XAUM contracts on the main network. They answered `USTBL`, "Spiko US T-Bills Money Market Fund", and `XAUM`, "Matrixdock Gold".

**Only the names are borrowed.** The test tokens are Tiptoe's own contracts, each with a name on chain that starts "Tiptoe Test". No issuer above made or backs them, and they are worth nothing. A test SPXA is priced from a live tokenized S&P 500 tracker (`SPYx`, see [docs/PROOF.md](docs/PROOF.md#prices)), since testnet has no feed for the fund's own price, so it does not cost what a share of the real fund does. The real SPXA and USTBL can only be held by investors their issuers have approved, so a real Tiptoe would need each issuer to approve its vault.

Stellar also carries Franklin Templeton's BENJI, a government money fund, since 2021 ([Stellar case study](https://stellar.org/case-studies/franklin-templeton)), and Janus Henderson's Nasdaq-100 fund JQQQ since October 2026 ([announcement](https://stellar.org/press/janus-henderson-and-centrifuge-launch-blockchain-native-fund-tracking-the-nasdaq-100-index-r-jqqq)). DTCC expects tokenized securities on Stellar in the first half of 2027 ([announcement](https://www.dtcc.com/press-releases/2026/tokenization-service-to-connect-with-stellar-public-blockchain-as-dtc-advances-multi-chain-strategy)).

RedStone's mainnet Stellar SEP-40 oracle ([`CBMGLKUQ…4WYRF`](https://stellar.expert/explorer/public/contract/CBMGLKUQZVSAIL5CPDDAWSUY7MAKXISHMOZEVLMBUWBMFGHRJSR4WYRF), [Stellar oracle providers](https://developers.stellar.org/docs/data/oracles/oracle-providers)) already publishes live on-chain prices for US Treasury funds (`USTRY`, `deJTRSY`, `USDY`) and `XAUM` gold, which can replace our testnet price poster cleanly behind the two small traits in [`contracts/interfaces/src/lib.rs`](contracts/interfaces/src/lib.rs). Real-dollar funding would connect via [MoneyGram Ramps](https://developers.stellar.org/docs/tools/ramps/moneygram) (not integrated here) alongside a licensed partner, KYC and an external audit. Note that regulated RWA issuers retain legal freeze/clawback powers that no vault contract can override.

## How AI is used

OpenAI's GPT-6 Luna (`gpt-6-luna`, `store: false`) plays two strictly bounded roles:

- **Planner ([`server/src/planner/ai.ts`](server/src/planner/ai.ts)):** Reads the family's hopes and loss tolerance, picks age-based allocation ranges, and writes a plain-English explanation. Deterministic code computes monthly target amounts from 1928–2025 history and rejects any plan that violates contract or risk bounds (`checkAnswer`).
- **Guide ([`server/src/guide/ai.ts`](server/src/guide/ai.ts)):** Answers questions using five read/draft tools (`look_at_fund`, `estimate_future`, `recent_activity`, `check_mix_now`, `draft_new_plan`). It has no signing or withdrawal tool, and `fault()` automatically rejects and retries any reply containing a dollar figure not returned by a tool or stated by the user.

AI never chooses individual trades. Fixed rules ([`server/src/agent.ts`](server/src/agent.ts)) rebalance toward the midpoint of each parent-approved range and sign with the ML-DSA-65 agent key.

## What's where

| Path | Contents |
|---|---|
| `contracts/` | 7 Soroban Rust contracts (`vault`, `parent`, `prices`, `replay`, `market`, `token`, `burglar`) + `interfaces`, unit tests, and 40,000-step invariant fuzzer |
| `packages/sdk/` | Shared TypeScript SDK (`createClient`), ML-DSA-65 signing, historical 1928–2025 growth engine, deterministic deployment manifest (`deployments.ts`) |
| `server/` | Hono API, GPT-6 Luna planner & guide, deterministic agent, allowlisted fee relay, keeper, live price poster, attack harness, `e2e` & `verify` scripts |
| `web/` | Zero-wallet React app, BIP-39 24-word ML-DSA-65 recovery, custom WebGL2 sand/footprints shader |
| `docs/` | [`SPEC.md`](docs/SPEC.md) (rules & design) and [`PROOF.md`](docs/PROOF.md) (full on-chain transaction log & mutation-test receipts) |
| `brand/` | Brand guide, fonts and logo assets |

MIT licensed. Fonts are under the SIL Open Font License, see `brand/fonts/`.
