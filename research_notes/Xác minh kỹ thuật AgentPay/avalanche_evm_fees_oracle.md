# Avalanche C-Chain: EVM feature support, gas fees, Chainlink AVAX/USD (as of 2026-11-12)

On-chain checks were run on 2026-11-12 (unix ~1794466821) with Foundry `cast` against the public RPCs `https://api.avax.network/ext/bc/C/rpc` (chainId 43114) and `https://api.avax-test.network/ext/bc/C/rpc` (chainId 43113). Both endpoints report client `avalanchego/1.15.3` (rpcchainvm=47). "On-chain check" in the notes below means the result came from these direct RPC calls, not from a web source.

## Q3: EVM feature support (EIP-7702, Pectra/Prague, EIP-1153, MCOPY, PUSH0); evm_version for Foundry

### Takeaway
C-Chain (mainnet and Fuji) supports the Cancun opcode set: PUSH0, TSTORE/TLOAD, MCOPY and BLOBBASEFEE all work on-chain today, and the secp256r1 (P-256) precompile is at 0x100. It does **not** support EIP-7702 (type-4 transactions are rejected), the Prague BLS precompiles, EIP-2935, or the Osaka CLZ opcode. No Avalanche upgrade has delivered "Pectra-equivalent" features; Granite and Helicon were Avalanche-specific upgrades. OpenZeppelin `ReentrancyGuardTransient` can be used. Foundry should pin `evm_version = "cancun"`.

### Cited Findings
- **Upgrade timeline (EVM-relevant):**
  - Durango: mainnet activation 11 AM ET (16:00 UTC), March 6, 2024. It brought the Shanghai EVM changes, which include PUSH0 (EIP-3855); this attribution comes from background knowledge and was confirmed on-chain below. — [Avalanche blog: Durango](https://www.avax.network/blog/durango-avalanche-warp-messaging-comes-to-the-evm); [crypto.news](https://crypto.news/?p=14256404)
  - Etna: Fuji activation Nov 25, 2024; mainnet activation Dec 16, 2024. — [Avalanche blog: Etna](https://www.avax.network/blog/etna-enhancing-the-sovereignty-of-avalanche-l1-networks); [AvalancheGo releases](https://docs.avax.network/docs/nodes/releases)
  - ACP-131 (Cancun EIPs) is "Activated" and includes EIP-1153 (transient storage), EIP-5656 (MCOPY), EIP-6780 (SELFDESTRUCT change) and EIP-7516 (BLOBBASEFEE). From EIP-4844 only the BLOBHASH opcode is included; blob transactions are excluded and blocks containing them are invalid. The ParentBeaconRoot header field is kept and set to zero. The ACP page itself only says "next network upgrade". That upgrade was Etna, but this link is inferred from the timeline and is commonly stated, not quoted from the ACP page. — [ACP-131](https://docs.avax.network/docs/acps/131-cancun-eips)
  - Fortuna (AvalancheGo v1.13.0, released March 24, 2025) contains ACP-176 (dynamic EVM gas limit and price discovery). Mainnet activation date: see Q7 gaps. — [AvalancheGo releases](https://docs.avax.network/docs/nodes/releases)
  - Granite (AvalancheGo v1.14.x) contains ACP-181 (P-Chain epoched views), ACP-204 (secp256r1/P-256 verification precompile, aimed at WebAuthn and passkeys) and ACP-226 (dynamic minimum block times, adding `timestampMilliseconds` and `minDelayExcess` header fields). Fuji activation Oct 29, 2025; mainnet Nov 19, 2025 at 16:00 UTC. — [Avalanche blog: Granite](https://docs.avax.network/blog/granite-upgrade); [v1.14.0 release notes](https://newreleases.io/project/github/ava-labs/avalanchego/release/v1.14.0); [Chainstack Granite](https://docs.chainstack.com/docs/avalanche-granite-upgrade)
  - Helicon (AvalancheGo v1.15.0) contains ACP-194 (Continuous Execution / streaming async execution), ACP-236, ACP-267, ACP-273, ACP-283 (dynamic minimum gas price) and ACP-285. Fuji activation July 28, 2026 at 15:00 UTC; mainnet Sept 22, 2026 at 15:00 UTC. Chainstack lists no opcode or precompile changes. — [Chainstack Helicon](https://docs.chainstack.com/docs/avalanche-helicon-upgrade.md); [v1.15.0 release notes](https://newreleases.io/project/github/ava-labs/avalanchego/release/v1.15.0); [Bitcoinist](https://bitcoinist.com/avalanche-helicon-upgrade-set-for-september-22-mainnet-activation/). One official docs page ([Helicon Upgrade](https://docs.avax.network/docs/primary-network/helicon-upgrade)) still showed mainnet as "Not yet scheduled" and appears stale. Both RPCs run 1.15.3 and blocks carry Helicon/ACP-283 header fields (`minPriceExponent`, `settledHeight`, etc.), which is consistent with Helicon being live.
- **EIP-7702 status:** ACP-209 ("EIP-7702-style Account Abstraction") has status **Proposed**. It has no reference implementation, and "a network upgrade [has] to be scheduled". The Avalanche version differs from Ethereum's because plain EIP-7702 breaks invariants needed by ACP-194 Continuous Execution. It adds a reserved-balance mechanism (a `ReservedBalanceManager` precompile at `0x0200…0006` and a new `eth_getReservedBalance` RPC) and changes nonce handling, so contract-creation addresses may not match the nonce-derived address. — [ACP-209](https://docs.avax.network/docs/acps/209-eip7702-style-account-abstraction)
- A Fireblocks support page says its EIP-7702-based "Universal Gasless" feature will reach Avalanche only "once they integrate EIP-7702". — [Fireblocks](https://support.fireblocks.io/hc/en-us/articles/19948199000092)
- **On-chain checks (mainnet and Fuji gave identical results):**
  - PUSH0: init code `0x5f5f5260205ff3` returned 32 zero bytes. **Supported.**
  - TSTORE/TLOAD: `0x600760005d60005c5f5260205ff3` returned `…07`. **Supported.**
  - MCOPY: `0x602a5f5260205f60205e60206020f3` returned `…2a`. **Supported.**
  - BLOBBASEFEE (0x4a): returned `…01`. **Supported.**
  - CLZ (0x1e, Osaka/Fusaka EIP-7939): error `invalid opcode: opcode 0x1e not defined`. **Not supported.**
  - EIP-7702: a signed type-4 transaction with an authorization (throwaway key) was rejected with `transaction type not supported`. A type-2 transaction from the same unfunded key got the expected `insufficient funds` error, so the rejection is specific to type 4. **Not supported.**
  - P-256 precompile at `0x…0100` with the RIP-7212 valid test vector returned `…01`. **Supported** (ACP-204).
  - BLS12-381 G1ADD (EIP-2537) at `0x…0b` with empty input returned `0x` with no error, which is the behaviour of a call to an empty account; on Ethereum this input makes the precompile fail. EIP-2935 history contract `0x0000F90827F1C53a10cb7A02335B175320002935` has no code. **Prague precompiles and system contracts are absent.**
  - Block headers contain `blobGasUsed=0`, `excessBlobGas=0` and a zero `parentBeaconBlockRoot`, consistent with ACP-131. There is no `requestsHash` field, so no Prague EIP-7685.

### Inferences
- OpenZeppelin 5.x `ReentrancyGuardTransient` (and `TransientSlot`/`StorageSlot` transient helpers), which need EIP-1153, will work on both Fuji and mainnet. They have been usable since Etna (Fuji Nov 25, 2024; mainnet Dec 16, 2024).
- **Foundry: set `evm_version = "cancun"` explicitly** in foundry.toml. Recent solc versions default to `prague` (0.8.30) and, in newer releases, `osaka`. Prague codegen adds no new opcodes and would probably still deploy, but `osaka` can emit CLZ (0x1e), which the C-Chain rejects. Pinning `cancun` matches the chain exactly and still enables PUSH0, MCOPY and transient storage. Also run fork tests with `--evm-version cancun`.
- Do not rely on EIP-7702 (smart-EOA delegation, batched EOA calls, 7702 sponsored-gas patterns) for the Avalanche design. Use ERC-4337 or plain smart-contract wallets instead. If ACP-209 ships later, its semantics will differ from Ethereum's (reserved balances, nonce/address quirks).
- The P-256 precompile at 0x100 is available. That matters if the Policy Wallet wants passkey/WebAuthn signers; OZ 5.x `P256.sol` uses the RIP-7212 precompile when present.
- Because of ACP-194 Continuous Execution (Helicon), the `latest` tag resolves to the last *executed* block and can lag accepted blocks; `safe` and `finalized` resolve to the last settled block. — [Chainstack Helicon](https://docs.chainstack.com/docs/avalanche-helicon-upgrade.md). Backends and indexers should account for this.

### Gaps
- No official Avalanche page states "Durango = Shanghai/PUSH0" in the sources fetched; the PUSH0 claim is backed by the on-chain test and background knowledge.
- I could not confirm whether any upgrade after Helicon is scheduled that includes ACP-209 or other Prague EIPs. None was found.
- The "Octane" name appeared only as an Avalanche blog title about C-Chain fees and gas target; its page body could not be retrieved (see Q7).

## Q7: C-Chain fee mechanism, current gas prices, Fuji comparison, AVAX price

### Takeaway
The C-Chain fee mechanism is ACP-176 (an exponential base fee with a dynamic gas target, from Fortuna, 2025) plus ACP-283 (a validator-voted dynamic **minimum** gas price, from Helicon, mainnet Sept 22, 2026). On 2026-11-12 the mainnet floor sits at **7.5 gwei (7.5 nAVAX)**: the base fee is pinned at about 7.50–7.58 gwei and blocks are about 1% full. Fuji's floor is **10 wei**, about 7.5×10⁸ times cheaper. Fuji gas *units* are representative; Fuji gas *prices* are not. At AVAX ≈ $8.6, a mainnet ERC-20 transfer costs about $0.004 and an escrow-create (~150k gas) about $0.01.

### Cited Findings
- **ACP-176** (in Fortuna, AvalancheGo v1.13.0, released March 24, 2025) introduced dynamic EVM gas limits and price discovery. — [AvalancheGo releases](https://docs.avax.network/docs/nodes/releases). Before ACP-176 the C-Chain gas price was about 25 nAVAX, and after it prices fell as low as about 10⁵ wei (0.0001 nAVAX), with a 1 wei floor. — [ACP-283](https://github.com/avalanche-foundation/ACPs/blob/main/ACPs/283-dynamic-minimum-gas-price/README.md)
- **ACP-283** (status Activated; part of Helicon):
  - Validators vote on a minimum gas price M = e^(q/D) wei, where q is the header field `minimumGasPriceExponent` (shown as `minPriceExponent` in RPC output) and D = 415,828,534,307,635,077.
  - Each validator sets `min-price-target` in its config. Block builders move q by at most Q = 80,063,993,375,475 per block, so M can double or halve in about 3,600 blocks (~1 h).
  - The base fee becomes P = max(M, e^(x/K)). At activation q = 0, so M = 1 wei. The ACP gave 0.01 nAVAX only as an example floor.
  - — [ACP-283](https://github.com/avalanche-foundation/ACPs/blob/main/ACPs/283-dynamic-minimum-gas-price/README.md)
- Chainstack advises reading `eth_gasPrice` or `eth_feeHistory` instead of hardcoding a floor after Helicon. — [Chainstack Helicon](https://docs.chainstack.com/docs/avalanche-helicon-upgrade.md)
- **On-chain checks, mainnet (block 0x5f74403):**
  - `cast gas-price` = 7,671,563,371 wei (~7.67 gwei); `cast base-fee` = 7,664,578,953 wei.
  - `eth_maxPriorityFeePerGas` = 0x96 (150 wei).
  - The last 20 blocks in `eth_feeHistory` had base fees of 7,500,000,000 to 7,581,051,520 wei and gasUsedRatio of about 0.001–0.067.
  - Header `minPriceExponent` = 0x83378b98482090ea, which decodes with the ACP-283 formula to M = **7.500 gwei exactly**. The validators have voted the floor up from 1 wei to 7.5 gwei.
  - Header `gasLimit` = 0x4c4b400 (80,000,000).
- **On-chain checks, Fuji (block 0x3a1c7d4):**
  - `cast base-fee` = 10 wei; `cast gas-price` = 160 wei.
  - All 20 feeHistory base fees = 10 wei.
  - `minPriceExponent` = 0x0d49a784bcd1b8b0, which decodes to M = **10 wei**.
  - Header `gasLimit` = 0x1e84800 (32,000,000).
- **AVAX price:** the Chainlink AVAX/USD feed read on 2026-11-12 gave **$8.5924** (answer 859240750, 8 decimals) on mainnet and $8.6065 on Fuji (see Q5).
- **Cost estimates** at the 7.5 gwei mainnet floor and AVAX = $8.59 (my calculation):
  - 21k-gas transfer ≈ 0.0001575 AVAX ≈ $0.0014
  - 65k-gas ERC-20 transfer ≈ 0.00049 AVAX ≈ $0.004
  - 150k-gas escrow create ≈ 0.0011 AVAX ≈ $0.01
  - 1M-gas deployment ≈ 0.0075 AVAX ≈ $0.064

### Inferences
- The gas *units* used by a contract are the same on Fuji and mainnet, because both run the same EVM rules on the same AvalancheGo version. Use Fuji (or `forge test --gas-report`) for gas units, and price them with mainnet's live `eth_gasPrice`. Do not use Fuji prices, which are about 10 wei and effectively free.
- Mainnet's 7.5 gwei is a validator-voted floor, not congestion: blocks are about 1% full. It can move up or down (at most about 2× per hour) if the stake-weighted preference changes. Gas-estimation code should not hardcode it; read `eth_gasPrice`/`eth_feeHistory` and set `maxFeePerGas` with headroom (e.g. 2× base fee).
- Late-2026 typical mainnet gas price is therefore about 7.5–7.7 gwei, about 3× lower than the old pre-2025 25 nAVAX floor but much higher than the sub-nAVAX prices seen in 2025 between Fortuna and Helicon.

### Gaps
- No official announcement or forum post was found explaining *when* or *why* validators raised the mainnet floor to 7.5 gwei. The value is established only from the on-chain header decoding.
- The exact Fortuna mainnet *activation* date was not confirmed. Sources give the v1.13.0 *release* date of March 24, 2025; from memory, mainnet activation was April 8, 2025, but this is unverified.
- The "Octane" Avalanche blog post (C-Chain fees and gas target) could not be fetched, so its exact ACP and date are not confirmed here. — [Octane blog](https://www.avax.network/about/blog/octane-optimizing-c-chain-gas-fees)
- No independent market-data source was consulted for the AVAX price range; only the Chainlink oracle reading at one point in time is available.

## Q5: Chainlink AVAX/USD feeds on Avalanche mainnet and Fuji

### Takeaway
The AVAX/USD proxies are mainnet `0x0A77230d17318075983913bC2145DB16C7366156` and Fuji `0x5498BB86BC934c8D34FDA08E81D444153d0D06aD`. Both are verified on-chain: `description()` = "AVAX / USD", 8 decimals, and both were updating on 2026-11-12. The Fuji feed was last updated about 8.7 minutes before the check, so it is still live. I could not retrieve the heartbeat and deviation threshold from Chainlink's docs (the pages returned 404).

### Cited Findings
- BENQI's docs list `0x0A77230d17318075983913bC2145DB16C7366156` as the Chainlink AVAX feed on Avalanche. — [BENQI price feeds](https://docs.benqi.fi/resources/contracts/price-feeds)
- **On-chain check, mainnet** `0x0A77…6156`:
  - `description()` = "AVAX / USD"; `decimals()` = 8.
  - `latestRoundData()` = roundId 36893488147419966405, answer 859240750 ($8.5924), startedAt 1794466727, updatedAt 1794466730, answeredInRound = roundId.
  - updatedAt was about 91 s before the check time (1794466821).
- **On-chain check, Fuji** `0x5498…06aD`:
  - `description()` = "AVAX / USD"; `decimals()` = 8.
  - `latestRoundData()` = roundId 55340232221128819870, answer 860650000 ($8.6065), updatedAt 1794466302.
  - updatedAt was about 519 s before the check time, so the feed is actively updating.
- Chainlink's AVAX/USD feed *on Ethereum mainnet* lists a 2% deviation threshold. That is a different network and must not be applied to the Avalanche feed. — [data.chain.link AVAX/USD (Ethereum)](https://data.chain.link/feeds/ethereum/mainnet/avax-usd)
- Chainlink-oriented guidance: many feeds have heartbeats longer than an hour, and consumers should check `updatedAt` against the heartbeat or their own staleness limit. — [Arbitrary Execution: Circuit Breakers deep-dive](https://medium.com/arbitrary-execution/circuit-breakers-a-chainlink-deep-dive-52b6f5b8c1e)

### Inferences
- The high roundIds (36893488147419966405 ≈ phase 2 × 2⁶⁴ + n on mainnet; 55340232221128819870 ≈ phase 3 × 2⁶⁴ + n on Fuji) show the proxies have been migrated to newer aggregator phases. Always use the proxy address, never the aggregator.
- Mainnet updated about 90 s before the check and Fuji about 9 min before. Fuji Data Feeds therefore appear maintained as of Nov 2026, but testnet feeds carry no SLA. The contract should have a configurable staleness bound, and tests should mock the feed.
- Suggested consumer checks: `answer > 0`, `updatedAt != 0`, `block.timestamp - updatedAt <= maxStaleness` (configurable; set it after confirming the official heartbeat), and scale by `decimals()` = 8.

### Gaps
- **Heartbeat and deviation threshold for the Avalanche mainnet and Fuji AVAX/USD feeds are not confirmed.** `docs.chain.link/data-feeds/price-feeds/addresses?network=avalanche` returned HTTP 404 to the fetcher. Check https://data.chain.link/feeds/avalanche/mainnet/avax-usd manually. Do not assume Ethereum's 2% figure.
- No official Chainlink statement on Fuji feed deprecation was found in either direction. Liveness is established only by the on-chain `updatedAt`.
