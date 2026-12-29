# shorts-studio

A Claude Code skill that turns one true, surprising story into a finished 60-second animated Short (1080×1920, 30 fps):
cartoon characters acting in real-looking 3D worlds (three.js in headless Chrome), offline narration, word-timed captions,
background music and a Subscribe badge. A local dashboard lets you pick stories, render, review and revise.

*Tiếng Việt ở bên dưới.* Cài máy mới và kết nối với web: [SETUP.md](SETUP.md).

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

The first run takes 15–60 minutes and about 8 GB of disk. Running setup again is safe: it skips anything already installed.
It ends with a self-test; run only that with `scripts\setup.ps1 -CheckOnly`. Options: `-LightAssets` (no tree packs),
`-ChannelName "@name"`. For the newest features that are not yet on `main`, run `git switch chibi-characters` before setup.
Videos and projects live in `~/MediaRiskStudio` on each computer and are not in git.

Then:

1. Open a new terminal, run `claude` once and sign in.
2. Copy `channel.example.json` to `channel.json` and fill in your channel name and avatar path. Setup does this
   copy for you if the file is missing.
3. Start the dashboard: double-click `start-dashboard.bat`, or run `python dashboard/server.py`. It opens at
   http://127.0.0.1:8765. Its Claude jobs (and the worker's) use Sonnet; set `MRS_CLAUDE_MODEL` to use another model.

ElevenLabs is optional. To use it, set the key yourself as an environment variable (`ELEVENLABS_API_KEY`). It never goes
into a file in this folder.

## Use

In Claude Code:

- `/findstory <topic>` suggests candidate stories with sources and a story score.
- `/makevideo <story>` makes the whole video in `videos/<slug>/`.

Or use the dashboard: Ideas → Brief → **approve a script** → Render → Review → Revise. After the brief, Claude proposes 1-2
scripts (model Opus; set `MRS_PITCH_MODEL` to use another) and builds the video only when you approve one. Untick the
approval box in the dialog to have it made in one pass.

To learn from a Short that did well:

1. Measure it on the dashboard's **Video mẫu** page, or run `python scripts/analyze.py <video.mp4> --name <name>`.
   This measures cuts, pace, light, loudness and speech, and makes a numbered frame sheet.
2. Compare one of your videos with it: `python scripts/analyze.py --compare videos/<slug> <name>`.
3. Lessons go to `references/lessons.md`, which every new video reads.

The house standard is `examples/robbery-standard/`. Read `SKILL.md` for the workflow, `references/spec.md` for the
`spec.json` schema and `references/catalog.md` for every character, world, prop and action you can use.

## Web dashboard (Vercel + Neon)

The same dashboard can also run as a website, so you can use it from any browser, on a computer or a phone:

- **Vercel** serves the pages and a small API (`web/`).
- **Neon** (Postgres) keeps the state (projects, the queue, logs) and the files.

Rendering and Claude Code still run on your PC. `dashboard/worker.py` takes each request from Neon, runs it exactly
like the offline dashboard, and sends the results back. The web is for one user, behind a password.

To fit Neon's free storage, the web keeps the videos of only the **5 newest projects** (latest version, as a smaller
1080p copy) and the board images of the 10 newest. Older ones are removed from Neon automatically; nothing is deleted
on the PC.

You create the accounts and set the keys yourself. Keys go only into Vercel's settings and into environment
variables on your PC: never into a file in this repo, never into a chat. `web/.env.example` lists the names.

1. **Neon.** Create a project at neon.tech (or add Neon from the Vercel Marketplace). Copy its connection string:
   this is `DATABASE_URL`. Set the history retention low, so removed videos stop counting against the storage.
2. **Password.** Run `cd web && npm run hash-password`, type a password, and keep the printed `ADMIN_PASSWORD_HASH`.
   Make `SESSION_SECRET` with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
3. **Tables.** In a terminal, set `DATABASE_URL`, then run `cd web && npm run migrate`. This is safe to run again.
4. **Vercel.** Import the GitHub repo and set:
   - **Root Directory**: `web` (the framework and build come from `web/vercel.json`);
   - `DATABASE_URL`, `ADMIN_PASSWORD_HASH` and `SESSION_SECRET`;
   - then Deploy. A function region near the database (Settings > Functions) makes it faster.
5. **Worker.** On the PC, set `DATABASE_URL` as a user environment variable. On Windows, use *Edit environment
   variables for your account*. Then start `start-worker.bat` (or `./start-worker.sh`).
   - The first run uploads your existing projects.
   - While the worker runs, the web shows **Worker trên máy** as online and jobs start within a few seconds.
   - Run either the offline dashboard or the worker on one data folder, not both at once.

How it works:

- A button on the web stores a request in Neon's `actions` table.
- The worker runs it with the same code as `server.py` (`apply_action`).
- The worker mirrors back the queue, progress, logs, project snapshots and new files, cut into 2 MB chunks
  (`files`, `file_chunks`); the API streams them to the browser.

Free-plan limits to keep in mind (check neon.com/pricing): the worker asks Neon for work every 2 seconds, so the
database never sleeps while it runs. Start the worker when you need it rather than around the clock. Each full view
or download of a video counts against the monthly data transfer.

## What is not in git

Setup or your own work creates these on each computer:

- `engine/node_modules`, `web/node_modules` and the built UI in `web/dist`;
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
làm tất cả trên dashboard: điền chủ đề (kèm link nếu có) → Claude đề xuất 1–2 kịch bản → bạn duyệt → tự dựng và render →
bạn duyệt video hoặc góp ý sửa.

**Học từ video thành công:** trên trang **Video mẫu** của dashboard:

1. Thêm một video (dán đường dẫn hoặc chọn file). Máy sẽ đo điểm cắt, nhịp, sáng tối, âm lượng và lời đọc, rồi
   Claude xem từng cảnh.
2. Chọn một dự án để so sánh. Bảng so sánh chỉ ra chỗ nào lệch so với mẫu.
3. Claude ghi bài học vào `references/lessons.md`. Mọi video làm sau đều đọc file này.

Video mẫu lưu trong `<DataDir>\samples`.


**Dashboard trên web (Vercel + Neon):** dùng dashboard từ trình duyệt ở bất kỳ đâu, trên máy tính hoặc điện thoại.
- Vercel chạy giao diện và API nhỏ trong `web/`.
- Neon lưu trạng thái (dự án, hàng đợi, nhật ký) và cả file.
- Máy anh vẫn là nơi render và chạy Claude Code: `start-worker.bat` nhận việc từ web rồi đẩy kết quả lên.

Để vừa gói miễn phí, web chỉ giữ video của **5 dự án mới nhất** (bản mới nhất, nén 1080p) và ảnh board của 10 dự án
mới nhất. Cũ hơn thì tự xóa trên Neon; **file trên máy không bị xóa**.

Các bước (chi tiết ở mục *Web dashboard* phía trên):

1. Tạo project Neon và lấy chuỗi kết nối (`DATABASE_URL`). Đặt history retention thấp.
2. Chạy `cd web && npm run hash-password` để tạo `ADMIN_PASSWORD_HASH`. Tạo `SESSION_SECRET` ngẫu nhiên (lệnh ở trên).
3. Đặt `DATABASE_URL` trong terminal rồi chạy `cd web && npm run migrate` để tạo bảng.
4. Import repo vào Vercel, chọn Root Directory là `web`, nhập 3 biến môi trường, rồi Deploy.
5. Trên máy, đặt `DATABASE_URL` làm biến môi trường của tài khoản, rồi chạy `start-worker.bat`.
   Lần đầu worker đẩy các dự án hiện có lên.

Khóa chỉ đặt trong Vercel và trong biến môi trường của máy. Không ghi vào file trong repo, không dán vào chat.
Không chạy cùng lúc dashboard offline và worker trên một thư mục dữ liệu. Nên bật worker khi cần, không bật suốt ngày
đêm (database gói miễn phí có giới hạn giờ chạy).

## Làm video từ video tham khảo

Trong **Tạo video mới**, chọn file video (hoặc dán đường dẫn khi chạy trên máy). Máy nghe lời bằng faster-whisper, không tốn
token (cài một lần: `py -3 -m pip install faster-whisper`), rồi Claude đề xuất kịch bản để bạn duyệt. Không tích "video của
tôi / được phép" thì Claude chỉ lấy chủ đề, sự kiện và cách kể; thẻ kịch bản hiện phần trăm trùng câu chữ (chỉ đo được khi
bản gốc nói tiếng Anh).
