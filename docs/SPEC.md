# Tiptoe build spec

A savings fund for a child. Family adds test dollars; AI writes a plan; fixed rules, signing with the AI's key, keep the mix inside what the parent approved; the money stays locked until a date, and only a guardian's quantum-safe key can take it out: the parent's, or that of one second adult the parent chose.

**Stellar testnet only.** Every asset is a test asset and every screen that shows value says so. Never add mainnet config.

## The promise we must prove
> Even if the AI's key is stolen, it cannot take money out, cannot leave the approved plan, and cannot lose more than the approved cap (default 2% in any 365 days) through trading.

Market falls are separate and are never described as covered.

## Contracts (`contracts/`, Rust, soroban-sdk 30, protocol 30)
None has an admin upgrade or a way to change rules without a guardian's key.

**`parent`**: a contract account holding one or two ML-DSA-65 public keys, each able to act alone. A signature is the pair `{public_key, signature}`. `__check_auth` refuses a key that is not listed, then checks the signature against that key with `env.crypto().ml_dsa_65_verify` and context `tiptoe-v1`. `set_keys(first, second?)` replaces the whole list and requires the account's own auth, so any listed key can add, replace or remove one. Its arguments cannot express no key or three. `keys()` reads the list. The account's address comes from the key it was opened with and never changes. Soroban's own auth entries give replay protection, nonce and expiry; do not invent a signing scheme.

**`vault`**: holds every fund, keyed by id. The same code is deployed three times, each with its own prices, markets and test tokens: once for real funds and twice for demo funds (see Demo funds). They share the test dollar. The app writes a fund in a demo vault with that vault's letter in front, `a12` or `b12`.
- `create_fund(parent_key, agent, unlock, demo, plan) -> id` deploys a `parent` account from a pinned wasm hash, so the owner is always quantum-safe. Plan approval at creation needs a signature from that same key. A key that already has an account reuses it, so funds opened with one key share their guardians. The app makes a new key for every fund. The unlock date is at most 30 fund years away; a plan has at most 10 stages and a loss cap of at most 5%.
- `deposit(from, fund, amount)`: anyone, in test dollars. Appends to the fund's yearly contribution marks (chart data must be readable from storage, not events).
- `start_monthly(from, fund, amount, expires) -> index`, `stop_monthly(fund, index)`, `collect(fund, index)`: token allowance based. A month is a twelfth of the fund's year and the first gift is due at once. `collect` is callable by anyone, only when due, takes exactly the agreed amount, and skips a month when the giver is short: no catch-up, no debt. Stellar lets an allowance last about 180 days, so a giver has to start again after that.
- `rebalance(fund, market, sell, buy, amount, min_out)`: agent only, on one of the markets fixed at deployment.
- `set_plan`, `set_agent` (including none), `withdraw(fund, to)`: parent account only, so either guardian. `withdraw` fails before `unlock` and sends each asset as it is, so it needs no price and no market. The unlock date never changes, and a fund takes no deposits after it.

Rules on every rebalance:
1. Assets are only the approved set: cash, stocks, bills, gold.
2. The result is inside the current plan stage's ranges, or no weight moved further from its range (a market move may have pushed it out).
3. Execution is within 1% of a fresh oracle price; a stale price stops trading.
4. Value lost to execution, as a share of the fund at that moment, is added to a rolling total of one fund year made of monthly buckets. Over the plan's cap, trading stops until old buckets expire. A bucket counts until all of it is over a year old. Shares, not dollars, so new deposits make no room for more losses.

**`market`**: a test exchange and test asset faucet, priced from the oracle with a small spread. The vault talks to it through a small trait so a real venue can replace it. Three are deployed: fair (0.1%), costly (0.9%, just inside rule 3) and unfair (5%). The last two are there to be attacked with.

**`burglar`**: what a thief with the agent's key might deploy. It makes many trades in one transaction, to burn a demo fund in trading costs.

**Prices**: use a live testnet feed (Reflector, RedStone, Pyth or Chainlink) for each asset where one exists; check the feed's contract, decimals, cadence and staleness first. Where none exists, a real price is read off chain and posted, and the UI names each price's source. Gold is live, from two feeds: Reflector, and Chainlink's rate for XAUm, a token backed by an ounce of gold. The quote is the middle of the two. There is none, so no trading, if either is missing, if Reflector is over 15 minutes old or Chainlink over 25 hours (it posts on a 0.1% move or once a day), or if they are more than 5% apart (`PriceError` 101 to 103, which a trade fails with under the same number). No testnet feed was found for a stock fund or treasury bills (Reflector, Chainlink, RedStone and DIA, 25 December 2026), so one account, the poster, writes them to the `prices` contract with `post(stocks, bills_yearly)`: the price of SPYx, a tokenized S&P 500 fund, on Kraken, and what the US Treasury says 13-week bills earn in a year. A bill token starts at $1 and grows on chain at the posted rate. The server posts every five minutes (`server/src/poster.ts`, key in `PRICE_POSTER_SECRET`), and skips a round it cannot read. A posted quote carries the time of its post, so the vault's 15-minute limit stops trading when the poster goes quiet. The poster's key decides those two prices and can do nothing else.

**`replay`**: the price feed of a demo vault. It is given what stocks, bills and gold returned in each calendar year from 1928 (`packages/sdk/src/history.ts`) once, at deployment, and plays them back one year a minute, in a straight line inside each year, then starts over. Its quotes are never marked live. `returns()` reads the rows back; nothing can change them.

## SDK (`packages/sdk`)
`src/types.ts` is the contract between the two halves. Backend implements `createClient`; the web app imports nothing else about chain or server.

When the price contract refuses to quote an asset, `getFund` still answers. The asset's `priceSource` is `none`, and its value and the fund's are null if the fund holds any. Nothing fills the gap with an old or guessed price. The Fund screen shows what was put in, says gold has no trusted price and that nothing is being traded, and leaves gifts and withdrawals as they were.

## Server (`server/`, TypeScript)
- `POST /api/plan`: the family's words to a plan. The model picks the mix and writes the explanation. **Code** computes the monthly amount and rejects any plan the contract would reject. With no API key it returns a rule-based starter plan with `source: "starter"`, never passed off as AI.
- Agent: decides each trade by fixed rules, never a model, and signs it with an ML-DSA-65 key of its own (`AGENT_SEED`). Its account runs the same `parent` contract with one key, created by `npm run setup`. The address is worked out from the contract's code as well as the key, so after a deployment with new account code, `npm run setup` makes a new account for the key `.env` already has. An ordinary account pays its fees and has no say over any fund.
- Guide: `GET /api/funds/:id/guide` says whether there is an AI and gives the set questions. `POST` answers the last message. The model has five tools: look at the fund, estimate its future, read its recent activity, have the fixed rules check the mix now, and draft a new plan. The last is there only when a guardian's browser asks before the date, and its draft goes to the parent to sign. No tool signs a plan or takes money out. An answer with a dollar figure that no tool and no person gave is sent back to be written again. With no API key, code answers the set questions with `source: "fixed"`, never passed off as AI.
- `GET /api/agent`: the address of the AI's account. `POST /api/funds/:id/agent`: has the fixed rules look at one fund now.
- Relay, `POST /api/relay`: pays fees for allowlisted calls to our vaults only. `POST /api/funds/:id/keys` pays for one more, `set_keys`, and only on the account that vault names as the fund's owner, approved by that account.
- Faucet, `POST /api/faucet`: funds a test account and gives it test dollars, rate limited.
- Keeper: collects due monthly gifts, records what each fund is worth and runs the agent. A slow trade holds up neither of the others.
- `GET /api/funds/:id/history`: those recorded values, oldest first. One text file per fund in `server/data/`, in a folder per vault, a point every five minutes (three seconds for a demo fund) and one whenever money comes in, each dated by the ledger's clock. No point is written while something the fund holds has no price.
- `POST /api/funds/:id/attack`: uses the real agent key against **demo funds only**, and returns the contract's real refusal.
- `POST /api/funds/:id/early`: sends a withdrawal a guardian's browser signed for a **demo fund that is still locked**, although it is bound to fail, so the refusal is on the ledger. The Fund screen uses it twice: with the guardian's own key (`Locked`) and with a new ML-DSA-65 key (`Unauthorized`).
- `GET /api/funds/:id/blocked`: refusals from those two that reached the ledger, for the activity list. Kept in memory, so a restart forgets them.
- Every other path: the built web app, once `npm run build` has made it. The server listens on this machine only unless `HOST` is set.

## Guardians
A fund starts with one guardian, the parent. On the Fund screen they can add a second: the browser makes the key, shows its 24 words once to hand over in person, signs `set_keys` with the parent's key and forgets the new one. The second guardian opens the family link and uses their 24 words, which work for any key the account lists. The same dialog makes a new key in place of a lost one, or removes it. A browser whose key was removed shows what a visitor sees.

## Growth
- **Fund** opens on a chart of recorded value against money put in. A demo's is marked in birthdays. Gains never count money the family added.
- **Future** is an estimate, labelled as one. It replays the approved plan through every run of calendar years since 1928 that is as long as the time left, using what US stocks, treasury bills and gold really returned each year (`packages/sdk/src/history.ts`, with its source), and shows the worst, a typical and the best run. No growth rate is assumed anywhere.
- **The worst year** shown with a plan is the calendar year in which that mix fell furthest, by name. **The monthly amount** for a goal is what reached it in three runs out of four. All three come from `packages/sdk/src/growth.ts`.

## Demo funds
Chain time cannot be skipped, so a demo fund uses one minute per year and is always labelled as sped up. It is stored in the fund when it opens and never changes. A year is a minute or 365.25 days; there is no other length.

Prices that move in real time would stand still for a fund that lives 18 years in 18 minutes, so demo funds get their own vaults, priced by `replay`. A fund that was in the middle of its life when the replay went from 2025 back to 1928 would see every price jump, so there are two demo vaults half a replay (49 minutes) apart. A new demo fund opens in the one replaying the most recent years that still has 31 minutes to run, which is longer than any fund the vault allows. That makes a new fund start somewhere between 1946 and 1995, and end no later than 2025. The app names the year a demo fund is living through and says the path inside a year is smoothed.

## Privacy
A child's name or birth date never goes on chain, to the server or into logs. Names live in the browser and in the share link's `#fragment`. The plan request and the guide send the child's age and free text, with the child's name taken out; the UI asks people not to include names.

## Out of scope
Mainnet, deposits from other chains, shielded amounts, a mobile app, individual stocks, key recovery beyond the 24 words and a second guardian, more than two guardians, and asking both to agree.
