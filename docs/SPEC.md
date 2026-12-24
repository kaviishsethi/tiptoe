# Tiptoe build spec

A savings fund for a child. Family adds test dollars; an AI agent keeps the mix inside a plan the parent approved; the money stays locked until a date, and only the parent's quantum-safe key can take it out.

**Stellar testnet only.** Every asset is a test asset and every screen that shows value says so. Never add mainnet config.

## The promise we must prove
> Even if the AI's key is stolen, it cannot take money out, cannot leave the approved plan, and cannot lose more than the approved cap (default 2% in any 365 days) through trading.

Market falls are separate and are never described as covered.

## Contracts (`contracts/`, Rust, soroban-sdk 30, protocol 30)
None has an admin upgrade or a way to change rules without the parent's key.

**`parent`**: a contract account holding one ML-DSA-65 public key, checked in `__check_auth` with `env.crypto().ml_dsa_65_verify` and context `tiptoe-v1`. `rotate(new_key)` requires its own auth. Soroban's own auth entries give replay protection, nonce and expiry; do not invent a signing scheme.

**`vault`**: holds every fund, keyed by id.
- `create_fund(parent_key, agent, unlock, plan) -> id` deploys a `parent` account from a pinned wasm hash, so the owner is always quantum-safe. Plan approval at creation needs a signature from that same key.
- `deposit(from, fund, amount)`: anyone, in test dollars. Appends to the fund's yearly contribution marks (chart data must be readable from storage, not events).
- `start_monthly(from, fund, amount, period)`, `stop_monthly(id)`, `collect(id)`: token allowance based. `collect` is callable by anyone, only when due, takes exactly the agreed amount, and skips a period when the giver is short: no catch-up, no debt.
- `rebalance(fund, sell, buy, amount, min_out)`: agent only.
- `set_plan`, `set_agent` (including none), `withdraw(fund, to)`: parent account only. `withdraw` fails before `unlock`. The unlock date never changes.

Rules on every rebalance:
1. Assets are only the approved set: cash, stocks, bills, gold.
2. The result is inside the current plan stage's ranges, or no weight moved further from its range (a market move may have pushed it out).
3. Execution is within 1% of a fresh oracle price; a stale price stops trading.
4. Value lost to execution is added to a rolling 365-day total made of dated buckets. Over the plan's cap, trading stops until old buckets expire.

**`market`**: a test exchange and test asset faucet, priced from the oracle with a small spread. The vault talks to it through a small trait so a real venue can replace it.

**Prices**: use a live testnet feed (Reflector, RedStone, Pyth or Chainlink) for each asset where one exists; check the feed's contract, decimals, cadence and staleness first. Anything else is a posted price labelled `simulated` all the way to the UI.

## SDK (`packages/sdk`)
`src/types.ts` is the contract between the two halves. Backend implements `createClient`; the web app imports nothing else about chain or server.

## Server (`server/`, TypeScript)
- `POST /api/plan`: the family's words to a plan. The model picks the mix and writes the explanation. **Code** computes the monthly amount and the bad-year figure and rejects any plan the contract would reject. With no API key it returns a rule-based starter plan with `source: "starter"`, never passed off as AI.
- Relay: pays fees for allowlisted calls to our contracts only.
- Faucet: funds a test account and gives it test dollars, rate limited.
- Keeper: collects due monthly gifts, posts simulated prices, runs the agent.
- `attack`: uses the real agent key against **demo funds only**, and returns the contract's real refusal.

## Demo funds
Chain time cannot be skipped, so a demo fund uses one minute per year and is always labelled as sped up.

## Privacy
A child's name or birth date never goes on chain, to the server or into logs. Names live in the browser and in the share link's `#fragment`. The plan request sends age and free text only; the UI asks people not to include names.

## Out of scope
Mainnet, deposits from other chains, shielded amounts, a mobile app, individual stocks, key recovery beyond the recovery code and `rotate`.
