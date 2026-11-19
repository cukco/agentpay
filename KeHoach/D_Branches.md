# Các nhánh công việc của D

| Nhánh | Mục kế hoạch | Pull request | Thư mục làm việc |
|---|---|---|---|
| `d/checklist` | D1: issues, labels, milestones | [#44](https://github.com/cukco/agentpay/pull/44) | `../agentpay-d-checklist` |
| `d/scorer` | D2–D3: Scorer, nguồn điểm, API, test | [#45](https://github.com/cukco/agentpay/pull/45) | `../agentpay` |
| `d/dashboard` | D4–D5: luật người mua, live, cảnh báo | [#48](https://github.com/cukco/agentpay/pull/48) | `../agentpay-d-dashboard` |
| `d/qa` | D9: sửa lỗi và báo cáo xác minh | [#49](https://github.com/cukco/agentpay/pull/49) | `../agentpay-d-qa` |
| `d/e2e` | D6–D7: harness và kiểm thử | [#50](https://github.com/cukco/agentpay/pull/50) | `../agentpay-d-e2e` |
| `d/demo` | D7–D8, D10–D12: kịch bản, slide, bàn giao | [#51](https://github.com/cukco/agentpay/pull/51) | `../agentpay-d-demo` |

PR hướng về `build`, đã commit/push, chưa tự merge. Các PR triển khai đang draft để
nhóm review và tích hợp. Các nhánh xuất phát từ `build`, nhập phụ thuộc như sau:

- `d/scorer` nhập core H6 `fa8ffef` của C qua cherry-pick `bba3072`; giữ API đóng băng.
- `d/qa` chứa bản sửa nhận diện revert qua nhiều instance viem, có regression test.
- `d/dashboard` nhập core H6 và bản sửa QA; cần Scorer/Verifier khi chạy Live đầy đủ.
- `d/e2e` chứa Scorer và bản sửa QA để chạy cùng stack. Nên review/merge #45 và #49
  trước, rồi đồng bộ #50 với `build` để tránh review lại phần phụ thuộc.
- `d/demo` chỉ chứa tài liệu và tài sản trình bày. Clip/slide C10 được lưu kèm
  provenance từ commit của C, không nhập code SDK vào nhánh tài liệu.

## Trạng thái bàn giao

- D1: đã tạo 31 issue, labels, milestones và gán đúng A/B/C/D theo tài khoản GitHub.
  Ví demo đã có cấu hình và USDC; faucet định kỳ/standup chưa thực hiện.
- D2–D3: 18 test Scorer; cần A/C review quyền liên kết ví ở [#54](https://github.com/cukco/agentpay/issues/54).
- D4–D5: 16 test unit/component + Playwright chạy với Escrow trên Anvil; Live cần
  service B thật để xác nhận end-to-end.
- D6–D7: SDK C đã ghép, 9 kịch bản local; E3/E5 dùng Verifier đối kháng có kiểm soát.
  Harness fork với USDC/ERC-8004 thật đã chạy qua mở/settle/feedback. E1, relay B và
  3 lượt Fuji toàn hệ thống còn thiếu; chưa đạt M4/Fuji.
- D8/D10/D11: 10 slide HTML/PDF nháp, kịch bản 180 giây, phụ đề VI/EN, Q&A;
  đã nhận slide 3 và 4 clip C10, chọn 2 clip lên slide 4. Chưa có phim cuối/thu âm.
- D9: đã kiểm tra tự động và ghi lỗi [#52](https://github.com/cukco/agentpay/issues/52),
  [#53](https://github.com/cukco/agentpay/issues/53), [#54](https://github.com/cukco/agentpay/issues/54);
  chưa thực hiện buổi bug bash 4 giờ cùng nhóm.
- D12: có mô tả/checklist nộp dự thảo; chưa tập pitch hoặc nộp vì thiếu đích nộp,
  video cuối và thông tin nhóm.
