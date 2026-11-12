# AgentPay — System Design v0.2

> Bản nháp 2026-11-11. MVP trên **Avalanche Fuji**, hạn **30/11/2026** (BK Fintech Hackday S15).
> Tài liệu liên quan: `AgentPay_TomTat.docx` (ý tưởng), `AgentPay_ThietKe.md` (điểm khởi đầu, nguyên tắc kiểm định), `AgentPay_VerificationSpec.md` (định dạng spec).
> **[cần xác minh]** = giả định chưa kiểm tra, phải xác nhận trước khi code.
> **[QUYẾT ĐỊNH]** = điểm thiết kế mới so với các file trước, nhóm cần đồng ý.
> **Cập nhật 2026-11-12 (v0.2):** chuyển sang **ký quỹ theo phiên**. Toàn bộ tài liệu đã viết lại theo mô hình này; thiết kế chi tiết của phiên ở §14, các quyết định đã chốt ở §11.0, kết quả tra cứu kỹ thuật ở §11.1.
> Spec đi kèm: `AgentPay_VerificationSpec.md` v0.2.

## Mục lục

1. Mục tiêu và phạm vi
2. Thuật ngữ
3. Kiến trúc tổng thể
4. Thành phần chi tiết
5. Luồng hoạt động
6. Máy trạng thái của ký quỹ
7. Mô hình dữ liệu
8. Kinh tế: phí, gas, tiền cọc
9. Mô hình tin cậy
10. Lỗ hổng và rủi ro
11. Câu hỏi bỏ ngỏ
12. Phạm vi MVP và kế hoạch
13. Tái sử dụng từ PayCrow
14. Kiến trúc v0.2: Ký quỹ theo phiên

---

## 1. Mục tiêu và phạm vi

### 1.1 Mục tiêu

| # | Mục tiêu | Đo bằng |
|---|---|---|
| G1 | Agent chỉ tiêu tiền trong luật chủ agent đặt | Không phiên nào vượt hạn mức hoặc mở với bên bán bị cấm |
| G2 | Không đạt thì không trả, kể cả request vài cent | Request FAIL không được tính tiền; phần chưa dùng của phiên về người mua, không cần người can thiệp |
| G3 | Bên bán được bảo vệ | Tiền của phiên đã khóa thì người mua không tự rút được; request PASS → tiền về bên bán |
| G4 | Uy tín phản ánh giao dịch có tiền thật | Mỗi feedback uy tín gắn với một sessionId trên chain |
| G5 | Tương thích x402 | Dùng định dạng x402 v2 (402, `PAYMENT-SIGNATURE`, `extensions`); mô hình phiên bám theo scheme `batch-settlement` của x402 |

### 1.2 Không làm (non-goals) trong MVP

- Không giữ tiền thay người dùng ngoài hợp đồng (non-custodial).
- Không kiểm định chất lượng chủ quan (bản dịch, tóm tắt).
- Không validator phi tập trung, không TEE.
- Không mainnet, không tiền thật.
- Không đụng tới VND hay fiat.

---

## 2. Thuật ngữ

| Từ | Nghĩa |
|---|---|
| **Người mua (buyer)** | Agent trả tiền. Có thể là ví EOA thường hoặc Policy Wallet |
| **Chủ agent (owner)** | Người sở hữu Policy Wallet, đặt luật chi tiêu |
| **Session key** | Khóa riêng giao cho agent, chỉ được làm những gì Policy Wallet cho phép |
| **Bên bán (seller)** | Dịch vụ thu tiền qua x402, có danh tính ERC-8004 |
| **Escrow** | Hợp đồng ký quỹ theo phiên `AgentPaySessionEscrow` |
| **Phiên (session)** | Người mua khóa `cap` USDC cho một bên bán + một Verifier + một Spec, dùng cho nhiều request tới khi đóng |
| **Voucher** | Chữ ký off-chain của người mua cho mỗi request, ghi tổng tiền cộng dồn |
| **Receipt** | Kết quả PASS/FAIL có chữ ký của Verifier cho từng request (off-chain) |
| **Verifier** | Dịch vụ kiểm định, ký kết quả (Verdict) |
| **Spec** | `verificationSpec`: bộ luật kiểm định của một lệnh |
| **SessionVerdict** | Kết quả tổng của cả phiên do Verifier ký, nộp lên chain khi đóng phiên |
| **Facilitator** | Server x402 gửi chữ ký thanh toán lên chain và trả gas |
| **Keeper** | Bot gọi `finalize()` / `refund()` của phiên khi tới hạn |
| **Scorer** | Dịch vụ tính điểm uy tín (điểm thật + điểm tham khảo) |
| **Float** | Số tiền nhỏ Policy Wallet nạp sẵn cho session key để trả thẳng (đường D, **sau MVP**) |

---

## 3. Kiến trúc tổng thể

```
                         ┌──────────────────────── OFF-CHAIN ────────────────────────┐
                         │                                                            │
  ┌──────────────┐       │   ┌────────────┐   ┌────────────┐   ┌──────────────────┐  │
  │ Agent người  │──402──┼──►│ Seller SDK │   │ Facilitator│   │ Verifier service │  │
  │ mua          │◄──────┼───│ (bên bán)  │──►│ (x402-rs)  │   │ + kho body       │  │
  │ + Buyer SDK  │       │   └────────────┘   └─────┬──────┘   └────────┬─────────┘  │
  │ / MCP server │───────┼──────────────────────────┼───────────────────►│            │
  └──────┬───────┘       │   ┌────────────┐   ┌─────┴──────┐   ┌────────┴─────────┐  │
         │               │   │ Dashboard  │   │ Keeper bot │   │ Scorer + Probe   │  │
  ┌──────┴───────┐       │   │ (chủ agent)│   │            │   │ (đọc mainnet)    │  │
  │ Chủ agent    │───────┼──►│            │   │            │   │                  │  │
  └──────────────┘       │   └─────┬──────┘   └─────┬──────┘   └────────┬─────────┘  │
                         └─────────┼────────────────┼───────────────────┼────────────┘
                                   ▼                ▼                   ▼
  ┌──────────────────────────────── ON-CHAIN (Avalanche Fuji) ─────────────────────────┐
  │  PolicyWalletFactory ─► PolicyWallet ──┐                                            │
  │                                        ├─► AgentPaySession─► ERC-8004 Reputation   │
  │  USDC (Circle) ◄───────────────────────┘        │             ERC-8004 Identity     │
  │                                     Escrow ─┴─ VerifierRegistry (bản 8004 có sẵn)  │
  └─────────────────────────────────────────────────────────────────────────────────────┘
        Đọc thêm (chỉ đọc): Avalanche mainnet + Base mainnet (lịch sử USDC), Chainlink
```

### 3.1 Hai đường mở phiên

| Đường | Người mua | Cơ chế | Bảo vệ |
|---|---|---|---|
| **A: EOA qua facilitator** (đường chính) | Ví EOA thường | Người mua ký **một** EIP-3009 `receiveWithAuthorization` cho `cap` → facilitator gọi `openWithAuthorization` | Luật người mua trong contract + kiểm định từng request |
| **B: Policy Wallet** (gói Secure) | Policy Wallet | Session key gọi `PolicyWallet.openSession()` → `Escrow.openFromWallet` | Luật ví + kiểm định từng request |

Sau khi phiên mở, mọi request ở cả hai đường đều giống nhau: người mua ký **Voucher off-chain**, không có giao dịch on-chain nào cho tới khi đóng phiên (§14).

**Đường D (trả thẳng bằng float, không ký quỹ) không làm trong MVP** (D2). Người mua chỉ cần vài request thì SDK gợi ý trả bằng scheme `exact` thông thường, không qua AgentPay.

**Vì sao Policy Wallet không ký EIP-3009 mà tự gọi contract (đường B):**
USDC trên Fuji và mainnet (FiatTokenV2_2) **có** bản hàm nhận `bytes signature` (ERC-1271), đã xác minh on-chain (Q2). Nhưng `isValidSignature` là hàm `view`, **không ghi lại được số tiền đã tiêu**: agent có thể ký nhiều chữ ký cùng lúc, mỗi chữ ký đều hợp lệ, tổng cộng vượt hạn mức (V17). Ngoài ra facilitator x402 thông thường chỉ gọi bản `v, r, s`. → Policy Wallet **tự gọi contract**, kiểm luật và ghi số đã tiêu trong cùng một giao dịch.

**[ĐÃ CHỐT 2026-11-12] Giữ EOA (đường A) là đường chính.** Lý do: phần lớn agent hiện dùng ví EOA, và Policy Wallet của AgentPay chưa ai dùng. Bắt buộc dùng Policy Wallet sẽ chặn đường tiếp cận người dùng. Vì vậy chia thành 2 gói:

| Gói | Ví | Có gì | Chống được |
|---|---|---|---|
| **AgentPay Basic** (mặc định) | EOA sẵn có, không phải đổi ví | Ký quỹ theo phiên + kiểm định + uy tín. Hạn mức kiểm ở SDK/MCP (mềm), cộng thêm **luật người mua đăng ký trong Escrow** (cứng, nhưng chỉ áp cho lệnh đi qua AgentPay) | Bên bán xấu; agent bị lừa (prompt injection) **khi agent trả qua SDK** |
| **AgentPay Secure** (tự chọn nâng cấp) | Policy Wallet | Basic + luật chi tiêu nằm trong contract giữ tiền | Thêm: **lộ khóa của agent** (kẻ gian không rút được quá hạn mức) |

Giới hạn cần nói rõ với gói Basic: ai giữ private key của EOA thì vẫn chuyển USDC thẳng đi nơi khác được, không qua AgentPay. Luật của gói Basic **chống agent bị lừa, không chống bị mất khóa**. Đây cũng là lý do nên mời người dùng nâng lên gói Secure.

**Luật người mua trong Escrow (cho EOA):** EOA gọi `registerBuyer({admin, maxPerEscrow, dailyCap, minScore})` một lần (§4.10). Khi facilitator gọi `openWithAuthorization`, Escrow kiểm luật của `from` với **`cap` của phiên** trong cùng giao dịch (token bucket 24 giờ). EOA chưa đặt luật thì dùng luật mặc định của contract (chỉ giới hạn `cap` ≤ $20).

---

## 4. Thành phần chi tiết

### 4.1 `AgentPaySessionEscrow` (on-chain)

**Trách nhiệm:** giữ USDC của phiên, ràng buộc phiên với Spec và Verifier, kiểm luật người mua, nhận SessionVerdict, khoảng chờ khiếu nại, chia tiền, ghi uy tín, quản lý VerifierRegistry.

**Hàm chính** (chi tiết điều kiện ở §14.3)

| Hàm | Ai gọi | Làm gì |
|---|---|---|
| `registerBuyer`, `tighten`, `proposeLoosen`/`applyLoosen`, `pause` (của người mua) | EOA / admin của người mua | Luật chi tiêu cho EOA (§4.10) |
| `openWithAuthorization(params, salt, auth, scoreAtt)` | Facilitator (đường A) | Tính lại `nonce = keccak256(params, salt)`; Verifier phải ACTIVE; kiểm luật người mua với `cap`; `USDC.receiveWithAuthorization(cap)`; phiên OPEN |
| `openFromWallet(params)` | Policy Wallet (đường B) | `transferFrom(cap)`; phiên OPEN, `buyer = wallet` |
| `closeSession(sessionId, voucher, buyerSig, verdict, verifierSig)` | Bất kỳ ai (thường là Verifier) | Kiểm hai chữ ký; `verdict.lastSeq == voucher.seq`; `passedAmount ≤ cumulativeAmount ≤ cap`; Verifier chưa bị thu hồi; `now ≤ expiry + VERDICT_GRACE` → CLOSING |
| `closeEmpty(sessionId, verdict, sig)` | Bất kỳ ai | Phiên không có request nào → hoàn toàn bộ, không đổi uy tín |
| `challenge(sessionId, reasonCode)` + bond | Người mua hoặc bên bán | Trong khoảng chờ → CHALLENGED |
| `proveEquivocation(sessionId, seq, delivA, sigA, delivB, sigB)` | Bất kỳ ai | Hai Delivery hợp lệ của bên bán cho cùng `(sessionId, seq)` nhưng khác `bodyHash` → hoàn người mua toàn bộ, bên bán bị trừ uy tín nặng (V3) |
| `resolveChallenge(sessionId, passedAmount)` | Arbiter (MVP: nhóm) | Phân xử, xử lý tiền cọc |
| `finalize(sessionId)` | Bất kỳ ai | Hết khoảng chờ → chuyển thẳng `passedAmount − 0,5%` cho bên bán, `cap − passedAmount − sessionFee` cho người mua (lỗi chuyển thì ghi `withdrawable`); ghi 1 feedback ERC-8004 → SETTLED |
| `refund(sessionId)` | Bất kỳ ai | Quá `expiry + VERDICT_GRACE` mà chưa đóng → hoàn 100% `cap`, **không đổi uy tín** |
| `withdraw()` | Người nhận | Chỉ dùng khi chuyển thẳng bị lỗi (ví dụ ví bị blacklist) |
| `addVerifier`, `revokeVerifier`, `pause` (toàn hệ thống) | Admin / guardian | VerifierRegistry (§14.3) |

**Ràng buộc**
- `cap` mỗi phiên: **$0,50 – $20** (D6). `expiry`: mặc định 1 giờ, tối đa 24 giờ (D7).
- **Trần tổng tiền đang chờ cho mỗi Verifier** (`maxInFlightPerVerifier`, $1.000 trên testnet, D12), giới hạn thiệt hại nếu khóa Verifier bị lộ (V1).
- `verifier` được chốt **theo từng phiên** lúc mở. Admin đổi Verifier mặc định cũng không ảnh hưởng phiên cũ (V26).
- Phí: `sessionFee` (người mua trả, $0,03–0,05) + 0,5% `passedAmount` (bên bán trả) (D13–D14). Phiên bị `refund` thì hoàn 100%, không thu phí.
- Biên dịch với `evm_version = "cancun"` (C-Chain có EIP-1153, chưa có EIP-7702 hay opcode của Osaka, Q3). Dùng được `ReentrancyGuardTransient`.

**Sự kiện:** `SessionOpened`, `SessionClosed`, `Challenged`, `EquivocationProven`, `Resolved`, `Settled`, `Refunded`, `VerifierAdded`, `VerifierRevoked`, `BuyerSpend`.

### 4.2 `PolicyWallet` + `PolicyWalletFactory` (on-chain)

**Trạng thái**
```
owner                     // chủ agent, toàn quyền
paused                    // nút dừng khẩn cấp
sessionKeys[key] = { active, perTxLimit, dailyLimit, spentInWindow, windowStart, floatCap }
policy = {
  mode: STRICT | SCORE | OPEN,
  allowlist: mapping(agentId => bool),
  minScore,               // điểm tối thiểu của bên bán
  trustedVerifiers, trustedEscrows,
  scoreSigner             // khóa của Scorer (xem 4.5)
}
```

**Hàm**

| Hàm | Ai gọi | Kiểm tra |
|---|---|---|
| `openSession(params, scoreAttestation)` | Session key | Chưa bị dừng; key còn hiệu lực; `cap ≤ perTxLimit`; `spent + cap ≤ dailyLimit` (cửa sổ trượt 24 giờ); luật của mode; verifier và escrow nằm trong danh sách tin; score attestation hợp lệ, còn hạn và ≥ `minScore` → gọi `Escrow.openFromWallet` |
| `topUpFloat(key)` | Session key hoặc owner | **Sau MVP** (đường D). Nạp cho session key tới `floatCap`, tính vào `dailyLimit` |
| `pause()` / `unpause()` | Owner (pause có thể cho thêm một "guardian") | — |
| `revokeKey(key)` | Owner | — |
| `setPolicy(...)` | Owner | — |
| `withdraw(to, amount)` | Owner | — |

**Lưu ý:** session key ký Voucher cho phiên đang mở, nên khi lộ session key, kẻ gian chỉ tiêu được trong các phiên đang mở (và chỉ trả cho đúng bên bán của phiên đó) cộng với số còn được phép mở phiên mới trước khi owner bấm dừng (V16). Sau MVP có float thì cộng thêm `floatCap`, vì float đã nạp không thu hồi được.

### 4.3 Facilitator (off-chain, sửa `packages/x402-bridge` của PayCrow)

- Chốt theo D3: sửa facilitator TypeScript của PayCrow. Facilitator công khai trên Avalanche (Ultravioleta, PayAI, thirdweb) chỉ hỗ trợ scheme `exact`, Coinbase CDP không hỗ trợ Avalanche, x402-rs chỉ có `exact` (Q6) → phải tự chạy.
- Endpoint chuẩn x402 v2: `/verify`, `/settle`, `/supported` (khai `agentpay-session` trên `eip155:43113`).
- `/settle` khi mở phiên đường A: gọi `Escrow.openWithAuthorization`, trả về `sessionId`. Facilitator trả gas.
- Voucher của từng request **không đi qua facilitator**: Seller SDK và Verifier tự kiểm (§4.4, §4.6).
- Đường B: không gửi giao dịch; chỉ kiểm phiên đang OPEN với đúng tham số.
- EIP-712 domain của USDC: `{name: "USD Coin", version: "2"}` (không phải "USDC", Q1). Fuji USDC `0x5425890298aed601595a70AB815c96711a31Bc65` phải khai báo tay vì SDK x402 không có sẵn cho Fuji.
- Mở phiên phải xảy ra **trước** request đầu tiên, khác x402 thường (thường là làm việc xong mới settle).
- Mức tin cậy: **không lấy được tiền** (vì nonce đã ràng buộc tham số và `receiveWithAuthorization` bắt người gọi phải là Escrow), nhưng có thể **từ chối hoặc trì hoãn** mở phiên (V9).

### 4.4 Verifier service (off-chain)

- **Relay** (D18): `POST /v1/sessions/{sessionId}/requests` nhận request + Voucher của người mua, chuyển cho bên bán, nhận body + Delivery, kiểm định, trả về body + **Receipt** cho người mua và Receipt cho bên bán. Vì đứng giữa nên Verifier luôn có Voucher mới nhất và thấy mọi bản Delivery (xem V4 về riêng tư).
- Quy trình mỗi request: kiểm Voucher (đúng người mua, seq, cộng dồn ≤ cap), kiểm chữ ký Delivery, kiểm `deliveryDeadlineSec` (tính từ lúc nhận Voucher), chạy các kiểm tra trong Spec, ký Receipt.
- Bên bán không giao trong hạn → Receipt **FAIL, mã `LATE`, `bodyHash = 0`**, request đó không tính tiền.
- **3 FAIL liên tiếp** (D8), người mua báo dừng, hết `cap` hoặc hết `expiry` → ký SessionVerdict, gọi `closeSession` (Verifier trả gas).
- **Bắt buộc đóng mọi phiên trước `expiry + VERDICT_GRACE`** (10 phút, D10). Phải theo dõi mọi sự kiện `SessionOpened` và có cảnh báo khi sắp trễ hạn.
- **Checkpoint:** ký SessionVerdict tạm mỗi 20 request (D11) và gửi cho bên bán, để bên bán tự đóng phiên được nếu Verifier sập (S5).
- **Ghi lại mọi bản Delivery nhận được.** Hai bản hợp lệ cho cùng `(sessionId, seq)` mà khác bodyHash → tự gọi `proveEquivocation`.
- Lưu body tới khi phiên kết thúc, cộng thêm **7 ngày** (D19) để phục vụ khiếu nại, sau đó xóa (V23).
- Khóa ký: MVP lưu trong biến môi trường hoặc file; đúng ra nên dùng KMS. Đổi khóa và thu hồi khóa qua VerifierRegistry (§14.3). Ghi log mọi chữ ký để phát hiện chữ ký lạ (khóa bị dùng ngoài server).
- **Cảnh báo bất thường:** tỉ lệ PASS của một bên bán tăng vọt, bên bán mới nhận tiền dồn dập, có `closeSession` mà Verifier không gửi → báo cho nhóm để `revokeVerifier`.
- Giới hạn tài nguyên: `maxBytes`, thời gian chạy tối đa mỗi kiểm tra, cấm `pattern` regex trong schema hoặc chỉ dùng engine RE2 (V24).
- Oracle: đọc Chainlink AVAX/USD **trên mainnet** `0x0A77230d17318075983913bC2145DB16C7366156` (D22, V7). Giới hạn độ cũ để cấu hình được (heartbeat chưa xác minh, Q5).

### 4.5 Reputation: ERC-8004 + Scorer

**On-chain: dùng ERC-8004 v2.0.0 có sẵn** (Q4, đã kiểm on-chain), không tự triển khai:

| Registry | Fuji (43113) | Avalanche mainnet (43114) |
|---|---|---|
| Identity | `0x8004A818BFB912233c491871b3d84c89A494BD9e` | `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` |
| Reputation | `0x8004B663056A597Dffe9eCcC1965A193B7388713` | `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63` |

- Escrow gọi `giveFeedback(agentId, int128 value, uint8 valueDecimals, string tag1, string tag2, string endpoint, string feedbackURI, bytes32 feedbackHash)`. **Không cần `feedbackAuth`** của bên bán; client được ghi là địa chỉ Escrow (`msg.sender`).
- **Một feedback mỗi phiên** (D23): `value` = tỉ lệ PASS 0–100 (`valueDecimals = 0`, cố định), `tag1 = "agentpay"`, `tag2 = "session"`, `feedbackHash = keccak256(sessionId, receiptsRoot)`. Trọng số theo `log(passedAmount)` tính ở Scorer.
- FAIL ≥ 50% số request → thêm feedback âm nặng (D24). Chứng minh được equivocation → feedback `value = -100`, `tag2 = "equivocation"`.
- Phiên `refund` (không ai đóng) hoặc không có request → **không ghi feedback**. Request INCONCLUSIVE không tính vào tỉ lệ.
- Đọc điểm: `getSummary(agentId, [địa chỉ Escrow], "agentpay", "")`. Registry **bắt buộc** truyền danh sách client, nên chỉ đếm feedback do Escrow ghi, không bị feedback giả từ ví khác làm nhiễu.

**Off-chain, Scorer:**
- Tính `score = (k·tham_khảo + n·thật) / (k + n)`, trần tham khảo 40, k = 5–10 (`AgentPay_ThietKe.md` A2).
- Nguồn tham khảo MVP: lịch sử nhận USDC của `payTo` trên mainnet (qua **Routescan**, không cần key; Glacier dự phòng; Etherscan V2 không có Avalanche ở gói miễn phí, Q8); kết quả Probe; danh sách OFAC và ví lừa đảo.
- **Ký score attestation** theo EIP-712: `{agentId, score, flags, validUntil}`, hạn khoảng 1 giờ. Escrow (đường A) và Policy Wallet (đường B) xác minh chữ ký này on-chain khi mở phiên.
- **Probe:** gọi thử endpoint của bên bán theo chu kỳ, kiểm 402 có hợp lệ không, spec có hợp lệ không; thỉnh thoảng mua thử.

### 4.6 Seller SDK (middleware cho bên bán)

- Tạo phản hồi 402 scheme `agentpay-session` có `extensions.agentpay` (thông số phiên + Spec, Spec §2).
- Mở phiên: chuyển chữ ký EIP-3009 cho facilitator `/settle` (đường A), hoặc tự kiểm phiên OPEN trên chain (đường B). Đọc thông số phiên một lần rồi lưu lại.
- **Mỗi request: kiểm Voucher** trước khi làm việc: đúng chữ ký người mua của phiên, `seq` tăng đúng 1, `cumulativeAmount = seq × giá` và ≤ `cap`, phiên chưa hết hạn. Không đạt → từ chối. **Đây là phần thêm việc nhiều nhất** so với PayCrow.
- Làm việc, trả body kèm chữ ký **Delivery** `(sessionId, seq, requestHash, bodyHash, specHash)`.
- Lưu Voucher mới nhất, Receipt và checkpoint SessionVerdict; tự gọi `closeSession` được nếu Verifier không đóng.

### 4.7 Buyer SDK / MCP server

- Đọc 402; dùng phiên đang mở với bên bán đó nếu còn, không thì mở phiên mới (chọn `cap`, `expiry`). Chọn đường A (EOA) hoặc B (Policy Wallet) theo cấu hình.
- **Kiểm spec trước khi trả** (Spec §7.2): phiên bản, loại kiểm tra, verifier, escrow, ERC-8004 khớp `payTo` và tên miền, spec tối thiểu.
- Mỗi request: ký **Voucher** (cộng dồn), gửi qua Verifier. Nhận body + Receipt: kiểm chữ ký Delivery và Receipt, lưu lại làm bằng chứng.
- Đóng phiên khi xong việc (báo cho Verifier), không để tiền bị khóa tới hết `expiry`.
- **Chỉ mở phiên với Verifier ACTIVE trong VerifierRegistry.** Từ chối thông báo 402 ghi Verifier lạ, kể cả khi contract cũng sẽ chặn (V1).
- **Tự kiểm lại:** chạy lại các kiểm tra của Spec trên body nhận được (đủ dữ liệu vì có body + Spec). Kết quả của mình khác Receipt/Verdict (mình thấy FAIL, Verifier ghi PASS) → dừng phiên, lưu bằng chứng và khiếu nại trong khoảng chờ (V1).
- Theo dõi SessionVerdict trên chain, đối chiếu với các Receipt đã lưu, tự khiếu nại theo luật cấu hình.
- Cung cấp MCP tools cho Claude và AgentKit (giữ được ưu điểm của PayCrow).

### 4.8 Keeper bot

- Theo dõi sự kiện, gọi `finalize(sessionId)` khi hết khoảng chờ, `refund(sessionId)` khi quá `expiry + VERDICT_GRACE`.
- Ai cũng gọi được, nên nếu Keeper chết thì bên bán (muốn nhận tiền) hoặc người mua (muốn hoàn tiền) vẫn tự gọi được.

### 4.9 Dashboard

- Chủ agent: đặt luật, xem chi tiêu, tạo và thu hồi session key, **nút dừng khẩn cấp**, cảnh báo.
- Màn demo: dòng thời gian của phiên, bộ đếm PASS/FAIL theo từng request, số dư hai bên, điểm uy tín thay đổi theo thời gian thực.

### 4.10 Hạn mức cho EOA (gói Basic)

**Hai lớp kiểm tra:**

| Lớp | Ở đâu | Kiểm gì | Bắt buộc được không |
|---|---|---|---|
| 1. Mềm | Buyer SDK / MCP, **trước khi ký** | Mọi luật, kể cả với tiền không qua AgentPay | Không: agent không dùng SDK là bỏ qua được |
| 2. Cứng | `AgentPaySessionEscrow.openWithAuthorization`, **trong cùng giao dịch** | Luật của `from`, áp lên `cap` của phiên | Có, nhưng chỉ cho tiền đi qua AgentPay |

`from` không giả được: USDC chỉ chấp nhận chữ ký EIP-3009 của chính `from`, và Escrow đọc luật của đúng `from` đó.

**Ai được đặt luật.** Không cho chính khóa của agent sửa luật, nếu không agent bị lừa (prompt injection) sẽ tự nới hạn mức.
- Lúc cài đặt, script (không phải agent) dùng khóa EOA gọi `registerBuyer(admin, policy)` một lần. `admin` là ví riêng của chủ agent (MetaMask).
- Sau đó **chỉ `admin`** sửa được luật, đổi được `admin`, bấm dừng. Admin có thể ký EIP-712 cho dashboard gửi lên, nên không cần có AVAX.
- **Siết thì có hiệu lực ngay; nới thì chờ 24 giờ** (timelock). Nếu khóa admin bị lộ, chủ agent vẫn còn thời gian phát hiện.

**Hạn mức theo ngày dùng "token bucket":** hạn mức hồi lại đều theo thời gian (`dailyCap / 24 giờ`). Chỉ cần 2 biến lưu trữ, và không bị lỗi ranh giới ngày (V18).

```solidity
struct BuyerPolicy {
    address admin;
    uint128 maxPerEscrow;
    uint128 dailyCap;
    uint16  minScore;          // 0 = không kiểm
    bool    paused;
    bool    sellerAllowlistOn;
}
struct Bucket { uint128 available; uint64 lastUpdate; }
struct PendingLoosen { BuyerPolicy p; uint64 effectiveAt; }

mapping(address => BuyerPolicy) public buyerPolicy;
mapping(address => Bucket)      public bucket;
mapping(address => PendingLoosen) public pending;
mapping(address => mapping(uint256 => bool)) public sellerAllowed; // buyer => agentId

function _checkAndConsume(address buyer, uint128 amount, uint256 sellerAgentId,
                          ScoreAttestation calldata att) internal {
    BuyerPolicy memory p = buyerPolicy[buyer];
    if (p.admin == address(0)) {                 // chưa đăng ký → luật mặc định
        if (amount > DEFAULT_MAX_PER_ESCROW) revert OverPerEscrow();
        return;
    }
    if (p.paused) revert BuyerPaused();
    if (amount > p.maxPerEscrow) revert OverPerEscrow();
    if (p.sellerAllowlistOn && !sellerAllowed[buyer][sellerAgentId]) revert SellerNotAllowed();
    if (p.minScore > 0) _verifyScore(att, sellerAgentId, p.minScore); // chữ ký Scorer, còn hạn, đúng agentId

    Bucket storage b = bucket[buyer];
    uint256 refill = uint256(p.dailyCap) * (block.timestamp - b.lastUpdate) / 1 days;
    uint256 avail  = _min(p.dailyCap, b.available + refill);
    if (amount > avail) revert OverDailyCap();
    b.available  = uint128(avail - amount);
    b.lastUpdate = uint64(block.timestamp);
    emit BuyerSpend(buyer, amount, b.available);
}
```

**Hàm quản lý:** `registerBuyer` (gọi một lần, `msg.sender` = EOA), `tighten(policy)` (admin, có hiệu lực ngay, kẹp `available` xuống), `proposeLoosen(policy)` + `applyLoosen()` (sau 24 giờ), `pause()` / `unpause()`, `setSellerAllowed`, `setAdmin`. Hàm nào cũng có bản `...BySig` (EIP-712).

**Quyết định nhỏ:**
- Phần tiền hoàn của phiên có trả lại hạn mức không? **Không** (D16). Hạn mức bị trừ đủ `cap` lúc mở phiên.
- Bên bán: kiểm `sellerAgentId` khớp ví nhận tiền trong ERC-8004 Identity. MVP: để Scorer ký kèm trong attestation; kiểm trực tiếp trên chain nếu Identity Registry v2.0.0 có hàm đọc ví phù hợp **[cần xác minh khi code]**.
- Chữ ký EIP-3009 bị từ chối vì vượt hạn mức thì vẫn còn hiệu lực tới `validBefore`. Giữ `validBefore` ngắn (≤ 2 phút) để chữ ký đó không bị dùng lại khi hạn mức đã hồi.

**Không chống được:** ai giữ khóa EOA vẫn chuyển USDC thẳng đi nơi khác, không qua AgentPay. Muốn chống được thì phải dùng gói Secure (Policy Wallet).

---

## 5. Luồng hoạt động

### 5.1 Đăng ký bên bán

```
1. Seller đăng ký ERC-8004 Identity (registry có sẵn trên Fuji) → agentId
   file đăng ký ghi: ví nhận tiền, danh sách endpoint (tên miền)
2. Ký thông điệp chứng minh sở hữu ví mainnet (để Scorer tính điểm tham khảo)
3. Cài Seller SDK, khai giá mỗi request + Spec cho từng endpoint
4. Probe chạy lần đầu → Scorer có điểm tham khảo (≤ 40)
```
Không cần cấp quyền feedback cho Escrow: ERC-8004 v2.0.0 đã bỏ `feedbackAuth` (Q4).

### 5.2 Chuẩn bị ví người mua

```
Gói Basic (EOA, mặc định):
1. Script cài đặt (không phải agent) dùng khóa EOA gọi registerBuyer(admin, policy)
2. EOA có sẵn USDC; không cần nạp đi đâu

Gói Secure (Policy Wallet):
1. Owner gọi Factory.create(policy) → PolicyWallet; nạp USDC vào ví
2. Owner tạo session key cho agent: perTxLimit, dailyLimit; nạp ít AVAX cho session key để trả gas
```

### 5.3 Mở phiên, đường A (EOA)

```
Buyer               Seller+SDK          Facilitator          Escrow (chain)
  │── GET /price ──────►│                    │                     │
  │◄── 402 agentpay-session + spec ──│       │                     │
  │ kiểm spec + Verifier ACTIVE + điểm bên bán; chọn cap ($1), expiry (1 giờ)
  │ ký receiveWithAuthorization(to = Escrow, value = cap, nonce = hash(params, salt))
  │── PAYMENT-SIGNATURE ►│── /settle ───────►│── openWithAuthorization ►│ kiểm luật người mua,
  │                      │                    │                     │ kéo USDC → OPEN
  │◄──────────── sessionId ───────────────────│                     │
```

### 5.4 Request trong phiên, kết quả PASS

```
Buyer                    Verifier (relay)              Seller
  │── request #n + Voucher(seq n, cum n×$0,01) ──►│               │
  │                         │── chuyển tiếp ──────────────────►│ kiểm Voucher
  │                         │◄── body + Delivery ──────────────│
  │                         │ kiểm Delivery, hạn giao, chạy Spec → PASS
  │◄── body + Receipt(PASS) │── Receipt ──────────────────────►│
  │ tự chạy lại Spec: khớp → tiếp tục
```
Không có giao dịch on-chain nào. Lặp lại cho mỗi request.

### 5.5 Mở phiên, đường B (Policy Wallet)

```
1. Agent GET → 402 + spec
2. Buyer SDK kiểm spec; lấy score attestation của bên bán từ Scorer
3. Session key gửi giao dịch PolicyWallet.openSession(params, attestation)
      → ví kiểm luật, ghi số đã tiêu → Escrow.openFromWallet → OPEN
4. Agent gửi request đầu tiên kèm sessionId; Seller kiểm phiên OPEN trên chain
5. Từ đây giống 5.4 (session key ký Voucher)
```

### 5.6 FAIL và tự đóng phiên (màn demo chính)

```
Seller trả giá lệch 20% → Verifier: oracle-deviation lỗi (mã 14) → Receipt FAIL, request không tính tiền
→ 3 FAIL liên tiếp → Verifier ký SessionVerdict (15 PASS, 3 FAIL, passedAmount $0,15)
→ closeSession → CLOSING → hết khoảng chờ (demo: 30 giây) → Keeper finalize → SETTLED
→ bên bán nhận $0,15 − 0,5%; người mua nhận $0,85 − sessionFee; 1 feedback ERC-8004 (83% PASS)
```

### 5.7 Bên bán không giao, hoặc không ai đóng phiên

```
Trường hợp 1: bên bán không giao một request (Verifier vẫn hoạt động)
→ hết deliveryDeadlineSec → Receipt FAIL (mã LATE, bodyHash = 0), request không tính tiền
→ phiên tiếp tục, hoặc tự đóng nếu đủ 3 FAIL liên tiếp

Trường hợp 2: không ai đóng phiên (Verifier sập và bên bán không có checkpoint)
OPEN → quá expiry + VERDICT_GRACE → closeSession bị khóa → chỉ còn refund()
     → bất kỳ ai gọi refund() → REFUNDED: hoàn 100% cap, uy tín không đổi
```

Nguyên tắc: **uy tín chỉ đổi khi có SessionVerdict ký số làm bằng chứng.** Bên bán được bảo vệ khỏi trường hợp 2 bằng checkpoint mỗi 20 request (D11): có checkpoint thì bên bán tự gọi `closeSession` được.

### 5.8 INCONCLUSIVE

```
Oracle lỗi → Verifier thử lại trong deliveryDeadlineSec → Receipt INCONCLUSIVE
→ request không tính tiền, không tính vào tỉ lệ PASS/FAIL của bên bán
```

### 5.9 Khiếu nại

```
CLOSING → challenge() + bond → CHALLENGED
→ Arbiter (MVP: nhóm, D4) kiểm định lại bằng body + Receipt đã lưu, với thời điểm nhận và giá oracle ban đầu
→ resolveChallenge(passedAmount đúng):
     khiếu nại đúng: sửa passedAmount, trả cọc cho bên khiếu nại
     khiếu nại sai : giữ kết quả, cọc → bên còn lại / quỹ
→ Arbiter không xử lý trong thời hạn T → hoàn người mua, không trừ uy tín (Q12)
```
Bằng chứng mạnh nhất của người mua: Receipt có chữ ký Verifier ghi FAIL, trong khi SessionVerdict tính request đó là PASS (S1).

### 5.10 Bên bán gửi hai bản khác nhau (equivocation)

```
Verifier hoặc người mua có 2 chữ ký Delivery của bên bán cho cùng (sessionId, seq), khác bodyHash
→ proveEquivocation() → REFUNDED ngay (hoàn toàn bộ cap), feedback −100, không cần Arbiter
```

### 5.11 Lộ khóa của người mua

```
Gói Basic (EOA): admin thấy cảnh báo → pause() luật người mua → không mở được phiên mới
Gói Secure: owner → PolicyWallet.pause(); revokeKey()
Thiệt hại tối đa = tiền trong các phiên đang mở (chỉ trả cho đúng bên bán của phiên, chỉ request PASS)
                 + phần hạn mức còn lại cho tới lúc pause
```
Gói Basic không chống được kẻ gian chuyển USDC thẳng khỏi EOA (§3.1).

### 5.12 Cập nhật điểm uy tín

```
Sự kiện Settled / EquivocationProven → Escrow ghi ERC-8004 (client = Escrow)
→ Scorer đọc getSummary(agentId, [Escrow]) + sự kiện, tính lại → attestation mới
Probe chạy định kỳ → cập nhật phần tham khảo
```

## 6. Máy trạng thái của phiên

```
              open*()
   NONE ─────────────────► OPEN ──── (request off-chain: Voucher + Receipt, không đổi trạng thái)
                             │
        closeSession()       │       quá expiry + grace, chưa đóng
     ┌───────────────────────┼──────────────────────────────┐
     ▼                       │ proveEquivocation()          ▼
  CLOSING ───────────────────┼─────────────────────────► REFUNDED
   │     │                   │                              ▲
   │     │ challenge()       └──────────────────────────────┤
   │     ▼                                                  │
   │  CHALLENGED ── resolveChallenge() ──► SETTLED          │
   │                                          ▲             │
   └── finalize() ────────────────────────────┘             │
       (closeEmpty: phiên không có request) ────────────────┘
```

| Từ | Sang | Hàm | Điều kiện |
|---|---|---|---|
| NONE | OPEN | `openWithAuthorization` / `openFromWallet` | Nonce khớp; `cap` trong giới hạn và trong luật người mua; Verifier ACTIVE; trần tiền đang chờ chưa vượt |
| OPEN | CLOSING | `closeSession` | Chữ ký Voucher + SessionVerdict hợp lệ; `lastSeq` khớp; `passedAmount ≤ cumulativeAmount ≤ cap`; Verifier chưa bị thu hồi; `now ≤ expiry + VERDICT_GRACE`. `challengeWindow = 0` thì sang thẳng SETTLED |
| OPEN | REFUNDED | `closeEmpty` | Không có request nào |
| OPEN | REFUNDED | `refund` | `now > expiry + VERDICT_GRACE`; uy tín không đổi |
| OPEN / CLOSING | REFUNDED | `proveEquivocation` | Hai Delivery hợp lệ cho cùng `(sessionId, seq)`, khác bodyHash |
| CLOSING | CHALLENGED | `challenge` | `now ≤ challengeEnd`; đủ tiền cọc |
| CLOSING | SETTLED | `finalize` | `now > challengeEnd` |
| CHALLENGED | SETTLED | `resolveChallenge` | Chỉ Arbiter |

**[ĐÃ CHỐT 2026-11-12] Đóng phiên muộn:** sau mốc `expiry + VERDICT_GRACE`, trạng thái vẫn là OPEN cho tới khi có người gọi `refund()`, vì contract không tự đổi trạng thái khi hết giờ. Nếu `closeSession` không kiểm thời gian, trong khoảng này sẽ có hai giao dịch cùng hợp lệ (`refund` và `closeSession`), giao dịch nào vào block trước thì thắng, nên kết quả phụ thuộc thứ tự giao dịch và có thể bị chen ngang (front-running). → `closeSession` revert `VerdictTooLate` sau mốc này. Từ đó chỉ còn `refund()`, gọi lúc nào cũng cho cùng một kết quả.

## 7. Mô hình dữ liệu

### 7.1 On-chain

```solidity
struct Session {
    address buyer;              // EOA hoặc PolicyWallet
    address seller;
    uint256 sellerAgentId;
    address verifier;           // chốt theo từng phiên
    bytes32 specHash;
    uint128 cap;
    uint128 pricePerRequest;
    uint64  openedAt;
    uint64  expiry;
    uint32  deliveryDeadlineSec;
    uint32  challengeWindowSec;
    uint64  challengeEnd;
    uint128 passedAmount;       // từ SessionVerdict
    uint32  passCount; uint32 failCount; uint32 inconclusiveCount;
    bytes32 receiptsRoot;
    State   state;              // NONE, OPEN, CLOSING, CHALLENGED, SETTLED, REFUNDED
    address challenger;
    uint128 challengeBond;
}
mapping(address => VerifierInfo) public verifiers;       // active, maxInFlight
mapping(address => uint256) public inFlightByVerifier;
mapping(address => uint256) public withdrawable;          // chỉ dùng khi chuyển thẳng bị lỗi
// + BuyerPolicy / Bucket / PendingLoosen (§4.10)
```
Tối ưu sau (§8.3 cách 1): chỉ lưu mã băm của phần tham số không đổi, giảm khoảng 80–90k gas khi mở phiên.

### 7.2 Off-chain

| Bảng | Trường chính | Thuộc |
|---|---|---|
| `sessions` | sessionId, buyer, seller, cap, expiry, trạng thái, Voucher mới nhất | Verifier |
| `requests` | sessionId, seq, requestHash, voucherSig, bodyHash, body (mã hóa), deliverySig, receivedAt | Verifier |
| `receipts` | sessionId, seq, outcome, reasonCode, amount, sig | Verifier (gửi cho cả hai bên) |
| `session_verdicts` | sessionId, bản tạm/bản cuối, passedAmount, receiptsRoot, sig, txHash | Verifier |
| `sellers` | agentId, payTo, domains, mainnetWallets (đã chứng minh), lastProbe | Scorer |
| `score_inputs` | agentId, source, value, observedAt | Scorer |
| `attestations` | agentId, score, flags, validUntil, sig | Scorer |
| `wallet_events` | wallet, key, cap, sessionId, at | Dashboard |

## 8. Kinh tế: phí, gas, tiền cọc

### 8.1 Ai trả gas cái gì (đã chốt, D15)

| Giao dịch | Người trả | Bù lại bằng |
|---|---|---|
| `openWithAuthorization` (đường A) | Facilitator | `sessionFee` + 0,5% |
| `openSession` → `openFromWallet` (đường B) | Session key | — (AVAX nạp sẵn) |
| `closeSession` | Verifier | `sessionFee` + 0,5% |
| `finalize` / `refund` | Keeper | `sessionFee` + 0,5% |
| `withdraw` | Người nhận | — (chỉ khi chuyển thẳng bị lỗi) |
| Request trong phiên | Không ai | Off-chain, không tốn gas |

### 8.2 Ngưỡng ký quỹ có lời (số đo của mô hình cũ, dùng làm mốc)

> Phần này đo mô hình **một lệnh = một escrow** (v0.1), là lý do chuyển sang ký quỹ theo phiên. Ước tính cho mô hình phiên ở §14.5, cần đo lại khi có contract.

Một lệnh ký quỹ cần khoảng **4 giao dịch** (fund, verdict, finalize, withdraw). Phí 0,5% chỉ đủ bù gas khi:
```
0,005 × amount ≥ chi_phí_gas_một_lệnh   (tính bằng USD)
```

**Số đo trên contract PayCrow (2026-11-12, `forge test --gas-report`, Foundry 1.9.0, 223/223 test pass).** Dùng làm mốc, vì `AgentPayEscrow` sẽ được viết dựa trên các contract này:

| Hàm PayCrow | Trung vị | Max | Tương ứng với AgentPay |
|---|---|---|---|
| `PayCrowEscrowRouter.settleToEscrow` (EIP-3009 + chuyển qua router + tạo escrow) | 319k | 319k | `fundWithAuthorization` |
| `PayCrowEscrow.createAndFund` | 250k | 253k | `fundFromWallet` |
| `PayCrowEscrow.release` (chuyển tiền + ghi reputation) | 129k | 368k | `finalize` (ghi ERC-8004) |
| `PayCrowEscrow.refund` | 60k | 297k | `refund` |
| `PayCrowReputation.recordOutcome` (nằm trong release/refund) | 68k | 256k | Ghi feedback ERC-8004 |

Max cao hơn hẳn trung vị là do lần **đầu tiên** ghi uy tín cho một ví (phải tạo slot lưu trữ mới, khoảng 20k gas mỗi slot).

**Vì sao số thật sẽ còn cao hơn:** report không tính 21k gas cố định của mỗi giao dịch và phí calldata. Test lại dùng **USDC giả** (`MockUSDC`), rẻ hơn USDC thật của Circle (proxy, blacklist, kiểm chữ ký).

**Số đo thật cho AgentPay (2026-11-12): fork Avalanche mainnet, USDC thật của Circle.**
Cách đo: chạy `anvil` fork mainnet tại block 100.084.994, deploy một **prototype** `AgentPayEscrowProto` (theo §4.1 và §4.10: `receiveWithAuthorization`, luật người mua có token bucket và score attestation, Verdict EIP-712, pull payment, ghi feedback). Chạy luồng thật bằng `forge script --broadcast`, rồi đọc `gasUsed` trong receipt. Số này **đã gồm** 21k gas cố định, calldata, slot lưu trữ mới, và USDC thật. Mã nguồn benchmark nằm ở thư mục scratchpad của phiên làm việc (`gasbench/`), chưa đưa vào repo.

| Giao dịch | Lần đầu (bên bán, người mua mới) | Lặp lại | Ghi chú |
|---|---|---|---|
| `registerBuyer` | 89.6k | — | Chỉ một lần cho mỗi EOA |
| `fundWithAuthorization` (đường A) | 282.6k | **248.4k** | Đã gồm kiểm luật người mua + xác minh score attestation |
| `approve` (đường B, một lần) | 55.8k | — | |
| `fundFromWallet` (đường B) | — | **189.3k** | Chưa gồm logic của Policy Wallet |
| `submitVerdict` | 70.6k | **70.5k** | |
| `finalize`, PASS | 249.4k | **133.5k** | Lần đầu: lần đầu ghi feedback cho agent, tạo slot cho bên bán |
| `finalize`, FAIL | — | 145.2k | |
| `refund` (không có Verdict) | — | 58.2k | |
| `withdraw` | 67.5k | **50.4k** | Gộp được nhiều escrow vào một lần rút |
| **Tổng một lệnh PASS, đường A** | **670k** | **503k** | Không tính `withdraw`: 603k / **452k** |

So sánh với PayCrow trên cùng fork: `settleToEscrow` 318k / 284k, `release` 356k / 140k → tổng **674k / 424k**. AgentPay tốn hơn khoảng 80k gas ở lệnh lặp lại, vì có thêm bước `submitVerdict` và bước `withdraw` riêng.

**Quy ra tiền** (base fee mainnet ≈ 7,5 gwei; AVAX $6,5–11):

| | Gas | AVAX | USD | Hòa vốn với phí 0,5% |
|---|---|---|---|---|
| Lệnh lặp lại | 503k | 0,0038 | **$0,025–0,041** | amount ≥ **$5–8** |
| Lệnh lặp lại, `withdraw` gộp | 452k | 0,0034 | $0,022–0,037 | ≥ $4,5–7,5 |
| Lệnh lần đầu | 670k | 0,0050 | $0,033–0,055 | ≥ $6,5–11 |

→ Lệnh $0,02–0,05 như trong bản tóm tắt vẫn **lỗ hàng trăm lần** nếu đi qua ký quỹ từng lệnh.

**Giới hạn của số đo:**
- Prototype chưa audit, chưa có khiếu nại hay equivocation (không ảnh hưởng tới luồng PASS/FAIL thường).
- Registry ERC-8004 là bản **giả lập** (`MockReputation8004`: lưu value, tags, danh sách client). Registry thật có thể lưu chuỗi (tag, URI) và tốn hơn. Phải đo lại khi chốt được bản 8004 (Q4).
- Giá gas lấy tại một thời điểm và sẽ dao động.

**Chỗ có thể tối ưu thêm (đo được):**
- `fundWithAuthorization` tốn 248k, trong đó khoảng 110k là để ghi 5 slot mới cho struct escrow. Nếu chỉ lưu **mã băm của tham số escrow** (1 slot) và bắt các lần gọi sau gửi lại tham số qua calldata, có thể giảm khoảng 80–90k.
- Gộp `withdraw`: tiết kiệm khoảng 50k cho mỗi lệnh.
- Ký quỹ theo phiên (cách d bên dưới): chia khoảng 450–500k gas cho N request.

Lưu ý khi đo: gas trên **Fuji gần như miễn phí** (`eth_gasPrice` ≈ 160 wei), nên số AVAX tiêu trên Fuji không phản ánh chi phí thật. Đo **số gas** trên Fuji (`forge test --gas-report`), rồi nhân với giá gas **mainnet**.

**Cách xử lý (Q24, đã chốt: cách d, xem §14):**

| Cách | Làm gì | Ưu | Nhược |
|---|---|---|---|
| a. Ngưỡng cao | `escrowThreshold` ≈ $10; lệnh nhỏ hơn trả thẳng | Đơn giản | Phần lớn giao dịch giữa agent (vài cent) không được bảo vệ |
| b. Phí tối thiểu | `fee = max(0,5%, $0,03)` | Không lỗ | Đắt với lệnh nhỏ, nên người dùng sẽ không chọn ký quỹ |
| c. Gộp giao dịch | Verifier gộp nhiều Verdict vào một giao dịch; Keeper gộp `finalize`; `withdraw` nhiều escrow một lần | Giảm khoảng 30–50% | Vẫn còn một `fund` cho mỗi lệnh |
| **d. Ký quỹ theo phiên** (đề xuất) | Người mua khóa một lần (ví dụ $5) cho một bên bán, dùng cho **nhiều request**. Verifier chấm từng request off-chain, cuối phiên gửi **một Verdict tổng** (số tiền trả cho bên bán = tổng các request đạt) | Gas chia cho hàng trăm request; vẫn bảo vệ được lệnh vài cent | Phức tạp hơn; một phiên chỉ dùng với một bên bán; cần thiết kế lại Verdict (thêm `sellerAmount`) |

~~Đề xuất cho MVP: làm (a) + (c), trình bày (d) trên slide.~~ **Đã chốt 2026-11-12:** làm **(d) ký quỹ theo phiên** ngay trong MVP (§14).

### 8.3 Các cách tiết kiệm gas

Mốc: **503k gas mỗi lệnh lặp lại** (đo ở §8.2). Số tiết kiệm bên dưới là **ước tính**, dựa trên số đo đó và bảng giá gas của EVM; chưa đo.

**Nhóm 1: Sửa contract (mỗi lệnh vẫn đi riêng)**

| # | Cách | Tiết kiệm/lệnh | Độ khó | Đánh đổi |
|---|---|---|---|---|
| 1 | Chỉ lưu **mã băm tham số escrow** (1 slot) + trạng thái, thay vì cả struct 5–6 slot. Các hàm sau nhận lại tham số qua calldata và contract kiểm mã băm | ~80–90k (ở bước fund) | Trung bình | Calldata các hàm sau dài hơn (+2–3k mỗi hàm); khó đọc trạng thái hơn (dashboard đọc từ event) |
| 2 | **Trả thẳng, lỗi thì mới chuyển sang rút** (push, fallback pull): `finalize` chuyển USDC luôn; nếu bị revert (ví dụ ví bị blacklist) thì mới ghi vào `withdrawable` | ~25–30k (bỏ được giao dịch `withdraw`) | Thấp | Phải dùng low-level call cẩn thận để không bị kẹt |
| 3 | **Ghi uy tín gộp:** contract chỉ cộng bộ đếm, mỗi ngày (hoặc mỗi N lệnh) mới ghi một feedback tổng lên ERC-8004 | ~40–70k (ở bước finalize) | Trung bình | Uy tín cập nhật chậm hơn; feedback không còn gắn với từng escrowId (vẫn tra được qua event) |
| 4 | Bỏ xác minh score attestation khi `minScore = 0`; rút gọn calldata (740 byte ở bước fund) | ~5–10k | Thấp | — |
| 5 | `ReentrancyGuardTransient` (OZ 5.x, dùng transient storage) thay cho `ReentrancyGuard` | ~2–5k mỗi hàm | Thấp | C-Chain đã hỗ trợ EIP-1153 từ Etna (đã xác minh, Q3) |

**Nhóm 2: Gộp nhiều lệnh vào một giao dịch**

| # | Cách | Tiết kiệm/lệnh | Đánh đổi |
|---|---|---|---|
| 6 | `submitVerdicts([...])`: Verifier gửi nhiều Verdict một lần | ~21k (phí cố định) + một phần chi phí hashing | Verdict chờ lâu hơn một chút để gom đủ lô |
| 7 | **Verdict bằng Merkle root:** Verifier chỉ đăng một mã gốc cho cả lô; `finalize` kèm bằng chứng Merkle | Bước verdict từ ~70k xuống ~5–10k mỗi lệnh | Phức tạp hơn; bằng chứng làm calldata của `finalize` dài hơn |
| 8 | `finalizeMany([...])`: Keeper chốt nhiều lệnh một lần. Cùng một bên bán thì các slot (`withdrawable`, `feesAccrued`, `inFlight`) đã "ấm", ghi lần sau rẻ hơn nhiều | ~21k + ~10–20k | Keeper chờ gom lô |
| 9 | Bên bán `withdraw` một lần cho nhiều lệnh (nếu không dùng cách 2) | ~45k | Bên bán nhận tiền chậm hơn |

Kết hợp 1 + 2 + 6 + 8 với lô 10 lệnh: ước khoảng **~300k gas mỗi lệnh (−40%)**, khoảng $0,015–0,025, hòa vốn với lệnh từ **$3–5**.

**Nhóm 3: Đổi kiến trúc (lợi nhiều nhất)**

| # | Cách | Ý tưởng | Ảnh hưởng |
|---|---|---|---|
| 10 | **Ký quỹ theo phiên** | Khóa một lần cho một bên bán (ví dụ $5), dùng cho N request; cuối phiên một Verdict tổng | ~500k gas cho cả phiên thay vì cho mỗi request |
| 11 | **Số dư ký quỹ trả trước + quyết toán định kỳ** (mở rộng của 10, nhiều bên bán) | Người mua nạp vào contract một lần. Mỗi request chỉ là chữ ký off-chain. Verifier gộp kết quả, mỗi giờ đăng một Merkle root; mỗi bên bán rút một lần | Chi phí on-chain theo **số lần quyết toán**, không theo số request |
| 12 | Chain riêng (Avalanche L1) | Gas gần như bằng 0 | **Không hợp cho MVP**: USDC native nằm trên C-Chain, phải bridge; x402 sellers ở C-Chain |

**Nhận xét quan trọng về phí 0,5%:** khi phí tính theo %, điều quyết định có lời hay không là **giá trị của mỗi lần quyết toán on-chain**, không phải số request. Một phiên 100 request × $0,01 = $1 vẫn chỉ thu được $0,005 phí, ít hơn gas (~$0,025). Vì vậy cách 10/11 chỉ có lời khi **tổng giá trị của mỗi lần quyết toán ≥ ~$5**. Muốn bảo vệ được các lệnh rất nhỏ thì phải đổi thêm **mô hình phí**, ví dụ:
- phí cố định cho mỗi phiên (người mua trả để được bảo vệ, giống phí bảo hiểm), hoặc
- `fee = max(0,5%, phí sàn mỗi lần quyết toán)`.

~~**Đề xuất cho MVP:** cách 2 + 6 + 8 (đơn giản, không đổi luồng). Đưa cách 10/11 lên slide làm lộ trình. Cách 1 và 3 để sau khi chốt ERC-8004.~~
**[ĐÃ CHỐT 2026-11-12]** Làm **cách 10 (ký quỹ theo phiên)** cho MVP, kèm cách 2 (trả thẳng khi chốt). Thiết kế chi tiết ở **§14**. Cách 11 để sau MVP, cách 12 chỉ đưa lên slide.

### 8.4 Tiền cọc khiếu nại

- Đề xuất: `bond = max(10% × amount, $0,10)`.
- Cọc phải đủ lớn để không ai khiếu nại bừa (V11), nhưng đủ nhỏ để người bị hại vẫn dám khiếu nại.
- MVP: Arbiter là nhóm, nên cọc chủ yếu mang tính minh họa.

---

## 9. Mô hình tin cậy

| Thành phần | Nếu gian lận thì làm được gì | Không làm được gì |
|---|---|---|
| **Verifier (MVP: nhóm)** | Ký PASS cho bên bán xấu, hoặc FAIL bừa (hại bên bán), trong giới hạn Voucher người mua đã ký và trần tiền đang chờ | Đổi spec, đổi người nhận tiền, lấy tiền ra ví riêng |
| **Arbiter (MVP: nhóm)** | Quyết sai các vụ khiếu nại | Can thiệp phiên không có khiếu nại |
| **Facilitator** | Từ chối hoặc trì hoãn gửi giao dịch | Đổi tham số, lấy tiền |
| **Scorer** | Cho điểm sai → người mua mở phiên với bên bán xấu | Vượt hạn mức của người mua |
| **Admin contract** | Đổi phí, verifier mặc định, arbiter (nên có timelock) | Đổi verifier của phiên đã mở |
| **Bên bán** | Đặt spec lỏng, giao dữ liệu "đúng định dạng nhưng vô dụng" | Nhận tiền cho request FAIL; nhận quá số người mua đã ký; chối dữ liệu đã ký |
| **Người mua** | Khiếu nại bừa (mất cọc); dùng dữ liệu dù FAIL | Đòi hoàn tiền khi PASS; giả dữ liệu xấu |

**Nói thẳng khi thuyết trình:** MVP vẫn tin vào nhóm ở ba vai trò Verifier, Arbiter và Scorer. Điểm khác so với "trả tiền thẳng" là các vai trò này **bị giới hạn bởi contract**: có trần tiền, luật được chốt trước, có bằng chứng ký số. Ngoài ra đã có lộ trình phi tập trung hóa dần.

---

## 10. Lỗ hổng và rủi ro

Mức độ: 🔴 nghiêm trọng · 🟠 cao · 🟡 trung bình · ⚪ thấp. "MVP" = phải xử lý trước demo.

### 10.1 Contract và tiền

| # | Lỗ hổng | Mức | Kịch bản | Cách giảm | Khi nào |
|---|---|---|---|---|---|
| V1 | **Lộ khóa Verifier** | 🔴 | Kẻ gian ký PASS cho mọi phiên có bên bán là đồng bọn (lấy tiền cho dữ liệu rác); ký FAIL cho bên bán trung thực (phá hoại, trừ uy tín oan); hoặc không ký gì (mọi phiên hết hạn → hoàn tiền). **Không** lấy được tiền của phiên có bên bán khác, **không** giả được Voucher | (1) **Giới hạn bởi Voucher** (§14.3): bên bán không nhận quá số người mua đã ký. (2) **Chỉ chấp nhận Verifier đã duyệt** (VerifierRegistry): Buyer SDK và contract từ chối phiên ghi Verifier lạ, vì nếu bên bán tự chọn Verifier thì tương đương đã có khóa. (3) **Người mua tự kiểm lại**: Buyer SDK chạy lại Spec trên body nhận được; tự thấy FAIL mà Verdict ghi PASS → khiếu nại trong khoảng chờ. (4) Trần tổng tiền đang chờ của Verifier; khoảng chờ khiếu nại; `pause()` + thu hồi khóa (sau thu hồi, từ chối mọi chữ ký của khóa cũ, phiên đang mở hết hạn thì hoàn người mua). (5) Theo dõi bất thường (tỉ lệ PASS tăng vọt, bên bán mới nhận tiền dồn dập). (6) Sau MVP: KMS/HSM, nhiều Verifier ký 2/3, Verifier đặt cọc | MVP: (1)(2)(3)(4); sau: (5)(6) |
| V17 | **Policy Wallet ký qua ERC-1271** | 🔴 | USDC có bản hàm ERC-1271 (Q2), nhưng `isValidSignature` không ghi được số đã tiêu → ký nhiều chữ ký song song, vượt hạn mức | **Không** cho ví ký EIP-3009; ví tự gọi `openSession` (đường B, §3.1) | MVP (thiết kế) |
| V19 | **USDC blacklist** | 🟠 | Circle chặn ví bên bán → chuyển tiền bị revert → `finalize` kẹt | Chuyển thẳng, lỗi thì ghi `withdrawable` (push có fallback pull); cho người nhận rút về địa chỉ khác đã đăng ký | MVP |
| V26 | **Quyền admin** | 🟠 | Owner đổi arbiter hoặc phí bất ngờ | Verifier chốt theo từng phiên; timelock cho thay đổi admin; trần phí trong contract | MVP (chốt verifier), sau (timelock) |
| V9 | **Facilitator giữ chữ ký rồi gửi muộn** | 🟡 | Phiên được mở khi người mua đã bỏ đi → khóa tiền vô ích tới hết `expiry` | `validBefore` ngắn (≤ 2 phút); SDK gọi `cancelAuthorization` khi hủy; người mua đóng phiên sớm được | MVP |
| V21 | **Dùng lại Voucher, Receipt, SessionVerdict hoặc Delivery** | 🟡 | Dùng chữ ký của phiên này cho phiên khác, chain khác | EIP-712 domain có `chainId` + `verifyingContract`; mọi struct có `sessionId` (+ `seq`, `specHash`, `bodyHash`) | MVP |
| V-RE | Reentrancy, làm tròn phí | ⚪ | — | `nonReentrant`, checks-effects-interactions; test làm tròn với số nhỏ | MVP |
| V-ID | **Dùng một Voucher cho nhiều request** | 🟡 | Người mua gửi lại cùng Voucher để lấy thêm dữ liệu | `seq` phải tăng đúng 1 và `cumulativeAmount = seq × giá`; Voucher gắn `requestHash` | MVP |

### 10.2 Kiểm định

| # | Lỗ hổng | Mức | Kịch bản | Cách giảm | Khi nào |
|---|---|---|---|---|---|
| V3 | **Bên bán gửi hai bản khác nhau (equivocation)** | 🔴 | Gửi người mua dữ liệu rác, gửi Verifier dữ liệu tốt → PASS | Verifier làm relay nên người mua nhận **đúng bản** Verifier đã kiểm; người mua tự kiểm lại; hai chữ ký Delivery khác bodyHash cho cùng `(sessionId, seq)` → `proveEquivocation` → hoàn tiền + phạt | MVP |
| V4 | **Bên bán nộp cho Verifier nhưng không giao cho người mua** | 🔴 | PASS nhưng người mua không có gì | Verifier làm **relay** (D18): người mua nhận body từ chính Verifier cùng với Receipt | MVP |
| V5 | **Spec quá lỏng** | 🟠 | Spec chỉ kiểm `type: object` → dữ liệu rác vẫn PASS | Spec tối thiểu theo `serviceType`; người mua fail-closed | MVP |
| V6 | **Đúng định dạng nhưng vô dụng** | 🟠 | `json-data` chỉ kiểm schema: giá trị bịa vẫn qua | Thêm kiểm tra theo miền dữ liệu (oracle, range); chỉ ký quỹ dịch vụ kiểm được; nói rõ giới hạn | Nói rõ khi thuyết trình |
| V7 | **Oracle Chainlink trên Fuji cập nhật thưa hoặc ngừng** | 🟠 | Hàng loạt INCONCLUSIVE, demo hỏng | Verifier đọc feed **Avalanche mainnet** `0x0A77230d17318075983913bC2145DB16C7366156` (D22); fallback sang nguồn thứ hai | MVP **[cần xác minh heartbeat của feed]** |
| V8 | **Thời gian giao tính theo lúc Verifier nhận** | 🟡 | Verifier sập hoặc chậm → bên bán bị tính LATE oan; Verifier thông đồng có thể cố ý trì hoãn | `commitDelivery` on-chain (tùy chọn); Verifier có SLA; LATE do Verifier sập thì cho INCONCLUSIVE | Sau MVP |
| V24 | **DoS Verifier** | 🟡 | Body lớn, schema phức tạp, regex gây treo (ReDoS) | `maxBytes`, giới hạn độ sâu và kích thước schema, cấm `pattern` hoặc dùng RE2, timeout cho từng kiểm tra, giới hạn tốc độ nộp | MVP |
| V-TIME | **Kiểm định lại khi khiếu nại cho kết quả khác** | 🟡 | `freshness` / `oracle` phụ thuộc thời điểm | Lưu `receivedAt` và block oracle đã dùng trong Receipt; kiểm định lại dùng đúng các giá trị đó | MVP |
| V-DIG | **Hàng số đã giao trước khi kiểm định** | 🟡 | FAIL nhưng người mua vẫn giữ dữ liệu (có thể dùng FAIL để "mua miễn phí" nếu spec có thể bị lách) | Luật khách quan, người mua không giả được FAIL (V3 bảo đảm); uy tín người mua (sau MVP) | Nói rõ |

### 10.3 Uy tín

| # | Lỗ hổng | Mức | Kịch bản | Cách giảm | Khi nào |
|---|---|---|---|---|---|
| V13 | **Tự mua của mình để thổi điểm (wash trading)** | 🔴 | Bên bán tạo 50 ví mua, mỗi ví mở một phiên nhỏ toàn PASS → 50 feedback tốt với chi phí ~50 × (`sessionFee` + gas) | Đếm **người mua khác nhau**; trần điểm mỗi người mua; trọng số theo tuổi và uy tín người mua; loại ví được bên bán nạp tiền; trọng số theo số tiền; điểm nhạt dần theo thời gian | MVP (đếm người mua khác nhau, trần mỗi người mua) |
| V14 | **Thổi điểm tham khảo trên mainnet** | 🟠 | Tự chuyển USDC giữa các ví vào `payTo` | Như V13 + trần 40 + bắt buộc chứng minh sở hữu ví | MVP |
| V15 | **Mạo danh** | 🟠 | Link lạ khai agentId của bên uy tín | `payTo` phải trùng ví ERC-8004; tên miền phải có trong file đăng ký | MVP |
| V-SC | **Scorer bị lộ khóa hoặc sai** | 🟠 | Ký điểm cao cho bên bán xấu | Hạn attestation ngắn; luật người mua vẫn giữ hạn mức; owner có thể bật mode STRICT / allowlist bên bán | MVP (hạn ngắn) |
| V28 | ~~ERC-8004 do nhóm tự triển khai~~ | — | **Đã giải quyết (Q4):** ERC-8004 v2.0.0 chính thức có sẵn trên Fuji và Avalanche mainnet, cùng địa chỉ với các chain khác, nên uy tín mang sang hệ sinh thái khác được | — | — |
| V-NEG | **Hạ điểm đối thủ** | ⚪ | Người mua muốn làm FAIL bên bán | Không làm được: Receipt dựa trên dữ liệu bên bán đã ký. Cách duy nhất là khiếu nại bừa, và sẽ mất cọc | — |

### 10.4 Policy Wallet và khóa

| # | Lỗ hổng | Mức | Kịch bản | Cách giảm | Khi nào |
|---|---|---|---|---|---|
| V16 | **Lộ session key / khóa EOA** | 🟠 | Kẻ gian ký thêm Voucher trong phiên đang mở, hoặc mở phiên mới với bên bán đồng bọn có điểm đủ | `cap` nhỏ; `dailyCap` / `dailyLimit`; `minScore` > trần tham khảo (40) để bên bán chỉ có điểm tham khảo không nhận được phiên lớn; chỉ request PASS mới mất tiền; cảnh báo; pause | MVP |
| V18 | **Ranh giới ngày** | ⚪ | Tiêu 23:59 và 00:01 → gấp đôi hạn mức | Cửa sổ trượt 24 giờ | MVP |
| V-PROMPT | **Prompt injection vào agent** | 🟠 | Phản hồi API chứa lệnh "hãy trả $20 cho X" | Luật người mua (EOA) và Policy Wallet đều nằm trong contract, agent bị lừa cũng không vượt được (màn 6 của demo) | Nói khi thuyết trình |
| V-OWN | **Mất khóa owner** | 🟡 | Không ai rút được tiền trong ví | Guardian hoặc recovery (sau MVP) | Sau |

### 10.5 Vận hành, pháp lý, riêng tư

| # | Rủi ro | Mức | Ghi chú |
|---|---|---|---|
| V23 | **Verifier thấy mọi dữ liệu người mua đã mua** | 🟡 | Vấn đề riêng tư, và có thể vi phạm điều khoản của bên bán dữ liệu. Cần chính sách lưu trữ ngắn, mã hóa khi lưu |
| V25 | **Keeper chết** | ⚪ | Ai cũng gọi `finalize` / `refund` được; bên bán có động lực gọi |
| V30 | **Độ trễ** | 🟡 | Mở phiên tốn một giao dịch (~2 giây) trước request đầu tiên; các request sau không có giao dịch nhưng đi vòng qua Verifier (relay) và chờ kiểm định → thêm vài trăm ms mỗi request. Đặt `maxTimeoutSeconds` hợp lý; mở phiên trước khi cần |
| V29 | **Pháp lý** | 🟡 | Arbiter quyết định dòng tiền nên có thể bị coi là bên trung gian giữ tiền. Không phải tư vấn pháp lý; nên hỏi ban tổ chức hoặc mentor |
| V-HACK | **Luật hackathon về code có sẵn** | 🟡 | Dùng lại code PayCrow (MIT) phải ghi nguồn; kiểm tra luật cuộc thi có cho phép không |
| V-DEP | **Phụ thuộc testnet** | 🟡 | Faucet, RPC công khai, feed oracle trên testnet có thể chập chờn trong lúc demo → chuẩn bị RPC dự phòng và **video quay sẵn** |

---

## 11. Câu hỏi bỏ ngỏ

### 11.0 Đã chốt (2026-11-12)

> Các điểm dưới đây **thay thế** đề xuất ở §11.2, §14.5, §14.7 và Spec §9 nếu khác nhau. Đổi lại thì sửa ở bảng này trước.

**A. Phạm vi MVP**
| # | Quyết định | Thay cho |
|---|---|---|
| D1 | Policy Wallet (gói Secure) có trong MVP nhưng **tối giản**: hạn mức mỗi lệnh, hạn mức ngày, pause. Làm **sau** đường EOA | Q9 |
| D2 | **Không** làm đường D (float, trả thẳng) trong MVP; chỉ nói trên slide | §12.3 |
| D3 | Facilitator: sửa `packages/x402-bridge` của PayCrow (TypeScript), thêm scheme `agentpay-session` | Q6, Spec §9.6 |
| D4 | Khiếu nại: có hàm `challenge` / `resolveChallenge`, nhóm tự làm Arbiter, tiền cọc chỉ mang tính minh họa | §8.4, Q13 |
| D5 | Demo: phiên $1, 15 lần PASS → bên bán chuyển sang chế độ lỗi → 3 FAIL liên tiếp → phiên tự đóng (bên bán nhận $0,15, người mua được hoàn phần còn lại), cộng màn chặn prompt injection bằng hạn mức | §12.5 |

**B. Tham số phiên**
| # | Quyết định |
|---|---|
| D6 | `cap` mỗi phiên: **$0,50 – $20** |
| D7 | `expiry`: mặc định **1 giờ**, tối đa **24 giờ** |
| D8 | **K = 3** lần FAIL liên tiếp thì Verifier tự đóng phiên |
| D9 | `challengeWindow`: **30–60 giây** khi demo trên testnet, **5 phút** khi chạy thật (thay Q15) |
| D10 | `VERDICT_GRACE` = **10 phút** |
| D11 | Verifier ký SessionVerdict tạm (checkpoint) **mỗi 20 request** |
| D12 | `maxInFlightPerVerifier` = **$1.000** trên testnet |

**C. Phí và gas**
| # | Quyết định |
|---|---|
| D13 | `sessionFee` = **$0,03–0,05** mỗi phiên, **người mua trả**, trừ vào phần hoàn lại (chốt con số cụ thể sau khi đo gas phiên) (thay Q27) |
| D14 | Thêm **0,5%** trên `passedAmount`, trừ vào phần bên bán (thay Q19) |
| D15 | Gas: Facilitator trả bước mở, Verifier trả bước đóng, Keeper trả bước chốt; tất cả bù từ phí (thay Q11, Spec §9.2) |
| D16 | Phần tiền hoàn **không** được cộng lại vào hạn mức ngày (thay Q26) |

**D. Kiểm định và Verifier**
| # | Quyết định |
|---|---|
| D17 | Thời gian giao đo bằng **giờ Verifier nhận**; ghi rõ là rủi ro (thay Q10, Spec §9.1) |
| D18 | Verifier **làm relay** dữ liệu; lưu ngắn hạn, mã hóa (thay Q14, Spec §9.5) |
| D19 | Giữ body **7 ngày** sau khi phiên kết thúc rồi xóa |
| D20 | Body tối đa **1 MB**; lớn hơn để sau MVP (Spec §9.4) |
| D21 | **Guardian** (quyền `revokeVerifier`, `pause`) là một ví riêng của trưởng nhóm, khác ví admin |
| D22 | Dữ liệu demo: **giá AVAX/USD**, so với Chainlink **mainnet** |

**E. Uy tín**
| # | Quyết định |
|---|---|
| D23 | Feedback mỗi phiên = tỉ lệ PASS (0–100), trọng số theo `log(passedAmount)`, có trần cho mỗi người mua (thay Q16) |
| D24 | Điểm âm nặng khi FAIL ≥ 50% số request trong phiên |
| D25 | `minScore` mặc định = **50** (thay Q17) |
| D26 | Uy tín của người mua: để sau MVP (thay Q18) |

**F. Sản phẩm (cho slide)**
| # | Quyết định |
|---|---|
| D27 | Khách hàng đầu tiên: **bên mua** (agent dev). Bên bán dùng SDK miễn phí (thay Q21) |
| D28 | Thông điệp khác biệt: "Kiểm định tự động bằng Spec khóa on-chain + thanh toán vi mô theo phiên + hạn mức cho EOA" (thay Q23) |
| D29 | Gói doanh nghiệp: dashboard nhiều agent, Verifier riêng, luật nâng cao; giá chưa chốt (Q22) |

Q20 (gắn `requestHash`) đã được giải bằng trường `requestHash` trong Voucher (§14.2). Q24 đã chốt ở §14.
**Còn mở:** Q1–Q8, Q25 (xác minh kỹ thuật, §11.1 và §14.7).

### 11.1 Cần xác minh kỹ thuật (tuần 1)

| # | Câu hỏi | Ảnh hưởng nếu sai |
|---|---|---|
| Q1 | Địa chỉ USDC trên Fuji, EIP-712 domain (`name`, `version`), có hỗ trợ `receiveWithAuthorization` không | Đường A không chạy |
| Q2 | USDC trên Fuji có hỗ trợ chữ ký ERC-1271 không | Chỉ ảnh hưởng nếu nhóm bỏ đường B |
| Q3 | Avalanche C-Chain có hỗ trợ EIP-7702 không (EOA có thể gắn code) | Tùy chọn cải tiến. Lưu ý: 7702 **không** thay được float, vì USDC kiểm chữ ký EIP-3009 bằng khóa của EOA và bỏ qua code đã gắn, nên ai giữ khóa đó vẫn tiêu không giới hạn |
| Q4 | Phiên bản ERC-8004 nên theo; đã có bản chính thức trên Fuji chưa; có cần `feedbackAuth` không | Thiết kế Reputation |

> Q1–Q8 đã tra xong ngày 2026-11-12, kết quả ở bảng ngay dưới.
| Q5 | Feed Chainlink AVAX/USD trên Fuji và mainnet: địa chỉ, heartbeat | Kiểm tra `oracle-deviation` |
| Q6 | x402-rs: có chạy với Fuji không, có thêm scheme riêng được không, x402 v2 có cơ chế đăng ký scheme không | Facilitator |
| Q7 | Gas thực tế trên Fuji có đại diện cho mainnet không | Chốt `sessionFee` |
| Q8 | API lịch sử giao dịch cho Avalanche (Etherscan V2 chain 43114 hay Routescan), giới hạn tốc độ | Scorer |

**Kết quả tra cứu (2026-11-12, chi tiết + nguồn: `reports/Xác minh kỹ thuật AgentPay.md`)**

| # | Kết quả | Ảnh hưởng |
|---|---|---|
| Q1 | Fuji USDC `0x5425890298aed601595a70AB815c96711a31Bc65`, FiatTokenV2_2; domain `{name: "USD Coin", version: "2"}` (**không phải "USDC"**); có `receiveWithAuthorization` / `transferWithAuthorization` / `cancelAuthorization`; `receiveWithAuthorization` bắt caller = payee (đã kiểm on-chain) | Đường A chạy được như thiết kế |
| Q2 | Có overload `bytes signature` (ERC-1271) trên cả Fuji và mainnet; chưa test end-to-end | Policy Wallet có thể ký EIP-3009 qua overload này, nhưng lỗ hổng V17 (`isValidSignature` không ghi số đã tiêu) vẫn còn → giữ đường B |
| Q3 | **Không có EIP-7702** (type-4 bị từ chối, ACP-209 mới "Proposed"). **Có EIP-1153**, PUSH0, MCOPY | Bỏ ý tưởng 7702. Dùng được `ReentrancyGuardTransient`. Foundry ghim `evm_version = "cancun"` |
| Q4 | ERC-8004 v2.0.0 đã triển khai sẵn trên Fuji: Identity `0x8004A818BFB912233c491871b3d84c89A494BD9e`, Reputation `0x8004B663056A597Dffe9eCcC1965A193B7388713` (mainnet: `0x8004A169…a432`, `0x8004BAa1…9b63`). `giveFeedback(agentId, int128 value, uint8 valueDecimals, string tag1, string tag2, string endpoint, string feedbackURI, bytes32 feedbackHash)`, **không cần `feedbackAuth`**. `getSummary` lọc theo danh sách client | Không phải tự deploy 8004. Escrow gọi `giveFeedback` trực tiếp; điểm chỉ đọc feedback có client = địa chỉ Escrow. Dùng cố định một `valueDecimals` và một tag |
| Q5 | Chainlink AVAX/USD: mainnet `0x0A77230d17318075983913bC2145DB16C7366156`, Fuji `0x5498BB86BC934c8D34FDA08E81D444153d0D06aD`, 8 decimals, đều đang cập nhật. Heartbeat/deviation chưa xác minh | Giới hạn độ cũ của giá để cấu hình được; Verifier đọc feed mainnet |
| Q6 | x402-rs có sẵn mạng Fuji nhưng chỉ có scheme `exact`. Facilitator công khai trên Avalanche (Ultravioleta, PayAI, thirdweb) chỉ `exact`; CDP không hỗ trợ Avalanche. Repo chính đã chuyển sang `x402-foundation/x402`; scheme mới thêm qua PR vào `specs/schemes/` | Phải **tự host facilitator** cho scheme phiên (khớp D3) |
| Q7 | Gas units trên Fuji = mainnet; giá thì không (Fuji ~10–160 wei, mainnet sàn 7,5 gwei do validator bỏ phiếu theo ACP-283) | Cách đo ở §8.2 đúng; giữ mốc 7,5 gwei |
| Q8 | Etherscan V2: Avalanche chỉ có ở gói trả phí. **Routescan** dùng được không cần key (2 req/s, 10k/ngày). Glacier (Avalanche Data API) làm dự phòng | Scorer dùng Routescan |
| Q25 | x402 đã có scheme **`batch-settlement`**: nạp một lần qua `receiveWithAuthorization`, voucher cộng dồn, claim theo lô, hoàn phần dư; contract đã merge 2026-05-15, chạy trên CDP (Base…), **chưa có trên Avalanche**. Thiếu phần kiểm định: spec ghi rằng bên bán lấy quá là "trust violation, not a protocol violation" | Nên **bám theo `batch-settlement`** thay vì tự đặt scheme hoàn toàn mới. **Việc kế tiếp:** đọc `x402BatchSettlement.sol` để xem bên bán có tự `claim()` được mà không cần `receiverAuthorizer` (Verifier) không. Nếu tự claim được thì không dùng lại contract đó được, phải giữ contract riêng §14 và chỉ làm cho định dạng tương thích |

### 11.2 Cần nhóm quyết định

| # | Câu hỏi | Đề xuất |
|---|---|---|
| Q9 | ~~Đường B + float hay chỉ EOA?~~ **Đã chốt 2026-11-12:** giữ EOA (đường A) là đường chính; Policy Wallet (đường B) là gói nâng cấp | Ưu tiên làm A trước, sau đó tới B; float (D) để cuối |
| Q10 | Đo thời gian giao: Verifier nhận hay `commitDelivery` on-chain? | MVP: Verifier nhận; ghi rõ là rủi ro |
| Q11 | Ai trả gas từng giao dịch (§8.1)? | Như bảng §8.1 |
| Q12 | Arbiter không xử lý khiếu nại trong thời hạn T thì mặc định thế nào? | Hoàn người mua (an toàn cho bên yếu hơn), không trừ uy tín |
| Q13 | Cọc khiếu nại bao nhiêu? | `max(10% amount, $0,10)` |
| Q14 | Verifier làm relay dữ liệu (riêng tư kém hơn) hay không (có lỗ hổng V4)? | Làm relay, lưu ngắn hạn, mã hóa |
| Q15 | `challengeWindowSec` cho demo (Spec đang đặt ≥ 300 giây) | Chế độ demo trên testnet: 30–60 giây |
| Q16 | Điểm +1/−1 hay nhân trọng số theo số tiền? | Nhân theo `log(amount)`, trần mỗi người mua |
| Q17 | `minScore` mặc định cho đường B | > 40 (trần tham khảo), ví dụ 50 |
| Q18 | Người mua có điểm uy tín không (để hạn chế khiếu nại bừa)? | Sau MVP |
| Q19 | Phí 0,5% thu từ đâu: trừ vào phần bên bán nhận hay người mua trả thêm? | Trừ vào phần bên bán, giống PayCrow |
| Q20 | Spec có gắn `requestHash` (nội dung request) không, để một escrow chỉ dùng cho đúng một request? | Có, thêm vào Spec v0.2 |
| Q24 | Gas mỗi lệnh ký quỹ (**đo được** ~503k gas ≈ $0,025–0,041) lớn hơn phí với lệnh dưới ~$5–8: chọn cách nào ở §8.2? | **Đã chốt 2026-11-12:** ký quỹ theo phiên (§14) + phí bảo vệ cố định mỗi phiên |

### 11.3 Sản phẩm và kinh doanh

- Q21: Ai là khách hàng đầu tiên? 34 bên bán trên Avalanche mainnet chưa hỗ trợ ký quỹ. Kế hoạch là gì: SDK miễn phí, mô hình bảo lãnh, hay tập trung bên mua trước?
- Q22: Gói SaaS cho doanh nghiệp gồm những gì, giá bao nhiêu?
- Q23: Khác biệt so với `x402check`, `x402-doctor`, `tokencheck` (đã có bán kiểm tra trước khi trả tiền) và so với PayCrow?

---

## 12. Phạm vi MVP và kế hoạch

### 12.1 Phải có (demo không thể thiếu)

- `AgentPaySessionEscrow` (§14.3): `openWithAuthorization` (đường A, bắt buộc) + `openFromWallet` (đường B), `setBuyerPolicy`, closeSession, finalize (push, lỗi thì pull), refund, proveEquivocation, trần tiền đang chờ, VerifierRegistry (`addVerifier`, `revokeVerifier`, `pause`).
- Buyer SDK tự kiểm lại body theo Spec và khiếu nại khi kết quả khác Verdict.
- Voucher / Receipt / SessionVerdict (§14.2) trong Buyer SDK, Seller SDK và Verifier.
- Facilitator (đường A): sửa `packages/x402-bridge` của PayCrow (D3), thêm scheme `agentpay-session` trên Fuji. Vì EOA là đường chính nên mục này bắt buộc phải có.
- `PolicyWallet` tối giản (D1, làm sau đường EOA): perTxLimit, dailyLimit, minScore, pause; `openSession`.
- Dùng ERC-8004 Identity + Reputation **có sẵn** trên Fuji; Escrow ghi một feedback mỗi phiên.
- Verifier: relay request, 4 loại kiểm tra (`json-schema`, `equals`, `freshness`, `oracle-deviation`), ký Receipt và SessionVerdict, tự đóng phiên sau 3 FAIL.
- 1 agent bán giá AVAX (có chế độ "trả lỗi"), 1 agent mua.
- Dashboard: dòng thời gian phiên + bộ đếm PASS/FAIL + điểm uy tín + nút dừng.

### 12.2 Nên có

- Scorer với 1 nguồn tham khảo (lịch sử USDC trên mainnet) + score attestation.
- Keeper bot.
- MCP server cho người mua.

### 12.3 Để sau (chỉ nói trên slide)

- Arbiter / khiếu nại có cọc đầy đủ (MVP: hàm có sẵn, nhóm tự phân xử).
- Validator có cọc, LLM-judge, TEE.
- Float + đường D (D2). EIP-7702: Avalanche chưa hỗ trợ (Q3).
- Số dư trả trước dùng cho nhiều bên bán (§8.3 cách 11), chain L1 riêng (cách 12).
- Uy tín của người mua.

### 12.4 Kế hoạch theo tuần

| Tuần | Ngày | Việc |
|---|---|---|
| 1 | 11/11 – 17/11 | ~~Q1–Q8~~ (đã xong). Đọc `x402BatchSettlement.sol` để chốt dùng lại hay tự viết (Spec §9.1). Viết `AgentPaySessionEscrow` + luật người mua + VerifierRegistry + test Foundry. Đo gas một phiên trên fork, chốt `sessionFee` |
| 2 | 18/11 – 24/11 | Facilitator (sửa x402-bridge). Verifier (relay, Receipt, SessionVerdict). Seller SDK (kiểm Voucher). Buyer SDK/MCP (ký Voucher, tự kiểm lại). Agent bán giá AVAX + agent mua. Chạy được luồng 5.3 → 5.6 trên Fuji |
| 3 | 25/11 – 30/11 | Dashboard. Policy Wallet tối giản. Scorer tối giản. **Quay video demo trước 28/11.** Slide |

### 12.5 Kịch bản demo (khoảng 3 phút)

> Cập nhật 2026-11-12 theo ký quỹ theo phiên (§14) và D5. Dashboard chiếu song song: dòng thời gian phiên, bộ đếm PASS/FAIL, số dư hai bên, điểm uy tín.

| # | Thời gian | Màn | Khán giả thấy gì |
|---|---|---|---|
| 0 | 0:00–0:20 | **Vấn đề:** agent trả tiền cho API qua x402, nhận dữ liệu sai vẫn mất tiền; trả vài cent mỗi lần thì không ai làm ký quỹ được vì gas | Một slide |
| 1 | 0:20–0:40 | **Đặt luật cho ví EOA:** chủ agent gọi `registerBuyer`: tối đa $5 mỗi phiên, $10/ngày, `minScore` 50 | Giao dịch trên Snowtrace Fuji; ví vẫn là EOA thường, không đổi ví |
| 2 | 0:40–1:00 | **Mở phiên $1:** agent gọi `/price`, nhận 402 `agentpay-session`, SDK kiểm Verifier đã duyệt + điểm bên bán, ký **một** EIP-3009; facilitator gọi `openWithAuthorization` | 1 giao dịch duy nhất; trạng thái OPEN; $1 bị khóa trong contract |
| 3 | 1:00–1:40 | **Thanh toán vi mô:** agent gọi giá AVAX **15 lần**, mỗi lần $0,01, mỗi lần chỉ một Voucher ký off-chain | Bộ đếm PASS chạy 1 → 15, **không có giao dịch on-chain nào**; mỗi Receipt hiện giá so với Chainlink |
| 4 | 1:40–2:10 | **Không đạt thì không trả:** bên bán bật chế độ lỗi (giá lệch 20%) → 3 lần FAIL liên tiếp (`ORACLE_DEVIATION`) → Verifier tự đóng phiên | FAIL đỏ ×3; Verifier gửi `closeSession`; Keeper `finalize` |
| 5 | 2:10–2:30 | **Chia tiền:** bên bán nhận $0,15 − 0,5%; người mua được hoàn $0,85 − `sessionFee`; điểm uy tín bên bán cập nhật (15/18 PASS) | Số dư hai ví thay đổi; 1 feedback ERC-8004; tổng cả phiên chỉ ~3 giao dịch cho 18 request |
| 6 | 2:30–2:50 | **Chặn prompt injection:** agent bị lừa đòi mở phiên $20 với bên bán điểm thấp → contract revert `OverPerEscrow` / `BadScore` | Giao dịch bị từ chối; tiền không đi đâu |
| 7 | 2:50–3:00 | **Kết:** so sánh gas: 18 request theo kiểu cũ ≈ 18 × 503k gas; theo phiên ≈ 500k | Một dòng số liệu + lộ trình (số dư dùng chung nhiều bên bán, nhiều Verifier, L1 riêng) |

**Dự phòng:**
- Quay video cả kịch bản trước **28/11** (testnet có thể chập chờn).
- Chuẩn bị sẵn ví đã `registerBuyer`, bên bán đã đăng ký ERC-8004, Verifier đã `addVerifier`.
- `challengeWindow` = 30 giây (D9) để bước 4 → 5 không phải chờ lâu.
- Gói Secure (Policy Wallet) không đưa vào 3 phút chính; nếu còn thời gian hỏi đáp thì demo thêm `pause()`.

---

## 13. Tái sử dụng từ PayCrow

| Thành phần AgentPay | Lấy từ PayCrow | Phải sửa |
|---|---|---|
| `AgentPaySessionEscrow` | `contracts/src/PayCrowEscrow.sol` (fee, limits, test) | Đổi sang phiên: Voucher + SessionVerdict, CLOSING/CHALLENGED, equivocation, VerifierRegistry, trần tiền đang chờ, push có fallback pull |
| Khoảng chờ khiếu nại | `contracts/src/PayCrowEvaluator.sol` (grace period, challenge) | Gộp vào Escrow |
| Đường A | `contracts/src/PayCrowEscrowRouter.sol` | Gộp vào Escrow; `transferWithAuthorization` → `receiveWithAuthorization`; kiểm nonce = hash(params) |
| Verifier | `packages/verification` (AJV schema) | Băm byte thô (sửa lỗi hash-lock); thêm `freshness`, `oracle-deviation`; relay; ký Receipt / SessionVerdict |
| Buyer SDK / MCP | `packages/mcp-server` | Đổi chain; mở/đóng phiên; ký Voucher; tự kiểm lại; đường B |
| Seller SDK | `packages/trust/src/middleware.ts` (`paycrowRequired`) | Tạo 402 `agentpay-session` + spec; kiểm Voucher; ký Delivery |
| Scorer | `packages/trust/src/engine.ts` + `sources/` | **Sửa lỗi viết cứng mainnet**; thêm trần tham khảo, nhạt dần, chống wash trading |
| Facilitator | `packages/x402-bridge` | Thêm scheme `agentpay-session` trên Fuji (D3) |

PayCrow theo giấy phép MIT (tác giả Miguel Castellano): giữ thông báo bản quyền và ghi nguồn trong bài nộp.

---

## 14. Kiến trúc v0.2: Ký quỹ theo phiên

> **[ĐÃ CHỐT 2026-11-12]** Dùng nhóm 3 ở §8.3, chọn **cách 10 (ký quỹ theo phiên)** cho MVP. Cách 11 (số dư trả trước, nhiều bên bán) là bản mở rộng sau MVP, dùng lại cùng các kiểu chữ ký. Cách 12 (L1 riêng) chỉ đưa lên slide.
> Mục này **thay thế** luồng "một lệnh = một escrow" ở §4.1, §5.4–5.8, §6 khi có mâu thuẫn. Luật người mua (§4.10), Policy Wallet (§4.2), uy tín (§4.5) và Spec vẫn giữ nguyên, chỉ đổi đơn vị từ "lệnh" thành "phiên".

### 14.1 Ý tưởng

Một **phiên** = người mua khóa một khoản `cap` (ví dụ $5) cho **một bên bán, một Verifier, một Spec**, dùng trong thời hạn `expiry`.
- **On-chain:** chỉ 2–3 giao dịch cho cả phiên: mở, đóng (có thể gộp chốt).
- **Off-chain:** mỗi request là **một chữ ký** của người mua (Voucher) và một kết quả kiểm định của Verifier (Receipt).
- Cuối phiên, Verifier ký **một SessionVerdict**: bên bán nhận tổng tiền các request **PASS**, phần còn lại về người mua.

Một lệnh lớn đơn lẻ (ví dụ $15) là một phiên có `maxRequests = 1`. Vậy contract chỉ còn **một kiểu ký quỹ**. Đường D (trả thẳng cho bên bán x402 không dùng AgentPay) giữ nguyên.

Đây chính là **kênh thanh toán một chiều** (payment channel) có thêm kiểm định: Voucher mang số tiền **cộng dồn**, nên chỉ cần Voucher mới nhất.

### 14.2 Chữ ký (EIP-712, domain `AgentPay` / `0.2`)

```
Voucher(                    // người mua (hoặc session key) ký, gửi kèm mỗi request
  uint256 sessionId,
  uint32  seq,              // tăng dần từ 1
  uint128 cumulativeAmount, // tổng đã cam kết tới request này, ≤ cap
  bytes32 requestHash       // keccak256(method, url, body) của request seq
)

Receipt(                    // off-chain, Verifier ký, gửi cho cả hai bên sau mỗi request
  uint256 sessionId, uint32 seq, bytes32 requestHash, bytes32 bodyHash,
  uint8 outcome, uint16 reasonCode, uint128 amount
)

SessionVerdict(             // Verifier ký khi đóng phiên
  uint256 sessionId,
  bytes32 specHash,
  uint32  lastSeq,          // phải bằng seq của Voucher nộp kèm
  uint32  passCount, uint32 failCount, uint32 inconclusiveCount,
  uint128 passedAmount,     // tổng amount các Receipt PASS
  bytes32 receiptsRoot,     // Merkle root của các Receipt, để đối chiếu và khiếu nại
  uint64  closedAt
)
```

`Delivery` của bên bán thành `Delivery(sessionId, seq, requestHash, bodyHash, specHash)` (Spec §6.3). Chống equivocation vẫn như cũ, theo từng `(sessionId, seq)`.

### 14.3 Contract `AgentPaySessionEscrow`

| Hàm | Ai gọi | Làm gì |
|---|---|---|
| `openWithAuthorization(params, salt, auth, scoreAtt)` | Facilitator (EOA) | `nonce = keccak256(params, salt)`; **`params.verifier` phải đang ACTIVE trong VerifierRegistry** (không thì revert `UnknownVerifier`); kiểm trần tiền đang chờ của Verifier; kiểm luật người mua với **`cap`**; `USDC.receiveWithAuthorization(cap)`; tạo phiên OPEN |
| `openFromWallet(params)` | Policy Wallet | `transferFrom(cap)`, tạo phiên OPEN |
| `topUp(sessionId, auth)` | Facilitator / ví | Nạp thêm vào `cap` (tùy chọn, sau MVP) |
| `closeSession(sessionId, voucher, buyerSig, verdict, verifierSig)` | Bất kỳ ai (thường là Verifier) | Kiểm chữ ký người mua và Verifier; **Verifier của phiên chưa bị thu hồi** (không thì revert, phiên chờ `refund`); `verdict.lastSeq == voucher.seq`; **`passedAmount ≤ voucher.cumulativeAmount ≤ cap`**; `now ≤ expiry + VERDICT_GRACE`. Nếu `challengeWindow = 0` thì chốt luôn, không thì sang CLOSING |
| `closeEmpty(sessionId, verdict, verifierSig)` | Bất kỳ ai | Phiên chưa có request nào: hoàn toàn bộ, không đổi uy tín |
| `challenge(...)`, `proveEquivocation(...)` | Như §4.1 | Theo từng `(sessionId, seq)` |
| `finalize(sessionId)` | Bất kỳ ai | Hết khoảng chờ → **chuyển thẳng** `passedAmount − fee` cho bên bán và `cap − passedAmount − sessionFee` cho người mua (push, lỗi thì sang `withdrawable`, cách 2 ở §8.3); ghi **một** feedback ERC-8004 cho cả phiên |
| `refund(sessionId)` | Bất kỳ ai | Quá `expiry + VERDICT_GRACE` mà chưa đóng → hoàn toàn bộ cho người mua, **không đổi uy tín** |

**VerifierRegistry** (nằm trong contract, chống lộ khóa Verifier, xem V1):

| Hàm | Ai gọi | Làm gì |
|---|---|---|
| `addVerifier(addr, maxInFlight)` | Admin (sau MVP: có timelock) | Đưa Verifier vào danh sách đã duyệt, đặt trần tiền đang chờ |
| `revokeVerifier(addr)` | Admin hoặc guardian, **có hiệu lực ngay** | Từ đó contract từ chối mọi chữ ký của khóa này: không mở phiên mới, không nhận `closeSession`. Phiên đang mở chờ hết hạn rồi `refund` toàn bộ cho người mua, không đổi uy tín bên bán |
| `pause()` | Admin hoặc guardian | Dừng mở phiên mới trên toàn hệ thống (vẫn cho `refund`) |

Đổi khóa = `addVerifier(khóa mới)` rồi `revokeVerifier(khóa cũ)`. Phiên cũ không chuyển sang khóa mới được, vì Verifier chốt theo từng phiên (V26).

**Bất biến quan trọng:**
- Bên bán không bao giờ nhận quá số người mua đã ký trong Voucher, kể cả khi Verifier gian lận.
- Tổng tiền ra = `cap` (bên bán + người mua + phí), không có tiền kẹt lại.

**Trạng thái:** `OPEN → (closeSession) → CLOSING → (finalize) → SETTLED`; `OPEN → (refund sau hạn) → REFUNDED`; `CLOSING → (challenge) → CHALLENGED → (resolve) → SETTLED`.

### 14.4 Luồng

```
Người mua             Bên bán (SDK)            Verifier (relay)          Chain
   │ GET /price ───────►│                          │                        │
   │◄── 402 scheme agentpay-session {seller, agentId, verifier, specHash,   │
   │        pricePerRequest, minCap, maxExpiry}                             │
   │ kiểm luật, ký EIP-3009 cho cap ─► Facilitator ── openWithAuthorization ►│ OPEN, sessionId
   │                                                                         │
   │ ── request #1 + Voucher(seq 1, cum $0,01) ─►│                          │
   │                    │ kiểm Voucher: chữ ký, seq, cum ≤ cap, đủ giá       │
   │                    │── body + Delivery ──────►│ chạy Spec               │
   │◄───────────── body + Receipt(PASS) ──────────│                          │
   │ ── request #2 + Voucher(seq 2, cum $0,02) ─►│ ...                      │
   │      ... (Receipt FAIL thì request đó không tính tiền cho bên bán)     │
   │ dừng / hết cap / hết hạn / quá K lần FAIL                               │
   │                                               │── closeSession ───────►│ CLOSING
   │                                               │   (Voucher mới nhất + SessionVerdict)
   │                                        Keeper ── finalize ────────────►│ SETTLED: chia tiền,
   │                                                                         │ 1 feedback ERC-8004
```

- **Ai giữ Voucher mới nhất:** Verifier (vì là relay, thấy mọi request) và bên bán. Một trong hai nộp `closeSession`.
- **Khi nào đóng:** người mua báo dừng, hết `cap`, hết `expiry` (mặc định 1 giờ, tối đa 24 giờ), hoặc **K lần FAIL liên tiếp** (mặc định K = 3) thì Verifier tự đóng để bảo vệ người mua.
- **Trả trước hay trả sau:** người mua ký Voucher **trước** khi nhận dữ liệu (bên bán yên tâm). Người mua vẫn được bảo vệ vì chỉ request PASS mới tính vào `passedAmount`.
- **Uy tín:** một feedback mỗi phiên, giá trị = tỉ lệ PASS (0–100), trọng số theo `passedAmount` (Q16). Thêm điểm âm nặng nếu FAIL ≥ 50%.

### 14.5 Kinh tế (ước tính, chưa đo)

| Giao dịch | Ước tính gas | Căn cứ |
|---|---|---|
| `openWithAuthorization` | ~250k | Gần bằng `fundWithAuthorization` đã đo (248k) |
| `closeSession` (2 chữ ký, ghi kết quả) | ~90–110k | `submitVerdict` đã đo 70k + thêm một lần xác minh chữ ký |
| `finalize` (2 lần chuyển USDC + 1 feedback) | ~160–190k | `finalize` đã đo 133k + một lần chuyển thêm, bỏ được `withdraw` |
| **Cả phiên** | **~500–550k ≈ $0,025–0,045** | Nếu `challengeWindow = 0` gộp close + finalize: ~450k |

Chia cho N request: 100 request → khoảng **5k gas/request**; 1.000 request → khoảng 0,5k.

**[ĐÃ CHỐT 2026-11-12, D13–D14] Mô hình phí mới** (vì phí % không đủ bù gas khi phiên có tổng giá trị nhỏ, xem nhận xét ở §8.3):
- **Phí bảo vệ cố định mỗi phiên** `sessionFee` (đề xuất $0,03–0,05), **người mua trả**, trừ vào phần hoàn lại. Đây là "phí bảo hiểm": không đạt thì không mất tiền mua.
- Cộng **0,5% trên `passedAmount`**, trừ vào phần của bên bán (như cũ).
- Ví dụ: phiên $5 gồm 500 request × $0,01, tất cả PASS: người mua trả $5 + $0,04; bên bán nhận $4,975; AgentPay thu $0,065, gas khoảng $0,035 → **có lời**.
- Phiên rất nhỏ (tổng < ~$0,50) thì phí cố định chiếm tỉ lệ lớn. SDK nên **gợi ý trả thẳng (đường D)** khi người mua chỉ cần vài request.

### 14.6 Rủi ro mới

| # | Rủi ro | Xử lý |
|---|---|---|
| S1 | Verifier + bên bán thông đồng, khai mọi request đều PASS | Bị chặn trên bởi Voucher (không lấy quá số người mua đã ký). Người mua có Receipt từng request: Receipt FAIL mà `receiptsRoot` ghi PASS → bằng chứng Verifier gian lận (sau MVP: `proveReceiptMismatch` với Merkle proof). Trần `maxInFlightPerVerifier` vẫn áp |
| S2 | Bên bán nộp Voucher cũ (số nhỏ hơn) | Không có lợi cho bên bán. Contract bắt `lastSeq == voucher.seq` để Verdict và Voucher khớp nhau |
| S3 | Phát lại Voucher sang phiên khác hoặc contract khác | Có `sessionId` + EIP-712 domain (chainId, địa chỉ contract) |
| S4 | Người mua ký Voucher vượt `cap` | Bên bán từ chối phục vụ. Contract kẹp `cumulativeAmount ≤ cap` |
| S5 | Verifier không đóng phiên → bên bán mất tiền các request đã PASS | Verifier ký SessionVerdict tạm (checkpoint) mỗi M request và gửi cho bên bán, để bên bán tự nộp `closeSession` được. Quá hạn mà không ai đóng mới hoàn người mua |
| S6 | Tiền bị khóa lâu | `expiry` tối đa 24 giờ. Người mua có thể yêu cầu đóng sớm bất cứ lúc nào |
| S7 | Hạn mức ngày bị trừ hết `cap` dù chỉ dùng một phần | MVP: trừ `cap` lúc mở phiên (an toàn). Sau MVP: cộng lại phần hoàn vào token bucket (Q26) |
| S8 | Lộ khóa EOA giữa phiên | Voucher của kẻ gian chỉ trả cho **đúng bên bán của phiên**, và chỉ request PASS mới mất tiền. Thiệt hại tối đa = `cap` (riêng phần tiền trong phiên) |
| S9 | Verifier phải nằm trên đường đi của mọi request (tăng độ trễ, là điểm lỗi duy nhất) | Đã có từ thiết kế relay (Q14). Ghi rõ là đánh đổi; sau MVP cho nhiều Verifier |

### 14.7 Câu hỏi mới

| # | Câu hỏi | Đề xuất |
|---|---|---|
| Q25 | ~~x402 đã có scheme trả theo lô chưa?~~ **Đã tra (§11.1):** có `batch-settlement` (chưa có trên Avalanche, không có kiểm định) | Bám theo mô hình của `batch-settlement`; đọc `x402BatchSettlement.sol` để chốt dùng lại contract hay tự viết |
| Q26 | Phần tiền hoàn có được cộng lại vào hạn mức ngày không? | MVP: không |
| Q27 | `sessionFee` bao nhiêu, ai trả? | $0,03–0,05, người mua trả |
| Q28 | Receipt từng request có cần đưa lên chain khi khiếu nại không? | MVP: chỉ lưu off-chain + `receiptsRoot`; hàm khiếu nại theo Merkle proof để sau |

### 14.8 Ảnh hưởng tới kế hoạch MVP

- Contract: thay `AgentPayEscrow` bằng `AgentPaySessionEscrow` (khối lượng tương đương, ít trạng thái hơn vì đếm theo phiên).
- Seller SDK: thêm kiểm Voucher (chữ ký, seq, cộng dồn) cho mỗi request. **Đây là phần thêm việc nhiều nhất.**
- Buyer SDK / MCP: giữ phiên mở, ký Voucher cho mỗi request, quyết định khi nào đóng.
- Verifier: thêm ký Receipt, gom SessionVerdict, tự đóng khi quá K lần FAIL.
- Demo (§12.5): bước 2–3 đổi thành "một phiên $1, agent gọi giá 20 lần. 15 lần PASS, rồi bên bán chuyển sang chế độ lỗi, 3 lần FAIL liên tiếp → phiên tự đóng. Bên bán nhận $0,15, người mua được hoàn phần còn lại". Màn này cho thấy cả **thanh toán vi mô** lẫn **không đạt thì không trả**, mạnh hơn bản cũ.
