# Handoff Fuji A → C sau PR #60

C phụ trách từ sửa lỗi, viết test đến nghiệm thu trên **một nhánh `c/fix-fuji-handoff`**, PR về `build`. Nền đã đối chiếu là `origin/build@fabe7d7`. Mục §1 của A đã hoàn tất trong PR #60, gồm tùy chọn Seller `trustProxy`, cấu hình demo và test. [Bàn giao gốc của A](A_Gui_C_2026-11-19.md) · [Cách dùng nhánh fix](C_TaoNhanh_BanGiao_A_2026-11-19.md)

| Thứ tự | Phạm vi | Dấu hiệu hoàn tất |
|---|---|---|
| 1 · Buyer mở phiên (§3) | RPC chậm sau khi Facilitator xác nhận settle | SDK trả đúng session ID khi RPC bắt kịp. Một lần mở chỉ cấp vốn một lần. |
| 2 · Buyer đóng phiên (§2) | Verifier chờ giao dịch lâu hơn 5 giây | Buyer dùng SLA 60 giây và nhận biết phiên đã vào `CLOSING` khi HTTP hết hạn. |
| 3 · Scorer (§4) | Gộp lịch sử nhận USDC của Avalanche và Base | Điểm tham khảo dùng lịch sử của ví đã chứng minh, trần 40. Khi Base thiếu key, Avalanche vẫn hoạt động. |
| 4 · README (D25) | Ngưỡng mặc định đã là 30 trong core | Bước chuẩn bị, màn 1, ca `BadScore` và ví dụ policy dùng ngưỡng nhất quán. |
| 5 · Nghiệm thu | Anvil trước, Fuji/Fly sau | Có SHA được thử, kết quả theo ca, số dư và trạng thái cuối của mỗi phiên Fuji. |

Ưu tiên mục mở phiên vì A đã gặp một phiên giữ 1 USDC dù SDK báo lỗi. Dùng từng prompt dưới đây trên cùng nhánh. Mỗi phần sửa có thể commit riêng để A review. Nếu phát hiện lỗi phát sinh trong handoff, C ghi ca tái hiện, sửa và chạy lại test liên quan trên nhánh này.

## 1. Buyer mở phiên khi RPC trả NONE sau settle

```text
Trên c/fix-fuji-handoff, đọc packages/agentpay-buyer/src/open.ts, buyer.ts và store.ts. Viết test qua API Buyer tái hiện /settle thành công với đúng ID, nhưng getSession trả NONE rồi mới OPEN. Trên build sau PR #60, open.ts chỉ đọc một lần ở cuối hàm open.

Đọc ngay rồi thử lại khi còn NONE, dùng khoảng nghỉ và ngân sách tổng 10–15 giây có tính cả thời gian chờ RPC. Giữ kiểm tra sessionId, fee và voucherSigner của approve. Chỉ lặp thao tác đọc. Nếu hết hạn mà kết quả còn mơ hồ, lưu ID và đủ trạng thái để lần gọi sau đối chiếu hoặc đóng phiên. Kiểm đường tái sử dụng phiên để tránh khóa thêm tiền. Giữ xử lý hiện có cho trường hợp /settle thực sự thất bại.

Dùng thời gian giả kiểm OPEN ngay, NONE → OPEN, NONE đến hết hạn, RPC lỗi và fee/signer sai. Kiểm store sau mỗi kết quả, đúng một lần /settle và không cancel authorization sau settle thành công. Chạy pnpm --filter @agentpay/buyer test.
```

## 2. Buyer đóng phiên theo SLA của Verifier

```text
Trên c/fix-fuji-handoff, sửa POST /close trong packages/agentpay-buyer/src/buyer.ts. Dùng VERIFIER_LIMITS.CLOSE_REQUEST_SLA_SEC * 1000 cho HTTP timeout thay cho 5000 ms. Deadline trong CloseRequest vẫn tính bằng giây. Kiểm luồng auto và approve.

Nếu HTTP timeout, đọc getSession cho đúng escrow và ID qua publicClient đã inject. Khi thấy CLOSING, lưu closing và trả thành công. Nếu Keeper đã finalize, xử lý nhất quán với trạng thái kết thúc. Nếu còn OPEN, NONE hoặc đọc RPC lỗi, trả lỗi chưa xác nhận kèm ID để có thể đối chiếu lại. Không tự POST lần hai. Phản hồi HTTP thành công vẫn phải qua kiểm tra sessionId/txHash.

Test phản hồi sau 5 giây nhưng trước 60 giây, timeout + CLOSING, timeout + OPEN, timeout + SETTLED và phản hồi sai ID/hash. Kiểm số lần POST, trạng thái store và việc giải phóng khóa tạm. Chạy pnpm --filter @agentpay/buyer test.
```

## 3. Scorer gộp lịch sử USDC của ví đã chứng minh

```text
Trên c/fix-fuji-handoff, C trực tiếp thực hiện phần Scorer. Báo B phạm vi sửa theo ghi chú của A. Đọc packages/agentpay-scorer/src/sources/routescan.ts, app.ts, proof.ts, score/reference.ts và entry point ngay trong checkout. Giữ luồng wallet-proof và kiểm quyền liên kết ví đang có.

Giữ nguồn Avalanche mainnet 43114. Thêm nguồn Base 8453 qua ALCHEMY_BASE_URL tùy chọn, đọc env ở entry point và inject fetch/clock. Dùng alchemy_getAssetTransfers với toAddress là ví đã chứng minh, category ["erc20"], contractAddresses ["0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"], withMetadata true. Duyệt pageKey, loại event trùng trong cùng chain, sai token, tự chuyển và giá trị 0. Cộng tiền theo đơn vị USDC 6 chữ số. Khi thiếu key hoặc nguồn Base lỗi giữa các trang, bỏ nguồn Base của lượt tính đó và dùng nguồn hoàn chỉnh còn lại.

Với từng ví đã chứng minh, cộng số lượt nhận và tổng tiền, hợp tập địa chỉ người gửi đã chuẩn hóa, lấy lần nhận sớm nhất để tính tuổi. Routescan hiện trả số đếm senders, nên giữ đủ thông tin khi gộp hai nguồn. Áp referenceScore một lần cho từng ví, giữ trần 40 kể cả probe, rồi chọn điểm cao nhất giữa các ví của seller. Ghi biến mới vào README Scorer và bảng env §2 của kế hoạch chung. Giữ URL chứa key ngoài log, DB và lỗi trả về.

Test ví chưa chứng minh, thiếu key, hai chain có chung sender, nhiều trang có event trùng, trang cuối lỗi, tuổi và trần điểm. Ví dụ Avalanche nhận 3 USDC trong 2 lượt từ X/Y và Base nhận 4 USDC trong 1 lượt từ X phải cho 3 lượt, 7 USDC, 2 sender. Chạy pnpm --filter @agentpay/scorer test.
```

## 4. Đồng bộ README với D25

```text
Trên c/fix-fuji-handoff, đối chiếu MIN_SCORE trong packages/agentpay-core/src/constants.ts. Ở build@fabe7d7 giá trị là 30. Sửa demo/README.md cả đoạn chuẩn bị (Seller đủ điểm và Seller dùng cho BadScore) lẫn màn 1, rồi sửa ví dụ policy trong packages/agentpay-buyer/README.md. Với ngưỡng mặc định, seller đạt từ 30 thì qua điều kiện điểm, dưới 30 dùng cho BadScore. Điểm 45 của agent 306 là số A ghi tại thời điểm chạy.

Tìm lại các chỗ nhắc 50 trong hai README, đọc từng ngữ cảnh, kiểm JSON mẫu và giữ ví dụ policy tùy chỉnh nếu có. Ghi kết quả kiểm vào mục “Test đã chạy”.
```

## 5. Nghiệm thu bản tích hợp

```text
Trên c/fix-fuji-handoff, ghi SHA chứa bốn phần trên. Chạy test Buyer và Scorer, build các package cần thiết, rồi chạy pnpm --filter @agentpay/e2e test:anvil theo packages/agentpay-e2e/README.md. Ghi riêng bằng chứng test RPC trễ, HTTP timeout và Scorer bật/tắt nguồn Base.

Với lượt Fuji đã bố trí, đối chiếu deployment và SHA từng dịch vụ đang chạy với bản cần nghiệm thu. Dùng chain ID 43113, Seller agent 306 và các URL Fly trong KeHoach/A_Gui_C_2026-11-19.md. Chỉ dùng Verifier trên Fly cho Fuji vì Verifier local dùng chung khóa với DB riêng có thể gửi giao dịch đóng trùng. Giữ khóa ví BUYER_2/3/4 và DEMO_FAULT_TOKEN trong môi trường. Với Scorer, xác minh ví đã có wallet-proof và ghi nguồn thực sự hoạt động.

Đối chiếu session ID mà Buyer nhận sau mở, số lần cấp vốn, Receipt, trạng thái CLOSING/SETTLED và số dư cuối. Khi nghiệm thu M5, chạy ba lượt liên tiếp theo kịch bản demo 18 request (15 PASS, 3 FAIL dự kiến) và trả công tắc lỗi về trạng thái ban đầu sau mỗi lượt. Ba phiên 15/15 PASS trong báo cáo của A là số liệu trước bản sửa.

Ghi SHA, môi trường, lệnh, session ID, hash mở/đóng/finalize, kết quả dự kiến/thực tế và ca còn chờ. Nếu lượt chạy gián đoạn, đối chiếu ID đang giữ tiền trước khi mở phiên kế tiếp.
```
