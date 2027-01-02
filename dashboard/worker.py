#!/usr/bin/env python3
"""Shorts Studio worker: lets the web dashboard (Vercel + Neon) use this PC.

  python dashboard/worker.py                  # run: take jobs from the web, sync results back
  python dashboard/worker.py --sync-all       # push every project, idea run and reference video once, then keep running
  python dashboard/worker.py --once           # one sync pass, then exit (actions are recorded but no job is run)

Needs DATABASE_URL in the environment (set it yourself; it is never written to a file). Everything else is dashboard/server.py: the web stores each button press
in the `actions` table, this worker replays it with server.apply_action(), the same job queue runs it (Claude Code,
build.py, analyze.py), and the worker mirrors the queue, the logs, the projects and their files back to Neon.

Files live in Neon too (table file_chunks). To fit the free 1 GB, only the newest KEEP_VIDEOS videos are kept there, as
a smaller copy; nothing is ever deleted on this PC.
"""
import argparse, hashlib, json, os, socket, subprocess, sys, threading, time, traceback
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import server as S   # noqa: E402  (same folder)

NEED = ("DATABASE_URL",)
CHUNK = 2 * 1024 * 1024
KEEP_VIDEOS = 5    # projects whose latest video is on the web
KEEP_IMAGES = 10   # projects whose board and stills are on the web (every project keeps its thumbnail)
RETRY_S = 600      # after a failed project sync, so a full database or a broken file is not re-encoded every few seconds
CTYPE = {".mp4": "video/mp4", ".jpg": "image/jpeg", ".png": "image/png", ".json": "application/json", ".md": "text/markdown; charset=utf-8"}


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


class Cloud:
    """Neon (psycopg, autocommit): state and files."""

    def __init__(self):
        try:
            import truststore; truststore.inject_into_ssl()   # company networks that inspect HTTPS (see SKILL.md)
        except Exception: pass
        import psycopg
        from psycopg.types.json import Jsonb
        self.psycopg, self.Jsonb = psycopg, Jsonb
        self.url = os.environ["DATABASE_URL"]
        self.conn = None
        self.lock = threading.RLock()

    def connection(self):
        if self.conn is None or self.conn.closed: self.conn = self.psycopg.connect(self.url, autocommit=True, connect_timeout=15)
        return self.conn

    def q(self, sql, params=(), fetch=False):
        with self.lock:
            for attempt in (1, 2):
                try:
                    with self.connection().cursor() as cur:
                        cur.execute(sql, params)
                        return cur.fetchall() if fetch else None
                except self.psycopg.OperationalError:
                    self.conn = None
                    if attempt == 2: raise
                    time.sleep(2)

    def j(self, v): return self.Jsonb(v)

    def upload(self, path, key, meta, tick=lambda: None):
        """Store a file under key. Chunks go to a temporary key first, so the web never reads half a file."""
        tmp, size, n = "tmp/" + key, 0, 0
        self.q("delete from file_chunks where key = %s", (tmp,))
        with open(path, "rb") as f:
            while data := f.read(CHUNK):
                self.q("insert into file_chunks (key, n, data) values (%s, %s, %s) on conflict (key, n) do update set data = excluded.data", (tmp, n, data))
                size += len(data); n += 1
                tick()
        ctype = CTYPE.get(Path(key).suffix.lower(), "application/octet-stream")
        with self.lock:
            conn = self.connection()
            with conn.transaction():
                conn.execute("delete from file_chunks where key = %s", (key,))
                conn.execute("update file_chunks set key = %s where key = %s", (key, tmp))
                conn.execute("""insert into files (key, size, src_size, mtime, type, updated_at) values (%s, %s, %s, %s, %s, now())
                                on conflict (key) do update set size = excluded.size, src_size = excluded.src_size, mtime = excluded.mtime,
                                type = excluded.type, updated_at = now()""", (key, size, *meta, ctype))

    def download(self, key, dst):
        count = self.q("select count(*) from file_chunks where key = %s", (key,), fetch=True)[0][0]
        if not count: raise FileNotFoundError(f"không có file {key} trên web")
        with open(dst, "wb") as f:
            for n in range(count):
                f.write(self.q("select data from file_chunks where key = %s and n = %s", (key, n), fetch=True)[0][0])

    def delete(self, key):
        self.q("delete from file_chunks where key = %s", (key,))
        self.q("delete from files where key = %s", (key,))


class Worker:
    def __init__(self, cloud):
        self.c = cloud
        self.id = os.environ.get("MRS_WORKER_ID") or socket.gethostname()
        self.pushed = {}       # job id -> last pushed JSON
        self.logged = {}       # job id -> log size pushed
        self.sigs = {}         # "p:<slug>" / "i:<id>" / "s:<name>" -> signature last synced
        self.files = {k: (s, m) for k, s, m in self.c.q("select key, src_size, mtime from files", fetch=True)}
        self.failed = {}       # "p:<slug>" -> (signature, when) of a sync that failed
        self.beat = 0

    # ------------------------------------------------------------ heartbeat
    def heartbeat(self, force=False):
        if not force and time.time() - self.beat < 10: return
        self.c.q("insert into workers (id, tools, last_seen) values (%s, %s, now()) on conflict (id) do update set tools = excluded.tools, last_seen = now()",
                 (self.id, self.c.j(S.tools())))
        self.beat = time.time()

    # ------------------------------------------------------------ actions from the web
    def actions(self):
        while True:
            rows = self.c.q("""update actions set taken_at = now(), taken_by = %s where id = (
                                 select id from actions where done_at is null and taken_at is null order by id for update skip locked limit 1)
                               returning id, path, body""", (self.id,), fetch=True)
            if not rows: return
            aid, path, body = rows[0]
            body = dict(body or {})
            parts = path.split("/")
            try:
                if parts == ["api", "samples"] and body.get("key"):   # a video uploaded from the browser: fetch it from Neon first
                    name = body.get("name", "")
                    d = S.sample_dir(name); d.mkdir(parents=True, exist_ok=True)
                    dst = d / Path(body["key"]).name
                    log(f"tải video mẫu {body['key']} về {dst}")
                    self.c.download(body["key"], dst)
                    try: self.c.delete(body["key"])
                    except Exception: pass
                    body = {"name": name, "path": str(dst), "measure": body.get("measure")}
                code, out = S.apply_action(parts, body)
            except Exception as e:
                traceback.print_exc(); code, out = 500, {"error": str(e)}
            log(f"lệnh {path} -> {code}" + (f" {out.get('error')}" if isinstance(out, dict) and out.get("error") else ""))
            self.c.q("update actions set done_at = now(), code = %s, result = %s where id = %s", (code, self.c.j(out), aid))
            slug = body.get("slug") if parts == ["api", "projects"] else parts[2] if len(parts) > 2 and parts[1] == "projects" else None
            if slug: self.sigs.pop("p:" + slug, None)
            if parts[1:2] == ["samples"] and len(parts) > 2: self.sigs.pop("s:" + parts[2], None)
            self.sync_jobs()

    # ------------------------------------------------------------ queue, logs, cancel
    def cancels(self):
        for (jid,) in self.c.q("select id from jobs where cancel and status in ('queued','running')", fetch=True):
            log(f"hủy việc {jid} theo yêu cầu từ web")
            S.cancel(jid)
            self.c.q("update jobs set cancel = false where id = %s", (jid,))

    def sync_jobs(self):
        with S.LOCK: jobs = [{k: v for k, v in j.items() if not k.startswith("_")} for j in S.JOBS[-80:]]
        for j in jobs:
            data = json.dumps(j, sort_keys=True, ensure_ascii=False)
            if self.pushed.get(j["id"]) != data:
                try: created = datetime.strptime(j.get("created") or "", "%Y-%m-%d %H:%M:%S").astimezone()
                except ValueError: created = datetime.now().astimezone()
                self.c.q("""insert into jobs (id, kind, slug, status, data, created_at, updated_at) values (%s, %s, %s, %s, %s, %s, now())
                            on conflict (id) do update set status = excluded.status, data = excluded.data, updated_at = now()""",
                         (j["id"], j["kind"], j["slug"], j["status"], self.c.j(j), created))
                if self.pushed.get(j["id"]) and j["slug"] and j["kind"] not in ("ideas", "sample"): self.sigs.pop("p:" + j["slug"], None)
                self.pushed[j["id"]] = data
                self.push_log(j, force=True)
            elif j["status"] == "running":
                self.push_log(j)

    def push_log(self, j, force=False):
        f = S.HOME / "logs" / f"{j['id']}.log"
        if not f.exists(): return
        size = f.stat().st_size
        if not force and self.logged.get(j["id"]) == size: return
        txt = f.read_text(encoding="utf-8", errors="replace")[-60000:]
        self.c.q("update jobs set log = %s where id = %s", (txt, j["id"]))
        self.logged[j["id"]] = size

    # ------------------------------------------------------------ projects, ideas, samples
    def put_file(self, base, rel, key, video=False):
        f = base / rel
        if not f.is_file(): return
        st = f.stat(); cur = (st.st_size, round(st.st_mtime, 3))
        if self.files.get(key) == cur: return
        src = self.shrink(f, key) if video else f
        try:
            log(f"tải lên web: {key} ({src.stat().st_size // 1024} KB)")
            self.c.upload(src, key, cur, tick=self.heartbeat)
        finally:
            if src != f: src.unlink(missing_ok=True)
        self.files[key] = cur

    def shrink(self, f, key):
        """A smaller 1080p copy for the web (about 25 MB a minute at most); the render on the PC stays as it is."""
        out = S.HOME / "cloud" / (key.replace("/", "_") + ".mp4")
        out.parent.mkdir(parents=True, exist_ok=True)
        log(f"nén bản web: {key}")
        p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-i", str(f), "-vf", "scale='min(1080,iw)':-2", "-c:v", "libx264", "-preset", "medium",
                              "-crf", "23", "-maxrate", "3500k", "-bufsize", "7000k", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
                              "-movflags", "+faststart", str(out)])
        while True:
            try: p.wait(timeout=5); break
            except subprocess.TimeoutExpired: self.heartbeat()
        if p.returncode:
            out.unlink(missing_ok=True)
            raise RuntimeError(f"ffmpeg không nén được {f}")
        return out

    def drop_files(self, slug, keep=()):
        """Remove this project's files from Neon, except the keys in keep. The PC is not touched."""
        prefix = f"p/{slug}/"
        for key in [k for k in self.files if k.startswith(prefix) and k not in keep]:
            log(f"xóa khỏi web: {key}")
            self.c.delete(key)
            del self.files[key]

    @staticmethod
    def signature(paths):
        h = hashlib.sha1()
        for p in paths:
            try: st = p.stat(); h.update(f"{p}:{st.st_size}:{st.st_mtime}".encode())
            except OSError: h.update(f"{p}:-".encode())
        return h.hexdigest()

    @staticmethod
    def newest(dirs):
        """Which projects keep their video and their images on the web."""
        videos, recent = [], []
        for d in dirs:
            v = (S.review(d.name)["versions"] or [None])[-1]
            if v and (d / v["file"]).is_file(): videos.append((v.get("created", ""), (d / v["file"]).stat().st_mtime, d.name))
            recent.append((d.stat().st_mtime, d.name))
        return {x[-1] for x in sorted(videos, reverse=True)[:KEEP_VIDEOS]}, {x[-1] for x in sorted(recent, reverse=True)[:KEEP_IMAGES]}

    def sync_projects(self):
        dirs = [d for d in sorted(S.videos().iterdir()) if d.is_dir() and S.re.fullmatch(r"[a-z0-9][a-z0-9-]*", d.name)]
        with_video, with_images = self.newest(dirs)
        seen = [d.name for d in dirs]
        for slug in {k.split("/")[1] for k in self.files if k.startswith("p/")} - set(seen): self.drop_files(slug)
        # projects leaving the list first: their space is free before the new video arrives
        for d in sorted(dirs, key=lambda d: (d.name in with_video, d.name)):
            has_video, has_images = d.name in with_video, d.name in with_images
            with S.LOCK: js = [(j["id"], j["status"]) for j in S.JOBS if j["slug"] == d.name]
            files = [d, d / "review.json", d / "spec.json", d / "story.json", d / "risk.json", d / "publish.json", d / "sources.md", d / "pitches.json",
                     d / "build/checks.json", d / "build/board.json", d / "stills", d / "versions", d / "stills/board.jpg"]
            sig = self.signature(files) + json.dumps([js, has_video, has_images])
            if self.sigs.get("p:" + d.name) == sig: continue
            bad = self.failed.get("p:" + d.name)
            if bad and bad[0] == sig and time.time() - bad[1] < RETRY_S: continue
            try:
                summ, det, risk = S.summary(d.name), S.detail(d.name), S.risk_items(d.name)
                last = det["versions"][-1] if det["versions"] else None
                det["versions"] = [{**last, "cloud": has_video}] if last else []   # the web lists the latest version only
                if not has_images: det["sheet"], det["stills"] = None, []
                video = last["file"] if last and has_video else None
                video_vi = (last.get("vi") or {}).get("file") if last and has_video else None   # the Vietnamese twin goes up with the English video
                images = {summ.get("thumb"), det.get("sheet"), *det.get("stills", []), *([last.get("thumb")] if last else []), *([(last.get("vi") or {}).get("thumb")] if last else [])} - {None}
                self.drop_files(d.name, {f"p/{d.name}/{rel}" for rel in images | ({video, video_vi} - {None})})
                for rel in images: self.put_file(d, rel, f"p/{d.name}/{rel}")
                if video: self.put_file(d, video, f"p/{d.name}/{video}", video=True)
                if video_vi: self.put_file(d, video_vi, f"p/{d.name}/{video_vi}", video=True)
                self.c.q("""insert into projects (slug, summary, detail, risk, sig, updated_at) values (%s, %s, %s, %s, %s, now())
                            on conflict (slug) do update set summary = excluded.summary, detail = excluded.detail, risk = excluded.risk, sig = excluded.sig, updated_at = now()""",
                         (d.name, self.c.j(summ), self.c.j(det), self.c.j(risk), sig))
                self.sigs["p:" + d.name] = sig
                self.failed.pop("p:" + d.name, None)
                log(f"đồng bộ dự án {d.name}")
            except Exception as e:
                self.failed["p:" + d.name] = (sig, time.time())
                log(f"lỗi đồng bộ {d.name}: {e}")
        if seen: self.c.q("delete from projects where not (slug = any(%s))", (seen,))
        else: self.c.q("delete from projects")

    def sync_ideas(self):
        for r in S.ideas_runs():
            sig = json.dumps(r, sort_keys=True, ensure_ascii=False)
            if self.sigs.get("i:" + r["id"]) == sig: continue
            ideas = S.load_ideas(r["id"]) if (S.ideas_dir() / r["id"] / "ideas.json").exists() else []
            t = S.rjson(S.ideas_dir() / r["id"] / "trends.json", {}) or {}
            self.c.q("""insert into ideas_runs (id, run, ideas, trend_errors, updated_at) values (%s, %s, %s, %s, now())
                        on conflict (id) do update set run = excluded.run, ideas = excluded.ideas, trend_errors = excluded.trend_errors, updated_at = now()""",
                     (r["id"], self.c.j(r), self.c.j(ideas), self.c.j(t.get("errors", []))))
            self.sigs["i:" + r["id"]] = sig

    def sync_samples(self):
        root = S.samples_root()
        rows = S.samples_list()
        comps = sorted(S.videos().glob("*/build/compare.json"))
        for row in rows:
            d = root / row["name"]
            sig = self.signature([d / "profile.json", d / "profile.md", d / "sheet.jpg", *comps])
            if self.sigs.get("s:" + row["name"]) == sig: continue
            try:
                det = S.sample_detail(row["name"]); det["dir"] = row["name"]   # no local paths on the web
                for f in ("sheet.jpg", "profile.md", "profile.json"): self.put_file(d, f, f"s/{row['name']}/{f}")
                self.c.q("""insert into samples (name, row, detail, updated_at) values (%s, %s, %s, now())
                            on conflict (name) do update set row = excluded.row, detail = excluded.detail, updated_at = now()""",
                         (row["name"], self.c.j(row), self.c.j(det)))
                self.sigs["s:" + row["name"]] = sig
                log(f"đồng bộ video mẫu {row['name']}")
            except Exception as e:
                log(f"lỗi đồng bộ video mẫu {row['name']}: {e}")

    # ------------------------------------------------------------ loop
    def tick(self, n):
        self.heartbeat()
        self.actions()
        self.cancels()
        self.sync_jobs()
        if n % 3 == 0:
            self.sync_projects(); self.sync_ideas()
        if n % 5 == 0:
            self.sync_samples()

    def run(self, once=False):
        n = 0
        while True:
            try: self.tick(n)
            except Exception as e:
                log(f"lỗi: {e} (thử lại sau 5 s)"); time.sleep(5)
            if once: return
            n += 1
            time.sleep(2)


def watch_code():
    """A worker that keeps running old code silently ignores new dashboard features (it once wrote English videos for a Vietnamese voice pick).
    When server.py or worker.py changes on disk, exit with code 75 once no job is queued or running: start-worker.bat/.sh start it again."""
    files = [HERE / "server.py", HERE / "worker.py"]
    base = {f: f.stat().st_mtime for f in files}
    while True:
        time.sleep(20)
        try:
            if any(f.stat().st_mtime != base[f] for f in files) and not any(j.get("status") in ("running", "queued") for j in list(S.JOBS)):
                log("Mã nguồn dashboard đã đổi: worker khởi động lại để dùng bản mới"); os._exit(75)
        except OSError: pass


def main():
    for stream in (sys.stdout, sys.stderr):
        try: stream.reconfigure(errors="replace", encoding="utf-8")
        except (AttributeError, ValueError): pass
    ap = argparse.ArgumentParser(description="Shorts Studio worker for the web dashboard")
    ap.add_argument("--home"); ap.add_argument("--sync-all", action="store_true"); ap.add_argument("--once", action="store_true")
    a = ap.parse_args()
    miss = [k for k in NEED if not os.environ.get(k)]
    if miss:
        print("Thiếu biến môi trường: " + ", ".join(miss) + "\nĐặt chúng trong terminal (không ghi vào file), xem README mục 'Dashboard web'."); sys.exit(2)
    if a.home: S.HOME = Path(a.home).expanduser()
    S.HOME.mkdir(parents=True, exist_ok=True); S.videos()
    for j in S.rjson(S.HOME / "jobs.json", []) or []:   # same restart rule as server.py
        if j.get("status") in ("running", "queued"): j["status"] = "failed"; j["note"] = "dừng do tắt worker"
        S.JOBS.append(j)
    try:
        with socket.create_connection(("127.0.0.1", 8765), timeout=0.5):
            print("Chú ý: dashboard offline (server.py, cổng 8765) đang chạy. Tắt nó khi dùng worker, để hai hàng đợi không cùng chạy việc trên một dự án.")
    except OSError: pass
    c = Cloud()
    w = Worker(c)
    if a.sync_all:   # upload every file again, even those the files table says are there
        w.files.clear()
    w.heartbeat(force=True)
    log(f"Worker {w.id} đã kết nối Neon (dữ liệu: {S.HOME}, video mẫu: {S.samples_root()})")
    if a.once:
        w.tick(0); w.sync_projects(); w.sync_ideas(); w.sync_samples(); return
    threading.Thread(target=S.worker, daemon=True).start()   # the dashboard's own job runner
    threading.Thread(target=watch_code, daemon=True).start()
    w.run()


if __name__ == "__main__":
    main()
