# D9 — Kết quả kiểm tra tự động trước bug bash

Ngày: 2026-11-19. Đây chưa phải buổi bug bash 4 giờ của cả nhóm.

## Kết quả có bằng chứng

| Phần | Kết quả |
|---|---|
| Scorer D2–D3 | 18/18 test, gồm chữ ký được escrow thật chấp nhận trên Anvil và hết hạn bị từ chối |
| Core H6 của C | 60/60; vector tái sinh không đổi |
| Foundry | `forge test -q` thành công; CI PR #45 xanh |
| Dashboard D4–D5 | 16/16 unit/component, build thành công; Playwright đăng ký/siết/nới/hủy/pause và chặn mua sau pause |
| E2E | E2, E4, E6, E7, E8, E9, E10 đã chạy; E1/E3/E5 TODO |
| Facilitator sau bản sửa | 9/9 test, gồm 5 ca Anvil và 2 ca lỗi khác instance |
| Fuji | Chưa chạy; không công bố 3 lần xanh hoặc tag demo |

## Lỗi tìm được và sửa

### [QA-01](https://github.com/cukco/agentpay/issues/52) · Vừa · Facilitator mất mã revert khi ghép service

Trigger: publicClient và Facilitator dùng hai instance viem từ các peer context khác nhau
(zod 4 và zod 3 trong pnpm). `instanceof BaseError` / `ContractFunctionRevertedError`
trả false dù contract đã revert có mã hợp lệ. E2E nhận CHAIN_ERROR thay vì OverPerSession,
BadScore, UnknownVerifier hoặc BuyerIsPaused.

Bản sửa trên `d/qa`: đọc chuỗi cause có chặn vòng lặp, chỉ trả tên error được định nghĩa
trong ABI Escrow. Không trả raw message/RPC data. Regression test mô phỏng constructor
khác; E2E xác nhận qua HTTP với nhiều instance viem thực tế.

### [QA-02](https://github.com/cukco/agentpay/issues/53) · Vừa · Dashboard giao dịch siết luật thiếu gas

Trigger: block tiếp theo đổi chi phí ghi storage của token bucket so với lúc estimate.
Giao dịch register thành công nhưng tighten có receipt status=0; polling trước đây còn
xóa thông báo lỗi. Bản sửa ở `d/dashboard`: estimate gas + 20% + 10.000, giữ lỗi giao dịch.
Playwright đã chạy lại thành công cùng kiểm tra pause và mobile.

## Các điểm phải xử lý trước phát hành

- [QA-03 — cần review quyền liên kết ví](https://github.com/cukco/agentpay/issues/54): giao diện wallet-proof chỉ có chữ ký của mainnetWallet, không có xác thực caller là
  ERC-8004 owner. Đó là API đã đóng băng; A/C cần quyết định bổ sung chứng minh cả hai ví
  trước khi coi việc liên kết ví là owner-authorized. Hiện chưa thay schema trong PR Scorer.
- Scorer quét lại lịch sử theo chunk; cần index tăng dần và giới hạn tải khi public.
- E1/E3/E5 chưa có đủ đường relay/checks/checkpoint/SDK trên build; M4 chưa đạt.
- D6 chưa có harness fork với token/registries Fuji thật. Test hiện dùng real escrow + mocks.
- Chưa có service public, ví funded và MetaMask thật để quay demo end-to-end.

## Buổi bug bash của nhóm (chưa thực hiện)

| Cặp | Trọng tâm | Trạng thái |
|---|---|---|
| A → B | Relay, oracle fallback, timeout, body limits | Chờ B hoàn thiện service |
| B → C | Voucher, Receipt, bằng chứng khiếu nại, khóa tạm | Chờ tích hợp SDK |
| C → D | Bằng chứng ví, Scorer, role/network gating trên UI | Chờ review PR D |
| D → A | Limits, revoke, empty/refund, challenge expiry, equivocation | Đã có kiểm tra tự động; chưa phiên tấn công 4 giờ |

Mỗi lỗi mới: mô tả trigger, commit, steps, expected/actual, log đã che dữ liệu nhạy cảm,
độ nghiêm trọng và test hồi quy. Chỉ đề nghị A tag v0.1.0-demo sau E2E Fuji xanh 3 lần.
