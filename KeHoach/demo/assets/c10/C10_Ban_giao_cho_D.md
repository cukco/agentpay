# C10 · Bàn giao slide 3 và video cho D

## Tình trạng

Slide 3 là một slide PowerPoint chỉnh sửa được, có lời thuyết trình trong speaker notes. Chèn vào vị trí 3 trong deck của D. Bốn video WebM là các bản quay màn hình 1920 × 1080, sẵn để dựng nháp. Thu lời thoại riêng khi dựng.

| Tệp | Nội dung |
|---|---|
| `AgentPay_Slide_03_Giai_phap.pptx` | Luật chi tiêu cho EOA ở hai chế độ, tiền ký quỹ theo phiên và danh tính/feedback ERC-8004. |
| `Seller_05_dong_take_01.webm`, `Seller_05_dong_take_02.webm` | Hiển thị đúng ví dụ 5 dòng trong README. Bấm gửi GET rồi dùng phản hồi middleware Hono thật để hiển thị `402` và `PAYMENT-REQUIRED`. |
| `MetaMask_duyet_take_01_Anvil_LOCAL.webm`, `MetaMask_duyet_take_02_Anvil_LOCAL.webm` | Trang duyệt thật của Buyer SDK, ví giả trong Playwright. Hai phiên mở trên Escrow thật ở Anvil local và mỗi phiên có một Receipt PASS. Bản 02 mở thêm phần xem Spec. |

Video duyệt có nhãn **Anvil local 43113 · Provider MetaMask giả**. Chain này chạy local. SDK dùng tài khoản thử, Verifier và Scorer fixture. Giữ nhãn khi cắt video để người xem nhận ra môi trường. Lượt quay cận popup MetaMask thật trên Fuji vẫn chờ các URL Seller, Facilitator và Scorer dùng chung deployment cùng người giữ ví `buyer-main`.

## Việc theo mốc

| Mốc | Việc của C và D |
|---|---|
| **H54** | Đối chiếu ba lượt E2E Fuji và tag `v0.1.0-demo`. Trước quay thật, xác nhận ví `buyer-main` đã đặt luật, seller có đăng ký ERC-8004, Verifier active, ví có đủ USDC và AVAX theo vai trò. Mở sẵn dashboard và tab Snowtrace. |
| **H54–H62** | D điều phối hai lượt quay mỗi màn ở 1080p. Màn Seller dừng ở đủ 5 dòng, rồi kéo tới phản hồi `402`. Màn duyệt quay cận Seller, giá, cap và phí. Khi có service thật, chuyển sang popup MetaMask và giữ khung sau khi Escrow ở `OPEN`. Thu âm riêng, ghi hash giao dịch mở. |
| **Trước H64** | D nhận slide, bốn bản quay, lời thoại và trạng thái kiểm thử. Chọn take Seller và take duyệt, giữ bộ dự phòng. |
| **M6/H66** | D chèn slide 3 vào deck, đặt video demo ở slide 4 và kiểm tra nhãn môi trường trong bản cuối. |

Nếu D quay phiên trên Anvil fork Fuji, ghi nhãn **Anvil fork Avalanche Fuji · chain ID 43113** trong video. Trên Fuji thật, ghi **Avalanche Fuji testnet · chain ID 43113** và giữ hash mở phiên để D chèn ở lượt dựng.

## Lời thoại gợi ý

| Màn | Tiếng Việt | English |
|---|---|---|
| Seller | Chỉ cần gắn middleware vào route Hono. Request chưa có Voucher nhận điều khoản thanh toán, còn handler trả giá đợi đến khi Voucher hợp lệ. | Add the middleware to the Hono route. A request without a voucher receives the payment terms. The price handler runs after a valid voucher arrives. |
| Duyệt | Người mua xem bên bán, giá, cap và phí rồi duyệt mở phiên một lần. Sau đó khóa tạm của phiên ký Voucher. | The buyer reviews the seller, price, cap, and fee before approving the session once. A temporary session key then signs vouchers. |

Khi dựng từ bản Anvil local, thêm câu **“Bản diễn tập dùng ví giả trên Anvil local.”** Phụ đề Anh dùng **“This rehearsal uses a simulated wallet on local Anvil.”**

## Liên kết cho D

- [Hướng dẫn C8 và hai lệnh chạy demo](https://github.com/cukco/agentpay/blob/c/avax-demo/demo/README.md)
- [Kết quả C9 và các mục còn mở ở M5](https://github.com/cukco/agentpay/blob/c/sdk-docs/KeHoach/C9_BanGiao_M5.md)
- [Ví dụ Seller năm dòng](https://github.com/cukco/agentpay/blob/c/sdk-docs/packages/agentpay-seller/README.md)
- [Luồng duyệt và test Playwright](https://github.com/cukco/agentpay/blob/c/sdk-docs/packages/agentpay-buyer/README.md)
