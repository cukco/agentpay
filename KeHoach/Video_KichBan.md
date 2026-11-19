# D7 — Kịch bản video 3 phút

Bản nháp 2026-11-19, dựa trên SystemDesign §14.5 và `demo/README.md` ở nhánh C.
Chưa quay/chưa có giao dịch Fuji của lượt demo này. Không thay bằng hash hoặc số dư giả.

## Điều kiện trước khi quay

- Tích hợp PR Scorer và Dashboard của D, SDK/demo của C, relay/checks/receipts của B.
- Seller chính (agent 306, `https://agentpay-seller.fly.dev/v1/price/AVAX`) phải có điểm ≥ 30; hiện 45 (4 người mua, điểm thật 95,75). Kiểm lại bằng `GET https://agentpay-scorer.fly.dev/v1/score/306` trước khi quay.
- `buyer-main` là ví MetaMask được người dùng kiểm soát; `buyer-auto` là ví test riêng đã funded.
- Luật buyer: $5/phiên, $10/ngày, minScore 30 (mặc định D25). Seller phụ điểm thấp: agent 337, `LOW_SCORE_SELLER_URL=https://agentpay-low-seller.fly.dev/v1/price/AVAX`, điểm 0, để quay BadScore. Ví `buyer-auto` đã đăng ký luật này (admin = `buyer-main`).
- Đồng nhất escrow, USDC, sellerAgentId, verifier, scorerSigner giữa các service và ví.
- Đọc `sessionFee` thực tế trước khi quay. Ví dụ slide dùng $0,05 và feeBps=50; Anvil fixture dùng $0,04.
- Challenge window 30 giây. Chuẩn bị dashboard, Snowtrace, terminal Buyer, màn approve; tắt thông báo máy.
- Lệnh dưới đây thuộc demo của C và chỉ chạy sau khi nhánh demo của C đã được ghép, không chạy scaffold trên build.

## Chuẩn bị terminal (ngoài video)

```bash
pnpm --filter @agentpay-demo/buyer-agent... build
pnpm --filter @agentpay-demo/seller-avax-price start
# Terminal khác; env đã cấu hình, không hiển thị khóa hoặc liên kết duyệt một lần trên bản quay công khai.
pnpm --filter @agentpay/dashboard dev
```

Scorer, Verifier, Facilitator, Keeper phải đang chạy. Giữ terminal chứa URL approve riêng tư.

## Từng màn

| Thời gian | Màn hình, người thao tác | Thao tác/lệnh | Lời thoại tiếng Việt | Chữ trên màn hình |
|---|---|---|---|---|
| 00:00–00:20 | Slide vấn đề; D nói | Chuyển slide 2, không gõ lệnh | Agent có thể mua API tự động, nhưng dữ liệu sai vẫn có thể làm mất tiền. Ký quỹ từng request lại tốn quá nhiều giao dịch. AgentPay gộp thanh toán theo phiên và kiểm định từng kết quả. | Không đạt thì không trả |
| 00:20–00:40 | Dashboard + MetaMask; D thao tác, A kiểm chain | Kết nối Fuji → nhập $5, $10, 30 → Đăng ký luật → xác nhận ví | Người dùng đặt giới hạn cho ví EOA: năm đô mỗi phiên, mười đô mỗi ngày, điểm tối thiểu ba mươi. Siết luật có hiệu lực ngay; nới luật phải chờ. | $5/phiên · $10/ngày · minScore 30 |
| 00:40–01:00 | Terminal riêng + trang approve; C thao tác | `pnpm --filter @agentpay-demo/buyer-agent start -- --mode approve --calls 18 --scenario all`; mở URL approve riêng | Tôi duyệt một phiên một đô, thấy rõ bên bán, giá và hạn mức. Agent chỉ giữ khóa tạm để ký Voucher trong phiên; Facilitator khóa USDC vào Escrow. | 1 lần duyệt · $1 được ký quỹ |
| 01:00–01:40 | Dashboard Live, Buyer terminal; C thao tác | D nhập sessionId do CLI in ra; để 15 request PASS tự chạy | Mỗi request giá một cent. Mười lăm kết quả đạt kiểm định được ghi bằng Receipt có chữ ký. Các request dùng Voucher off-chain; không cần một giao dịch chain cho mỗi lần gọi. | PASS 1 → 15 · $0,01/request |
| 01:40–02:10 | Dashboard Live + log đã che; C thao tác, B theo dõi | Demo tự bật lỗi +20% từ request 16; chờ 3 FAIL, closeSession và Keeper finalize | Khi giá bên bán lệch hai mươi phần trăm, kiểm định không đạt. Ba lần lỗi liên tiếp đóng phiên. Bên bán chỉ được tính tiền phần PASS; Keeper chốt sau cửa sổ khiếu nại. | FAIL ×3 · ORACLE_DEVIATION |
| 02:10–02:30 | Số dư + event FeedbackGiven; D nói, A mở explorer | Mở hash close/finalize thật; đối chiếu log và số dư | Với phí phiên năm cent và phí bên bán không phẩy năm phần trăm, bên bán nhận 0,14925 USDC, người mua nhận lại 0,80. Tổng phí 0,05075; tổng đúng một USDC. Feedback phiên phản ánh 15 trên 18 request PASS. | Seller 0,14925 · Buyer 0,80 · Fee 0,05075 USDC |
| 02:30–02:50 | Buyer auto + Dashboard; C thao tác | Nếu cần quay riêng: `pnpm --filter @agentpay-demo/buyer-agent start -- --scenario injection --mode auto` | Yêu cầu mở phiên hai mươi đô vượt giới hạn bị từ chối. Bên bán điểm thấp cũng bị từ chối. Không có phiên nào mở và không có USDC bị khóa cho hai yêu cầu này. | OverPerSession · BadScore |
| 02:50–03:00 | Slide kinh tế/lộ trình; D nói | Chuyển slide 6 rồi slide 10 | Gộp request thành phiên giảm số giao dịch và tạo bằng chứng kiểm định. Số đo trong tài liệu nhóm là khoảng 617 nghìn gas mỗi phiên; bước tiếp theo là mở rộng Verifier và dùng thêm dịch vụ. | Khoảng 617k gas/phiên — số đo nhóm 18/11 |

## Quy tắc dựng

- Mỗi màn quay ít nhất 2 take; thu tiếng riêng. Màn ví phải đọc được seller, cap, chain và hành động.
- Nếu đọc được sessionFee khác $0,05, sửa lời thoại/số tiền màn 5 theo receipt. Công thức:
  sellerFee=floor(150000*feeBps/10000); seller=150000-sellerFee;
  buyer=1000000-150000-sessionFee; totalFee=sessionFee+sellerFee (USDC base units).
- Gắn hash thật của giao dịch mở và finalize; link explorer phải đúng mạng.
- Nếu dùng Anvil fork, ghi rõ “Anvil fork Fuji”. Nếu dùng mock registries/token, ghi rõ “Anvil local — mock token/registries”, không gọi là Fuji thật.
- Không dùng mốc 500k trong kịch bản cũ khi slide đã cập nhật số đo 617k ở §9.3.
- Các số tiền và gas là ví dụ/số đo đã ghi trong tài liệu, không phải bằng chứng lượt demo chưa quay.
- Có phụ đề VI/EN trong `demo/subtitles.vi.srt` và `demo/subtitles.en.srt`; chỉnh timing theo take cuối.
