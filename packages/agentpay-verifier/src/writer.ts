import {
  agentPaySessionEscrowAbi,
  type Delivery,
  type SessionVerdict,
  type Signed,
  type Voucher,
} from "@agentpay/core";
import type { Address, Hex, PublicClient, WalletClient } from "viem";
export interface ChainWriter {
  close(
    id: bigint,
    verdict: Signed<SessionVerdict>,
    voucher?: Signed<Voucher>,
  ): Promise<Hex>;
  prove(id: bigint, a: Signed<Delivery>, b: Signed<Delivery>): Promise<Hex>;
  confirm(hash: Hex): Promise<boolean>;
}
export function createWriter(
  publicClient: PublicClient,
  wallet: WalletClient,
  escrow: Address,
): ChainWriter {
  let pending: Promise<unknown> = Promise.resolve();
  function serial<T>(fn: () => Promise<T>): Promise<T> {
    const next = pending.then(fn, fn);
    pending = next.catch(() => {});
    return next;
  }
  const base = {
    address: escrow,
    abi: agentPaySessionEscrowAbi,
    account: wallet.account!,
    chain: wallet.chain,
    gas: 1_000_000n,
  };
  return {
    close: (id, verdict, voucher) =>
      serial(() =>
        voucher
          ? wallet.writeContract({
              ...base,
              functionName: "closeSession",
              args: [
                id,
                voucher.message,
                voucher.signature,
                verdict.message,
                verdict.signature,
              ],
            })
          : wallet.writeContract({
              ...base,
              functionName: "closeEmpty",
              args: [id, verdict.message, verdict.signature],
            }),
      ),
    prove: (id, a, b) =>
      serial(() =>
        wallet.writeContract({
          ...base,
          functionName: "proveEquivocation",
          args: [id, a.message, a.signature, b.message, b.signature],
        }),
      ),
    confirm: async (hash) =>
      (await publicClient.waitForTransactionReceipt({ hash, timeout: 12_000 }))
        .status === "success",
  };
}
