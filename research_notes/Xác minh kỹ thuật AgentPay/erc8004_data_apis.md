# ERC-8004 (Trustless Agents) and blockchain data APIs for Avalanche

Research date: 2026-11-12. On-chain checks were run with Foundry `cast` against the public RPCs `https://api.avax-test.network/ext/bc/C/rpc` (chain-id returned 43113) and `https://api.avax.network/ext/bc/C/rpc` (chain-id returned 43114). The API probes were unauthenticated `curl` calls made the same day.

## Q4: ERC-8004 status, deployments, giveFeedback signature, feedback rules, aggregation

### Takeaway
The EIP page still lists ERC-8004 as **Draft**. The deployed reference contracts report `getVersion() = "2.0.0"`, and they are live on Avalanche Fuji and Avalanche C-Chain at CREATE2 vanity addresses beginning `0x8004`. Mainnets share one set of addresses and testnets share another. The current `giveFeedback` has no `feedbackAuth` and checks only `msg.sender`, so an escrow contract can be the client. It reverts when the caller is the agent's owner or an approved operator. `getSummary` requires a non-empty `clientAddresses` list, which suits a design where the score uses only feedback from our escrow contract.

### Cited Findings

**Status / version**
- EIP-8004 is "Draft, Standards Track: ERC", created 2025-08-13. The page has no last-updated date. — [EIP-8004](https://eips.ethereum.org/EIPS/eip-8004)
- The reference repo is `github.com/erc-8004/erc-8004-contracts`. It has no tagged releases, an empty Releases section and about 136 commits on `master`. It contains `ERC8004SPEC.md`, `VANITY_DEPLOYMENT_GUIDE.md`, `UPGRADEABLE_IMPLEMENTATION.md` and an `abis/` directory. All three registries are upgradeable, and the Identity Registry is "an upgradeable ERC-721". — [erc-8004-contracts repo](https://github.com/erc-8004/erc-8004-contracts)
- According to the repo README, the Validation Registry part of the spec "is still under active update and discussion with the TEE community" and will be revised in a later spec update. — [erc-8004-contracts repo](https://github.com/erc-8004/erc-8004-contracts)
- Source: `ReputationRegistryUpgradeable.getVersion()` is `pure` and returns `"2.0.0"`. — [ReputationRegistryUpgradeable.sol](https://raw.githubusercontent.com/erc-8004/erc-8004-contracts/master/contracts/ReputationRegistryUpgradeable.sol)
- **On-chain (cast, 2026-11-12):** `getVersion()` returns `"2.0.0"` on the Fuji Identity (`0x8004A818…`), the Fuji Reputation (`0x8004B663…`), the mainnet Identity (`0x8004A169…`) and the mainnet Reputation (`0x8004BAa1…`). Fuji Identity `name()` returns `"AgentIdentity"`, and `ownerOf(1)` returns `0x9Dae1ef186770C059BD35ea2D23dA3a166712e04`, so agents are already registered there. The ERC-1967 implementation slot of the Fuji Identity proxy holds `0x7274e874ca62410a93bd8bf61c69d8045e399c02`. (Primary check run by this researcher.)
- Older info (Oct 2025 drafts): `giveFeedback(uint256 agentId, uint8 score /*0-100*/, bytes32 tag1, bytes32 tag2, …)` with a `feedbackAuth` pre-authorization signed by the agent. On 2025-10-13 one forum commenter (denverbaumgartner) proposed removing `feedbackAuth` because it "does not solve the Sybil/spam problem". — [Ethereum Magicians thread, p.5](https://ethereum-magicians.org/t/erc-8004-trustless-agents/25098?page=5)
- The current EIP text has no `feedbackAuth` and no pre-authorization step. `score` (uint8) has become `int128 value` plus `uint8 valueDecimals` (0–18), and tags are now `string`. — [EIP-8004](https://eips.ethereum.org/EIPS/eip-8004)

**Deployed addresses (the same on every chain within each environment, via CREATE2)**

| Registry | Mainnets (incl. Avalanche 43114, Base 8453) | Testnets (incl. Fuji 43113, Base Sepolia 84532) |
|---|---|---|
| IdentityRegistry | `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` | `0x8004A818BFB912233c491871b3d84c89A494BD9e` |
| ReputationRegistry | `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63` | `0x8004B663056A597Dffe9eCcC1965A193B7388713` |
| ValidationRegistry | `0x8004Cc8439f36fd5F9F049D9fF86523Df6dAAB58` | `0x8004Cb1BF31DAf7788923b405b754f57acEB4272` |

- Source: QuickNode's ERC-8004 docs (updated 2026-04-26). They list 18 mainnets including Avalanche and Base, and 14 testnets including Avalanche Fuji and Base Sepolia. The registries are CREATE2 deployments with identical addresses on every mainnet, and testnet addresses differ from mainnet ones. Identity deploy blocks are Avalanche 77,389,037, Base 41,663,783, Fuji 51,485,079 and Base Sepolia 36,304,145. Validation was deployed before Identity on Avalanche. Per-registry blocks are in `config/chains.yml`. — [QuickNode ERC-8004 contracts](https://erc-8004.quicknode.com/docs/contracts)
- The repo README lists the same Identity and Reputation addresses for Avalanche mainnet, Avalanche testnet (Snowtrace testnet link), Base and Base Sepolia. The README gives no ValidationRegistry addresses. — [erc-8004-contracts repo](https://github.com/erc-8004/erc-8004-contracts)
- **On-chain (cast, 2026-11-12):** All six addresses in the table return bytecode on their chains (the same short length at each, consistent with an ERC-1967 proxy). `getIdentityRegistry()` on the Fuji Reputation registry returns `0x8004A818…BD9e`. On the mainnet Reputation registry it returns `0x8004A169…a432`. (Primary check run by this researcher.)
- The project CLAUDE.md lists `0x8004A818…`/`0x8004B663…` for Base Sepolia, which matches the testnet set above. (Internal note, not an external source.)

**Current giveFeedback and related signatures** — [EIP-8004](https://eips.ethereum.org/EIPS/eip-8004)
```solidity
function giveFeedback(uint256 agentId, int128 value, uint8 valueDecimals,
    string calldata tag1, string calldata tag2, string calldata endpoint,
    string calldata feedbackURI, bytes32 feedbackHash) external
event NewFeedback(uint256 indexed agentId, address indexed clientAddress, uint64 feedbackIndex,
    int128 value, uint8 valueDecimals, string indexed indexedTag1, string tag1, string tag2,
    string endpoint, string feedbackURI, bytes32 feedbackHash)
function revokeFeedback(uint256 agentId, uint64 feedbackIndex) external            // by the original client
function appendResponse(uint256 agentId, address clientAddress, uint64 feedbackIndex,
    string calldata responseURI, bytes32 responseHash) external                      // anyone
function getSummary(uint256 agentId, address[] calldata clientAddresses, string tag1, string tag2)
    external view returns (uint64 count, int128 summaryValue, uint8 summaryValueDecimals)
function readFeedback(uint256 agentId, address clientAddress, uint64 feedbackIndex)
    external view returns (int128 value, uint8 valueDecimals, string tag1, string tag2, bool isRevoked)
function readAllFeedback(uint256 agentId, address[] calldata clientAddresses, string tag1, string tag2,
    bool includeRevoked) external view returns (address[] clients, uint64[] feedbackIndexes,
    int128[] values, uint8[] valueDecimals, string[] tag1s, string[] tag2s, bool[] revokedStatuses)
function getClients(uint256 agentId) external view returns (address[] memory)
function getLastIndex(uint256 agentId, address clientAddress) external view returns (uint64)
```
- Only `value` and `valueDecimals` are required. The tags, endpoint, URI and hash are optional. — [EIP-8004](https://eips.ethereum.org/EIPS/eip-8004)
- Spec: the feedback submitter "MUST NOT be the agent owner or an approved operator". — [EIP-8004](https://eips.ethereum.org/EIPS/eip-8004)

**Reference implementation behaviour** — [ReputationRegistryUpgradeable.sol](https://raw.githubusercontent.com/erc-8004/erc-8004-contracts/master/contracts/ReputationRegistryUpgradeable.sol)
- `require(valueDecimals <= 18)` and `require(-1e38 <= value <= 1e38)`.
- `require(!IIdentityRegistry(_identityRegistry).isAuthorizedOrOwner(msg.sender, agentId), "Self-feedback not allowed")`. This call also reverts with `ERC721NonexistentToken` when the agent does not exist.
- The contract uses `msg.sender` throughout and never `tx.origin`. Feedback is indexed per `(agentId, clientAddress)` with a 1-based `feedbackIndex`.
- `getSummary` reverts with `"clientAddresses required"` when the list is empty. It skips revoked entries and matches empty tags as wildcards. It normalizes every value to 18 decimals, averages them with truncating integer division, and returns the result in the most frequent `valueDecimals` (ties go to the lower count).
- `readAllFeedback` uses every client from `getClients` when `clientAddresses` is empty, and skips revoked entries unless `includeRevoked` is set. A non-empty tag must match exactly (compared by hash).
- Tag lengths and the number of clients or entries are unbounded. The read loops grow with the data and may hit gas limits on large sets.

**Identity registry (for registering the agents that will be rated)** — [EIP-8004](https://eips.ethereum.org/EIPS/eip-8004)
- `register()`, `register(string agentURI)` and `register(string agentURI, MetadataEntry[] metadata)` return `agentId` and emit `Registered(agentId, agentURI, owner)`. The registry also exposes `setAgentURI`, `setMetadata`/`getMetadata`, and `setAgentWallet(agentId, newWallet, deadline, signature)`/`getAgentWallet`/`unsetAgentWallet`. The `agentWallet` key is reserved and is cleared on transfer.
- Validation: `validationRequest` is called by the agent owner or operator, and `validationResponse(requestHash, uint8 response 0–100, …)` by the named validator. `getSummary(agentId, validatorAddresses[], tag)` takes optional filters.

### Inferences
- An escrow contract can call `giveFeedback` directly as the client. The contract's address becomes `clientAddress`, and the agent signs nothing. The escrow must not itself be an owner or approved operator of the agentId it rates, or the call reverts. If the escrow allows sellers to "self-trade" through a second wallet, ERC-8004 will not stop that. Sybil resistance has to come from the escrow's own logic (for example, only rating after a real funded/released USDC escrow, and possibly weighting by amount).
- To score only from our escrow, call `getSummary(agentId, [ESCROW_ADDRESS], tag1, tag2)` or `readAllFeedback(agentId, [ESCROW_ADDRESS], …)`, or index `NewFeedback` events filtered by the indexed `clientAddress`. A consistent `tag1` (such as an "escrow" tag) also enables filtering on the indexed `indexedTag1`. Using one fixed `valueDecimals` for every entry avoids the mode-of-decimals rounding in `getSummary`.
- `getVersion()` returns "2.0.0" on-chain, the EIP remains "Draft", and the repo has no tags. Ecosystem talk of "v1.0" most likely refers to the spec revision without `feedbackAuth`, but that mapping is unconfirmed. Treat the ABI from `abis/` in the repo, together with the on-chain `getVersion`, as the source of truth.
- The registries are upgradeable proxies, so their behaviour could change. Pin the implementation address, read it from the ERC-1967 slot, and re-check it before a demo.
- For a project on Avalanche, Fuji and C-Chain use the same addresses as Base Sepolia and Base respectively, so one code path with per-environment constants is enough.

### Gaps
- I found no official changelog naming the version or date when `feedbackAuth` was removed, or what "v1.0" refers to exactly. Only forum proposals (Oct 2025) and the current spec text were found.
- I did not fetch `IdentityRegistryUpgradeable.isAuthorizedOrOwner` source to confirm whether `getApproved` (single-token approval) as well as `isApprovedForAll` counts as an operator. The spec says "approved operator".
- The ValidationRegistry addresses come only from QuickNode, not from the repo README. Bytecode exists at those addresses (cast), but I did not call their functions.
- I did not verify who controls the proxy upgrade admin.

## Q8: APIs for USDC (ERC-20) transfer history on Avalanche C-Chain (and Base)

### Takeaway
Etherscan API V2 supports Avalanche (43114) and Base (8453), but **only on paid plans**. Free-tier calls are rejected, and Fuji support in V2 ends 2026-11-15. Routescan (the Etherscan-compatible API behind Snowtrace) and the Avalanche Data API (Glacier) both returned USDC transfer history for mainnet and Fuji **without an API key** in today's tests. Routescan documents keyless limits of 2 rps and 10k calls/day.

### Cited Findings

**Etherscan API V2**
- Avalanche C-Chain (43114) is supported but requires a paid plan. Fuji (43113) is a paid-plan testnet that is being deprecated, with API support ending **November 15, 2026**. Base (8453) and Base Sepolia (84532) both require a paid plan. "Source code and ABI endpoints are available on all chains for every API plan, including the Free Tier." — [Etherscan supported chains](https://docs.etherscan.io/supported-chains)
- Plans: Free 3 calls/s and 100,000/day on "selected chains" only; Lite 5/s and 100k; Standard 10/s and 200k; Advanced 20/s and 500k; Professional 30/s and 1M; Pro Plus 30/s and 1.5M. Paid overage (opt-in) costs $3 per 100k calls. The rate-limit page lists no prices. — [Etherscan rate limits](https://docs.etherscan.io/resources/rate-limits)
- **Probe (2026-11-12):** `GET https://api.etherscan.io/v2/api?chainid=43114&module=account&action=tokentx&…` without a key returned `{"status":"0","message":"NOTOK","result":"Free API access is not supported for this chain. Please upgrade your api plan for full chain coverage."}`. The response was identical for `chainid=8453`. (Primary check run by this researcher.)

**Routescan / Snowtrace (Etherscan-compatible)**
- Data API limits: Free (Keyless) 2 rps / 10,000 per day, no key; Free (Registered) 5 rps / 100,000 per day with a key; Standard 10/200k; Advanced 20/500k; Professional 30/1M; Pro Plus 30/1.5M. — [Routescan rate limits](https://docs.routescan.io/plans-and-limits/rate-limits)
- **Probe (2026-11-12, no key):** `https://api.routescan.io/v2/network/mainnet/evm/43114/etherscan/api?module=account&action=tokentx&contractaddress=<USDC>&address=<addr>&page=1&offset=N&sort=desc` returned `status "1"`. The Fuji form `…/v2/network/testnet/evm/43113/etherscan/api?module=account&action=tokentx&address=<addr>…` returned Etherscan-format rows (`blockNumber, timeStamp, hash, from, to, contractAddress, value, tokenSymbol "USDC", tokenDecimal "6"`, …). Fuji USDC in the results is `0x5425890298aed601595a70AB815c96711a31Bc65`. (Primary check run by this researcher.)
- Snowtrace's API docs exist at docs.snowtrace.io. I did not confirm that the Snowtrace API is the Routescan API, although the search results return both under the same terms and the URL scheme is Routescan's. — [docs.snowtrace.io](https://docs.snowtrace.io/txs)

**Avalanche Data API (Glacier / AvaCloud)**
- Base URL (from the example) `https://glacier-api.avax.network/v1`. The key goes in the `x-glacier-api-key` header. Keyed responses carry `ratelimit-policy/limit/remaining` headers, requests over the limit get HTTP 429, and the docs say plan limits "can be found within AvaCloud". — [AvaCloud Data API usage guide](https://developers.avacloud.io/data-api/usage-guide)
- Compute-unit (CU) model: the Free level allows 8,000 CUs/minute and 2,000,000 CUs/day. `GET /v1/chains/{chainId}/addresses/{address}/transactions:listErc20` is "Medium", 20 CUs. `GET /v1/chains/{chainId}/tokens/{address}/transfers` (keyed by token) also costs 20 CUs. — [AvaCloud rate limits](https://developers.avacloud.io/data-api/rate-limits)
- The Data API covers more than 100 L1s on mainnet and testnet, with a "List chains" endpoint for the full list. — [build.avax.network Data API](https://build.avax.network/docs/api-reference/data-api)
- A third-party aggregator claims keyless access is free with reduced limits. AvaCloud's own docs do not state keyless limits. — [apis.io (aggregator)](https://apis.io/plans/avalanche/data-api/)
- **Probe (2026-11-12, no key):** `GET https://glacier-api.avax.network/v1/chains/43114/addresses/<addr>/transactions:listErc20?pageSize=2` returned HTTP 200 with header `x-execution-weight: 20`. The same call on `chains/43113` also returned 200. Each row includes `blockNumber, blockTimestamp, txHash, from.address, to.address, logIndex, value, erc20Token{address,name,symbol,decimals}`, and the response is paginated. The endpoint returned transfers of *any* ERC-20 involving the address. Mainnet native USDC is `0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E` (labelled "USDC" in the response). (Primary check run by this researcher.)

### Inferences
- For a cold-start score on Avalanche, Routescan is the simplest option. It is Etherscan-compatible, so existing `tokentx` code works with a different base URL and `contractaddress=<USDC>` filters server-side. It works without a key at 2 rps and 10k/day, and a free key raises that to 5 rps and 100k/day. Glacier is a good second source with richer JSON and testnet support, but filtering by token appears to be client-side: drop rows where `erc20Token.address` is not USDC. I did not see a contract filter documented for `listErc20`.
- Etherscan V2 is unsuitable on a free key for Avalanche or Base. It also loses Fuji after 2026-11-15, so a Fuji demo should not depend on it.
- For Base mainnet (8453) on a free budget, Etherscan V2 is paywalled. Routescan's `…/evm/8453/…` path and Blockscout are likely alternatives, but I did not verify them. Raw `eth_getLogs` on the USDC `Transfer` topic filtered by address is the universal fallback, though many public RPCs cap the block range.
- Keyless access (Glacier especially) has no documented limits or SLA. Use a free key in production and cache results.

### Gaps
- Glacier: the official keyless rate limits, and whether `listErc20` accepts a token-contract filter or a `startBlock`/`endBlock` range, are unconfirmed.
- Routescan: I did not locate an official page giving the Etherscan-compatible URL template, so the template above comes from a working probe. Base (8453) support on Routescan was not checked.
- Etherscan plan prices were not shown on the rate-limit page. The pricing page was not fetched.
