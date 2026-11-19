# Nghiệm thu handoff Fuji ngày 19/11/2026

Bản nghiệm thu local là `c/test-fuji-handoff@472bfeb18a306da21b070d1a396135cd1ec7119e`, tách từ `c/fix-fuji-handoff`. Bản này chứa Buyer open `e61f8b3`, README D25 `48c78e0`, Buyer close `de6297a` (cherry-pick từ `4dcd32d`) và Scorer Base `472bfeb`. README D25 đã được push trên `c/fix-fuji-handoff`.

## Test đã chạy

Môi trường Windows, Node 24.20.0, pnpm 10.30.3, Forge/Anvil 1.7.1, Solidity 0.8.28 và Edge headless. Anvil dùng chain ID 43113 với Escrow và ví thử local. Các ca trình duyệt dùng provider ví mô phỏng.

| Lệnh | Kết quả |
|---|---|
| `pnpm install --frozen-lockfile` | Đạt. Lockfile giữ nguyên. |
| `forge build --root contracts` | Đạt. Biên dịch 83 file với Solc 0.8.28, có cảnh báo lint và biến chưa dùng trong test hợp đồng. |
| `pnpm --filter @agentpay/e2e... build` | Đạt, đủ 8 package. |
| `pnpm --filter @agentpay/buyer --filter @agentpay/scorer test` | Buyer 54/54 và Scorer 29/29. Bật `APPROVE_PLAYWRIGHT=1`, đặt `ANVIL_BIN` và `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. |
| `pnpm --filter @agentpay/e2e test:anvil` | 12/12 trên 11 file, gồm E1 dùng Verifier relay thật, E2–E10 và hai ca B6. |
| `pnpm --filter @agentpay/e2e preflight:fuji` | Đạt. RPC trả chain 43113, Escrow có bytecode, Verifier/Facilitator/Scorer phản hồi. |

### Bằng chứng hồi quy

| Phạm vi | Kết quả quan sát |
|---|---|
| Buyer open và RPC trễ | Bộ chạy riêng `pnpm --filter @agentpay/buyer test test/precheck.test.ts --reporter=verbose -t "settled session visibility\|Buyer close"` đạt. Tám ca open kiểm `OPEN` ngay, `NONE → OPEN`, RPC lỗi rồi phục hồi, `NONE` kéo dài hoặc RPC treo đến hết 12 giây, kiểm fee/signer và sai ID settle. Với settle đã xác nhận, mỗi ca chỉ có một POST và không hủy authorization. Store giữ ID để chặn cấp vốn tiếp và đóng được khi RPC thấy phiên. |
| Buyer close và HTTP timeout | Cùng lệnh trên, 16 ca cho auto/approve. Phản hồi sau 6 giây được chấp nhận. Hết 60 giây thì đối chiếu đúng Escrow và ID. `CLOSING` lưu `closing` và `SETTLED` lưu `stopped`. Với `OPEN`, `NONE` hoặc RPC lỗi, Buyer báo chưa xác nhận. Kiểm cả ID/hash phản hồi, số POST và việc dọn bộ hẹn giờ của khóa Voucher tạm. |
| Scorer có và thiếu nguồn Base | `pnpm --filter @agentpay/scorer test test/app.test.ts test/sources.test.ts --reporter=verbose` đạt 22/22. Thiếu URL chỉ gọi Avalanche sau wallet-proof. Có URL thì mock Alchemy nhận đúng yêu cầu và page key. Hai nguồn cho 3 lượt nhận, 7 USDC và 2 sender. Lượt nhận sớm nhất quyết định tuổi. Trang Base cuối lỗi thì điểm dùng Avalanche. Điểm tham khảo vẫn tối đa 40 kể cả probe. |

### Phiên E1 trên Anvil

Chạy lại riêng E1 qua `pnpm --filter @agentpay/e2e test test/e2e-anvil/E1-evidence.test.ts`. Bản sao test tạm thêm truy vấn event mở và in hash/số dư, đã được dọn sau khi chạy. Cả lượt này và E1 của bộ chính đều đạt. E1 dùng Seller file với kiểm hash để tạo ba FAIL trên local.

| Mục | Kết quả |
|---|---|
| Session ID Buyer nhận | `37888177047430092845563397510026350456353243372108231843339753767536808579036` |
| Cấp vốn | Đúng một event `SessionOpened` với cùng ID. Cap 1 USDC. |
| Hash mở | `0xd15ad48ab6e5a58c00f39091a3d19ec6e274444fcb89f85f330d33bbf2e7256f` |
| Hash đóng | `0xbb08dfed4668dd0bf96b24aac7205d320813b8b7686f4615869d3736a2e11ed0` |
| Hash finalize | `0x9ebc8963efae9dd2ac67b74127da2b58855884343f3105b25e46623cf27f83d0` |
| Receipt và trạng thái | Dự kiến 15 PASS, 3 FAIL và `CLOSING → SETTLED`. Thực tế khớp, `lastSeq = 18`, tổng PASS 0,15 USDC và một feedback. |
| Số dư USDC trước → sau | Buyer 1.000 → 999,81, Seller 0 → 0,14925, Escrow 0 → 0,04075. Buyer nhận hoàn 0,81 USDC từ cap. |

## Fuji/Fly

Preflight và các GET công khai dùng cấu hình trong [handoff của A](A_Gui_C_2026-11-19.md). Escrow xác nhận trên Fuji là `0xEbBE6E2cCE97a6C2Cb93563936b5846481C942ac`.

| Dịch vụ | Kết quả GET ngày 19/11 | Git SHA đang chạy |
|---|---|---|
| Seller AVAX | Health 200. Endpoint giá trả 402, agent 306, chain 43113, đúng Escrow, URL HTTPS và Verifier Fly. | Chưa xác minh. |
| Verifier | Health 200, báo đúng chain/escrow và cả ba RPC khỏe. | Chưa xác minh. |
| Facilitator | `/supported` trả 200 cho `agentpay-session` v2 trên `eip155:43113`. | Chưa xác minh. |
| Scorer | Health 200 và đúng Escrow. `/v1/score/306` trả điểm 45, điểm tham khảo 5, 8 phiên, 4 buyer khác nhau lúc 16:25:38 giờ Việt Nam. | Chưa xác minh. |
| Keeper | Cấu hình repo khai báo process `keeper` trong app Verifier. Cần metadata Fly để xác nhận image của process đang chạy. | Chưa xác minh. |

Điểm tham khảo 5 của agent 306 chưa xác nhận ví đã có wallet-proof hay nguồn Avalanche/Base thực sự trả lịch sử. Các endpoint công khai không cung cấp Git SHA hoặc dữ liệu nguồn của điểm. Môi trường chạy thiếu thông tin ví `BUYER_2/3/4`, `DEMO_FAULT_TOKEN`, cấu hình `ALCHEMY_BASE_URL` và quyền đọc release Fly để đối chiếu phiên bản, proof và nguồn dữ liệu.

| Lượt M5 Fuji | Dự kiến | Thực tế |
|---|---|---|
| 1 | Một lần cấp vốn, 15 PASS và 3 FAIL `ORACLE_DEVIATION`, `CLOSING → SETTLED`, khôi phục công tắc lỗi. | Chưa chạy. |
| 2 | Như lượt 1. | Chưa chạy. |
| 3 | Như lượt 1. | Chưa chạy. |

Lượt nghiệm thu này gửi **0 giao dịch Fuji** và không đổi công tắc lỗi. Vì vậy chưa có session ID, hash, Receipt hoặc số dư Fuji sau lượt chạy. Ba phiên 15/15 PASS trong handoff của A thuộc lần chạy trước bản sửa.
