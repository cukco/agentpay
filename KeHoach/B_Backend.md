# Kế hoạch của B — Backend Lead

> Phụ trách: Verifier (`packages/agentpay-verifier`), Facilitator (`packages/agentpay-facilitator`), hạ tầng chạy demo.
> Đọc trước: SystemDesign §5.2, §5.3, §6.3–6.9, §8.2; VerificationSpec §4–§8; `packages/agentpay-core/src/api.ts` (API đã chốt).
> Quy ước: `createApp(deps)` + `clock` + viem client truyền vào (xem §2 trong file tổng). Test bằng `app.request(...)` của Hono, không cần mở cổng.

---

## B1 · H0–H3 · Chốt API ✅

Đã có trong `@agentpay/core/api.ts`: `RelayRequest/Response`, `CloseSessionRequest`, `SessionStatusResponse`, `ReceiptsResponse`, `CheckpointResponse`, `HealthResponse`, API Facilitator, header `PAYMENT-SIGNATURE` / `X-AgentPay-Delivery`, mã lỗi `ApiErrorCode`.

**Quyết định thêm (không đổi API):** Verifier lấy Spec bằng cách gọi `GET request.url` không kèm thanh toán ở request đầu tiên của phiên, đọc `extensions.agentpay.verificationSpec` trong 402, kiểm `specHash(spec) == session.specHash`, rồi lưu cache. Khác hash → từ chối phiên (`SPEC_REJECTED`).

---

## B2 · H3–H10 · Khung Verifier: cấu hình, DB, mã hóa, chữ ký, đọc phiên từ chain

**Cài gói:** `pnpm --filter @agentpay/verifier add better-sqlite3 ajv re2` và `add -D @types/better-sqlite3`. Nếu `better-sqlite3` hoặc `re2` không build được trên máy: dùng `node:sqlite` (Node ≥ 22) và `re2-wasm`, ghi lý do vào PR.

**File và việc**
- [ ] `src/config.ts`: đọc và kiểm env bằng `zod`: `VERIFIER_PRIVATE_KEY`, `FUJI_RPC_URL_1/2`, `AVAX_MAINNET_RPC_URL_1/2`, `AGENTPAY_ESCROW`, `VERIFIER_BODY_KEY` (32 byte hex), `VERIFIER_DB` (mặc định `./verifier.db`), `PORT` (8787). Thiếu biến thì dừng và báo rõ tên biến.
- [ ] `src/db.ts`: tạo bảng theo SystemDesign §8.2 + bảng `deliveries`:
  - `sessions(session_id PK, buyer, voucher_signer, seller, seller_agent_id, verifier, spec_hash, spec_json, cap, price, session_fee, expiry, delivery_deadline, challenge_window, state, last_seq, pass, fail, inconclusive, fail_streak, passed_amount, cumulative, close_tx, created_at)`
  - `requests(session_id, seq, request_hash, voucher_json, voucher_sig, voucher_received_at, body_enc, body_hash, content_type, received_at, PK(session_id, seq))`
  - `deliveries(session_id, seq, body_hash, delivery_json, sig, seen_at)`: lưu **mọi** bản Delivery hợp lệ để bắt equivocation
  - `receipts(session_id, seq, outcome, reason_code, amount, received_at, evidence_hash, oracle_json, receipt_json, sig, PK(session_id, seq))`
  - `session_verdicts(session_id, kind 'checkpoint'|'final', last_seq, verdict_json, sig, tx_hash, created_at)`
  - Hàm truy vấn có kiểu rõ ràng (không viết SQL rải rác ở route).
- [ ] `src/crypto.ts`: `encryptBody(bytes) → iv(12) | tag(16) | ciphertext` bằng AES-256-GCM với `VERIFIER_BODY_KEY`; `decryptBody`. Mỗi lần mã hóa dùng một `iv` ngẫu nhiên mới.
- [ ] `src/signer.ts`: `signReceipt(r)`, `signVerdict(v)` dùng `agentPayDomain(chainId, escrow)` + `TYPES` từ core; ghi log **chỉ** `sessionId`, `seq`, 10 ký tự đầu của chữ ký.
- [ ] `src/purge.ts`: `purgeBodies(clock)`: xóa `body_enc` của phiên đã SETTLED/REFUNDED quá 7 ngày; chạy mỗi 24 giờ bằng `setInterval` trong `index.ts`.
- [ ] `src/chain.ts`: `getSession(id)` qua `publicClient.readContract`; `watchSessionOpened(cb)` (`watchContractEvent` + quét bù khi khởi động); lưu phiên vào bảng `sessions`. Phiên lạ được gửi tới → đọc on-chain một lần, không có hoặc không phải Verifier của mình → `SESSION_NOT_FOUND`.
- [ ] `src/app.ts`: `createApp({ db, signer, chain, clock, fetch, config })`; route `GET /v1/health`; middleware bắt lỗi trả `ApiError`.

**Test (vitest)**
- [ ] `test/crypto.test.ts`: mã hóa rồi giải mã ra đúng byte; 2 lần mã hóa cùng body ra 2 bản khác nhau; sửa 1 byte → giải mã lỗi
- [ ] `test/db.test.ts`: tạo bảng, ghi / đọc từng bảng; body lưu trong DB **không** chứa chuỗi gốc (V23)
- [ ] `test/signer.test.ts`: Receipt và Verdict ký ra, `recoverTypedDataAddress` = địa chỉ Verifier; digest Verdict trùng `vectors/freeze.json` khi dùng cùng dữ liệu
- [ ] `test/purge.test.ts`: phiên kết thúc 8 ngày trước bị xóa body, phiên 6 ngày thì còn (dùng clock giả)
- [ ] `test/config.test.ts`: thiếu `VERIFIER_BODY_KEY` → lỗi rõ ràng

**Trong lúc chờ A (trước H10):** `chain.ts` viết theo interface `ChainAdapter`, test dùng bản giả trong bộ nhớ.
**Xong khi:** 5 file test xanh, `pnpm --filter @agentpay/verifier dev` chạy được `/v1/health`.

---

## B3 · H10–H16 · Relay `POST /v1/sessions/:id/requests`

**Các bước xử lý — mỗi bước một hàm nhỏ trong `src/relay.ts`**
1. [ ] Parse body bằng `zod` → `RelayRequest`; sai → `BAD_REQUEST`.
2. [ ] Tải phiên: phải OPEN và `clock() < expiry` (`SESSION_NOT_OPEN` / `SESSION_EXPIRED`).
3. [ ] Lấy Spec (request đầu tiên của phiên, xem B1) và kiểm bằng `validateSpec` của core (C giao ở H6).
4. [ ] Kiểm Voucher: `fromWire("Voucher", ...)`; chữ ký → `voucherSigner` của phiên (`BAD_VOUCHER_SIG`); `seq == last_seq + 1` (`BAD_SEQ`); `cumulative == seq × price` (`BAD_CUMULATIVE`); `cumulative ≤ cap − sessionFee` (`OVER_USABLE`); `requestHash == requestHash(method, url, body)` (`BAD_REQUEST_HASH`). **Không đạt thì không chuyển cho seller.**
5. [ ] Lưu Voucher + `voucher_received_at = clock()`.
6. [ ] Chuyển cho seller: `fetch(request.url)`, cùng method / header / body, thêm `PAYMENT-SIGNATURE` (Voucher), `X-AgentPay-Session`, `X-AgentPay-Voucher-Received-At`; `AbortSignal.timeout(deliveryDeadlineSec)`; đọc body theo luồng, vượt `min(spec.delivery.maxBytes, 1 MB)` thì cắt và ghi nhận `TOO_LARGE`.
7. [ ] Kiểm Delivery từ header `X-AgentPay-Delivery`: chữ ký → `seller` (sai → mã 1); `sessionId`, `seq`, `requestHash`, `specHash` khớp; `bodyHash == keccak256(body)` (sai → mã 2). Mã 1 / 2: nếu còn thời gian thì gửi lại cho seller một lần; hết hạn → Receipt FAIL `LATE`, `bodyHash = 0x0`.
8. [ ] `receivedAt = clock()` lúc nhận đủ body; quá `voucher_received_at + deliveryDeadlineSec` → FAIL `LATE`.
9. [ ] Kiểm `contentType` (sai → mã 5 `BAD_CONTENT`), rồi chạy checks (B4) → `outcome`, `reasonCode`, `evidenceHash`.
10. [ ] Ký Receipt (`amount = price`), lưu, cập nhật bộ đếm (B5), trả `RelayResponse` (body base64, Delivery, Receipt, checkpoint nếu có, `closing`).

**Seller giả cho test** — `test/helpers/mockSeller.ts`: app Hono ký Delivery bằng `SELLER` test key; chế độ: `ok`, `badSig`, `wrongHash`, `slow` (chậm hơn hạn giao), `huge` (2 MB), `notJson`, `equivocate` (mỗi lần trả một body khác nhau cho cùng `seq`), `wrongSpec` (402 có Spec khác hash).

**Route phụ:** `GET /v1/sessions/:id` (`SessionStatusResponse`), `GET /v1/sessions/:id/receipts?fromSeq=`, `GET /v1/sessions/:id/checkpoint`.

**Test — `test/relay.test.ts`**
- [ ] Luồng đúng: 3 request liên tiếp → 3 Receipt PASS, `seq` tăng, bộ đếm đúng
- [ ] Voucher sai chữ ký / ký bởi ví người mua trong khi `voucherSigner` là khóa tạm / `seq` nhảy / `seq` lặp / `cumulative` sai / vượt `cap − sessionFee` / phiên hết hạn → từ chối **và seller không nhận được request nào** (V-ID, V-TEMP, S4)
- [ ] `requestHash` không khớp URL → `BAD_REQUEST_HASH`
- [ ] Delivery sai chữ ký → thử lại rồi FAIL `LATE` `bodyHash = 0`; `bodyHash` sai → tương tự (V3)
- [ ] Seller chậm hơn hạn → FAIL `LATE`
- [ ] Body 2 MB → FAIL `TOO_LARGE`; body không phải JSON khi Spec là JSON → FAIL `BAD_CONTENT`
- [ ] Spec trong 402 khác `specHash` → `SPEC_REJECTED`
- [ ] Log không chứa body và khóa (bắt `console` trong test)

**Xong khi (bàn giao H14 cho C, D):** chạy được với seller giả; C thay bằng Seller SDK thật mà không phải sửa Verifier.

---

## B4 · H16–H20 · Kiểm định (6 loại) — `src/checks/`

**Mỗi loại một file, hàm thuần `(body, check, ctx) → { ok, reasonCode, evidence? }`:**
- [ ] `jsonSchema.ts`: AJV draft 2020-12, `strict: true`; đăng ký `pattern` bằng RE2 (`code: { regExp: RE2 }`); chặn `$ref` ra ngoài (chỉ cho `#/...`). Mã 10.
- [ ] `equals.ts`: JSON Pointer (RFC 6901); so sánh **cả kiểu lẫn giá trị** (`1` khác `"1"`). Mã 11.
- [ ] `range.ts`: số tại `field` trong `[min, max]`. Mã 12.
- [ ] `freshness.ts`: `receivedAt − field ≤ maxAgeSec` và `field ≤ receivedAt + 5`; đổi `unix-ms` sang giây. Mã 13.
- [ ] `oracle.ts`: client mainnet dùng transport `fallback([http(RPC_1), http(RPC_2)])`; đọc `latestRoundData()` + `decimals()` của feed; `updatedAt` cũ hơn `maxOracleAgeSec` (mặc định 3.600) hoặc cả 2 RPC lỗi → INCONCLUSIVE mã 20; lệch `|giá − oracle| × 10000 > maxDeviationBps × oracle` → FAIL mã 14. Tính bằng bigint, chuẩn hóa về 8 số thập phân. `evidenceHash = evidenceHash(feed, roundId, answer, updatedAt)` từ core; lưu cả 4 giá trị vào `oracle_json`.
- [ ] `hashMatch.ts`: `keccak256(body) == expectedHash`. Mã 15.
- [ ] `runner.ts`: chạy lần lượt theo thứ tự trong Spec, dừng ở lỗi đầu tiên; mỗi kiểm tra ≤ 500 ms, cả request ≤ 2 giây. Để ngắt được AJV khi bị treo, chạy trong `worker_threads` và `terminate()` khi quá giờ → INCONCLUSIVE mã 21.
- [ ] `src/checks/index.ts` xuất ra ngoài qua `"exports": { "./checks": "./dist/checks/index.js" }` để Buyer SDK dùng lại (**bàn giao C ở H20**). Phần oracle nhận `publicClient` qua tham số.
- [ ] `validateSpec` (core) dùng lúc nạp Spec: ≤ 8 KB, độ sâu ≤ 32, 1–16 kiểm tra, `passRule = "all"`, Spec tối thiểu theo `serviceType` (Spec §7.2 mục 6).

**Test — `test/checks/*.test.ts`**
- [ ] Mỗi loại: 1 ca PASS + mỗi mã lỗi 10–15 một ca FAIL (Spec §5)
- [ ] `equals` phân biệt kiểu; JSON Pointer có `~0`, `~1`, chỉ số mảng
- [ ] Regex ReDoS `(a+)+$` trên chuỗi 50 ký tự `a` + `!` chạy xong < 100 ms (RE2) (V24)
- [ ] Schema 9 KB / `$ref` tới `https://...` / độ sâu 40 → từ chối Spec (V24)
- [ ] Kiểm tra cố tình chạy 1 giây → INCONCLUSIVE 21
- [ ] Oracle (RPC giả bằng `custom` transport): giá đúng → PASS; lệch 3% với ngưỡng 200 bps → FAIL 14; `updatedAt` cũ 2 giờ → INCONCLUSIVE 20; RPC chính lỗi, RPC phụ tốt → PASS; cả 2 lỗi → INCONCLUSIVE 20 (V7)
- [ ] Kiểm định lại từ dữ liệu đã lưu (`receivedAt` + `oracle_json`) cho đúng kết quả cũ (V-TIME)
- [ ] Freshness: ở tương lai 6 giây → FAIL 13; 4 giây → PASS

**Xong khi:** mọi test xanh; checks đã ghép vào relay (bước 9).

---

## B5 · H20–H24 · Receipt, đếm, tự đóng, checkpoint, equivocation (M2)

- [ ] `src/session.ts` — `applyReceipt(session, receipt)`: PASS → `pass++`, `passed += price`, `fail_streak = 0`; FAIL → `fail++`, `fail_streak++`; INCONCLUSIVE → `inconclusive++` (không đổi `fail_streak`).
- [ ] Điều kiện đóng: `fail_streak ≥ 3` (D8), hoặc `cumulative + price > cap − sessionFee` (hết tiền), hoặc người mua yêu cầu (B6) → `closeNow(sessionId)`.
- [ ] Mỗi 20 request (`seq % 20 == 0`): ký Verdict tạm (`lastSeq = seq`, `receiptsRoot` của Receipt 1..seq, `closedAt = clock()`), lưu `kind = 'checkpoint'`, trả trong `RelayResponse.checkpoint` (D11, S5).
- [ ] Verdict cuối: `lastSeq` = `seq` của Voucher mới nhất; `receiptsRoot` = `receiptsRoot(receipts)` từ core.
- [ ] Equivocation: mỗi Delivery hợp lệ lưu vào `deliveries`; cùng `(sessionId, seq)` đã có bản với `bodyHash` khác → gọi `chain.proveEquivocation(...)` ngay.

**Test — `test/session.test.ts`**
- [ ] 2 PASS + 3 FAIL liên tiếp → đóng; FAIL, PASS, FAIL, PASS... → không đóng (D8)
- [ ] INCONCLUSIVE không làm `fail_streak` về 0 nhưng cũng không cộng thêm
- [ ] Request 20 và 40 có checkpoint đúng `lastSeq` và `receiptsRoot` (D11, S5)
- [ ] Hết `cap − sessionFee` → đóng
- [ ] Seller `equivocate` → `proveEquivocation` được gọi đúng 1 lần với đúng 2 Delivery (V3)
- [ ] Verdict cuối có `passedAmount == passCount × price`, `pass + fail + inc ≤ lastSeq` (khớp F2 của contract)

**Mốc M2 (H24):** cùng C, D chạy luồng chính trên anvil: mở → 18 request → 3 FAIL → tự đóng → finalize.

---

## B6 · H24–H30 · Gửi giao dịch đóng phiên, đóng theo yêu cầu, giới hạn tốc độ

- [ ] `src/closer.ts`: `closeNow(id)` → có request: `closeSession(id, voucher, voucherSig, verdict, verifierSig)`; chưa có request: `closeEmpty(id, verdict lastSeq=0, sig)`. Ví `VERIFIER` trả gas. Chờ receipt; lỗi tạm → thử lại 3 lần; lưu `close_tx`. Không gửi trùng (khóa theo `sessionId`).
- [ ] Theo dõi hạn: mỗi 30 giây quét phiên OPEN; còn ≤ 2 phút tới `expiry` → `closeNow`; quá `expiry` mà chưa đóng → log `WARN` lớn (trước `expiry + 10 phút` là hết cơ hội).
- [ ] `POST /v1/sessions/:id/close`: kiểm `CloseRequest` (`fromWire("CloseRequest")`), chữ ký là `voucherSigner` **hoặc** `buyer` của phiên (`BAD_CLOSE_SIG`), `deadline ≥ clock()` (`CLOSE_REQUEST_EXPIRED`) → `closeNow` → trả `CloseSessionResponse` trong ≤ 60 giây.
- [ ] Giới hạn: 10 request/giây/phiên (bucket trong bộ nhớ) → 429 `RATE_LIMITED`; người mua có > 20 phiên OPEN → từ chối request đầu của phiên thứ 21 (`TOO_MANY_SESSIONS`) (V24).

**Test — `test/closer.test.ts` + `test/limits.test.ts` (anvil + Escrow thật của A)**
- [ ] 3 FAIL → giao dịch `closeSession` thành công, phiên on-chain sang CLOSING
- [ ] Phiên không có request + `CloseRequest` → `closeEmpty` (V9)
- [ ] `CloseRequest` sai chữ ký / quá hạn → từ chối (V9)
- [ ] Phiên sắp hết hạn → tự đóng trước `expiry`
- [ ] Hai lệnh đóng cùng lúc → 1 giao dịch
- [ ] 11 request trong 1 giây → cái thứ 11 bị 429; phiên thứ 21 bị từ chối (V24)
- [ ] Receipt và Verdict do Verifier ký được contract chấp nhận (test chéo với A)

---

## B7 · H30–H38 · Facilitator (`packages/agentpay-facilitator`)

Tham khảo cấu trúc `packages/x402-bridge/src/{facilitator,server}.ts` của PayCrow, viết mới cho scheme `agentpay-session`.

- [ ] `GET /supported` → `{ kinds: [{ x402Version: 2, scheme: "agentpay-session", network: "eip155:43113" }] }`.
- [ ] `POST /verify` — kiểm theo thứ tự, dừng ở lỗi đầu:
  1. `scheme` / `network` đúng (`UNSUPPORTED_SCHEME`)
  2. `openNonce(params, salt) == authorization.nonce` (`NONCE_MISMATCH`)
  3. `authorization.value == params.cap`; `validBefore ≤ now + 600` và `> now + 10` (`AUTH_EXPIRED`)
  4. Chữ ký EIP-3009 (`TYPES.ReceiveWithAuthorization`, `to = escrow`, `usdcDomain`) khôi phục ra `from`
  5. `usdc.authorizationState(from, nonce) == false`; số dư USDC ≥ `cap`
  6. `simulateContract(openWithAuthorization)` để bắt sớm mọi revert của contract (luật người mua, attestation...) → trả tên lỗi của contract
  7. Trả `{ isValid: true, payer: from, sessionId }` với `sessionId = sessionId(from, nonce)`
- [ ] `POST /settle`: chạy lại `/verify`, rồi `writeContract` bằng ví `FACILITATOR`; chờ receipt; đọc `SessionOpened` → `sessionId`. **Không gửi trùng:** bản đồ `(from, nonce) → txHash`; gọi lại thì trả kết quả cũ.
- [ ] `createApp({ publicClient, walletClient, escrow, usdc, clock })`, cổng 8786.

**Test — `test/facilitator.test.ts` (anvil fork Fuji, USDC thật)**
- [ ] `/supported` đúng định dạng
- [ ] Payload đúng → `/verify` hợp lệ, `/settle` mở phiên, `sessionId` khớp sự kiện
- [ ] Sửa 1 tham số sau khi ký → `NONCE_MISMATCH`, **không gửi giao dịch** (V21)
- [ ] `validBefore` quá 10 phút → từ chối (V9)
- [ ] Gọi `/settle` 2 lần cùng payload → 1 giao dịch, cùng `txHash`
- [ ] Người mua vượt `maxPerSession` → `/verify` trả `OverPerSession`, không tốn gas
- [ ] Chữ ký ký với domain `"USDC"` (sai) → từ chối (Q1)

**Xong khi (bàn giao H38):** mở phiên trên Fuji bằng HTTP.

---

## B8 · H38–H46 · Hạ tầng public

- [ ] Chọn **Fly.io** (repo đã có `fly.toml` mẫu) hoặc một VM Linux. Một app, 4 tiến trình: `verifier` (8787), `facilitator` (8786), `scorer` (8788), `keeper`. Mỗi service có `Dockerfile` hoặc dùng chung một image với lệnh khởi động khác nhau.
- [ ] Ổ đĩa (volume) cho `verifier.db`; bí mật nạp bằng `fly secrets set` (không đưa `.env` vào image).
- [ ] Health check: `/v1/health` (Verifier, Scorer), `/supported` (Facilitator).
- [ ] `scripts/run-all.sh`: chạy cả 4 service trên máy local (dự phòng khi quay video).
- [ ] Ghi `VERIFIER_URL`, `FACILITATOR_URL`, `SCORER_URL` vào `.env` + báo cả nhóm. Cập nhật `verifier.endpoint` trong Spec của seller demo (báo C).
- [ ] Log: mỗi request 1 dòng JSON (`sessionId`, `seq`, `outcome`, `ms`).

**Xong khi:** máy của C và D gọi được cả 4 endpoint public; tắt rồi bật lại không mất dữ liệu.

## B9 · H46–H60 · Ghép E2E + đo độ trễ (M4, M5)
- [ ] Cùng D chạy E2E Fuji; sửa lỗi phía server.
- [ ] Đo thời gian mỗi request qua Verifier (p50, p95). Mục tiêu p95 < 800 ms không tính seller; ghi vào slide 5.
- [ ] Bug bash: tấn công Seller SDK và Buyer SDK của C theo §11.0.

## B10 · H60–H72 · Trực hạ tầng + slide 5
- [ ] Trực server trong lúc quay; có sẵn `run-all.sh` local nếu server lỗi.
- [ ] Quay màn "log Verifier" (Receipt PASS/FAIL chạy theo thời gian thực).
- [ ] Soạn slide 5 (kiến trúc, đường đi của chữ ký).
