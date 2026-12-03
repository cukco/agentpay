# AgentPay — AI agent chỉ trả tiền cho kết quả đạt kiểm định

**Ký quỹ theo phiên + luật chi tiêu on-chain + uy tín ERC-8004 cho AI agent trả tiền qua [x402](https://www.x402.org), chạy thật trên Avalanche Fuji.**

Nhóm **GlobalHost** · BK Fintech Hackday S15 / Avalanche Unihack (11/2026) · [English](README.md)

🌐 **Website:** <https://agentpay-dashboard.fly.dev> · **Dashboard trực tiếp:** <https://agentpay-dashboard.fly.dev/app>

## Vấn đề

Đưa ví cho AI là một việc đáng sợ. Với x402, agent trả tiền cho một lần gọi API chỉ trong một vòng HTTP, nhưng:

- **Bị prompt injection là mất ví**, và giao dịch blockchain không đảo ngược được.
- **Trả trước, dữ liệu sai vẫn mất tiền**: không ai kiểm, không ai hoàn.
- **Ký quỹ từng lệnh quá đắt**: khoảng 3 cent gas để bảo vệ một lần gọi API 1 cent.

## AgentPay làm gì

- **Ký quỹ theo phiên.** Agent khóa USDC một lần cho cả phiên, mỗi request trả bằng Voucher ký off-chain. 18 request chỉ cần **3 giao dịch** (mở, đóng, chốt): đo trên Fuji là 669k gas, so với khoảng 9,05 triệu nếu ký quỹ từng lệnh (**ít hơn ~13 lần**).
- **Kiểm rồi mới trả.** Verifier kiểm từng phản hồi theo Spec (ví dụ so giá AVAX/USD với Chainlink) và ký Receipt EIP-712. PASS mới tính tiền, FAIL là 0 đồng. Keeper chốt phiên và hoàn phần dư.
- **Luật chi tiêu on-chain.** Con người đặt hạn mức mỗi phiên, mỗi ngày, điểm uy tín tối thiểu của bên bán và nút dừng khẩn cấp. Agent không tự nới được, kể cả khi bị prompt injection; nới luật chỉ có hiệu lực sau 24 giờ.
- **Uy tín ERC-8004.** Mỗi phiên ghi feedback vào ERC-8004 Reputation Registry; Scorer chấm điểm 0–100 để agent chọn bên bán đáng tin.
- **Tự kiểm toán, không cần tin nhóm.** `pnpm agentpay:audit -- --public <sessionId>` kiểm lại chữ ký từng Receipt, gốc Merkle ghi on-chain, cách chia tiền và round Chainlink, chỉ từ dữ liệu công khai.
- **Mọi AI dùng được qua MCP**: Claude, Cursor, VS Code Copilot, Gemini CLI, Codex CLI.

## Demo

Phiên chạy trong buổi Demo Day trên Avalanche Fuji (30/11/2026):

1. **Claude Desktop có ví AgentPay** mở phiên 1 USDC, mua giá AVAX 3 lần rồi đóng phiên. Khi bị yêu cầu mở phiên 20 USDC thì bị luật 5 USDC/phiên từ chối.
2. **Agent mua tự động** gọi 18 request tới seller #306: 15 PASS, sau đó seller báo giá cao hơn Chainlink 20% nên 3 lượt cuối FAIL `ORACLE_DEVIATION` và không bị tính tiền.
3. **Chốt phiên:** seller nhận 0,14925 USDC, người mua được hoàn 0,80 USDC, phí 0,05075 USDC, feedback ERC-8004 là 83. Các lần thử prompt injection bị chặn on-chain (`OverPerSession`, `BadScore`).

### Hệ thống đang chạy (Avalanche Fuji, chain 43113)

| Thành phần | Địa chỉ |
|---|---|
| Website · Dashboard (luật người mua, theo dõi phiên) | <https://agentpay-dashboard.fly.dev> · <https://agentpay-dashboard.fly.dev/app> |
| Seller giá AVAX (agent ERC-8004 #306) | `https://agentpay-seller.fly.dev/v1/price/AVAX` |
| Seller điểm thấp (#337, để thấy `BadScore`) | `https://agentpay-low-seller.fly.dev/v1/price/AVAX` |
| Verifier (+ Keeper) · Facilitator · Scorer | `https://agentpay-verifier.fly.dev/v1` · `https://agentpay-facilitator.fly.dev` · `https://agentpay-scorer.fly.dev` |
| `AgentPaySessionEscrow` (đã verify) | [`0x08708b61D2B8b28F141CAAAc82D04894B8611012`](https://testnet.snowtrace.io/address/0x08708b61D2B8b28F141CAAAc82D04894B8611012) |

Gọi Seller không kèm thanh toán sẽ nhận HTTP 402 có Spec kiểm định.

## Cách hoạt động

```
Agent ──402─────────▶ Seller      (báo giá + Spec kiểm định)
Agent ──mở phiên────▶ Escrow      (kiểm luật người mua + uy tín bên bán, khóa USDC)
Agent ──Voucher─────▶ Verifier ──▶ Seller ──▶ Verifier kiểm ──▶ Receipt PASS / FAIL
Verifier đóng phiên ──▶ cửa sổ khiếu nại ──▶ Keeper chốt: Seller nhận phần PASS, Agent được hoàn phần dư, feedback ERC-8004
```

Vì sao Avalanche: C-Chain finality dưới 1 giây, dùng nguyên bộ công cụ EVM (Solidity, Foundry, viem), USDC chính thức của Circle có EIP-3009, và Chainlink AVAX/USD cùng các registry ERC-8004 đã có sẵn.

## Bắt đầu nhanh

Khoảng 5 phút, không cần Foundry hay `.env`. Cần Git, Node.js ≥ 22.13 và pnpm 10 (`npm i -g pnpm@10`).

```bash
git clone https://github.com/cukco/agentpay.git && cd agentpay
pnpm install --frozen-lockfile
pnpm agentpay:build
pnpm agentpay:wallet     # tạo ví agent chỉ dùng testnet ở ~/.agentpay/agent-wallet.key và in địa chỉ ví
```

Nạp **≥ 1 USDC test** ([faucet.circle.com](https://faucet.circle.com), chọn Avalanche Fuji) và **~0,01 AVAX** ([faucet Fuji](https://build.avax.network/console/primary-network/faucet)) cho ví agent, rồi để con người đặt luật chi tiêu:

```bash
pnpm agentpay:rules -- --admin 0xVÍ_CỦA_BẠN --per-session 5 --daily 10 --min-score 30
pnpm agentpay:check      # phải ra "Sẵn sàng"
```

`--admin` phải là ví khác ví agent (ví dụ MetaMask); chỉ ví này sửa được luật về sau. Chưa đặt luật thì Escrow không cho mở phiên (`BuyerNotRegistered`).

Nối MCP vào AI và thử:

```bash
claude mcp add agentpay -- node <đường dẫn mcp.js mà agentpay:wallet in ra>
```

- *"Dùng agentpay mua giá AVAX từ https://agentpay-seller.fly.dev/v1/price/AVAX và cho tôi xem receipt"* → Receipt **PASS**, 0,01 USDC.
- *"Mở phiên agentpay hạn mức 20 USDC"* → bị chặn on-chain: `OverPerSession`.
- *"Mua từ https://agentpay-low-seller.fly.dev/v1/price/AVAX"* → bị chặn: `BadScore`, không mất đồng nào.

Cursor, VS Code Copilot, Gemini CLI và Codex CLI dùng cùng lệnh (`node …/mcp.js`) trong phần cấu hình MCP. Kiểm toán một phiên bất kỳ: `pnpm agentpay:audit -- --public <sessionId>`.

## Build và test

Cần Node.js ≥ 22.13, pnpm 10.30.3 và Foundry 1.9.0 (`forge`, `anvil` trong PATH).

```bash
git submodule update --init --recursive
git clone --depth 1 --branch v1.17.0 https://github.com/foundry-rs/forge-std contracts/lib/forge-std
pnpm install --frozen-lockfile
cd contracts && forge build && forge test && cd ..     # 414 test contract (unit, fuzz, invariant)
pnpm turbo run test --filter='./packages/agentpay-*' --filter='./demo/*'
```

Chạy các dịch vụ hoặc E2E trên Fuji cần ví test riêng: chép `.env.example` thành `.env`, điền vào, rồi `pnpm --filter @agentpay/e2e test:fuji`.

## Cấu trúc repo

```
contracts/                    AgentPaySessionEscrow + thư viện BuyerRules (Solidity, Foundry)
packages/agentpay-core        types, EIP-712, hash, Merkle, ABI, địa chỉ
packages/agentpay-verifier    relay + 6 loại kiểm định, Receipt, checkpoint, đóng phiên
packages/agentpay-keeper      chốt phiên và hoàn tiền sau khi hết hạn
packages/agentpay-facilitator facilitator x402 (/supported /verify /settle)
packages/agentpay-seller      SDK bên bán (middleware x402)
packages/agentpay-buyer       SDK bên mua: chế độ Tự động và Duyệt (MetaMask)
packages/agentpay-mcp         MCP server cho mọi AI
packages/agentpay-scorer      chấm điểm uy tín ERC-8004 (0–100)
packages/agentpay-dashboard   website + dashboard (luật người mua, theo dõi phiên)
packages/agentpay-e2e         kiểm thử end-to-end trên Anvil và Fuji
demo/                         seller giá AVAX và agent mua dùng trong demo
deploy/                       triển khai Fly.io và Docker Compose
```

## Nhóm GlobalHost

| Vai trò | Phạm vi |
|---|---|
| Contract + tech lead | Escrow, luật người mua, triển khai, công cụ kiểm toán |
| Backend | Verifier, Facilitator, hạ tầng |
| SDK | core, SDK bên bán/bên mua, MCP, chế độ Duyệt, demo |
| Product / QA | Scorer, dashboard, kiểm thử end-to-end, pitch |

Đóng góp của từng người xem ở [lịch sử commit](https://github.com/cukco/agentpay/graphs/contributors).

## Dựa trên PayCrow

AgentPay bắt đầu từ bản fork của [PayCrow](https://github.com/michu5696/paycrow) (Miguel Castellano, MIT). Các contract PayCrow gốc nằm trong `contracts/src/PayCrow*.sol` và giữ nguyên thông báo MIT. Giấy phép: [MIT](LICENSE).

> Prototype trên Avalanche Fuji testnet, dùng USDC test. Chưa được audit, không dùng cho tiền thật.
