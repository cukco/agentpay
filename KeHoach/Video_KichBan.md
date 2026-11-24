# D7 — Kịch bản video 3 phút

Bản nháp 2026-11-19, dựa trên SystemDesign §14.5 và `demo/README.md` ở nhánh C.
Chưa quay/chưa có giao dịch Fuji của lượt demo này. Không thay bằng hash hoặc số dư giả.

## Điều kiện trước khi quay

Hướng dẫn đầy đủ (checklist, ví tập, xử lý sự cố, số liệu slide): [Demo_SanSang.md](Demo_SanSang.md).

- Toàn bộ service chạy trên Fly, code `build`: Seller 306 (điểm ~45–47, thay đổi theo lịch sử), Seller điểm thấp 337 (0 điểm), Verifier + Keeper, Facilitator, Scorer. **Không chạy Seller hoặc Verifier trên máy.**
- `buyer-main` là ví MetaMask của người dùng (chưa đăng ký luật, làm ở màn 2). `buyer-auto` đã đăng ký 5 USDC/phiên, 10 USDC/ngày, minScore 30 (admin `buyer-main`), dùng cho màn 7.
- Mỗi take khóa 1 USDC hạn mức ngày (10 USDC/24 giờ, kể cả phần được hoàn) → tối đa khoảng 9 take/ngày cho một ví.
- `sessionFee` trên chain = 0,05 USDC, `feeBps` = 50, challenge window 30 giây → số tiền ở màn 6 đúng như kịch bản.

## Chuẩn bị terminal (ngoài video)

```powershell
pnpm --filter @agentpay/e2e demo:check                                   # phải "All checks passed"
powershell -ExecutionPolicy Bypass -File scripts/demo-dashboard.ps1      # Terminal 1 → http://127.0.0.1:5173
powershell -ExecutionPolicy Bypass -File scripts/demo-buyer.ps1          # Terminal 2 (riêng tư) → màn 3–7
```

`demo-buyer.ps1` tự chạy lại `demo:check` rồi chạy `--mode approve --calls 18 --scenario all`. Tập trước bằng `-Rehearsal` (ví MetaMask tập), quay riêng màn 7 bằng `-Mode auto -Scenario injection`.

## Từng màn

Cập nhật 19/11 tối: màn 8 quay như **người lạ** cài MCP từ repo public `agentP_demo` (thư mục mới `Desktop
guoi-la`, ví agent mới tạo bằng `pnpm agentpay:wallet`, USDC từ faucet.circle.com). Đoạn cài 8a–8c tua nhanh ×4–×8. Màn 3–7 chạy liền một lệnh; demo tự gửi lại request nếu Verifier báo `INCONCLUSIVE · Chainlink chậm` (không tính tiền).

| Thời gian | Màn hình, người thao tác | Thao tác/lệnh | Lời thoại tiếng Việt | Chữ trên màn hình |
|---|---|---|---|---|
| 00:00–00:15 | 1 · Slide vấn đề | Slide 2 | AI agent đã tự mua được API. Nhưng dữ liệu sai vẫn bị trả tiền, còn ký quỹ từng request thì tốn quá nhiều giao dịch. | Không đạt thì không trả |
| 00:15–00:30 | 2 · Dashboard tab Luật + MetaMask (`buyer-main`) | Kết nối ví → 5 · 10 · 30 → Đăng ký luật → Confirm | Con người đặt luật trên chain: tối đa năm đô mỗi phiên, mười đô mỗi ngày, chỉ mua bên bán có điểm uy tín từ ba mươi. Agent không tự nới được. | $5/phiên · $10/ngày · điểm ≥ 30 |
| 00:30–00:42 | 3 · Terminal 2 + trang duyệt | `scripts/demo-buyer.ps1` → mở link → Sign | Agent xin mở một phiên một đô. Tôi duyệt đúng một lần; USDC vào ký quỹ trên Escrow. | 1 lần duyệt · $1 ký quỹ |
| 00:42–01:02 | 4 · Dashboard Theo dõi phiên (dán session ID) | 15 request tự chạy (tua nhanh) | Mỗi request một cent, ký Voucher off-chain. Verifier kiểm giá với Chainlink và ký Receipt: mười lăm lượt PASS, không tốn giao dịch nào. | PASS 1 → 15 · $0,01/request |
| 01:02–01:27 | 5 · Dashboard (FAIL, CLOSING); cắt đoạn chờ Keeper | Tự động: `Seller fault enabled…` | Để mô phỏng, bên bán cố tình báo giá sai hai mươi phần trăm. Kiểm định không đạt nên không trả tiền; ba lỗi liên tiếp, phiên tự đóng. | FAIL ×3 · ORACLE_DEVIATION · $0 |
| 01:27–01:45 | 6 · Terminal (dòng tiền) → Snowtrace (Settled) → Dashboard điểm uy tín | Bấm "Xem giao dịch ↗" | Bên bán nhận 0,14925 USDC, người mua được hoàn 0,80, phí 0,05075 — đúng một đô. Điểm uy tín ERC-8004 được ghi on-chain. | Seller 0,14925 · Hoàn 0,80 · Phí 0,05075 |
| 01:45–02:00 | 7 · Terminal 2 | Tự động: `Policy rejected …` | Agent bị lừa xin phiên hai mươi đô: chặn. Mua từ bên bán điểm thấp: chặn. Không đồng nào bị khóa. | OverPerSession · BadScore |
| 02:00–02:20 | 8a–8c · Terminal mới (người lạ), tua nhanh | `git clone https://github.com/cukco/agentP_demo.git nguoi-la` → `cd nguoi-la` → `pnpm install --frozen-lockfile` → `pnpm agentpay:build` → `pnpm agentpay:wallet` → faucet.circle.com (Fuji) → `pnpm agentpay:check` | Giờ tôi là một developer bất kỳ. Tải AgentPay từ GitHub, một lệnh tạo ví agent, nạp USDC test từ faucet — không cần khóa hay cấu hình của nhóm. | github.com/cukco/agentP_demo · 5 phút cài đặt |
| 02:20–02:50 | 8d · Claude Code trong `nguoi-la` | `claude mcp add agentpay -- node <đường dẫn agentpay:wallet in ra>` → `claude` → *"Dùng agentpay mua giá AVAX từ https://agentpay-seller.fly.dev/v1/price/AVAX và cho tôi xem receipt"* → Yes | Và Claude tự trả tiền cho API qua AgentPay: mở phiên, trả một cent, nhận Receipt PASS — chỉ trả khi dữ liệu đạt kiểm định. Cursor, Gemini hay Copilot cấu hình tương tự. | AI thật · MCP · PASS $0,01 |
| 02:50–03:00 | 9 · Slide kết | Slide kinh tế/lộ trình | Mười tám request chỉ cần ba giao dịch, khoảng 0,66 triệu gas. Mã nguồn và hướng dẫn MCP ở github.com/cukco/agentP_demo. | 18 request · 3 giao dịch · ~0,66M gas · github.com/cukco/agentP_demo |

**Màn 8e (tùy chọn, nếu đủ thời lượng hoặc cho video phụ):** nạp ~0,05 AVAX cho ví agent, import `~/.agentpay/agent-wallet.key` vào MetaMask, chạy `scripts/demo-dashboard.ps1` trong `nguoi-la`, đăng ký luật 5 · 10 · 30, rồi hỏi Claude *"Mua từ https://agentpay-low-seller.fly.dev/v1/price/AVAX"* → `rule: BadScore`. Ví chưa đăng ký chỉ có luật mặc định 20 USDC/phiên nên không có BadScore.

## Quy tắc dựng

- Mỗi màn quay ít nhất 2 take; thu tiếng riêng. Màn ví phải đọc được seller, cap, chain và hành động.
- Nếu đọc được sessionFee khác $0,05, sửa lời thoại/số tiền màn 5 theo receipt. Công thức:
  sellerFee=floor(150000*feeBps/10000); seller=150000-sellerFee;
  buyer=1000000-150000-sessionFee; totalFee=sessionFee+sellerFee (USDC base units).
- Gắn hash thật của giao dịch mở và finalize; link explorer phải đúng mạng.
- Nếu dùng Anvil fork, ghi rõ “Anvil fork Fuji”. Nếu dùng mock registries/token, ghi rõ “Anvil local — mock token/registries”, không gọi là Fuji thật.
- Gas: nói "khoảng 0,66 triệu gas" (đo Fuji 19/11: 656k và 669k ở hai lượt; mở ~302k, đóng 150k, chốt ~204k). 617k ở §9.3 là gas thực thi; Fuji tính tối thiểu một nửa gas limit nên đóng phiên bị tính 150k.
- Các số tiền và gas là ví dụ/số đo đã ghi trong tài liệu, không phải bằng chứng lượt demo chưa quay.
- Có phụ đề VI/EN trong `demo/subtitles.vi.srt` và `demo/subtitles.en.srt`; chỉnh timing theo take cuối.
