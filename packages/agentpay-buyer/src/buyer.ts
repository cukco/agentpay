import {
  HEADERS, ROUTES, SessionState, VERIFIER_LIMITS, decodeHeaderJson, parsePaymentRequired, signCloseRequest, specHash, toWire,
  type CloseSessionResponse, type PaymentRequired, type VerificationSpec,
} from "@agentpay/core";
import { isAddressEqual, type Address, type LocalAccount, type PublicClient, type WalletClient } from "viem";
import { endpoint, json } from "./http.js";
import { open, readSession } from "./open.js";
import { precheck } from "./precheck.js";
import { BuyerReceiptError, relay } from "./request.js";
import { createFileBuyerStore, type BuyerSession, type BuyerStore } from "./store.js";

export interface BuyerOptions {
  mode: "auto";
  account: LocalAccount;
  chainId: number;
  publicClient: Pick<PublicClient, "readContract" | "waitForTransactionReceipt">;
  walletClient: Pick<WalletClient, "writeContract" | "chain">;
  trustedEscrows: readonly Address[];
  facilitatorUrl: string;
  scorerUrl: string;
  softPolicy: { maxPerSession: bigint; maxPricePerRequest: bigint; allowedDomains?: readonly string[] };
  defaultCap: bigint;
  defaultExpirySec: number;
  /** Optional fee previously shown to the user, in USDC base units. */
  expectedSessionFee?: bigint;
  clock: () => number;
  store?: BuyerStore;
  fetch?: typeof fetch;
  /** Adapter for the Verifier's pure check runner. A numeric result uses the core Outcome enum. */
  checks: (input: { spec: VerificationSpec; body: Uint8Array; contentType: string; receivedAt: bigint }) => number | Promise<number>;
}

export interface AgentPayBuyer {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
  close(sessionId: bigint | string): Promise<void>;
}

/** Use one Buyer instance per account and store. */
export function createAgentPayBuyer(deps: BuyerOptions): AgentPayBuyer {
  if (deps.mode !== "auto" || typeof deps.checks !== "function") throw new Error("Buyer auto requires a verification checks adapter");
  const store = deps.store ?? createFileBuyerStore();
  const fees = new Map<string, bigint>();
  const fetchHttp = deps.fetch ?? fetch;
  let queued: Promise<unknown> = Promise.resolve();
  function serialize<T>(run: () => Promise<T>): Promise<T> {
    const current = queued.then(run, run);
    queued = current;
    return current;
  }

  function owned(session: BuyerSession) {
    const { contract, chainId } = session.payment.extensions.agentpay.session;
    return chainId === deps.chainId && isAddressEqual(session.buyer, deps.account.address) &&
      deps.trustedEscrows.some(address => isAddressEqual(address, contract));
  }

  async function close(session: BuyerSession): Promise<void> {
    const { session: terms, verificationSpec: spec } = session.payment.extensions.agentpay;
    if (session.status === "opening") {
      const pending = await readSession(deps, terms.contract, session.id);
      if (pending.state === SessionState.NONE && BigInt(deps.clock()) < BigInt(session.authorizationExpiresAt ?? 0)) {
        throw new Error(`Previous session settlement is unresolved: ${session.id}`);
      }
    }
    session.status = "stopped";
    await store.save(session);
    const onchain = await readSession(deps, terms.contract, session.id);
    if (onchain.state !== SessionState.OPEN) return;
    if (!isAddressEqual(onchain.buyer, deps.account.address)) throw new Error("Session belongs to another buyer");
    const message = { sessionId: BigInt(session.id), deadline: BigInt(deps.clock() + VERIFIER_LIMITS.CLOSE_REQUEST_SLA_SEC) };
    const result = await json<CloseSessionResponse>(deps, endpoint(spec.verifier.endpoint, ROUTES.verifier.close(session.id)), 5000, {
      closeRequest: toWire(await signCloseRequest(deps.account, deps.chainId, terms.contract, message)),
    });
    if (result.sessionId !== session.id || !/^0x[0-9a-fA-F]{64}$/.test(result.txHash)) throw new Error("Invalid close response");
    session.status = "closing";
    await store.save(session);
  }

  async function reusable(payment: PaymentRequired): Promise<BuyerSession | undefined> {
    const { session: terms, verificationSpec } = payment.extensions.agentpay;
    const digest = specHash(verificationSpec);
    const price = BigInt(terms.pricePerRequest);
    for (const saved of await store.list()) {
      if (!owned(saved)) continue;
      const old = saved.payment.extensions.agentpay.session;
      if (!isAddressEqual(old.contract, terms.contract) || !isAddressEqual(old.seller, terms.seller) ||
          old.sellerAgentId !== terms.sellerAgentId) continue;
      if (saved.status === "opening") {
        const state = await readSession(deps, old.contract, saved.id);
        if (state.state === SessionState.NONE && BigInt(deps.clock()) >= BigInt(saved.authorizationExpiresAt ?? 0)) {
          await store.save({ ...saved, status: "stopped" });
          continue;
        }
        throw new Error(`Previous session settlement is unresolved: ${saved.id}`);
      }
      if (saved.status !== "open") continue;
      if (saved.requests.at(-1) && !saved.requests.at(-1)!.receipt) {
        await close(saved).catch(() => {});
        throw new Error(`Previous Receipt is unresolved: ${saved.id}`);
      }
      const session = await readSession(deps, terms.contract, saved.id);
      const spent = BigInt(saved.requests.at(-1)?.voucher.message.cumulativeAmount ?? 0);
      if (session.state === SessionState.OPEN && session.expiry > BigInt(deps.clock()) &&
          isAddressEqual(session.buyer, deps.account.address) && isAddressEqual(session.voucherSigner, deps.account.address) &&
          isAddressEqual(session.seller, terms.seller) && session.sellerAgentId === BigInt(terms.sellerAgentId) &&
          isAddressEqual(session.verifier, verificationSpec.verifier.address) && session.specHash.toLowerCase() === digest &&
          session.pricePerRequest === price && session.cap <= deps.softPolicy.maxPerSession &&
          spent + price <= session.cap - session.sessionFee) return saved;
    }
  }

  return {
    async fetch(input, init) {
      const request = new Request(input, init);
      request.headers.delete(HEADERS.PAYMENT_SIGNATURE);
      const response = await fetchHttp(request.clone());
      if (response.status !== 402) return response;
      const url = new URL(request.url);
      if (response.url && new URL(response.url).href !== url.href) throw new Error("Payment requested after a redirect");
      const header = response.headers.get(HEADERS.PAYMENT_REQUIRED);
      const payment = parsePaymentRequired(header ? decodeHeaderJson(header) : await response.json());
      if (new URL(payment.resource.url).href !== url.href) throw new Error("Payment resource does not match the request");
      return serialize(async () => {
        request.signal.throwIfAborted();
        await precheck(deps, payment, url);
        request.signal.throwIfAborted();
        const session = (await reusable(payment)) ?? await open(deps, store, payment, fees);
        try {
          return await relay(deps, store, session, request);
        } catch (error) {
          if (error instanceof BuyerReceiptError) throw error;
          await close(session).catch(() => {});
          if (error instanceof Error && error.name === "TimeoutError") throw new Error(`Receipt deadline exceeded: ${session.id}`);
          throw error;
        }
      });
    },
    close(id) {
      return serialize(async () => {
        const session = await store.get(String(id));
        if (!session || !owned(session)) throw new Error("Unknown buyer session");
        await close(session);
      });
    },
  };
}
