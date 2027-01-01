import * as THREE from 'three';
import { groundTex, canvasTex, rng, photoTex } from '../core/textures.js';
import { PROPS, std } from '../props/index.js';
import { THEMES } from './outdoor.js';

// Interiors: a room box (camera stays inside), warm practical lights, no sky.
// o.room: office | bank | vault | counting | police | newsroom | home | throne | bunker | tavern | lab | classroom | cell
// The story rooms (bank … home) are dense on purpose: 15-40 objects, text on real things (TV, LED counter, documents).
// painted wall: the real plaster photo tinted with the wall colour (plain colour when photos are off)
export function wallMat(color, w, h) {
  const t = photoTex('wall'); if (!t) return std(color, { roughness: 0.9 });
  t.repeat.set(w, h); return std(color, { map: t, roughness: 0.9 });
}
function room(scene, { w = 16, d = 14, h = 5, floor = 'wood', wall = '#d9cbb0', wallTex = null, ceiling = '#efe7d8' }) {
  const ft = groundTex(floor, 4); ft.repeat.set(w / 4, d / 4);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), std('#fff', { map: ft, roughness: 0.8 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; scene.add(f);
  const mk = (W, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, h), wallTex ? std('#fff', { map: wallTex, roughness: 0.9 }) : wallMat(wall, W, h)); m.position.set(x, h / 2, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); return m; };
  mk(d, -w / 2, 0, Math.PI / 2); mk(d, w / 2, 0, -Math.PI / 2); mk(w, 0, -d / 2, 0); mk(w, 0, d / 2, Math.PI);
  const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), std(ceiling)); c.rotation.x = Math.PI / 2; c.position.y = h; scene.add(c);
  // baseboard
  for (const [W, x, z, ry] of [[d, -w / 2 + 0.03, 0, Math.PI / 2], [w, 0, -d / 2 + 0.03, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(W, 0.25, 0.06), std('#5a3b26')); b.position.set(x, 0.12, z); b.rotation.y = ry; scene.add(b); }
}
function windowPlane(scene, x, y, z, ry, w = 3, h = 2.2, night = false) {
  const tex = canvasTex(256, 192, (g) => { const gr = g.createLinearGradient(0, 0, 0, 192); if (night) { gr.addColorStop(0, '#0b1433'); gr.addColorStop(1, '#25305c'); } else { gr.addColorStop(0, '#8cc4ff'); gr.addColorStop(1, '#e8f3ff'); } g.fillStyle = gr; g.fillRect(0, 0, 256, 192); g.fillStyle = '#ffffff'; g.fillRect(124, 0, 8, 192); g.fillRect(0, 92, 256, 8); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.05), std('#f4efe6')); fr.position.set(x, y, z); fr.rotation.y = ry; fr.translateZ(-0.03); scene.add(fr);
  if (!night) { const l = new THREE.SpotLight('#fff1d8', 60, 20, 0.7, 0.6, 1.2); l.position.set(x, y + 1, z); l.translateZ(1); l.target.position.set(0, 0, 0); l.castShadow = true; scene.add(l, l.target); }
}
function bulb(scene, x, y, z, color = '#ffcf8a', I = 14, range = 14) { const l = new THREE.PointLight(color, I, range, 1.4); l.position.set(x, y, z); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); scene.add(l); const b = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff4d6' })); b.position.copy(l.position); scene.add(b); return l; }
// a ceiling light without the visible bulb sphere (the story rooms show panels instead)
const light = (scene, x, y, z, color, I, range) => { const l = new THREE.PointLight(color, I, range, 1.4); l.position.set(x, y, z); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); scene.add(l); return l; };
const put = (scene, type, x, z, o = {}, ry = 0, s = 1, y = 0) => { const p = PROPS[type](o); p.position.set(x, y, z); p.rotation.y = ry; p.scale.setScalar(s); p.userData.prop = true; scene.add(p); return p; };
const boxM = (scene, w, h, d, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; scene.add(m); return m; };
const glowM = (tex) => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
// a desk monitor: screen faces +z by default (ry turns it); "lines" of fake text
function monitor(scene, x, y, z, ry = 0, color = '#2b5aa8', label = '') {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.userData.prop = true; scene.add(g);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 0.04), std('#1b1c20', { roughness: 0.4 })); b.position.y = 0.32; g.add(b);
  const t = canvasTex(256, 160, (c) => { c.fillStyle = color; c.fillRect(0, 0, 256, 160); c.fillStyle = 'rgba(255,255,255,0.85)'; for (let k = 0; k < 7; k++) c.fillRect(14, 30 + k * 17, 60 + ((k * 53) % 150), 8); if (label) { c.font = '900 26px "Archivo Black", "Be Vietnam Pro", sans-serif'; c.fillText(label, 14, 22); } });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.34), glowM(t)); s.position.set(0, 0.32, 0.021); g.add(s);
  const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.06), std('#1b1c20')); st.position.y = 0.06; g.add(st);
  return g;
}
// metal shelving along x (length L) with things on 3 levels
function shelf(scene, x, z, L = 3, ry = 0, fill = 'money_stack', color = '#9aa0a8') {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.userData.prop = true; scene.add(g);
  const m = std(color, { metalness: 0.6, roughness: 0.4 });
  for (const xx of [-L / 2, L / 2]) for (const zz of [-0.25, 0.25]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.2, 0.05), m); p.position.set(xx, 1.1, zz); g.add(p); }
  for (const y of [0.15, 0.85, 1.55, 2.15]) { const b = new THREE.Mesh(new THREE.BoxGeometry(L, 0.04, 0.55), m); b.position.y = y; b.receiveShadow = true; g.add(b);
    if (y < 2) for (let k = 0; k < Math.floor(L / 0.7); k++) { const o = PROPS[fill]({ count: 6, seed: k + y * 10 }); o.position.set(-L / 2 + 0.4 + k * 0.7, y + 0.02, 0); if (fill === 'cash_bag') o.scale.setScalar(0.9); g.add(o); } }
  return g;
}
function poster(scene, text, x, y, z, ry, w = 0.9, h = 1.2, bg = '#f4efe2', fg = '#1b1b22') {
  const t = canvasTex(360, 480, (c) => { c.fillStyle = bg; c.fillRect(0, 0, 360, 480); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; [].concat(text).forEach((l, i) => { let px = 64; for (; px > 14; px -= 2) { c.font = `900 ${px}px "Archivo Black", "Be Vietnam Pro", sans-serif`; if (c.measureText(l).width < 320) break; } c.fillText(l, 180, 120 + i * px * 1.2); }); c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(40, 300, 280, 130); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std('#fff', { map: t, roughness: 0.8 })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); return m;
}
const ceilingPanels = (scene, W, D, H, n = 3, color = '#f4f6ff') => { for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const x = (i - (n - 1) / 2) * W / n, z = (j - 0.5) * D / 2; boxM(scene, 1.6, 0.06, 0.5, new THREE.MeshBasicMaterial({ color }), x, H - 0.04, z); } };

THEMES.interior = (scene, o = {}) => {
  scene.background = new THREE.Color('#141018');
  const kind = o.room || 'office', r = rng(o.seed || 3);
  scene.add(new THREE.HemisphereLight('#fff2dd', '#4a3a3a', kind === 'bunker' || kind === 'cell' ? 0.5 : 1.0));
  const A = {};
  if (kind === 'office') {
    // the classic shot: green office, venetian blinds, hard sun slicing through onto the wall and the boss
    const W0 = 12, D0 = 10, H0 = 4.2;
    room(scene, { w: W0, d: D0, h: H0, floor: 'wood', wall: o.wall || '#3f6b4a', ceiling: '#e8e2d6' });
    // window in the -x wall with real slats (they cast striped shadows)
    const wx = -W0 / 2, wz = o.windowZ ?? 0, ww = 3.4, wh = 2.6, wy = 2.3;
    const outside = canvasTex(512, 384, (g) => { const gr = g.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, '#9cc8f2'); gr.addColorStop(1, '#f3e6cf'); g.fillStyle = gr; g.fillRect(0, 0, 512, 384); const rr = rng(4); for (let i = 0; i < 9; i++) { const bw = 40 + rr() * 70, bh = 120 + rr() * 200, x = i * 60 - 20; g.fillStyle = ['#b5523b', '#d8b98f', '#a9a49c', '#c46a3f'][i % 4]; g.fillRect(x, 384 - bh, bw, bh); g.fillStyle = 'rgba(255,255,255,0.35)'; for (let y = 384 - bh + 12; y < 384; y += 22) for (let xx = x + 8; xx < x + bw - 10; xx += 18) g.fillRect(xx, y, 9, 12); } });
    const view = new THREE.Mesh(new THREE.PlaneGeometry(ww * 3, wh * 3), new THREE.MeshBasicMaterial({ map: outside, toneMapped: false })); view.position.set(wx - 3, wy, wz); view.rotation.y = Math.PI / 2; scene.add(view);
    // cut the window: rebuild that wall as four pieces around the opening
    scene.children.filter(c => c.isMesh && c.geometry.type === 'PlaneGeometry' && Math.abs(c.position.x - wx) < 0.01).forEach(c => scene.remove(c));
    const piece = (zc, wz2, yc, h2) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(wz2, h2), wallMat(o.wall || '#3f6b4a', wz2, h2)); m.position.set(wx, yc, zc); m.rotation.y = Math.PI / 2; m.receiveShadow = true; scene.add(m); };
    piece(wz - ww / 2 - (D0 / 2 + wz - ww / 2) / 2, D0 / 2 + wz - ww / 2, H0 / 2, H0); piece(wz + ww / 2 + (D0 / 2 - wz - ww / 2) / 2, D0 / 2 - wz - ww / 2, H0 / 2, H0);
    piece(wz, ww, (wy - wh / 2) / 2, wy - wh / 2); piece(wz, ww, (H0 + wy + wh / 2) / 2, H0 - wy - wh / 2);
    const frameM = std('#f1ece2'); for (const [y, h2, z, w2] of [[wy - wh / 2 - 0.08, 0.16, wz, ww + 0.3], [wy + wh / 2 + 0.06, 0.12, wz, ww + 0.3]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.3, h2, w2), frameM); f.position.set(wx + 0.05, y, z); f.castShadow = true; scene.add(f); }
    const slatM = std('#efe9dc', { roughness: 0.6 }); const open = o.blinds ?? 0.8;
    for (let k = 0; k < 26; k++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, ww), slatM); sl.position.set(wx + 0.12, wy + wh / 2 - 0.05 - k * (wh / 26), wz); sl.rotation.z = (1 - open) * 1.2 + 0.15; sl.castShadow = true; scene.add(sl); }
    const sun = new THREE.SpotLight(o.sunColor || '#ffcf94', o.sunIntensity ?? 28, 0, 0.5, 0.2, 0); sun.position.set(wx - 9, wy + 5.5, wz + 2.5); sun.target.position.set(wx + 6, 0.9, wz - 1.5);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.radius = 2; scene.add(sun, sun.target);
    put(scene, 'desk', 1.2, -1.6, {}, Math.PI / 2); const lamp = put(scene, 'desk_lamp', 0.4, -2.0); lamp.position.y = 1.05; const mug = put(scene, 'mug', 1.7, -1.4); mug.position.y = 1.05; const pp = put(scene, 'papers', 1.0, -1.2); pp.position.y = 1.05;
    put(scene, 'office_chair', -1.2, 0.4, { color: o.chairColor }, 0.4);
    put(scene, 'cabinet', 5.6, -4.3, {}, Math.PI); put(scene, 'cabinet', 5.0, -4.3, {}, Math.PI); put(scene, 'pot_plant', -5.2, -4.2); put(scene, 'bookshelf', 5.7, 2.0, {}, Math.PI);
    const ceil = bulb(scene, 1.5, 3.9, 1.0, '#ffe7c4', 3, 9);
    Object.assign(A, { chair: [-1.2, 0, 0.4], desk: [1.2, 0, -1.6], behind_desk: [1.2, 0, -2.6], window: [wx + 1, 0, wz], door: [4.5, 0, 4.2] });
  } else if (kind === 'bank') {
    // banking hall: long teller counter with glass screens, queue posts and rope, clock, name sign, posters
    const W = 16, D = 12, H = 4.5;
    room(scene, { w: W, d: D, h: H, floor: 'marble', wall: o.wall || '#e3d6bd', ceiling: '#f3eee4' });
    const wood = std('#5a3b26', { roughness: 0.6 }), top = std('#9c8f7e', { roughness: 0.55 }), glass = new THREE.MeshStandardMaterial({ color: '#cfe6f0', transparent: true, opacity: 0.25, roughness: 0.05, metalness: 0.1 });
    boxM(scene, 11, 1.1, 0.8, wood, 0, 0.55, -2.4); boxM(scene, 11.2, 0.06, 1.0, top, 0, 1.13, -2.4);
    for (let k = 0; k < 6; k++) { const x = -5 + k * 2; const gp = boxM(scene, 0.02, 1.0, 1.9, glass, x, 1.66, -2.4); gp.castShadow = false; boxM(scene, 1.9, 0.9, 0.02, glass, x + 1, 1.61, -2.15).castShadow = false; if (k < 5) poster(scene, [String(k + 1)], x + 1, 2.95, -2.13, 0, 0.3, 0.3, '#1f3a5f', '#ffffff'); }
    for (const x of [-4, -2, 0, 2, 4]) { const d = put(scene, 'desk_lamp', x - 0.5, -2.6, { on: x % 4 !== 0 }); d.position.y = 1.16; const ms = put(scene, 'money_stack', x + 0.4, -2.65, { count: 3, seed: x + 7 }, 0, 0.8); ms.position.y = 1.16; if (x) { const pp = put(scene, 'papers', x, -2.3); pp.position.y = 1.16; } }   // the middle window stays clear for detail shots
    for (const x of [-4, 0, 4]) monitor(scene, x + 0.2, 1.16, -2.75, 0, '#2b5aa8');
    put(scene, 'board', 0, -D / 2 + 0.05, { text: [o.name || 'CITY BANK'], w: 6, h: 1.0, bg: o.signBg || '#1f3a5f', fg: '#f2d78a', fontSize: 130 }, -Math.PI / 2, 1, 3.5);
    put(scene, 'cabinet', -6.5, -5.4, {}, Math.PI); put(scene, 'cabinet', -5.8, -5.4, {}, Math.PI); put(scene, 'cabinet', 6.5, -5.4, {}, Math.PI);
    const clock = canvasTex(256, 256, (c) => { c.fillStyle = '#fbfaf4'; c.beginPath(); c.arc(128, 128, 120, 0, 7); c.fill(); c.strokeStyle = '#1b1b22'; c.lineWidth = 10; c.stroke(); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; c.fillStyle = '#1b1b22'; c.fillRect(128 + Math.cos(a) * 95 - 4, 128 + Math.sin(a) * 95 - 4, 8, 8); } c.lineWidth = 8; c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 50); c.moveTo(128, 128); c.lineTo(185, 150); c.stroke(); });
    const ck = new THREE.Mesh(new THREE.CircleGeometry(0.45, 32), std('#fff', { map: clock })); ck.position.set(5, 3.4, -D / 2 + 0.03); scene.add(ck);
    // queue: posts with a red rope
    const post = (x, z) => { boxM(scene, 0.08, 1.0, 0.08, std('#c9a24a', { metalness: 0.8, roughness: 0.3 }), x, 0.5, z); boxM(scene, 0.3, 0.04, 0.3, std('#c9a24a', { metalness: 0.8, roughness: 0.3 }), x, 0.02, z); };
    const pts = [[1.5, 0.2], [1.5, 2.2], [3.5, 2.2], [3.5, 0.2], [5.5, 0.2], [5.5, 2.2]];
    pts.forEach(([x, z]) => post(x, z));
    for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), r = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, L, 8), std('#9c1f2e')); r.position.set((a[0] + b[0]) / 2, 0.85, (a[1] + b[1]) / 2); r.rotation.z = Math.PI / 2; r.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); scene.add(r); }
    put(scene, 'pot_plant', -7.3, 4.5); put(scene, 'pot_plant', 7.3, 4.5); put(scene, 'bench', -5, 3.5, {}, Math.PI / 2);
    poster(scene, ['SAVINGS', '4.9%'], -W / 2 + 0.03, 2.2, 1.0, Math.PI / 2, 1.0, 1.3, '#f2d78a'); poster(scene, ['NEW', 'ACCOUNTS'], W / 2 - 0.03, 2.2, 1.0, -Math.PI / 2, 1.0, 1.3, '#d9e8f4');
    put(scene, 'document', -3.4, -2.0, { title: 'DEPOSIT', flat: true, size: 0.6 }, 0, 1, 1.165);
    ceilingPanels(scene, W, D, H); light(scene, -3, 3.9, 1, '#fff1dc', 5, 12); light(scene, 3, 3.9, 1, '#fff1dc', 5, 12); light(scene, 0, 3.9, -3.5, '#fff1dc', 4, 10);
    Object.assign(A, { teller: [0, 0, -3.3], counter: [0, 0, -1.6], customer: [0, 0, -1.4], queue: [3.5, 0, 1.2], door: [0, 0, 5], hall: [0, 0, 2] });
  } else if (kind === 'vault') {
    // a bank vault: round door standing open, steel walls, shelves of note bundles, deposit boxes, trolleys
    const W = 12, D = 10, H = 4;
    room(scene, { w: W, d: D, h: H, floor: 'stonefloor', wall: o.wall || '#6d747c', ceiling: '#4e535a' });
    const steel = std('#9aa0a8', { metalness: 0.85, roughness: 0.3 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.22, 16, 48), steel); ring.position.set(-2.8, 1.9, -D / 2 + 0.15); scene.add(ring);
    const hole = new THREE.Mesh(new THREE.CircleGeometry(1.7, 48), std('#22252a')); hole.position.set(-2.8, 1.9, -D / 2 + 0.02); scene.add(hole);
    const door = new THREE.Group(); door.position.set(-2.8 + 1.75, 1.9, -D / 2 + 0.2); door.rotation.y = o.doorOpen ?? 1.2; door.userData.prop = true; scene.add(door);
    const leaf = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.5, 48), steel); leaf.rotation.x = Math.PI / 2; leaf.position.set(-1.65, 0, 0.25); leaf.castShadow = true; door.add(leaf);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, bo = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 10), steel); bo.rotation.z = Math.PI / 2; bo.position.set(-1.65 + Math.cos(a) * 1.65, Math.sin(a) * 1.4, 0.25); door.add(bo); }
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.05, 8, 24), std('#c9a24a', { metalness: 0.8, roughness: 0.3 })); wheel.position.set(-1.65, 0, 0.53); door.add(wheel);
    for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.05), wheel.material); sp.position.set(-1.65, 0, 0.53); sp.rotation.z = k * Math.PI / 3; door.add(sp); }
    shelf(scene, -W / 2 + 0.5, 0.5, 4, Math.PI / 2); shelf(scene, W / 2 - 0.5, 0.5, 4, -Math.PI / 2); shelf(scene, 3, -D / 2 + 0.5, 4, 0, 'cash_bag');
    // safe-deposit boxes on the right half of the back wall
    const dep = canvasTex(512, 384, (c) => { c.fillStyle = '#8e949c'; c.fillRect(0, 0, 512, 384); for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { c.fillStyle = '#b6bcc4'; c.fillRect(i * 64 + 4, j * 64 + 4, 56, 56); c.fillStyle = '#4a4e55'; c.fillRect(i * 64 + 26, j * 64 + 28, 12, 8); } });
    const dp = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), std('#fff', { map: dep, metalness: 0.6, roughness: 0.4 })); dp.position.set(W / 2 - 0.03, 2.0, -2.5); dp.rotation.y = -Math.PI / 2; scene.add(dp);
    put(scene, 'trolley', 1.2, -1.5, { load: 1 }, 0.3); put(scene, 'trolley', -1.0, 1.8, { load: 0.5 }, -0.6);
    for (const [x, z] of [[2.5, 1.5], [3.0, 1.9], [-4.2, -3.6]]) put(scene, 'cash_bag', x, z, {}, z, 1.1);
    put(scene, 'money_stack', -0.2, -3.6, { count: 18, seed: 4 });
    const cam = boxM(scene, 0.3, 0.18, 0.18, std('#eee'), W / 2 - 0.3, H - 0.4, D / 2 - 0.3, 0.8);
    light(scene, 0, 3.6, 0, '#e8f0ff', 10, 14); light(scene, -3, 3.6, -3, '#e8f0ff', 6, 10); light(scene, 3, 3.6, 2.5, '#e8f0ff', 6, 10);
    Object.assign(A, { door: [-2.8, 0, -3.6], shelves_left: [-4.6, 0, 0.5], shelves_right: [4.6, 0, 0.5], center: [0, 0, 0.5], trolley: [1.2, 0, -1.5], exit: [0, 0, 4.2] });
  } else if (kind === 'counting') {
    // cash counting room: long tables with bundles and counting machines, a running total on the wall, CCTV
    const W = 12, D = 10, H = 3.6;
    room(scene, { w: W, d: D, h: H, floor: 'stonefloor', wall: o.wall || '#c9cfc4', ceiling: '#e8eae4' });
    const upd = [];
    for (const [z, n] of [[-1.2, 3], [1.6, 3]]) {
      put(scene, 'table', 0, z, { w: 6, d: 1.2, color: '#d9d4c8' });
      for (let k = 0; k < n; k++) {
        const x = -2 + k * 2, ms = put(scene, 'money_stack', x - 0.4, z, { count: 9, seed: k + z * 3 }, 0, 1, 1.05);
        const mc = boxM(scene, 0.45, 0.3, 0.4, std('#30343a', { roughness: 0.4 }), x + 0.5, 1.2, z);
        const scr = canvasTex(128, 64, (c) => { c.fillStyle = '#0d1a10'; c.fillRect(0, 0, 128, 64); c.fillStyle = '#5dff7a'; c.font = '700 40px "Courier New", monospace'; c.fillText(String(100 * (k + 3)), 12, 46); });
        const sp = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), glowM(scr)); sp.position.set(x + 0.5, 1.3, z + 0.205); scene.add(sp);
        put(scene, 'chair', x, z + (z < 0 ? -0.9 : 0.9), {}, z < 0 ? Math.PI / 2 : -Math.PI / 2);
        put(scene, 'receipt', x + 0.1, z + 0.35, { flat: true, title: 'COUNT', lines: [['£20 x 100', '£2,000'], ['£10 x 300', '£3,000']], total: '£5,000', size: 0.6 }, 0, 1, 1.06);
      }
      put(scene, 'desk_lamp', 2.8, z - 0.3, {}, 0, 1, 1.05);
    }
    const ct = put(scene, 'counter', 0, -D / 2 + 0.1, { wall: true, label: o.label || 'COUNTED TODAY', from: o.from ?? 0, to: o.to ?? 4750000, dur: o.dur ?? 6, prefix: '£' }, -Math.PI / 2);
    upd.push((t) => ct.userData.update(t));
    shelf(scene, -W / 2 + 0.5, 0, 4, Math.PI / 2, 'cash_bag'); put(scene, 'trolley', 4.5, -3.5, { load: 1 }, 1.2);
    boxM(scene, 0.3, 0.18, 0.18, std('#eee'), -W / 2 + 0.3, H - 0.4, -D / 2 + 0.3, -0.8);
    poster(scene, ['COUNT TWICE', 'SIGN ONCE'], W / 2 - 0.03, 2.0, 0.5, -Math.PI / 2, 1.1, 1.4, '#fff1c4');
    ceilingPanels(scene, W, D, H, 3, '#f2fff4'); light(scene, 0, 3.2, -1.2, '#f4fff4', 6, 10); light(scene, 0, 3.2, 1.6, '#f4fff4', 6, 10);
    Object.assign(A, { table1: [0, 0, -2.2], table2: [0, 0, 2.6], wall_total: [0, 0, -3.8], shelves: [-4.8, 0, 0], door: [4, 0, 4.2] });
    return { anchors: A, indoor: true, update: (t) => upd.forEach(f => f(t)) };
  } else if (kind === 'police') {
    // police incident room: desks with monitors, an evidence board with photos and red string, filing cabinets
    const W = 14, D = 12, H = 3.6;
    room(scene, { w: W, d: D, h: H, floor: 'stonefloor', wall: o.wall || '#c8ccd0', ceiling: '#e9ebee' });
    for (const [x, z, ry] of [[-3, -0.5, 0], [0.5, -0.5, 0], [-3, 2.8, Math.PI], [0.5, 2.8, Math.PI]]) {
      put(scene, 'desk', x, z, {}, Math.PI / 2 + ry); monitor(scene, x + 0.3, 1.05, z - (ry ? -0.2 : 0.2), ry, ['#1f3a5f', '#2d4a2d', '#3a2b4a', '#1f3a5f'][Math.abs(Math.round(x)) % 4], 'CASE');
      put(scene, 'office_chair', x, z + (ry ? -1.0 : 1.0), { color: '#2b2f38' }, ry);
      const m = put(scene, 'mug', x - 0.6, z); m.position.y = 1.05;
    }
    // evidence board: cork, photos, notes, red string
    const ev = canvasTex(1024, 512, (c) => { c.fillStyle = '#b88a5a'; c.fillRect(0, 0, 1024, 512); const pins = [];
      for (let i = 0; i < 9; i++) { const x = 60 + (i % 5) * 190 + (i > 4 ? 90 : 0), y = 60 + Math.floor(i / 5) * 230; c.fillStyle = i % 3 ? '#f4f1e8' : '#fff7a8'; c.fillRect(x, y, 140, 160); c.fillStyle = i % 3 ? '#7a8088' : '#c9a24a'; c.fillRect(x + 12, y + 12, 116, 96); c.fillStyle = '#2b2b30'; c.fillRect(x + 12, y + 122, 90, 8); c.fillRect(x + 12, y + 138, 70, 8); pins.push([x + 70, y + 8]); }
      c.strokeStyle = '#d0202c'; c.lineWidth = 5; c.beginPath(); [0, 6, 2, 7, 4, 8, 1].forEach((k, i) => { const [x, y] = pins[k]; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.stroke(); pins.forEach(([x, y]) => { c.fillStyle = '#d0202c'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); });
      if (o.caseName) { c.fillStyle = '#fbfaf4'; c.fillRect(380, 210, 300, 80); c.fillStyle = '#1b1b22'; c.font = '900 40px "Archivo Black", "Be Vietnam Pro", sans-serif'; c.textAlign = 'center'; c.fillText(o.caseName, 530, 262); } });
    const evb = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), std('#fff', { map: ev, roughness: 0.9 })); evb.position.set(-1, 1.9, -D / 2 + 0.03); scene.add(evb);
    for (let k = 0; k < 4; k++) put(scene, 'cabinet', 4 + k * 0.7, -D / 2 + 0.4, {}, Math.PI);
    put(scene, 'document', -6.95, 1.8, { title: 'WANTED', lines: ['Information', 'call 101'], wall: true, height: 1.8 }, 0);
    boxM(scene, 0.35, 1.2, 0.35, std('#dfe6ee'), 6.3, 0.6, 3.5); boxM(scene, 0.3, 0.45, 0.3, new THREE.MeshStandardMaterial({ color: '#7fc3ff', transparent: true, opacity: 0.6 }), 6.3, 1.45, 3.5);
    put(scene, 'pot_plant', 6.3, -4.8); put(scene, 'papers', 0.6, -0.4, {}, 0, 1, 1.05);
    windowPlane(scene, 6.97, 2.1, 0, -Math.PI / 2, 3, 1.6, !!o.night);
    ceilingPanels(scene, W, D, H, 3, '#eef4ff'); light(scene, -1, 3.2, 0.5, '#eef4ff', 7, 12); light(scene, 3, 3.2, 3, '#eef4ff', 4, 10);
    if (o.siren) { const b = new THREE.PointLight('#3a6cff', 6, 10); b.position.set(5, 2.6, 4.5); scene.add(b); }
    Object.assign(A, { desk: [-3, 0, 0.6], desk2: [0.5, 0, 0.6], board: [-1, 0, -4.4], cabinets: [5, 0, -4.6], door: [5, 0, 5], window: [6, 0, 0] });
  } else if (kind === 'newsroom') {
    // TV studio: anchor desk, a wall of screens with the headline, studio cameras and lights
    const W = 16, D = 12, H = 4.5;
    room(scene, { w: W, d: D, h: H, floor: 'wood', wall: o.wall || '#1e2a44', ceiling: '#141a28' });
    const upd = [];
    const desk = boxM(scene, 4.2, 1.05, 1.1, std('#e9edf3', { roughness: 0.3, metalness: 0.2 }), 0, 0.53, -2.2);
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.7), glowM(canvasTex(720, 140, (c) => { c.fillStyle = o.accent || '#c8303c'; c.fillRect(0, 0, 720, 140); c.fillStyle = '#fff'; c.font = '900 80px "Archivo Black", "Be Vietnam Pro", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.name || 'NEWS 24', 360, 72); }))); logo.position.set(0, 0.55, -1.64); scene.add(logo);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const tv = put(scene, 'tv', (i - 1) * 2.0, -D / 2 + 0.1, { wall: true, height: 2.0 + j * 1.15, size: 1.1, text: [].concat(o.headline || 'BREAKING NEWS'), ticker: o.ticker || 'LIVE', label: j ? 'LIVE' : 'BREAKING', picture: false }, -Math.PI / 2); upd.push((t) => tv.userData.update(t)); }
    const tripod = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.userData.prop = true; scene.add(g); for (let k = 0; k < 3; k++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.5, 6), std('#222')); const a = k / 3 * Math.PI * 2; l.position.set(Math.cos(a) * 0.25, 0.72, Math.sin(a) * 0.25); l.rotation.z = Math.cos(a) * 0.25; l.rotation.x = -Math.sin(a) * 0.25; g.add(l); } const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.45), std('#2c2f36', { roughness: 0.4 })); b.position.y = 1.65; g.add(b); const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.4, 16), std('#111')); lens.rotation.z = Math.PI / 2; lens.position.set(-0.5, 1.65, 0); g.add(lens); const tally = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff2a2a' })); tally.position.set(-0.2, 1.92, 0); g.add(tally); };
    tripod(-2.5, 2.8, -Math.PI / 2 + 0.5); tripod(2.5, 2.8, -Math.PI / 2 - 0.5);
    for (const x of [-6, 6]) { const g = new THREE.Group(); g.position.set(x, 0, 1); g.userData.prop = true; scene.add(g); boxM(g, 0.05, 2.6, 0.05, std('#222'), 0, 1.3, 0); const hd = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), std('#222')); hd.position.y = 2.7; g.add(hd); const sl = new THREE.SpotLight('#fff3e0', 40, 16, 0.5, 0.5, 1.2); sl.position.set(x, 2.7, 1); sl.target.position.set(0, 1.4, -2.2); scene.add(sl, sl.target); }
    for (const x of [-6.5, 6.5]) { put(scene, 'desk', x, -3, {}, Math.PI / 2); monitor(scene, x, 1.05, -3.3, 0, '#3a2b4a', 'EDIT'); put(scene, 'office_chair', x, -2, { color: '#1b1b22' }, 0); }
    const ch = put(scene, 'office_chair', 0, -3.1, { color: '#1b1b22' }, 0);
    light(scene, 0, 4, -1, '#e8eeff', 4, 12);
    Object.assign(A, { anchor: [0, 0, -3.0], desk: [0, 0, -1.4], tvwall: [0, 0, -5.2], studio_floor: [0, 0, 1.5], cameras: [0, 0, 2.8] });
    return { anchors: A, indoor: true, update: (t) => upd.forEach(f => f(t)) };
  } else if (kind === 'home') {
    // a living room with a kitchen corner: sofa, coffee table, TV on (o.tvText), rug, lamp, fridge, window
    const W = 12, D = 10, H = 3.2;
    room(scene, { w: W, d: D, h: H, floor: 'wood', wall: o.wall || '#e6d6bf', ceiling: '#f4eee4' });
    const upd = [], fab = std(o.sofa || '#6b4a7a', { roughness: 0.95 });
    boxM(scene, 2.6, 0.45, 1.0, fab, -0.5, 0.35, 1.6); boxM(scene, 2.6, 0.7, 0.25, fab, -0.5, 0.75, 2.05); for (const x of [-1.85, 0.85]) boxM(scene, 0.25, 0.6, 1.0, fab, x, 0.5, 1.6);
    for (const x of [-1.2, 0.2]) boxM(scene, 0.5, 0.35, 0.18, std('#f2c14e', { roughness: 0.95 }), x, 0.75, 1.85, 0.1);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4), std('#b5523b', { roughness: 1 })); rug.rotation.x = -Math.PI / 2; rug.position.set(-0.5, 0.01, 0.4); scene.add(rug);
    boxM(scene, 1.4, 0.08, 0.7, std('#7a5432'), -0.5, 0.42, 0.3); for (const [x, z] of [[-1.1, 0.0], [0.1, 0.0], [-1.1, 0.6], [0.1, 0.6]]) boxM(scene, 0.06, 0.4, 0.06, std('#5a3b26'), x, 0.2, z);
    put(scene, 'mug', -0.8, 0.3, {}, 0, 1, 0.46); put(scene, 'newspaper', -0.2, 0.35, { flat: true, size: 0.5, text: [].concat(o.paper || 'NEWS') }, 0.4, 1, 0.47);
    const tv = put(scene, 'tv', -0.5, -2.6, { text: [].concat(o.tvText || 'LIVE NEWS'), ticker: o.ticker || 'LIVE', size: 1.0 }, -Math.PI / 2); upd.push((t) => tv.userData.update(t));
    boxM(scene, 2.0, 0.5, 0.5, std('#3a2a1e'), -0.5, 0.25, -2.6);
    put(scene, 'lamp', -2.6, 2.1, { h: 1.7, on: true }); put(scene, 'bookshelf', -W / 2 + 0.35, -1, {}, Math.PI / 2); put(scene, 'pot_plant', 2.0, 2.2);
    // kitchen corner on the +x side
    const k = std('#f1ece2', { roughness: 0.5 }); boxM(scene, 0.7, 0.95, 3.4, k, W / 2 - 0.4, 0.48, -2.3); boxM(scene, 0.75, 0.05, 3.45, std('#4a4e55', { roughness: 0.3 }), W / 2 - 0.4, 0.97, -2.3);
    boxM(scene, 0.8, 1.9, 0.75, std('#e9edf0', { metalness: 0.3, roughness: 0.3 }), W / 2 - 0.45, 0.95, 0.0);
    put(scene, 'mug', W / 2 - 0.4, -1.8, {}, 0, 1, 1.0); boxM(scene, 0.2, 0.25, 0.2, std('#c8303c'), W / 2 - 0.4, 1.12, -2.9);
    for (const [x, y] of [[-3.5, 2.0], [2.5, 2.1]]) { const f = boxM(scene, 0.8, 0.6, 0.04, std('#3a2a1e'), x, y, -D / 2 + 0.04); const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.46), std(x < 0 ? '#8cb8d8' : '#d8b48c')); pic.position.set(x, y, -D / 2 + 0.07); scene.add(pic); }
    windowPlane(scene, -W / 2 + 0.03, 1.8, 2.2, Math.PI / 2, 2, 1.4, !!o.night);
    light(scene, -0.5, 2.9, 0.5, '#ffdcae', o.night ? 6 : 4, 10); if (o.night) light(scene, -2.6, 1.6, 2.1, '#ffb870', 3, 6);
    Object.assign(A, { sofa: [-0.5, 0, 1.4], tv: [-0.5, 0, -2.3], coffee_table: [-0.5, 0, 0.3], kitchen: [W / 2 - 1.2, 0, -2.3], fridge: [W / 2 - 1.2, 0, 0], window: [-W / 2 + 1, 0, 2.2] });
    return { anchors: A, indoor: true, update: (t) => upd.forEach(f => f(t)) };
  } else if (kind === 'throne') {
    const W = 18, D = 34, H = 11;
    room(scene, { w: W, d: D, h: H, floor: 'stonefloor', wall: '#b8ab95', ceiling: '#6b5a48' });
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(4, D - 6), std('#fff', { map: groundTex('carpet', 2) })); carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, 0.03, 2); scene.add(carpet);
    const dais = new THREE.Mesh(new THREE.BoxGeometry(8, 0.8, 5), std('#a39882')); dais.position.set(0, 0.4, -D / 2 + 3.5); dais.receiveShadow = true; scene.add(dais);
    const th = put(scene, 'throne', 0, -D / 2 + 3, { color: o.color || '#9c1f2e' }, Math.PI / 2, 1.3); th.position.y = 0.8;
    for (let z = -12; z <= 12; z += 6) for (const x of [-6, 6]) { put(scene, 'column', x, z, { height: H, color: '#cfc3ad' }); put(scene, 'banner', x * 1.4, z + 3, { h: 8, color: o.color || '#9c1f2e' }); }
    for (let z = -10; z <= 12; z += 7) for (const x of [-8.6, 8.6]) bulb(scene, x, 4, z, '#ff9a4a', 10, 12);
    Object.assign(A, { throne: [0, 0.8, -D / 2 + 3], hall: [0, 0, 4], entrance: [0, 0, D / 2 - 3] });
  } else if (kind === 'bunker') {
    room(scene, { w: 14, d: 12, h: 3.6, floor: 'stonefloor', wall: '#6f7466', ceiling: '#4c5048' });
    put(scene, 'table', 0, 0, { w: 4, d: 2.4, map: true, color: '#4a3826' });
    for (const [x, z] of [[-3, -4], [3, -4], [-5, 3]]) put(scene, 'crate', x, z, { size: 1 });
    put(scene, 'sandbags', -6.5, 0, { length: 6 }, Math.PI / 2);
    const lamp = bulb(scene, 0, 3.1, 0, '#ffcf7a', 14, 12);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.4, 16, 1, true), std('#2b2f2a', { side: THREE.DoubleSide })); shade.position.set(0, 3.3, 0); scene.add(shade);
    Object.assign(A, { map_table: [0, 0, 0], beside_table: [1.6, 0, 1.6], wall: [0, 0, -5.5] });
  } else if (kind === 'tavern') {
    room(scene, { w: 16, d: 14, h: 4.2, floor: 'wood', wall: '#8a6a48', ceiling: '#4a3424' });
    for (const [x, z] of [[-3, -2], [3, -2], [-3, 3], [3, 3]]) { put(scene, 'table', x, z, { w: 2, d: 1.2 }); put(scene, 'barrel', x + 1.4, z); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 8), std('#5a3b26')); bar.position.set(6.5, 0.6, 0); bar.castShadow = true; scene.add(bar);
    put(scene, 'campfire', -6.5, -5); bulb(scene, -6.5, 0.8, -5, '#ff8a3c', 20, 12); bulb(scene, 0, 3.6, 0, '#ffb35a', 10, 14);
    Object.assign(A, { bar: [5.5, 0, 0], tables: [0, 0, 0], fireplace: [-5.5, 0, -4] });
  } else if (kind === 'lab') {
    room(scene, { w: 14, d: 12, h: 4, floor: 'stonefloor', wall: '#e8eef0', ceiling: '#f4f6f6' });
    for (const z of [-3, 2]) { put(scene, 'table', 0, z, { w: 5, d: 1.4, color: '#e9ecef' }); for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.45, 12), std(['#7fd8ff', '#9be27a', '#ff8ab0'][k % 3], { transparent: true, opacity: 0.8, emissive: ['#2a7fa0', '#3f8a2a', '#a03a60'][k % 3], emissiveIntensity: 0.4 })); f.position.set(-2 + k, 1.28, z); scene.add(f); } }
    windowPlane(scene, -6.97, 2.2, 0, Math.PI / 2, 4, 2); bulb(scene, 0, 3.7, 0, '#f4f8ff', 12);
    Object.assign(A, { bench: [0, 0, -1.6], window: [-6, 0, 0] });
  } else if (kind === 'classroom') {
    room(scene, { w: 16, d: 14, h: 4, floor: 'wood', wall: '#e9dfc6' });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.6), std('#24443a')); board.position.set(0, 2.2, -6.95); scene.add(board);
    for (let i = -1; i <= 1; i++) for (let j = 0; j < 3; j++) { put(scene, 'table', i * 4, j * 3.2 - 0.5, { w: 1.8, d: 1 }); put(scene, 'chair', i * 4, j * 3.2 + 0.6, {}, -Math.PI / 2); }
    windowPlane(scene, 7.97, 2.2, 0, -Math.PI / 2, 4, 2); bulb(scene, 0, 3.7, 0, '#fff4e0', 12);
    Object.assign(A, { blackboard: [0, 0, -5.5], desks: [0, 0, 2] });
  } else if (kind === 'cell') {
    room(scene, { w: 8, d: 8, h: 3.6, floor: 'stonefloor', wall: '#8e877b', ceiling: '#6e675d' });
    for (let x = -3.5; x <= 3.5; x += 0.5) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.6, 6), std('#3a3a3a', { metalness: 0.7 })); b.position.set(x, 1.8, 3.9); scene.add(b); }
    windowPlane(scene, 0, 2.8, -3.97, 0, 0.8, 0.6, true); bulb(scene, 0, 3.2, 0, '#ffd9a0', 6, 8);
    Object.assign(A, { cell: [0, 0, 0], bars: [0, 0, 3.5] });
  }
  return { anchors: A, indoor: true };
};
