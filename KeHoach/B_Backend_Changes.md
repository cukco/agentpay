# Ghi chép thay đổi AgentPay Backend

## 1. Commit message đề xuất

```text
feat(backend): add verifier foundation and facilitator routes

Provide independently testable backend services while the session
escrow implementation is under development.
```

## 2. Changelog

### Added

- `agentpay-verifier/src/config.ts` và `server.ts` kiểm tra cấu hình lúc khởi động và chạy Hono với client Fuji và Avalanche mainnet.
- `agentpay-verifier/src/db.ts`, `chain.ts` và `sync.ts` tạo bảng SQLite cho phiên, request, Delivery, Receipt và Verdict. Tiến trình đồng bộ lưu block cursor để tiếp tục quét sau khi khởi động lại.
- `agentpay-verifier/src/app.ts` thêm `GET /v1/health` và `GET /v1/sessions/:id`. Health trả HTTP 503 khi Fuji hoặc cả hai RPC mainnet không đạt kiểm tra. Route trạng thái đọc phiên on-chain và bổ sung bộ đếm cục bộ từ SQLite.
- `agentpay-verifier/src/signer.ts` thêm `signReceipt` và `signVerdict`, dùng EIP-712 domain từ `@agentpay/core`.
- `agentpay-facilitator/src/app.ts` thêm `GET /supported`, `POST /verify` và `POST /settle` cho `agentpay-session` trên Fuji. `/verify` mô phỏng giao dịch mở phiên. `/settle` gửi giao dịch và đợi sự kiện `SessionOpened`.
- `agentpay-verifier/test/foundation.test.ts` và `agentpay-facilitator/test/app.test.ts` kiểm tra cấu hình, mã hóa, lưu trữ, chữ ký, đồng bộ, HTTP và xử lý gọi settle đồng thời với chain giả lập.

### Changed

- Hai tệp `src/index.ts` của Verifier và Facilitator chuyển từ khung package sang entry point chạy service. `createApp` vẫn dùng được trực tiếp trong test mà không cần mở cổng.
- Hai `package.json` và `pnpm-lock.yaml` thêm `zod` để kiểm tra cấu hình và payload HTTP.

### Security

- `createBodyCipher` dùng AES-256-GCM với IV mới cho mỗi lần mã hóa. `saveBody` mã hóa byte thô trước khi ghi SQLite. `purgeBodies` xóa body của phiên đã kết thúc quá 7 ngày kể từ lần Verifier ghi nhận trạng thái kết thúc.
- Facilitator kiểm tra `openNonce`, địa chỉ Escrow và USDC, giá, `cap`, chữ ký EIP-3009, thời hạn, trạng thái authorization và số dư trước khi gửi giao dịch.

## 3. Tác động và rủi ro

- Các route dùng API và ABI đã chốt ở H3. Diff giữ nguyên interface contract và định dạng wire. Verifier tạo schema SQLite mới khi mở database, chưa có bước migrate dữ liệu.
- Verifier dùng `node:sqlite`, cần Node.js từ 22.13 trở lên để chạy không cần cờ thử nghiệm. Cần thiết lập `VERIFIER_PRIVATE_KEY`, `VERIFIER_BODY_KEY`, `AGENTPAY_ESCROW`, hai `FUJI_RPC_URL_*` và hai `AVAX_MAINNET_RPC_URL_*`. Có thể đặt `VERIFIER_DB`, `PORT` và `AGENTPAY_ESCROW_START_BLOCK`. Khi chưa có cursor và start block, Verifier bắt đầu đồng bộ từ block mới nhất sau khoảng xác nhận.
- Facilitator cần `FACILITATOR_PRIVATE_KEY`, `AGENTPAY_ESCROW` và hai `FUJI_RPC_URL_*`. Khử trùng `/settle` lưu trong bộ nhớ tiến trình. Việc gửi lại sau restart phụ thuộc vào kiểm tra authorization on-chain, nên có thể trả `ALREADY_SUBMITTED` thay vì trả lại hash giao dịch cũ.
- Phần Verifier hiện ở nền B2. Relay, checks, checkpoint và đóng phiên tự động vẫn đang chờ triển khai. Facilitator đã có HTTP handler, còn thiếu kiểm thử với Escrow thật trên Anvil và Fuji.
- Kết quả kiểm tra tại workspace: TypeScript build thành công cho Core, Verifier và Facilitator. Vitest đạt 20/20 test gồm Core 12, Verifier 6 và Facilitator 2.

## 4. Gợi ý kiểm thử

1. Bỏ `VERIFIER_BODY_KEY`, xác nhận service báo đúng tên biến. Chạy health với một RPC mainnet hoạt động rồi với cả hai RPC mainnet lỗi.
2. Lưu body nhị phân, kiểm tra SQLite giữ ciphertext, hai lần mã hóa cho kết quả khác nhau và sửa một byte làm giải mã thất bại.
3. Ghi nhận một phiên đã kết thúc 8 ngày và một phiên mới 6 ngày, rồi chạy purge với clock giả. Kiểm tra chỉ body của phiên 8 ngày bị xóa.
4. Kiểm tra Verifier phục hồi block cursor khi đồng bộ lại và chữ ký Receipt, Verdict khôi phục đúng địa chỉ signer.
5. Thay tham số đã ký để xác nhận `NONCE_MISMATCH`, sau đó gọi `/settle` đồng thời với payload hợp lệ. Xác nhận chỉ gửi một giao dịch và kiểm thử tiếp với Escrow thật trên Anvil.

## 5. Review của A (2026-11-18) — đã sửa trên nhánh này

- Merge `build` mới (contract `AgentPaySessionEscrow` thật, Keeper, địa chỉ Fuji `0xEbBE…42ac`) vào nhánh; không có xung đột.
- **CI:** `node-version` 20 → 22, vì `node:sqlite` cần Node ≥ 22.13 (Node 20 sẽ làm test Verifier đỏ). Thêm `engines.node >= 22.13` cho `@agentpay/verifier`.
- **Verifier start block:** khi không đặt `AGENTPAY_ESCROW_START_BLOCK` và `AGENTPAY_ESCROW` là Escrow Fuji đã deploy, mặc định quét từ `DEPLOYMENTS.fuji.deployBlock` để không bỏ sót phiên mở trước lần chạy đầu. Escrow lạ giữ cách cũ (từ đỉnh chain). Test: `test/config-start-block.test.ts` (3 ca).
- **Mã lỗi:** thêm `AUTH_VALUE_MISMATCH`, `BAD_AUTH_SIG`, `INSUFFICIENT_BALANCE` vào `ApiErrorCode` (`@agentpay/core/api.ts`); Facilitator đổi `AuthValueMismatch` → `AUTH_VALUE_MISMATCH` và `PaymentError` chỉ nhận `ApiErrorCode`. Revert của contract vẫn trả đúng tên lỗi (ví dụ `OverPerSession`).
- **Test tích hợp với Escrow thật trên anvil:** `packages/agentpay-facilitator/test/anvil.integration.test.ts` (5 ca): verify + settle mở phiên thật và settle lặp lại trả cùng giao dịch; sửa `cap` → `NONCE_MISMATCH`; `authorization.value` ≠ `cap` → `AUTH_VALUE_MISMATCH`; domain USDC sai (`"USDC"`) → `BAD_AUTH_SIG`; luật người mua chặn → `OverPerSession`. Helper anvil của Keeper nhận `chainId` (43113 để domain USDC Fuji áp dụng).
- Kết quả: `pnpm turbo run test` 24/24 task xanh; Verifier 9 test, Facilitator 7 test.
- Còn lại cho B: tên nhánh nên theo quy ước `b/<việc>` cho các nhánh sau; relay, checks, checkpoint, đóng phiên (B3–B6).
