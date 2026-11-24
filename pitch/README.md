# Tài liệu thuyết trình

| File | Nội dung |
|---|---|
| `slides.html` | Deck nháp 10 slide, mở bằng trình duyệt, ←/→ chuyển slide. Slide 4 phát hai clip WebM trong `assets/c10/` |
| `slides.pdf` | Bản tĩnh dự phòng (không phát video) |
| `slide-5-backend.html` / `.pdf` | Slide 5 của B (backend) |
| `QA.md` | Câu hỏi đáp cho phần Q&A |
| `assets/c10/AgentPay_Slide_03_Giai_phap.pptx` | Slide 3 gốc của C (có speaker notes) |
| `assets/dashboard-rules.png` | Ảnh Dashboard luật người mua |

Hai clip ở slide 4 quay trên **Anvil local** với ví MetaMask giả, chưa phải Fuji: khi chiếu, nói rõ "bản diễn tập trên Anvil local".

Xuất lại PDF (cần Playwright có Chromium):

```sh
node pitch/render-slides.mjs /absolute/path/to/playwright/index.mjs
```
