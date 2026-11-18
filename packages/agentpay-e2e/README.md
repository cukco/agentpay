# E2E — D6/D7

This branch is based on `d/scorer` and includes the isolated Facilitator error-decoding fix
from `d/qa`. These dependencies must land before or alongside this PR.

`startStack()` deploys the real Escrow/BuyerRules to local Anvil (43113), with mock USDC and
ERC-8004 registries. Scorer, Facilitator and the available Verifier routes run in the same
process on ephemeral ports. Keeper uses the same clock, synchronized by `advance(seconds)`.
The harness opens sessions through real HTTP Scorer/Facilitator calls; it does not claim
to be the Buyer SDK. `balances()`, `write()`, `open()`, `stop()` are available to tests.

```bash
pnpm install --frozen-lockfile
cd contracts && forge build
cd ..
pnpm --filter @agentpay/e2e... build
pnpm --filter @agentpay/e2e test:anvil
```

`ANVIL_BIN` overrides the binary. Anvil and HTTP services bind port zero; the OS allocates all ports. All keys used are the public Anvil development keys.

| Scenario | Current coverage |
|---|---|
| E1 | TODO: approve SDK, relay, 15 PASS + 3 FAIL, auto-close, settlement |
| E2 | Real contract rejection for cap and score, zero new sessions and unchanged balances |
| E3 | TODO: persisted seller checkpoint after actual Verifier outage |
| E4 | HTTP open → Keeper expiry refund, exact balances and no feedback |
| E5 | TODO: SDK independently detects false PASS and challenges |
| E6 | Signed close/challenge → Keeper expiry, exact cap + bond refund |
| E7 | Two seller-signed deliveries → full refund and -100 feedback |
| E8 | Verifier revoke → new opens rejected, refund after expiry + grace |
| E9 | Signed empty verdict → no-fee full refund, no feedback |
| E10 | Contract/Facilitator pause boundary; browser pause coverage is on `d/dashboard` |

The three TODOs remain visible in Vitest output. Seven passing tests do **not** satisfy
M4's 10/10 gate. The backend in `build` lacks relay/checks/receipts/checkpoint/close routes;
Buyer/Seller SDK packages in `build` are scaffolds. A Fuji-fork harness with real registries
and full SDK integration remains outstanding; the current local harness deliberately labels
its mock token/registry dependencies.

Fuji read-only preflight:

```bash
FUJI_RPC_URL_1=... VERIFIER_URL=... FACILITATOR_URL=... SCORER_URL=... \
  pnpm --filter @agentpay/e2e preflight:fuji
```

Requires public endpoints from B. It checks chain, bytecode and service availability without
spending funds. It is not a successful E1/E2/E4/E9 Fuji run. Actual Fuji tests need funded test
wallets, service signers matching deployment and the missing integrated service paths.
