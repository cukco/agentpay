# Q&A cho buổi pitch

1. **Agent gọi thẳng transfer thì sao?** Luật Escrow chỉ chặn đường mua qua Escrow. Nếu agent
   giữ khóa EOA, nó vẫn có thể gửi token trực tiếp. Chế độ Duyệt để người dùng giữ khóa ví,
   còn agent chỉ giữ khóa Voucher tạm cho một phiên; không hứa loại bỏ mọi rủi ro agent.
2. **Nhóm làm Verifier có tập trung không?** Có. MVP tin nhóm ở ba vai trò Verifier/Arbiter/Scorer.
   Chữ ký, hạn mức, cửa sổ khiếu nại và quyền thu hồi giới hạn hậu quả; chưa phải trustless.
3. **Verifier sập?** Seller có checkpoint hợp lệ có thể nộp sau expiry. Nếu không ai đóng,
   Keeper gọi refund sau expiry + grace. Đường checkpoint phải được kiểm thử tích hợp trước demo.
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
10. **Đã hoàn tất chưa?** Nêu đúng kết quả tại ngày trình bày. Hiện Scorer và UI có test local;
    E2E 7 kịch bản khả dụng, 3 kịch bản/full Fuji integration còn chờ. Không gọi đó là M4 đạt 10/10.

Phân vai luyện tập: A trả lời tiền/contract; B trả lời Verifier và vận hành; C trả lời SDK/khóa;
D trả lời trải nghiệm, uy tín và trạng thái demo. Đây là đề xuất, chưa gửi lời nhắc cho thành viên.
