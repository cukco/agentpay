# Verifier

Requires Node >=22.13 (SQLite). Build before running tests so the isolated check
worker is available: `pnpm --filter @agentpay/core build && pnpm --filter @agentpay/verifier build`.

## Shared checks (`@agentpay/verifier/checks`)

`createCheckRunner({ oracle })` accepts `{spec, body, contentType, receivedAt}` and
returns `{outcome, reasonCode, evidenceHash, oracle}`. All six frozen check types
are supported. Use the receipt's saved `receivedAt` and saved oracle snapshots as
the runner's second argument when replaying evidence; replay never reads live
oracle values. `createOracleReader(client)` accepts a viem client with fallback
transports; configure transport timeouts/retries within the 500 ms check budget.

Each request gets a worker with a 64 MiB heap, a 500 ms check deadline and a 2 s
whole-request deadline (including worker startup), with at most four workers.
Timeout/crash/overload yields INCONCLUSIVE/21. Oracle errors yield
INCONCLUSIVE/20. Raw bytes are hashed before any JSON conversion. Prices use
bigint fixed-point arithmetic at eight decimals. Schemas are AJV 2020 strict;
patterns use RE2/WASM instead of native JavaScript regex. This preserves linear
regex execution without native compilation. Unsupported RE2 expressions fail
closed as INCONCLUSIVE rather than running an unsafe fallback.

References: [AJV options](https://ajv.js.org/options),
[RE2/WASM syntax restrictions](https://github.com/google/re2-wasm).
