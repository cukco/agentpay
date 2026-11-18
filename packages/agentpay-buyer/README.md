# AgentPay Buyer SDK

## Duyệt một phiên bằng MetaMask

Dùng `createAgentPayBuyer` với `mode: "approve"`, `buyerAddress` là địa chỉ ví công khai trên Avalanche Fuji và `onApprovalUrl` để chuyển liên kết một lần cho người giữ ví. Build `@agentpay/buyer...` để đóng gói trang duyệt. Cấu hình Escrow, RPC, Facilitator, Scorer và adapter `checks` như chế độ `auto`.

```ts
const buyer = createAgentPayBuyer({
  ...commonOptions,
  mode: "approve",
  buyerAddress: mainWalletAddress,
  onApprovalUrl: showLinkToWalletOwner,
});
const sessionId = await buyer.openSession(sellerUrl, { cap: 1_000_000n, expirySec: 3600 });
```

`onApprovalUrl` nhận link riêng tư dẫn tới `127.0.0.1`. Người giữ ví mở link trên Chrome hoặc Edge có MetaMask, đối chiếu điều khoản trên trang và xác nhận chữ ký EIP-3009. Link hết hiệu lực sau một lần duyệt hoặc từ chối, hoặc sau 5 phút. `buyer.fetch()` dùng lại khóa Voucher của phiên khi còn hiệu lực. Nếu chủ động gọi `buyer.close()`, MetaMask ký một `CloseRequest` riêng theo giao diện Verifier.

JavaScript không thể xóa chắc chắn dữ liệu khóa khỏi bộ nhớ ngay lập tức. SDK giữ khóa Voucher trong RAM và bỏ tham chiếu khi hết hạn, khi dừng phiên hoặc khi nhận kết quả đang đóng. Store chỉ lưu hồ sơ phiên và bằng chứng đã ký. Sau khi khởi động lại, mở phiên mới để có khóa Voucher mới.

Khi kết quả settle ở chế độ `approve` chưa rõ, SDK đợi đến lúc authorization hết hạn để tránh mở lại sớm. Authorization có hiệu lực tối đa 120 giây. Nếu sai lệch dữ liệu khiến SDK dừng một phiên, người giữ ví có thể gọi `buyer.close()` để ký yêu cầu đóng, hoặc phiên tiếp tục theo cơ chế hết hạn của giao thức.

## Bàn giao H40 cho D

Chạy từ gốc repo sau khi build contract bằng Foundry. Anvil cần có trong PATH hoặc được chỉ định qua `ANVIL_BIN`.

```powershell
pnpm --filter @agentpay/buyer... build
pnpm --filter @agentpay/buyer exec playwright install chromium
$env:APPROVE_PLAYWRIGHT = '1'
pnpm --filter @agentpay/buyer test approve-browser.test.ts
```

Có thể đặt `PLAYWRIGHT_CHROMIUM_EXECUTABLE` trỏ tới Edge hoặc Chrome hiện có. Bài test dùng provider giả trong trình duyệt và Escrow thật trên Anvil local với chain ID `43113`. Nó kiểm thay cap hiển thị bị chặn trước khi gọi ví, đổi mạng, mở phiên sau một chữ ký từ ví chính, Voucher ký bằng khóa riêng của phiên và không dùng lại khóa sau expiry.

Kết quả trên Edge headless và Anvil local. Mở phiên thành công sau khi provider chuyển từ chain ID `1` sang `43113`. Request trả Receipt `PASS`. Sau expiry SDK không gửi thêm Voucher cho phiên cũ. Yêu cầu đóng được ví chính ký riêng và Escrow chuyển sang `CLOSING`. Các ca unit xác nhận timeout đúng 5 phút, listener đóng và token không dùng lại được.

## Kết quả xác nhận bằng MetaMask thật trên Fuji

**Hoãn kiểm thử MetaMask thật trên Fuji.** C7 được bàn giao với kết quả Playwright trên Anvil. Lượt Fuji cần URL Seller, Facilitator và Scorer đang chạy cùng deployment, cùng người giữ ví `buyer-main` để duyệt chữ ký.

Khi chạy, ghi `sessionId` và hash giao dịch `openWithAuthorization`. Xác nhận trên Fuji chain ID `43113` rằng phiên ở trạng thái `OPEN`, `buyer` là ví `buyer-main`, `cap` đúng với màn duyệt và `voucherSigner` khác ví trả tiền. Chỉ lưu ID phiên và hash giao dịch trong phần kết quả.
