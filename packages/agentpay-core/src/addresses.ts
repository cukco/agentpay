import type { Address } from "viem";
import { CHAIN_ID, ERC8004, USDC } from "./constants.js";

export interface Deployment {
  chainId: number;
  escrow: Address;
  usdc: Address;
  identity: Address;
  reputation: Address;
  verifier: Address;
  scorer: Address;
  /** Linked library holding buyer-rule management (delegatecalled by the escrow). */
  buyerRules?: Address;
  /** ERC-8004 agentId of the demo seller (agentWallet = SELLER_ADDRESS). */
  demoSellerAgentId?: bigint;
  deployBlock?: bigint;
  deployedAt?: string;
  txHash?: string;
  /** Earlier escrow deployments whose settled sessions still count toward seller reputation (Scorer). */
  legacyEscrows?: { escrow: Address; deployBlock: bigint }[];
}

export const ZERO_ADDRESS: Address = "0x0000000000000000000000000000000000000000";

/** Fuji deployment (contracts/script/DeployAgentPay.s.sol, v2 2026-11-24). Local anvil: deployments/local.json. */
export const DEPLOYMENTS: Record<"fuji", Deployment> = {
  fuji: {
    chainId: CHAIN_ID.fuji,
    escrow: "0x08708b61D2B8b28F141CAAAc82D04894B8611012",
    buyerRules: "0x6197A1f111E74E85D167320372c8F9bD40636b6c",
    demoSellerAgentId: 306n,
    deployBlock: 61570347n,
    deployedAt: "2026-11-24",
    txHash: "0x0a1416b943c8fbb81a4cc7862a7bfca41f92a1459182a5ca0f72414e1416b537",
    // v1 (2026-11-18): unregistered buyers could open $20 sessions and a buyer could be its own admin.
    // Its 37 sessions are all final; their reputation still counts (Scorer) and its events still show (Dashboard).
    legacyEscrows: [{ escrow: "0xEbBE6E2cCE97a6C2Cb93563936b5846481C942ac", deployBlock: 61271878n }],
    usdc: USDC.fuji,
    identity: ERC8004.fuji.identity,
    reputation: ERC8004.fuji.reputation,
    verifier: "0x7C06cef00c06455a7d0Dd91A10732b46F9Ea1FAA",
    scorer: "0x693a93c510c858194CF3A3424f877Ec0C5cFD044",
  },
};
