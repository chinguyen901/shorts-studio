import * as THREE from 'three';
import { buildSky, aimSun } from './core/sky.js';
import { addFx } from './core/fx.js';
import { makePost, makeTransition } from './core/post.js';
import { ASSETS, loadManifest, preload, hdriEnv } from './core/assets.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { THEMES } from './themes/outdoor.js';
import './themes/interior.js';
import './themes/more.js';
import { makeProp, PROPS, registerProp } from './props/index.js';
import './props/text.js';
import './props/car.js';
import './props/food.js';
import { setReal, applyPbr } from './core/textures.js';
import { Actor, ACTIONS, POSES, EXPR, setCharacterStyle, setMotion } from './chars/rig.js';
import { makeViewHands } from './chars/viewhands.js';
import { setVolume } from './chars/face.js';
import { setArt } from './chars/art2.js';

// ---------- load spec + timing ----------
const q = new URLSearchParams(location.search);
const spec = await (await fetch(q.get('spec'))).json();
setCharacterStyle(spec.characters);
setMotion(spec.motion);
setArt(spec.art);
setVolume(spec.volume);   // "volume": false = the earlier flat drawing   // "characters": "chibi" = big heads and thick limbs for everybody
const timing = q.get('timing') ? await (await fetch(q.get('timing'))).json() : null;
// the set library (engine/library, plus sets saved from earlier videos): load only what this spec uses
{
  const used = new Set(Object.values(spec.worlds || {}).map(w => w.theme));
  for (const dir of ['/engine/library/', '/engine/library/saved/']) {
    const list = await fetch(dir + 'index.json').then(r => r.ok ? r.json() : []).catch(() => []);
    for (const item of list) if (Object.keys(item.themes || {}).some(n => used.has(n))) {
      try { const mod = await import(dir + item.file); await mod.default?.({ THREE, THEMES, PROPS, registerProp, ACTIONS, POSES, EXPR }); } catch (e) { console.warn('library', item.file, e.message); }
    }
  }
}
if (q.get('custom')) { try { const mod = await import(q.get('custom')); await mod.default?.({ THREE, THEMES, PROPS, registerProp, ACTIONS, POSES, EXPR }); } catch (e) { console.warn('custom.js', e.message); } }
const [W, H] = spec.size || [1080, 1920];

await loadManifest();
await preload(spec, Object.values(spec.worlds || {}).flatMap(w => { const m = THEMES[w.theme]?.models; return typeof m === 'function' ? m(w) : (m || []); })); window.__ASSET_IMG = ASSETS.images;
await document.fonts.load('100px "Archivo Black", "Be Vietnam Pro"');
await document.fonts.load('40px "Inter"');

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(50, W / H, 0.05, 2000);
const Q = spec.quality || {};
const post = Q.post === false ? null : makePost(renderer, W, H, { ao: Q.ao, bloom: Q.bloom, msaa: Q.msaa });
const pmrem = new THREE.PMREMGenerator(renderer);

// ---------- shot timing ----------
// timing.shots = {A: t0, B: t0, ...} from the voice track; fall back to spec "dur"
const shots = spec.shots.map(s => ({ ...s }));
let tAcc = 0;
shots.forEach((s, i) => {
  s.t0 = timing?.shots?.[s.id] ?? s.t0 ?? tAcc;
  tAcc = s.t0 + (s.dur || 2.5);
});
shots.forEach((s, i) => { s.t1 = i + 1 < shots.length ? shots[i + 1].t0 : (timing?.duration ?? s.t0 + (s.dur || 2.5)) + (spec.tail ?? 1.0); });

// ---------- worlds ----------
const worlds = {};
function getWorld(id) {
  if (worlds[id]) return worlds[id];
  const def = spec.worlds[id];
  if (!def) throw new Error('unknown world ' + id);
  const scene = new THREE.Scene();
  const theme = THEMES[def.theme];
  if (!theme) throw new Error('unknown theme ' + def.theme);
  const isIndoor = def.theme === 'interior' || !!(typeof theme.indoor === 'function' ? theme.indoor(def) : theme.indoor);   // library sets mark themselves indoor (some only at night)
  // a set may bring its own sky and grade (theme.sky, theme.grade: a value or a function of the world); the spec wins
  const own = (v) => (typeof v === 'function' ? v(def) : v);
  const skyName = def.sky || own(theme.sky) || 'golden';
  const sky = isIndoor ? null : buildSky(scene, skyName);
  setReal(def.real);                       // real photo surfaces unless the world says "real": false
  const built = theme(scene, def) || {};
  // image-based light from the sky (or a soft studio room indoors): realistic fill + reflections
  const hdriName = def.hdri ?? ASSETS.manifest?.sky_hdri?.[skyName];
  const henv = sky && def.hdri !== false && hdriName ? hdriEnv(pmrem, hdriName) : null;
  scene.userData.equirect = henv ? ASSETS.hdri[hdriName] : null; scene.userData.skyPreset = sky?.preset || null;
  if (henv) { scene.environment = henv; scene.environmentIntensity = def.ibl ?? 0.75; sky.hemi.intensity *= 0.45; if (def.hdriBackground) { scene.background = ASSETS.hdri[hdriName]; sky.dome.visible = false; } }
  else if (sky) { const es = new THREE.Scene(); es.add(sky.dome.clone()); scene.environment = pmrem.fromScene(es, 0.03).texture; scene.environmentIntensity = def.ibl ?? 0.9; sky.hemi.intensity *= 0.7; }
  else { scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = def.ibl ?? 0.35; }
  const w = { id, def, scene, sky, grade: own(theme.grade), anchors: built.anchors || {}, updates: [], indoor: isIndoor, exposure: def.exposure ?? built.exposure ?? sky?.preset.exposure ?? 1.1 };
  if (built.update) w.updates.push(built.update);
  // how strongly scene lights shade the cut-out characters (indoor lamps are much hotter than the sky rig)
  scene.userData.charLight = def.charLight ?? built.charLight ?? (isIndoor ? 0.25 : 1); scene.userData.charFlat = def.charFlat ?? built.charFlat ?? (isIndoor ? 0.85 : 1);
  for (const pa of built.actors || []) { const act = new Actor(pa.look, pa.a, pa.height || 2.5, pa.res ?? 0.4); scene.add(act.mesh); (w.worldActors ||= []).push(act); }
  w.worldProps = (def.props || []).map(p => placeProp(w, p, null));
  applyPbr(scene);
  const fxCtx = { sky };
  if (def.weather) w.updates.push(addFx(scene, [{ type: 'weather', kind: def.weather, at: [0, 0, 0], radius: 40 }], fxCtx));
  if (def.fx) w.updates.push(addFx(scene, def.fx.map(f => ({ ...f, at: resolve(w, f.at) })), fxCtx));
  return (worlds[id] = w);
}

// "@anchor" or "@anchor:dx,dy,dz" or [x,z] or [x,y,z]
function resolve(w, at, dflt = [0, 0, 0]) {
  if (at == null) return dflt;
  if (typeof at === 'string' && !at.startsWith('@')) at = '@' + at; // bare anchor names work too
  if (typeof at === 'string' && at.startsWith('@')) {
    const [name, off] = at.slice(1).split(':');
    const a = w.anchors[name]; if (!a) { console.warn('unknown anchor', name); return dflt; }
    const o = off ? off.split(',').map(Number) : [0, 0, 0];
    return [a[0] + (o[0] || 0), a[1] + (o[1] || 0), a[2] + (o[2] || 0)];
  }
  if (at.length === 2) return [at[0], 0, at[1]];
  return at;
}

const ease = { linear: x => x, inout: x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, out: x => 1 - Math.pow(1 - x, 3), in: x => x * x * x, drift: x => 0.15 * x + 0.85 * (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2) };

// keyframes: [{t, at, rot, scale}] — t relative to shot start (seconds)
function keyed(keys, t, w) {
  if (!keys?.length) return null;
  let a = keys[0], b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) if (t >= keys[i].t && t <= keys[i + 1].t) { a = keys[i]; b = keys[i + 1]; break; }
  if (t <= keys[0].t) b = a = keys[0]; if (t >= keys[keys.length - 1].t) a = b = keys[keys.length - 1];
  const u = a === b ? 0 : (ease[b.ease || 'inout'])((t - a.t) / (b.t - a.t));
  const L = (p, q) => p == null ? null : (Array.isArray(p) ? p.map((v, i) => v + ((q ?? p)[i] - v) * u) : p + ((q ?? p) - p) * u);
  return { at: L(a.at && resolve(w, a.at), b.at && resolve(w, b.at)), rot: L(a.rot, b.rot), scale: L(a.scale, b.scale) };
}

// ink outline (inverted hull, like animation-engine's k=3 shell): quality.outlines: true or prop "outline": true
function outlineMaterial(width) {
  const mat = new THREE.MeshBasicMaterial({ color: 0x24152b, side: THREE.BackSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOutline = { value: width };
    sh.vertexShader = 'uniform float uOutline;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += normalize(normal) * uOutline;');
  };
  mat.customProgramCacheKey = () => 'ink-outline';
  return mat;
}
function addOutline(obj, width) {
  const meshes = []; obj.traverse(m => { if (m.isMesh && !m.isSkinnedMesh && !m.isInstancedMesh && !(m.material && (m.material.transparent || m.material.alphaTest > 0))) meshes.push(m); });
  for (const m of meshes) {
    const sx = m.getWorldScale(new THREE.Vector3()).x || 1;
    const o = new THREE.Mesh(m.geometry, outlineMaterial(width / sx)); o.castShadow = false; o.receiveShadow = false; o.userData.outline = true; m.add(o);
  }
}

function placeProp(w, p, shot) {
  const obj = makeProp(p.type, p);
  const pos = resolve(w, p.at); obj.position.set(...pos);
  obj.rotation.y = THREE.MathUtils.degToRad(p.rot || 0);
  if (p.scale != null) Array.isArray(p.scale) ? obj.scale.set(...p.scale) : obj.scale.setScalar(p.scale);
  if (p.outline ?? Q.outlines) addOutline(obj, p.outlineWidth ?? Q.outlineWidth ?? 0.04);
  obj.userData.prop = true; w.scene.add(obj);
  const rec = { obj, p, shot };
  if (shot) shot._props.push(rec);
  // a character sitting in a vehicle: "driver": "castName" (or a look object)
  if (p.driver) {
    const look = typeof p.driver === 'string' ? (spec.cast?.[p.driver] || {}) : p.driver;
    const act = new Actor({ ...look }, { at: [0, 0, 0], expr: p.driverExpr || 'neutral', actions: p.driverActions || [{ t: 0, do: 'drive', expr: p.driverExpr }], talk: p.driverTalk, seed: 11 }, p.driverHeight || 1.12, p.driverRes || 1);
    act.seated = true;   // behind a car door on purpose: the checks do not call it hidden
    w.scene.add(act.mesh); rec.driver = act; rec.seat = new THREE.Vector3(...(p.seat || (obj.userData.seat ? obj.userData.seat.toArray() : [-0.12, 0.6, -0.42])));
    (shot ? shot._actors : (w.worldActors ||= [])).push(act);
  }
  return rec;
}
function applyKeys(rec, tl, w) {
  const k = keyed(rec.p.keys, tl, w); if (!k) return;
  if (k.at) { rec.obj.position.set(...k.at); const st = resolve(w, rec.p.keys[0].at || rec.p.at); const dd = Math.hypot(k.at[0] - st[0], k.at[2] - st[2]); (rec.obj.userData.wheels || []).forEach(wh => wh.rotation.x = dd / 0.34); }
  if (k.rot != null) rec.obj.rotation.y = THREE.MathUtils.degToRad(k.rot);
  if (k.scale != null) Array.isArray(k.scale) ? rec.obj.scale.set(...k.scale) : rec.obj.scale.setScalar(k.scale);
}

// ---------- prepare every shot ----------
for (const s of shots) {
  const w = getWorld(s.world);
  s._w = w; s._props = []; s._actors = [];
  (s.props || []).forEach(p => placeProp(w, p, s));
  for (const a of s.actors || []) {
    const look = typeof a.who === 'string' ? (spec.cast?.[a.who] || {}) : (a.who || {});
    const act = new Actor({ ...look, ...(a.look || {}) }, a, a.height || 2.6, 1);
    act.who = typeof a.who === 'string' ? a.who : 'actor';
    w.scene.add(act.mesh); s._actors.push(act);
  }
  for (const x of s._actors) x.others = Object.fromEntries(s._actors.map(y => [y.who, y]));
  for (const c of s.crowds || []) {
    const r = mulberry(c.seed || 5), looks = c.looks || Object.values(spec.cast || {});
    const center = resolve(w, c.at);
    for (let i = 0; i < (c.count || 12); i++) {
      const look = { ...(looks[Math.floor(r() * looks.length)] || {}) };
      if (c.vary !== false) { look.hairColor = ['#6b4226', '#2b2420', '#c9a24a', '#8a3a22', '#9a9a9a'][Math.floor(r() * 5)]; if (!look.hat || look.hat === 'none') look.hair = ['short', 'messy', 'long', 'bun', 'curly', 'bald'][Math.floor(r() * 6)]; }
      const pick = (arr, d) => (arr || [d])[Math.floor(r() * (arr || [d]).length)];
      const ang = r() * Math.PI * 2, rad = Math.sqrt(r()) * (c.radius || 5);
      const at = [center[0] + Math.cos(ang) * rad * (c.spreadX || 1), center[1], center[2] + Math.sin(ang) * rad * (c.spreadZ || 1)];
      const a = { at, expr: pick(c.exprs, 'neutral'), pose: pick(c.poses, 'stand'), do: pick(c.actions, 'idle'), seed: Math.floor(r() * 1000), changes: c.changes };
      const act = new Actor(look, a, (c.height || 2.5) * (0.9 + r() * 0.2), 0.5);
      act.extra = true; w.scene.add(act.mesh); s._actors.push(act);
    }
  }
  if (s.hands) { s._hands = makeViewHands(s.hands, spec.cast?.[s.hands.who || 'hero'] || {}); w.scene.add(s._hands); }
  s._fx = addFx(w.scene, (s.fx || []).map(f => ({ ...f, at: resolve(w, f.at), time: (f.time ?? 0) + s.t0, start: f.start != null ? f.start + s.t0 : undefined, end: f.end != null ? f.end + s.t0 : undefined })), { sky: w.sky });
}
// ---------- automatic framing (idea from the 3D-cutout kit's frameShot) ----------
// "camera": {"frame": {"who": ["g1"], "size": "close|medium|full|wide", "angle": "eye|low|high|top", "yaw": 0.3,
//            "x": 0.5, "headAt": 0.42, "move": "push|pull|arc|drift|hold", "fov": 50}}
// Places the camera so the heads fill the frame at the chosen size, backs off until every head (and hat) fits, and
// moves on the "beat" ease: settled first ~0.45 s, one eased move, then a slow drift. Other camera keys still apply.
const SIZE = { close: 0.36, medium: 0.22, full: 0.14, wide: 0.08 };
// Special kinds (frame.kind or size "detail"), see references/spec.md:
//   detail: close on a thing   {"size": "detail", "prop": "<prop id>" | "on": [x,y,z] | "hand": "<cast>", "angle", "yaw"}
//   pov:    a character's eyes {"kind": "pov", "from": "<cast>", "at": "<cast>" | "prop" | "on"}
//   ots:    over the shoulder  {"kind": "ots", "from": "<cast>" (foreground, seen from behind), "at": "<cast>", "side": 1|-1}
// Any frame may add "roll" (degrees, a tilted camera) and "foreground": {prop spec} (placed between camera and subject).
const V3 = (a) => new THREE.Vector3(...a);
function actorOf(s, who) { return s._actors.find(x => !x.extra && x.who === [].concat(who)[0]); }
function headOf(x, res, t = 0) { const p = x.track(t, res).pos, h = x.h * (x.a.scale || 1); return { c: new THREE.Vector3(p[0], p[1] + h * x.headY, p[2]), r: h * x.headR, h }; }
function targetOf(s, f, res, key) {
  const k = f[key];
  if (key !== 'hand' && typeof k === 'string') {   // a prop id first, then a cast id
    const r = s._props.find(q => q.p.id === k);
    if (r) { r.obj.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(r.obj); if (!b.isEmpty()) { const z = b.getSize(new THREE.Vector3()); return { c: b.getCenter(new THREE.Vector3()), r: Math.max(0.1, Math.max(z.x, z.y, z.z) / 2) }; } }
    const x = actorOf(s, k); if (x) return headOf(x, res);
  }
  if (key === 'hand' && k) { const x = actorOf(s, k); if (x) { const H = headOf(x, res); return { c: H.c.clone().setY(H.c.y - H.h * 0.33), r: H.h * 0.13 }; } }
  if (Array.isArray(f.on)) return { c: V3(res(f.on)), r: f.r ?? 0.25 };
  return null;
}
function frameSpecial(s) {
  const c = s.camera, f = c.frame, w = s._w, res = (p) => resolve(w, p);
  const kind = f.kind || 'detail', aspect = W / H;
  s._angle = typeof f.angle === 'string' ? f.angle : kind === 'detail' ? 'high' : kind;   // for the variety check
  let A, B, fov;
  if (kind === 'detail') {
    const T = targetOf(s, f, res, f.prop ? 'prop' : f.hand ? 'hand' : 'on') || (f.who && targetOf(s, { at: f.who }, res, 'at'));
    if (!T) { console.warn('frame detail: nothing to look at in shot ' + s.id); return; }
    fov = f.fov ?? 40; const tv = Math.tan(THREE.MathUtils.degToRad(fov) / 2);
    const el = typeof f.angle === 'number' ? f.angle : ({ eye: 0.05, low: -0.25, high: 0.45, top: 1.2 }[f.angle || 'high'] ?? 0.45), yaw = f.yaw ?? 0;
    const d = T.r / (tv * (f.fill ?? 0.5)), dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
    const p = (k) => ({ pos: T.c.clone().addScaledVector(dir, d * k), look: T.c.clone() });
    A = f.move === 'hold' ? p(1) : f.move === 'pull' ? p(1) : p(1.18); B = f.move === 'pull' ? p(1.2) : p(1);
    s._size = 'detail';
  } else {
    const V = actorOf(s, f.from); const T = targetOf(s, f, res, 'at');
    if (!V || !T) { console.warn(`frame ${kind}: needs "from" (cast) and "at" in shot ${s.id}`); return; }
    const E = headOf(V, res), dir = T.c.clone().sub(E.c); dir.y = 0; const dist = dir.length(); dir.normalize();
    const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    if (kind === 'pov') {   // from the viewer's eyes, a step in front of its own card
      const eye = E.c.clone().addScaledVector(dir, 0.3), look = T.c.clone(), dd = Math.max(0.3, eye.distanceTo(look) - 0.25);
      fov = f.fov ?? THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(T.r / (dd * 0.4))), 55, 80);   // wide enough that the face fits
      A = { pos: eye.clone().addScaledVector(dir, -0.05), look: look.clone().addScaledVector(right, 0.05 * dist) };
      B = { pos: eye.clone().addScaledVector(dir, Math.min(0.25, dist * 0.08)), look };
      s._size = 'pov';
    } else {                // ots: behind and beside the viewer's head, the viewer drawn from behind
      fov = f.fov ?? 45; const side = f.side ?? 1;
      // far enough behind that the shoulder/head fills about a third of the frame, the other person in the open two thirds
      const base = E.c.clone().addScaledVector(dir, -(f.back ?? 1.0) * E.h * 0.8 * (V.headR * 1024 / 150) ** 2).addScaledVector(right, side * E.h * 0.34).add(new THREE.Vector3(0, E.h * 0.06, 0));
      const look = T.c.clone().addScaledVector(right, side * 0.12 * dist);
      A = { pos: base.clone().addScaledVector(dir, -0.15), look }; B = { pos: base, look };
      V.back = true; s._size = 'ots';
    }
  }
  const { frame, ...rest } = c;
  s.camera = { ...rest, from: A.pos.toArray(), to: B.pos.toArray(), look_from: A.look.toArray(), look_to: B.look.toArray(), fov, ease: c.ease || 'beat', roll: f.roll ?? c.roll };
  addForeground(s, f);
}
// "foreground": {"type": "plant", ...}: a prop placed a third of the way from the camera to the subject, low and to one side
function addForeground(s, f) {
  if (!f.foreground) return;
  const c = s.camera, P = V3(c.from), L = V3(c.look_from), fwd = L.clone().sub(P), d = fwd.length(); fwd.normalize();
  const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize(), side = f.foreground.side ?? -1;
  const at = P.clone().addScaledVector(fwd, d * (f.foreground.depth ?? 0.3)).addScaledVector(right, side * d * 0.16); at.y = s._w.groundY ?? 0;
  placeProp(s._w, { ...f.foreground, at: at.toArray() }, s);
}
let FRAMED = 0;
function frameCamera(s) {
  const c = s.camera, f = c.frame, w = s._w, dur = s.t1 - s.t0, res = (p) => resolve(w, p);
  if (f.kind || f.size === 'detail') return frameSpecial(s);
  const who = f.who ? [].concat(f.who) : null;
  const acts = s._actors.filter(x => !x.extra && (!who || who.includes(x.who)));
  const heads = [];
  for (const x of acts) for (const tt of s._frameT != null ? [s._frameT] : [0, dur * 0.5, dur]) { const p = x.track(tt, res).pos, h = x.h * (x.a.scale || 1); heads.push({ c: new THREE.Vector3(p[0], p[1] + h * x.headY, p[2]), r: h * x.headR }); }
  if (!heads.length) { console.warn('frame: no actors to frame in shot ' + s.id); return; }
  const C = heads.reduce((a, h) => a.add(h.c), new THREE.Vector3()).multiplyScalar(1 / heads.length);
  const r = Math.max(...heads.map(h => h.r)), size = SIZE[f.size] || SIZE.medium;
  const fov = f.fov ?? c.fov ?? (f.size === 'wide' ? 55 : 50), tv = Math.tan(THREE.MathUtils.degToRad(fov) / 2), aspect = W / H;
  const el = typeof f.angle === 'number' ? f.angle : ({ eye: 0.04, low: -0.3, high: 0.6, top: 1.05 }[f.angle || 'eye'] ?? 0.04);
  // rule of thirds by default for one person in a close/medium shot, alternating sides from one framed shot to the next
  const thirds = acts.length === 1 && ['close', 'medium', undefined].includes(f.size) ? (FRAMED++ % 2 ? 0.62 : 0.38) : 0.5;
  const yaw0 = f.yaw ?? 0, headAt = f.headAt ?? 0.42, xAt = f.x ?? thirds;
  const cam = new THREE.PerspectiveCamera(fov, aspect, 0.05, 2000);
  const pose = (d, yaw) => {
    const pos = C.clone().addScaledVector(new THREE.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el)), d);
    if (pos.y < 0.35) pos.y = 0.35;
    const dist = C.distanceTo(pos), fwd = C.clone().sub(pos).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(right, fwd);
    const look = C.clone().addScaledVector(up, -(0.5 - headAt) * 2 * tv * dist).addScaledVector(right, (0.5 - xAt) * 2 * tv * aspect * dist);
    return { pos, look };
  };
  const fits = (P) => {
    cam.position.copy(P.pos); cam.lookAt(P.look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const R = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), U = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    for (const h of heads) for (const p of [h.c.clone().addScaledVector(U, h.r * 1.6), h.c.clone().addScaledVector(R, h.r * 1.15), h.c.clone().addScaledVector(R, -h.r * 1.15)]) {
      const v = p.project(cam); if (v.z > 1 || Math.abs(v.x) > 0.93 || v.y > 0.95) return false;
    }
    return true;
  };
  let d = r / (tv * size);
  const mv = f.move || 'push', sg = f.dir ?? 1;
  const ends = (d) => mv === 'pull' ? [pose(d, yaw0), pose(d * 1.25, yaw0)]
    : mv === 'arc' ? [pose(d, yaw0 - 0.2 * sg), pose(d, yaw0 + 0.2 * sg)]
    : mv === 'drift' ? [pose(d, yaw0 - 0.04 * sg), pose(d, yaw0 + 0.04 * sg)]
    : mv === 'hold' ? [pose(d, yaw0), pose(d, yaw0)]
    : [pose(d * 1.22, yaw0), pose(d, yaw0)];
  for (let i = 0; i < 40 && !ends(d).every(fits); i++) d *= 1.07;   // both ends of the move keep every head in frame
  const [A, B] = ends(d);
  const { frame, ...rest } = c;
  s.camera = { ...rest, from: A.pos.toArray(), to: B.pos.toArray(), look_from: A.look.toArray(), look_to: B.look.toArray(), fov, ease: c.ease || 'beat', roll: f.roll ?? c.roll };
  s._size = f.size || 'medium'; s._angle = f.angle || 'eye';
  addForeground(s, f);
}
// "camera": {"path": [{"u": 0, "frame": {...}}, {"u": 0.5, "pos": [...], "look": [...], "fov": 55}, ...]}: one continuous
// camera through several framings (u = share of the shot). Each key is framed like a shot of its own, then joined.
function framePath(s) {
  const c = s.camera, w = s._w, dur = s.t1 - s.t0, res = (p) => resolve(w, p);
  let size = null, angle = null;
  const keys = c.path.map((k) => {
    if (!k.frame) return { u: k.u, pos: V3(res(k.pos)), look: V3(res(k.look)), fov: k.fov ?? c.fov ?? 50 };
    s.camera = { fov: k.fov, frame: { x: 0.5, ...k.frame, move: 'hold', foreground: undefined } };
    s._frameT = k.u * dur; frameCamera(s); delete s._frameT;
    const q = s.camera; size = s._size; angle = s._angle;
    if (!q.from) { console.warn('camera path: key at u=' + k.u + ' could not be framed in shot ' + s.id); return null; }
    return { u: k.u, pos: V3(q.from), look: V3(q.look_from), fov: q.fov };
  }).filter(Boolean);
  s.camera = { ...c, path: keys, frame: undefined };
  if (c.size) { size = c.size; angle = c.angle ?? angle; }
  s._size = size || 'medium'; s._angle = angle || 'eye';
  if (c.foreground) { s.camera.from = keys[0].pos.toArray(); s.camera.look_from = keys[0].look.toArray(); addForeground(s, c); }
}
// Hermite through the keys: speed is continuous at every key; a key repeated in place (a hold) stops the camera
function pathPose(s, u) {
  const K = s.camera.path, n = K.length;
  if (u <= K[0].u || n < 2) return { pos: K[0].pos.clone(), look: K[0].look.clone(), fov: K[0].fov };
  if (u >= K[n - 1].u) return { pos: K[n - 1].pos.clone(), look: K[n - 1].look.clone(), fov: K[n - 1].fov };
  let i = 0; while (i < n - 2 && u > K[i + 1].u) i++;
  const a = K[i], b = K[i + 1], h = Math.max(1e-4, b.u - a.u), x = (u - a.u) / h, x2 = x * x, x3 = x2 * x;
  const tan = (j, key) => {
    const p = K[j - 1], q = K[j + 1];
    if (!p || !q || K[j][key].distanceTo(p[key]) < 0.02 || K[j][key].distanceTo(q[key]) < 0.02) return new THREE.Vector3();
    return q[key].clone().sub(p[key]).multiplyScalar(1 / (q.u - p.u));
  };
  const at = (key) => a[key].clone().multiplyScalar(2 * x3 - 3 * x2 + 1).addScaledVector(tan(i, key), (x3 - 2 * x2 + x) * h)
    .addScaledVector(b[key], -2 * x3 + 3 * x2).addScaledVector(tan(i + 1, key), (x3 - x2) * h);
  return { pos: at('pos'), look: at('look'), fov: a.fov + (b.fov - a.fov) * ease.inout(x) };
}
// "camera": {"follow": "<prop id>"}: the whole move travels with a thing that moves (a car on the road)
function followOffset(s, u) {
  const r = s._props.find(q => q.p.id === s.camera?.follow); if (!r?.p.keys) return null;
  const dur = s.t1 - s.t0, a = keyed(r.p.keys, 0, s._w), b = keyed(r.p.keys, Math.max(0, u) * dur, s._w);
  return a.at && b.at ? new THREE.Vector3(b.at[0] - a.at[0], b.at[1] - a.at[1], b.at[2] - a.at[2]) : null;
}
for (const s of shots) { if (s.camera?.path) framePath(s); else if (s.camera?.frame) frameCamera(s); else if (s.size) { s._size = s.size; s._angle = s.angle; } }
for (const w of Object.values(worlds)) applyPbr(w.scene);

// "beat" ease: the cut lands settled (tiny drift for ~0.45 s or until camera.move_at), one eased move of 0.5-0.9 s
// (camera.move_dur) covers 85 % of the way, then a slow linear drift to the end of the shot.
function beatEase(s) {
  const c = s.camera || {}, T = Math.max(0.3, s.t1 - s.t0);
  const t1 = Math.min(c.move_at ?? 0.45, T * 0.4), t2 = Math.min(T * 0.85, t1 + THREE.MathUtils.clamp(c.move_dur ?? 0.8, 0.5, 0.9));
  return (u) => { const t = u * T; if (t <= t1) return 0.04 * t / t1; if (t <= t2) return 0.04 + 0.81 * ease.inout((t - t1) / (t2 - t1)); return 0.85 + 0.15 * (t - t2) / Math.max(1e-3, T - t2); };
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// voice level for lip-sync (timing.env: 30 values per second, 0..1)
const ENV = timing?.env || null;
const curve = (E) => (t) => { const i = t * 30, a = E[Math.floor(i)] || 0, b = E[Math.floor(i) + 1] || 0; return Math.min(1, (a + (b - a) * (i % 1)) * 1.25); };
const mouthAt = ENV ? curve(ENV) : null;
// dialogue ({{who: line}} in the script): the cast member with that id talks on its own voice level during its line,
// whatever its action says (timing.lines [{who,t0,t1}], timing.envs {who: curve})
const LINES = timing?.lines || [];
const LINE_MOUTH = Object.fromEntries(Object.entries(timing?.envs || {}).map(([k, E]) => [k, curve(E)]));
for (const s of shots) for (const x of s._actors) if (!x.extra && LINE_MOUTH[x.who]) {
  x.lineAt = (t) => LINES.some(l => l.who === x.who && t >= l.t0 - 0.05 && t <= l.t1 + 0.05);
  x.lineMouth = LINE_MOUTH[x.who];
}

// ---------- render one moment ----------
function shotAt(t) { for (let i = shots.length - 1; i >= 0; i--) if (t >= shots[i].t0) return shots[i]; return shots[0]; }

// camera pose of a shot at progress u (0..1). Outside 0..1 the move keeps its speed (used during transitions so the
// motion carries through the cut). "from": "continue" starts where the previous shot's camera ended.
function camPose(s, u) {
  if (s.camera?.path) return pathPose(s, u);
  const w = s._w, c = s.camera || {}, e = c.ease === 'beat' ? (s._beat ||= beatEase(s)) : ease[c.ease || 'drift'];
  if (u < 0 || u > 1) { const a = u < 0 ? 0 : 1, b = u < 0 ? 0.04 : 0.96, P = camPose(s, a), Q = camPose(s, b), k = (u - a) / (a - b);
    return { pos: P.pos.clone().addScaledVector(P.pos.clone().sub(Q.pos), k), look: P.look.clone().addScaledVector(P.look.clone().sub(Q.look), k) }; }
  if (c.orbit) {
    const ob = c.orbit, ctr = resolve(w, ob.center), ang = THREE.MathUtils.degToRad(ob.from + (ob.to - ob.from) * e(u));
    return { pos: new THREE.Vector3(ctr[0] + Math.cos(ang) * ob.radius, ctr[1] + (ob.height ?? 2), ctr[2] + Math.sin(ang) * ob.radius), look: new THREE.Vector3(...resolve(w, ob.look || ob.center)) };
  }
  const prev = shots[shots.indexOf(s) - 1], cont = (c.from === 'continue' || c.continue) && prev && prev._w === w ? camPose(prev, 1) : null;
  const k = c.tilt != null ? 0.4 * u + 0.6 * e(Math.max(0, (u - c.tilt) / (1 - c.tilt))) : e(u);
  const kl = c.tilt != null ? e(Math.max(0, (u - c.tilt) / (1 - c.tilt))) : k;
  const from = cont ? cont.pos : new THREE.Vector3(...resolve(w, c.from === 'continue' ? c.to : c.from));
  const to = c.to ? new THREE.Vector3(...resolve(w, c.to)) : from.clone();
  const lf = cont && !c.look_from ? cont.look : new THREE.Vector3(...resolve(w, c.look_from || c.look));
  const lt = new THREE.Vector3(...resolve(w, c.look_to || c.look || c.look_from));
  return { pos: new THREE.Vector3().lerpVectors(from, to, k), look: new THREE.Vector3().lerpVectors(lf, lt, kl) };
}
// Gaussian-smoothed camera (same idea as animation-engine's Shot(sd=.145)): averages the keyed path over a short
// window so starts, stops and direction changes never jerk. camera.smooth / quality.smooth = width in seconds (0 = off).
function smoothCam(s, u) {
  const c = s.camera || {}, sd = c.smooth ?? Q.smooth ?? 0.145, dur = Math.max(1e-3, s.t1 - s.t0);
  const base = (v) => c.path ? pathPose(s, v) : camPose(s, v);
  let out;
  if (!sd || c.orbit) out = base(u);
  else {
    const pos = new THREE.Vector3(), look = new THREE.Vector3(); let sum = 0, fov = 0;
    for (let k = -4; k <= 4; k++) {
      const dt = k * sd * 0.6, wgt = Math.exp(-0.5 * (dt / sd) ** 2), P = base(u + dt / dur);
      pos.addScaledVector(P.pos, wgt); look.addScaledVector(P.look, wgt); if (P.fov) fov += P.fov * wgt; sum += wgt;
    }
    out = { pos: pos.multiplyScalar(1 / sum), look: look.multiplyScalar(1 / sum), fov: fov ? fov / sum : undefined };
  }
  const off = c.follow && followOffset(s, u); if (off) { out.pos.add(off); out.look.add(off); }
  return out;
}
// how far the image moves per frame (radians of view): drives automatic motion blur on fast camera moves
function camSpeed(s, t) {
  const dur = Math.max(1e-3, s.t1 - s.t0), f = 1 / (spec.fps || 30);
  const A = smoothCam(s, (t - s.t0) / dur), B = smoothCam(s, (t + f - s.t0) / dur);
  const da = A.look.clone().sub(A.pos).normalize().angleTo(B.look.clone().sub(B.pos).normalize());
  return da + A.pos.distanceTo(B.pos) / Math.max(1, A.pos.distanceTo(A.look));
}

// the camera of shot s at global time t (u = progress, may run past 0..1 during a transition)
function camState(s, t, u) {
  const c = s.camera || {}, tl = t - s.t0;
  const { pos, look, fov } = smoothCam(s, u);
  // handheld drift + shake impulses [{t, amp, dur}]
  pos.x += Math.sin(t * 1.3) * 0.02; pos.y += Math.sin(t * 1.7 + 1) * 0.015;
  let sh = c.shake || 0; for (const im of s.shake || []) { const d = tl - im.t; if (d >= 0 && d < (im.dur || 0.6)) sh += im.amp * (1 - d / (im.dur || 0.6)); }
  if (sh) { pos.x += Math.sin(t * 61) * sh * 0.3; pos.y += Math.sin(t * 73 + 2) * sh * 0.3; look.x += Math.sin(t * 57) * sh * 0.2; }
  return { pos, look, fov: fov || c.fov || 50 };
}
// sun "behind" the subject (shadows run toward the lens, rim on the figures) or "front" (lights signs and smoke),
// seen from the shot's first camera pose: shot.sun > world.sun; {mode, az, el} for custom angles (radians)
function aimShotSun(s, w) {
  const sky = w.sky; sky.sunDir0 ||= sky.sunDir.clone();
  let m = s.sun ?? w.def.sun; if (typeof m === 'string') m = { mode: m };
  if (!m || (m.mode !== 'behind' && m.mode !== 'front')) { sky.sunDir.copy(sky.sunDir0); return; }
  const P = camPose(s, 0), v = P.look.clone().sub(P.pos).setY(0).normalize();
  if (m.mode === 'front') v.negate();
  v.applyAxisAngle(new THREE.Vector3(0, 1, 0), -(m.az ?? 0.6));
  const el = m.el ?? (m.mode === 'front' ? 0.7 : 0.55);
  sky.sunDir.set(v.x * Math.cos(el), Math.sin(el), v.z * Math.cos(el)).normalize();
}

function stateAt(t, only) {
  const s = only || shotAt(t), w = s._w, tl = t - s.t0, dur = s.t1 - s.t0, u = only ? tl / dur : Math.min(1, Math.max(0, tl / dur));
  // visibility: only this shot's actors/props in this world
  for (const o of shots) if (o._w === w) { if (o._hands) o._hands.visible = o === s; o._props.forEach(r => r.obj.visible = o === s); o._actors.forEach(x => x.mesh.visible = o === s); }
  // camera
  const { pos, look, fov } = camState(s, t, u);
  camera.position.copy(pos); camera.fov = fov; camera.updateProjectionMatrix(); camera.lookAt(look);
  if (s.camera?.roll) camera.rotateZ(THREE.MathUtils.degToRad(s.camera.roll));
  // "handheld": somebody's eyes, not a tripod — breathing, and with "walk" a step bob and sway
  const H = s.camera?.handheld;
  if (H) {
    const k = H.amp ?? 1, walk = H.walk ? Math.min(1, tl * 2) : 0;
    camera.position.y += (Math.sin(tl * 2.1) * 0.012 + Math.abs(Math.sin(tl * 5.6)) * 0.06 * walk) * k;
    camera.position.x += Math.sin(tl * 2.8) * 0.035 * walk * k;
    camera.rotateZ((Math.sin(tl * 2.8) * 0.006 * walk + Math.sin(tl * 1.3) * 0.003) * k);
    camera.rotateX(Math.sin(tl * 1.7) * 0.004 * k);
    camera.rotateY(Math.sin(tl * 0.9) * 0.007 * k);
  }
  camera.updateMatrixWorld();
  renderer.toneMappingExposure = s.exposure ?? w.exposure;
  // world + shot animation
  if (s._hands) { s._hands.position.copy(camera.position); s._hands.quaternion.copy(camera.quaternion); s._hands.userData.update(Math.max(0, tl)); }
  w.updates.forEach(f => f(t, camera)); for (const o of shots) if (o !== s && o._w === w) o._fx.off(); s._fx(t, camera);
  s._props.forEach(r => { applyKeys(r, Math.max(0, tl), w); r.obj.userData.update?.(Math.max(0, tl)); });   // running counters, TV tickers
  for (const r of w.worldProps || []) r.obj.userData.update?.(t);
  for (const r of [...s._props, ...(w.worldProps || [])]) if (r.driver) { r.obj.updateMatrixWorld(true); const v = r.seat.clone().applyMatrix4(r.obj.matrixWorld); r.driver.a.at = [v.x, v.y, v.z]; if (r.driver.body3d) r.driver.heading = r.obj.rotation.y + Math.PI / 2; }
  for (const x of w.worldActors || []) { x.mesh.visible = !s.hideExtras; if (!s.hideExtras) x.update(t, t, camera, (p) => resolve(w, p), mouthAt); }
  for (const x of s._actors) x.update(Math.max(0, tl), t, camera, (p) => resolve(w, p), mouthAt); // before its start (transition) a shot holds its first pose
  if (w.sky) {
    aimShotSun(s, w);
    const dist = camera.position.distanceTo(look);
    aimSun(w.sky, s.focus ? new THREE.Vector3(...resolve(w, s.focus)) : look.clone().setY(0), s.shadow || THREE.MathUtils.clamp(dist * 1.3, 18, 120));
  }
  return { s, w, look };
}

// depth of field: on by default for close/medium shots, focused on what the camera looks at
function dofFor(s, look) {
  const d = s.dof ?? Q.dof ?? 'auto'; if (d === false) return null;
  const dist = camera.position.distanceTo(look);
  if (d === 'auto') { const a = THREE.MathUtils.clamp((11 - dist) / 7, 0, 1); return a > 0.05 ? { focus: dist, aperture: a } : null; }
  return { focus: typeof d.focus === 'number' ? d.focus : dist, aperture: d.aperture ?? 1, maxblur: d.maxblur };
}

function renderShot(t, only) {
  const { s, w, look } = stateAt(t, only);
  const g = { ...(w.grade || {}), ...(Q.grade || {}), ...(w.def.grade || {}), ...(s.grade || {}), dof: post ? dofFor(s, look) : null };
  if (!g.preset && /^night/.test(w.def.sky || '') || (!g.preset && w.def.night)) g.preset = 'night_lit';   // night defaults to the readable look
  let mb = only ? 1 : (s.motionBlur ?? Q.motionBlur ?? 'auto');
  if (mb === 'auto') { const v = camSpeed(s, t); mb = v > 0.03 ? 5 : v > 0.012 ? 3 : 1; }   // blur only fast moves
  if (Q.pathtrace) return pathTraced(w, s, g, t);
  if (!post) return renderer.render(w.scene, camera);
  if (mb > 1) { const fps = spec.fps || 30, shutter = (Q.shutter ?? 0.5) / fps; post.renderBlur(mb, (k) => stateAt(Math.min(s.t1 - 1e-4, t + (k / mb) * shutter), s), w.scene, camera, t, g); }
  else post.render(w.scene, camera, t, g);
}

// ---------- transitions: which one plays around each cut ----------
// shot.transition (into that shot) > spec.transition > "auto". String ("whip") or {type, dur, dir:[x,y], color}.
const TDUR = { dissolve: 0.5, dip: 0.6, flash: 0.3, whip: 0.32, push: 0.42, zoom: 0.36, luma: 0.6, wipe: 0.5, blur: 0.5 };
function autoTransition(A, B) {
  if (A._w !== B._w) return { type: 'dissolve', dur: 0.55 };           // new place or time: soft dissolve
  const a = camPose(A, 1), b = camPose(B, 0), da = a.pos.distanceTo(a.look), db = b.pos.distanceTo(b.look);
  if (db < da * 0.6) return { type: 'zoom' };                          // wide -> close-up: punch in
  if (db > da * 1.7) return { type: 'blur' };                           // close-up -> wide: rack focus out/in
  const fwd = a.look.clone().sub(a.pos).normalize(), right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
  const fwdB = b.look.clone().sub(b.pos).normalize(), turn = right.dot(fwdB), side = right.dot(b.pos.clone().sub(a.pos)) + turn * 6;
  if (Math.abs(side) > 1.2 || fwd.dot(fwdB) < 0.6) return { type: 'whip', dir: [side > 0 ? -1 : 1, 0] }; // camera swings: whip pan that way
  return { type: 'dissolve', dur: 0.35 };                              // small change: quick dissolve
}
const TRANS = shots.map((B, k) => {
  if (!k) return null;
  const A = shots[k - 1]; let tr = B.transition ?? spec.transition ?? Q.transition ?? 'auto';
  if (tr === false) return null;
  if (typeof tr === 'string') tr = { type: tr };
  if (tr.type === 'cut') return null;
  if (tr.type === 'auto') { const au = autoTransition(A, B); tr = { ...au, ...tr, type: au.type }; }
  const dur = Math.min(tr.dur ?? TDUR[tr.type] ?? 0.45, (A.t1 - A.t0) * 0.6, (B.t1 - B.t0) * 0.6);
  return { ...tr, k, dur, a: B.t0 - dur / 2, b: B.t0 + dur / 2 };
});
const TR = makeTransition(renderer, W, H);
window.TRANSITIONS = TRANS.filter(Boolean).map(x => ({ into: shots[x.k].id, type: x.type, dur: +x.dur.toFixed(2) }));

window.renderAt = async (t) => {
  const tr = TRANS.find(x => x && t >= x.a && t < x.b);
  if (!tr) return renderShot(t);
  // both shots at the same moment (the outgoing one keeps moving past its cut, the incoming one already runs), blended
  await renderShot(t, shots[tr.k - 1]); TR.grabA();
  await renderShot(t, shots[tr.k]); TR.grabB();
  TR.draw(tr.type, (t - tr.a) / tr.dur, tr);
};

// ---- experimental: physically based path tracing (three-gpu-pathtracer). Slow: use a real GPU.
// quality.pathtrace: { samples: 64, bounces: 4, tiles: 2 }. Particles/sprites (smoke, rain, sunbeams) are drawn on top
// with the rasteriser; colour grade is applied after. Characters stay flat cut-outs (alphaTest).
let PT = null;
async function initPathTracer() {
  const { WebGLPathTracer, DenoiseMaterial } = await import('three-gpu-pathtracer');
  const { FullScreenQuad } = await import('three/addons/postprocessing/Pass.js');
  const pt = new WebGLPathTracer(renderer);
  const o = Q.pathtrace === true ? {} : Q.pathtrace;
  pt.renderDelay = 0; pt.fadeDuration = 0; pt.minSamples = 1; pt.dynamicLowRes = false; pt.rasterizeScene = false;
  pt.bounces = o.bounces ?? 4; pt.filterGlossyFactor = 0.5; pt.tiles.set(o.tiles ?? 2, o.tiles ?? 2);
  const den = o.denoise === false ? null : new FullScreenQuad(new DenoiseMaterial({ sigma: o.sigma ?? 4, threshold: o.threshold ?? 0.12, kSigma: 1, transparent: true, premultipliedAlpha: renderer.getContextAttributes().premultipliedAlpha }));
  if (den) pt.renderToCanvas = false;
  PT = { pt, o, den, world: null, fbTex: new THREE.FramebufferTexture(W, H), depthMat: new THREE.MeshBasicMaterial({ colorWrite: false }) };
}
// the path tracer needs an equirectangular HDR environment (not a PMREM cube): the real HDRI, or a sky gradient
function gradientEquirect(p) {
  const Wd = 64, Hd = 32, d = new Uint16Array(Wd * Hd * 4), c = new THREE.Color(), H = THREE.DataUtils.toHalfFloat;
  const hor = new THREE.Color(p?.hor || '#8a8a8a'), mid = new THREE.Color(p?.mid || '#9a9a9a'), zen = new THREE.Color(p?.zen || '#a0a0a0'), gnd = new THREE.Color(p?.hemiG || '#5a5550');
  for (let y = 0; y < Hd; y++) { const v = 1 - (y + 0.5) / Hd; // 1 = up
    if (v > 0.5) { const k = (v - 0.5) * 2; c.copy(hor).lerp(mid, Math.min(1, k * 2)).lerp(zen, Math.max(0, k * 2 - 1)); } else c.copy(gnd).multiplyScalar(0.6);
    for (let x = 0; x < Wd; x++) { const i = (y * Wd + x) * 4; d[i] = H(c.r * 1.4); d[i + 1] = H(c.g * 1.4); d[i + 2] = H(c.b * 1.4); d[i + 3] = H(1); } }
  const t = new THREE.DataTexture(d, Wd, Hd, THREE.RGBAFormat, THREE.HalfFloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.flipY = false; t.needsUpdate = true; return t;
}
function fxObjects(scene) { const l = []; scene.traverse(o => { if (o.visible && (o.isSprite || o.isPoints || (o.isMesh && o.material?.transparent && o.material.blending === THREE.AdditiveBlending))) l.push(o); }); return l; }
async function pathTraced(w, s, g, t) {
  const { pt, o } = PT, scene = w.scene;
  const fx = fxObjects(scene); fx.forEach(f => (f.visible = false));
  const env = scene.environment, envI = scene.environmentIntensity;
  scene.environment = scene.userData.ptEnv ||= (scene.userData.equirect?.isDataTexture ? scene.userData.equirect : gradientEquirect(scene.userData.skyPreset));
  pt.setScene(scene, camera); PT.world = w; // actors move and repaint every frame, so the scene is re-sent each frame
  scene.environment = env; scene.environmentIntensity = envI;
  pt.reset();
  const n = o.samples ?? 64, t0 = performance.now();
  while (pt.samples < n && performance.now() - t0 < (o.timeout ?? 600) * 1000) { pt.renderSample(); if (pt.isCompiling) await new Promise(r => setTimeout(r, 30)); }
  if (o.debugRaw) return;
  if (PT.den) { // edge-preserving denoise of the accumulated image, drawn to the canvas
    PT.den.material.map = pt.target.texture; renderer.setRenderTarget(null); renderer.autoClear = false; renderer.clear(); PT.den.render(renderer); renderer.autoClear = true;
  }
  // particles on top, depth-tested against the raster depth of the scene
  fx.forEach(f => (f.visible = true));
  const ac = renderer.autoClear; renderer.autoClear = false; renderer.clearDepth();
  const vis = []; scene.traverse(x => { if (x.isMesh && !fx.includes(x) && x.visible) vis.push(x); });
  const bg = scene.background; scene.background = null; // a background would clear the path-traced image
  scene.overrideMaterial = PT.depthMat; fx.forEach(f => (f.visible = false)); renderer.render(scene, camera);
  scene.overrideMaterial = null; fx.forEach(f => (f.visible = true)); vis.forEach(x => (x.visible = false));
  renderer.render(scene, camera); scene.background = bg;
  vis.forEach(x => (x.visible = true)); renderer.autoClear = ac;
  // colour grade on the finished image
  if (post) { renderer.copyFramebufferToTexture(PT.fbTex); post.gradeOnly(PT.fbTex, t, g); }
}

// ---------- checks (ideas from the cutout kit's board audit and animation-engine's camera check) ----------
// audit(t): where every main actor's head is on screen, and whether something solid hides the face
const ray = new THREE.Raycaster();
function solid(o) {
  if (!o.isMesh || o.userData.cutout || o.userData.outline) return false;
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  if (!m || m.side === THREE.BackSide || m.alphaTest > 0 || m.blending === THREE.AdditiveBlending || (m.transparent && (m.opacity ?? 1) < 0.6)) return false;
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}
window.audit = (t) => {
  const { s, w } = stateAt(t);
  w.scene.updateMatrixWorld(true);
  const R = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), U = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  const scr = (p) => { const v = p.clone().project(camera); return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, front: v.z < 1 }; };
  const actors = [];
  for (const x of s._actors) {
    if (x.extra) continue;
    const faint = !!x.ghost && (x.opacity ?? 1) < 0.6;              // meant to be barely seen: in view, never "hidden"
    const h = x.h * Math.abs(x.mesh.scale.y), c = x.mesh.position.clone().add(new THREE.Vector3(0, h * x.headY, 0)), r = h * x.headR;
    const mid = scr(c), top = scr(c.clone().addScaledVector(U, r)), bot = scr(c.clone().addScaledVector(U, -r));
    const L = scr(c.clone().addScaledVector(R, -r)), Rt = scr(c.clone().addScaledVector(R, r));
    const inView = mid.front && Rt.x > 0 && L.x < 1 && bot.y > 0 && top.y < 1;
    let hidden = false;
    if (inView) {
      const dir = c.clone().sub(camera.position), dist = dir.length(); ray.set(camera.position, dir.normalize()); ray.near = 0.05; ray.far = Math.max(0.1, dist - r * 1.3); ray.camera = camera;
      try { hidden = ray.intersectObject(w.scene, true).some(hit => solid(hit.object)); } catch (e) { console.warn('audit raycast', e.message); }
    }
    // the chest (55 % up: above counters and desks): a box or a chair in front of it hides what the actor is doing
    let bodyHidden = false;
    const chest = x.mesh.position.clone().add(new THREE.Vector3(0, h * 0.55, 0)), cs = scr(chest);
    if (inView && !hidden && !x.back && !x.seated && cs.front && cs.y < 0.95 && cs.x > 0 && cs.x < 1) {
      const dir = chest.clone().sub(camera.position), dist = dir.length(); ray.set(camera.position, dir.normalize()); ray.near = 0.05; ray.far = Math.max(0.1, dist - h * 0.12);
      try { bodyHidden = ray.intersectObject(w.scene, true).some(hit => solid(hit.object)); } catch (e) { /* same as above */ }
    }
    if (faint) hidden = bodyHidden = false;
    actors.push({ who: x.who || 'actor', x: +mid.x.toFixed(3), y: +mid.y.toFixed(3), size: +(bot.y - top.y).toFixed(3), inView,
      cut: !faint && inView && (top.y < 0 || bot.y > 1 || L.x < 0 || Rt.x > 1), hidden, bodyHidden, back: !!x.back });
  }
  // set dressing in view: props and theme objects (groups) whose middle is on screen within 30 m (walls, floor, sky
  // and people do not count). Under 5 in a non-detail shot reads as an empty set ("sparse").
  let objects = 0; const bb = new THREE.Box3(), mid3 = new THREE.Vector3(), size3 = new THREE.Vector3(), far = w.indoor ? 30 : 45;
  const count = (o, depth) => {
    if (!o.visible || o.isLight || o.userData.cutout || o.isPoints) return;
    if (!(o.isGroup || o.isMesh || o.userData.prop)) return;
    bb.setFromObject(o); if (bb.isEmpty()) return; bb.getSize(size3);
    // containers (a whole merged street, the room shell): look inside instead; floors, walls and sky domes never count
    if (Math.max(size3.x, size3.z) > 40 || size3.y > 40) { if (depth < 2 && o.children.length) for (const c of o.children) count(c, depth + 1); return; }
    if (!o.userData.prop && (size3.y < 0.15 || (Math.min(size3.x, size3.y, size3.z) < 0.3 && Math.max(size3.x, size3.y, size3.z) > 6))) return;   // floors, walls
    bb.getCenter(mid3); if (mid3.distanceTo(camera.position) > far) return;
    const v = mid3.clone().project(camera); if (v.z < 1 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1) objects++;
  };
  for (const o of w.scene.children) count(o, 0);
  return { shot: s.id, t, size: s._size || null, actors, objects };
};
// brightness of the rendered frame (Rec. 709 luma 0..1): mean and spread, for the "dark" / "flat" checks
window.lumaAt = async (t) => {
  await window.renderAt(t);
  const c = document.createElement('canvas'); c.width = 54; c.height = 96; const g = c.getContext('2d');
  g.drawImage(renderer.domElement, 0, 0, 54, 96); const d = g.getImageData(0, 0, 54, 96).data;
  let s = 0, s2 = 0, n = d.length / 4;
  for (let i = 0; i < d.length; i += 4) { const y = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; s += y; s2 += y * y; }
  const mean = s / n; return { mean: +mean.toFixed(3), spread: +Math.sqrt(Math.max(0, s2 / n - mean * mean)).toFixed(3) };
};
// camAt(t): the camera without drawing anything (for the motion check: build/camera.json)
window.camAt = (t) => {
  const s = shotAt(t), u = Math.min(1, Math.max(0, (t - s.t0) / (s.t1 - s.t0))), P = camState(s, t, u);
  return { s: s.id, p: P.pos.toArray().map(v => +v.toFixed(4)), l: P.look.toArray().map(v => +v.toFixed(4)), f: P.fov };
};
// board(items): one labelled frame per item [{t, label, bad}] on a contact sheet (caption band dashed)
window.board = async (items, cols = 6) => {
  const tw = 270, th = Math.round(tw * H / W), gap = 8, rows = Math.ceil(items.length / cols);
  const cv = document.createElement('canvas'); cv.width = cols * (tw + gap) + gap; cv.height = rows * (th + gap) + gap;
  const g = cv.getContext('2d'); g.fillStyle = '#130d1c'; g.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < items.length; i++) {
    await window.renderAt(items[i].t);
    const x = gap + (i % cols) * (tw + gap), y = gap + Math.floor(i / cols) * (th + gap);
    g.drawImage(renderer.domElement, x, y, tw, th);
    g.setLineDash([5, 4]); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,210,60,.6)'; g.strokeRect(x + 1, y + th * 0.64, tw - 2, th * 0.13); g.setLineDash([]);
    g.font = 'bold 22px Inter, Arial, sans-serif'; g.lineWidth = 5; g.strokeStyle = '#130d1c'; g.fillStyle = items[i].bad ? '#ff6b6b' : '#ffffff';
    g.strokeText(items[i].label, x + 8, y + 28); g.fillText(items[i].label, x + 8, y + 28);
    if (items[i].bad) { g.lineWidth = 4; g.strokeStyle = '#ff6b6b'; g.strokeRect(x + 2, y + 2, tw - 4, th - 4); }
  }
  return cv.toDataURL('image/jpeg', 0.86);
};

window.SHOTS = shots.map(s => ({ id: s.id, t0: s.t0, t1: s.t1, world: s.world, size: s._size || null, angle: s._angle || null }));
window.grab = async (t, q = 0.92) => { await window.renderAt(t); return renderer.domElement.toDataURL('image/jpeg', q); };
if (Q.pathtrace) await initPathTracer();
window.READY = true;
