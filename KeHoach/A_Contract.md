# Kế hoạch của A — Contract Lead + Tech Lead

> Phụ trách: `AgentPaySessionEscrow.sol`, toàn bộ test Foundry, deploy Fuji, Keeper bot, review bảo mật, gỡ kẹt cho cả nhóm.
> Đọc trước: SystemDesign §4, §5.1, §7, §9.5, §11.0; `INTERFACE_FREEZE.md`; `contracts/src/interfaces/IAgentPaySessionEscrow.sol`.
> Quy ước test: mỗi hàm test đặt tên `test_<hàm>_<tình huống>` hoặc `test_RevertWhen_<tình huống>`. Revert luôn kiểm đúng selector: `vm.expectRevert(I.OverDailyCap.selector)`.

---

## Trạng thái (2026-11-18)

A1–A8 xong, trừ verify mã nguồn trên Snowtrace (chờ nhóm quyết định công khai mã nguồn). Kết quả: `forge test` 409 pass (+5 fork test chạy khi có RPC), Escrow trên Fuji `0xEbBE…42ac` (bản đã tối ưu gas, 617k gas/phiên), agent bên bán #306, Keeper đã tự `finalize` phiên thật trên Fuji. Thay đổi so với kế hoạch: luật người mua tách sang library `BuyerRules` vì EIP-170 (interface không đổi); storage phiên xếp gọn; `sessionFee` = $0,05.

## A1 · H0–H3 · Chốt giao diện ✅

Đã xong: interface, `AgentPayConstants`, `AgentPayHashes`, `IFiatTokenV2`, `IERC8004`, `AgentPayFreeze.t.sol` (5 test), CI.

---

## A2 · H3–H6 · Mock, test base, chia AVAX ✅

**Mục tiêu:** có đủ đồ nghề để viết test cho mọi hàm, và để B/C/D chạy được trên anvil.

- [x] Chia AVAX từ deployer: `seller` 0,05; `arbiter` 0,05 (xong 2026-11-18).
- [x] `contracts/test/mocks/MockUSDC3009.sol`
  - ERC-20, 6 decimals, `mint(to, amount)` công khai.
  - EIP-712 domain `{"USD Coin", "2", chainid, address(this)}`, typehash `ReceiveWithAuthorization` và `CancelAuthorization` đúng chuẩn EIP-3009.
  - `receiveWithAuthorization(...)`: `require(msg.sender == to)`, kiểm `validAfter < now < validBefore`, `authorizationState[from][nonce] == false`, chữ ký đúng `from`; đánh dấu đã dùng; chuyển tiền.
  - `cancelAuthorization`, `authorizationState`.
  - `blacklist(addr)`: chuyển tiền tới hoặc từ ví bị blacklist thì revert (giống Circle). Dùng cho test V19.
- [x] `contracts/test/mocks/MockReputation8004.sol`: lưu mọi lần `giveFeedback` vào mảng (`agentId, value, tag1, tag2, feedbackHash, client`); `setRevert(bool)` để giả lập registry lỗi; `getSummary` trả số đếm.
- [x] `contracts/test/mocks/MockIdentity8004.sol`: `setAgentWallet(agentId, wallet)`; `getMetadata(agentId, "agentWallet")` trả `abi.encodePacked(wallet)`.
- [x] `contracts/test/mocks/ReentrantToken.sol`: token gọi ngược vào Escrow (`finalize` / `withdraw`) khi được `transfer`.
- [x] `contracts/test/utils/AgentPayTestBase.sol`
  - Khóa cố định: `buyerPk`, `tempPk` (khóa tạm chế độ Duyệt), `sellerPk`, `verifierPk`, `scorerPk`, `adminPk` (admin của người mua), `arbiterPk`, `guardianPk`, `ownerPk`, `attackerPk`.
  - `setUp()`: deploy 3 mock + Escrow; `addVerifier(verifier, 1_000e6)`; mint 100 USDC cho buyer; đặt `agentWallet(12) = seller`.
  - Helper: `_params()` (phiên mặc định: cap $5, giá $0,01, expiry +1h, deadline 10s, window 60s), `_signAuth(pk, params, salt, validBefore)`, `_signAtt(agentId, wallet, score, flags, validUntil)`, `_signVoucher(pk, sid, seq, cumulative, reqHash)`, `_signVerdict(...)`, `_signDelivery(...)`, `_open()` → `sessionId`, `_close(sid, passCount, failCount)`, `_warpPastChallenge(sid)`.
- [x] `contracts/script/DeployAgentPayLocal.s.sol` + `scripts/anvil-up.sh`: chạy `anvil --fork-url $FUJI_RPC_URL_1 --port 8545`, deploy Escrow trỏ tới USDC và ERC-8004 **thật của Fuji** (fork), ghi `deployments/local.json` (`escrow`, `deployBlock`). Bản đầu dùng contract rỗng (chỉ cần ABI đúng) nếu Escrow chưa xong; cập nhật lại ở H10.

**Lệnh kiểm:** `forge build && forge test`
**Bàn giao:** `anvil-up.sh` cho B, C, D (báo trong nhóm chat).
**Xong khi:** test base compile, 1 test mẫu `test_setup_ok` xanh, `anvil-up.sh` chạy được trên máy B hoặc C.

---

## A3 · H6–H10 · `openWithAuthorization` + luật người mua + quản trị ✅

**File:** `contracts/src/AgentPaySessionEscrow.sol` (implement `IAgentPaySessionEscrow`).

**Khung contract**
- [x] `contract AgentPaySessionEscrow is IAgentPaySessionEscrow, Ownable2Step, ReentrancyGuardTransient`.
- [x] `constructor(usdc, identity, reputation, owner, scorerSigner, arbiter, guardian, sessionFee, feeBps)`; kiểm khác 0, phí ≤ trần.
- [x] Lưu domain separator cho `"AgentPay"` và `"AgentPay Scorer"` (tính lại nếu `block.chainid` đổi).
- [x] Hàm kiểm chữ ký nội bộ: `_recover(digest, sig)` dùng OZ `ECDSA.recover` (chặn chữ ký malleable).

**`openWithAuthorization` — đúng thứ tự SystemDesign §5.1.1**
1. [ ] `paused` → `SystemIsPaused`.
2. [ ] `nonce = AgentPayHashes.openNonce(params, salt)`; `auth.nonce != nonce` → `NonceMismatch`; `auth.value != cap` → `AuthValueMismatch`.
3. [ ] `auth.validBefore > now + MAX_AUTH_TTL` → `AuthTtlTooLong`.
4. [ ] Verifier `active` → không thì `UnknownVerifier`; `inFlight + cap > maxInFlight` → `VerifierInFlightExceeded`.
5. [ ] `cap` ngoài [MIN_CAP, MAX_CAP] → `CapOutOfRange`; `cap ≤ sessionFee` → `CapNotAboveFee`; `pricePerRequest == 0` hoặc `> cap − sessionFee` → `BadPrice`; `expiry ≤ now` hoặc `> now + MAX_EXPIRY` → `BadExpiry`; deadline ngoài [1, 300] → `BadDeliveryDeadline`; window > 86400 → `BadChallengeWindow`; `voucherSigner == 0` → `ZeroVoucherSigner`.
6. [ ] Ràng buộc bên bán: chữ ký attestation đúng `scorerSigner` (scorer domain) → `BadAttestationSig`; `validUntil < now` → `AttestationExpired`; `validUntil > now + MAX_ATTEST_TTL` → `AttestationTtlTooLong`; `agentId` khác → `AttestationAgentMismatch`; `wallet` khác `seller` → `AttestationWalletMismatch`; `flags & FLAG_FLAGGED` → `SellerFlagged`; `identity.getMetadata(agentId, "agentWallet")` khác `seller` → `IdentityWalletMismatch` (F4).
7. [ ] Luật người mua `_checkAndConsume(from, cap, sellerAgentId, att.score)` (code mẫu ở SystemDesign §5.1.2).
8. [ ] `sessionId = AgentPayHashes.sessionId(from, nonce)`; đã tồn tại → `SessionExists`.
9. [ ] Ghi `Session` (chốt `sessionFee`, `feeBps`, `voucherSigner`), `inFlight += cap`, rồi mới gọi `usdc.receiveWithAuthorization(from, address(this), cap, ...)`. Emit `SessionOpened` và `BuyerSpend`.

**Luật người mua**
- [x] `registerBuyer(admin, policy)`: `msg.sender` là người mua; đã đăng ký → `BuyerAlreadyRegistered`; `admin == 0` → `ZeroAddress`; `maxPerSession > MAX_CAP` hoặc `dailyCap == 0` → `BadPolicy`. Bucket bắt đầu đầy (`available = dailyCap`).
- [x] `_isTighter(old, new)` **theo từng trường**: `maxPerSession` mới ≤ cũ; `dailyCap` mới ≤ cũ; `minScore` mới ≥ cũ; `paused` không được true → false; `sellerAllowlistOn` không được true → false. Sai một trường → `NotTighter`.
- [x] `tighten`: chỉ admin; áp ngay; kẹp `bucket.available ≤ dailyCap` mới; emit `PolicyTightened`.
- [x] `proposeLoosen`: chỉ admin; ghi `PendingLoosen{policy, now + LOOSEN_DELAY}`; emit `LoosenProposed`. `applyLoosen`: ai cũng gọi được, chưa tới giờ → `PendingNotReady`, không có → `NothingPending`. `cancelLoosen`: chỉ admin.
- [x] `pauseBuyer`: admin **hoặc** chính người mua; ngay lập tức.
- [x] `setSellerAllowed(allowed=false)`: ngay. `allowed=true`: ghi `pendingSellerAllowed = now + 24h`; `applySellerAllowed` / `cancelSellerAllowed`.
- [x] `proposeAdmin` / `applyAdmin` / `cancelAdmin` (24 giờ).
- [x] 8 hàm `...BySig`: digest theo typehash trong `AgentPayHashes`, người ký phải là admin hiện tại, `nonce == adminNonces[buyer]` rồi `++`, `now > deadline` → `SigExpired`, sai → `BadAdminSig`. Gom logic chung vào hàm nội bộ để bản thường và bản BySig dùng chung.

**Quản trị:** `addVerifier`, `revokeVerifier` (owner hoặc guardian), `pauseSystem` (owner hoặc guardian), `unpauseSystem` (owner), `setFees` (≤ trần → không thì `FeeTooHigh`), `setScorerSigner`, `setArbiter`, `setGuardian`, `withdrawFees`. Mọi view trong interface.

**Test — `contracts/test/AgentPayOpen.t.sol` (nhóm 1a)**
- [x] `test_open_defaultRules` · `test_open_registeredRules` · `test_open_emitsEvents` · `test_open_pinsFeeAndVoucherSigner`
- [x] `test_RevertWhen_nonceMismatch` + **mỗi tham số trong `OpenParams` đổi một lần** (10 ca, kể cả `voucherSigner`) → V21, V-TEMP
- [x] `test_RevertWhen_authValueMismatch` · `test_RevertWhen_validBeforeTooFar` (V9)
- [x] `test_RevertWhen_unknownVerifier` · `test_RevertWhen_revokedVerifier` · `test_RevertWhen_inFlightExceeded` (V1)
- [x] `test_RevertWhen_capBelowMin` · `capAboveMax` · `capNotAboveFee` · `priceZero` · `expiryTooFar` · `expiryPast` · `deadlineOutOfRange` · `windowTooLong` · `zeroVoucherSigner` (D6, D7)
- [x] Attestation: `badSig` · `expired` · `ttlTooLong` · `agentMismatch` · `walletMismatch` · `flagged` · `identityWalletMismatch` (V15, V-SC)
- [x] `test_RevertWhen_sessionExists` · `test_RevertWhen_systemPaused` · `test_refund_worksWhileSystemPaused` (V1)
- [x] `test_RevertWhen_authReplayed` (USDC từ chối nonce đã dùng)

**Test — `contracts/test/AgentPayBuyerRules.t.sol` (nhóm 1b)**
- [x] `OverPerSession` · `OverDailyCap` · `BadScore` · `SellerNotAllowed` · `BuyerIsPaused` (V16, V-PROMPT)
- [x] Token bucket: `test_bucket_noDayBoundaryReset` (hết hạn mức lúc 23:59, 00:01 vẫn revert) · `test_bucket_refillsHalfAfter12h` · `test_bucket_refundNotCredited` (D16) (V18)
- [x] Mỗi trường của `_isTighter`: 1 ca siết OK + 1 ca nới bị `NotTighter` (10 ca)
- [x] `test_tighten_clampsAvailable` · `test_loosen_revertsBefore24h` · `test_loosen_appliesAfter24h` · `test_cancelLoosen` · `test_unpause_isLoosen` · `test_addSeller_waits24h` · `test_removeSeller_immediate` · `test_admin_waits24h` · `test_pauseBuyer_byBuyerItself` (V-ADM)
- [x] BySig: mỗi hàm 1 ca OK; `test_RevertWhen_bySigReplayed` · `test_RevertWhen_bySigExpired` · `test_RevertWhen_bySigWrongSigner` · `test_RevertWhen_bySigOldAdminAfterChange` (V-ADM)
- [x] Quản trị: `setFees` vượt trần → `FeeTooHigh`; hàm owner bị người lạ gọi → revert; guardian `revokeVerifier` và `pauseSystem` OK, guardian `unpauseSystem` bị revert

**Lệnh kiểm:** `forge test --match-path 'test/AgentPay*.t.sol' -vv`
**Bàn giao (M1, H10):** cập nhật `anvil-up.sh` dùng Escrow thật; chạy `gen:abi` nếu có đổi gì (không được đổi interface).
**Xong khi:** nhóm 1a + 1b xanh trên CI.

---

## A4 · H10–H16 · Đóng phiên, chốt, hoàn tiền, phí, feedback ✅

- [x] `closeSession`: phiên OPEN; người gọi là `verifier` của phiên, hoặc (`seller` **và** `now ≥ expiry`) → không thì `TooEarly`; Verifier bị thu hồi → `VerifierRevokedForSession`; `now > expiry + VERDICT_GRACE` → `VerdictTooLate`; `voucher.sessionId` / `verdict.sessionId` khớp → `SessionMismatch`; chữ ký Voucher đúng `session.voucherSigner` → `BadVoucherSig`; chữ ký Verdict đúng `session.verifier` → `BadVerifierSig`; `specHash` → `SpecHashMismatch`; `lastSeq == voucher.seq` và `≥ 1` → `SeqMismatch`; `cumulative == seq × giá` → `BadCumulativeAmount`; `cumulative ≤ cap − sessionFee` → `OverUsable`; `passedAmount == passCount × giá` và `≤ cumulative` → `BadPassedAmount`; `pass + fail + inc ≤ lastSeq` → `BadCounts`. Ghi kết quả; `challengeWindowSec == 0` → chốt luôn (gọi `_settle`), không thì CLOSING với `challengeEnd = now + window`. Emit `SessionClosed`.
- [x] `closeEmpty`: Verdict `lastSeq == 0` (không thì `NotEmptyVerdict`), ký bởi Verifier của phiên → `_refund(EMPTY)`.
- [x] `finalize`: CLOSING và `now > challengeEnd` (không thì `ChallengeWindowNotOver`) → `_settle`.
- [x] `_settle`: `sellerFee = passed × feeBps / 10000` (làm tròn xuống); `toSeller = passed − sellerFee`; `toBuyer = cap − passed − sessionFee`; `fee = sessionFee + sellerFee`; ghi trạng thái SETTLED và `inFlight -= cap` **trước** khi chuyển; `_push(to, amount)` = gọi `transfer` bằng low-level call, lỗi hoặc trả false → cộng `withdrawable` và emit `Withdrawable`; `feesAccrued += fee`; ghi feedback; emit `Settled`.
- [x] `_feedback`: `n = pass + fail`; `n == 0` → không ghi; `value = pass × 100 / n`; `feedbackHash = keccak256(abi.encode(sessionId, receiptsRoot))`; gọi `giveFeedback(agentId, value, 0, "agentpay", "session", "", "", hash)` trong `try/catch` (lỗi registry không được chặn việc trả tiền) → emit `FeedbackGiven(ok)`. `fail × 2 ≥ n` → thêm feedback `-50`, `tag2 = "fail-heavy"`.
- [x] `refund`: OPEN và `now > expiry + VERDICT_GRACE` (không thì `NotExpired`) → `_refund(EXPIRED)`. `_refund` hoàn 100% `cap`, không phí, không feedback, `inFlight -= cap`.
- [x] `withdraw(to)`: số dư 0 → `NothingToWithdraw`; xóa về 0 rồi mới chuyển.
- [x] `nonReentrant` cho mọi hàm chuyển tiền; thứ tự kiểm → ghi → chuyển.

**Test — `contracts/test/AgentPayClose.t.sol` (nhóm 2)**
- [x] `test_close_toClosing` · `test_close_windowZero_settlesImmediately` · `test_close_emits`
- [x] `test_RevertWhen_voucherNotFromVoucherSigner` + `test_RevertWhen_voucherSignedByBuyerWhileTempKey` (V-TEMP)
- [x] `seqMismatch` · `seqZero` · `specHashMismatch` · `cumulativeNotSeqTimesPrice` · `passedNotPassCountTimesPrice` · `passedAboveCumulative` · `overUsable` · `badCounts` · `sessionMismatch` · `badVerifierSig` (V-ID, S2, S4, S11)
- [x] `test_RevertWhen_sellerClosesBeforeExpiry` (`TooEarly`) · `test_sellerClosesAfterExpiry_withCheckpoint` (S10)
- [x] `test_RevertWhen_closeAfterGrace` (`VerdictTooLate`) · `test_refund_afterGrace_full_noFeedback` · `test_RevertWhen_refundBeforeGrace` (§7)
- [x] `test_RevertWhen_closeAfterVerifierRevoked` · `test_refund_afterVerifierRevoked` (V1)
- [x] `test_finalize_amounts` (kiểm cả 3 bên và `feesAccrued`) · `test_finalize_oneFeedback_fields` · `test_finalize_failHeavy_twoFeedbacks` · `test_finalize_allInconclusive_noFeedback` · `test_finalize_reputationReverts_stillPays` (D23, D24)
- [x] `test_finalize_sellerBlacklisted_toWithdrawable` · `test_withdraw_toOtherAddress` · `test_RevertWhen_withdrawNothing` (V19)
- [x] `test_feeChange_doesNotAffectOpenSession` (V26)
- [x] `test_closeEmpty_fullRefund` · `test_RevertWhen_closeEmptyWithRequests` (V9)
- [x] `test_inFlight_decrementsOnEveryExit` (SETTLED, REFUNDED các kiểu)

**Lệnh kiểm:** `forge test --match-contract AgentPayClose -vv`
**Bàn giao:** báo B dùng được `closeSession` / `closeEmpty` trên anvil.
**Xong khi:** nhóm 2 xanh.

---

## A5 · H16–H20 · Khiếu nại và equivocation ✅

- [x] `requiredBond(sid, challenger)`: người mua → tranh chấp = `passedAmount`; bên bán → `cumulative − passed`; `bond = max(tranh_chấp × 1000 / 10000, MIN_BOND)`.
- [x] `challenge(sid, reason, bondAuth)`: CLOSING; `now ≤ challengeEnd` (không thì `ChallengeWindowOver`); `msg.sender` là buyer hoặc seller (không thì `NotParty`); `bondAuth.from == msg.sender` và `value ≥ requiredBond` (không thì `BadBond`); nhận cọc qua `receiveWithAuthorization`; CHALLENGED, `resolveDeadline = now + RESOLVE_TIMEOUT`. Emit `Challenged`.
- [x] `resolveChallenge(sid, passCount, failCount, upheld)`: chỉ `arbiter` (`NotArbiter`); `now ≤ resolveDeadline` (`ResolveDeadlinePassed`); `passCount × giá ≤ cumulative` và `pass + fail ≤ lastSeq` → cập nhật; cọc: `upheld` → trả người khiếu nại, không thì về bên còn lại; rồi `_settle`. Emit `Resolved`.
- [x] `expireChallenge`: CHALLENGED và `now > resolveDeadline` (`ResolveDeadlineNotPassed`) → hoàn `cap` cho người mua, trả cọc người khiếu nại, không phí, không feedback. Emit `ChallengeExpired` + `Refunded(CHALLENGE_EXPIRED)`.
- [x] `proveEquivocation(sid, a, sigA, b, sigB)`: OPEN hoặc CLOSING; cùng `sessionId` và `seq`, khác `bodyHash` (không thì `NotEquivocation`); cả 2 chữ ký đúng `seller` (`BadSellerSig`) → hoàn 100% `cap`, feedback `-100` `tag2 = "equivocation"`. Emit `EquivocationProven` + `Refunded(EQUIVOCATION)`.

**Test — `contracts/test/AgentPayChallenge.t.sol` (nhóm 3)**
- [x] `test_challenge_byBuyer` · `test_challenge_bySeller` · `test_RevertWhen_challengeByStranger` · `test_RevertWhen_challengeAfterWindow` · `test_RevertWhen_bondTooSmall` · `test_RevertWhen_bondFromOther` · `test_requiredBond_minAndPercent` (§9.5)
- [x] `test_resolve_upheld_buyer` · `test_resolve_rejected_buyer` · `test_resolve_upheld_seller` · `test_RevertWhen_resolveNotArbiter` · `test_RevertWhen_resolveAfterDeadline` · `test_RevertWhen_resolvePassAboveCumulative` (D34)
- [x] `test_expireChallenge_after24h` · `test_RevertWhen_expireChallengeEarly` (S12)
- [x] `test_equivocation_refundsAndMinus100` · `test_RevertWhen_sameBodyHash` · `test_RevertWhen_differentSeq` · `test_RevertWhen_notSellerSig` · `test_equivocation_inClosing` · `test_RevertWhen_equivocationAfterSettled` (V3)

**Xong khi:** nhóm 3 xanh.

---

## A6 · H20–H24 · Invariant, fuzz, reentrancy, fork, coverage, gas (M2) ✅

- [x] `contracts/test/invariant/Handler.sol`: hành động ngẫu nhiên `open`, `close`, `finalize`, `refund`, `challenge`, `resolve`, `expireChallenge`, `warp`, `withdraw`; ghi tổng tiền vào / ra.
- [x] `contracts/test/invariant/AgentPayInvariant.t.sol`:
  - `invariant_moneyConserved`: Σ tiền ra của mọi phiên đã kết thúc = Σ `cap` của chúng.
  - `invariant_balanceMatches`: `usdc.balanceOf(escrow) == Σ cap phiên chưa kết thúc + Σ withdrawable + feesAccrued + Σ cọc đang giữ`.
  - `invariant_inFlightConsistent`: `inFlightByVerifier` = Σ `cap` các phiên chưa kết thúc của Verifier đó.
- [x] `contracts/test/AgentPayFuzz.t.sol`: `testFuzz_settleSplit(cap, price, passCount, feeBps, sessionFee)` với cả giá trị 1 đơn vị → tổng 3 phần = `cap`, không phần nào âm.
- [x] `test_RevertWhen_reentrantFinalize` / `reentrantWithdraw` bằng `ReentrantToken` (V-RE).
- [x] `contracts/test/AgentPayFork.t.sol` (chạy khi có `FUJI_RPC_URL_1`, không thì `vm.skip(true)`): fork Fuji, deploy Escrow, mở phiên bằng USDC thật với khóa `BUYER_AUTO_PRIVATE_KEY` (domain `"USD Coin"`, `"2"`); `cancelAuthorization` → mở bằng chữ ký đó bị revert (Q1).
- [x] `forge coverage --report summary` → ≥ 95% dòng cho `AgentPaySessionEscrow.sol`. Bật cổng coverage trong `ci.yml`.
- [x] `forge test --gas-report` → ghi gas `openWithAuthorization`, `closeSession`, `finalize` vào SystemDesign §9.3; chốt `sessionFee` (D13) theo công thức gas × 7,5 gwei × giá AVAX, làm tròn lên $0,01.

**Xong khi:** CI xanh cả invariant và fuzz (profile `ci` chạy 10.000 lần), coverage ≥ 95%, đã ghi số gas.

---

## A7 · H24–H27 · Deploy Fuji + đăng ký bên bán ✅ (trừ verify mã nguồn)

- [x] `contracts/script/DeployAgentPay.s.sol`: đọc `DEPLOYER_PRIVATE_KEY`, `USDC_FUJI`, `SCORER_ADDRESS`, `ARBITER_ADDRESS`, `GUARDIAN_ADDRESS`, `VERIFIER_ADDRESS`; deploy; `addVerifier(VERIFIER, 1_000e6)`; `setFees(sessionFee đã chốt, 50)`; in địa chỉ ra.
- [x] `forge script script/DeployAgentPay.s.sol --rpc-url fuji --broadcast`.
- [ ] Verify mã nguồn trên Routescan (Snowtrace): `forge verify-contract <addr> AgentPaySessionEscrow --chain 43113 --verifier etherscan --verifier-url https://api.routescan.io/v2/network/testnet/evm/43113/etherscan --constructor-args ...`.
- [x] Đăng ký agent cho bên bán demo trên ERC-8004 Identity Fuji **bằng ví `seller`**. Trước tiên kiểm selector hàm đăng ký trên contract (giống cách đã kiểm `getMetadata`). Sau đó kiểm `getMetadata(agentId, "agentWallet") == SELLER_ADDRESS`. Ghi `SELLER_AGENT_ID` vào `.env`.
- [x] Cập nhật `packages/agentpay-core/src/addresses.ts` (`escrow`, `deployedAt`, `txHash`) + `deployments/fuji.json`; PR + báo cả nhóm.
- [x] Smoke test bằng `cast`: `sessionFee()`, `verifierInfo(VERIFIER)`, `scorerSigner()`.

**Xong khi:** contract verified trên Snowtrace; mọi người kéo `build` về là thấy địa chỉ Fuji.

---

## A8 · H27–H36 · Keeper bot (`packages/agentpay-keeper`) ✅

- [x] `src/keeper.ts` — `createKeeper({ publicClient, walletClient, escrow, clock, store, logger })`:
  - Khởi động: đọc `lastBlock` từ store (file JSON), quét lại sự kiện từ đó (hoặc từ `deployBlock`) theo từng đoạn 2.000 block.
  - Nghe `SessionOpened`, `SessionClosed`, `Challenged`, `Settled`, `Refunded`, `ChallengeExpired`, `EquivocationProven`.
  - Lịch: OPEN → hạn `expiry + 600` → `refund`; CLOSING → `challengeEnd + 1` → `finalize`; CHALLENGED → `resolveDeadline + 1` → `expireChallenge`.
  - Trước khi gửi: đọc lại `getSession`; trạng thái đã đổi thì bỏ. Có tập `inFlightTx` để không gửi trùng; lỗi thì thử lại tối đa 3 lần, giãn cách tăng dần.
- [x] `src/index.ts`: đọc env (`KEEPER_PRIVATE_KEY`, RPC, `AGENTPAY_ESCROW`), chạy vòng lặp 15 giây.
- [x] **Test (vitest + anvil)** `test/keeper.test.ts`: dựng anvil bằng `child_process` (`anvil --port 0`), deploy Escrow + mock từ `contracts/out`, tua giờ bằng `evm_increaseTime` + `evm_mine`:
  - [x] `finalize` đúng sau `challengeEnd`, không gọi trước
  - [x] `refund` đúng sau `expiry + grace`
  - [x] `expireChallenge` sau 24 giờ
  - [x] hai sự kiện tới cùng lúc → chỉ 1 giao dịch
  - [x] tắt rồi bật lại → không bỏ sót phiên đến hạn trong lúc tắt
  - [x] RPC lỗi tạm thời → thử lại rồi thành công

**Xong khi:** 6 test xanh; Keeper chạy trên Fuji, tự `finalize` một phiên thật.

---

## A9 · H36–H48 · Review bảo mật + hỗ trợ (M3, M4)

- [ ] Review mọi PR đụng tiền hoặc chữ ký theo checklist: domain EIP-712 đúng chain và contract; không dùng lại được chữ ký; kiểm → ghi → chuyển; làm tròn; người gọi được phép; sự kiện đủ để dashboard và keeper dựng lại trạng thái.
- [ ] Hỗ trợ B ghép `closeSession` / `proveEquivocation` từ Verifier; hỗ trợ C về EIP-3009 + `cancelAuthorization`.
- [ ] Theo dõi issue: không PR nào chờ review quá 2 giờ.
- [ ] Ở mốc M3 (H36): cùng B kiểm luồng chính trên Fuji, xem từng giao dịch trên Snowtrace.

## A10 · H48–H60 · Bug bash + README contract (M5)
- [ ] Tấn công phần của B (Verifier) theo §11.0: Voucher giả, phát lại, body lớn, regex độc.
- [ ] Sửa lỗi contract (nếu phải deploy lại: chạy A7 lại, cập nhật `addresses.ts`, báo D chạy lại E2E Fuji).
- [x] `contracts/README.md` phần AgentPay: hàm, sự kiện, cách chạy test, địa chỉ Fuji, bảng gas.
- [ ] Tag `v0.1.0-demo` khi M5 đạt.

## A11 · H60–H72 · Video + slide 6, 7 + dọn bí mật
- [ ] Quay màn kỹ thuật: Snowtrace, giao dịch mở / đóng / finalize, feedback ERC-8004.
- [ ] Soạn slide 6 (kinh tế, gas thật) và slide 7 (an toàn, số test, coverage, giới hạn).
- [ ] H66: chuẩn bị mở repo public: tạo bộ ví mới, deploy lại, chạy E2E Fuji, xóa `.env` khỏi lịch sử git (`git filter-repo`), xác nhận với cả nhóm trước khi force-push.
