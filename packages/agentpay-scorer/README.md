# AgentPay Scorer

Node >= 22.13, pnpm 10.30.3. `createApp(deps)` returns Hono without opening a port.
All timestamps use an injected Unix-seconds clock; chain and HTTP clients are injected.

```bash
pnpm --filter @agentpay/core build
SCORER_PRIVATE_KEY=... FUJI_RPC_URL_1=... pnpm --filter @agentpay/scorer dev
```

Environment: `PORT` (8788), `HOST` (127.0.0.1), `SCORER_DB` (`./scorer.db`),
`AGENTPAY_ESCROW`, `AGENTPAY_ESCROW_START_BLOCK` (required for custom escrow),
`SELLER_AGENT_ID` + `SELLER_ENDPOINT` (operator-configured probe), `ATTACKER_ADDRESS`
(optional demo-only addition to the blocklist). Never put keys in browser configuration.

- `GET /v1/score/:agentId`: frozen `ScoreResponse`.
- `GET /v1/attestation/:agentId?wallet=0x...`: frozen attestation; mismatch → 409,
  chain verification failure → 503, invalid input → 400. EIP-712 TTL is 3000 seconds.
- `POST /v1/sellers/:agentId/wallet-proof`: frozen `WalletProofRequest`; `issuedAt`
  is an ISO-8601 timestamp. Sign the exact core `walletProofMessage` with the mainnet wallet.
- `GET /v1/health`: process/config health; scoring requests independently verify the chain.

Reference score:

```
min(40, 10*log10(1 + incomingUSDCTransactions)
        + 10*log10(1 + totalUSD/100)
        + min(10, ageInMonths) + (valid402Probe ? 5 : 0))
```

Only proven wallets are queried on Avalanche mainnet. Routescan is cached for one hour;
errors are cached for 60 seconds and contribute no score. Pagination is bounded to 10,000
records: larger histories are unavailable rather than silently truncated. Outgoing,
self, failed and duplicate transfers are excluded. With multiple proofs the strongest
individual reference score is used, avoiding overlap between wallet histories.

Real score reads escrow events and terminal session state at a fixed block, cross-checks
successful feedback count against ERC-8004 `getSummary(agentId,[escrow],"agentpay","")`,
and refuses to sign incomplete history. Sessions below 100000 USDC base units are excluded,
as are seller/proven-wallet buyers. Session feedback includes fail-heavy penalties and is
clamped to 0–100. Each buyer's sessions are weighted by `min(10, log1p(passedAmount/100000))`,
then all buyers receive equal weight. Final score is
`round((8*reference + distinctBuyers*real)/(8+distinctBuyers))`.

Flags: bit 0 = reference only, bit 1 = blocklisted payment or proven wallet. Blocklisted
attestations are signed so escrow can reject them with `SellerFlagged`.

The checked-in snapshot comes from [OFAC SDN XML](https://sanctionslistservice.ofac.treas.gov/api/download/sdn.xml).
It records retrieval time and source SHA-256. Refresh using
`python3 packages/agentpay-scorer/scripts/update-blocklist.py`. The demo attacker is configured
separately and is never presented as an OFAC-listed address.

```bash
cd contracts && forge build
cd ..
pnpm --filter @agentpay/scorer build
pnpm --filter @agentpay/scorer test
```

Integration test requires Anvil (`ANVIL_BIN` may override its location). It deploys the real
escrow with test registries/token, opens using the HTTP attestation, checks finalized score,
and verifies expiry on chain. This is local Anvil coverage, not evidence of a Fuji run.

Known integration boundaries: proving a wallet follows the frozen single-signature API;
it does not authenticate the ERC-8004 owner as an HTTP caller. Identity rotation clears
prior proofs. Stronger dual-owner authorization needs an interface review. The service
currently rescans chunked history per request; an incremental index is needed for large deployments.
