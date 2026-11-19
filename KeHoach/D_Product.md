# Kế hoạch của D — Product + QA Lead

> Tiến độ hợp nhất mới nhất: [D_TienDo.md](D_TienDo.md). Các nhánh chức năng có checklist riêng; xem báo cáo để phân biệt code local và tích hợp hoàn chỉnh.

> Phụ trách: Scorer (`packages/agentpay-scorer`), Dashboard (`packages/agentpay-dashboard`), E2E (`packages/agentpay-e2e`), checklist §11.0, bug bash, slide, đạo diễn video, nộp bài.
> Đọc trước: SystemDesign §5.4, §5.8, §6.11, §11.0, §14.5; `AgentPay_ThietKe.md` A2 (công thức điểm); `packages/agentpay-core/src/api.ts` (API Scorer).
> Quy ước: Scorer theo `createApp(deps)` + `clock`; E2E chạy mọi service trong cùng một tiến trình.

---

## D1 · H0–H3 · Faucet ✅ · Issues (làm ngay đầu H3, 30 phút)

- [x] Tạo nhãn trên GitHub: `A`, `B`, `C`, `D`, `contract`, `security`, `e2e`, `demo`, `bug`; milestone `M1`…`M6`.
- [x] Mỗi dòng của SystemDesign §11.0 là **1 issue**: tiêu đề `[V#] mô tả ngắn`; nội dung: cơ chế xử lý, test bắt buộc (copy từ file kế hoạch của người phụ trách), người phụ trách. Gắn nhãn + milestone.
- [x] Issue "Standup log" (A ghi), issue "Demo checklist" (D giữ).
- [ ] Mỗi sáng xin lại USDC ở faucet.circle.com cho `buyer-auto`, `buyer-main`, `attacker`.

**Xong khi:** mỗi dòng §11.0 có 1 issue đúng người.


Cập nhật 19/11/2026: 31 issue đã gán đúng GitHub account từ tác giả commit: A=`cukco`, B=`huji4868`, C=`Nguyencongduoc`, D=`huyyhoangg11`. Đã kiểm tra Fuji: buyer-auto 39,76 USDC, buyer-main và attacker mỗi ví 40 USDC; chưa xin faucet lại. Attacker hiện thiếu AVAX nếu cần gửi giao dịch.

---

## D2 · H3–H10 · Scorer phần tham khảo (nguồn, probe, danh sách chặn, chứng minh ví)

- [x] `src/sources/routescan.ts`: lịch sử nhận USDC trên **Avalanche mainnet** của một ví:
  `GET https://api.routescan.io/v2/network/mainnet/evm/43114/etherscan/api?module=account&action=tokentx&contractaddress=0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E&address=<ví>&sort=asc`
  → số giao dịch nhận, tổng USD, số người gửi khác nhau, tuổi giao dịch đầu tiên. Cache 1 giờ. Lỗi mạng → trả `null` (không tính nguồn này, không làm sập Scorer).
- [x] `src/sources/probe.ts`: gọi endpoint của bên bán không kèm thanh toán → phải là 402 hợp lệ (`parsePaymentRequired` + `validateSpec` của core) và `seller` khớp `agentWallet`. Chạy định kỳ mỗi 10 phút, lưu `lastProbe`.
- [x] `src/sources/blocklist.ts` + `data/blocklist.json`: danh sách ví OFAC / lừa đảo tĩnh (lấy danh sách địa chỉ EVM công khai của OFAC SDN; ghi nguồn và ngày lấy trong file). Thêm ví `attacker` để demo.
- [x] `src/proof.ts`: `POST /v1/sellers/:agentId/wallet-proof` kiểm `personal_sign` của `walletProofMessage(agentId, wallet, issuedAt)` (core), `issuedAt` không quá 10 phút; lưu ví mainnet đã chứng minh. **Chưa chứng minh thì không dùng lịch sử của ví đó.**
- [x] `src/score/reference.ts`: điểm tham khảo 0–40 (trần 40, D-A2):
  `min(40, 10·log10(1 + số_giao_dịch) + 10·log10(1 + tổng_USD / 100) + min(10, số_tháng_hoạt_động) + (probe đạt ? 5 : 0))`. Ghi công thức này vào README của Scorer.
- [x] `src/db.ts` (SQLite): `sellers`, `score_inputs`, `attestations` (SystemDesign §8.2).

**Test — `test/reference.test.ts`, `test/proof.test.ts`, `test/probe.test.ts`** (Routescan giả bằng `fetch` mock)
- [x] Điểm tham khảo không bao giờ vượt 40, kể cả với ví rất lớn (V14)
- [x] Không chứng minh sở hữu ví → nguồn Routescan không được tính (V14)
- [x] Chữ ký chứng minh sai / quá 10 phút → từ chối
- [x] Routescan lỗi → điểm vẫn tính được từ nguồn còn lại
- [x] Probe: 402 sai định dạng hoặc `seller` khác `agentWallet` → probe thất bại

---

## D3 · H10–H14 · Điểm thật + ký `ScoreAttestation` + API

- [x] `src/score/real.ts`: đọc sự kiện của Escrow (`SessionOpened` lấy `buyer`, `cap`; `Settled`; `FeedbackGiven`; `EquivocationProven`) + `getSummary(agentId, [escrow], "agentpay", "")` để đối chiếu:
  - chỉ tính phiên có `passedAmount ≥ 100000` ($0,10)
  - bỏ phiên có `buyer` = ví `seller` hoặc ví đã chứng minh của bên bán
  - **trung bình theo người mua trước** (mỗi người mua 1 phiếu), rồi mới trung bình giữa các người mua; trọng số trong trần theo `log(passedAmount)` (V13)
  - `n` = số người mua khác nhau
- [x] `src/score/combine.ts`: `score = round((k·tham_khảo + n·thật) / (k + n))`, `k = 8`. Chưa có phiên thật → `score = tham_khảo`, `flags` bit 0 = 1.
- [x] `src/attest.ts`: `GET /v1/attestation/:agentId?wallet=0x...`:
  - đọc `identity.getMetadata(agentId, "agentWallet")`; khác `wallet` → **409, không ký** (V15)
  - ví trong blocklist → `flags` bit 1 = 1 (vẫn ký, để contract chặn bằng `SellerFlagged`)
  - `validUntil = now + 3000` (dưới trần 3.600 của contract, chừa lệch giờ)
  - ký bằng `signScoreAttestation` (core, domain `"AgentPay Scorer"`) với `SCORER_PRIVATE_KEY`
- [x] `GET /v1/score/:agentId` → `ScoreResponse` (cho dashboard).
- [x] `createApp({ db, publicClient, mainnetFetch, clock, signer })`, cổng 8788.

**Test — `test/real.test.ts`, `test/attest.test.ts`**
- [x] 50 phiên PASS từ 1 người mua → tính như 1 phiếu (V13)
- [x] Phiên < $0,10 bị bỏ; phiên do ví của bên bán mua bị bỏ (V13)
- [x] Ví OFAC → `flags & 2`; `wallet` không khớp `agentWallet` → 409 (V15)
- [x] Attestation do Scorer ký được Escrow trên anvil chấp nhận (`openWithAuthorization` thành công); để quá 1 giờ → `AttestationExpired` (V-SC)

**Bàn giao H12–H14 cho A, C:** Scorer chạy local, C dùng trong Buyer SDK.

---

## D4 · H14–H24 · Dashboard khung + trang Luật người mua

- [x] Kết nối MetaMask (EIP-1193), bắt buộc mạng 43113; đọc địa chỉ Escrow từ `DEPLOYMENTS` (local: `deployments/local.json`).
- [x] **Trang Luật người mua** (`src/pages/Rules.tsx`):
  - nhập ví người mua → đọc `buyerPolicy`, `bucket`, `availableDaily`, `pendingLoosen`, `pendingAdmin`
  - chưa đăng ký và ví đang kết nối chính là người mua (chế độ Duyệt) → form `registerBuyer(admin, policy)`
  - ví đang kết nối là admin → các nút `tighten`, `proposeLoosen`, `cancelLoosen`, `pauseBuyer`, `setSellerAllowed`, `proposeAdmin` / `cancelAdmin`, `applyLoosen` (khi đã tới giờ). Gửi giao dịch thẳng từ ví admin
  - hiện đồng hồ đếm ngược tới `effectiveAt` của thay đổi đang chờ
- [x] Đọc lịch sử sự kiện của người mua (`getLogs` theo đoạn) → bảng "Lịch sử".
- [x] Chia thành component nhỏ; số USDC hiển thị dạng `$1.23` (hàm dùng chung).

**Test (vitest + Testing Library)**
- [x] Hàm phân loại siết / nới của form khớp đúng `_isTighter` của contract (cùng 10 ca với test của A)
- [x] Định dạng tiền, đếm ngược

**Xong khi:** trên anvil, đặt luật → siết → đề xuất nới → hủy, tất cả bằng giao diện.

---

## D5 · H24–H34 · Dashboard màn demo + cảnh báo

- [x] `src/pages/Live.tsx`: chọn phiên → dòng thời gian (mở, từng request, đóng, finalize); bộ đếm PASS / FAIL / INCONCLUSIVE cập nhật mỗi giây từ `GET /v1/sessions/:id` + `/receipts` của Verifier; số dư USDC của người mua và bên bán; điểm uy tín + số người mua khác nhau từ Scorer; link Snowtrace cho mỗi giao dịch.
- [x] **Cảnh báo bắt buộc** (SystemDesign §5.8):
  - có `LoosenProposed` hoặc `AdminProposed` đang chờ → băng đỏ + nút `cancelLoosen` / `cancelAdmin` (V-ADM)
  - chi tiêu trong 1 giờ > 50% `dailyCap`
  - phiên mở với bên bán chưa từng dùng (V16)
- [x] Bố cục đẹp vừa đủ cho video 1080p (chữ lớn, màu PASS xanh / FAIL đỏ).

**Test (Playwright, `packages/agentpay-dashboard/e2e/`)**
- [x] Đặt luật bằng giao diện
- [x] `proposeLoosen` → hiện cảnh báo + nút hủy; bấm hủy → cảnh báo mất (V-ADM)
- [x] Bấm `pauseBuyer` → trạng thái "Đang dừng"

---

## D6 · H24–H36 · Harness E2E + 10 kịch bản trên anvil (song song với D5)

- [ ] `packages/agentpay-e2e/src/harness.ts` — `startStack()`:
  1. chạy `anvil --fork-url $FUJI_RPC_URL_1 --port 0` (có USDC và ERC-8004 thật của Fuji)
  2. deploy Escrow (dùng artifact `contracts/out`), `addVerifier`, đặt `scorerSigner`
  3. đăng ký agent ERC-8004 cho seller trên fork
  4. dựng Scorer, Verifier, Facilitator, Keeper, seller demo trong cùng tiến trình bằng `createApp(...)` trên cổng ngẫu nhiên, **dùng chung một clock** đồng bộ với `evm_increaseTime`
  5. trả về client của Buyer SDK, hàm `advance(seconds)`, `balances()`, `stop()`
- [ ] `test/e2e-anvil/*.test.ts` (mỗi kịch bản 1 file, timeout 120 giây):

| # | Kịch bản | Kiểm | Lỗ hổng |
|---|---|---|---|
| E1 | Luồng demo chính: `registerBuyer` → mở phiên $1 (chế độ Duyệt, `window.ethereum` giả) → 15 PASS → bật lỗi → 3 FAIL → tự đóng → `finalize` | số dư 3 bên, 1 feedback đúng giá trị | Demo §14.5 |
| E2 | Prompt injection, chế độ `auto`: đòi phiên $20 → `OverPerSession`; bên bán điểm thấp → `BadScore` | không có phiên nào được mở | V-PROMPT |
| E3 | Tắt Verifier giữa phiên → seller tự nộp checkpoint sau `expiry` | seller nhận đúng tiền tới checkpoint | S5 |
| E4 | Không ai đóng → Keeper `refund` sau `expiry + 10 phút` | hoàn 100%, không feedback | §6.6 |
| E5 | Verifier giả ký PASS sai → Buyer SDK khiếu nại → Arbiter `resolveChallenge(upheld)` | tiền sửa đúng, cọc trả lại | V1 |
| E6 | Arbiter không xử lý → `expireChallenge` sau 24 giờ | hoàn 100% + trả cọc | S12 |
| E7 | Seller equivocation → `proveEquivocation` | hoàn 100%, feedback −100 | V3 |
| E8 | `revokeVerifier` giữa phiên → không mở được phiên mới; phiên cũ `refund` | đúng như mô tả | V1 |
| E9 | Mở phiên rồi bỏ đi trước request đầu → `closeEmpty` | hoàn 100%, không phí | V9 |
| E10 | Admin `pauseBuyer` từ dashboard → agent không mở được phiên | `BuyerIsPaused` | §6.10 |

- [ ] `pnpm --filter @agentpay/e2e test:anvil` chạy cả 10; thêm vào CI (job riêng, cần `FUJI_RPC_URL_1` trong GitHub Secrets).

**Trong lúc chờ (trước H22):** viết harness + E4, E8, E9 (chỉ cần contract + Keeper + Verifier).
**Xong khi (M4, H48):** 10/10 xanh trên CI.

---

## D7 · H36–H44 · E2E trên Fuji + kịch bản video + dàn ý slide

- [ ] `test/e2e-fuji/`: chạy E1, E2, E4, E9 trên Fuji thật với endpoint public của B (`E2E_TARGET=fuji`). Phiên ngắn: `expiry` 3 phút, `challengeWindow` 30 giây. Mỗi lần chạy in ra link Snowtrace.
- [x] **Kịch bản video từng giây** (`KeHoach/Video_KichBan.md`): 8 màn theo SystemDesign §14.5; mỗi màn ghi: thời lượng, màn hình nào, ai thao tác, lệnh gõ, câu thoại (Việt), chú thích chữ trên màn hình.
- [ ] **Dàn ý 10 slide** theo §7 file tổng; xin nội dung từ A (slide 6, 7), B (5), C (3).

## D8 · H44–H48 · Slide nháp 1
- [ ] Làm slide (Google Slides hoặc Canva), có ảnh chụp dashboard thật và sơ đồ kiến trúc. Cả team góp ý ở họp đứng H48.

## D9 · H48–H54 · Chủ trì bug bash (M5)
- [ ] Chia cặp tấn công: A → B, B → C, C → D, D → A. Mỗi người 4 giờ, theo checklist §11.0.
- [ ] Mỗi lỗi tìm được thành issue nhãn `bug` + mức độ; lỗi 🔴 sửa ngay, 🟡 sửa trước H54, 🟢 ghi lại.
- [ ] E2E Fuji xanh **3 lần liên tiếp** → báo A tag `v0.1.0-demo`.

## D10 · H54–H62 · Quay video (đạo diễn)
- [ ] Chuẩn bị theo §8 file tổng: ví đã `registerBuyer`, seller đã đăng ký ERC-8004, đủ tiền, `challengeWindow` 30 giây, dashboard + Snowtrace mở sẵn, tắt thông báo máy.
- [ ] Quay theo kịch bản D7, mỗi màn ≥ 2 bản. Màn MetaMask quay cận. Thu tiếng riêng.
- [ ] Fuji lỗi → quay bản anvil fork (ghi rõ trên video).

## D11 · H62–H68 · Dựng video + slide cuối
- [ ] Dựng ≤ 3 phút; phụ đề Việt + Anh; chèn mã giao dịch ở màn 3 và 5.
- [ ] Slide bản cuối, gắn video vào slide 4; xuất PDF dự phòng.

## D12 · H68–H72 · Tập pitch + nộp
- [ ] Tập 3 lần có bấm giờ, mỗi người trả lời 1–2 câu Q&A đã soạn.
- [ ] Nhắc A làm bước dọn bí mật trước khi mở repo public (H66).
- [ ] Nộp: link repo, video, slide, mô tả. Chụp màn hình xác nhận đã nộp.

## Bàn giao nhánh d/scorer (2026-11-19)

D2–D3 đã triển khai; 22 test gồm API, nguồn và Anvil. Xem README package.
Scorer đọc sự kiện mở/feedback và trạng thái phiên cuối tại cùng một block để bao gồm settlement, resolution và equivocation.
Snapshot OFAC có nguồn/hash; ví attacker được thêm qua ATTACKER_ADDRESS khi có địa chỉ demo.
Chưa công bố endpoint public hoặc bàn giao qua tin nhắn cho A/C.

## Bàn giao E2E (2026-11-19)

Nhánh `d/e2e` đã ghép SDK/demo C từ c/avax-demo, Scorer và bản sửa QA.
9 kịch bản E2–E10 đạt; E3/E5 dùng Verifier test có kiểm soát với SDK thật để kiểm
outage/checkpoint khôi phục từ đĩa và false PASS → challenge → Arbiter trả cọc.
E1 còn TODO, vì production relay/checks/receipts/checkpoint/close của B chưa có.
Harness fork đã chạy với USDC/ERC-8004 thật của Fuji, đăng ký seller mới, mở qua HTTP
Scorer/Facilitator, Keeper settle và feedback count=1. Tìm/sửa lỗi gas feedback Keeper #55.
M4 chưa đạt: chưa chạy 10 ca với đầy đủ service thật, chưa E2E Fuji 3 lần liên tiếp.
Job CI local 9 ca và job fork tùy chọn; preflight Fuji chỉ đọc. Xem README package.

QA-03 bổ sung: liên kết ví mainnet khác cần chữ ký cho phép từ agentWallet hiện tại qua
header X-AgentPay-Wallet-Authorization; body API/core giữ nguyên. Chữ ký ràng buộc agent,
ví đích, thời gian, chain và escrow. Xóa proof legacy chưa có xác thực; A/C cần review
cách tích hợp header trước public rollout. Xem README và regression test.

## Bàn giao Dashboard (2026-11-19)

D4–D5 triển khai trên nhánh `d/dashboard`. 16 test unit/component, build và Playwright trên Anvil đã qua.
Browser test: đăng ký → siết → đề xuất nới → hủy → pause; contract chặn mua tiếp bằng BuyerIsPaused. Đã kiểm tra layout mobile 390px.
Màn Live kết nối API đóng băng; chưa xác nhận trọn luồng live với backend thật do build chưa có endpoint receipts/relay.
Ví test dùng provider EIP-1193, chưa quay với extension MetaMask thật.

## Tiến độ D1 (2026-11-19)

Đã tạo 31 issue (#13–#43), nhãn và M1–M6. Xem `D_Issues.md`.
Mỗi dòng §11.0 có issue chứa test, người phụ trách theo vai A/B/C/D.
Chưa gán GitHub assignee vì chưa có mapping username; chưa xin faucet do chưa có địa chỉ ví của người dùng.
Script `scripts/d-checklist.py --apply` chỉ tạo tài nguyên còn thiếu, không ghi đè issue hiện có.

## Bàn giao nội dung demo (2026-11-19)

Nhánh `d/demo`: kịch bản 8 màn/180 giây, phụ đề VI/EN, 10 slide HTML + PDF nháp, ảnh Dashboard thật từ Anvil, Q&A và checklist nộp.
PDF xác nhận 10 trang, đã kiểm overflow từng slide bằng Chromium.
Đã tích hợp nội dung slide 3, PowerPoint có speaker notes và 4 clip diễn tập 1080p từ bàn giao C10 (2 take/màn Seller và duyệt SDK); slide 4 phát hai take được chọn. Giữ nhãn Anvil local/provider MetaMask giả và fixture. Chưa có góp ý A/B, Google Slides/Canva, quay Fuji/thu âm/video cuối, buổi tập pitch hoặc xác nhận nộp. D8/D10/D11/D12 chưa được đánh dấu hoàn tất.
