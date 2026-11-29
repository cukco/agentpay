# Tài liệu thuyết trình

| File | Nội dung |
|---|---|
| `slides.html` | Deck nháp 10 slide, mở bằng trình duyệt, ←/→ chuyển slide. Slide 4 phát hai clip WebM trong `assets/c10/` |
| `slides.pdf` | Bản tĩnh dự phòng (không phát video) |
| `slide-5-backend.html` / `.pdf` | Slide 5 của B (backend) |
| **`Slide Demo Day.pptx`** | **Deck chính** cho pitch 30/11 (10 slide, bản Canva). Slide 4 = ảnh demo, slide 5 = video `demo.mp4` |
| **`demo.mp4`** | **Video demo** 1:56, 1080p, không tiếng: zoom từ slide 4 → MCP trên Claude Desktop → `buyer-agent` (15 PASS, 3 FAIL, chia tiền, OverPerSession, BadScore) |
| `Ảnh slide 1.png`, `Ảnh để zoom.png` | Ảnh dùng cho đoạn mở đầu video (slide 4 bản Canva và ảnh "slide 1" bên trong) |
| `Avalanche.png` | Logo Avalanche dùng ở góc trái mọi slide |
| `AgentPay_Pitch.pptx` | Deck nháp 8 slide (tông đen–đỏ) trước khi chuyển sang bản Canva |
| `NoiDungSlide.md` | Bảng nội dung từng slide của deck nháp 8 slide, nguồn các con số |
| `KichBan.md` | Kịch bản nói 5 phút (một người thuyết trình). Còn theo deck 8 slide, cần cập nhật theo deck 10 slide + video 1:56 |
| `QuayDemo.md` / `.docx` | Các bước quay video demo (MCP trên Claude Desktop + `buyer-agent`), dựng video, đưa lên Canva |
| `QA.md` | Câu hỏi đáp cho phần Q&A |
| `assets/c10/AgentPay_Slide_03_Giai_phap.pptx` | Slide 3 gốc của C (có speaker notes) |
| `assets/dashboard-rules.png` | Ảnh Dashboard luật người mua |

Hai clip ở slide 4 quay trên **Anvil local** với ví MetaMask giả, chưa phải Fuji: khi chiếu, nói rõ "bản diễn tập trên Anvil local".

Xuất lại PDF (cần Playwright có Chromium):

```sh
node pitch/render-slides.mjs /absolute/path/to/playwright/index.mjs
```
