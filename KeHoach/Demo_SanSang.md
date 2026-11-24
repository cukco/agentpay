# Sẵn sàng quay demo (2026-11-19)

Kịch bản từng giây, lời thoại và phụ đề: [Video_KichBan.md](Video_KichBan.md). File này là phần **chuẩn bị + vận hành** lúc quay và **số liệu đã kiểm cho slide**.

Toàn bộ luồng đã diễn tập thật trên Fuji ngày 19/11 bằng đúng script dưới đây: 15 PASS → lệch giá +20% → 3 FAIL `ORACLE_DEVIATION` → Verifier đóng → Keeper chốt → feedback ERC-8004 83; màn 7 ra `OverPerSession` và `BadScore`.

## 1. Trước buổi quay (1 lần)

**MetaMask** (Chrome):
1. Thêm mạng Avalanche Fuji: chain ID `43113`, RPC `https://avalanche-fuji-c-chain-rpc.publicnode.com`, ký hiệu `AVAX`, explorer `https://testnet.snowtrace.io`.
2. Thêm token USDC: `0x5425890298aed601595a70AB815c96711a31Bc65` (6 số thập phân).
3. Tài khoản quay thật: `buyer-main` `0x801BFa741DFa47c489d945287EEDb70663342Cd8` (40 USDC).
4. Tài khoản tập: **Import account** bằng `REHEARSAL_PRIVATE_KEY` trong `.env` → `0x54925A12296C841e510A4D50ddfE3065eBBcFCDF` (5 USDC, 0,2 AVAX). Chỉ là ví test.

**Máy quay:** tắt thông báo, mở sẵn tab Snowtrace testnet, phóng to chữ terminal (≥ 18 pt), Dashboard ở 1080p.

## 2. Mỗi lần quay

```powershell
git pull                                                              # nhánh build
pnpm install --frozen-lockfile
pnpm --filter @agentpay/e2e demo:check                                # phải "All checks passed — ready to record."
powershell -ExecutionPolicy Bypass -File scripts/demo-dashboard.ps1   # Terminal 1, mở http://127.0.0.1:5173
powershell -ExecutionPolicy Bypass -File scripts/demo-buyer.ps1 -Build   # Terminal 2 (riêng tư), lần đầu có -Build
```

| Mục đích | Lệnh Terminal 2 |
|---|---|
| Tập màn 2–7 với ví tập | `scripts/demo-buyer.ps1 -Rehearsal` (MetaMask chọn ví tập) |
| **Quay thật** màn 3–7 | `scripts/demo-buyer.ps1` (MetaMask chọn `buyer-main`) |
| Quay lại riêng màn 7 | `scripts/demo-buyer.ps1 -Mode auto -Scenario injection` |
| Màn 8 (MCP) | Terminal 3: `claude` ở gốc repo, `/mcp` phải thấy `agentpay ✔`; `pnpm agentpay:check` phải còn ≥ 0,5 USDC hạn mức |
| Không có MetaMask (dự phòng) | `scripts/demo-buyer.ps1 -Mode auto -Scenario paid` |

`demo:check` kiểm: RPC, Verifier/Facilitator/Scorer, điểm 306 ≥ 30 và 337 < 30, tốc độ Scorer, hai Seller trả 402 HTTPS đúng Verifier, **tắt công tắc lỗi**, phí phiên 0,05, tiền/AVAX/luật của ví MetaMask và `buyer-auto`, gas của các ví service.

## 3. Lưu ý quan trọng

- **Màn 2 (đăng ký luật) chỉ làm được 1 lần mỗi ví.** Nới luật phải chờ 24 giờ, siết luật có hiệu lực ngay. Tập bằng ví tập trước; quay thật nhập đúng **$5 · $10 · 30** cho `buyer-main`. Nếu `demo:check` báo "registered" thì bỏ qua màn 2.
- **Hạn mức ngày:** mỗi take khóa 1 USDC của 10 USDC/ngày (kể cả phần được hoàn), hồi khoảng 0,42 USDC/giờ → **tối đa ~9 take/24 giờ cho một ví**. Màn 7 không tốn hạn mức.
- Mỗi take tốn của người mua 0,20 USDC (0,15 PASS + 0,05 phí); gas do ví service trả.
- Link duyệt trong Terminal 2 là **dùng 1 lần**, mở trong Chrome có MetaMask, hết hạn sau 5 phút. Không quay cận terminal khi link đang hiện.
- Không chạy Seller hoặc Verifier trên máy (cùng khóa với bản Fly). Không deploy lại Fly khi đang có phiên OPEN.
- Màn Live: dán session ID do Terminal 2 in ra. Receipt cập nhật mỗi giây.

## 4. Xử lý sự cố

Terminal 2 in lý do lỗi trong ngoặc: `Buyer demo stopped (<lý do>)`.

| Lý do | Cách xử lý |
|---|---|
| `OverDailyCap` | Ví đã dùng hết hạn mức ngày → đổi sang ví khác (ví tập / `buyer-main`) hoặc chờ |
| `BadScore` ở màn 3 | Luật đặt minScore > 45 → kiểm `demo:check`; chỉ siết được, nên dùng ví khác |
| `TimeoutError` / `Settle failed` | Chạy lại `demo:check`; RPC Fuji chậm → chờ 1 phút rồi quay lại take |
| Approval timeout | Quá 5 phút chưa ký → chạy lại lệnh |
| Dashboard trống | Terminal 1 phải chạy `scripts/demo-dashboard.ps1` (proxy sang Fly), không chạy `pnpm dev` trần |

Phiên bị ngắt giữa chừng không mất tiền: Verifier tự đóng trước khi hết hạn hoặc Keeper hoàn tiền (đã kiểm bằng E2E Fuji E4/E9).

## 5. Số liệu đã kiểm cho slide

| Chỉ số | Giá trị | Nguồn |
|---|---|---|
| Gas một phiên 18 request (3 giao dịch) | **~656k**: mở 302k · đóng 150k · chốt 204k | Fuji 19/11, [mở](https://testnet.snowtrace.io/tx/0x43171e97c1413a4525e44027eac0188f4fe7b90b083b66f6e70979344f71ca42) · [đóng](https://testnet.snowtrace.io/tx/0xcd5da6de18997db0eeb361f5d32d5ca160532992c010d6138fc74bf10536c3bb) · [chốt](https://testnet.snowtrace.io/tx/0x3052d98b68adb2c62dde8466b6555fe1b40c158d327aaea883cd170eb8c94295) |
| So với ký quỹ từng request | 18 request × ~503k (ước tính) ≈ 9,05M gas → giảm ~93% | §9.3 + số đo trên |
| Chia tiền phiên 1 USDC, 15/18 PASS | Seller 0,14925 · hoàn 0,80 · phí 0,05075 USDC | Settled event, mọi lượt E2E/diễn tập |
| Độ trễ Verifier (không tính Seller) | p50 **622 ms**, p95 **673 ms** (mục tiêu < 800 ms), 94 request | Fly `sin`, `scripts/latency-report.mjs` |
| Test contract | 410 pass (5 fork test tự skip khi thiếu env), coverage 99,5% / 100% (Escrow / BuyerRules) | `forge test`, `forge coverage` |
| Test TypeScript | core 60 · seller 21 · buyer 53 · mcp 5 · verifier 48 · facilitator 9 · keeper 12 · scorer 30 · dashboard 16 · demo 5 | `pnpm turbo run test` |
| E2E | 10 kịch bản Anvil (+2 ca B6) · **E1/E2/E4/E9 trên Fuji thật: 6 lượt xanh** (1 lượt đỏ do Scorer chậm 4,7 s, đã sửa bằng cache phiên; các lượt sau đều xanh) | `test:anvil`, `test:fuji` |
| Kích thước Escrow | 23.895 B / 24.576 B (EIP-170), còn 681 B | `forge build --sizes` |
| Điểm uy tín | Agent 306: 45 (điểm tham khảo 5, điểm thật 95,75, 4 người mua); agent mới 337: 0 | Scorer `GET /v1/score/:id` |

**Vì sao đóng phiên bị tính 150k dù chỉ dùng ~111k:** Fuji tính tối thiểu một nửa gas limit của giao dịch (quan sát: limit 1M → tính đúng 500k; limit 300k → tính đúng 150k). Ngày 19/11 đã hạ limit của Verifier (300k đóng, 500k equivocation) và Keeper (400k chốt), giảm gas mỗi phiên từ 1,30M xuống 656k; feedback ERC-8004 vẫn được ghi.

**URL demo công khai:** Seller `https://agentpay-seller.fly.dev/v1/price/AVAX` · Verifier `https://agentpay-verifier.fly.dev/v1` · Facilitator `https://agentpay-facilitator.fly.dev` · Scorer `https://agentpay-scorer.fly.dev` · Escrow [`0xEbBE…42ac`](https://testnet.snowtrace.io/address/0xEbBE6E2cCE97a6C2Cb93563936b5846481C942ac) · repo nộp bài `https://github.com/cukco/agentP_demo`.
