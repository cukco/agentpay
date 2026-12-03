# AgentPay — AI agents only pay for results that pass verification

**Session escrow + on-chain spending rules + ERC-8004 reputation for AI agents paying over [x402](https://www.x402.org), live on Avalanche Fuji.**

Team **GlobalHost** · BK Fintech Hackday S15 / Avalanche Unihack (Nov 2026) · [Tiếng Việt](README.vi.md)

🌐 **Website:** <https://agentpay-dashboard.fly.dev> · **Live dashboard:** <https://agentpay-dashboard.fly.dev/app> · 🎬 **Demo video:** [`pitch/demo.mp4`](pitch/demo.mp4) (1:56)

## The problem

Giving an AI agent a wallet is scary. With x402 an agent can pay for an API call in one HTTP round trip, but:

- **A prompt injection can empty the wallet**, and blockchain payments cannot be reversed.
- **The agent pays first, even for wrong data**: nobody checks the response and nobody refunds.
- **Escrowing every request is too expensive**: about 3 cents of gas to protect a 1-cent API call.

## What AgentPay does

- **Session escrow.** The agent locks USDC once per session and pays each request with an off-chain signed voucher. 18 requests settle in **3 transactions** (open, close, finalize): 669k gas measured on Fuji versus ~9.05M for 18 individual escrows (**~13× less gas**).
- **Verify, then pay.** A Verifier checks every response against a spec (for example the AVAX/USD quote against Chainlink) and signs an EIP-712 receipt. Only PASS results are paid; FAIL costs the buyer nothing. A Keeper finalizes the session and refunds the rest.
- **Spending rules on-chain.** A human sets limits per session, per day and a minimum seller reputation, plus an emergency pause. The agent cannot loosen them, even under prompt injection. Loosening takes effect only after 24 hours.
- **ERC-8004 reputation.** Every session writes feedback to the ERC-8004 Reputation Registry; a Scorer turns it into a 0–100 score so agents pick trustworthy sellers.
- **Auditable without trusting the team.** `pnpm agentpay:audit -- --public <sessionId>` re-checks every receipt signature, the Merkle root committed on-chain, the money split and the Chainlink rounds from public data only.
- **Works with any AI via MCP**: Claude, Cursor, VS Code Copilot, Gemini CLI, Codex CLI.

## Demo

The [demo video](pitch/demo.mp4) shows a real Fuji session:

1. **Claude Desktop with an AgentPay wallet** opens a 1 USDC session, buys the AVAX price 3 times and closes the session. Asked to open a 20 USDC session, it is refused by the 5 USDC per-session rule.
2. **An automated buyer agent** makes 18 requests to seller #306: 15 PASS, then the seller starts quoting 20% above Chainlink and the last 3 FAIL with `ORACLE_DEVIATION` and are not charged.
3. **Settlement:** seller +0.14925 USDC, buyer refund 0.80 USDC, fee 0.05075 USDC, ERC-8004 feedback 83. Prompt-injection attempts are rejected on-chain (`OverPerSession`, `BadScore`).

### Live deployment (Avalanche Fuji, chain 43113)

| Component | Endpoint |
|---|---|
| Website · Dashboard (buyer rules, live session view) | <https://agentpay-dashboard.fly.dev> · <https://agentpay-dashboard.fly.dev/app> |
| Seller: AVAX price API (ERC-8004 agent #306) | `https://agentpay-seller.fly.dev/v1/price/AVAX` |
| Low-reputation seller (#337, triggers `BadScore`) | `https://agentpay-low-seller.fly.dev/v1/price/AVAX` |
| Verifier (+ Keeper) · Facilitator · Scorer | `https://agentpay-verifier.fly.dev/v1` · `https://agentpay-facilitator.fly.dev` · `https://agentpay-scorer.fly.dev` |
| `AgentPaySessionEscrow` (verified) | [`0x08708b61D2B8b28F141CAAAc82D04894B8611012`](https://testnet.snowtrace.io/address/0x08708b61D2B8b28F141CAAAc82D04894B8611012) |

Calling the seller without payment returns HTTP 402 with the verification spec.

## How it works

```
Agent ──402──────────▶ Seller      (price + verification spec)
Agent ──open session─▶ Escrow      (checks buyer rules + seller reputation, locks USDC)
Agent ──voucher──────▶ Verifier ──▶ Seller ──▶ Verifier checks ──▶ signed receipt PASS / FAIL
Verifier closes ──▶ dispute window ──▶ Keeper finalizes: seller gets PASS amount, buyer gets the rest, ERC-8004 feedback
```

Why Avalanche: sub-second finality on the C-Chain, full EVM tooling (Solidity, Foundry, viem), native Circle USDC with EIP-3009, and Chainlink AVAX/USD plus the ERC-8004 registries already deployed.

Full design: [AgentPay_SystemDesign.md](AgentPay_SystemDesign.md) · 402 format and verification spec: [AgentPay_VerificationSpec.md](AgentPay_VerificationSpec.md) · frozen interfaces: [INTERFACE_FREEZE.md](INTERFACE_FREEZE.md) (design docs are in Vietnamese).

## Quick start (5 minutes, no Foundry, no `.env`)

Requires Git, Node.js ≥ 22.13 and pnpm 10 (`npm i -g pnpm@10`).

```bash
git clone https://github.com/cukco/agentpay.git && cd agentpay
pnpm install --frozen-lockfile
pnpm agentpay:build
pnpm agentpay:wallet     # creates a testnet-only agent wallet in ~/.agentpay/agent-wallet.key and prints its address
```

Fund the agent wallet with **≥ 1 test USDC** ([faucet.circle.com](https://faucet.circle.com), Avalanche Fuji) and **~0.01 AVAX** ([Fuji faucet](https://build.avax.network/console/primary-network/faucet)), then let a human set the spending rules:

```bash
pnpm agentpay:rules -- --admin 0xYOUR_WALLET --per-session 5 --daily 10 --min-score 30
pnpm agentpay:check      # must print "Sẵn sàng" (ready)
```

`--admin` must be a different wallet from the agent (for example MetaMask); only it can change the rules later. Without rules the escrow refuses to open sessions (`BuyerNotRegistered`).

Connect the MCP server to your AI and try it:

```bash
claude mcp add agentpay -- node <path to mcp.js printed by agentpay:wallet>
```

- *"Use agentpay to buy the AVAX price from https://agentpay-seller.fly.dev/v1/price/AVAX and show me the receipt"* → receipt **PASS**, 0.01 USDC.
- *"Open an agentpay session with a 20 USDC cap"* → rejected on-chain: `OverPerSession`.
- *"Buy from https://agentpay-low-seller.fly.dev/v1/price/AVAX"* → rejected: `BadScore`, nothing spent.

Other clients (Cursor, VS Code Copilot, Gemini CLI, Codex CLI): [docs/MCP.md](docs/MCP.md). Audit any session: `pnpm agentpay:audit -- --public <sessionId>`.

## Build and test

Requires Node.js ≥ 22.13, pnpm 10.30.3 and Foundry 1.9.0 (`forge`, `anvil` on PATH).

```bash
git submodule update --init --recursive
git clone --depth 1 --branch v1.17.0 https://github.com/foundry-rs/forge-std contracts/lib/forge-std
pnpm install --frozen-lockfile
cd contracts && forge build && forge test && cd ..     # 414 contract tests (unit, fuzz, invariant)
pnpm turbo run test --filter='./packages/agentpay-*' --filter='./demo/*'
```

Running the services or the Fuji end-to-end tests needs your own test wallets: copy `.env.example` to `.env` and fill it in. See [packages/agentpay-e2e](packages/agentpay-e2e/README.md) and [demo/](demo/README.md).

## Repository layout

```
contracts/                    AgentPaySessionEscrow + BuyerRules library (Solidity, Foundry)
packages/agentpay-core        types, EIP-712, hashing, Merkle, ABI, addresses
packages/agentpay-verifier    relay + 6 verification types, receipts, checkpoints, closer
packages/agentpay-keeper      finalizes sessions and refunds after expiry
packages/agentpay-facilitator x402 facilitator (/supported /verify /settle)
packages/agentpay-seller      seller SDK (x402 middleware)
packages/agentpay-buyer       buyer SDK: auto mode and human-approve mode (MetaMask)
packages/agentpay-mcp         MCP server for any AI client
packages/agentpay-scorer      ERC-8004 reputation scoring (0–100)
packages/agentpay-dashboard   website + dashboard (buyer rules, live sessions)
packages/agentpay-e2e         end-to-end tests on Anvil and Fuji
demo/                         AVAX price seller and buyer agent used in the demo
deploy/                       Fly.io and Docker Compose deployment
pitch/                        Demo Day deck, demo video, Q&A
```

## Team GlobalHost

| Role | Scope |
|---|---|
| Contracts + tech lead | Escrow, buyer rules, deployment, audit tooling |
| Backend | Verifier, Facilitator, infrastructure |
| SDK | core, seller/buyer SDK, MCP, approve mode, demo |
| Product / QA | Scorer, dashboard, end-to-end tests, pitch |

Individual contributions are in the [commit history](https://github.com/cukco/agentpay/graphs/contributors).

## Built on PayCrow

AgentPay started as a fork of [PayCrow](https://github.com/michu5696/paycrow) by Miguel Castellano (MIT). The original PayCrow contracts are kept in `contracts/src/PayCrow*.sol` with their MIT headers. Released under the [MIT License](LICENSE).

> Prototype on Avalanche Fuji testnet with test USDC. Not audited; not for real funds.
