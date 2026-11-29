# Nội dung từng slide: `AgentPay_Pitch.pptx`

Deck 8 slide, khổ 16:9, cho buổi pitch ngày 30/11. Nhóm import file lên Canva rồi gửi link cho ban tổ chức qua Telegram trước 23:00 ngày 29/11. Lời nói đi kèm từng slide nằm trong [`KichBan.md`](KichBan.md).

## Phong cách: đen – đỏ giống website

Deck dùng chung bộ màu và kiểu chữ với `agentpay-dashboard.fly.dev` (lấy từ `packages/agentpay-dashboard/src/site/site.css`), để giám khảo quét QR ở slide cuối thấy slide và web là một.

| Vai trò | Màu | Dùng cho |
|---|---|---|
| Nền | `#050505` | Nền của **mọi slide** (không còn slide trắng) |
| Thẻ / khung | `#0E0E10`, viền 1 px `#1F1F23` | Thẻ nội dung, khung code, khung video |
| Viền nổi | `#2C2C32` | Viền thẻ quan trọng, số thứ tự mờ |
| Chữ chính | `#F5F5F5` | Tiêu đề, số lớn |
| Chữ phụ | `#A3A3AB` | Mô tả trong thẻ |
| Chữ mờ | `#6B6B74` | Chân slide, ghi chú nguồn |
| **Đỏ** | `#E84142` (sáng hơn: `#FF5A5B`, đậm: `#7A1416`) | Nhãn nhỏ phía trên tiêu đề, icon, số nhấn mạnh, FAIL, câu chốt |
| Xanh | `#34D399` | Chỉ cho PASS và dấu ✓ |
| Vàng | `#FBBF24` | Chỉ cho "Bị chặn" |

**Kiểu chữ:** tiêu đề và nội dung dùng **Geist** giống web (nếu Canva không có Geist, hoặc Geist lỗi dấu tiếng Việt, thì dùng **Be Vietnam Pro**). Nhãn nhỏ phía trên tiêu đề, code và số liệu kỹ thuật dùng **Geist Mono**. Nhãn viết HOA, cách chữ rộng, màu đỏ, giống `.eyebrow` của web.

**Chi tiết lặp lại giống web:**
- Thẻ bo góc 16 px, nền `#0E0E10`, viền 1 px `#1F1F23`, không đổ bóng trắng.
- Quầng sáng đỏ mờ (radial, đỏ khoảng 25% độ đậm) ở góc trên bên phải của slide 1, 4 và 8, giống phần hero của web.
- Lưới ô vuông mờ (đường trắng khoảng 4%) phía sau tiêu đề slide 1.
- Khung terminal có viền đỏ chuyển màu ở góc và bóng đỏ phía dưới, giống khung terminal ở hero của web (slide 4, 5, 6).
- Nút và nhãn tròn (pill) đỏ cho các nhãn như "Không đạt thì không trả", giống `.badge-top` của web.
- Số lớn (slide 7) đặt trong một dải chia 4 ô có viền mảnh, giống `.ticker` trên web.

**Nhận diện Avalanche (theo góp ý của mentor):** khung "BUILT ON · Avalanche C-Chain" ở slide 1 và slide 8; chân mọi slide ghi `AGENTPAY · GLOBALHOST · BUILT ON AVALANCHE`; slide 6 dành riêng cho "Vì sao Avalanche". Trên Canva có thể thay khung chữ bằng logo Avalanche chính thức. File `.pptx` dùng font Arial và Courier New; lên Canva thì đổi sang Geist / Geist Mono nếu có.

| # | Thời gian | Điểm nhấn | Tiêu đề | Nội dung trên slide | Hình ảnh | Cần làm trên Canva |
|---|---|---|---|---|---|---|
| 1 | 0:00–0:35 | Quầng đỏ + lưới mờ, khung Avalanche | **Đưa ví cho AI là một việc đáng sợ** | Khung "BUILT ON · Avalanche C-Chain" · AgentPay: escrow có hạn mức cho AI agent, trên Avalanche · BK FINTECH HACKDAY S15 · GLOBALHOST | Chữ lớn trên nền lưới | (Tùy chọn) thay khung chữ bằng logo Avalanche |
| 2 | (tiếp) | Số **3×** đỏ | **Agent trả tiền nhanh, không ai giữ cửa** · nhãn VẤN ĐỀ | 3 thẻ: **Bị lừa là mất ví** (một trang web cài lệnh "chuyển hết tiền"; giao dịch blockchain không đảo ngược được) · **Trả trước, sai vẫn mất** (agent trả 1 cent mỗi lần gọi API; dữ liệu sai thì không ai kiểm, không ai hoàn) · **Ký quỹ từng lệnh đắt** (gas khoảng 3 cent cho món hàng 1 cent). Dòng cuối: **3×** phí gas so với chính món hàng khi ký quỹ từng lệnh (ước tính mainnet Avalanche, 7,5 gwei) | Icon đỏ trên thẻ đen: cảnh báo, biên lai, cây xăng | — |
| 3 | 0:35–1:00 | Thẻ giữa viền đỏ, nhãn pill | **Escrow có hạn mức cho AI agent** · nhãn GIẢI PHÁP | 3 cột: **1 · Hạn mức** (con người đặt luật trên Avalanche, AI chỉ tiêu trong luật kể cả khi bị lừa; nhãn: 5 USDC / PHIÊN · 10 USDC / NGÀY · NGƯỜI BÁN ≥ 30 ĐIỂM) · **2 · Kiểm rồi mới trả** (khóa tiền một lần cho cả phiên, mỗi kết quả đối chiếu với Chainlink; nhãn đỏ: FAIL KHÔNG ĐƯỢC TÍNH TIỀN) · **3 · Uy tín** (sau mỗi phiên, kết quả ghi vào hồ sơ người bán theo chuẩn ERC-8004; nhãn: LẦN SAU BIẾT MUA CỦA AI) | Icon: khiên, kính lúp tiền, ngôi sao | — |
| 4 | 1:00–2:40 | Quầng đỏ, khung video viền đỏ đứt | Nhãn DEMO · PHIÊN THẬT TRÊN AVALANCHE FUJI | Khung lớn bên trái để đặt video. Cột phải: **15 PASS** (giá khớp Chainlink, 1 cent mỗi lượt) · **3 FAIL = 0 đ** (người bán nói dối giá 20%) · **Bị chặn** (khóa 20 USDC → OverPerSession; người bán 0 điểm → BadScore). Dòng cuối: **Người bán chỉ nhận tiền cho phần PASS.** Cả phiên chỉ 3 giao dịch: mở, đóng, chốt | Nút ▶ đỏ; icon ✓ xanh, ✗ đỏ, 🚫 vàng | **Tải video MP4 (1:40, không tiếng) lên, đặt vào khung, xóa nút ▶, bật tự phát.** Ba dòng bên phải giữ lại để nói theo nếu video không chạy |
| 5 | 2:40–3:15 | Số chia tiền chữ đơn cách, tổng màu đỏ | **Tiền khớp từng xu, không cần tin bọn em** · nhãn MINH BẠCH · AI CŨNG TỰ KIỂM ĐƯỢC | Trái, **PHIÊN KÝ QUỸ 1 USDC · 15 PASS · 3 FAIL**: Người bán nhận 0,14925 · Người mua được hoàn 0,80000 · Phí AgentPay 0,05075 · **Tổng 1,00000**. Phải, `$ pnpm agentpay:audit -- --public <phiên>` với 4 dấu ✓: chữ ký EIP-712 từng biên nhận · không biên nhận nào bị giấu (gốc Merkle on-chain) · tổng tiền khớp sổ Escrow · giá Chainlink trên Avalanche có thật. Dòng nhỏ: chỉ đọc dữ liệu công khai, không cần khóa, không cần tài khoản của nhóm | Hai thẻ cạnh nhau, thẻ audit viền đỏ | **Thay 3 số chia tiền bằng số thật** của phiên trong video (dòng `Seller +… · buyer refund … · fee …`) |
| 6 | 3:15–3:50 | Quầng đỏ, 4 icon đỏ, dải số liệu | **Luật và tiền trên Avalanche, request off-chain** · nhãn VÌ SAO ON-CHAIN · VÌ SAO AVALANCHE | 4 thẻ: **Finality < 1 giây** (mở và chốt phiên không phải chờ lâu) · **EVM** (Solidity, Foundry, ví và SDK quen thuộc chạy nguyên vẹn) · **USDC gốc của Circle** (quyết toán bằng stablecoin chính thức, ký qua EIP-3009) · **Chainlink + ERC-8004** (giá AVAX/USD để kiểm định, sổ uy tín agent đã có sẵn). Dải dưới: **6** dịch vụ đang chạy · **414** test hợp đồng · **< 0,7 s** kiểm định (p95) · **~93%** ít gas hơn ký quỹ từng lệnh | Icon tia sét, code, đô la, mắt xích | (Tùy chọn) thêm logo Avalanche vào góc phải trên |
| 7 | 3:50–4:20 | Thẻ giá viền đỏ | **Bắt đầu bằng một dòng lệnh** · nhãn TÍCH HỢP & MÔ HÌNH KINH DOANH | Thẻ code 1, **Người mua: Claude có ví AgentPay**: `$ claude mcp add agentpay`. Thẻ code 2, **Người bán: cổng thu tiền x402**: `import { createAgentPaySeller } from "@agentpay/seller"`, `app.use(...middleware())`. Thẻ phải: **$0,05** mỗi phiên, người mua trả · **+ 0,5%** phần PASS, người bán trả · Không yield, không token | Thẻ code chữ đơn cách; icon đồng xu đỏ | — |
| 8 | 4:20–4:50 | Quầng đỏ + lưới mờ, câu chốt | Nhãn BƯỚC TIẾP THEO | 3 mốc: **30 ngày** 3 đội agent + 2 nhà cung cấp API thử nghiệm · **60 ngày** đo chi phí, độ trễ, tranh chấp, mức sẵn sàng trả phí · **90 ngày** nhiều bên kiểm định, ví hợp đồng thông minh cho agent. Câu chốt lớn: **AI được tiêu tiền, con người vẫn ngủ ngon.** Link `agentpay-dashboard.fly.dev` · Prototype trên Avalanche Fuji, USDC test; chưa dùng tiền thật trước khi đánh giá pháp lý · khung "BUILT ON · Avalanche C-Chain" | Mã QR (ô trắng bo góc để quét được) tới `https://agentpay-dashboard.fly.dev`, kèm dòng "Quét để xem hệ thống đang chạy" | Bấm thử link và quét thử QR sau khi import |

## Nguồn các con số

| Số | Nguồn |
|---|---|
| 3 cent mỗi lần ký quỹ, 3× | 503k gas × 7,5 gwei × AVAX ≈ $8,6 ≈ $0,032 (SystemDesign §9.3, `docs/XacMinhKyThuat.md`) |
| ~93% ít gas | ~0,6 triệu gas/phiên (SystemDesign §9.3 ghi 617k; README ghi ~0,66M) so với 18 × 503k = 9,05M. Cả hai số đều cho khoảng 93%. **Dùng tổng gas in ra ở phiên quay video khi bị hỏi** |
| 0,14925 / 0,80 / 0,05075 | 15 × 0,01 = 0,15 PASS; phí người bán 0,5% = 0,00075; phí phiên 0,05; hoàn = 1 − 0,15 − 0,05. Thay bằng số thật của phiên quay |
| Finality < 1 giây | docs.avax.network/solutions/performance ("C-Chain finality <1s") |
| EVM | build.avax.network/docs/primary-network ("The C-Chain is an implementation of the Ethereum Virtual Machine") |
| USDC của Circle | developers.circle.com/stablecoins/usdc-contract-addresses; Fuji `0x5425…Bc65` |
| 414 test | `forge test` ngày 2026-11-24 |
| < 0,7 s (p95 673 ms) | `flyctl logs -a agentpay-verifier` + `scripts/latency-report.mjs` |
| $0,05 + 0,5% | `sessionFee` = 50000, `feeBps` = 50 trên Escrow v2 |
| 5 / 10 USDC, ≥ 30 điểm | Luật đã đăng ký cho ví agent demo và `buyer-auto` trên Escrow v2 |
