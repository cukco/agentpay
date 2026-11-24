# Demo AVAX trên AgentPay

Hai demo dùng chung một deployment Fuji (Escrow v2, Verifier + Keeper, Facilitator, Scorer trên Fly):

| Thư mục | Vai trò |
|---|---|
| `seller-avax-price/` | Seller x402 bán giá AVAX/USD (agent ERC-8004 #306), có công tắc lệch giá +20% để tạo FAIL |
| `buyer-agent/` | Buyer CLI, MCP server (`dist/mcp.js`) và các lệnh `agentpay:wallet`, `agentpay:rules`, `agentpay:check`, `agentpay:audit`, `demo:check` |

Cách dùng thật qua AI (MCP): [docs/MCP.md](../docs/MCP.md).

## Trước buổi demo

```bash
pnpm agentpay:build
pnpm demo:check          # mọi dòng phải ✅: dịch vụ, RPC, Chainlink < 400 ms, seller điểm thấp, website, AVAX ví vận hành, luật
```

Ví mua nào cũng phải có luật on-chain (Escrow v2 từ chối `BuyerNotRegistered`). Ví agent demo và `buyer-auto` đã có: 5 USDC/phiên, 10 USDC/ngày, `minScore = 30`, admin = `buyer-main`. Không deploy lại Verifier/Seller khi còn phiên OPEN (Seller giữ trạng thái Voucher trong bộ nhớ).

## Kịch bản CLI đầy đủ

Chạy từ gốc repo với `.env` của nhóm. Giữ terminal Buyer riêng tư vì nó in liên kết duyệt dùng một lần.

```powershell
pnpm --filter @agentpay-demo/buyer-agent start -- --mode approve --calls 18 --scenario all
pnpm --filter @agentpay-demo/buyer-agent start -- --mode auto --scenario injection   # chỉ màn chặn luật
```

| Màn | Diễn ra |
|---|---|
| 1 | Mở phiên (chế độ duyệt: ký một lần trong MetaMask), Buyer in session ID |
| 2 | 15 Receipt PASS: giá Seller được so với Chainlink AVAX/USD mainnet, 0,01 USDC mỗi lượt |
| 3 | Bật lệch giá +20% từ lượt 16 → 3 Receipt `ORACLE_DEVIATION`, 0 USDC; Verifier tự đóng phiên |
| 4 | Keeper chốt: Seller nhận phần PASS, Buyer được hoàn phần dư, feedback ERC-8004 ghi on-chain |
| 5 | Prompt injection: cap 20 USDC → `OverPerSession`; Seller dưới 30 điểm → `BadScore`; không khóa đồng nào |
| 6 | `pnpm agentpay:audit -- --public <sessionId>`: tự kiểm chữ ký, gốc Merkle, round Chainlink |

## Test

```powershell
pnpm --filter @agentpay-demo/buyer-agent... build
pnpm --filter @agentpay-demo/buyer-agent --filter @agentpay-demo/seller-avax-price test
```

Test chạy trên Anvil local (cần `forge build` trong `contracts/` và `anvil` trong PATH hoặc `ANVIL_BIN`), với Escrow, Facilitator và SDK thật; Chainlink, Scorer và Verifier dùng fixture.
