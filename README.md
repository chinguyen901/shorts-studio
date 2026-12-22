# shorts-studio

A Claude Code skill that turns one true, surprising story into a finished 60-second animated Short (1080×1920, 30 fps):
cartoon characters acting in real-looking 3D worlds (three.js in headless Chrome), offline narration, word-timed captions,
background music and a Subscribe badge. A local dashboard lets you pick stories, render, review and revise.

*Tiếng Việt ở bên dưới.*

## Requirements

- Windows 10/11, macOS or Linux; 8 GB RAM or more. A GPU is optional (renders and voices run on the CPU, just slower).
- About 6 GB free disk for voices, 3D assets and the browser. You can put them on another drive with `-DataDir`.
- A Claude account (Pro or higher) for Claude Code.

## Install

```powershell
# Windows (PowerShell, no Administrator needed)
git clone https://github.com/chinguyen901/shorts-studio.git "$env:USERPROFILE\.claude\skills\shorts-studio"
cd "$env:USERPROFILE\.claude\skills\shorts-studio"
powershell -ExecutionPolicy Bypass -File scripts\setup.ps1 -DataDir D:\ShortsStudio
```

```bash
# macOS / Linux
git clone https://github.com/chinguyen901/shorts-studio.git ~/.claude/skills/shorts-studio
cd ~/.claude/skills/shorts-studio
bash scripts/setup.sh
```

Setup installs Node.js, Python, ffmpeg, Git and Claude Code if they are missing (Windows uses winget). It then:

- installs the engine (three.js, Playwright Chromium) and the Python libraries;
- downloads the CC0 asset library (Poly Haven skies, photo surfaces and 3D models);
- installs the fonts (Poppins, Archivo Black);
- installs the voices: Chatterbox (default, MIT, offline, safe for monetised channels) and Kokoro (fast draft voice).

The first run takes 15–30 minutes. Running setup again is safe: it skips anything already installed.

Then:

1. Open a new terminal, run `claude` once and sign in.
2. Copy `channel.example.json` to `channel.json` and fill in your channel name and avatar path. Setup does this
   copy for you if the file is missing.
3. Start the dashboard: double-click `start-dashboard.bat`, or run `python dashboard/server.py`. It opens at
   http://127.0.0.1:8765.

ElevenLabs is optional. To use it, set the key yourself as an environment variable (`ELEVENLABS_API_KEY`). It never goes
into a file in this folder.

## Use

In Claude Code:

- `/findstory <topic>` suggests candidate stories with sources and a story score.
- `/makevideo <story>` makes the whole video in `videos/<slug>/`.

Or use the dashboard: Ideas → Brief → Render → Review → Revise.

To learn from a Short that did well:

1. Measure it on the dashboard's **Video mẫu** page, or run `python scripts/analyze.py <video.mp4> --name <name>`.
   This measures cuts, pace, light, loudness and speech, and makes a numbered frame sheet.
2. Compare one of your videos with it: `python scripts/analyze.py --compare videos/<slug> <name>`.
3. Lessons go to `references/lessons.md`, which every new video reads.

The house standard is `examples/robbery-standard/`. Read `SKILL.md` for the workflow, `references/spec.md` for the
`spec.json` schema and `references/catalog.md` for every character, world, prop and action you can use.

## What is not in git

Setup or your own work creates these on each computer:

- `engine/node_modules`;
- the downloaded assets in `engine/assets`;
- `voice_paths.json` and `channel.json`;
- videos and reference clips.

---

## Tiếng Việt

Skill cho Claude Code: từ một câu chuyện có thật và bất ngờ, tạo video Shorts hoạt hình 60 giây (1080×1920). Nhân vật
hoạt hình diễn trong bối cảnh 3D như thật, có giọng đọc offline, phụ đề theo từng chữ, nhạc nền và nút Subscribe.
Dashboard chạy trên máy để chọn chuyện, render, xem lại và sửa.

**Cài trên máy mới:**

1. Clone repo về thư mục skill của Claude, rồi chạy setup (lệnh ở phần *Install* phía trên). `-DataDir` là ổ chứa dữ
   liệu lớn (giọng, model 3D), ví dụ `D:\ShortsStudio`. Lần đầu mất khoảng 15–30 phút. Chạy lại setup vẫn an toàn.
2. Mở terminal mới, gõ `claude` và đăng nhập một lần.
3. Sửa `channel.json` (tên kênh, ảnh avatar). Setup tự tạo file này từ `channel.example.json` nếu chưa có.
4. Mở dashboard: nhấp đúp `start-dashboard.bat`, rồi vào http://127.0.0.1:8765.

Khóa ElevenLabs không bắt buộc. Nếu dùng, anh tự đặt biến môi trường `ELEVENLABS_API_KEY`. Khóa không bao giờ được ghi
vào file trong thư mục này.

**Dùng:** trong Claude Code gõ `/findstory <chủ đề>` để tìm chuyện, rồi `/makevideo <chuyện>` để làm video. Cũng có thể
làm tất cả trên dashboard.

**Học từ video thành công:** trên trang **Video mẫu** của dashboard:

1. Thêm một video (dán đường dẫn hoặc chọn file). Máy sẽ đo điểm cắt, nhịp, sáng tối, âm lượng và lời đọc, rồi
   Claude xem từng cảnh.
2. Chọn một dự án để so sánh. Bảng so sánh chỉ ra chỗ nào lệch so với mẫu.
3. Claude ghi bài học vào `references/lessons.md`. Mọi video làm sau đều đọc file này.

Video mẫu lưu trong `<DataDir>\samples`.
