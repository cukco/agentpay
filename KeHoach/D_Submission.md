# D10–D12 — Quay, dựng và bàn giao

## Tài sản đã chuẩn bị

- `Video_KichBan.md`: 8 màn/180 giây, lời thoại, lệnh và điều kiện quay.
- `demo/slides.html`: 10 slide nháp, mở trực tiếp bằng trình duyệt; phím ←/→ chuyển trang, Ctrl+P xuất PDF.
- `demo/slides.pdf`: bản PDF nháp dự phòng.
- `demo/assets/dashboard-rules.png`: ảnh dashboard thật từ Playwright/Anvil; không phải Fuji.
- `demo/subtitles.vi.srt`, `demo/subtitles.en.srt`: phụ đề nháp.
- `demo/assets/c10/`: slide 3 PowerPoint + speaker notes và 4 clip diễn tập 1080p của C; take 02 mỗi màn được gắn ở slide 4, take 01 giữ dự phòng. Nguồn và SHA-256 trong `manifest.json`.
- `Pitch_QA.md`: câu trả lời cho câu hỏi dự kiến.

## Còn phải thực hiện ngoài môi trường hiện tại

- [ ] A/B kiểm tra slide 5, 6, 7; nhóm duyệt slide 3 đã nhận từ C và cung cấp kết quả tích hợp mới nhất.
- [ ] Hoàn thiện E1 với production relay B; kiểm toàn bộ stack và E2E Fuji 3 lần liên tiếp. E3/E5 với SDK và ca fork registry thật đã chạy qua.
- [ ] Nhóm bug bash 4 giờ, xử lý lỗi đỏ/vàng; A quyết định tag v0.1.0-demo.
- [ ] Quay ít nhất 2 take/màn với MetaMask thật và service đã ghép.
- [ ] Thu lời thoại, dựng video ≤ 3 phút, đồng bộ phụ đề, gắn hash thật.
- [ ] Thay ảnh/video nháp ở slide 4 bằng lượt demo hoàn chỉnh; đưa lên Google Slides/Canva nếu nhóm dùng.
- [ ] Tập pitch 3 lần có bấm giờ; mỗi người trả lời 1–2 câu.
- [ ] A rà soát bí mật trước khi mở repo public; không đổi visibility tự động.
- [ ] Điền form nộp và kiểm tra các link bằng cửa sổ chưa đăng nhập.
- [ ] Nộp và lưu ảnh xác nhận. Chưa thực hiện vì chưa có nơi nộp/tài khoản.

## Nội dung nộp dự thảo

**Tên:** AgentPay — Không đạt thì không trả, cho AI agent.

**Mô tả:** AgentPay ký quỹ USDC theo phiên trên Avalanche Fuji, kiểm định từng kết quả theo
Spec đã khóa và dùng bằng chứng ký số để chốt tiền. Người mua giữ quyền đặt hạn mức theo
phiên/ngày, điểm tối thiểu, danh sách bên bán và quyền tạm dừng. Uy tín kết hợp lịch sử giao
dịch thực với nguồn tham khảo có trần và chứng minh sở hữu ví.

**Trạng thái cần công bố trung thực:** prototype; Verifier, Arbiter và Scorer còn do nhóm vận hành.
Không cam kết chống mọi prompt injection hoặc chặn `transfer` trực tiếp của ví đã lộ khóa.

**Repo:** https://github.com/cukco/agentpay (kiểm tra quyền truy cập trước khi nộp).

**Video:** đã có 4 clip diễn tập C10 trên local; chưa có video hoàn chỉnh hoặc URL nộp.

**Slides:** bản nháp local trong `demo/`; chưa có URL chia sẻ.

**Địa chỉ contract:** dùng `DEPLOYMENTS.fuji` sau khi nhóm xác nhận đúng deployment quay.

**Ngày/đơn vị nộp, team và contact:** chờ người dùng cung cấp.
