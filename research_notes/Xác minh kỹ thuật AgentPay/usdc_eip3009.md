# Circle USDC on Avalanche C-Chain (Fuji 43113 / mainnet 43114): EIP-3009 facts for an x402 escrow contract

Verification date: 2026-11-12. "ON-CHAIN" means checked by this researcher with Foundry `cast` against the public RPCs `https://api.avax-test.network/ext/bc/C/rpc` (Fuji) and `https://api.avax.network/ext/bc/C/rpc` (mainnet). "DOCS" means taken from documentation or source code and not tested on-chain.

## Q1: Official addresses, EIP-712 domain, FiatToken version, EIP-3009 (v,r,s) availability, name()

### Takeaway
Circle's official USDC is `0x5425890298aed601595a70AB815c96711a31Bc65` on Fuji and `0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E` on mainnet. Both are proxies pointing at verified **FiatTokenV2_2** implementations. Both use the same EIP-712 domain `name="USD Coin"`, `version="2"`, so only chainId and verifyingContract differ. Note that `symbol()` returns "USDC" but `name()` returns "USD Coin" on both networks. All (v,r,s) EIP-3009 functions are present.

### Cited Findings
- Circle lists Avalanche C-Chain mainnet USDC = `0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E` and Avalanche Fuji USDC = `0x5425890298aed601595a70AB815c96711a31Bc65`. Fuji USDC has no financial value. — [Circle USDC contract addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses)
- ON-CHAIN, both networks: `name()` = `"USD Coin"`, `symbol()` = `"USDC"`, `decimals()` = `6`, `version()` = `"2"`. `cast chain-id` returned 43113 for Fuji and 43114 for mainnet. — on-chain `cast call` (source: [Fuji token on Routescan](https://testnet.routescan.io/address/0x5425890298aed601595a70AB815c96711a31Bc65), [Mainnet token on Snowtrace](https://snowtrace.io/address/0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E))
- ON-CHAIN `DOMAIN_SEPARATOR()`:
  - Fuji: `0xfe9fa105a0e9629446730e544caa6b8d05d8d4fc93451750dc50e2ddd6d374b3`
  - Mainnet: `0xbbea200329a938bc3438984a49cb0732e66d66d7bd59c127abacc1710e77f7b3`
  - Both match **exactly** the value computed locally as `keccak256(abi.encode(keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"), keccak256("USD Coin"), keccak256("2"), chainId, tokenAddress))`. This confirms domain = {name: "USD Coin", version: "2", chainId: 43113|43114, verifyingContract: token proxy address}. — on-chain + local computation
- ON-CHAIN typehash constants, identical on both networks and matching keccak of the canonical EIP-3009 strings:
  - `TRANSFER_WITH_AUTHORIZATION_TYPEHASH` = `0x7c7c6cdb67a18743f49ec6fa9b35f50d52ed05cbed4cc592e13b44501c1a2267` = keccak("TransferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)")
  - `RECEIVE_WITH_AUTHORIZATION_TYPEHASH` = `0xd099cc98ef71107a616c4f0f941f04c322d8e254fe26b3c6668db87aae413de8`
  - `CANCEL_AUTHORIZATION_TYPEHASH` = `0x158b0a9edf7a828aad02f63cd515c68ef2f50ba807396f6d12842833a1597429`
  - `PERMIT_TYPEHASH` = `0x6e71edae12b1b97f4d1f60370fef10105fa2faae0126114a169c64845d6126c9`
- ON-CHAIN proxy slots. The EIP-1967-style implementation slot is `0x7050c9e0…f8c3` and the admin slot is `0x10d6a54a…390b`:
  - Fuji: implementation `0x6f3c4787bab4eeebf62efb8c35dc9259fdc9d9f4`, admin `0x97b69a3cffab3d2fd5aed7fe48effab94832d2ee`
  - Mainnet: implementation `0x30dfe0469803bce76f8f62ac24b18d33d3d6ffe6`, admin `0xf0f918c7c977c41b390f8bc69f294eff414a5cb7`
- The Routescan Etherscan-compatible API (`getsourcecode`) returns ContractName = **`FiatTokenV2_2`**, compiler `v0.6.12+commit.27d51765`, for both implementation addresses. — [Routescan API, Fuji impl](https://api.routescan.io/v2/network/testnet/evm/43113/etherscan/api?module=contract&action=getsourcecode&address=0x6f3c4787bab4eeebf62efb8c35dc9259fdc9d9f4); [Routescan API, mainnet impl](https://api.routescan.io/v2/network/mainnet/evm/43114/etherscan/api?module=contract&action=getsourcecode&address=0x30dfe0469803bce76f8f62ac24b18d33d3d6ffe6)
- ON-CHAIN selector scan. I searched both implementations' runtime bytecode for each `PUSH4 <selector>`. A control selector (`0xdeadbeef`) was absent, so the scan does not produce false positives. All of these were present on **both** networks:
  - `transferWithAuthorization(address,address,uint256,uint256,uint256,bytes32,uint8,bytes32,bytes32)` `0xe3ee160e`
  - `receiveWithAuthorization(...,uint8,bytes32,bytes32)` `0xef55bec6`
  - `cancelAuthorization(address,bytes32,uint8,bytes32,bytes32)` `0x5a049a70`
  - `permit(address,address,uint256,uint256,uint8,bytes32,bytes32)` `0xd505accf`
  - `authorizationState(address,bytes32)` `0xe94a0102`. A live call returned `false` for an unused nonce.
  - `initializeV2_1(address)` `0x2fc81e09` and `initializeV2_2(address[],string)` `0x430239b4`. These are consistent with V2_2.
- ON-CHAIN behaviour test with `eth_call` on Fuji. Calling `receiveWithAuthorization` with `msg.sender != to` reverts with `"FiatTokenV2: caller must be the payee"`. — on-chain; matches source `require(to == msg.sender, "FiatTokenV2: caller must be the payee");` in [EIP3009.sol](https://github.com/circlefin/stablecoin-evm/blob/master/contracts/v2/EIP3009.sol)
- In FiatTokenV2_2 source, `_domainSeparator()` returns `EIP712.makeDomainSeparator(name, "2", _chainId())`, where `_chainId()` reads `chainid()` at call time. The separator is therefore computed dynamically and is not cached. — [FiatTokenV2_2.sol](https://github.com/circlefin/stablecoin-evm/blob/master/contracts/v2/FiatTokenV2_2.sol)

### Inferences
- For an escrow contract that pulls funds, use **`receiveWithAuthorization` with `to = address(escrow)`, called by the escrow contract itself**. The payee check prevents third parties from front-running the authorization, which is the recommended pattern. `transferWithAuthorization` can be submitted by anyone, so a watcher could front-run it. The funds would still go to the signed `to`, but the escrow's own bookkeeping call would then revert.
- Off-chain signers (x402 clients) must use `name: "USD Coin"`, not `"USDC"`. Using `"USDC"` (the symbol) produces an invalid signature on both Avalanche networks. Some x402 configs set name per network, so check the facilitator/network config.
- Hardcoding the domain separator is unnecessary. Reading `DOMAIN_SEPARATOR()` or recomputing it with `block.chainid` works on both networks.

### Gaps
- I did not read the full verified source on Routescan line by line. I confirmed only the ContractName and compiler from the API.
- The two implementations' runtime bytecode is **not byte-identical**: same length (46,930 hex chars), 141 differing hex characters at offsets 36,784–46,907. The verified-source string lengths also differ slightly (107,221 vs 107,326 chars). The likely cause is a source/comment or metadata difference between the two deployments. I did not diff them. The external ABI selectors scanned are identical.
- Circle's docs page does not state the FiatToken version per chain. The version comes only from the explorer API plus selector evidence.

## Q2: ERC-1271 / `bytes signature` overloads (FiatToken v2.2); Fuji vs mainnet differences

### Takeaway
Yes. Both Fuji and mainnet expose the v2.2 `bytes signature` overloads of transferWithAuthorization, receiveWithAuthorization, cancelAuthorization and permit. Signatures are checked through `SignatureChecker.isValidSignatureNow`, which covers EOA ECDSA and ERC-1271 contract wallets. I found no functional difference between Fuji and mainnet for these functions.

### Cited Findings
- ON-CHAIN selectors present in **both** implementations:
  - `transferWithAuthorization(address,address,uint256,uint256,uint256,bytes32,bytes)` `0xcf092995`
  - `receiveWithAuthorization(address,address,uint256,uint256,uint256,bytes32,bytes)` `0x88b7ab63`
  - `cancelAuthorization(address,bytes32,bytes)` `0xb7b72899`
  - `permit(address,address,uint256,uint256,bytes)` `0x9fd5a6cf`
- ON-CHAIN `eth_call` on Fuji to the `bytes` overload of `receiveWithAuthorization` with a 2-byte signature (caller = payee) reverted with `"ECRecover: invalid signature length"`. The overload is therefore live and reaches signature verification. With a too-short signature it falls through to the ECDSA path.
- Source: the `bytes` variant calls `_requireValidSignature`, which does `require(SignatureChecker.isValidSignatureNow(signer, MessageHashUtils.toTypedDataHash(_domainSeparator(), dataHash), signature), "FiatTokenV2: invalid signature")`. — [EIP3009.sol](https://github.com/circlefin/stablecoin-evm/blob/master/contracts/v2/EIP3009.sol)
- Source docs say the signature may be "produced by an EOA wallet or a contract wallet", and EOA signatures "should be packed in the order of r, s, v". — [FiatTokenV2_2.sol](https://github.com/circlefin/stablecoin-evm/blob/master/contracts/v2/FiatTokenV2_2.sol)
- Circle's v2.2 upgrade runbook covers only the deployment procedure via V2_2Upgrader. It does not list the feature changes. — [v2.2_upgrade.md](https://github.com/circlefin/stablecoin-evm/blob/master/doc/v2.2_upgrade.md)

### Inferences
- Both overload families exist, so the escrow contract can accept either `(v,r,s)` or packed `bytes` (r‖s‖v, 65 bytes). For smart-account buyers (ERC-4337/Safe), the contract **must** use the `bytes` overload, because ERC-1271 validation only happens there.
- ERC-1271 dispatch depends on Circle's `SignatureChecker`. It presumably calls `isValidSignature` when `signer` has code, but I did not read that library file. Treat this as source-documented, not on-chain-tested.
- An escrow contract that works on Fuji should behave the same on mainnet for EIP-3009, apart from chainId, token address and real value.

### Gaps
- I did not test an end-to-end ERC-1271 signature (for example from a Safe) on Fuji.
- I did not read the `SignatureChecker.sol` source directly.
- I did not find an official Circle changelog page enumerating v2.2 features.

## Getting Fuji USDC (Circle faucet) and limits

### Takeaway
Circle's faucet at faucet.circle.com supports Avalanche Fuji. It gives 20 testnet USDC per request, limited to one request per address per chain every 2 hours. Circle's Discord is the route for larger amounts.

### Cited Findings
- Avalanche Fuji is in the faucet network list, alongside Base Sepolia, Ethereum Sepolia, Arc Testnet and others. — [Circle Faucet](https://faucet.circle.com/)
- 20 USDC per request, and one request per asset/testnet pair every 2 hours, applied per address and per blockchain. Contact Circle's Discord for more. — [Circle Faucet](https://faucet.circle.com/)
- Gas on Fuji is paid in AVAX, so test AVAX is also needed. — inference; I did not research AVAX faucet sources.

### Inferences
- Escrow amounts of 0.1–100 USDC need multiple faucet requests or several funded test wallets for larger tests.

### Gaps
- I did not check whether the faucet requires a login or captcha, or whether it has regional restrictions.
- I did not research test AVAX faucet sources and limits, for example the Avalanche/Core faucet.
