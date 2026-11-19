import { describe, expect, it, vi } from "vitest";
import { createRoutescan, MAINNET_USDC } from "../src/sources/routescan.js";
import { probe } from "../src/sources/probe.js";
import { DEPLOYMENTS } from "@agentpay/core";

const wallet = "0x0000000000000000000000000000000000000001";
const sender = "0x0000000000000000000000000000000000000002";
const tx = { contractAddress: MAINNET_USDC, to: wallet, from: sender, tokenDecimal: "6", value: "1000000", timeStamp: "100", hash: `0x${"1".repeat(64)}` };
const spec = { specVersion: "agentpay-verify/0.2", serviceType: "json-data", passRule: "all", verifier: { address: sender, endpoint: "https://verifier.example" },
  delivery: { contentType: "application/json", maxBytes: 1000 }, checks: [{ id: "schema", type: "json-schema", schema: { type: "object", required: ["price"] } }] };
function payment(seller = wallet) {
  return { x402Version: 2, resource: { url: "https://seller.example/price" },
    accepts: [{ scheme: "agentpay-session", network: "eip155:43113", asset: DEPLOYMENTS.fuji.usdc, amount: "10000", payTo: DEPLOYMENTS.fuji.escrow,
      maxTimeoutSeconds: 120, extra: { name: "USD Coin", version: "2" } }],
    extensions: { agentpay: { version: "0.2", verificationSpec: spec, session: { contract: DEPLOYMENTS.fuji.escrow, chainId: 43113, seller, sellerAgentId: "12",
      pricePerRequest: "10000", minCap: "1000000", maxCap: "20000000", defaultExpirySec: 3600, maxExpirySec: 3600, deliveryDeadlineSec: 10, challengeWindowSec: 60 } } } };
}
describe("reference sources", () => {
  it("counts only incoming USDC, ignores self transfers, deduplicates and caches", async () => {
    let now = 1000;
    const fetcher = vi.fn(async () => Response.json({ status: "1", result: [tx, tx, { ...tx, to: sender }, { ...tx, from: wallet }] }));
    const read = createRoutescan(fetcher, () => now);
    expect(await read(wallet)).toMatchObject({ transactions: 1, totalUsd: 1, senders: 1 });
    await read(wallet); expect(fetcher).toHaveBeenCalledTimes(1);
    now += 3600; await read(wallet); expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("treats rate-limit/API failure as unavailable, not an empty history", async () => {
    expect(await createRoutescan(async () => Response.json({ status: "0", result: "rate limited" }), () => 1000)(wallet)).toBeNull();
  });
  it("accepts valid 402 and rejects wrong wallet, bad spec, non-402 and oversized body", async () => {
    expect(await probe("https://seller.example", wallet, "12", async () => Response.json(payment(), { status: 402 }))).toBe(true);
    expect(await probe("https://seller.example", wallet, "12", async () => Response.json(payment(sender), { status: 402 }))).toBe(false);
    expect(await probe("https://seller.example", wallet, "12", async () => Response.json({}, { status: 402 }))).toBe(false);
    expect(await probe("https://seller.example", wallet, "12", async () => Response.json(payment()))).toBe(false);
    expect(await probe("https://seller.example", wallet, "12", async () => new Response("x".repeat(32769), { status: 402 }))).toBe(false);
  });
});
