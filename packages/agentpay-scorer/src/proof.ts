import { walletProofMessage, type WalletProofRequest } from "@agentpay/core";
import { isAddress, verifyMessage } from "viem";

export async function verifyWalletProof(agentId: string, input: unknown, now: number): Promise<WalletProofRequest | null> {
  if (!input || typeof input !== "object") return null;
  const p = input as WalletProofRequest;
  if (typeof p.mainnetWallet !== "string" || !isAddress(p.mainnetWallet, { strict: false }) ||
    typeof p.signature !== "string" || !/^0x[\da-f]{130}$/i.test(p.signature) ||
    typeof p.issuedAt !== "string" || !/^\d{4}-\d\d-\d\dT/.test(p.issuedAt)) return null;
  const issued = Date.parse(p.issuedAt) / 1000;
  if (!Number.isFinite(issued) || issued > now || now - issued > 600) return null;
  try {
    return await verifyMessage({ address: p.mainnetWallet, signature: p.signature,
      message: walletProofMessage(agentId, p.mainnetWallet, p.issuedAt) }) ? p : null;
  } catch { return null; }
}
