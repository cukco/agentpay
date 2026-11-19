# AgentPay — Kế hoạch 3 ngày (bản chi tiết v2)

> Team 4 người, 72 giờ. Phạm vi **đầy đủ** theo `AgentPay_SystemDesign.md` (§14.1 + §14.2 + toàn bộ test §11.0). Không cắt tính năng nào.
> **H0** = lúc kickoff. Ngày 1 = H0–H24, Ngày 2 = H24–H48, Ngày 3 = H48–H72.
> File này là **tổng quan cho cả nhóm**. Việc của từng người nằm trong file riêng:
>
> | Người | Vai | File kế hoạch |
> |---|---|---|
> | **A** | Contract Lead + Tech Lead | [`KeHoach/A_Contract.md`](KeHoach/A_Contract.md) |
> | **B** | Backend Lead | [`KeHoach/B_Backend.md`](KeHoach/B_Backend.md) |
> | **C** | SDK Lead | [`KeHoach/C_SDK.md`](KeHoach/C_SDK.md) |
> | **D** | Product + QA Lead | [`KeHoach/D_Product.md`](KeHoach/D_Product.md) |

---

## 0. Trạng thái hiện tại (2026-11-18)

| Việc | Trạng thái |
|---|---|
| Cài công cụ (Node, pnpm, Foundry, Git, MetaMask + Fuji, OBS) | ✅ |
| 10 ví test trong `.env` + ví MetaMask `buyer-main`; AVAX đã chia; USDC 20/ví cho buyer-auto, attacker, buyer-main | ✅ |
| RPC: 2 Fuji + 2 mainnet trong `.env` | ✅ |
| Nhánh `build` | ✅ |
| **H0–H3 chốt giao diện (M0)**: interface contract, `@agentpay/core`, vector TS ↔ Solidity, khung 10 package + 2 demo + dashboard, CI | ✅ (D38, `INTERFACE_FREEZE.md`) |
| Ví `seller`, `arbiter` chưa có AVAX (cần cho checkpoint close, đăng ký ERC-8004, `resolveChallenge`) | ⏳ A chia ở đầu H3 |

**Mọi người bắt đầu từ khối H3** trong file của mình.

---

## 1. Nguyên tắc

1. **Giao diện đã đóng băng.** Nguồn chuẩn: `contracts/src/interfaces/IAgentPaySessionEscrow.sol` và `packages/agentpay-core`. Muốn đổi → PR riêng, A và C review, chạy lại `gen:abi` + `gen:vectors`.
2. **Không ai chờ ai.** Trước khi có hàng thật thì dùng mock: contract mock trên anvil, seller giả, Scorer giả. Mỗi người có ghi rõ "trong lúc chờ thì làm gì".
3. **Test viết cùng code.** PR không có test thì không review. CI đỏ thì không merge.
4. **Thứ tự ưu tiên khi trễ** (làm trước, không phải bỏ): luồng demo chính → an toàn tiền → luồng phụ (khiếu nại, equivocation, checkpoint) → chế độ Duyệt → giao diện đẹp.
5. **Ngủ theo ca** (§6). Không ai ngủ trùng mốc tích hợp của mình.

---

## 2. Quy ước chung (bắt buộc, để ghép được với nhau)

**Nhánh và PR**
- Nhánh: `a/<việc>`, `b/<việc>`, `c/<việc>`, `d/<việc>` tách từ `build`. PR vào `build`, nhỏ (≤ 400 dòng nếu được), mô tả có "Test đã chạy".
- Review: PR đụng contract, chữ ký, tiền → **A** review. Còn lại: review chéo (A↔C, B↔D). Không tự merge PR của mình.
- Commit message tiếng Anh, ngắn. Không commit `node_modules`, `dist`, `*.db`.

**Code dịch vụ (B, C, D đều theo)**
- Mỗi service xuất `createApp(deps)` trả về app Hono, **không** tự `listen` trong đó. `src/index.ts` mới đọc env và `serve()`. Như vậy E2E chạy được mọi service trong một tiến trình.
- Mọi chỗ cần giờ hiện tại nhận `clock: () => number` (unix giây) qua `deps`. Test và E2E tua thời gian bằng clock giả + `evm_increaseTime`.
- Mọi chỗ gọi chain nhận `publicClient` / `walletClient` của viem qua `deps`, không tạo bên trong.
- Không in khóa, body, chữ ký đầy đủ ra log.

**Cổng mặc định**

| Service | Cổng |
|---|---|
| Facilitator | 8786 |
| Verifier | 8787 |
| Scorer | 8788 |
| Seller demo | 4021 |
| Dashboard | 5173 |
| Anvil | 8545 |
| Trang duyệt (chế độ Duyệt) | ngẫu nhiên, chỉ `127.0.0.1` |

**Biến môi trường** (thêm vào `.env`, ai thêm biến mới phải ghi vào bảng này)

| Biến | Dùng bởi |
|---|---|
| `*_PRIVATE_KEY`, `*_ADDRESS` | Có sẵn |
| `FUJI_RPC_URL_1/2`, `AVAX_MAINNET_RPC_URL_1/2`, `USDC_FUJI` | Có sẵn |
| `AGENTPAY_ESCROW` | Mọi service (sau H27; local thì đọc `deployments/local.json`) |
| `VERIFIER_BODY_KEY` (32 byte hex) | B |
| `VERIFIER_URL`, `FACILITATOR_URL`, `SCORER_URL` | C, D |
| `ALCHEMY_BASE_URL` | Scorer. URL Alchemy Base mainnet tùy chọn để lấy lịch sử USDC. Cấu hình như secret. |
| `SELLER_AGENT_ID` | C, D (sau khi đăng ký ERC-8004 ở H24–H27) |
| `AGENTPAY_AGENT_KEY` hoặc `AGENTPAY_KEYSTORE_PATH` và `AGENTPAY_KEYSTORE_PASSWORD` | MCP Buyer C6 |
| `AGENTPAY_CHECKS_MODULE`, `AGENTPAY_SESSION_DIR` | Adapter kiểm định và thư mục phiên tùy chọn của MCP |
| `AGENTPAY_DEFAULT_CAP_USD`, `AGENTPAY_MAX_CAP_USD`, `AGENTPAY_MAX_PRICE_USD` | Hạn mức tùy chọn của MCP, tính bằng USDC |
| `SELLER_URL`, `LOW_SCORE_SELLER_URL`, `DEMO_FAULT_TOKEN` | URL Seller demo, URL Seller điểm thấp của màn chính sách và token công tắc lỗi C8 |
| `HOST` | Địa chỉ bind tùy chọn của Seller demo, mặc định `127.0.0.1` |

**Lệnh dùng hằng ngày**

```bash
git pull origin build && pnpm install
pnpm turbo run test --filter='./packages/agentpay-*' --filter='./demo/*'   # test TS
cd contracts && forge test                                                  # test contract
pnpm --filter @agentpay/core gen:abi && pnpm --filter @agentpay/core gen:vectors   # sau khi đổi interface
```

---

## 3. Ai bàn giao gì cho ai (đường găng)

| Giờ | Ai → Ai | Bàn giao | Ai đang chờ thì dùng tạm |
|---|---|---|---|
| H6 | C → B, D | `@agentpay/core`: `sign.ts` (ký / kiểm Voucher, Delivery, Receipt, Verdict, Attestation), `spec.ts` (`validateSpec`) | Gọi thẳng viem |
| H10 | A → B, C, D | `scripts/anvil-up.sh`: chạy anvil fork Fuji + deploy Escrow, ghi `deployments/local.json` (**M1**) | Mock client từ `abi.ts` |
| H12 | D → A, C | Scorer chạy local, `GET /v1/attestation/:agentId` | Tự ký attestation bằng `SCORER_PRIVATE_KEY` trong test |
| H14 | B → C, D | Verifier chạy local (relay + Receipt, chưa cần checks đầy đủ) | Seller nói chuyện trực tiếp với buyer |
| H14 | C → B | Seller SDK (thay seller giả của B) | Seller giả trong test của B |
| H20 | B → C | `@agentpay/verifier/checks`: hàm kiểm định thuần để Buyer SDK tự kiểm lại | Bỏ qua tự kiểm lại |
| H22 | C → D | Buyer SDK chế độ `auto` | — |
| H24 | Cả team | **M2: luồng chính chạy trọn trên anvil** | — |
| H27 | A → mọi người | Địa chỉ Escrow trên Fuji trong `addresses.ts`; `SELLER_AGENT_ID` | Dùng anvil |
| H38 | B → C, D | Facilitator chạy local/Fuji | Gọi `openWithAuthorization` trực tiếp |
| H46 | B → mọi người | Verifier, Facilitator, Scorer, Keeper chạy public | Chạy local |

---

## 4. Mốc tích hợp (cả team dừng việc riêng 30 phút để ghép)

| Mốc | Giờ | Phải chạy được | Nếu trễ |
|---|---|---|---|
| **M0** | H3 | ✅ Interface, core, CI | — |
| **M1** | H10 | Escrow mở được phiên trên anvil; buyer ký được EIP-3009 + Voucher; Verifier relay với seller giả | A + C dồn vào `openWithAuthorization` + Voucher |
| **M2** | H24 | **Luồng §6.3–6.5 trọn trên anvil**: mở → 18 request → 3 FAIL → tự đóng → finalize; toàn bộ test contract xanh | Cả team dồn vào luồng chính |
| **M3** | H36 | Contract trên Fuji; luồng chính chạy trên Fuji qua Facilitator + Verifier; dashboard thấy phiên | A + B dồn vào hạ tầng |
| **M4** | H48 | Đủ tính năng: chế độ Duyệt, khiếu nại, equivocation, checkpoint, keeper, scorer thật; E2E anvil 10/10 xanh. **Feature freeze** | Sau H48 chỉ sửa lỗi |
| **M5** | H54 | Bug bash xong; E2E Fuji xanh 3 lần liên tiếp; tag `v0.1.0-demo` | Hoãn quay tối đa 2 giờ |
| **M6** | H66 | Video + slide xong | Dùng bản thô |

**Họp đứng 10 phút** ở H6, H12, H18, H24, H30, H36, H42, H48, H54, H60, H66. Mỗi người nói 3 câu: xong gì, đang làm gì, kẹt gì / cần ai. A ghi lại vào issue "Standup log".

---

## 5. Lịch tổng (nhìn nhanh)

| Khối | A | B | C | D |
|---|---|---|---|---|
| H0–H3 | ✅ Chốt giao diện | ✅ | ✅ | ✅ |
| H3–H6 | Mock + test base + chia AVAX | Khung Verifier: DB, mã hóa, signer | `sign.ts`, `spec.ts`, vector mở rộng | Issues §11.0; Scorer nguồn tham khảo |
| H6–H10 | `openWithAuthorization` + luật người mua | (tiếp) + đọc phiên từ chain | Seller SDK: 402 + kiểm Voucher | Scorer: probe, blocklist, công thức |
| H10–H16 | Đóng, chốt, hoàn, phí, feedback | Relay | Seller SDK: Delivery, lưu trữ, checkpoint | Scorer: điểm thật, attestation, API |
| H16–H20 | Khiếu nại, equivocation | Kiểm định (6 loại) | Buyer SDK `auto` | Dashboard khung |
| H20–H24 | Invariant, fuzz, fork, coverage, gas | Receipt, đếm, tự đóng, checkpoint | (tiếp) | (tiếp) |
| H24–H27 | Deploy Fuji, đăng ký seller ERC-8004 | Gửi giao dịch đóng phiên, theo dõi | Khiếu nại tự động | Dashboard màn demo + harness E2E |
| H27–H36 | Keeper | Đóng theo yêu cầu, rate limit; từ H30: Facilitator | MCP server; từ H34: chế độ Duyệt | E2E anvil 1–10 |
| H36–H48 | Review bảo mật + hỗ trợ | Facilitator xong (H38), hạ tầng public (H38–H46) | Chế độ Duyệt (tới H44), 2 agent demo | E2E Fuji, kịch bản video, slide nháp |
| H48–H54 | Bug bash | Bug bash | Bug bash, README | Chủ trì bug bash |
| H54–H62 | Quay | Trực hạ tầng | Quay | Đạo diễn quay |
| H62–H72 | Q&A kỹ thuật, tập pitch | Slide kiến trúc, tập pitch | Slide sản phẩm, tập pitch | Dựng video, slide cuối, nộp |

---

## 6. Ca ngủ

| | Đêm 1 | Đêm 2 | Đêm 3 |
|---|---|---|---|
| A | H18–H22 | H42–H46 | H64–H67 |
| B | H20–H24 | H44–H48 | H66–H69 |
| C | H22–H26 | H40–H44 | H64–H67 |
| D | H16–H20 | H38–H42 | H62–H65 |

Trước khi ngủ: push code, ghi vào issue đang làm tới bước nào, việc gì người khác có thể làm thay.

---

## 7. Slide (D chủ trì, bắt đầu H36)

| # | Slide | Ai chuẩn bị nội dung |
|---|---|---|
| 1 | Tên + một câu: "Không đạt thì không trả, cho AI agent" | D |
| 2 | Vấn đề: x402 trả trước không đòi lại được; ký quỹ từng lệnh tốn gas hơn giá request | D |
| 3 | Giải pháp: hạn mức cho EOA (2 chế độ), ký quỹ theo phiên, uy tín ERC-8004 | C |
| 4 | Demo (video hoặc live) | Cả team |
| 5 | Kiến trúc: 1 contract + Verifier + Facilitator + Scorer; Voucher / Receipt / SessionVerdict | B |
| 6 | Kinh tế: gas theo phiên so với từng lệnh (số đo thật từ H24), mô hình phí | A |
| 7 | An toàn: lỗ hổng chính đã chặn + số test + coverage; nói thẳng giới hạn (SystemDesign §10) | A |
| 8 | Khác biệt so với x402 `exact`, `batch-settlement`, PayCrow | D |
| 9 | Thị trường + mô hình kinh doanh (D27–D29) | D |
| 10 | Lộ trình (Phụ lục B) + team | Cả team |
| Phụ | Q&A soạn sẵn: "agent gọi thẳng `transfer`?", "nhóm làm Verifier thì có tập trung không?", "Verifier sập thì sao?", "sao không dùng L1 riêng?" | Mỗi người 1–2 câu |

## 8. Video demo (3 phút, quay H54–H62)

- **Kịch bản:** 8 màn ở SystemDesign §14.5, mỗi màn có lời thoại viết sẵn (D viết ở H36–H44).
- **Chuẩn bị:** ví đã `registerBuyer`; bên bán đã đăng ký ERC-8004; Verifier đã `addVerifier`; đủ USDC/AVAX; `challengeWindow` = 30 giây; dashboard và tab Snowtrace mở sẵn.
- **Quay:** OBS 1080p, quay màn hình và thu tiếng riêng; mỗi màn ít nhất 2 bản; màn MetaMask quay cận.
- **Dự phòng:** Fuji chập chờn → quay lại đúng kịch bản trên anvil fork, ghi rõ "chạy trên fork Avalanche".
- **Dựng:** phụ đề Việt + Anh, chèn mã giao dịch on-chain ở màn 3 và 5.

## 9. Rủi ro của kế hoạch

| Rủi ro | Dấu hiệu sớm | Xử lý |
|---|---|---|
| Faucet giới hạn | Thiếu USDC ở H24 | Xin mỗi ngày; mọi test trừ E2E Fuji chạy trên anvil fork |
| Lệch EIP-712 TS ↔ Solidity | Contract từ chối chữ ký | Vector chung đã có; ai đổi struct phải chạy lại cả hai |
| Contract phải deploy lại sau H36 | Lỗi ở bug bash | Script deploy một lệnh; địa chỉ chỉ đọc từ `addresses.ts` |
| Fuji / RPC chập chờn lúc quay | Giao dịch treo > 30 giây | RPC dự phòng; quay nhiều bản; anvil fork |
| Gói native (`better-sqlite3`, `re2`) không cài được | `pnpm install` lỗi build | B: dùng `node:sqlite` (Node 22+) / `re2-wasm` thay thế, ghi lại trong PR |
| Mệt, code sai ngày 3 | Nhiều lỗi mới sau H48 | Ca ngủ; freeze H48; mọi sửa lỗi sau H48 phải kèm test |
| Một người kẹt quá lâu | Trễ > 3 giờ so với bảng | Báo ngay ở họp đứng; A điều người hỗ trợ |

## 10. Ghi nguồn và bí mật

- Không xóa `LICENSE` của PayCrow; README có mục "Dựa trên PayCrow (MIT)" (D36).
- `.env` đang được commit trong repo private. **Trước khi mở repo public để nộp: tạo ví mới, deploy lại, xóa `.env` khỏi lịch sử** (A phụ trách, H66).
