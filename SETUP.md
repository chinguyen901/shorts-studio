# Cài Shorts Studio trên máy mới (Windows)

Web (Vercel) không kết nối thẳng vào máy nào: nó ghi yêu cầu vào Neon, còn **worker** trên máy lấy về rồi chạy Claude
Code và render ở máy đó. Đổi máy thì **không cần sửa gì trên Vercel**.

```
Web Vercel → Neon ← worker trên máy → Claude Code + render
```

> ⚠️ **Chưa chép dữ liệu sang thì đừng chạy worker trên máy mới.** Worker coi các dự án trên máy nó là danh sách đầy đủ:
> máy còn trống sẽ **xóa hết dự án và video trên web** (file trên máy cũ không mất). Và chỉ chạy **một worker** tại một
> thời điểm.

## Cần có

- Windows 10/11, RAM từ 8 GB. Không bắt buộc có GPU.
- Khoảng 8 GB trống cho giọng, model 3D và trình duyệt, chưa kể video.
- Tài khoản Claude (Pro trở lên).
- Quyền vào repo GitHub `chinguyen901/shorts-studio`, và chuỗi kết nối Neon (lấy ở Neon → **Connect**).

## Các bước

### 1. Tắt worker ở máy cũ
Đóng cửa sổ worker.

### 2. Cài Git và clone
Trong PowerShell (không cần Administrator):

```powershell
winget install --id Git.Git -e
```

Đóng PowerShell, mở lại, rồi:

```powershell
git clone https://github.com/chinguyen901/shorts-studio.git "$env:USERPROFILE\.claude\skills\shorts-studio"
cd "$env:USERPROFILE\.claude\skills\shorts-studio"
powershell -ExecutionPolicy Bypass -File scripts\setup.ps1 -DataDir D:\ShortsStudio
```

Máy không có ổ D thì đổi `-DataDir`. Lần đầu mất 15-60 phút, chạy lại vẫn an toàn.

Script tự cài: Node.js, Python, ffmpeg, Git, Claude Code, thư viện Python (gồm `psycopg` cho worker), engine và
trình duyệt render, giao diện web, ảnh/model 3D, font, giọng Chatterbox và Kokoro. Cuối cùng nó tự kiểm tra máy.

Tùy chọn: `-LightAssets` (bỏ bộ cây ~1,5 GB), `-CheckOnly` (chỉ kiểm tra, không cài), `-ChannelName "@ten"`.

### 3. Đăng nhập Claude
Mở terminal mới, gõ `claude`, đăng nhập một lần.

### 4. Chép dữ liệu từ máy cũ (không nằm trong git)

| Từ máy cũ | Sang máy mới | Là gì |
|---|---|---|
| `C:\Users\<tên>\MediaRiskStudio` | cùng vị trí | dự án, video, lịch sử |
| `D:\ShortsStudio\samples` | `<DataDir>\samples` | video mẫu |
| `channel.json` trong thư mục dự án, và ảnh avatar | cùng vị trí (sửa đường dẫn avatar nếu khác) | tên kênh |

Không chép `voice_paths.json`: setup tự tạo cho từng máy.

Trên máy hiện tại, dữ liệu thật nằm ở `D:\MediaRiskStudio`; `C:\Users\nqchi\MediaRiskStudio` chỉ là junction trỏ sang đó
(chép từ thư mục ở D, và đừng xóa nó). Muốn làm vậy trên máy mới: chuyển thư mục sang ổ khác rồi chạy
`cmd /c mklink /J "%USERPROFILE%\MediaRiskStudio" D:\MediaRiskStudio`.

### 5. Đặt biến môi trường
Start → **Edit environment variables for your account** → **New**.

| Tên | Bắt buộc | Dùng để |
|---|---|---|
| `DATABASE_URL` | có (cho worker) | chuỗi kết nối Neon, cùng giá trị với trên Vercel |
| `ELEVENLABS_API_KEY` | không | giọng ElevenLabs |
| `SKETCHFAB_TOKEN` | không | tải model từ Sketchfab |
| `MRS_CLAUDE_MODEL`, `MRS_PITCH_MODEL` | không | đổi model Claude cho việc dựng / đề xuất kịch bản |
| `MRS_HOME` | không | đặt thư mục dữ liệu chỗ khác |

**Không ghi khóa hay chuỗi kết nối vào file trong repo, không dán vào chat.**

### 6. Chạy
Nhấp đúp `start-worker.bat`, giữ cửa sổ mở. Web hiện **Worker trên máy** màu xanh là xong.

Muốn dùng ngay trên máy mà không qua web: `start-dashboard.bat` (http://127.0.0.1:8765). Đừng chạy cùng lúc với worker.

## Đổi qua lại giữa hai máy

1. Đóng worker ở máy đang dùng.
2. Chép thư mục `MediaRiskStudio` mới nhất sang máy kia.
3. Đồng bộ code và nhật ký tập (`references/`): `git commit` + `git push` ở máy này, `git pull` ở máy kia.

## Đổi mật khẩu

- **Database:** Neon → **Roles** → **Reset password**. Sửa `DATABASE_URL` ở Vercel (rồi **Redeploy**) và trên máy, mở lại worker.
- **Đăng nhập web:** `cd web`, chạy `npm.cmd run hash-password`, dán phần sau `ADMIN_PASSWORD_HASH=` vào Vercel, rồi **Redeploy**.

## Lỗi hay gặp

| Thông báo | Cách sửa |
|---|---|
| `connection string: )` để trống | Vercel thiếu `DATABASE_URL`: thêm rồi Redeploy |
| `relation "login_attempts" does not exist` | chưa tạo bảng: trong `web`, đặt `DATABASE_URL` rồi `npm.cmd run migrate` |
| Web báo worker tắt | chưa chạy `start-worker.bat`, hoặc máy thiếu `DATABASE_URL` |
| Lỗi chứng chỉ TLS khi chạy `migrate` (mạng công ty) | đặt `$env:NODE_OPTIONS = "--use-system-ca"` rồi chạy lại |

## Giới hạn gói miễn phí

- Web chỉ giữ video của 5 dự án mới nhất; bản gốc luôn ở máy.
- Neon tính giờ database chạy, mà worker hỏi nó liên tục: chỉ bật worker khi cần.
