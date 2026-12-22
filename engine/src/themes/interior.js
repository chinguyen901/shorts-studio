import * as THREE from 'three';
import { groundTex, canvasTex, rng, photoTex } from '../core/textures.js';
import { PROPS, std } from '../props/index.js';
import { THEMES } from './outdoor.js';

// Interiors: a room box (camera stays inside), warm practical lights, no sky.
// o.room: office | throne | bunker | tavern | lab | classroom | cell ; o.size [w, d, h]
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
const put = (scene, type, x, z, o = {}, ry = 0, s = 1) => { const p = PROPS[type](o); p.position.set(x, 0, z); p.rotation.y = ry; p.scale.setScalar(s); scene.add(p); return p; };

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
