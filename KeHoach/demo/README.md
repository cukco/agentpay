# Bộ trình bày nháp của D

Mở `slides.html` bằng trình duyệt, dùng ←/→ để chuyển slide. Slide 4 có hai video
WebM điều khiển độc lập; chuyển slide sẽ dừng phát. PDF là 10 trang tĩnh dự phòng,
không phát video. Ảnh Dashboard từ kiểm thử Anvil nằm ở `assets/dashboard-rules.png`.

## Bàn giao C10

Nguồn: [commit 5c82154 của C](https://github.com/cukco/agentpay/blob/5c821549439130d4465d5e94b8b65cceaf370b52/demo/handoff/c10/C10_AgentPay_Ban_giao_D.zip).
Các tệp gốc được giữ nguyên trong `assets/c10/`; `manifest.json` ghi SHA-256 để đối chiếu.

- Slide 3 đã tiếp nhận nội dung từ PowerPoint của C. Bản `.pptx` và speaker notes gốc
  vẫn có thể chỉnh sửa/import vào deck chung.
- Slide 4 chọn take 02 Seller (18,36 giây) và duyệt (16,96 giây); cả hai phát được ở
  1920 × 1080. Take 01 giữ làm dự phòng. Poster lấy từ khung hình giây 1 của từng clip.
- Seller dùng middleware thật để trả HTTP 402. Clip duyệt dùng Escrow thật trên Anvil
  local, provider MetaMask giả, Verifier/Scorer fixture. Giữ nhãn môi trường trong clip
  và trên slide khi dựng; đây chưa phải demo Fuji hay luồng E1 tích hợp đầy đủ.
- Chưa thu lời thoại và chưa dựng thành phim 180 giây. Phụ đề trong thư mục này là
  bản nháp cho toàn bộ kịch bản, không phải phụ đề đã đồng bộ với hai clip C10.

Lời nói cho slide 3: luật EOA được kiểm lúc mở phiên. Chế độ tự động dùng ví riêng;
chế độ duyệt dùng ví chính mở phiên một lần rồi khóa tạm ký Voucher. Cap khóa vào
Escrow; quyết toán phần PASS và hoàn phần dư sau phí. ERC-8004 gắn Seller với ví nhận
và lưu feedback để Scorer dùng cho phiên sau. Luật chỉ bảo vệ chi tiêu qua AgentPay.

Khi chiếu slide 4, nói rõ: “Bản diễn tập dùng ví giả trên Anvil local.”
Lời thoại VI/EN gốc nằm trong `assets/c10/C10_Ban_giao_cho_D.md`.

## Xuất lại PDF

Cần một bản Playwright có Chromium đã cài:

```sh
node KeHoach/demo/render-slides.mjs /absolute/path/to/playwright/index.mjs
```

Lệnh xác nhận đủ 10 slide, kiểm tra overflow, rồi xuất `slides.pdf` và `preview.png`.
Xem `../D_Submission.md` để biết điều kiện quay Fuji, tập pitch và nộp còn thiếu.
