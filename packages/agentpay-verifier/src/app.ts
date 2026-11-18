import { CHAIN_ID, type ApiError, type HealthResponse } from "@agentpay/core";
import { Hono } from "hono";
import type { Address } from "viem";
import type { ChainAdapter } from "./chain.js";
import type { VerifierDatabase } from "./db.js";

interface Dependencies {
  db: VerifierDatabase;
  signer: { address: Address };
  chain: ChainAdapter;
  clock: () => number;
  config: { escrow: Address };
}

export function createApp({ db, signer, chain, clock, config }: Dependencies) {
  const app = new Hono();
  app.onError((_error, context) => context.json<ApiError>({
    error: { code: "INTERNAL", message: "Verifier could not process the request" },
  }, 500));
  app.get("/v1/health", async context => {
    const rpc = await chain.health();
    const ok = rpc.fuji && rpc.mainnet.some(Boolean);
    return context.json<HealthResponse>({
      ok, verifier: signer.address, chainId: CHAIN_ID.fuji, escrow: config.escrow, rpc,
    }, ok ? 200 : 503);
  });
  app.get("/v1/sessions/:id", async context => {
    const raw = context.req.param("id");
    if (!/^\d{1,78}$/.test(raw) || BigInt(raw) >= 2n ** 256n) {
      return context.json<ApiError>({ error: { code: "BAD_REQUEST", message: "Invalid session ID" } }, 400);
    }
    const id = BigInt(raw);
    const session = await chain.getSession(id);
    if (!session) {
      return context.json<ApiError>({ error: { code: "SESSION_NOT_FOUND", message: "Unknown session" } }, 404);
    }
    db.saveSession(id, session, clock());
    const state = (["OPEN", "CLOSING", "CHALLENGED", "SETTLED", "REFUNDED"] as const)[session.state - 1];
    if (!state) throw new Error("Unknown session state");
    const row = db.session(id);
    return context.json({
      sessionId: id.toString(), state, buyer: session.buyer, seller: session.seller,
      voucherSigner: session.voucherSigner, lastSeq: row?.last_seq ?? 0, passCount: row?.pass ?? 0,
      failCount: row?.fail ?? 0, inconclusiveCount: row?.inconclusive ?? 0, passedAmount: row?.passed_amount ?? "0",
      cumulativeAmount: row?.cumulative ?? "0", failStreak: row?.fail_streak ?? 0, expiry: session.expiry.toString(),
      closeTxHash: row?.close_tx ?? undefined,
    });
  });
  return app;
}
