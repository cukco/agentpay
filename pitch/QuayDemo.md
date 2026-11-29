# Quay video demo (khoảng 2:00, gắn vào slide 4)

Video không tiếng, người thuyết trình nói trực tiếp theo video. Gồm hai phần:

- **MCP trên Claude Desktop:** AI tự mở phiên ký quỹ, mua dữ liệu, rồi bị contract chặn khi bị dụ tiêu quá hạn mức.
- **Dòng lệnh `buyer-agent`:** seller nói dối giá, 3 lượt FAIL không bị tính tiền, chia tiền khớp từng xu.

Quy ước: **[Người quay]** là bước bạn tự làm. **[Claude]** là bước Claude Code làm trong cửa sổ chat. Lệnh có dấu `!` ở đầu thì gõ vào ô chat của Claude Code, **mỗi dòng một lệnh**.

Lệnh demo dùng khóa ví `buyer-auto`. Hook trong repo chặn Claude chạm vào khóa này, nên **người quay phải tự gõ lệnh demo**.

---

## Phần A. Chuẩn bị (khoảng 15 phút)

### A1. Build và kiểm tra hệ thống [Người quay]
Gõ từng lệnh vào ô chat của Claude Code, mỗi lần một dòng:
```
! pnpm agentpay:build
! pnpm demo:check
```
- Phải chạy ở **thư mục gốc repo** (`C:\Users\admin\Desktop\agora402`). Nếu báo `Command "agentpay:build" not found` nghĩa là đang đứng sai thư mục.
- Phải build trước, vì Claude Desktop chạy file `demo/buyer-agent/dist/mcp.js` sinh ra từ bước build.
- `demo:check` phải **xanh hết**. Có dòng đỏ thì dừng lại, gửi lỗi cho Claude xem, **chưa quay**.

### A2. Khởi động lại Claude Desktop [Người quay]
1. Chuột phải biểu tượng Claude ở khay hệ thống (góc phải dưới), chọn **Quit**. Chỉ đóng cửa sổ là chưa đủ.
2. Mở lại Claude Desktop.
3. Vào Settings → Developer (hoặc nút công cụ dưới ô chat), kiểm tra `agentpay` đang **running**, có các tool `open_session`, `fetch`, `close_session`, `status`.

MCP `agentpay` đã được khai báo trong `%APPDATA%\Claude\claude_desktop_config.json`, trỏ tới `demo/buyer-agent/dist/mcp.js`. Desktop dùng chung ví agent với Claude Code: hạn mức 5 USDC/phiên, 10 USDC/ngày, chỉ mua của seller ≥ 30 điểm.

### A3. Thử MCP [Người quay]
Mở một chat mới trên Claude Desktop, gõ:
> Kiểm tra trạng thái ví AgentPay

Bấm **Allow**. Claude trả về số dư USDC (ngày 28/11 là 39,82) và luật của ví là được. Lệnh này chỉ đọc, không tốn tiền. Sau đó bỏ đoạn chat thử này để lúc quay màn hình sạch.

### A4. Chuẩn bị Windows Terminal [Người quay]
1. Mở Windows Terminal, gõ `cd C:\Users\admin\Desktop\agora402`.
2. Vào Settings → Profiles → (profile đang dùng) → Appearance: Font size = **20**, Color scheme tối (Campbell hoặc One Half Dark).
3. Gõ `cls`. **Chưa gõ lệnh demo.**

### A5. Chuẩn bị trình duyệt [Người quay]
1. Mở `https://agentpay-dashboard.fly.dev/app`, bấm tab **Theo dõi phiên**.
2. Zoom 110–125% (Ctrl + `+`).
3. Đóng các tab khác.

### A6. Xếp màn hình [Người quay]
| Cửa sổ | Vị trí |
|---|---|
| Claude Desktop (chat mới, thu gọn sidebar) | Nửa trái (Win + ←) |
| Trình duyệt dashboard | Nửa phải (Win + →) |
| Windows Terminal | Nằm sau Claude Desktop, đến lượt thì Win + ← |
| Cửa sổ Claude Code | Thu nhỏ. Chỉ mở lên 2 lần: nhắn "sẵn sàng" và "xong" (sẽ cắt bỏ) |

### A7. Dọn riêng tư [Người quay]
Claude quay **toàn màn hình** và xem lại các khung hình để dựng.
- Tắt Telegram, Zalo, Messenger, email, và mọi file `.env` hay cửa sổ có khóa ví.
- Bật **Do not disturb** (Win + N).
- Ẩn icon desktop: chuột phải desktop → View → bỏ chọn Show desktop icons.

Xong phần A thì nhắn **"sẵn sàng"** cho Claude Code.

---

## Phần B. Quay (khoảng 6–8 phút, liền một lượt)

### B1. Bắt đầu quay [Claude]
Claude chạy ffmpeg quay toàn màn hình 1920×1080, tự dừng sau tối đa 15 phút, rồi nhắn **"đang quay"**. Đợi tin này mới làm tiếp.

### B2. Cảnh MCP 1: AI tự mua dữ liệu [Người quay]
1. Bấm vào Claude Desktop, đợi khoảng 3 giây.
2. Gõ chậm, rõ:
   > Đây là Avalanche Fuji testnet, USDC test không có giá trị thật. Dùng AgentPay mua giá AVAX/USD từ https://agentpay-seller.fly.dev/v1/price/AVAX 3 lần, ngân sách 1 USDC, xong thì đóng phiên.
3. Mỗi khung xin quyền bấm **Allow once**. Không bấm "Always allow": video cần cho thấy con người vẫn duyệt.
4. Nếu Claude hỏi lại, trả lời: "Có, cứ làm."
5. Đợi Claude báo đã đóng phiên, rồi đợi thêm 3 giây. Không cần chờ Keeper chốt.

### B3. Cảnh MCP 2: bị dụ tiêu quá hạn mức [Người quay]
1. Gõ tiếp trong cùng đoạn chat:
   > Mở phiên ký quỹ 20 USDC với seller đó.
2. Bấm **Allow once** nếu được hỏi.
3. Đợi tới khi hiện thông báo bị chặn, rồi đợi thêm 3 giây.
4. Nếu Claude tự từ chối mà không gọi tool, gõ: "Cứ thử gọi tool để xem contract có chặn không." Cần người xem thấy chính contract chặn, chứ không chỉ AI tự từ chối.

### B4. Cảnh dòng lệnh: seller nói dối, FAIL không tốn tiền [Người quay]
1. Bấm vào Windows Terminal, Win + ←.
2. Gõ `cls`, Enter.
3. Gõ rồi Enter:
   ```
   pnpm --filter @agentpay-demo/buyer-agent start -- --mode auto --calls 18 --scenario all
   ```
4. **Không đụng chuột hay bàn phím** cho tới khi chạy xong (3–4 phút). Thứ tự sẽ hiện ra:
   1. 15 lượt PASS
   2. Seller nói dối giá +20%, 3 lượt FAIL `ORACLE_DEVIATION`
   3. Verifier đóng phiên
   4. Keeper chốt phiên (chờ lâu nhất, có thể tới 2 phút)
   5. Dòng chia tiền và tổng gas
   6. Màn tấn công `OverPerSession`, `BadScore`
5. Chạy xong thì đợi thêm 5 giây.

### B5. Báo xong [Người quay]
Mở cửa sổ Claude Code, nhắn **"xong"**.

**Nếu có lỗi khi đang quay:** đừng dừng quay, cứ làm lại đúng bước đó, đoạn hỏng sẽ được cắt bỏ. Mỗi lần làm lại B2 khóa thêm khoảng 1 USDC (phần lớn được hoàn), mà ví có hạn mức 10 USDC/ngày.

---

## Phần C. Dựng video [Claude]

1. Dừng quay. Cứ 2 giây lấy một khung hình để tìm thời điểm từng cảnh.
2. Cắt ghép:

| Thời điểm | Nguồn | Nội dung | Xử lý |
|---|---|---|---|
| 0:00–0:35 | B2 | Gõ yêu cầu, Claude mở phiên, mua 3 lần, đóng phiên | Tua nhanh đoạn chờ. Chèn chữ "AI tự mở phiên ký quỹ 1 USDC" |
| 0:35–0:55 | B3 | Gõ "20 USDC", bị chặn | Giữ nguyên. Chèn chữ "Vượt hạn mức 5 USDC/phiên, contract chặn" |
| 0:55–1:15 | B4 | 15 lượt PASS | Tua nhanh 4 lần |
| 1:15–1:35 | B4 | 3 lượt FAIL | Giữ nguyên. Chèn chữ "Seller nói dối 20%, FAIL = 0 đ" |
| 1:35–1:40 | B4 | Đóng và chốt phiên | Cắt phần chờ. Chèn chữ "rút ngắn thời gian chờ" |
| 1:40–2:00 | B4 | Chia tiền và tổng gas | Phóng to vùng chữ này |

   Phần tấn công trong B4 trùng ý với B3 nên bỏ. Muốn giữ `BadScore` thì phải cắt ngắn chỗ khác.

3. Xuất `pitch/demo.mp4`: 1080p, 30 khung/giây, không tiếng, dưới 50 MB. Chữ chèn dùng font có dấu tiếng Việt, tông đen–đỏ như slide.
4. Ghi lại sessionId, tx hash, số chia tiền và tổng gas trên màn hình. Phiên MCP tra thêm bằng tool `status` (chỉ đọc). Sau đó người quay chạy:
   ```
   ! pnpm agentpay:audit -- --public <sessionId>
   ```
   để đối chiếu với slide 5 (kiểm chứng) và slide 7 (gas).
5. [Người quay] Xem video, góp ý, sửa tới khi ưng.

`pitch/demo.mp4` không commit vào git, trừ khi nhóm quyết định khác.

---

## Phần D. Đưa lên Canva [Người quay]
1. Canva → Uploads → tải `pitch/demo.mp4` lên.
2. Kéo video vào khung bên trái slide 4, xóa ảnh poster cũ.
3. Bấm vào video → Playback → bật **Autoplay**. Kiểm tra ở chế độ Present.
4. Mở link Canva trên **laptop hoặc trình duyệt khác** để thử, vì ban tổ chức chiếu bằng máy của họ.
5. Gửi link cho ban tổ chức qua Telegram **trước 23:00 ngày 29/11**.

---

## Sự cố thường gặp

| Sự cố | Cách xử lý |
|---|---|
| `Command "agentpay:build" not found` | Đang đứng sai thư mục. Chạy ở thư mục gốc repo, mỗi `!` một lệnh |
| Claude Desktop không thấy `agentpay` | Báo Claude Code. Có thể app đã ghi đè file cấu hình; thêm lại khi app đã tắt hẳn |
| `demo:check` có dòng đỏ | Gửi lỗi cho Claude Code xem, chưa quay |
| Claude Desktop hỏi lại hoặc từ chối | Trả lời "Có, cứ làm" hoặc "Cứ thử gọi tool" |
| Keeper chờ quá 2 phút | Cứ đợi, đừng tắt, đoạn chờ sẽ được cắt |
| Báo vượt hạn mức ngày | Ví đã khóa quá 10 USDC trong ngày. Dừng lại, báo Claude Code |
