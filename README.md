# Tiptoe

**Savings that grow up with your child.** Family adds a little each month to treasury bills, stocks and gold. AI writes the plan, a parent approves it, and only the parent's quantum-safe key can ever take the money out.

[Proof on the ledger](docs/PROOF.md) · [Design and rules](docs/SPEC.md) · [Run it](#run-it) · Built for Stellar Hacks: Full Orbit

![Mia's demo fund four minutes in: worth $668.22 on the $500 put in, with a line showing how it got there while replaying 1987 to 1990](docs/images/fund.jpg)

**Stellar testnet only.** The tokens are test versions of the real thing and no real money is involved. The gold price is live and the stock and bill prices are simulated. A demo fund lives a year a minute, so its prices replay what stocks, bills and gold really did in each year since 1928. The app labels every price with which kind it is.

## The promise

> Even if the AI's key is stolen, it cannot take money out, cannot leave the approved plan, and cannot lose more than 2% in any year through trading costs.

Don't take our word for it. The app hands you the AI's real key and lets you try four ways to rob a demo fund. Each refusal is a failed transaction on the public ledger.

![Four break-in attempts, each blocked by the contract](docs/images/steal.jpg)

## Run it

You need Node 22 or newer. No wallet, no extension, no sign-up.

```sh
npm install
npm run setup   # makes and funds new testnet accounts, writes .env
npm run dev     # then open http://localhost:5173
```

| Do this | See this |
|---|---|
| 1. Choose **Try a demo fund**, then **Make Mia's fund** | A fund opens on testnet, approved by a quantum-safe key made in your browser. The AI has one of its own. One minute counts as a year, and the page tells you which real years Mia's fund will live through |
| 2. Wait a few seconds | The first $500 moves from cash into bills, stocks and gold, with a link to each trade. Then the value starts to move as those years are replayed, up or down |
| 3. Point at the line, then open **Future** | What the fund was worth at any moment, then what it could be worth at 18 if the years ahead went like a bad, a typical or a good run of real years since 1928 |
| 4. Back on **Fund**, ask for the money early, with your own key and then with someone else's | The contract answers `Locked` to yours and `Unauthorized` to the other, each a failed transaction you can open |
| 5. Choose **Try to steal it** and try all four | The contract answers `Unauthorized`, `OutsidePlan`, `BadPrice` and `LossCap` |
| 6. Go back and wait until Mia turns 18, about six minutes from the start | The parent's key opens the fund and the money comes out, with what it gained or lost over those years |

To have AI write plans from a family's answers, put an `OPENAI_API_KEY` in `.env` and restart. Without one you get a starter plan made from fixed rules, and the app says so.

```sh
npm test        # contract and TypeScript tests; needs Rust
npm run e2e     # the whole promise on testnet, about 5 minutes, prints its own links
```

## Who it's for

Parents and grandparents who want to put something aside for a child and have never invested. They say what they hope for in a sentence, read a plan, pick a birthday, and send the rest of the family a link. There is no wallet to install and no ticker to choose.

The idea is already familiar. In the US, Trump Accounts are investment accounts for children that family can add to and that stay locked until 18, but they hold US stock index funds only and need a US Social Security number ([IRS](https://www.irs.gov/newsroom/treasury-irs-issue-proposed-regulations-on-eligible-investments-for-trump-accounts-under-the-working-families-tax-cuts)). Tiptoe is that shape for any family, with treasury bills and gold beside stocks, and with the rules kept by a contract instead of a company.

## From test tokens to the real thing

The three things a fund holds exist as tokens on Stellar, or are on their way:

- **Treasury bills.** Franklin Templeton's BENJI, a US-registered government money fund, has kept its record of who owns what on Stellar since 2021 ([Stellar's case study](https://stellar.org/case-studies/franklin-templeton)).
- **Stocks.** In May 2026 DTCC, whose depository looks after securities worth $114 trillion, said it plans to let them be held as tokens on Stellar, and expects that in the first half of 2027. Russell 1000 shares and funds that track the big indexes are among the examples it is considering ([DTCC's announcement](https://www.dtcc.com/press-releases/2026/tokenization-service-to-connect-with-stellar-public-blockchain-as-dtc-advances-multi-chain-strategy)).
- **Gold.** Reflector already publishes its price on Stellar, which is what the app uses. Gold tokens are newer here: Matrixdock announced in June 2026 that it was bringing its XAUm to Stellar ([announcement](https://www.aap.com.au/aapreleases/cision20260624ae89919/)).

The vault reaches its exchange and its prices through [two small interfaces](contracts/interfaces/src/lib.rs), so real ones can go behind them without touching the rules. What is missing is not code. Regulated tokens such as BENJI can only be held by wallets their issuer has approved, so a real Tiptoe needs a licensed partner, identity checks and an audit. None of that has been done.

## How Stellar is used

- **Quantum-safe signatures (protocol 30, CAP-0087).** The vault has no key of its own. The two it obeys, the parent's and the AI's, each have a [contract account](contracts/parent/src/lib.rs) that checks an ML-DSA-65 signature with the network's own `ml_dsa_65_verify`. This money may sit for 18 years, longer than today's usual signatures can be counted on.
- **Smart contracts as the rulebook.** The [vault](contracts/vault/src/lib.rs) has no admin and no upgrade. It checks every trade against the plan, a price feed and a yearly loss limit.
- **Real-world assets.** Funds hold test versions of a treasury bill fund, a stock index and gold.
- **Reflector** supplies the live gold price.
- **History on the ledger.** Demo funds are priced by a [contract](contracts/replay/src/lib.rs) that holds 98 years of real yearly returns and plays them back a year a minute, so a six-minute demo is six real years and not an invented curve.
- **Token allowances** power monthly gifts. The money stays with the giver until each month's gift is due.

The vault is [`CAEXZO3T…74SDI`](https://stellar.expert/explorer/testnet/contract/CAEXZO3TLVLLUGAILHEQM3SCZVBGCCBQD6DZCVDMQ5ZD6AEUD5C74SDI) on testnet. Demo funds use two more copies of the same code. They and the rest are listed in [the proof](docs/PROOF.md).

## How AI is used

OpenAI's GPT-6 Luna reads what a family hopes for and how they feel about losses, then picks the mix for each stage of childhood and explains it. Ordinary code works out the monthly amount and the worst year that mix has had, from real yearly returns since 1928, and rejects any plan that breaks the rules. Family names are left out of what is sent, and OpenAI is told not to store it. See [`server/src/planner`](server/src/planner).

Everyday trades are made with the same limited key but by [fixed rules](server/src/agent.ts), not by a model: aim for the middle of each approved range.

## What it doesn't do

- It can't protect against falling markets, or against badly timed trades inside the plan.
- A demo fund shows one stretch of the past, smoothed inside each year. It is not a forecast. New ones start between 1946 and 1995, so none lives through 1929 and only a long one can reach 2008. The **Future** estimate and the worst year shown with a plan do count those.
- Family transactions and network fees still use Stellar's usual signatures. So do the test tokens and the network itself. The quantum-safe part is control of the fund: its plan, its trades and its withdrawals. Once paid out, the money is in whatever account the parent chose.
- If a parent loses both the browser key and the 24 recovery words, nobody can open the fund.
- The chain keeps what was put in but not past values, so the server records those while it runs. The line has gaps for any time it was off.
- Stellar allowances last about 180 days, so monthly givers must renew.
- The contracts have not been audited.

## What's where

| | |
|---|---|
| `contracts/` | Rust contracts: vault, parent account, and the test market, tokens, prices and replayed prices |
| `packages/sdk/` | What the app and server use to talk to the contracts |
| `server/` | Plan writer, monthly collections, trades, past values, network fees for parents |
| `web/` | The app |
| `brand/` | Brand guide and logo files |

MIT licensed. Fonts are under the SIL Open Font License; see `brand/fonts/`.
