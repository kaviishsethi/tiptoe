# Tiptoe

**Savings that grow up with your child.** Family adds a little each month to treasury bills, stocks and gold. AI writes the plan, a parent approves it, and only the parent's quantum-safe key, or a second guardian's if they add one, can ever take the money out.

It is for parents and grandparents who want to put something aside for a child and have never invested.

[Live app](https://tiptoe-production-770f3923.up.railway.app) · [How to run](#how-to-run) · [Proof on the ledger](docs/PROOF.md) · [Design and rules](docs/SPEC.md) · Built for Stellar Hacks: Full Orbit, 14 to 29 December 2026

| | |
|---|---|
| **What it does** | Holds a child's savings in a Soroban contract until a date that can never change. Fixed rules keep the money inside a plan the parent approved. After the date, only a guardian's ML-DSA-65 key can take it out |
| **Who it's for** | Parents and grandparents who have never invested. No wallet, no extension, no sign-up |
| **Try it** | [tiptoe-production-770f3923.up.railway.app](https://tiptoe-production-770f3923.up.railway.app), then **Try a demo fund**. Nothing to install |
| **Run it** | `npm install`, `npm run setup`, `npm run dev`. Node 22 and about a minute. [Steps below](#how-to-run) |
| **Check it** | `npm run e2e` runs the whole promise on testnet in about 5 minutes and prints a link to every transaction. `npm test` runs 57 Rust and 123 TypeScript tests |
| **Status** | Works on Stellar testnet with test money. Not audited. [What it doesn't do](#what-it-doesnt-do) is part of this page |

![Mia's demo fund between her 15th and 16th birthdays: worth $681.76 on the $500 put in, with a line showing how it got there and a note that the demo is replaying 1989. Below it, the vault, the parent's key and a button to add a second guardian](docs/images/fund.jpg)

**Stellar testnet only.** The tokens are Tiptoe's own and no real money is involved. The prices are real. A fund on real time uses live ones: gold from two oracles, a tokenized S&P 500 fund as it trades, and the US Treasury's bill rate. A demo fund lives a year a minute, on what stocks, bills and gold really did from 1928 to 2025. The app says where each price comes from.

## The promise

> Even if the AI's key is stolen, it cannot take money out, cannot leave the approved plan, and cannot lose more than 2% in any year through trading costs.

Don't take our word for it. The app lets you use the AI's real key to try four ways to rob a demo fund. Each refusal is a failed transaction on the public ledger.

Every claim here has something you can open. These links are from one run of `npm run e2e` on 25 December 2026, and [the proof](docs/PROOF.md) has the rest.

| Claim | Check |
|---|---|
| A stolen AI key cannot take money out | [`Unauthorized`](https://stellar.expert/explorer/testnet/tx/d79a1ba89df3ed5df185dd2498b05b6b830c8f46591f83bf2626d473ece8196b), a failed transaction signed with the AI's real key |
| It cannot leave the approved plan | [`OutsidePlan`](https://stellar.expert/explorer/testnet/tx/5ffaf461e80575d6c7f02e7c66105a616ae0f95c8fe54b6e7d5608f09bb2e21c) |
| It cannot trade at a bad price | [`BadPrice`](https://stellar.expert/explorer/testnet/tx/2090384fd87f9dd6ffce4ec90b8c8ab87448f3373ba4a0acaae5bab2dc896d11) |
| It cannot burn more than 2% a year in trading costs | [`LossCap`](https://stellar.expert/explorer/testnet/tx/b8c69afa213df531fa37a7dca63177f5000f36bbe0a44d6b5e2a5b7e4fbb4086), after 22 trades got through |
| The parent's own key cannot open it early | [`Locked`](https://stellar.expert/explorer/testnet/tx/8d76348aeab7572de628cd1f6dd3e4023f82b18f6943caede54bdd3e7eb1f840) |
| A second guardian can replace a lost key | [`replaced`](https://stellar.expert/explorer/testnet/tx/d7aee3fad98d3bc90fd6c96d4b53485e9b910aacafe6712598798d4438515bc1), then the lost key gets [`Unauthorized`](https://stellar.expert/explorer/testnet/tx/f21c2ca7d2c2661e35788c9f18d96fdbdf179f2fd2fc1cc722b836d8e42d3ea9) |
| After the date a guardian's key takes everything | [`withdrawn`](https://stellar.expert/explorer/testnet/tx/46c834bc107ca1cb42205e696b60f834b1de89d6ceb077e47d9a1e3251145aa3) |
| Nobody can change the rules | The [vault](contracts/vault/src/lib.rs) has no admin and no upgrade. `stellar contract build --locked` gives the code hashes in [`deployments.ts`](packages/sdk/src/deployments.ts), and all 27 deployed contracts match them |
| No sequence of moves breaks the promise | One [test](contracts/vault/tests/invariants.rs) plays 500 random runs of 80 steps and checks it after each. It fails when the contracts are broken on purpose |

![Four break-in attempts on Mia's demo fund, each marked Blocked with the contract's answer: Unauthorized, OutsidePlan, BadPrice and LossCap](docs/images/steal.jpg)

## How to run

You need Node 22 or newer. No wallet, no extension, no sign-up.

```sh
npm install
npm run setup   # makes and funds new testnet accounts, writes .env
npm run dev     # starts everything, then open http://localhost:5173
```

The same steps work on the [live app](https://tiptoe-production-770f3923.up.railway.app) with nothing installed.

| Do this | See this |
|---|---|
| 1. Choose **Try a demo fund**, then **Make Mia's fund** | A fund opens on testnet, approved by a quantum-safe key made in your browser. She turns 18 in six minutes |
| 2. Wait a few seconds | The first $500 moves from cash into the plan's mix, with a link to each trade under **Activity**. Then the value follows the real years being replayed, up or down |
| 3. Choose **Ask the guide** and ask "Could we make it a bit safer?" | It looks at the fund and drafts a new plan. Nothing changes unless you choose **See the new plan** and then **Approve change**, which signs with the parent's key. This step needs an OpenAI key |
| 4. Choose **Add a second guardian** | Another adult gets 24 words of their own. The parent's key signs to add them, and from then on either key works alone |
| 5. Choose **Try to steal it** and try all four | The contract answers `Unauthorized`, `OutsidePlan`, `BadPrice` and `LossCap` |
| 6. Go back. Under **Can you open it early?**, ask with your key, then with someone else's | `Locked` for yours and `Unauthorized` for the other, each a failed transaction you can open |
| 7. When Mia turns 18, choose **Open the fund** | The parent's key takes everything out |
| 8. For a fund on real time, go home and choose **Start a fund** | AI writes a plan from what you tell it, your key approves it, and it trades at live prices. It stays locked for years, as it should |

To run the whole promise without the screens, attacks and second guardian included:

```sh
npm run e2e     # on testnet, about 5 minutes, checks every step and prints its own links
npm test        # contract and TypeScript tests, needs Rust
```

**With and without AI.** Put an `OPENAI_API_KEY` in `.env` and restart to have AI write the plans and answer as the guide. Without one you get a starter plan made from fixed rules, and the guide answers five set questions from the fund's own figures. The app says neither is AI. Everything else works the same.

**Hosting it.** `npm run build` and then `npm start` serve the whole app from one process, at http://localhost:8787. The `Dockerfile` does the same for a host. Whoever can reach it spends from its test accounts and your OpenAI key, held back only by rate limits.

| In `.env` | |
|---|---|
| `AGENT_FEES_SECRET`, `RELAY_SECRET`, `KEEPER_SECRET`, `AGENT_SEED` | Written by `npm run setup`. The first three pay network fees. The last is the AI's key |
| `OPENAI_API_KEY` | Optional |
| `PRICE_POSTER_SECRET` | Optional. Only the server that keeps a deployment's stock and bill prices going has it. Yours reads what ours posts |
| `HOST`, `PORT`, `DATA_FOLDER` | Optional, for `npm start`. `HOST=0.0.0.0` lets other machines in. Leave `PORT` empty for `npm run dev`. `DATA_FOLDER` is where past fund values are kept |

## What is new here

- **A stolen key you can try yourself.** The server signs [each attack](server/src/attack.ts) with the key that makes the real trades, and sends it even though it is bound to fail, so the refusal is on the ledger.
- **Quantum-safe control, shared by two people.** A fund's owner is a [contract account](contracts/parent/src/lib.rs) that checks ML-DSA-65 signatures with the network's own function, added in protocol 30 ([CAP-0087](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0087.md)). It lists one or two keys. Either can act alone, replace a lost one or remove the other. The AI's key is the same kind. This money may sit for 18 years, longer than today's usual signatures can be counted on.
- **A gold price that needs two sources.** [Reflector and Chainlink](contracts/prices/src/lib.rs) must both be current and within 5% of each other, and the vault gets the midpoint. Otherwise trading stops, while gifts and withdrawals carry on.
- **Real stock and bill prices where no oracle has them.** No testnet oracle carries either, so [our server](server/src/poster.ts) posts two every five minutes: SPYx, a tokenized S&P 500 fund, as it trades on Kraken, and the US Treasury's own rate for 13-week bills. The vault stops trading when a post is over 15 minutes old.
- **An oracle that replays history.** Demo funds are priced by a [contract](contracts/replay/src/lib.rs) holding 98 years of real yearly returns, 1928 to 2025. A six-minute demo is six real years and not an invented curve.
- **A guide that can only propose.** [It](server/src/guide/ai.ts) reads the fund's real state, drafts plan changes and can have the fixed trading rules check the mix now. It has no tool that signs a plan or takes money out.

## Who it's for

A family says what they hope for in a sentence, reads a plan, picks a birthday and sends the grandparents a link. There is no wallet to install and no ticker to choose.

The nearest thing in the US is a Trump Account. Others can add to it, and the money generally can't come out before the year the child turns 18 ([IRS](https://www.irs.gov/newsroom/treasury-irs-issue-guidance-on-trump-accounts-established-under-the-working-families-tax-cuts-notice-announces-upcoming-regulations)). It is for children with a US Social Security number, and until then it holds only funds that track indexes of mainly US companies ([IRS](https://www.irs.gov/newsroom/treasury-irs-issue-proposed-regulations-on-eligible-investments-for-trump-accounts-under-the-working-families-tax-cuts)). Tiptoe is that shape for any family, with treasury bills and gold beside stocks.

Why a contract and not a company? A company can change its terms, and you trust its staff and its systems to keep to them. Here the date and the limits are checked by the network, nobody can change the rules, including us, and anyone can look. The price is that nobody can help if every key is lost.

## From test tokens to the real thing

The three things a fund holds already exist as tokens on Stellar, though not for everyone:

- **Treasury bills.** Franklin Templeton's BENJI, a US-registered government money fund, has kept its record of who owns what on Stellar since 2021 ([Stellar's case study](https://stellar.org/case-studies/franklin-templeton)).
- **Stocks.** In October 2026 Janus Henderson and Centrifuge launched JQQQ, a fund that tracks the Nasdaq-100, only on Stellar. It takes eligible investors and no US persons ([announcement](https://stellar.org/press/janus-henderson-and-centrifuge-launch-blockchain-native-fund-tracking-the-nasdaq-100-index-r-jqqq)). DTCC, whose depository looks after securities worth $114 trillion, expects tokens of them on Stellar in the first half of 2027 ([announcement](https://www.dtcc.com/press-releases/2026/tokenization-service-to-connect-with-stellar-public-blockchain-as-dtc-advances-multi-chain-strategy)).
- **Gold.** Matrixdock's XAUm, backed one for one by physical gold, came to Stellar in June 2026 ([announcement](https://www.aap.com.au/aapreleases/cision20260624ae89919/)).

RedStone lists prices for BENJI and XAUm on Stellar mainnet ([oracle providers](https://developers.stellar.org/docs/data/oracles/oracle-providers)), which would take the place of the two prices our server posts today. The vault reaches its exchange and its prices through [two small interfaces](contracts/interfaces/src/lib.rs), so real ones can go behind them.

**Real dollars.** Today givers use a throwaway test account the browser makes, filled with test dollars. A real fund would need a way in from a bank or cash. MoneyGram Ramps already lets people pay in and take out USDC on Stellar through other companies' apps ([Stellar docs](https://developers.stellar.org/docs/tools/ramps/moneygram)), but Tiptoe has no connection to it.

**What the promise would not cover.** A regulated token's issuer can usually freeze it or take it back. Franklin Templeton can do both with BENJI if a court orders it, and only wallets it has approved can hold it (same case study). Our contract could not stop that. A real Tiptoe also needs a licensed partner, identity checks and an audit. None of that has been done.

## How Stellar is used

- **The rulebook is a contract.** The [vault](contracts/vault/src/lib.rs) has no admin, no upgrade and no key of its own. It checks every trade against the plan, a price and a yearly loss limit.
- **Monthly gifts are token allowances.** The money stays with the giver until each month's gift is due.
- **Parents need no lumens.** The server pays the network fees for what their key signs.

The vault is [`CBOQY5DE…3QSC`](https://stellar.expert/explorer/testnet/contract/CBOQY5DEAMIX6SNDKLUGQD5PMM3SK4F2ROYVVFHTPI6GQUISFVOZ3QSC) on testnet. Demo funds use two more copies of the same code. They and the rest are listed in [the proof](docs/PROOF.md).

## How AI is used

OpenAI's GPT-6 Luna does two jobs. As the [planner](server/src/planner) it reads what a family hopes for and how they feel about losses, picks the mix for each stage of childhood and explains it. As the guide it answers questions. Code works out every figure it quotes about money, sends back an answer containing a dollar amount nobody gave it, and rejects any plan that breaks the rules.

AI does not pick trades. [Fixed rules](server/src/agent.ts) aim for the middle of each approved range, and sign with what the app calls the AI's key. The app takes the child's name out of what is sent and asks people to leave other names out. OpenAI is told not to store it.

## What it doesn't do

- It can't protect against falling markets, or against badly timed trades inside the plan.
- The gold guard can't catch a price that is wrong by less than 5%, or two sources that are wrong together.
- The stock and bill prices in a real-time fund are posted by our server with one key. Whoever holds that key decides them, and if the server stops, those funds stop trading until it is back. Gifts, withdrawals and demo funds carry on.
- The guide can be mistaken in its words, and it is not a financial adviser.
- A demo fund shows one stretch of the past, smoothed inside each year. It is not a forecast. New ones start between 1946 and 1995, so none lives through 1929 and only a long one can reach 2008. The **Future** estimate and the worst year shown with a plan do count those.
- Family transactions and network fees still use Stellar's usual signatures. So do the test tokens and the network itself. The quantum-safe part is control of the fund: its plan, its trades and its withdrawals. Once paid out, the money is in whatever account the parent chose.
- A second guardian can replace a lost key, but can also take everything after the date without asking, so it has to be someone trusted. If every key is lost along with its 24 words, nobody can open the fund.
- The chain keeps what was put in but not past values, so the server records those while it runs. The line has gaps for any time it was off.
- Stellar allowances last about 180 days, so monthly givers must renew.
- The contracts have not been audited.

## What's where

| | |
|---|---|
| `contracts/` | Rust contracts: vault, parent account, and the test market, tokens, prices, replayed prices and burglar |
| `packages/sdk/` | What the app and server use to talk to the contracts |
| `server/` | Planner, guide, monthly collections, trades, price posts, past values, network fees for parents |
| `web/` | The app |
| `brand/` | Brand guide and logo files |

MIT licensed. Fonts are under the SIL Open Font License, see `brand/fonts/`.
