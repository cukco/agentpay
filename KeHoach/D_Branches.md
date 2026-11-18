# Các nhánh công việc của D

| Nhánh | Mục kế hoạch | Thư mục làm việc |
|---|---|---|
| `d/checklist` | D1: issues, labels, milestones | `../agentpay-d-checklist` |
| `d/scorer` | D2–D3: Scorer, nguồn điểm, API, test | `../agentpay` |
| `d/dashboard` | D4–D5: luật người mua, live, cảnh báo | `../agentpay-d-dashboard` |
| `d/e2e` | D6–D7: harness và kiểm thử | `../agentpay-d-e2e` |
| `d/demo` | D7–D8, D10–D12: kịch bản, slide, bàn giao | `../agentpay-d-demo` |
| `d/qa` | D9: bug bash và báo cáo xác minh | `../agentpay-d-qa` |

Tất cả tách từ `build`. `d/scorer` tích hợp commit core H6 `fa8ffef` của C
(cherry-pick `bba3072`), không sửa API đóng băng. Các nhánh còn lại chỉ nhập
phụ thuộc khi cần và ghi rõ trong README. PR hướng về `build`, chưa tự merge.
