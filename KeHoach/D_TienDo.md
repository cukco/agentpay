# Tiến độ D — cập nhật 19/11/2026

Báo cáo đối chiếu kế hoạch với code đã push, test đã chạy và trạng thái dịch vụ.
Không dùng dấu tick của riêng một nhánh để suy ra toàn bộ hệ thống đã xong.

## Kết quả bổ sung trong lượt hoàn thiện

- D1: 31 issue đã gán đúng người: A `cukco`, B `huji4868`, C `Nguyencongduoc`, D `huyyhoangg11`.
  Mapping lấy từ tài khoản GitHub của tác giả commit từng phần và được kiểm lại trên issue.
- Scorer: 22/22 test. Liên kết ví khác cần chữ ký cho phép của agentWallet qua header,
  chống người ngoài tự gắn ví vào agent khác; xóa liên kết legacy chưa được cho phép.
- E2E: ghép Buyer/Seller SDK và demo C (`f0588de`); 9/10 kịch bản local đạt.
  E3: 20 request, checkpoint lưu đĩa, dừng Verifier, khởi động lại Seller, đóng sau expiry,
  Keeper finalize và số dư đúng. E5: Buyer tự kiểm PASS sai, challenge, Arbiter sửa tiền,
  cọc được trả lại. Hai ca dùng Verifier test đối kháng có kiểm soát, không thay thế B3–B6.
- Fork Fuji: dùng USDC/ERC-8004 thật, đăng ký seller mới, mở bằng HTTP Scorer/Facilitator,
  Keeper quyết toán, đối chiếu số dư và feedback registry count=1/value=100.
  Chỉ ghi giao dịch vào Anvil fork; không gửi giao dịch tới mạng Fuji thật.
- QA-04 (#55): phát hiện Keeper có thể settle thành công nhưng mất feedback do thiếu gas;
  đã bổ sung budget finalize 1.000.000 gas. 12 test Keeper và regression fork đạt.
- Lệnh kiểm tra tương đương CI của nhánh tích hợp đạt 24/24 task build/test.
  CI GitHub của các commit mới được theo dõi trực tiếp trên PR, không coi skip fork là pass.

## D1–D12

| Mục | Mức hoàn tất có bằng chứng | Còn lại / điều kiện |
|---|---|---|
| D1 | Đạt điều kiện issue đúng người; có labels/milestones/Standup/Demo checklist | Faucet hằng ngày và standup là hoạt động vận hành; chưa thực hiện thay nhóm |
| D2 | Code và test nguồn/proof hoàn tất; thêm bản sửa quyền liên kết ví | A/C review yêu cầu header mới trước public rollout |
| D3 | Điểm thật, API và chữ ký qua Escrow; đã ghép Scorer vào harness SDK/fork | Triển khai endpoint dùng chung và chạy toàn bộ stack Fuji |
| D4 | Trang luật, 16 unit/component và Playwright trên Anvil | Review/merge; lượt MetaMask thật trên Fuji |
| D5 | Màn Live/cảnh báo đã có code | Xác minh xuyên suốt với receipts/relay/close thật của B |
| D6 | 9/10 local + ca fork có token/registry thật; E3/E5 đã dùng SDK C | E1 và full production relay/checks/checkpoint integration; chưa đạt M4 10/10 |
| D7 | Kịch bản 180 giây, 10 slide; preflight Fuji | Viết/chạy đủ E1/E2/E4/E9 với endpoint B đang chạy; lưu hash/test report |
| D8 | 10 slide HTML/PDF, ảnh thật, sơ đồ, nội dung C10 | A/B/team review; chuyển deck sang Google Slides/Canva nếu giữ yêu cầu nền tảng |
| D9 | Báo cáo, 4 issue QA, sửa lỗi và regression | Buổi bug bash 4 giờ của nhóm; Fuji xanh 3 lần; A review và quyết định tag |
| D10 | 4 clip C10 (2 take × 2 màn) | Quay đủ 8 màn với deployment thống nhất và MetaMask thật hoặc fork có nhãn; thu âm |
| D11 | Phụ đề nháp VI/EN, slide 4 gắn clip, PDF | Dựng phim cuối ≤3 phút, đồng bộ phụ đề và hash thực tế |
| D12 | Q&A và nội dung/checklist nộp dự thảo | Tập 3 lần; thông tin team/đích nộp/deadline; link cuối và xác nhận nộp |

Không gộp 9/10 test local thành “90% kế hoạch D”. Kế hoạch còn tích hợp, hạ tầng,
hoạt động nhóm và tài sản trình bày chưa hoàn tất.

## Phụ thuộc thực tế sau khi đọc commit A/B/C

A đã có contract, Keeper, deployment, script fork và đăng ký seller demo #306 trên Fuji.
C đã có SDK auto/approve, checkpoint recovery và challenge watcher; đã ghép vào d/e2e.
B hiện chỉ có nền Verifier và Facilitator; chưa thấy production relay/checks/receipts/
checkpoint/close trên remote. D không cần chờ A/C viết lại các thành phần đã có.

Thứ tự tiếp tục khi B bàn giao:

1. Đồng bộ nhánh B3–B6 vào nhánh tích hợp; dùng createApp thật thay Verifier test ở các ca bình thường.
2. Hoàn thiện E1 (approve, 15 PASS/3 FAIL, auto-close, Keeper, feedback), nối Live dashboard.
3. Chạy bộ đầy đủ trên fork, rồi E1/E2/E4/E9 trên Fuji; xác nhận ba lượt liên tiếp và xử lý bug bash.
4. Quay/thu âm/dựng, duyệt slide, tập pitch và nộp.

## Ví Fuji đã kiểm tra bằng RPC chỉ đọc

| Vai trò | AVAX xấp xỉ | USDC |
|---|---:|---:|
| buyer-auto | 0,05 | 39,76 |
| buyer-main | 0,05 | 40 |
| seller | 0,049754 | 0,08955 |
| attacker | 0 | 40 |
| verifier | 0,15 | 0 |
| keeper | 0,10 | 0 |

Đây là snapshot ngày kiểm tra, không phải cam kết số dư còn nguyên về sau. Attacker cần
AVAX nếu kịch bản yêu cầu gửi giao dịch. Không xin faucet hay chuyển tiền trong lượt này.
RPC và địa chỉ ví đã có cấu hình; thiếu chính là service hoàn chỉnh và URL dùng chung.

## PR và review

- [#44 Checklist](https://github.com/cukco/agentpay/pull/44)
- [#45 Scorer](https://github.com/cukco/agentpay/pull/45), quyền liên kết ví [#54](https://github.com/cukco/agentpay/issues/54)
- [#48 Dashboard](https://github.com/cukco/agentpay/pull/48)
- [#49 QA](https://github.com/cukco/agentpay/pull/49), Keeper feedback [#55](https://github.com/cukco/agentpay/issues/55)
- [#50 E2E](https://github.com/cukco/agentpay/pull/50): chứa SDK/demo C, Scorer và QA; cần review các phụ thuộc trước merge
- [#51 Demo](https://github.com/cukco/agentpay/pull/51)

Chưa tự merge. Bản sửa đã có code/test vẫn cần review; chưa cập nhật deployment dùng chung.
