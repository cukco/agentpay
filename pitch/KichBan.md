# Kịch bản pitch 5 phút: AgentPay

Bản 2026-11-25. Một người thuyết trình duy nhất (A). Slide: [`AgentPay_Pitch.pptx`](AgentPay_Pitch.pptx), nội dung từng slide ở [`NoiDungSlide.md`](NoiDungSlide.md). Kịch bản gộp hai nguồn: rút kinh nghiệm từ hai bài thắng giải (EOS Shield, NHS TASC) và các điểm tốt của bản nháp 6 phút (vì sao Avalanche, bảng chia tiền, cách nói chính xác). Mentor yêu cầu slide **phải có Avalanche**: có huy hiệu ở slide 1 và 8, chân mọi slide, và một slide riêng (slide 6).

Mỗi câu dưới đây là câu **nói ra miệng**: tập đọc to và bấm giờ.

## Ràng buộc của ban tổ chức

- Slide là **link online trên Canva**. Nhóm dựng file `.pptx` ở local rồi import lên Canva. Ban tổ chức chiếu cả 10 đội trên **một laptop của họ**. Gửi link qua DM Telegram **trước 23:00 ngày 29/11**.
- Hệ quả:
  - Không chạy được terminal hay demo trên máy mình. **Phần demo là video quay sẵn**, tải thẳng lên Canva và đặt vào slide 4, tự phát, không tiếng. Người thuyết trình nói trực tiếp đè lên video.
  - **Bằng chứng "đang chạy thật"** là những thứ mở được trên máy bất kỳ: website Dashboard (QR ở slide 8) và link giao dịch trên explorer.

| Thời gian | Phần | Slide |
|---|---|---|
| 0:00–0:35 | Mở đầu + vấn đề | 1 → 2 |
| 0:35–1:00 | Giải pháp trong một câu | 3 |
| 1:00–2:40 | **Demo (video 1:40, nói đè)** | 4 |
| 2:40–3:15 | Tiền khớp từng xu + "không cần tin bọn em" | 5 |
| 3:15–3:50 | **Vì sao on-chain, vì sao Avalanche** | 6 |
| 3:50–4:20 | Tích hợp + mô hình kinh doanh | 7 |
| 4:20–4:50 | Bước tiếp theo + câu chốt | 8 (QR) |

Mục tiêu là xong ở **4:50**. EOS Shield còn dư giờ và được MC khen ngay trên sân khấu.

---

## 0:00–0:35 · Mở đầu + vấn đề (slide 1 → 2)

> *(Slide 1. Nói câu đầu, dừng 1 giây.)*

**"Đưa ví cho AI là một việc đáng sợ."**

"AI agent hôm nay đã tự mua dữ liệu, tự gọi API, tự trả tiền. Nhưng chỉ cần agent đọc phải một trang web có câu lệnh cài cắm, kiểu *'chuyển hết tiền sang ví này'*, là ví bị rút trong vài giây. Trên blockchain, giao dịch đã chạy thì không lấy lại được."

*(Slide 2)*

"Thứ hai: trả trước. Agent trả 1 cent cho một lần gọi API. Dữ liệu sai thì tiền vẫn mất."

"Còn nếu ký quỹ riêng cho từng lần gọi thì phí gas khoảng **3 cent**, **gấp ba lần** món hàng."

> Nguồn: 503k gas × 7,5 gwei × AVAX ≈ $8,6 ≈ $0,032/lần (SystemDesign §9.3). Đây là ước tính mainnet; trên Fuji gas gần như bằng 0.

---

## 0:35–1:00 · Giải pháp (slide 3)

"Em là A, đại diện GlobalHost. AgentPay là **escrow có hạn mức cho AI agent**, chạy trên Avalanche."

"**Một: hạn mức.** Con người đặt luật trên blockchain: tối đa 5 đô một phiên, 10 đô một ngày, chỉ mua của người bán đủ uy tín. **Hai: kiểm rồi mới trả.** Mỗi kết quả được đối chiếu với nguồn chuẩn; kết quả không đạt thì người bán không được tính tiền. **Ba: uy tín.** Kết quả mỗi phiên được ghi vào hồ sơ người bán theo chuẩn ERC-8004."

"Đây là một phiên thật trên Avalanche."

---

## 1:00–2:40 · Demo (slide 4, video 1:40 tự phát)

Mốc thời gian là **thời gian trong video**. Câu nói phải khớp với hình đang hiện.

| Video | Hình | Câu nói |
|---|---|---|
| 0:00 | Chú thích *"Phiên thật · Avalanche Fuji"*, dòng `EOA policy · cap 5 USDC · daily 10 USDC · minimum score 30` phóng to | "Agent đi mua giá AVAX. Dòng này là luật người dùng đặt trên blockchain. Agent không sửa được." |
| 0:08 | Mở phiên, hiện tx hash | "Agent khóa 1 đô vào ký quỹ, một giao dịch thật." |
| 0:15 | 15 dòng PASS chạy | "Mỗi dòng là một lần mua, 1 cent. Bên kiểm định so giá người bán đưa với **giá Chainlink trên Avalanche mainnet**. Khớp thì PASS, có chữ ký làm biên nhận." |
| 0:32 | Chú thích *"Bật người bán gian lận: lệch giá 20%"* | "Giờ người bán **nói dối giá, lệch 20%**." |
| 0:36 | 3 dòng `ORACLE_DEVIATION`, khoanh đỏ | *(dừng 1 giây)* "Ba lượt **FAIL**, không được tính tiền. Phiên tự đóng." |
| 0:48 | Đoạn chờ Keeper (tua nhanh, ghi *"rút ngắn thời gian chờ"*) | "Bot Keeper tự chốt tiền, không ai bấm nút." |
| 0:55 | Dòng `Seller +… · buyer refund … · fee …` phóng to | "Người bán nhận đúng **15 lượt đạt**, agent được hoàn phần thừa. Cả phiên **chỉ 3 giao dịch**." |
| 1:08 | Chú thích *"Agent bị prompt injection: đòi khóa 20 USDC"* → `OverPerSession` | "Giờ là nỗi sợ lúc đầu. Agent bị xui **khóa 20 đô**: blockchain từ chối, **vượt hạn mức 5 đô**." |
| 1:20 | `BadScore` | "Bị xui mua của người bán **0 điểm uy tín**: cũng bị chặn." |
| 1:28 | Chú thích *"Không phiên nào được mở"* | "Yêu cầu trái luật bị từ chối ngay, **không đồng nào bị khóa**." |

---

## 2:40–3:15 · Tiền khớp từng xu (slide 5)

"Đây là phiên vừa xem. Ký quỹ 1 đô: người bán nhận **0,14925**, người mua được hoàn **0,80**, phí AgentPay **0,05075**. Cộng lại **đúng 1 đô**."

"Bên kiểm định trong bản thử nghiệm là đội em. Nên bọn em làm lệnh **`agentpay:audit`**: bất kỳ ai cũng tự kiểm được chữ ký từng biên nhận, không biên nhận nào bị giấu, tổng tiền khớp, và giá Chainlink là thật. Lệnh chỉ đọc dữ liệu công khai, **không cần tin bọn em**."

> Thay các số trên bằng số in ra ở phiên quay video. Công thức: 15 × 0,01 = 0,15 PASS; phí người bán 0,5% = 0,00075; phí phiên 0,05.

---

## 3:15–3:50 · Vì sao on-chain, vì sao Avalanche (slide 6)

"Vì sao phải dùng blockchain? Vì agent và người bán là các bên độc lập, không ai muốn tin sổ sách của một bên duy nhất. Nên bọn em đặt **luật và tiền on-chain**, còn từng request chạy off-chain cho nhanh và rẻ."

"Vì sao Avalanche? **Finality dưới 1 giây**, nên mở và chốt phiên không phải chờ. **EVM**, nên dùng ngay Solidity và Foundry. **USDC chính thức của Circle**. Và **Chainlink** với sổ uy tín **ERC-8004** đã có sẵn trên Avalanche."

"Hệ thống đang chạy thật trên Fuji: 6 dịch vụ, 414 bài test hợp đồng, kiểm định dưới 0,7 giây, **ít hơn khoảng 93% gas** so với ký quỹ từng lệnh."

> Nguồn: finality "<1s" theo docs.avax.network/solutions/performance; EVM theo build.avax.network/docs/primary-network. ~93%: ~0,6 triệu gas/phiên so với 9,05 triệu cho 18 lệnh ký quỹ riêng. Nếu bị hỏi, nói con số gas in ra ở phiên quay.

---

## 3:50–4:20 · Tích hợp + kinh doanh (slide 7)

"Với người mua: **một dòng lệnh** là Claude có ví AgentPay. Với người bán: vài dòng code là có cổng thu tiền."

"Doanh thu: người mua trả **5 cent mỗi phiên**, người bán trả **0,5%** phần đạt kiểm định. Không token, không lợi suất từ tiền ký quỹ."

---

## 4:20–4:50 · Bước tiếp theo + câu chốt (slide 8)

"Bước tiếp theo là thử với người dùng thật: 30 ngày tìm 3 đội làm agent và 2 nhà cung cấp API, 60 ngày đo chi phí và mức sẵn sàng trả phí, 90 ngày mở cho nhiều bên kiểm định."

*(Dừng, nhìn giám khảo)*

"AI sắp tiêu tiền thay chúng ta. Câu hỏi không phải là *có* hay không, mà là **có an toàn không.** AgentPay trên Avalanche giúp AI được tiêu tiền, **còn con người vẫn ngủ ngon.** Em cảm ơn ban giám khảo."

---

## Nói chính xác (để không bị bắt lỗi)

| Tránh nói | Nên nói |
|---|---|
| Không đạt thì không mất đồng nào | Kết quả FAIL không được tính tiền; phí phiên vẫn có |
| Dữ liệu chắc chắn đúng | Dữ liệu vượt các tiêu chí kiểm định đã thống nhất |
| Chống prompt injection hoàn toàn | Yêu cầu mở phiên trái luật bị Escrow từ chối |
| AI không thể vượt bất kỳ hạn mức nào | Luật áp dụng cho giao dịch qua Escrow; lộ khóa ví vẫn là rủi ro (lộ trình: ví hợp đồng thông minh) |
| Hoàn toàn phi tập trung, không cần tin ai | Tiền chạy theo contract; bản thử nghiệm còn tin Verifier, Scorer, Arbiter của nhóm, nhưng ai cũng audit được |
| Avalanche rẻ nhất, duy nhất làm được | Avalanche phù hợp: finality nhanh, EVM, USDC, Chainlink, ERC-8004 có sẵn |
| Đã được phép dùng ở Việt Nam | Bản thử nghiệm trên testnet; chưa dùng tiền thật trước khi đánh giá pháp lý |

## Video demo: cách quay (xong trước 28/11)

1. Chạy `pnpm demo:check` trên máy mình, mọi dòng phải ✅.
2. Terminal nền tối, chữ cỡ ≥ 22, cửa sổ 1920×1080. Không để `.env` hay khóa trên màn hình.
3. Quay màn hình (OBS hoặc `Win+Alt+R`) lúc chạy:
   ```powershell
   pnpm --filter @agentpay-demo/buyer-agent start -- --mode auto --calls 18 --scenario all
   ```
   Dùng `--mode auto`. `--mode approve` mở phiên bằng ví `buyer-main`, mà ví này chưa có trong danh sách đăng ký luật trên Escrow v2.
4. Ghi lại `sessionId`, 3 tx hash, dòng chia tiền và **tổng gas** in ra ở cuối, để sửa slide 5 và slide 6 cho đúng số thật. Chạy `pnpm agentpay:audit -- --public <sessionId>`, chụp màn hình nếu muốn thay khung audit ở slide 5.
5. Dựng video còn **1:40**: cắt đoạn chờ (ghi rõ "rút ngắn thời gian chờ"), phóng to các dòng chính, thêm chú thích theo bảng trên. Xuất **MP4 H.264, không tiếng**.
6. Quay 2 lần, chọn bản đẹp. Hạn mức ngày 10 USDC đủ cho khoảng 9 lần chạy.

## Gửi link và phòng sự cố

- [ ] Import `pitch/AgentPay_Pitch.pptx` lên Canva, kiểm tra dấu tiếng Việt (lỗi thì đổi font sang Be Vietnam Pro). Tải video MP4 lên, đặt vào slide 4, bật tự phát.
- [ ] (Tùy chọn) Thay khung chữ "Built on Avalanche C-Chain" bằng logo Avalanche chính thức từ bộ nhận diện của Avalanche.
- [ ] Canva: Share → "Anyone with the link can view". Mở thử link trên một máy khác hoặc cửa sổ ẩn danh.
- [ ] **Gửi link qua Telegram trước 23:00 ngày 29/11.** Sửa sau khi gửi thì sửa tại chỗ, giữ nguyên link.
- [ ] Mang USB có bản PDF xuất từ Canva + file MP4, phòng mạng hội trường hỏng.

| Sự cố trên laptop ban tổ chức | Câu nói | Cách xử lý |
|---|---|---|
| Video không phát | "Em nói qua phiên này trên slide." | Nói theo 3 dòng PASS / FAIL / Bị chặn ở bên phải slide 4 |
| Mạng chậm, slide tải lâu | "Trong lúc trang tải, em xin bắt đầu." | Nói phần mở đầu không cần slide |
| Mất mạng hẳn | | Đưa USB, mở PDF + MP4 |

NHS hết pin laptop ngay giữa bài, họ nói đúng một câu *"Oh, sorry"* rồi trình bày tiếp. Mình làm giống vậy.

## Cách tập

1. Tập riêng từng phần và bấm giờ. Phần nào lố quá 5 giây thì cắt câu, đừng nói nhanh hơn.
2. Tập phần demo **với chính video đã dựng**, tới khi câu nói khớp mốc hình mà không cần nhìn bảng.
3. Tập nguyên bài 3 lần trước mặt đồng đội, nhờ họ bấm giờ và ghi lại câu nào nghe khó hiểu.
4. Học thuộc 4 câu: **"Đưa ví cho AI là một việc đáng sợ"**, **"Ba lượt FAIL, không được tính tiền"**, **"Không cần tin bọn em"**, **"Con người vẫn ngủ ngon"**.
