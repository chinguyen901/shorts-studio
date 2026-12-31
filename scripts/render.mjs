// Render a project's shots to video files (or test stills) with headless Chrome.
//   node render.mjs <projectDir> stills 1.0,4.2,8.5     -> <project>/stills/*.jpg
//   node render.mjs <projectDir> shots [shotId]          -> <project>/build/shots/<id>.mp4 (+ build/camera.json)
//   node render.mjs <projectDir> board                   -> <project>/stills/board.jpg + stills/board_checks.txt
//   node render.mjs <projectDir> camera                  -> <project>/build/camera.json only (for scripts/checks.py)
// Env: CHROME=/path/to/chrome (optional), SOFTWARE_GL=1 to force CPU rendering.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const here = path.dirname(fileURLToPath(import.meta.url));
const engineDir = path.resolve(here, '../engine');
const require = createRequire(path.join(engineDir, 'package.json'));
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }

const [projArg, mode = 'shots', arg] = process.argv.slice(2);
const proj = path.resolve(projArg);
const spec = JSON.parse(fs.readFileSync(path.join(proj, 'spec.json'), 'utf8'));
const [W, H] = spec.size || [1080, 1920];
const FPS = spec.fps || 30;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json' };
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  let f = null;
  if (u.startsWith('/engine/')) f = path.join(engineDir, u.slice(8));
  else if (u.startsWith('/project/')) f = path.join(proj, u.slice(9));
  if (!f || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const port = server.address().port;

const args = ['--no-sandbox', '--ignore-gpu-blocklist'];
if (process.env.SOFTWARE_GL) args.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader');
else args.push('--use-gl=angle', '--enable-gpu');
const exe = process.env.CHROME || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const browser = await chromium.launch({ executablePath: exe, args });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('console', m => { const t = m.text(); if ((m.type() === 'error' || m.type() === 'warning') && !t.includes('GL Driver') && !t.includes('404')) console.log('[page]', t); });
page.on('pageerror', e => console.log('[pageerror]', e.message));
const timing = fs.existsSync(path.join(proj, 'build/timing.json')) ? '&timing=/project/build/timing.json' : '';
const custom = fs.existsSync(path.join(proj, 'custom.js')) ? '&custom=/project/custom.js' : '';
await page.goto(`http://127.0.0.1:${port}/engine/index.html?spec=/project/spec.json${timing}${custom}`);
await page.waitForFunction(() => window.READY === true || window.__ERR, null, { timeout: 300000 });

const grab = async (t) => Buffer.from((await page.evaluate((t) => window.grab(t), t)).split(',')[1], 'base64');
const shots = await page.evaluate(() => window.SHOTS);

// the camera of every frame (no drawing): scripts/checks.py measures speed, acceleration and jerk from it
async function writeCamera() {
  const end = shots[shots.length - 1].t1, n = Math.round(end * FPS), frames = [];
  for (let f = 0; f < n; f++) frames.push(await page.evaluate((t) => window.camAt(t), f / FPS));
  fs.mkdirSync(path.join(proj, 'build'), { recursive: true });
  fs.writeFileSync(path.join(proj, 'build/camera.json'), JSON.stringify({ fps: FPS, shots, frames }));
  console.log(`camera: ${n} frames -> build/camera.json`);
}

// framing problems of one audit (see window.audit in engine/src/main.js)
function issues(a) {
  const out = [], seen = a.actors.filter(x => x.inView && !x.back);   // the over-the-shoulder foreground figure is meant to be cut
  if (!seen.length && !['detail', 'pov'].includes(a.size)) out.push(['-', 'no-person']);   // first person shows only hands
  for (const x of seen) {
    if (x.cut && a.size !== 'detail') out.push([x.who, 'head-cut']);   // a detail shot crops people on purpose
    if (x.y > 0.64 && x.y < 0.77) out.push([x.who, 'in-band']);
    if (x.hidden) out.push([x.who, 'hidden']);
    else if (x.bodyHidden && !['detail', 'pov'].includes(a.size)) out.push([x.who, 'body-hidden']);
  }
  // an empty set reads cheap; a close-up is mostly face, so it needs less around it
  if (a.objects != null && !['detail', 'pov'].includes(a.size) && a.objects < (a.size === 'close' ? 3 : 5)) out.push(['-', 'sparse']);
  if (seen.length && !['wide', 'detail', 'pov'].includes(a.size) && Math.max(...seen.map(x => x.size)) < 0.06) out.push(['-', 'tiny']);
  return out;
}

// shot size as seen: from the biggest visible head (head height / frame height), or the framing kind when declared
function seenSize(a, declared) {
  if (['detail', 'pov', 'ots'].includes(declared)) return declared;
  const hs = a.actors.filter(x => x.inView && !x.back).map(x => x.size);
  if (!hs.length) return 'wide';
  const m = Math.max(...hs);
  return m >= 0.27 ? 'close' : m >= 0.16 ? 'medium' : m >= 0.1 ? 'full' : 'wide';
}

if (mode === 'board') {
  // In City nights are meant to be dim (mystery, horror); everything else keeps the bright house standard
  const DARK = spec.series === 'in-city' && ['mystery', 'horror'].includes(spec.genre) ? 0.12 : 0.2;
  const lines = [], items = [], info = [];
  for (const s of shots) {
    const d = s.t1 - s.t0, found = new Map();
    let mid = null;
    for (const k of [0.2, 0.6, 0.9]) {
      const t = +(s.t0 + d * k).toFixed(2), a = await page.evaluate((t) => window.audit(t), t);
      if (k === 0.6) mid = a;
      for (const [who, what] of issues(a)) if (!found.has(who + what)) found.set(who + what, `shot ${s.id} t ${t.toFixed(2)} ${who} ${what}`);
    }
    const L = await page.evaluate((t) => window.lumaAt(t), +(s.t0 + d * 0.6).toFixed(2));
    if (L.mean < DARK) found.set('-dark', `shot ${s.id} t ${(s.t0 + d * 0.6).toFixed(2)} - dark`);        // too dark to read on a phone
    else if (L.spread < 0.11) found.set('-flat', `shot ${s.id} t ${(s.t0 + d * 0.6).toFixed(2)} - flat`); // no contrast: muddy
    info.push({ luma: L.mean, spread: L.spread, objects: mid.objects, id: s.id, t0: s.t0, t1: s.t1, world: s.world, angle: s.angle, declared: s.size, size: seenSize(mid, s.size),
                people: mid.actors.filter(x => x.inView && !x.back).length });
    lines.push(...found.values());
    items.push({ t: +(s.t0 + d * 0.6).toFixed(2), label: `${s.id} ${(s.t0).toFixed(1)}s${s.size ? ' ' + s.size : ''}`, bad: found.size > 0 });
  }
  const out = path.join(proj, 'stills'); fs.mkdirSync(out, { recursive: true });
  const jpg = await page.evaluate((it) => window.board(it), items);
  fs.writeFileSync(path.join(out, 'board.jpg'), Buffer.from(jpg.split(',')[1], 'base64'));
  const txt = (lines.length ? `framing: ${lines.length} issue(s)\n` + lines.join('\n') : 'framing: clean') + '\n';
  fs.writeFileSync(path.join(out, 'board_checks.txt'), txt);
  fs.writeFileSync(path.join(proj, 'build/board.json'), JSON.stringify({ shots: info }, null, 0));
  console.log(txt.trim()); console.log('board:', path.join(out, 'board.jpg'));
} else if (mode === 'camera') {
  await writeCamera();
} else if (mode === 'stills') {
  const out = path.join(proj, 'stills'); fs.mkdirSync(out, { recursive: true });
  const times = arg ? arg.split(',').map(Number) : shots.map(s => +(s.t0 + (s.t1 - s.t0) * 0.6).toFixed(2));
  for (const t of times) { const t0 = Date.now(); fs.writeFileSync(path.join(out, `t${t.toFixed(2).padStart(6, '0')}.jpg`), await grab(t)); console.log('still', t, Date.now() - t0, 'ms'); }
} else {
  const out = path.join(proj, 'build/shots'); fs.mkdirSync(out, { recursive: true });
  // progress lines for the dashboard: "progress <done>/<total>"
  const todo = shots.filter(s => !arg || arg === s.id), total = todo.reduce((n, s) => n + Math.round(s.t1 * FPS) - Math.round(s.t0 * FPS), 0); let done = 0;
  console.log(`progress 0/${total}`);
  for (const s of shots) {
    if (arg && arg !== s.id) continue;
    const f0 = Math.round(s.t0 * FPS), f1 = Math.round(s.t1 * FPS);
    const tmp = path.join(out, `${s.id}.part.mp4`);
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-f', 'mp4', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
    // a missing or failing ffmpeg must stop the build: otherwise an old clip of this shot would be used unnoticed
    let failed = null; ff.on('error', (e) => { failed = e; }); ff.stdin.on('error', (e) => { failed ||= e; });
    const closed = new Promise(r => ff.on('close', r));
    const t0 = Date.now();
    for (let f = f0; f < f1 && !failed; f++) { const buf = await grab(f / FPS); if (!ff.stdin.write(buf)) await Promise.race([new Promise(r => ff.stdin.once('drain', r)), closed]); if (++done % 10 === 0) console.log(`progress ${done}/${total}`); }
    ff.stdin.end();
    const code = await closed;
    if (code === 0) fs.renameSync(tmp, path.join(out, `${s.id}.mp4`));
    console.log(`shot ${s.id}: ${f1 - f0} frames in ${((Date.now() - t0) / 1000).toFixed(1)}s (exit ${code})`);
    if (failed || code !== 0) { console.error(`ffmpeg failed on shot ${s.id}: ${failed ? failed.message : 'exit ' + code}. Is ffmpeg on PATH?`); await browser.close(); server.close(); process.exit(1); }
  }
  fs.writeFileSync(path.join(proj, 'build/shots.json'), JSON.stringify(shots, null, 1));
  if (!arg) await writeCamera();
}
await browser.close(); server.close();
