# Tiptoe

A child's savings fund on Stellar testnet. Rust contracts in `contracts/`, a TypeScript SDK in `packages/sdk/`, a Hono server in `server/` and a React app in `web/`, as npm workspaces. `README.md` says what it does and who for, `docs/SPEC.md` holds the rules, and `docs/PROOF.md` holds the transactions that back each claim.

## How to run

1. `npm install`. Node 22 or newer.
2. `npm run setup`. Makes three funded testnet accounts and the AI's key and writes them to `.env`. About 30 seconds. Done when it prints `Next: npm run dev`.
3. `npm run dev`. The app is at http://localhost:5173 and the API at http://localhost:8787.

The contracts are already on testnet, at the addresses in `packages/sdk/src/deployments.ts`. Work against those. `npm run deploy` puts up a whole new set and leaves every existing fund behind, so run it only when asked to.

## How to check

- `npm run e2e`: the whole promise on testnet, through the same client the app uses. About 5 minutes, two of them waiting for a demo fund's date. It starts its own server if none is running, and has passed when its last line is `Every step did what it should.`
- `npm test`: 57 Rust tests and 123 TypeScript tests. Needs Rust, and the first run compiles for a few minutes.
- `npm run typecheck`, `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings`.
- `stellar contract build --locked` (stellar CLI 30) rebuilds the contracts. The sha256 of each file in `target/wasm32v1-none/release/` equals its entry under `code` in `deployments.ts`.

## What the code does not say

- A failed transaction can be the expected result. `server/src/attack.ts` sends each attack although the network has already said it will fail, so that the refusal is on the ledger.
- Fund ids say which prices a fund runs on. `a12` and `b3` are demo funds on replayed history, which needs nothing outside the contracts. `12` is a fund on real time and live prices: gold needs Reflector and Chainlink both fresh, and stocks and bills need a post under 15 minutes old from the hosted server. Without them trading stops with `StalePrice` or price errors 101 to 103, while gifts and withdrawals carry on. That is the contract working.
- Without `OPENAI_API_KEY` the plan is a starter plan and the guide answers five set questions. Every command above still passes.
- `.env` holds funded testnet keys and perhaps an OpenAI key. Keep it out of commits and out of anything printed.
- A child's name or birth date stays in the browser. It goes neither on chain, nor to the server, nor into a log.
- Words on screen are plain: short sentences, no semicolons or dashes, no hype, and test money is always called test money.
