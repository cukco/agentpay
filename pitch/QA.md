# Q&A cho buổi pitch

1. **Agent gọi thẳng transfer thì sao?** Luật Escrow chỉ chặn đường mua qua Escrow; ai cầm khóa EOA vẫn
   chuyển USDC thẳng được. Giảm rủi ro: chặn AI đọc khóa (deny + hook trong Claude Code, chỉ MCP server đọc),
   ví agent chỉ giữ bằng trần ngày, hoặc chế độ Duyệt (người ký MetaMask, agent chỉ giữ khóa Voucher tạm).
   Hướng tận gốc: smart account (EIP-7702 / ERC-4337 session key) để luật áp lên mọi giao dịch.
2. **Nhóm làm Verifier có tập trung không?** Có, ở MVP. Nhưng đội không lấy được tiền người mua (chỉ chia
   trong giới hạn Voucher đã ký, Verifier tối đa $1.000 in-flight) và **không cần tin đội**: `pnpm agentpay:audit`
   tự kiểm chữ ký Verifier, gốc Merkle on-chain, số tiền và round Chainlink; người mua tự chấm lại phản hồi.
   Lộ trình: nhiều Verifier đặt cọc + bị phạt khi gian lận, Arbiter multisig / UMA / Kleros.
3. **Verifier sập?** Seller có checkpoint hợp lệ có thể nộp sau expiry. Nếu không ai đóng, tiền tự quay về:
   Keeper (ai cũng gọi được) refund sau expiry + grace. Đã chạy thật trên Fuji (E2E E4).
4. **Arbiter không xử lý?** Hết resolve deadline 24 giờ, expireChallenge hoàn cap và trả cọc theo contract.
5. **Một ví tự tạo 50 giao dịch để tăng uy tín?** Scorer bình quân trong từng người mua trước,
   rồi mỗi người mua một phiếu. Phiên dưới $0,10 PASS không tính; loại ví seller và ví đã chứng minh.
   Nhiều ví Sybil vẫn là rủi ro còn lại, không quảng cáo đã giải quyết hoàn toàn.
6. **Ví lớn nhưng chưa có phiên AgentPay?** Điểm tham khảo tối đa 40, cao hơn minScore mặc định 30 (D25),
   nên seller uy tín ở nơi khác vẫn qua được lúc mới vào; điểm thật dần thay điểm tham khảo (k = 5). Không sửa số điểm hiển thị để qua màn demo.
7. **Mỗi request có mất gas?** Voucher/Receipt đi off-chain. Các giao dịch mở, đóng và chốt chịu gas;
   số lượng gas và phí phải lấy từ receipt và tham số thật, không dùng giá AVAX hiện tại chưa kiểm tra.
8. **Vì sao Avalanche thay vì L1 riêng?** MVP dùng USDC, ERC-8004, tooling và ví EVM sẵn có trên Fuji.
   Chưa cần tự vận hành một chain để chứng minh mô hình thanh toán và kiểm định.
9. **Ai trả phí?** Phí phiên trừ từ phần hoàn người mua; phí phần trăm trừ phần seller được thanh toán.
   Facilitator/Verifier/Keeper trả gas cho các giao dịch của mình. Trình bày số fee theo deployment quay.
10. **Đã hoàn tất chưa?** Chạy thật trên Fuji: Escrow v2 đã verify, 6 dịch vụ trên Fly, website + Dashboard.
    414 test Foundry, E2E Anvil + E2E Fuji thật (E1, E2, E4, E9) xanh. Chưa lên mainnet; chưa có người dùng ngoài đội.
11. **Ví chưa đặt luật thì sao? Admin trùng ví agent?** Escrow v2 từ chối cả hai (`BuyerNotRegistered`,
    `AdminIsBuyer`): không luật thì không mở được phiên, agent không thể tự làm admin của mình.

Phân vai luyện tập: A trả lời tiền/contract; B trả lời Verifier và vận hành; C trả lời SDK/khóa;
D trả lời trải nghiệm, uy tín và trạng thái demo. Đây là đề xuất, chưa gửi lời nhắc cho thành viên.
