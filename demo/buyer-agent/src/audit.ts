/**
 * Independent audit of one AgentPay session: "don't trust the team, check it yourself".
 *
 *   pnpm agentpay:audit -- <sessionId>      (no id: the newest closed session of this machine's agent wallet)
 *
 * Anyone (public data only):
 *   1. the on-chain session (Escrow v2 or a legacy escrow) and the Receipts the Verifier publishes
 *   2. every Receipt is signed by the session's Verifier (EIP-712), seq 1..lastSeq with no gaps
 *   3. the Merkle root of those Receipts equals the receiptsRoot the Verifier committed on chain
 *   4. PASS / FAIL counts and the paid amount match what the Escrow settled
 *   5. each price check points at a real Chainlink AVAX/USD round on Avalanche mainnet (evidenceHash), fresh at that time
 * Buyer (this machine kept the seller's responses):
 *   6. each response hashes to the Receipt's bodyHash, and re-running the spec here gives the same PASS / FAIL
 * Nothing here calls Verifier code: the checks are re-implemented, so a lying Verifier shows up as a mismatch.
 */
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import {
  DEPLOYMENTS, Outcome, SessionState, TYPES, agentPayDomain, agentPaySessionEscrowAbi, bodyHash, evidenceHash, fromWire,
  receiptsRoot, specHash, ZERO_HASH, type Receipt, type VerificationSpec,
} from "@agentpay/core";
import { createFileBuyerStore, type BuyerSession } from "@agentpay/buyer";
import { createPublicClient, formatUnits, http, isAddressEqual, parseAbi, recoverTypedDataAddress, type Address, type Hex } from "viem";
import { avalanche, avalancheFuji } from "viem/chains";
import { loadEnv, PUBLIC_DEFAULTS } from "./public-config.js";

const env = await loadEnv();
const { positionals, values: flags } = parseArgs({ args: process.argv.slice(2).filter(a => a !== "--"), allowPositionals: true,
  options: { public: { type: "boolean", default: false } } });
// --public: public data only (what a judge or any third party can run); never reads this machine's session files.
const fuji = createPublicClient({ chain: avalancheFuji, transport: http(env.FUJI_RPC_URL_1, { timeout: 15_000 }) });
const mainnet = createPublicClient({ chain: avalanche, transport: http(env.AVAX_MAINNET_RPC_URL_1 ?? PUBLIC_DEFAULTS.AVAX_MAINNET_RPC_URL_1, { timeout: 15_000 }) });
const verifierUrl = (env.VERIFIER_URL ?? PUBLIC_DEFAULTS.VERIFIER_URL).replace(/\/$/, "");
const escrows: Address[] = [DEPLOYMENTS.fuji.escrow, ...(DEPLOYMENTS.fuji.legacyEscrows ?? []).map(l => l.escrow)];
const feedAbi = parseAbi([
  "function latestRoundData() view returns (uint80, int256, uint256, uint256, uint80)",
  "function getRoundData(uint80) view returns (uint80, int256, uint256, uint256, uint80)",
  "function decimals() view returns (uint8)",
]);
const outcomeName = (o: number) => Outcome[o] ?? `?${o}`;

let failures = 0;
function line(ok: boolean, label: string, detail = "") {
  if (!ok) failures++;
  console.log(`${ok ? "✅" : "❌"} ${label.padEnd(44)} ${detail}`);
}

// ── Which session ─────────────────────────────────────────────────────────────────────────────
// The MCP server keeps its sessions in its own folder; the SDK and demo CLI use the default one.
const stores = flags.public ? [] : [...new Set([env.AGENTPAY_SESSION_DIR, join(homedir(), ".agentpay", "mcp"), undefined])].map(dir => createFileBuyerStore(dir));
if (flags.public && positionals[0] === undefined) throw new Error("--public cần sessionId: pnpm agentpay:audit -- --public <id>");
const store = {
  async list() { return (await Promise.all(stores.map(s => s.list().catch(() => [])))).flat(); },
  async get(sessionId: string) {
    for (const s of stores) { const found = await s.get(sessionId).catch(() => undefined); if (found) return found; }
  },
};
let id = positionals[0];
if (id !== undefined && !/^\d{1,78}$/.test(id)) throw new Error("sessionId phải là số thập phân");
if (id === undefined) {
  // Newest first, by when the Verifier received the session's last response (store order is arbitrary).
  const last = (s: BuyerSession) => Math.max(0, ...s.requests.map(r => Number(r.receipt?.message.receivedAt ?? 0)));
  const mine = (await store.list()).filter(s => s.requests.length > 0).sort((a, b) => last(b) - last(a));
  for (const s of mine) {
    for (const escrow of escrows) {
      const chain = await fuji.readContract({ address: escrow, abi: agentPaySessionEscrowAbi, functionName: "getSession", args: [BigInt(s.id)] });
      if (chain.state >= SessionState.CLOSING && chain.state !== SessionState.REFUNDED) { id = s.id; break; }
    }
    if (id) break;
  }
  if (!id) throw new Error("Không tìm thấy phiên đã đóng nào của ví agent trên máy này. Truyền sessionId: pnpm agentpay:audit -- <id>");
}
const sid = BigInt(id);

let escrow: Address | undefined, session: Awaited<ReturnType<typeof readSession>> | undefined;
function readSession(address: Address) {
  return fuji.readContract({ address, abi: agentPaySessionEscrowAbi, functionName: "getSession", args: [sid] });
}
for (const candidate of escrows) {
  const s = await readSession(candidate);
  if (s.state !== SessionState.NONE) { escrow = candidate; session = s; break; }
}
console.log(`\nKiểm toán phiên ${id.slice(0, 12)}…${id.slice(-6)}\n`);
if (!escrow || !session) { line(false, "Phiên trên chain", "không có trên Escrow nào"); process.exit(1); }
const legacy = !isAddressEqual(escrow, DEPLOYMENTS.fuji.escrow);
line(true, "Phiên trên chain", `${SessionState[session.state]} · Escrow ${legacy ? "v1 (cũ)" : "v2"} ${escrow.slice(0, 10)}…`);
if (session.state < SessionState.CLOSING) { line(false, "Phiên đã đóng", "Verifier chưa chốt kết quả lên chain"); process.exit(1); }

// ── 1–2. Receipts and signatures ──────────────────────────────────────────────────────────────
const response = await fetch(`${verifierUrl}/sessions/${id}/receipts`, { signal: AbortSignal.timeout(15_000) });
if (!response.ok) { line(false, "Receipt từ Verifier", `HTTP ${response.status}`); process.exit(1); }
const published = (await response.json()) as { receipts: { message: Record<string, unknown>; signature: Hex }[] };
const receipts = published.receipts.map(r => ({ message: fromWire<Receipt>("Receipt", r.message as never), signature: r.signature }));
const domain = agentPayDomain(avalancheFuji.id, escrow);
let badSig = 0;
for (const r of receipts) {
  const signer = await recoverTypedDataAddress({ domain, types: TYPES.Receipt, primaryType: "Receipt", message: r.message, signature: r.signature });
  if (!isAddressEqual(signer, session.verifier) || r.message.sessionId !== sid) badSig++;
}
line(badSig === 0, "Chữ ký Verifier trên từng Receipt", `${receipts.length - badSig}/${receipts.length} do ${session.verifier.slice(0, 10)}… ký`);
const seqs = receipts.map(r => r.message.seq).sort((a, b) => a - b);
const contiguous = seqs.length === session.lastSeq && seqs.every((s, i) => s === i + 1);
line(contiguous, "Đủ Receipt, không thiếu số thứ tự", `${seqs.length} Receipt · lastSeq on-chain ${session.lastSeq}`);

// ── 3. Merkle root ────────────────────────────────────────────────────────────────────────────
const root = receipts.length ? receiptsRoot(receipts.map(r => r.message)) : ZERO_HASH;
line(root.toLowerCase() === session.receiptsRoot.toLowerCase(), "Gốc Merkle tính lại = receiptsRoot on-chain",
  `${root.slice(0, 14)}… ${root.toLowerCase() === session.receiptsRoot.toLowerCase() ? "khớp" : `≠ ${session.receiptsRoot.slice(0, 14)}…`}`);

// ── 4. Counts and money ───────────────────────────────────────────────────────────────────────
const count = (o: Outcome) => receipts.filter(r => r.message.outcome === o).length;
const pass = count(Outcome.PASS), fail = count(Outcome.FAIL), inc = count(Outcome.INCONCLUSIVE);
const resolved = session.state === SessionState.CHALLENGED; // Arbiter may still change the counts
line(resolved || (pass === session.passCount && fail === session.failCount && inc === session.inconclusiveCount),
  "Số PASS / FAIL khớp kết quả on-chain", `${pass} PASS · ${fail} FAIL · ${inc} chưa rõ (chain: ${session.passCount}/${session.failCount}/${session.inconclusiveCount})`);
const paid = receipts.reduce((sum, r) => sum + (r.message.outcome === Outcome.PASS ? r.message.amount : 0n), 0n);
const amountsOk = receipts.every(r => r.message.amount === (r.message.outcome === Outcome.PASS ? session!.pricePerRequest : 0n));
line(amountsOk && paid === session.passedAmount, "Chỉ trả tiền cho lượt PASS",
  `${formatUnits(paid, 6)} USDC = ${pass} × ${formatUnits(session.pricePerRequest, 6)} (chain: ${formatUnits(session.passedAmount, 6)})`);

// ── Spec: from this machine's copy or the seller's 402, accepted only if it hashes to the on-chain specHash ─────
const local: BuyerSession | undefined = await store.get(id).catch(() => undefined);
let spec: VerificationSpec | undefined = local?.payment.extensions.agentpay.verificationSpec;
if (!spec || specHash(spec) !== session.specHash) {
  spec = undefined;
  for (const url of [env.SELLER_URL ?? PUBLIC_DEFAULTS.SELLER_URL, env.LOW_SCORE_SELLER_URL ?? PUBLIC_DEFAULTS.LOW_SCORE_SELLER_URL]) {
    const offer = await fetch(url, { signal: AbortSignal.timeout(10_000) }).then(r => r.json()).catch(() => undefined) as
      { extensions?: { agentpay?: { verificationSpec?: VerificationSpec } } } | undefined;
    const candidate = offer?.extensions?.agentpay?.verificationSpec;
    if (candidate && specHash(candidate) === session.specHash) { spec = candidate; break; }
  }
}
line(spec !== undefined, "Spec kiểm định khớp specHash on-chain", spec ? `${spec.checks.length} phép kiểm · ${spec.checks.map(c => c.type).join(", ")}` : "không tìm được bản Spec khớp");
type OracleCheck = { type: "oracle-deviation"; field: string; oracle: { chainId: number; feed: Address }; maxDeviationBps: number; maxOracleAgeSec?: number };
const oracleCheck = spec?.checks.find(c => c.type === "oracle-deviation") as OracleCheck | undefined;

// ── 5. Chainlink evidence: find the round whose hash the Verifier committed ───────────────────
type Round = { roundId: bigint; answer: bigint; updatedAt: bigint };
const rounds = new Map<bigint, Round>();
async function round(roundId: bigint): Promise<Round | undefined> {
  if (rounds.has(roundId)) return rounds.get(roundId);
  const r = await mainnet.readContract({ address: oracleCheck!.oracle.feed, abi: feedAbi, functionName: "getRoundData", args: [roundId] }).catch(() => undefined);
  const value = r && r[3] > 0n ? { roundId: r[0], answer: r[1], updatedAt: r[3] } : undefined;
  if (value) rounds.set(roundId, value);
  return value;
}
/** Last round updated at or before `t` in the current phase (binary search; ~20 reads). */
async function roundAt(t: bigint, latest: bigint): Promise<bigint | undefined> {
  const phase = latest >> 64n, top = latest & ((1n << 64n) - 1n);
  let lo = 1n, hi = top, found: bigint | undefined;
  while (lo <= hi) {
    const mid = (lo + hi) / 2n, r = await round((phase << 64n) | mid);
    if (r && r.updatedAt <= t) { found = mid; lo = mid + 1n; } else hi = mid - 1n;
  }
  return found === undefined ? undefined : (phase << 64n) | found;
}
const revealed = new Map<number, Round>();
const priced = receipts.filter(r => r.message.evidenceHash !== ZERO_HASH);
if (oracleCheck && priced.length) {
  const latest = (await mainnet.readContract({ address: oracleCheck.oracle.feed, abi: feedAbi, functionName: "latestRoundData" }))[0];
  const decimals = await mainnet.readContract({ address: oracleCheck.oracle.feed, abi: feedAbi, functionName: "decimals" });
  const maxAge = BigInt(oracleCheck.maxOracleAgeSec ?? 3600);
  let matched = 0, fresh = 0, prices: string[] = [];
  for (const r of priced) {
    const at = await roundAt(r.message.receivedAt + 5n, latest);
    // The Verifier read latestRoundData at check time: the matching round is this one or a few before it.
    for (let back = 0n; at !== undefined && back < 6n; back++) {
      const c = await round(at - back);
      if (c && evidenceHash(oracleCheck.oracle.feed, c.roundId, c.answer, c.updatedAt).toLowerCase() === r.message.evidenceHash.toLowerCase()) {
        revealed.set(r.message.seq, c); matched++;
        if (r.message.receivedAt - c.updatedAt <= maxAge) fresh++;
        prices.push(`$${Number(formatUnits(c.answer, decimals)).toFixed(2)}`);
        break;
      }
    }
  }
  prices = [...new Set(prices)];
  line(matched === priced.length, "Mỗi phép so giá dùng round Chainlink thật", `${matched}/${priced.length} khớp round AVAX/USD mainnet (${prices.slice(0, 3).join(", ")})`);
  line(fresh === matched && matched > 0, "Round Chainlink còn mới lúc kiểm", `≤ ${maxAge} giây so với lúc nhận phản hồi`);
} else if (oracleCheck) {
  line(true, "Phép so giá Chainlink", "phiên không có lượt nào cần so giá");
}

// ── 6. Buyer only: re-run the spec on the responses this machine kept ────────────────────────
const bodies = new Map<number, Uint8Array>();
for (const req of local?.requests ?? []) {
  if (req.bodyBase64 && req.receipt) bodies.set(Number(req.receipt.message.seq), Buffer.from(req.bodyBase64, "base64"));
}
if (!bodies.size) {
  console.log(flags.public
    ? "\nℹ️  Chế độ công khai: không đọc dữ liệu trên máy → bước 6 (người mua tự chấm lại phản hồi) chỉ người mua chạy được."
    : "\nℹ️  Máy này không giữ phản hồi của phiên này → bỏ qua bước người mua tự chấm lại (bước 6).");
} else {
  let sameBody = 0, agree = 0;
  const disagreements: string[] = [];
  for (const r of receipts) {
    const body = bodies.get(r.message.seq);
    if (!body) continue;
    if (bodyHash(body) === r.message.bodyHash) sameBody++;
    const mine = recheck(body, r.message, revealed.get(r.message.seq));
    if (mine === undefined || mine === r.message.outcome) agree++;
    else disagreements.push(`#${r.message.seq} Verifier ${outcomeName(r.message.outcome)} ≠ tự chấm ${outcomeName(mine)}`);
  }
  line(sameBody === bodies.size, "Phản hồi đã lưu khớp bodyHash trong Receipt", `${sameBody}/${bodies.size}`);
  line(agree === bodies.size, "Tự chấm lại ra cùng PASS / FAIL", disagreements.length ? disagreements.slice(0, 3).join("; ") : `${agree}/${bodies.size} giống Verifier`);
}

/** Independent re-implementation of the demo spec's checks (not the Verifier's code). */
function recheck(body: Uint8Array, receipt: Receipt, oracleRound: Round | undefined): Outcome | undefined {
  if (!spec) return undefined;
  let json: Record<string, unknown>;
  try { json = JSON.parse(Buffer.from(body).toString("utf8")); } catch { return Outcome.FAIL; }
  const at = (path: string) => path.split("/").slice(1).reduce<unknown>((v, k) => (v as Record<string, unknown> | undefined)?.[k], json);
  for (const c of spec.checks as { type: string; field?: string; value?: unknown; maxAgeSec?: number; maxDeviationBps?: number }[]) {
    if (c.type === "equals" && at(c.field!) !== c.value) return Outcome.FAIL;
    if (c.type === "freshness") {
      const t = at(c.field!);
      if (typeof t !== "number" || Number(receipt.receivedAt) - t > c.maxAgeSec! || t - Number(receipt.receivedAt) > 5) return Outcome.FAIL;
    }
    if (c.type === "oracle-deviation") {
      const price = at(c.field!);
      if (!oracleRound) return undefined; // cannot judge without the round
      if (typeof price !== "number" || !(price > 0)) return Outcome.FAIL;
      const reference = Number(oracleRound.answer) / 1e8; // Chainlink AVAX/USD: 8 decimals
      if ((Math.abs(price - reference) / reference) * 10_000 > c.maxDeviationBps!) return Outcome.FAIL;
    }
  }
  return Outcome.PASS;
}

console.log(failures === 0
  ? "\nKết luận: mọi kết quả của Verifier đều kiểm lại được và khớp với dữ liệu công khai. Không cần tin đội AgentPay."
  : `\nKết luận: ${failures} điểm không khớp. Người mua có thể dùng đây làm bằng chứng khiếu nại (challenge) trong thời hạn.`);
process.exit(failures === 0 ? 0 : 1);
