# Một nhánh fix từ build cho handoff Fuji

**Nhánh làm việc:** `c/fix-fuji-handoff`. **Đích PR:** `build`. Commit nền khi tạo nhánh là `fabe7d75624b1fc442b9531c4f3f3b6fe3b201d0`, commit tích hợp PR #60. C dùng nhánh này cho tất cả prompt trong [workflow xử lý handoff](C_XuLy_BanGiao_A_2026-11-19.md).

## Mở lại nhánh đã tạo

```powershell
git status --short --branch
git worktree list
git switch c/fix-fuji-handoff
git branch --show-current
git log -1 --oneline
```

Nếu nhánh đã mở trong worktree khác, tiếp tục trong worktree ấy. Giữ các thay đổi dở dang của checkout hiện tại khi chuyển nhánh. Nếu dùng clone khác sau khi nhánh đã được push, dùng `git fetch origin` rồi `git switch --track origin/c/fix-fuji-handoff` để lấy cả các commit và workflow.

## Cách đã tạo nhánh trực tiếp từ build

Các lệnh dưới đây ghi lại thao tác khởi tạo một lần. Lệnh fetch cập nhật chính xác ref `origin/build` mà không cần chuyển sang nhánh local `build`.

```powershell
git fetch --no-tags --no-recurse-submodules origin refs/heads/build:refs/remotes/origin/build
git log -1 --oneline origin/build
git switch --no-track -c c/fix-fuji-handoff origin/build
git rev-parse HEAD
```

## Từ commit sửa lỗi đến PR

1. Mở từng prompt trên cùng checkout. Viết test cùng thay đổi và stage theo đường dẫn. Hai thay đổi cục bộ có sẵn ở `AGENTS.md` và `KeHoach/C_SDK_Workflow.md` nằm ngoài phạm vi handoff này.
2. Tách commit theo Buyer open, Buyer close, Scorer Base và README để reviewer đọc được từng phần. Đối chiếu các thay đổi với [interface freeze](../INTERFACE_FREEZE.md). Nếu phải đổi interface đã chốt, áp dụng quy trình PR riêng của repo.
3. Khi sẵn sàng mở PR, fetch lại `origin/build` rồi kiểm `git log --oneline origin/build..HEAD`, `git diff --stat origin/build...HEAD` và `git diff --check origin/build...HEAD`. Nếu cần lấy cập nhật mới từ nhóm, ghép từ `origin/build` vào nhánh fix và chạy lại các test bị ảnh hưởng.
4. Push nhánh bằng `git push -u origin c/fix-fuji-handoff` và mở PR với head `c/fix-fuji-handoff`, base `build`. Ghi SHA, các mục handoff đã giải quyết, “Test đã chạy” và kết quả Anvil/Fuji thực tế. A review phần tiền, chữ ký hoặc contract. CI xanh và người khác merge.
