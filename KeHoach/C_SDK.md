# Kế hoạch của C — SDK Lead

> Phụ trách: `@agentpay/core` (giữ chuẩn), Seller SDK, Buyer SDK (chế độ `auto` + `approve`), MCP server, trang duyệt MetaMask, 2 agent demo, README cho dev.
> Đọc trước: SystemDesign §3.2–3.5, §5.5, §5.6, §6.2–6.5, §6.8; VerificationSpec §2, §6, §7; `INTERFACE_FREEZE.md`.
> Quy ước: hàm công khai có kiểu rõ ràng; mọi chỗ cần giờ nhận `clock`; mọi chỗ gọi chain nhận viem client. Không bao giờ log khóa hoặc chữ ký đầy đủ.

---

## C1 · H0–H3 · `@agentpay/core` ✅

Đã có: `types`, `constants`, `eip712` (`TYPES`, domain), `hash` (`openNonce`, `sessionId`, `specHash`, `requestHash`, `bodyHash`, `evidenceHash`, Merkle), `wire`, `api`, `abi`, `addresses`, vector + test chéo với Solidity (12 test TS, 5 test Foundry).

---

## C2 · H3–H6 · Hoàn thiện core: hàm ký / kiểm, `validateSpec`, vector mở rộng

**Bàn giao cho B và D ở H6, nên làm khối này trước tiên.**

- [ ] `src/sign.ts`:
  - `signVoucher(account, chainId, escrow, v)`, `verifyVoucher(chainId, escrow, signed, expectedSigner) → boolean`
  - Tương tự cho `Delivery`, `Receipt`, `SessionVerdict`, `CloseRequest` (domain AgentPay) và `ScoreAttestation` (domain Scorer)
  - `signReceiveAuthorization(account, chainId, usdc, { from, to, value, validAfter, validBefore, nonce }) → { v, r, s, signature }`
  - `signCancelAuthorization(...)`
  - `signAdminAction(account, chainId, escrow, primaryType, message)` cho 8 hàm `...BySig`
- [ ] `src/spec.ts`:
  - `validateSpec(spec) → { ok: true } | { ok: false, reason }`: `specVersion` đúng; `checks` 1–16, `id` không trùng, `type` thuộc 6 loại; `passRule = "all"`; JSON ≤ 8 KB; độ sâu ≤ 32; không `$ref` ra ngoài; `maxBytes ≤ 1 MB`; **Spec tối thiểu theo `serviceType`** (price-feed: schema + freshness ≤ 300 s + oracle ≤ 500 bps; json-data: schema có `required` không rỗng; file: hash-match).
  - `parsePaymentRequired(json) → PaymentRequired` (kiểm bằng `zod`, chọn phần tử `accepts` có scheme `agentpay-session`).
  - `validateTerms(terms, accepts)`: `pricePerRequest == accepts.amount`, `payTo == contract`, `chainId` khớp `network`, `minCap/maxCap` trong [$0,50; $20], `deliveryDeadlineSec` 1–300.
- [ ] Mở rộng vector (`src/vectors.ts` + `contracts/test/AgentPayFreeze.t.sol`, **làm cùng A**): digest `Delivery`, `Receipt`, `CloseRequest`, 1 digest `...BySig`; `receiptsRoot` của 5 Receipt + proof của lá thứ 3 → Solidity kiểm bằng OZ `MerkleProof.verify`.

**Test — `packages/agentpay-core/test/sign.test.ts`, `spec.test.ts`**
- [ ] Mỗi loại struct: ký rồi kiểm → đúng; đổi 1 trường → sai; ký bằng khóa khác → sai
- [ ] Chữ ký EIP-3009 của core khôi phục đúng `from` theo domain `"USD Coin"`/`"2"`; ký với `"USDC"` thì ra địa chỉ khác (Q1)
- [ ] `validateSpec`: Spec mẫu ở VerificationSpec §3 → ok; mỗi điều kiện sai một ca bị từ chối (12+ ca) (V5, V24)
- [ ] JCS: cùng JSON khác thứ tự khóa / khoảng trắng → cùng `specHash` (đã có, giữ lại)

**Lệnh kiểm:** `pnpm --filter @agentpay/core test && (cd contracts && forge test --match-contract AgentPayFreeze)`
**Xong khi:** test xanh; B và D import được `sign.ts`, `spec.ts`.

---

## C3 · H6–H14 · Seller SDK (`packages/agentpay-seller`)

**API công khai**
```ts
const seller = createAgentPaySeller({
  account,            // viem LocalAccount của ví seller (ký Delivery)
  chainId, escrow, publicClient, walletClient,
  sellerAgentId,      // bigint
  pricePerRequest,    // bigint
  terms: { minCap, maxCap, defaultExpirySec, maxExpirySec, deliveryDeadlineSec, challengeWindowSec },
  spec,               // VerificationSpec
  verifierUrl,        // để tải Receipt / checkpoint
  store,              // SellerStore (mặc định: bộ nhớ)
  clock,
});
app.use("/v1/*", seller.middleware());   // Hono
```

- [ ] **Chưa có `PAYMENT-SIGNATURE`** → trả 402: body `PaymentRequired` đúng VerificationSpec §2 (`accepts[0]` + `extensions.agentpay`) và header `PAYMENT-REQUIRED` (base64 của cùng body).
- [ ] **Có Voucher** → kiểm theo thứ tự, sai thì trả 402 kèm `error.code`:
  1. Phiên tồn tại (đọc `getSession` một lần, lưu cache theo `sessionId`); `seller == mình`; `specHash == specHash(spec)`; còn hạn
  2. Chữ ký → `session.voucherSigner` (V-TEMP)
  3. `seq == lastSeq + 1`; `cumulative == seq × price`; `cumulative ≤ cap − sessionFee` (S4)
  4. `requestHash` khớp method + URL + body của request đang nhận
- [ ] Chạy handler của bên bán; lấy **đúng byte** body trả về; ký `Delivery(sessionId, seq, requestHash, keccak256(body), specHash)`; gắn header `X-AgentPay-Delivery`.
- [ ] `SellerStore` (interface + bản bộ nhớ + bản file JSON): Voucher mới nhất theo phiên; Receipt; checkpoint mới nhất (kèm Voucher cùng `seq`).
- [ ] Đồng bộ nền mỗi 10 giây: `GET /checkpoint`, `GET /receipts` từ Verifier.
- [ ] **Tự đóng bằng checkpoint:** phiên vẫn OPEN khi `clock() ≥ expiry` → `closeSession(checkpoint.voucher, checkpoint.verdict)` bằng ví seller. **Không gửi trước `expiry`** (S10). Phải xong trước `expiry + 10 phút`.

**Test — `test/seller.test.ts` (mock chain trước H10, anvil sau H10)**
- [ ] Không có Voucher → 402 đúng định dạng, `specHash(extensions...spec)` khớp
- [ ] Voucher đúng → 200, header Delivery hợp lệ, `bodyHash` khớp từng byte body
- [ ] Voucher sai chữ ký / ký bởi khóa khác `voucherSigner` / `seq` nhảy / `seq` lặp / `cumulative` sai / vượt `cap − sessionFee` / hết hạn / phiên của seller khác → 402, **handler không chạy** (V-ID, V-TEMP, S4)
- [ ] Tự nộp checkpoint sau `expiry`; trước `expiry` không nộp (S10, S5)
- [ ] Body nhị phân (`application/octet-stream`) vẫn giữ đúng byte

**Bàn giao H14 cho B:** B thay seller giả bằng SDK thật trong test tích hợp.
**Xong khi:** test xanh; ghép với Verifier của B chạy được 3 request PASS.

---

## C4 · H14–H22 · Buyer SDK chế độ `auto` (`packages/agentpay-buyer`)

**API công khai**
```ts
const buyer = createAgentPayBuyer({
  mode: "auto",
  account,                 // ví agent (giữ trong tiến trình)
  chainId, publicClient, walletClient,
  trustedEscrows: [DEPLOYMENTS.fuji.escrow],
  facilitatorUrl, scorerUrl,
  softPolicy: { maxPerSession, maxPricePerRequest, allowedDomains? }, // lớp mềm (SystemDesign §5.1.2)
  defaultCap: 1_000_000n, defaultExpirySec: 3600,
  clock, store,
});
const res = await buyer.fetch(url, init);   // trả về Response như fetch thường
await buyer.close(sessionId);
```

**`buyer.fetch` từng bước (`src/fetch.ts`)**
1. [ ] Gọi `url` không kèm thanh toán. Không phải 402 → trả luôn. 402 → `parsePaymentRequired`, `validateTerms`, `validateSpec`.
2. [ ] **6 điều kiện của VerificationSpec §7.2**, mỗi điều một hàm trong `src/precheck.ts`:
   1. phiên bản + loại kiểm tra được hỗ trợ
   2. `verifierInfo(spec.verifier.address).active` on-chain (V1)
   3. `session.contract` thuộc `trustedEscrows`
   4. `identity.getMetadata(sellerAgentId, "agentWallet") == seller` **và** tên miền của `url` có trong danh sách endpoint của file đăng ký (`tokenURI` → JSON) (V15)
   5. giá, `cap`, thời hạn trong giới hạn và trong `softPolicy`
   6. Spec tối thiểu theo `serviceType` (V5)
3. [ ] Dùng lại phiên đang mở với cùng seller + `specHash` nếu còn đủ tiền cho 1 request nữa; không thì mở phiên mới.
4. [ ] **Mở phiên** (`src/open.ts`):
   - đọc `sessionFee()` on-chain; khác số lần trước đã hiển thị → dừng (V26)
   - lấy attestation `GET {scorerUrl}/v1/attestation/:agentId?wallet=` và kiểm chữ ký
   - `salt` ngẫu nhiên 32 byte; `voucherSigner = account.address`; `nonce = openNonce(...)`
   - ký EIP-3009 với `validBefore = now + 120` (V9)
   - `POST {facilitatorUrl}/settle` → `sessionId` (đối chiếu với `sessionId(from, nonce)`)
   - thất bại → `signCancelAuthorization` + gửi `cancelAuthorization` lên USDC (V9)
5. [ ] **Mỗi request** (`src/request.ts`): `seq++`; `cumulative = seq × price`; ký Voucher; `POST {spec.verifier.endpoint}/v1/sessions/:id/requests`; kiểm:
   - chữ ký Delivery → `seller`; chữ ký Receipt → `spec.verifier.address`
   - `bodyHash(body) == delivery.bodyHash == receipt.bodyHash` (V4)
   - **tự kiểm lại** bằng `@agentpay/verifier/checks` (B giao ở H20): mình thấy FAIL mà Receipt ghi PASS → dừng phiên, lưu bằng chứng, đánh dấu để khiếu nại (C5)
   - không có Receipt sau `deliveryDeadlineSec + 5` giây → ngừng ký Voucher mới, gọi `close`
6. [ ] Trả `new Response(body, { status: 200, headers })`; FAIL → trả lỗi có kèm Receipt cho agent biết.
7. [ ] `buyer.close(id)`: ký `CloseRequest(id, now + 60)` → `POST /close`.
8. [ ] `BuyerStore`: phiên đang mở, Voucher, Receipt, Delivery (bằng chứng). Lưu file `~/.agentpay/sessions/<id>.json` (không lưu khóa).

**Script cài đặt (`packages/agentpay-buyer/src/setup.ts`, chạy bằng tay, không phải agent):** `registerBuyer(admin, policy)` bằng khóa ví agent; in ra luật đã đặt. Dùng cho SystemDesign §6.2.

**Test — `test/buyer-auto.test.ts` (anvil fork Fuji + Escrow của A + Verifier của B + Seller SDK)**
- [ ] Luồng chính: 18 request → 15 PASS + 3 FAIL → phiên tự đóng → Keeper hoặc test gọi `finalize` → số dư đúng
- [ ] Mỗi điều kiện §7.2 sai một ca → không mở phiên, không ký gì (6 ca) (V1, V5, V15)
- [ ] `validBefore == now + 120`; mở thất bại → `cancelAuthorization` được gọi, chữ ký cũ không dùng được nữa (V9)
- [ ] Verifier giả trả PASS cho body sai → buyer dừng phiên, lưu bằng chứng (V1)
- [ ] `bodyHash` body nhận ≠ Receipt → dừng phiên (V4)
- [ ] Không có Receipt sau hạn + 5 giây → không ký Voucher tiếp
- [ ] `sessionFee` on-chain đổi giữa lúc hiển thị và lúc ký → từ chối (V26)
- [ ] Dùng lại phiên đang mở cho request tiếp theo cùng seller

**Bàn giao H22 cho D** (E2E). **Xong khi:** luồng §6.3–6.5 chạy trên anvil.

---

## C5 · H22–H28 · Khiếu nại tự động

- [ ] `src/watcher.ts`: nghe `SessionClosed` của các phiên mình mở; so sánh `passCount` / `passedAmount` với Receipt đã lưu (đếm PASS có `seq ≤ lastSeq`); so sánh `receiptsRoot` với `receiptsRoot(receipts đã lưu)`.
- [ ] Lệch, hoặc C4 đã đánh dấu "tự kiểm khác Receipt" → `challenge(sessionId, reasonCode, bondAuth)`:
  - `reasonCode`: 1 = Receipt FAIL bị tính PASS; 3 = tự kiểm khác Receipt
  - cọc = `requiredBond(id, me)`; ký EIP-3009 `to = escrow`, `value = bond`; ví agent tự gửi giao dịch (có AVAX)
  - phải gửi trước `challengeEnd`
- [ ] Lưu bằng chứng: `~/.agentpay/evidence/<id>.json` (Receipt, Delivery, body base64, kết quả tự kiểm) để Arbiter xem.

**Test — `test/challenge.test.ts`**
- [ ] Verdict on-chain tính PASS cho request có Receipt FAIL → `challenge` được gửi đúng mã và cọc
- [ ] Verdict khớp → không khiếu nại
- [ ] Sau `challengeEnd` → không gửi (tránh tốn gas vô ích)

---

## C6 · H28–H34 · MCP server (`packages/agentpay-mcp`)

- [ ] Tool (zod schema rõ ràng, mô tả tiếng Anh ngắn cho agent):
  - `agentpay_fetch({ url, method?, body?, maxCapUsd? })` → nội dung + tóm tắt Receipt
  - `agentpay_open_session({ url, capUsd, expiryMinutes })`
  - `agentpay_close_session({ sessionId })`
  - `agentpay_status({ sessionId? })` → phiên đang mở, số đã dùng, số dư USDC, luật người mua
- [ ] Khóa đọc từ `AGENTPAY_AGENT_KEY` hoặc đường dẫn keystore, chỉ trong tiến trình. **Không tool nào trả về khóa, đường dẫn file khóa, hoặc chữ ký thô** (V-TOOL).
- [ ] Lỗi trả cho agent là thông báo ngắn, không kèm stack trace có biến môi trường.
- [ ] `README` ngắn: đoạn cấu hình Claude Desktop (`claude_desktop_config.json`).

**Test — `test/mcp.test.ts`** (gọi tool qua client MCP trong bộ nhớ)
- [ ] Liệt kê đúng 4 tool, không tool nào khác (đặc biệt không có `transfer`)
- [ ] Kết quả mọi tool, kể cả khi lỗi, không chứa chuỗi khóa, không chứa chữ ký 65 byte (V-TOOL)
- [ ] `agentpay_fetch` chạy luồng PASS trên anvil

**Xong khi:** gọi được từ Claude Desktop trên máy C.

---

## C7 · H34–H44 · Chế độ `approve` + trang duyệt MetaMask

- [ ] `mode: "approve"`: **không** nhận `account` của ví chính. Mỗi phiên: `tempKey = generatePrivateKey()` chỉ trong bộ nhớ; `voucherSigner = privateKeyToAccount(tempKey).address`.
- [ ] Server duyệt (`src/approve/server.ts`): Hono trên `127.0.0.1`, cổng ngẫu nhiên, token dùng một lần trong URL; route `GET /` (trang), `GET /params` (tham số phiên), `POST /signature`.
- [ ] Trang (`src/approve/page.ts` → đóng gói thành 1 file HTML bằng `esbuild`, có sẵn viem trong file, không tải gì từ internet):
  - hiện rõ: bên bán, `agentId`, điểm uy tín, tên miền, giá mỗi request, `cap`, phí bảo vệ, `expiry`, Verifier, tóm tắt Spec
  - **tự tính lại `nonce`** từ tham số đang hiển thị; khác `nonce` sẽ đưa cho MetaMask ký → chặn, không gọi MetaMask (V-BLIND)
  - kết nối `window.ethereum`; sai mạng → `wallet_switchEthereumChain` sang 43113
  - `eth_signTypedData_v4` với `ReceiveWithAuthorization`; gửi chữ ký về `POST /signature`
- [ ] SDK nhận chữ ký → `/settle` như chế độ `auto`. Từ chối hoặc quá 5 phút → báo lỗi cho agent, đóng server, bỏ khóa tạm.
- [ ] Hết phiên → bỏ tham chiếu khóa tạm. Ghi rõ trong README: JavaScript không xóa được chuỗi khỏi bộ nhớ ngay lập tức, nên khóa tạm chỉ được bảo vệ ở mức "không ghi ra đĩa, log, kết quả tool".

**Test — `test/approve.test.ts` (unit) + 1 ca Playwright cùng D**
- [ ] Khóa tạm không xuất hiện trong file nào dưới `~/.agentpay`, trong log, trong kết quả tool (V-TEMP)
- [ ] Hết phiên → SDK không còn ký được Voucher bằng khóa đó
- [ ] Hàm `checkParams(displayed, nonce)` của trang: sửa 1 tham số → chặn (V-BLIND)
- [ ] Quá 5 phút không duyệt → lỗi `APPROVAL_TIMEOUT`, server đóng
- [ ] Playwright với `window.ethereum` giả: duyệt → phiên mở trên anvil

**Xong khi:** mở được phiên trên Fuji bằng MetaMask thật (ví `buyer-main`).

---

## C8 · H44–H50 · 2 agent demo (`demo/`)

- [ ] `demo/seller-avax-price`: Hono cổng 4021; `GET /v1/price/AVAX` → `{ symbol: "AVAX", price, timestamp }`, giá đọc từ Chainlink mainnet; Spec giống VerificationSpec §3 (`verifier.endpoint = VERIFIER_URL`); **công tắc lỗi** `POST /admin/fault {on: true}` → giá lệch 20% (dùng cho màn demo 3 FAIL).
- [ ] `demo/buyer-agent`: script `pnpm --filter @agentpay-demo/buyer-agent start -- --mode approve --calls 18` in từng bước (mở phiên, Receipt, tự đóng); `--scenario injection`: agent bị prompt injection đòi mở phiên $20 với bên bán điểm thấp → bị chặn `OverPerSession` / `BadScore` (chế độ `auto`).
- [ ] Kiểm cả hai theo đúng kịch bản 8 màn ở SystemDesign §14.5.

**Xong khi:** D chạy được cả 8 màn bằng 2 lệnh.

## C9 · H50–H60 · README cho dev + sửa lỗi bug bash
- [ ] `packages/agentpay-seller/README.md`: tích hợp trong 5 dòng code.
- [ ] `packages/agentpay-buyer/README.md`: 2 chế độ, `registerBuyer`, mục **"Cài đặt an toàn"** (SystemDesign §3.5), MCP.
- [ ] README gốc: mục "Dựa trên PayCrow (MIT)".
- [ ] Nhờ một người ngoài team (hoặc D) làm theo README trên máy sạch, sửa chỗ vướng.

## C10 · H60–H72 · Video + slide 3
- [ ] Quay màn "dev tích hợp 5 dòng code" và màn MetaMask duyệt (cận cảnh).
- [ ] Soạn slide 3 (giải pháp).
