import type { Address } from "viem";

export const MAINNET_USDC = "0xb97ef9ef8734c71904d8002f8b6bc66dd9c48a6e";
export interface History {
  transactions: number;
  totalUsd: number;
  senders: number;
  ageMonths: number;
}

/** Pages are all-or-nothing: never inflate a score using an incomplete or malformed response. */
export function createRoutescan(fetcher: typeof fetch, clock: () => number) {
  const cache = new Map<string, { at: number; value: History | null }>();
  const pending = new Map<string, Promise<History | null>>();
  async function load(wallet: string): Promise<History | null> {
    try {
      let total = 0n, count = 0, first = clock();
      const senders = new Set<string>(), seen = new Set<string>();
      for (let page = 1; page <= 10; page++) {
        const url = new URL("https://api.routescan.io/v2/network/mainnet/evm/43114/etherscan/api");
        for (const [key, value] of Object.entries({ module: "account", action: "tokentx", contractaddress: MAINNET_USDC,
          address: wallet, sort: "asc", page: String(page), offset: "1000" })) url.searchParams.set(key, value);
        const response = await fetcher(url, { signal: AbortSignal.timeout(10000) });
        if (!response.ok) return null;
        const data = await response.json() as { status: string; message?: string; result?: Record<string, string>[] };
        if (data.status === "0" && data.message === "No transactions found" && Array.isArray(data.result) && !data.result.length) {
          return { transactions: count, totalUsd: Number(total) / 1e6, senders: senders.size, ageMonths: count ? (clock() - first) / 2592000 : 0 };
        }
        if (data.status !== "1" || !Array.isArray(data.result)) return null;
        for (const tx of data.result) {
          if (tx.contractAddress?.toLowerCase() !== MAINNET_USDC || tx.to?.toLowerCase() !== wallet ||
            tx.from?.toLowerCase() === wallet || tx.tokenDecimal !== "6" || tx.isError === "1") continue;
          if (!/^0x[\da-f]{40}$/i.test(tx.from) || !/^\d+$/.test(tx.value) || !/^\d+$/.test(tx.timeStamp) ||
            !/^0x[\da-f]{64}$/i.test(tx.hash)) return null;
          const key = `${tx.hash}:${tx.logIndex ?? tx.transactionIndex ?? ""}:${tx.from}:${tx.to}:${tx.value}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const value = BigInt(tx.value), time = Number(tx.timeStamp);
          if (value === 0n || !Number.isSafeInteger(time) || time > clock()) continue;
          count++; total += value; first = Math.min(first, time); senders.add(tx.from.toLowerCase());
        }
        if (data.result.length < 1000) {
          const totalUsd = Number(total) / 1e6;
          return Number.isFinite(totalUsd) ? { transactions: count, totalUsd, senders: senders.size,
            ageMonths: count ? Math.max(0, clock() - first) / 2592000 : 0 } : null;
        }
      }
      return null; // Pagination limit: report unavailable instead of a misleading partial history.
    } catch { return null; }
  }
  return async (address: Address) => {
    const wallet = address.toLowerCase();
    const hit = cache.get(wallet);
    if (hit && clock() >= hit.at && clock() - hit.at < (hit.value ? 3600 : 60)) return hit.value;
    const active = pending.get(wallet);
    if (active) return active;
    const task = load(wallet).then(value => {
      if (cache.size >= 1000) cache.delete(cache.keys().next().value!);
      cache.set(wallet, { at: clock(), value }); return value;
    }).finally(() => pending.delete(wallet));
    pending.set(wallet, task); return task;
  };
}
