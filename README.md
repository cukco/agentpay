# AgentPay

AgentPay dùng ký quỹ theo phiên cho các khoản thanh toán x402 trên Avalanche Fuji. Buyer ký Voucher cho từng request. Verifier kiểm dữ liệu và phát Receipt. Khi chốt phiên, Seller nhận tiền cho các request PASS và Buyer được hoàn phần dư sau phí.

## Bắt đầu từ máy sạch

Cần Git, Node.js 22.13 trở lên, pnpm 10.30.3 và Foundry 1.9.0. Thêm `forge` và `anvil` vào PATH. Playwright cần Chromium hoặc một bản Chrome/Edge đã cài.

Clone repo có quyền truy cập, rồi checkout nhánh có thay đổi cần thử. Ví dụ, dùng `c/avax-demo` để chạy bản C8 đã push. Chạy các lệnh sau bằng PowerShell.

```powershell
git clone --branch c/avax-demo https://github.com/cukco/agentpay.git agentpay
Set-Location agentpay
git submodule update --init --recursive
git clone --depth 1 --branch v1.17.0 https://github.com/foundry-rs/forge-std contracts/lib/forge-std
pnpm install --frozen-lockfile
forge build --root contracts
pnpm --filter @agentpay-demo/buyer-agent... --filter @agentpay/mcp... build
```

Clone `forge-std` ở lần thiết lập đầu tiên. Trên Windows có thể dùng `pnpm.cmd` nếu PowerShell chặn `pnpm.ps1`. Dùng `ANVIL_BIN` nếu Anvil nằm ngoài PATH. Các bài test SDK khởi tạo ví và Escrow Anvil riêng. Chạy các bộ kiểm thử Seller, Buyer, MCP và demo.

```powershell
pnpm --filter @agentpay/core --filter @agentpay/seller --filter @agentpay/buyer --filter @agentpay/mcp --filter @agentpay-demo/seller-avax-price --filter @agentpay-demo/buyer-agent test
```

Để kiểm riêng trang duyệt bằng trình duyệt, xem [lệnh Playwright của Buyer](packages/agentpay-buyer/README.md#bàn-giao-h40-cho-d). Để chạy hai process demo với môi trường đã cấu hình, xem [kịch bản AVAX](demo/README.md).

## Cho AI của bạn tự trả tiền (MCP, 5 phút)

Không cần Foundry hay `.env`: dịch vụ và Escrow đã chạy sẵn trên Fuji, bạn chỉ cần một ví test có USDC.

```bash
pnpm install --frozen-lockfile
pnpm agentpay:build
pnpm agentpay:wallet     # tạo ví agent, in địa chỉ để nạp USDC tại faucet.circle.com
pnpm agentpay:check      # kiểm ví + dịch vụ
claude mcp add agentpay -- node <đường dẫn agentpay:wallet in ra>
```

Cấu hình cho Cursor, VS Code Copilot, Gemini CLI, Codex CLI và các câu lệnh mẫu: [docs/MCP.md](docs/MCP.md).

## Tích hợp SDK

- [Seller trong 5 dòng với Hono](packages/agentpay-seller/README.md).
- [Buyer `auto`, `approve`, đăng ký chính sách và cài đặt an toàn](packages/agentpay-buyer/README.md).
- [MCP cho mọi AI: cài trong 5 phút](docs/MCP.md) · [chi tiết tool MCP](packages/agentpay-mcp/README.md).
- [Lệnh đã chạy, kết quả và các mục còn mở trước M5](KeHoach/C9_BanGiao_M5.md).

## Dựa trên PayCrow (MIT)

AgentPay kế thừa PayCrow của Miguel Castellano. Các contract PayCrow gốc nằm trong `contracts/src/PayCrow*.sol` và giữ nguyên thông báo SPDX MIT. Các package PayCrow gốc tiếp tục khai báo MIT trong metadata. [Mã nguồn PayCrow](https://github.com/michu5696/paycrow) · [Thông báo giấy phép của tác giả](https://dev.to/michu5696/add-escrow-protection-to-any-x402-agent-payment-in-5-minutes-1n0b)
