# D7 — Kịch bản video 3 phút

Bản nháp 2026-11-19, dựa trên SystemDesign §14.5 và `demo/README.md` ở nhánh C.
Chưa quay/chưa có giao dịch Fuji của lượt demo này. Không thay bằng hash hoặc số dư giả.

## Điều kiện trước khi quay

Hướng dẫn đầy đủ (checklist, ví tập, xử lý sự cố, số liệu slide): [Demo_SanSang.md](Demo_SanSang.md).

- Toàn bộ service chạy trên Fly, code `build`: Seller 306 (45 điểm), Seller điểm thấp 337 (0 điểm), Verifier + Keeper, Facilitator, Scorer. **Không chạy Seller hoặc Verifier trên máy.**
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

| Thời gian | Màn hình, người thao tác | Thao tác/lệnh | Lời thoại tiếng Việt | Chữ trên màn hình |
|---|---|---|---|---|
| 00:00–00:20 | Slide vấn đề; D nói | Chuyển slide 2, không gõ lệnh | Agent có thể mua API tự động, nhưng dữ liệu sai vẫn có thể làm mất tiền. Ký quỹ từng request lại tốn quá nhiều giao dịch. AgentPay gộp thanh toán theo phiên và kiểm định từng kết quả. | Không đạt thì không trả |
| 00:20–00:40 | Dashboard + MetaMask; D thao tác, A kiểm chain | Kết nối Fuji → nhập $5, $10, 30 → Đăng ký luật → xác nhận ví | Người dùng đặt giới hạn cho ví EOA: năm đô mỗi phiên, mười đô mỗi ngày, điểm tối thiểu ba mươi. Siết luật có hiệu lực ngay; nới luật phải chờ. | $5/phiên · $10/ngày · minScore 30 |
| 00:40–01:00 | Terminal riêng + trang approve; C thao tác | `scripts/demo-buyer.ps1`; mở URL approve riêng trong Chrome có MetaMask | Tôi duyệt một phiên một đô, thấy rõ bên bán, giá và hạn mức. Agent chỉ giữ khóa tạm để ký Voucher trong phiên; Facilitator khóa USDC vào Escrow. | 1 lần duyệt · $1 được ký quỹ |
| 01:00–01:40 | Dashboard Live, Buyer terminal; C thao tác | D nhập sessionId do CLI in ra; để 15 request PASS tự chạy | Mỗi request giá một cent. Mười lăm kết quả đạt kiểm định được ghi bằng Receipt có chữ ký. Các request dùng Voucher off-chain; không cần một giao dịch chain cho mỗi lần gọi. | PASS 1 → 15 · $0,01/request |
| 01:40–02:10 | Dashboard Live + log đã che; C thao tác, B theo dõi | Demo tự bật lỗi +20% từ request 16; chờ 3 FAIL, closeSession và Keeper finalize | Khi giá bên bán lệch hai mươi phần trăm, kiểm định không đạt. Ba lần lỗi liên tiếp đóng phiên. Bên bán chỉ được tính tiền phần PASS; Keeper chốt sau cửa sổ khiếu nại. | FAIL ×3 · ORACLE_DEVIATION |
| 02:10–02:30 | Số dư + event FeedbackGiven; D nói, A mở explorer | Mở hash close/finalize thật; đối chiếu log và số dư | Với phí phiên năm cent và phí bên bán không phẩy năm phần trăm, bên bán nhận 0,14925 USDC, người mua nhận lại 0,80. Tổng phí 0,05075; tổng đúng một USDC. Feedback phiên phản ánh 15 trên 18 request PASS. | Seller 0,14925 · Buyer 0,80 · Fee 0,05075 USDC |
| 02:30–02:50 | Buyer auto + Dashboard; C thao tác | Tự chạy sau màn 6 (`--scenario all`); quay riêng: `scripts/demo-buyer.ps1 -Mode auto -Scenario injection` | Yêu cầu mở phiên hai mươi đô vượt giới hạn bị từ chối. Bên bán điểm thấp cũng bị từ chối. Không có phiên nào mở và không có USDC bị khóa cho hai yêu cầu này. | OverPerSession · BadScore |
| 02:50–03:00 | Slide kinh tế/lộ trình; D nói | Chuyển slide 6 rồi slide 10 | Gộp request thành phiên giảm số giao dịch và tạo bằng chứng kiểm định. Một phiên mười tám request chỉ cần ba giao dịch, khoảng 656 nghìn gas trên Fuji; bước tiếp theo là mở rộng Verifier và dùng thêm dịch vụ. | 18 request · 3 giao dịch · ~656k gas — đo trên Fuji 19/11 |

## Quy tắc dựng

- Mỗi màn quay ít nhất 2 take; thu tiếng riêng. Màn ví phải đọc được seller, cap, chain và hành động.
- Nếu đọc được sessionFee khác $0,05, sửa lời thoại/số tiền màn 5 theo receipt. Công thức:
  sellerFee=floor(150000*feeBps/10000); seller=150000-sellerFee;
  buyer=1000000-150000-sessionFee; totalFee=sessionFee+sellerFee (USDC base units).
- Gắn hash thật của giao dịch mở và finalize; link explorer phải đúng mạng.
- Nếu dùng Anvil fork, ghi rõ “Anvil fork Fuji”. Nếu dùng mock registries/token, ghi rõ “Anvil local — mock token/registries”, không gọi là Fuji thật.
- Gas: dùng số đo Fuji 19/11 (656k/phiên: mở 302k, đóng 150k, chốt 204k). 617k ở §9.3 là gas thực thi; Fuji tính tối thiểu một nửa gas limit nên đóng phiên bị tính 150k.
- Các số tiền và gas là ví dụ/số đo đã ghi trong tài liệu, không phải bằng chứng lượt demo chưa quay.
- Có phụ đề VI/EN trong `demo/subtitles.vi.srt` và `demo/subtitles.en.srt`; chỉnh timing theo take cuối.
