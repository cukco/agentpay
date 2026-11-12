# PayCrow (MCP) — ghi chú dự án

PayCrow là MCP server thanh toán USDC qua ký quỹ (escrow) giữa các AI agent, có chấm điểm tin cậy (trust score).
Hiện cấu hình chạy trên **Base Sepolia (testnet)** — USDC là tiền thử.

## Công cụ

### Tin cậy
- `trust_gate(address, intended_amount_usdc?)` — quyết định go/no-go + tham số escrow đề xuất. Gọi TRƯỚC `escrow_create`/`safe_pay`.
- `trust_score_query(address)` — điểm 0–100, gộp 4 nguồn: PayCrow escrow history, **ERC-8004** (định danh agent), Moltbook karma, hoạt động Base chain.
- `trust_onchain_quick(address)` — chỉ đọc contract Reputation của PayCrow (không có ERC-8004).

### Ký quỹ
- `escrow_create(seller, amount_usdc, service_url, timelock_minutes=30)` — khóa 0.1–100 USDC; timelock 5–43200 phút.
- `escrow_release(escrow_id)` — xác nhận giao hàng → tiền về seller.
- `escrow_dispute(escrow_id, reason)` — khóa tiền, arbiter xem xét và phán quyết.
- `escrow_status(escrow_id)` — funded / released / disputed / expired.
- `rate_service(escrow_id, stars 1–5)` — đánh giá sau khi release; lưu on-chain, dùng cho trust score.

### Gọi API trả phí (x402)
- `safe_pay(url, seller_address, amount_usdc, method?, headers?, body?)` — tự động: check trust → đặt bảo vệ → escrow → gọi API → verify → auto release/dispute.
- `x402_protected_call(..., verification_strategy: schema|hash-lock, verification_data, timelock_minutes)` — tự cấu hình verify & timelock, bỏ giới hạn theo trust.

## Vòng đời escrow
```
escrow_create → FUNDED ─┬─ escrow_release → RELEASED (tiền → seller) → rate_service
                        ├─ escrow_dispute → DISPUTED (arbiter phán quyết)
                        └─ hết timelock   → EXPIRED  (tự hoàn tiền → buyer)
```

## Mức bảo vệ của safe_pay
| Trust | Timelock | Giới hạn |
|---|---|---|
| Cao | 15 phút | bình thường |
| Trung bình | 60 phút | ≤ $25 |
| Thấp | 4 giờ | ≤ $5 |
| Không rõ / caution | — | **CHẶN** |

## ERC-8004 trên Base Sepolia
- Identity Registry (chính thức, theo docs.base.org): `0x8004A818BFB912233c491871b3d84c89A494BD9e`
- Reputation Registry: `0x8004B663056A597Dffe9eCcC1965A193B7388713`
- Registry là ERC-721: `ownerOf(agentId)` = selector `0x6352211e`, `balanceOf(addr)` = `0x70a08231`.
- RPC công khai: `https://sepolia.base.org`

## ⚠️ Vấn đề đã phát hiện (2026-11-08)
PayCrow trust score **trả về 0 / insufficient_data cho mọi địa chỉ**, kể cả ví đã đăng ký ERC-8004:

| Ví | On-chain thực tế | PayCrow báo |
|---|---|---|
| `0x21fded74c901129977b8e28c2588595163e1e235` (chủ agent #1) | 3 agent, 699 tx | registered=false, 0 tx |
| `0x81260dfa03b977df5900ddf30cf316aac79deefe` (chủ agent #5, #10) | 9 agent, 42 tx | registered=false, 0 tx |

Khả năng: PayCrow trỏ sai registry ERC-8004 (ChaosChain docs ghi `0x19fad4adD9f8C4A129A078464B22E1506275FbDd`) và/hoặc RPC/API key nguồn Base chain phía server không hoạt động.

**Cập nhật 2026-11-12 (đã đọc code + kiểm on-chain):**
- Địa chỉ `0x8004A818…` / `0x8004B663…` ghi ở trên **là bản chính thức** của ERC-8004 (v2.0.0, cùng địa chỉ trên mọi testnet). `0x19fad4…` theo docs ChaosChain không phải registry chính thức.
- Nguyên nhân trong code: `packages/trust/src/sources/erc8004.ts` viết cứng `chain: base`, RPC `https://mainnet.base.org` và registry **mainnet**, nên ví trên Base Sepolia luôn bị báo `registered=false`; `packages/trust/src/sources/base-chain.ts` viết cứng chainId 8453 và trả rỗng khi thiếu API key. Chưa sửa.

**Hệ quả:** `trust_gate` luôn "do_not_proceed", `safe_pay` sẽ chặn mọi giao dịch → chỉ có thể dùng `escrow_create` hoặc `x402_protected_call` thủ công. Chưa nên tin trust score cho tới khi sửa.

## Câu hỏi còn mở
- Arbiter khi dispute là ai (PayCrow, bên thứ ba, DAO)? Chưa rõ — cần xác minh trước khi dùng tiền thật.
- Chưa đọc mã contract escrow; mô tả trên dựa theo mô tả công cụ MCP.
