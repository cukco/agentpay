# AgentPay — Kế hoạch 3 ngày (build + test + video + slide)

> Team 4 người, làm 72 giờ liên tục. Phạm vi **đầy đủ** theo `AgentPay_SystemDesign.md` v0.4 (§14.1 Phải có + §14.2 Nên có + toàn bộ test §11.0). Không cắt tính năng nào.
> Cách đọc giờ: **H0** = lúc bắt đầu kickoff. Ngày 1 = H0–H24, Ngày 2 = H24–H48, Ngày 3 = H48–H72.
> Mỗi task có **Xong khi** (định nghĩa hoàn thành). Task chỉ được đánh dấu xong khi test của nó chạy qua trên CI.

---

## 0. Nguyên tắc để kịp mà không cắt phạm vi

1. **Chốt giao diện ở H3.** ABI contract, kiểu EIP-712, API HTTP giữa các service được viết vào `packages/agentpay-core` trước. Sau H3, ai muốn đổi giao diện phải báo cả team và sửa luôn test của người khác.
2. **Làm song song bằng mock.** Không ai chờ ai: SDK chạy với contract trên `anvil` local từ H8; Verifier dùng seller giả; Dashboard đọc sự kiện từ anvil.
3. **Test viết cùng lúc với code**, không để cuối. Mỗi PR phải có test. CI đỏ thì không merge.
4. **Tích hợp sớm, tích hợp liên tục:** 6 mốc tích hợp (§5). Mốc nào trễ thì cả team dồn vào gỡ trước khi làm tiếp việc riêng.
5. **Thứ tự ưu tiên khi bị trễ** (không phải cắt, mà là làm cái gì trước): luồng demo chính (§6.3–6.5 của SystemDesign) → an toàn tiền (test contract) → các luồng phụ (khiếu nại, equivocation, checkpoint) → chế độ Duyệt → dashboard đẹp.
6. **Ngủ theo ca.** 72 giờ không ngủ thì code ngày 3 sẽ sai và quay video hỏng. Mỗi đêm mỗi người ngủ 4 tiếng, so le nhau để lúc nào cũng có 2–3 người thức (§6).

---

## 1. Vai trò

| Người | Vai | Phụ trách chính | Phụ trách phụ |
|---|---|---|---|
| **A** | **Contract Lead + Tech Lead** | `AgentPaySessionEscrow.sol`, toàn bộ test Foundry, script deploy Fuji, Keeper bot | Review bảo mật mọi PR có đụng tiền; chốt giao diện; xử lý xung đột merge |
| **B** | **Backend Lead** | Verifier service (relay, 4 loại kiểm tra, Receipt, SessionVerdict, checkpoint, tự đóng, lưu trữ mã hóa), Facilitator (sửa `x402-bridge`) | Hạ tầng chạy demo (VM / Fly.io), RPC dự phòng, theo dõi log |
| **C** | **SDK Lead** | `agentpay-core` (kiểu, EIP-712, băm, Merkle), Seller SDK, Buyer SDK + MCP server (chế độ `auto` và `approve`), trang duyệt MetaMask, 2 agent demo | README cho dev |
| **D** | **Product + QA Lead** | Scorer + Probe, Dashboard, bộ test E2E (anvil + Fuji), kịch bản demo, **slide**, **đạo diễn video** | Chạy bug bash, giữ checklist §11.0 |

Mọi người đều tham gia quay video và tập pitch ở ngày 3.

---

## 2. Chuẩn bị trước H0 (30 phút, ai cũng làm)

| Việc | Ai |
|---|---|
| Cài: Node 20+, pnpm 10, Foundry (`foundryup`), Git, MetaMask (thêm mạng Fuji), OBS Studio | Mọi người |
| Tạo **11 ví** và lưu khóa vào trình quản lý mật khẩu chung (không bao giờ commit): `deployer/admin`, `guardian`, `arbiter`, `verifier`, `facilitator`, `scorer`, `keeper`, `seller`, `buyer-auto`, `buyer-main` (MetaMask), `attacker` (demo prompt injection) | A |
| Xin **AVAX Fuji** (faucet.avax.network) cho deployer, facilitator, verifier, keeper, buyer-auto, buyer-main; xin **USDC Fuji** (faucet.circle.com) cho buyer-auto, buyer-main, attacker. Faucet có giới hạn theo ngày nên **xin ngay**, xin lại mỗi ngày | D |
| Lấy 2 RPC Fuji + 2 RPC Avalanche mainnet (công khai + một nhà cung cấp miễn phí có key) | B |
| Tạo nhánh làm việc `build` từ `agentpay`; bật branch protection: PR + CI xanh mới được merge | A |

---

## 3. Cấu trúc repo đích

```
contracts/
  src/AgentPaySessionEscrow.sol        (A)  — giữ nguyên các contract PayCrow cũ
  src/interfaces/IERC8004Reputation.sol, IFiatTokenV2.sol
  test/AgentPaySessionEscrow.t.sol     (A)  unit
  test/AgentPayInvariant.t.sol         (A)  invariant + fuzz
  test/AgentPayFork.t.sol              (A)  fork Fuji, USDC thật
  test/mocks/ (MockUSDC3009 có blacklist, MockReputation8004)
  script/DeployAgentPay.s.sol          (A)
packages/
  agentpay-core/      (C)  types, ABI, EIP-712 typed data, specHash (JCS), bodyHash, requestHash, receiptsRoot, constants
  agentpay-verifier/  (B)  Hono server + SQLite, checks, signer, closer
  agentpay-facilitator/ (B) dựa trên x402-bridge: /verify /settle /supported cho scheme agentpay-session
  agentpay-seller/    (C)  middleware Hono/Express
  agentpay-buyer/     (C)  client fetch + session manager + mode auto/approve + approval page
  agentpay-mcp/       (C)  MCP server bọc agentpay-buyer
  agentpay-scorer/    (D)  Routescan source, probe, công thức, ký ScoreAttestation, HTTP API
  agentpay-keeper/    (A)  theo dõi sự kiện, finalize/refund/expireChallenge
  agentpay-dashboard/ (D)  Vite + React + viem
  agentpay-e2e/       (D)  kịch bản E2E chạy trên anvil và Fuji
demo/
  seller-avax-price/  (C)  agent bán giá AVAX, có công tắc "chế độ lỗi"
  buyer-agent/        (C)  agent mua (gọi 15–20 lần, kịch bản prompt injection)
.github/workflows/ci.yml (A)  forge test + pnpm -r test + lint
```

Công nghệ thống nhất: TypeScript, **viem** (ký EIP-712, đọc chain), **Hono** (HTTP), **SQLite** (`better-sqlite3`) cho Verifier, **vitest**, Foundry + OpenZeppelin 5.x.

---

## 4. Kế hoạch chi tiết theo người

### Người A — Contract Lead

| Giờ | Task | Xong khi |
|---|---|---|
| H0–H3 | Viết interface + struct + sự kiện + lỗi (`Session`, `BuyerPolicy`, hằng số D30–D35) và EIP-712 typehash. Xuất ABI sang `agentpay-core` | C import được ABI; typehash đã khóa |
| H3–H10 | Code `openWithAuthorization` (9 bước), luật người mua đầy đủ (`registerBuyer`, `tighten`, `proposeLoosen`/`applyLoosen`/`cancelLoosen`, `pause`/`unpause`, `setSellerAllowed`, `setAdmin`, các bản `...BySig`), ràng buộc bên bán qua `ScoreAttestation`, VerifierRegistry, `pause` toàn hệ thống | Test nhóm 1 (bảng dưới) xanh |
| H10–H16 | `closeSession`, `closeEmpty`, `finalize` (push, fallback `withdrawable`), `withdraw(to)`, `refund`, phí chốt theo phiên + trần, `feesAccrued`, ghi feedback ERC-8004 | Test nhóm 2 xanh |
| H16–H20 | `challenge` (cọc EIP-3009), `resolveChallenge`, `expireChallenge`, `proveEquivocation` | Test nhóm 3 xanh |
| H20–H24 | Invariant + fuzz; fork test với USDC Fuji thật; `forge coverage` | Coverage dòng ≥ 95% cho `AgentPaySessionEscrow.sol`; gas report ghi vào SystemDesign §9.3 |
| H24–H27 | Deploy Fuji (`DeployAgentPay.s.sol`), verify trên Routescan/Snowtrace; `addVerifier`; đặt `scorerSigner`, `arbiter`, `guardian`, `sessionFee` (chốt từ số đo gas, D13); ghi địa chỉ vào `agentpay-core/addresses.ts` | Mọi người dùng được địa chỉ Fuji |
| H27–H36 | Keeper bot: nghe `SessionClosed`, `Challenged`, `SessionOpened`; gọi `finalize` / `refund` / `expireChallenge` đúng hạn; chống gọi trùng | Test keeper xanh (bảng dưới) |
| H36–H48 | Review bảo mật toàn bộ PR có đụng tiền/chữ ký; hỗ trợ B tích hợp `closeSession`; hỗ trợ C cho EIP-3009 + `cancelAuthorization` | Không còn PR nào chờ review > 2 giờ |
| H48–H60 | Bug bash, sửa lỗi contract nếu có (deploy lại thì cập nhật địa chỉ + chạy lại E2E); viết `contracts/README` cho AgentPay | E2E Fuji xanh trên bản deploy cuối |
| H60–H72 | Quay video (màn kỹ thuật, Snowtrace), trả lời phần Q&A kỹ thuật trong slide | — |

**Test contract (Foundry) — bắt buộc đủ:**

| Nhóm | Test | Lỗ hổng |
|---|---|---|
| 1 | Mở phiên thành công (luật mặc định, luật đã đăng ký) | — |
| 1 | `nonce` sai / đổi bất kỳ tham số nào (kể cả `voucherSigner`) → revert | V21, V-TEMP |
| 1 | `validBefore > now + 10 phút` → revert | V9 |
| 1 | Verifier lạ → `UnknownVerifier`; vượt `maxInFlight` → revert | V1 |
| 1 | `cap` < $0,50, > $20, ≤ `sessionFee`; `expiry` > 24 giờ → revert | D6, D7 |
| 1 | Attestation: sai chữ ký, hết hạn, `validUntil > now + 1h`, sai `agentId`, sai `wallet`, bị gắn cờ → revert | V15, V-SC |
| 1 | `OverPerSession`, `OverDailyCap`, `BadScore`, `SellerNotAllowed`, `BuyerPaused` | V16, V-PROMPT |
| 1 | Token bucket: hết hạn mức 23:59 → 00:01 vẫn revert; sau 12 giờ hồi đúng 50% | V18 |
| 1 | Siết có hiệu lực ngay; nới / `unpause` / thêm bên bán / `setAdmin` trước 24 giờ → revert; sau 24 giờ OK; `cancelLoosen` | V-ADM |
| 1 | `...BySig`: dùng lại chữ ký → revert; quá `deadline` → revert | V-ADM |
| 1 | Hệ thống `pause` → không mở được; `refund` vẫn chạy | V1 |
| 2 | `closeSession` đúng: CLOSING; `challengeWindow = 0` → SETTLED ngay | — |
| 2 | Voucher không phải của `voucherSigner` → revert (kể cả chữ ký của ví trả tiền khi đang dùng khóa tạm) | V-TEMP |
| 2 | `lastSeq ≠ voucher.seq`; `specHash` sai; `passedAmount > cumulative`; `cumulative > cap − sessionFee` → revert | V-ID, S2, S4, S11 |
| 2 | Bên bán đóng trước `expiry` → `TooEarly`; sau `expiry` OK | S10 |
| 2 | Sau `expiry + 10 phút` → `VerdictTooLate`; `refund` hoàn đủ, không feedback | §7 |
| 2 | Verifier bị thu hồi → `closeSession` revert; `refund` hoàn đủ | V1 |
| 2 | `finalize`: số tiền 3 bên đúng; 1 feedback đúng `value`, `tag1`, `tag2`, `feedbackHash`; FAIL ≥ 50% → thêm feedback âm | D23, D24 |
| 2 | Ví bên bán bị blacklist (mock) → `finalize` không revert, tiền vào `withdrawable`; `withdraw(to)` | V19 |
| 2 | Đổi phí không ảnh hưởng phiên đang mở; vượt `MAX_SESSION_FEE`/`MAX_FEE_BPS` → revert | V26 |
| 2 | `closeEmpty` hoàn đủ, không phí, không feedback | V9 |
| 3 | `challenge`: chỉ người mua/bên bán; ngoài khoảng chờ → revert; cọc đúng `max(10%, $0,10)` | §9.5 |
| 3 | `resolveChallenge`: chỉ Arbiter; khiếu nại đúng/sai → tiền và cọc đúng; sau hạn → revert | D34 |
| 3 | `expireChallenge` sau 24 giờ → REFUNDED, trả cọc | S12 |
| 3 | `proveEquivocation`: 2 Delivery khác `bodyHash` → REFUNDED + feedback −100; giống nhau / khác `seq` / sai chữ ký → revert | V3 |
| Invariant | Tổng tiền ra của mọi phiên = `cap`; `USDC.balanceOf(escrow) = Σ cap phiên đang mở + Σ withdrawable + feesAccrued`; `inFlight` không âm và về 0 khi mọi phiên kết thúc | V-RE |
| Fuzz | Phí với `cap`, `passedAmount` ngẫu nhiên (kể cả 1 đơn vị) | V-RE |
| Reentrancy | Token giả gọi ngược vào `finalize`/`withdraw` → revert | V-RE |
| Fork | `openWithAuthorization` với USDC Fuji thật (domain `"USD Coin"`, `"2"`); `cancelAuthorization` làm chữ ký vô hiệu | Q1 |

**Test Keeper (vitest, anvil):** gọi `finalize` đúng sau `challengeEnd`; `refund` đúng sau `expiry + grace`; `expireChallenge` sau 24 giờ (dùng `evm_increaseTime`); không gửi trùng giao dịch khi hai sự kiện tới cùng lúc; khởi động lại không bỏ sót phiên.

---

### Người B — Backend Lead

| Giờ | Task | Xong khi |
|---|---|---|
| H0–H3 | Cùng A + C chốt API Verifier: `POST /v1/sessions/{id}/requests`, `POST /v1/sessions/{id}/close`, `GET /v1/sessions/{id}/receipts`, `GET /v1/sessions/{id}/checkpoint`; định dạng lỗi | API viết vào `agentpay-core/api.ts` |
| H3–H8 | Khung Verifier: Hono + SQLite (bảng §8.2), signer EIP-712 (dùng `agentpay-core`), mã hóa body AES-256-GCM, job xóa sau 7 ngày | Test lưu trữ xanh |
| H8–H14 | Relay: nhận request + Voucher, kiểm Voucher, chuyển cho seller, nhận body + Delivery, kiểm Delivery, đo `receivedAt`, hạn giao → `LATE` | Chạy được với seller giả |
| H14–H20 | 4 loại kiểm tra: `json-schema` (AJV + RE2, giới hạn 8 KB, độ sâu 32, không `$ref` ngoài), `equals`, `freshness`, `oracle-deviation` (Chainlink mainnet, 2 RPC, `maxOracleAgeSec`, `evidenceHash`); timeout 500 ms / 2 giây; mã lỗi Spec §8 | Test kiểm định xanh |
| H20–H24 | Receipt, đếm PASS/FAIL, **tự đóng sau 3 FAIL liên tiếp**, checkpoint mỗi 20 request, ghi mọi Delivery để phát hiện equivocation (tự gọi `proveEquivocation`) | Test luồng phiên xanh |
| H24–H30 | Gửi `closeSession` / `closeEmpty` lên Fuji; theo dõi `SessionOpened`, cảnh báo sắp trễ `expiry + grace`; rate limit 10 req/s/phiên, 20 phiên/người mua | Phiên thật trên Fuji được đóng đúng |
| H30–H38 | Facilitator: sửa `packages/x402-bridge` → `agentpay-facilitator`: `/supported` khai `agentpay-session` trên `eip155:43113`; `/verify` kiểm chữ ký EIP-3009 + `nonce`; `/settle` gọi `openWithAuthorization`, trả `sessionId`; chống gửi trùng | Test facilitator xanh; mở phiên Fuji qua HTTP |
| H38–H46 | Đưa Verifier, Facilitator, Scorer, Keeper lên **một VM / Fly.io** (có `fly.toml` sẵn), `.env` an toàn, health check, log tập trung; script chạy toàn bộ local làm dự phòng | Cả team gọi được endpoint public |
| H46–H60 | Tích hợp E2E với D, sửa lỗi; đo độ trễ mỗi request (mục tiêu < 800 ms) | E2E Fuji xanh 3 lần liên tiếp |
| H60–H72 | Trực hạ tầng lúc quay video; quay màn "Verifier log"; slide kiến trúc | — |

**Test Verifier / Facilitator (vitest):**

| Test | Lỗ hổng |
|---|---|
| Voucher sai chữ ký / sai `seq` / vượt `cap − sessionFee` / phiên hết hạn → từ chối, không chuyển cho seller | V-ID, S4 |
| Delivery sai chữ ký (mã 1), `bodyHash` không khớp (mã 2) → chờ bản hợp lệ, hết hạn → FAIL `LATE` `bodyHash = 0` | V3 |
| Mỗi loại kiểm tra: một ca PASS, mỗi mã lỗi 10–15 một ca FAIL | Spec §5 |
| Body 2 MB → `TOO_LARGE`; schema 9 KB / `$ref` ngoài → từ chối Spec; regex ReDoS chạy RE2 không treo; kiểm tra quá 500 ms → INCONCLUSIVE 21 | V24 |
| Oracle cũ / cả 2 RPC lỗi → INCONCLUSIVE 20; RPC chính lỗi → dùng RPC phụ, vẫn PASS | V7 |
| Receipt có `receivedAt` + `evidenceHash`; kiểm định lại bằng dữ liệu đã lưu cho cùng kết quả | V-TIME |
| 3 FAIL liên tiếp → gọi `closeSession`; FAIL xen PASS không đóng | D8 |
| Request thứ 20, 40 → có checkpoint đúng `lastSeq` | D11, S5 |
| Hai Delivery khác `bodyHash` cùng `seq` → gọi `proveEquivocation` | V3 |
| Body trong DB là bản mã hóa; quá 7 ngày bị xóa; log không có body | V23 |
| Vượt 10 req/s → 429; vượt 20 phiên → từ chối | V24 |
| `CloseRequest` sai chữ ký / quá `deadline` → từ chối; đúng → `closeEmpty` hoặc `closeSession` trong 1 phút | V9 |
| Facilitator: `/settle` với tham số bị sửa → `nonce` không khớp → từ chối trước khi gửi giao dịch; gửi trùng → chỉ 1 giao dịch | V9, V21 |
| Receipt và SessionVerdict do Verifier ký được contract chấp nhận (test chéo với vector của A) | — |

---

### Người C — SDK Lead

| Giờ | Task | Xong khi |
|---|---|---|
| H0–H3 | Tạo `agentpay-core`: kiểu TS cho mọi struct; typed data EIP-712 (`Voucher`, `Delivery`, `Receipt`, `SessionVerdict`, `ScoreAttestation`, `CloseRequest`, `BySig`); hằng số; nhận ABI từ A | Mọi package import được |
| H3–H8 | Hàm băm: `specHash` (JCS RFC 8785), `bodyHash` (byte thô), `requestHash`, `nonce`, `receiptsRoot` (Merkle cặp đã sắp xếp) + **vector test chung** với A (Foundry đọc file JSON vector) | TS và Solidity cho cùng kết quả trên mọi vector |
| H8–H14 | Seller SDK: tạo 402 `agentpay-session` + `extensions.agentpay` (Spec §2); kiểm Voucher; ký Delivery; lưu Voucher, Receipt, checkpoint; tự nộp checkpoint sau `expiry` nếu phiên còn OPEN | Test seller xanh |
| H14–H22 | Buyer SDK chế độ `auto`: đọc 402, kiểm Spec trước khi trả (Spec §7.2, 6 điều), lấy attestation từ Scorer, ký EIP-3009 (`validBefore` 2 phút) + gửi facilitator, quản lý phiên, ký Voucher, kiểm Delivery + Receipt + `bodyHash`, **tự kiểm lại Spec**, đóng phiên, `cancelAuthorization` khi hủy | Chạy được luồng §6.3–6.5 trên anvil |
| H22–H28 | Khiếu nại tự động: tự kiểm thấy FAIL mà Receipt PASS, hoặc Verdict on-chain khác Receipt đã lưu → gọi `challenge` kèm cọc | Test khiếu nại xanh |
| H28–H34 | MCP server `agentpay-mcp`: tool `agentpay_fetch`, `agentpay_open_session`, `agentpay_close_session`, `agentpay_status`; khóa giữ trong tiến trình, không tool nào trả về khóa | Dùng được từ Claude Desktop |
| H34–H44 | Chế độ `approve`: khóa tạm trong bộ nhớ; trang duyệt `localhost` (HTML + viem, EIP-1193 MetaMask, tùy chọn WalletConnect) hiện tham số đã giải mã và tự tính lại `nonce`; timeout 5 phút; xóa khóa tạm khi hết phiên | Mở phiên Fuji bằng MetaMask thật |
| H44–H50 | 2 agent demo: `seller-avax-price` (có công tắc lỗi lệch 20%), `buyer-agent` (gọi 18 lần; kịch bản prompt injection đòi phiên $20 với bên bán điểm thấp) | Chạy đúng kịch bản §14.5 |
| H50–H60 | README cho dev (cài đặt 2 chế độ, mục "Cài đặt an toàn"), ví dụ code; sửa lỗi từ bug bash | Một người ngoài team làm theo README chạy được |
| H60–H72 | Quay video màn "dev tích hợp 5 dòng code" + màn MetaMask duyệt; slide phần sản phẩm | — |

**Test SDK (vitest):**

| Test | Lỗ hổng |
|---|---|
| Vector chéo TS ↔ Solidity: mọi typehash, `nonce`, `specHash`, `receiptsRoot` | V21 |
| JCS: cùng JSON khác thứ tự khóa / khoảng trắng → cùng `specHash` | — |
| Seller: Voucher sai chữ ký / ký bởi khóa khác `voucherSigner` / `seq` nhảy / `cumulative` sai / vượt mức / phiên hết hạn → từ chối | V-ID, V-TEMP, S4 |
| Seller: tự nộp checkpoint đúng sau `expiry`, không nộp trước | S10, S5 |
| Buyer: 6 điều kiểm Spec §7.2, mỗi điều một ca bị từ chối (Verifier lạ, `payTo` không khớp ERC-8004, tên miền lạ, thiếu kiểm tra tối thiểu…) | V1, V5, V15 |
| Buyer: `validBefore` = now + 2 phút; mở thất bại → gọi `cancelAuthorization` | V9 |
| Buyer: Receipt PASS cho body sai → dừng phiên, gọi `challenge` | V1 (3) |
| Buyer: `bodyHash` body nhận ≠ Receipt → dừng phiên | V4 |
| Buyer: không có Receipt sau `deliveryDeadlineSec + 5 s` → ngừng ký Voucher | — |
| Buyer: `sessionFee()` trên contract khác số đã hiển thị → từ chối ký | V26 |
| MCP: không tool nào trả về khóa / đường dẫn file khóa; lỗi không in khóa ra log | V-TOOL |
| `approve`: khóa tạm không có trên đĩa, log, kết quả tool; bị xóa khi hết phiên | V-TEMP |
| `approve`: sửa tham số trên trang → `nonce` khác → trang chặn, không gọi MetaMask; quá 5 phút → hủy | V-BLIND |

---

### Người D — Product + QA Lead

| Giờ | Task | Xong khi |
|---|---|---|
| H0–H2 | Xin faucet (§2); viết checklist §11.0 thành GitHub Issues, gắn nhãn theo người | Mỗi dòng §11.0 là 1 issue |
| H2–H10 | Scorer: nguồn Routescan (lịch sử nhận USDC của `payTo` trên mainnet), Probe (gọi 402, kiểm Spec), danh sách OFAC/lừa đảo (file tĩnh), chứng minh sở hữu ví (ký thông điệp), công thức `(k·tham_khảo + n·thật)/(k+n)`, trần 40 | Test scorer xanh |
| H10–H14 | Scorer: đọc `getSummary(agentId, [Escrow], "agentpay", "")`; trung bình theo người mua; bỏ phiên < $0,10; bỏ ví của bên bán; ký `ScoreAttestation` (hạn 1 giờ); API `GET /v1/attestation/{agentId}` | Attestation được contract trên anvil chấp nhận |
| H14–H24 | Dashboard khung: Vite + React + viem; kết nối MetaMask (ví admin); trang Luật người mua (`registerBuyer`, `tighten`, `proposeLoosen`, `cancelLoosen`, `pause`); đọc sự kiện | Đặt luật được trên anvil |
| H24–H34 | Dashboard màn demo: dòng thời gian phiên, bộ đếm PASS/FAIL thời gian thực (lấy Receipt từ Verifier), số dư hai ví, điểm uy tín + số người mua khác nhau; cảnh báo (`LoosenProposed`, chi tiêu > 50% `dailyCap`/giờ, bên bán mới) | Xem được phiên Fuji chạy thật |
| H24–H36 | **Song song:** bộ E2E trên anvil fork (tự động hóa toàn bộ 8 màn demo + các luồng phụ ở bảng dưới) | E2E anvil xanh |
| H36–H44 | E2E trên Fuji (cùng kịch bản, chờ thời gian thật); viết **dàn ý slide** + **kịch bản video** từng giây | Script E2E Fuji chạy được |
| H44–H48 | Slide bản nháp 1 (§7) | Team review |
| H48–H54 | **Bug bash** cả team (§5, mốc M5): mỗi người tấn công phần của người khác theo checklist §11.0 | Mọi issue §11.0 đóng hoặc có ghi chú rõ |
| H54–H62 | **Quay video** (§8) | Bản dựng thô đủ 3 phút |
| H62–H68 | Dựng video, phụ đề, slide bản cuối | Video + slide xong |
| H68–H72 | Tập pitch 3 lần có bấm giờ; nộp bài | Đã nộp |

**Test Scorer / Dashboard / E2E:**

| Test | Lỗ hổng |
|---|---|
| Scorer: 50 phiên từ 1 ví → tính như 1 phiếu; phiên < $0,10 bỏ; ví của bên bán bỏ | V13 |
| Scorer: điểm tham khảo không vượt 40; không chứng minh sở hữu ví → không tính nguồn đó | V14 |
| Scorer: ví trong danh sách OFAC → `flags` bit 1; `wallet` không khớp ERC-8004 → không ký | V15 |
| Scorer: attestation ký ra được contract chấp nhận; hết hạn sau 1 giờ | V-SC |
| Dashboard (Playwright, 3 ca): đặt luật; `proposeLoosen` hiện cảnh báo + nút hủy; bấm `pause` | V-ADM |
| **E2E 1** — luồng demo chính: đăng ký luật → mở phiên $1 (chế độ Duyệt, MetaMask giả lập) → 15 PASS → lỗi → 3 FAIL → tự đóng → finalize → số dư + feedback đúng | Demo §14.5 |
| **E2E 2** — prompt injection chế độ Tự động: mở phiên $20 → `OverPerSession`; bên bán điểm thấp → `BadScore` | V-PROMPT |
| **E2E 3** — Verifier tắt giữa phiên → bên bán nộp checkpoint sau `expiry` → nhận đúng tiền | S5 |
| **E2E 4** — không ai đóng → `refund` sau `expiry + grace` | §6.6 |
| **E2E 5** — Verifier giả ký PASS sai → Buyer SDK khiếu nại → Arbiter `resolveChallenge` sửa kết quả | V1 |
| **E2E 6** — Arbiter không xử lý → `expireChallenge` | S12 |
| **E2E 7** — seller equivocation → `proveEquivocation` → hoàn đủ, feedback −100 | V3 |
| **E2E 8** — `revokeVerifier` giữa phiên → không mở phiên mới, phiên cũ `refund` | V1 |
| **E2E 9** — mở phiên rồi bỏ đi trước request đầu → `closeEmpty` | V9 |
| **E2E 10** — admin `pause` từ dashboard → agent không mở được phiên | §6.10 |

---

## 5. Mốc tích hợp (cả team dừng việc riêng 30 phút)

| Mốc | Giờ | Phải chạy được | Nếu trễ |
|---|---|---|---|
| **M0** | H3 | `agentpay-core` có ABI + typed data + API; CI chạy | A + C gỡ, B và D tiếp tục với mock |
| **M1** | H10 | Contract mở phiên trên anvil; SDK ký được EIP-3009 + Voucher; Verifier relay với seller giả | Ưu tiên `openWithAuthorization` + Voucher |
| **M2** | H24 | **Luồng §6.3–6.5 chạy trọn trên anvil**: mở → 18 request → tự đóng → finalize; toàn bộ test contract xanh | Cả team dồn vào luồng chính tới khi chạy |
| **M3** | H36 | Contract trên Fuji; luồng chính chạy trên Fuji qua facilitator + Verifier public; dashboard thấy phiên | B + A dồn vào hạ tầng |
| **M4** | H48 | Đủ tính năng: chế độ Duyệt, khiếu nại, equivocation, checkpoint, keeper, scorer thật; E2E anvil 10/10 xanh | Đây là **feature freeze**: sau H48 chỉ sửa lỗi, không thêm tính năng |
| **M5** | H54 | Bug bash xong; E2E Fuji xanh 3 lần liên tiếp; tag `v0.1.0-demo` | Hoãn quay video tối đa 2 giờ |
| **M6** | H66 | Video + slide xong | Dùng video bản thô |

Họp đứng 10 phút mỗi 6 giờ (H6, H12, H18, …): mỗi người nói đã xong gì, đang kẹt gì, cần ai.

---

## 6. Ca ngủ (để vẫn có người thức suốt 72 giờ)

| | Đêm 1 | Đêm 2 | Đêm 3 |
|---|---|---|---|
| A | H18–H22 | H42–H46 | H64–H67 |
| B | H20–H24 | H44–H48 | H66–H69 |
| C | H22–H26 | H40–H44 | H64–H67 |
| D | H16–H20 | H38–H42 | H62–H65 |

Không ai ngủ trùng mốc tích hợp của mình. Trước khi ngủ: push code, ghi vào issue đang làm tới đâu.

---

## 7. Slide pitching (D chủ trì, ai cũng góp, bắt đầu H36)

| # | Slide | Ai chuẩn bị nội dung |
|---|---|---|
| 1 | Tên + một câu: "Không đạt thì không trả, cho AI agent" | D |
| 2 | Vấn đề: x402 trả trước không đòi lại được; ký quỹ từng lệnh tốn $0,03 gas > giá request | D |
| 3 | Giải pháp: 3 module (hạn mức cho EOA 2 chế độ, ký quỹ theo phiên, uy tín ERC-8004) | C |
| 4 | Demo (video hoặc live) | Cả team |
| 5 | Kiến trúc: 1 contract + Verifier + Facilitator + Scorer; chữ ký Voucher/Receipt/SessionVerdict | B |
| 6 | Kinh tế: 18 request kiểu cũ ≈ 18 × 503k gas, theo phiên ≈ 500k; mô hình phí | A |
| 7 | An toàn: bảng lỗ hổng chính đã chặn + số test + coverage; nói thẳng giới hạn (§10 SystemDesign) | A |
| 8 | Khác biệt: so với x402 `exact`, `batch-settlement`, PayCrow | D |
| 9 | Thị trường + mô hình kinh doanh (D27–D29) | D |
| 10 | Lộ trình (Phụ lục B) + team | Cả team |
| Phụ | Q&A chuẩn bị sẵn: "agent gọi thẳng `transfer`?", "nhóm làm Verifier thì có tập trung không?", "Verifier sập thì sao?", "sao không dùng L1 riêng?" | Mỗi người 1–2 câu |

---

## 8. Video demo (3 phút, quay H54–H62)

- **Kịch bản:** theo đúng 8 màn ở SystemDesign §14.5, mỗi màn có lời thoại viết sẵn (D viết ở H36–H44).
- **Chuẩn bị:** ví đã `registerBuyer`, bên bán đã đăng ký ERC-8004, Verifier đã `addVerifier`, đủ USDC/AVAX Fuji; `challengeWindow` = 30 giây; dashboard mở sẵn; tab Snowtrace mở sẵn.
- **Cách quay:** OBS, 1080p, quay màn hình + thu tiếng riêng. Mỗi màn quay **ít nhất 2 bản**. Quay màn MetaMask duyệt cận cảnh.
- **Dự phòng:** nếu Fuji chập chờn, quay lại đúng kịch bản trên **anvil fork** (cùng code), ghi rõ trên video là "chạy trên fork Avalanche". Ưu tiên bản Fuji.
- **Dựng:** cắt ghép, phụ đề tiếng Việt + tiếng Anh, chèn chú thích số giao dịch on-chain ở màn 3 và 5.

---

## 9. Quy trình làm việc chung

- **Nhánh:** mỗi người một nhánh `feat/<vai>-<việc>`; PR vào `build`; A review PR đụng contract, chữ ký hoặc tiền; người còn lại review chéo.
- **CI (`.github/workflows/ci.yml`):** `forge build`, `forge test`, `forge coverage` (báo cáo), `pnpm install`, `pnpm -r build`, `pnpm -r test`, lint. CI đỏ không merge.
- **Bí mật:** khóa nằm trong `.env` (có trong `.gitignore`), chia sẻ qua trình quản lý mật khẩu; CI chỉ dùng khóa test của anvil.
- **Issue:** mỗi dòng §11.0 là 1 issue; đóng issue phải dẫn link test.
- **Giữ ghi nguồn PayCrow:** không xóa `LICENSE`, thêm mục "Dựa trên PayCrow (MIT)" trong README (D36).
- **Cuối mỗi mốc:** tag (`m2`, `m3`, …) để có điểm quay lại nếu bản sau hỏng.

---

## 10. Rủi ro của chính kế hoạch

| Rủi ro | Dấu hiệu sớm | Xử lý |
|---|---|---|
| Faucet USDC/AVAX giới hạn | Không đủ tiền thử ở H24 | Xin từ H0 và mỗi ngày; dùng anvil cho mọi test trừ E2E Fuji |
| Lệch EIP-712 giữa TS và Solidity | Chữ ký bị contract từ chối | Vector test chung từ H8; ai đổi struct phải chạy lại cả hai |
| Contract phải deploy lại sau H36 | Lỗi phát hiện ở bug bash | Script deploy + cấu hình một lệnh; địa chỉ đọc từ `agentpay-core/addresses.ts` |
| Fuji / RPC chập chờn lúc quay | Giao dịch treo > 30 giây | RPC dự phòng; quay nhiều bản; dự phòng anvil fork |
| Mệt, code sai ngày 3 | Nhiều bug mới sau H48 | Ca ngủ §6; feature freeze ở H48; mọi sửa lỗi sau H48 phải có test |
| Một người kẹt quá lâu | Task trễ > 3 giờ so với bảng | Báo ở họp đứng; A điều người hỗ trợ ngay |
