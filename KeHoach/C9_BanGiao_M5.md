# C9 · Bàn giao SDK cho D trước M5/H54

## Nhánh và PR

C8 đã push ở `68ffe07`. Trong khi C7 còn mở, review [C8 với base `c/buyer-approve`](https://github.com/cukco/agentpay/compare/c/buyer-approve...c/avax-demo?expand=1). Sau khi C7 vào `c/sdk-lead`, đổi base PR C8 sang `c/sdk-lead` rồi kiểm tra lại diff. Nếu C7 được squash, đưa commit C8 lên base mới để PR giữ riêng thay đổi demo.

## Test đã chạy

Checkout mới `68ffe07` từ GitHub trên Windows với Node `24.20.0`, pnpm `10.30.3` và Foundry `1.9.0`. Dùng Edge headless cho Playwright và Anvil local với chain ID `43113`. Hướng dẫn từ clone đến chạy test nằm ở [README gốc](../README.md).

| Lệnh hoặc bước | Kết quả |
|---|---|
| Checkout submodule và `forge-std` `v1.17.0`, `pnpm install --frozen-lockfile`, `forge build --root contracts` | Cài và build thành công. pnpm báo các build script tùy chọn bị bỏ qua. Lệnh cài tự phục hồi sau một lần thử lại tải viem trên Windows. |
| `pnpm --filter @agentpay-demo/buyer-agent... --filter @agentpay/mcp... build` | Build thành công cả sáu package. |
| `pnpm --filter @agentpay/core --filter @agentpay/seller --filter @agentpay/buyer --filter @agentpay/mcp --filter @agentpay-demo/seller-avax-price --filter @agentpay-demo/buyer-agent test` | **119/119 đạt** gồm Core 60, Seller 20, Buyer 29, MCP 5, Seller demo 3, Buyer demo 2. Bật `APPROVE_PLAYWRIGHT=1` và dùng Edge qua `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. |
| `forge test --root contracts --match-contract AgentPayFreeze` | **6/6 đạt**. |
| Chạy nguyên ví dụ Seller năm dòng với app Hono và dependency thử | GET trả `402` cùng `PAYMENT-REQUIRED`, scheme `agentpay-session`, network `eip155:43113`. Handler có 0 lần gọi trước khi có Voucher. |
| `pnpm --filter @agentpay/buyer run setup $admin $policy` | Chạy lệnh từ README trên Anvil và kiểm toàn bộ trường của luật đọc trên Escrow khớp file mẫu. |
| `pnpm --filter @agentpay/buyer... build` và `pnpm --filter @agentpay/buyer test` trên C9 | Build đạt và **30/30 Buyer test** xanh, gồm test cú pháp lệnh mới và Playwright. |

Luồng 18 request đạt 15 PASS và 3 FAIL `ORACLE_DEVIATION`, tự đóng qua Verifier fixture, finalize, chia tiền và ghi feedback. Hai ca chính sách trả `OverPerSession` và `BadScore`. Bài thử browser dùng provider MetaMask giả. MCP chạy qua tiến trình stdio thật. Các service thử nghiệm được mô tả trong [kịch bản demo](../demo/README.md).

Lỗi tái hiện trong quy trình cài đặt. `pnpm --filter @agentpay/buyer setup` gọi lệnh `setup` tích hợp của pnpm và báo `Unknown option: 'recursive'`. README và chỉ dẫn trong CLI đã chuyển sang `run setup`. Lệnh mới đã chạy thành công trên Anvil. Test `setup-usage.test.ts` kiểm lệnh trong README để tránh đưa cú pháp cũ trở lại.

Với lỗi D gặp khi chạy lại, ghi môi trường, commit, lệnh, kết quả thực tế và kết quả mong đợi. Thêm test tái hiện trước khi sửa rồi chạy lại test đó và luồng liên quan.

## Còn mở trước M5

| Mục | Việc cần xác nhận |
|---|---|
| Tích hợp Verifier và Scorer | Chạy C3 qua relay thật của B, ghép `checks` và Scorer thật cho C4. Với C8, chạy Seller, Verifier, Facilitator, Scorer, Keeper và dashboard cùng deployment. |
| MetaMask thật | Chạy C7 với `buyer-main` trên Fuji và ghi session ID cùng hash giao dịch mở phiên. |
| Claude Desktop | Chạy thử bốn tool trên ứng dụng. MCP stdio đã đạt trên Anvil. |
| Máy sạch độc lập | D hoặc một người ngoài nhóm chạy lại README trên máy của họ và ghi bước bị vướng. Kết quả phía trên là checkout mới trên máy hiện tại. |
| M5 | Chạy E2E Fuji ba lần liên tiếp, chốt các lỗi bug bash với D và kiểm lại tag `v0.1.0-demo`. Tag chưa có trên remote khi kiểm tra. |

Khi các service đã sẵn sàng, D có thể dùng [hai lệnh chạy tám màn](../demo/README.md#hai-lệnh-chạy).
