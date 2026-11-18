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
  deployedAt?: string;
  txHash?: string;
}

const ZERO: Address = "0x0000000000000000000000000000000000000000";

/** Filled by A at H24–H27 after DeployAgentPay.s.sol. escrow = 0x0 means "not deployed yet". */
export const DEPLOYMENTS: Record<"fuji", Deployment> = {
  fuji: {
    chainId: CHAIN_ID.fuji,
    escrow: ZERO,
    usdc: USDC.fuji,
    identity: ERC8004.fuji.identity,
    reputation: ERC8004.fuji.reputation,
    verifier: "0x7C06cef00c06455a7d0Dd91A10732b46F9Ea1FAA",
    scorer: "0x693a93c510c858194CF3A3424f877Ec0C5cFD044",
  },
};
