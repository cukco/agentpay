# AgentPay — ghi chú dự án cho Claude

AgentPay = lớp **ký quỹ theo phiên + hạn mức chi tiêu + uy tín ERC-8004** cho AI agent trả tiền qua x402, chạy trên **Avalanche Fuji** (testnet). Bài dự thi BK Fintech Hackday S15, hạn MVP **2026-11-30**. Repo là bản fork của PayCrow (MIT, phải ghi nguồn).

## Làm việc với người dùng
- Trả lời **tiếng Việt**, giải thích đơn giản (người dùng mới học blockchain).
- **Chỉ commit / push khi người dùng yêu cầu.** Không bao giờ push lên `upstream` (repo PayCrow gốc). Remote của nhóm: `origin` = `github.com/cukco/agentpay` (private).
- Nhánh làm việc chung: **`build`** (PR vào đây, CI xanh mới merge). Nhánh cá nhân tách từ `build`: `a/…`, `b/…`, `c/…`, `d/…`.
- Không commit `.idea/`, `node_modules`, `dist`, `*.db`, `deployments/local.json`, `contracts/out|cache|broadcast`.
- `.env` (khóa 10 ví test + RPC) **đang được commit** vào repo private theo quyết định của người dùng. **Trước khi mở repo public để nộp bài: tạo ví mới, deploy lại, xóa `.env` khỏi lịch sử git** (A phụ trách, mốc H66).

## Tài liệu (nguồn chuẩn)
| File | Nội dung |
|---|---|
| `AgentPay_SystemDesign.md` | Thiết kế đầy đủ; **§12 = các quyết định D1–D38** (nguồn chuẩn), §9.3 gas đã đo, §11.0 checklist lỗ hổng + test |
| `AgentPay_VerificationSpec.md` | Định dạng 402 `agentpay-session`, Spec kiểm định, mã lỗi Receipt |
| `INTERFACE_FREEZE.md` | Giao diện đã chốt (F1–F14, D38). Đổi interface → PR, A + C review, chạy lại `gen:abi` + `gen:vectors` |
| `docs/MCP.md` | Hướng dẫn dùng thật trên Fuji (cài, nối AI, đặt luật, chặn đọc khóa, `agentpay:audit`) |
| `docs/XacMinhKyThuat.md` | Nguồn các số liệu kỹ thuật (phí gas, oracle, EIP-3009, x402) |
| `pitch/` | Tài liệu pitch Demo Day, mô tả ở `pitch/README.md`: deck chính `Slide Demo Day.pptx` (bản Canva), video demo `demo.mp4`, kịch bản `KichBan.md`, nội dung slide `NoiDungSlide.md`, hướng dẫn quay `QuayDemo.md`/`.docx` |

Quyết định quan trọng: không có Policy Wallet (D1), chỉ EOA + luật người mua trong Escrow; 2 chế độ người mua "Tự động" / "Duyệt" (D37); nhóm làm Arbiter và được phép dùng code PayCrow (D36); **giữ feedback ERC-8004 cho mọi phiên** (đã cân nhắc bỏ cho phiên < $0,10, người dùng chọn giữ).

## Nhóm
A = Contract + Tech Lead (người dùng giữ vai này) · B = Backend (Verifier, Facilitator, hạ tầng; tác giả commit `LamQuangHung`) · C = SDK (core, Seller/Buyer SDK, MCP, chế độ Duyệt, demo) · D = Product/QA (Scorer, Dashboard, E2E, slide, video).

## Cấu trúc repo
```
contracts/src/AgentPaySessionEscrow.sol      Escrow (implement IAgentPaySessionEscrow)
contracts/src/libraries/BuyerRules.sol       luật người mua — linked library (delegatecall), tách ra vì EIP-170
contracts/src/libraries/AgentPay{Hashes,Constants}.sol, interfaces/
contracts/test/AgentPay*.t.sol, invariant/, mocks/, utils/AgentPayTestBase.sol
contracts/script/DeployAgentPay.s.sol        deploy + addVerifier, ghi deployments/<name>.json
packages/agentpay-core      types, EIP-712 TYPES, hash (openNonce, sessionId, JCS specHash, Merkle), wire, api.ts, abi.ts (sinh tự động), addresses.ts, vectors
packages/agentpay-keeper    Keeper bot (xong) + test/helpers/chain.ts (anvil + deploy, dùng chung cho test tích hợp)
packages/agentpay-verifier  B: relay, 6 loại kiểm định (worker, 500 ms/phép), Receipt, checkpoint, closer, SQLite + AES-GCM
packages/agentpay-facilitator B: /supported /verify /settle (đã test với Escrow thật trên anvil)
packages/agentpay-seller, -buyer (Tự động + Duyệt/MetaMask, watcher), -mcp   C
packages/agentpay-scorer     điểm tham khảo (Routescan Avalanche + Alchemy Base, probe, OFAC) + điểm thật, k = 5
packages/agentpay-dashboard  D: luật người mua, màn Live · packages/agentpay-e2e  D: 10 ca Anvil + E1/E2/E4/E9 trên Fuji
demo/seller-avax-price, demo/buyer-agent   C: demo AVAX (--scenario paid|injection|all)
deploy/fly/                 Dockerfile + toml + deploy.sh / deploy-seller.sh (A)
scripts/anvil-up.sh         anvil fork Fuji + deploy → deployments/local.json
```
Các file `PayCrow*.sol` và `packages/{core,escrow-client,mcp-server,trust,verification,x402-bridge,agentkit-plugin}` là code PayCrow gốc, giữ nguyên.

## Lệnh hay dùng
```bash
pnpm install
pnpm turbo run test --filter='./packages/agentpay-*' --filter='./demo/*'     # TS (Keeper/Facilitator cần forge build + anvil)
cd contracts && forge build && forge test                                       # 410 test; fork test tự skip nếu thiếu env
set -a; . ../.env; set +a; forge test --match-contract AgentPayForkTest         # fork Fuji, USDC + ERC-8004 thật
FOUNDRY_PROFILE=ci forge test                                                   # fuzz 10.000 lần
forge coverage --ir-minimum --report summary                                    # cần --ir-minimum (stack too deep)
forge build --sizes                                                             # Escrow phải < 24.576 B
pnpm --filter @agentpay/core gen:abi && pnpm --filter @agentpay/core gen:vectors  # sau khi đổi interface
forge script script/DeployAgentPay.s.sol --rpc-url "$FUJI_RPC_URL_1" --broadcast --slow   # deploy Fuji
set -a; . ./.env; set +a; pnpm --filter @agentpay/keeper exec tsx scripts/fuji-smoke.ts    # mở → đóng → keeper finalize trên Fuji
set -a; . ./.env; set +a; pnpm --filter @agentpay/e2e test:fuji                            # E2E Fuji thật với service trên Fly (~5 phút, tốn ~0,2 USDC test)
flyctl logs -a agentpay-verifier --no-tail | node scripts/latency-report.mjs                 # p50/p95 Verifier
MSYS_NO_PATHCONV=1 bash deploy/fly/deploy.sh .env && bash deploy/fly/deploy-seller.sh .env  # deploy Fly từ build
```
Foundry ở `~/.foundry/bin` (thêm vào PATH trong bash: `export PATH="$HOME/.foundry/bin:$PATH"`). Node 24 trên máy; CI dùng Node 22 (Verifier cần `node:sqlite`, Node ≥ 22.13).

## Fuji (chain 43113)
| | Địa chỉ |
|---|---|
| AgentPaySessionEscrow **v2** (2026-11-24: ví chưa đăng ký luật không mở được phiên, admin ≠ người mua) | `0x08708b61D2B8b28F141CAAAc82D04894B8611012` (deploy block 61570347) |
| BuyerRules (library) | `0x6197A1f111E74E85D167320372c8F9bD40636b6c` |
| USDC Circle (domain EIP-712 `"USD Coin"` / `"2"`, 6 decimals) | `0x5425890298aed601595a70AB815c96711a31Bc65` |
| ERC-8004 Identity / Reputation | `0x8004A818BFB912233c491871b3d84c89A494BD9e` / `0x8004B663056A597Dffe9eCcC1965A193B7388713` |
| Agent bên bán demo | agentId **306** (`agentWallet` = ví `seller`), `https://agentpay-seller.fly.dev/v1/price/AVAX`, 51 điểm (5 tham chiếu + lịch sử thật của v1 và v2) |
| Seller điểm thấp (màn `BadScore`) | agentId **337** (ví `LOW_SELLER`), `https://agentpay-low-seller.fly.dev/v1/price/AVAX`, 0 điểm |
| Escrow v1 (bỏ, 37 phiên đã chốt; Scorer + Dashboard vẫn đọc lịch sử qua `legacyEscrows`) | `0xEbBE6E2cCE97a6C2Cb93563936b5846481C942ac` (block 61271878) |
| Bản Escrow cũ hơn (bỏ) | `0xB382…f5aE` |

- `sessionFee` = $0,05 (`50000`), `feeBps` = 50; owner = ví `deployer`. Admin đổi bằng `setFees` (trần $0,10 / 1%).
- Ví (trong `.env`): deployer/owner, guardian, arbiter, verifier, facilitator, scorer, keeper, seller, buyer-auto, attacker, buyer-2/3/4 (lịch sử cho 306), low-seller; `buyer-main` là ví MetaMask của người dùng (chỉ có địa chỉ). Hết AVAX thì chia từ deployer bằng `cast send`.
- **Escrow v2: ví chưa `registerBuyer` thì không mở được phiên** (`BuyerNotRegistered`), admin phải khác người mua (`AdminIsBuyer`). Mọi ví mua (kể cả test/E2E) phải đăng ký trước; helper `startChain` tự đăng ký luật rộng cho ví `buyer` (tắt bằng `buyerRules: false`).
- Trên Escrow v2 (5 USDC/phiên, 10 USDC/ngày, minScore 30, admin = `buyer-main`): ví agent demo MCP `0x7e33…dC2e` (khóa ở `~/.agentpay/agent-wallet.key`) và `buyer-auto`.
- Hook `scripts/guard-agent-key.mjs` (`.claude/settings.json`) chặn mọi lệnh shell nhắc tới thư mục khóa agent, `AGENTPAY_AGENT_KEY`, `BUYER_AUTO_PRIVATE_KEY` → việc cần khóa `buyer-auto` thì nhờ người dùng chạy bằng `!`.
- ERC-8004 Identity có `getMetadata(agentId, "agentWallet")` trả ví nhận tiền (Escrow kiểm on-chain, F4); `register(string)` để đăng ký agent.
- Gas thật mỗi phiên (phiên bình thường, 3 giao dịch): mở 302k, đóng 111k, finalize 204k ≈ **617k** ≈ $0,030–0,051 ở 7,5 gwei.

## Bẫy đã gặp (đừng lặp lại)
- **EIP-170:** Escrow 23,9 KB, chỉ còn ~680 byte. Thêm code vào Escrow phải kiểm `forge build --sizes`; `optimizer_runs = 1` là cố ý.
- Storage phiên là struct `Packed` (6 ô ghi lúc mở); `cumulativeAmount` / `passedAmount` **tính lại** từ `lastSeq` / `passCount` × giá; `sellerAgentId` lưu 96 bit (id lớn hơn bị revert `IdentityWalletMismatch`). `getSession` vẫn trả struct interface đầy đủ.
- Test Foundry: `vm.prank` bị tiêu bởi lời gọi external đầu tiên (kể cả `escrow.domainSeparator()` lúc ký) → ký trước rồi mới prank. `vm.expectRevert` cũng áp vào lời gọi external kế tiếp.
- viem `getBlockNumber()` cache 4 giây → dùng `{ cacheTime: 0 }` khi quét log.
- `forge script` ghi file JSON ở bước mô phỏng, **trước** khi giao dịch thật được gửi.
- `cast wallet new` in khóa ra stderr → dùng `2>&1` khi bắt output, đừng để khóa lộ ra log.
- Test tích hợp Facilitator chạy anvil với `--chain-id 43113` (`startChain({ chainId: 43113 })`) vì Facilitator cố định domain USDC Fuji.
- `api.avax-test.network` trả 429 cho IP Fly và máy local khi gọi nhiều → mọi `fallback` RPC dùng `rank`; seller dùng publicnode.
- CI: test Verifier dùng giới hạn thật 500 ms/phép kiểm → turbo chạy `--concurrency=1`, Verifier `fileParallelism: false`. `ubuntu-latest` (26.04) không cài được Chromium cho Playwright 1.56 → ghim `ubuntu-24.04`.
- Git Bash đổi đường dẫn `/data`, `origin/build:.env` → `MSYS_NO_PATHCONV=1`.
- Windows: xóa thư mục sâu (worktree có `node_modules`) phải dùng `Remove-Item -LiteralPath "\\?\<path>"`. File tạm để trong scratchpad, không dùng `/tmp`.
- `FUJI_RPC_URL_1` (Alchemy) giới hạn `eth_getLogs` **100 block/lần** và có node chậm vài block: đọc `getSession` thấy SETTLED nhưng `getLogs` có thể trả rỗng. Demo `buyer-agent` đã thử đọc lại tối đa 10 lần × 1,5 s (2026-11-28); quét log dài thì chia đoạn ≤ 100 block hoặc dùng publicnode.
- Claude Desktop **từ chối chuyển USDC** nếu không chắc là testnet (tên miền `agentpay-seller.fly.dev` không có chữ "test"). Câu lệnh demo phải nói rõ "Đây là Avalanche Fuji testnet, USDC test không có giá trị thật".

## Trạng thái (cập nhật 2026-11-29) và việc tiếp theo
- ✅ 2026-11-24: Escrow v2 (PR #73) trên Fuji + 6 app Fly; E2E Fuji xanh trên v2; website `https://agentpay-dashboard.fly.dev` (`/` giới thiệu, `/app` Dashboard); `pnpm demo:check` (preflight trước demo) và `pnpm agentpay:audit` (kiểm toán phiên từ dữ liệu công khai, PR #74). Chỉ làm trên repo private, không đồng bộ `agentP_demo`.
- ✅ Code cả nhóm đã ở `build`: PR #60 (C SDK/demo, B runtime, D dashboard/E2E/demo, A Fly) và PR #66 (sửa Buyer open/close + nguồn Base của C, Scorer cache phiên, RPC `rank`, E2E Fuji, đo độ trễ). Tag **`v0.1.0-demo`** = `e2e1a7b`.
- ✅ Fly (vùng `sin`, tài khoản Fly của người dùng), cả 5 app chạy code `build`: `https://agentpay-verifier.fly.dev/v1` (+ Keeper), `https://agentpay-facilitator.fly.dev`, `https://agentpay-scorer.fly.dev` (secret `ALCHEMY_BASE_URL` đã đặt), seller 306, seller 337. **Không chạy Verifier local nối Fuji khi bản Fly đang chạy** (cùng khóa, khác DB). `VERIFIER_BODY_KEY` trong `.env` = secret trên Fly, đừng đổi. Deploy lại seller làm mất trạng thái voucher trong bộ nhớ → chỉ deploy khi không có phiên OPEN.
- ✅ E2E Fuji thật (E1, E2, E4, E9) xanh 6 lượt liên tiếp; Verifier p95 673 ms (mục tiêu < 800 ms). `minScore` mặc định 30 (D25), Scorer k = 5.
- Demo 2026-11-30 (12 phút/đội: 2 setup, 5 trình bày, 5 Q&A; giám khảo chấm phần nhìn + phần nói). **Một người thuyết trình** (A). Ban tổ chức chiếu bằng 1 laptop chung: gửi **link slide Canva** qua Telegram trước **23:00 ngày 29/11**. Từ 29/11 không deploy lại Verifier/Seller; sáng 30/11 chạy `pnpm demo:check`.
- ✅ 2026-11-28/29 — pitch:
  - Deck chính: `pitch/Slide Demo Day.pptx` (10 slide, bản Canva; slide 4 = ảnh demo, slide 5 = video). Còn lỗi số: nhãn slide Cảm ơn ghi `09` (phải `08`), số trang slide 6–9 lệch 1 (05–08 → 06–09).
  - Video `pitch/demo.mp4` (1:56, không tiếng, người thuyết trình nói theo): 0:00–0:06 zoom từ slide 4 vào ảnh slide 1 → MCP trên Claude Desktop (mua 3 lần, bị từ chối khi đòi 20 USDC) → `buyer-agent` (15 PASS, seller nói dối → 3 FAIL, chia tiền, OverPerSession, BadScore).
  - Phiên quay `buyer-agent`: sessionId `12089124763883821441910152907104678005994694673776247228615051605054104793205`, seller +0,14925 · hoàn 0,80 · phí 0,05075 USDC, ERC-8004 feedback 83, **669.025 gas** cho 18 request (≈ 13,5× ít hơn 18 × 503k; slide 7 đang ghi "~15× · 617k", nên sửa thành "~13×" hoặc "~93%").
  - Kịch bản 5 phút `pitch/KichBan.md` và `pitch/NoiDungSlide.md` vẫn theo deck cũ 8 slide, cần cập nhật theo deck 10 slide + video 1:56.
  - Từ ngữ đã chốt trên slide: "Escrow có hạn mức cho AI agent" (không nói "thẻ tín dụng" — gợi cho vay), "Agent trả tiền qua x402: không hạn mức, không kiểm định", "Mọi lượt gọi đều kiểm chứng được".
  - Tiếp theo: sửa số slide, import Canva + gắn video (Autoplay), gửi link, tập nói theo mốc video (3 FAIL ở ~1:19), Q&A.

## Làm việc trên macOS (chuyển máy 2026-11-29)
- Cài: Node ≥ 22.13 (khuyên 24), `corepack enable` (pnpm), Foundry (`curl -L https://foundry.paradigm.xyz | bash && foundryup`), `flyctl`, `gh`, ffmpeg (`brew install ffmpeg`, nếu cần dựng lại video). Rồi `git clone` repo private, `pnpm install`, `pnpm agentpay:build`, `pnpm demo:check`.
- `.env` có trong repo private nên đi theo khi clone. **Khóa ví agent MCP (`~/.agentpay/agent-wallet.key`) KHÔNG có trong repo**: chép tay từ máy Windows (USB/AirDrop, không qua git/chat), đặt đúng `~/.agentpay/agent-wallet.key`, `chmod 600`. Thiếu file này thì MCP không mở được phiên bằng ví `0x7e33…dC2e`.
- MCP cho Claude Code: `claude mcp add agentpay -- node "$PWD/demo/buyer-agent/dist/mcp.js"`. Claude Desktop trên macOS: `~/Library/Application Support/Claude/claude_desktop_config.json` → `"mcpServers": { "agentpay": { "command": "node", "args": ["/ABS/PATH/demo/buyer-agent/dist/mcp.js"] } }`, rồi Quit hẳn app và mở lại (có thể phải ghi đường dẫn tuyệt đối tới `node`, ví dụ `/opt/homebrew/bin/node`).
- Hook `scripts/guard-agent-key.mjs` chạy được trên macOS (chỉ cần `node`). Các ghi chú `MSYS_NO_PATHCONV`, `Remove-Item \\?\` ở trên chỉ áp dụng cho Windows.
- Bản quay thô và script dựng video nằm trong thư mục tạm của máy Windows, không đưa vào repo (quá nặng). Muốn dựng lại video thì quay lại theo `pitch/QuayDemo.md`.
- Repo public `github.com/cukco/agentP_demo` là snapshot cũ (Escrow v1), **không còn đồng bộ** (người dùng chỉ làm trên repo private từ 2026-11-24). Repo private này chứa khóa ví test trong lịch sử git — không bao giờ public repo này. Clone cũ trên Desktop (`agentP_demo`, `nguoi-la`) có MCP trỏ Escrow v1.

## Code PayCrow cũ (tham khảo)
`packages/trust/src/sources/erc8004.ts` và `base-chain.ts` viết cứng Base mainnet (chainId 8453), nên trust score PayCrow trên testnet luôn ra 0. **Chưa sửa** và AgentPay không dùng tới.
