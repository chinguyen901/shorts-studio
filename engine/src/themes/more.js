import * as THREE from 'three';
import { rng, groundTex, canvasTex, textTex } from '../core/textures.js';
import { PROPS, std, gableGeo } from '../props/index.js';
import { THEMES, water } from './outdoor.js';
import { pickModel } from '../core/assets.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// lumpy leaf clump (displaced, smooth-shaded) used by broadleaf canopies
function clump(rad, k) { const geo = mergeVertices(new THREE.IcosahedronGeometry(rad, 3)), p = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + Math.sin(v.x * 3 + k) * Math.cos(v.y * 2.6 + k) * Math.sin(v.z * 3.4) * 0.16 + Math.sin(v.x * 9 + v.z * 7) * 0.04; p.setXYZ(i, v.x * n, v.y * n, v.z * n); } geo.computeVertexNormals(); return geo; }

// More worlds: forest, jungle, snow, beach, east_asia, frontier, trenches.
// Each one uses real downloaded models when present (engine/assets, by "kind"), else procedural ones.

const cyl = (a, b, h, s = 10) => new THREE.CylinderGeometry(a, b, h, s);
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent && parent.add(m); return m; }
// merge a static prop's meshes by material: hundreds of planks/sandbags become a few draw calls (much faster renders)
function bake(g) {
  const byMat = new Map(), keep = [];
  for (const c of g.children) {
    if (!c.isMesh || c.children.length || !c.geometry.index) { keep.push(c); continue; }
    c.updateMatrix(); const geo = c.geometry.clone().applyMatrix4(c.matrix); for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k);
    if (!byMat.has(c.material)) byMat.set(c.material, []); byMat.get(c.material).push(geo);
  }
  if (g.children.length - keep.length < 4) return g;
  g.clear(); keep.forEach(k => g.add(k));
  for (const [mat, geos] of byMat) { const merged = mergeGeometries(geos, false); if (!merged) continue; const m = new THREE.Mesh(merged, mat); m.castShadow = !mat.transparent; m.receiveShadow = true; g.add(m); }
  return g;
}
function finish(g) { g.traverse(o => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true; } }); return bake(g); }
function ground(scene, kind, rep = 140, tint) { const t = groundTex(kind, 3); t.repeat.set(rep, rep); const m = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400, 1, 1), std('#fff', { map: t, bumpMap: t, bumpScale: 1.0, roughness: 0.97 })); if (tint) m.material.color.set(tint); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; scene.add(m); return m; }
function patch(scene, kind, x, z, s, seed, y = 0.02) { const t = groundTex(kind, seed); t.repeat.set(s / 8, s / 8); const sh = new THREE.Shape(); const r = rng(seed); for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI * 2, rr = s * (0.6 + r() * 0.5); k ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), std('#fff', { map: t, roughness: 0.97 })); m.geometry.attributes.uv.array.forEach((v, i, arr) => { arr[i] = v / s; }); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; }
// a prop (real downloaded model of the same kind if present, else procedural)
function place(scene, kind, fallback, x, z, r, opts = {}) {
  const m = PROPS[fallback](opts); // PROPS swaps in a downloaded model of that kind when there is one
  m.position.set(x, opts.y || 0, z); m.rotation.y = opts.rot ?? r() * Math.PI * 2; const s = opts.scale ?? 1; m.scale.multiplyScalar(s * (opts.jitter ? 0.85 + r() * 0.3 : 1)); scene.add(m); return m;
}
// distant mountain ridges: noisy silhouette bands in layers, each further one paler (aerial perspective)
function hills(scene, color, r, R = 160, n = 3, h = 40, haze = '#c9d6e2') {
  for (let L = 0; L < n; L++) {
    const rad = R * (1 + L * 0.6), N = 220, ph = [r() * 6, r() * 6, r() * 6, r() * 6], hh = h * (1 + L * 0.5);
    const col = new THREE.Color(color).lerp(new THREE.Color(haze), 0.18 + L * 0.27), dark = col.clone().multiplyScalar(0.72);
    const pos = [], cols = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const a = i / N * Math.PI * 2, nz = 0.5 + 0.28 * Math.sin(a * 3 + ph[0]) + 0.16 * Math.sin(a * 7 + ph[1]) + 0.08 * Math.sin(a * 17 + ph[2]) + 0.04 * Math.sin(a * 41 + ph[3]);
      const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      pos.push(x, -4, z, x, hh * Math.max(0.12, nz), z); cols.push(dark.r, dark.g, dark.b, col.r, col.g, col.b);
      if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: L === 0 })); m.renderOrder = -1; m.userData.noAO = true; scene.add(m);
  }
}
function scatter(n, r, minR, maxR, keep = []) { const pts = []; let guard = 0; while (pts.length < n && guard++ < n * 20) { const a = r() * Math.PI * 2, d = minR + Math.sqrt(r()) * (maxR - minR), x = Math.cos(a) * d, z = Math.sin(a) * d; if (keep.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr)) continue; pts.push([x, z]); } return pts; }

// ---------------- extra procedural props ----------------
Object.assign(PROPS, {
  fir(o = {}) { const g = new THREE.Group(), s = o.size || 1, r = rng(o.seed || 4), m = std(o.color || '#2d5a3a', { roughness: 0.9, flatShading: true }); mesh(cyl(0.18 * s, 0.3 * s, 3 * s, 7), std('#4d3527'), 0, 1.5 * s, 0, g); for (let k = 0; k < 6; k++) { const c = mesh(new THREE.ConeGeometry((2.2 - k * 0.32) * s, 2.2 * s, 9), m, (r() - 0.5) * 0.1, (2.2 + k * 1.15) * s, (r() - 0.5) * 0.1, g); c.rotation.y = r() * 3; if (o.snow) mesh(new THREE.ConeGeometry((1.9 - k * 0.3) * s, 0.8 * s, 9), std('#dbe3ec', { roughness: 1 }), 0, (2.9 + k * 1.15) * s, 0, g); } return finish(g); },
  bush(o = {}) { const g = new THREE.Group(), r = rng(o.seed || 6), s = o.size || 1; for (let k = 0; k < 5; k++) mesh(new THREE.IcosahedronGeometry((0.5 + r() * 0.4) * s, 1), std(o.color || ['#4c7d3a', '#3f6e33', '#5a8a42'][k % 3], { roughness: 0.9, flatShading: true }), (r() - 0.5) * s, (0.35 + r() * 0.3) * s, (r() - 0.5) * s, g); return finish(g); },
  fern(o = {}) { const g = new THREE.Group(), r = rng(o.seed || 8), m = std(o.color || '#3f7a35', { side: THREE.DoubleSide, roughness: 0.8 }); for (let k = 0; k < 9; k++) { const l = mesh(new THREE.PlaneGeometry(0.3, 1.2), m, 0, 0, 0, g); l.geometry.translate(0, 0.6, 0); l.rotation.set(0.9 + r() * 0.4, k / 9 * Math.PI * 2, 0, 'YXZ'); } return g; },
  log(o = {}) { const g = new THREE.Group(), L = o.length || 4; const l = mesh(cyl(0.28, 0.32, L, 12), std('#5b4432', { roughness: 0.95 }), 0, 0.3, 0, g); l.rotation.z = Math.PI / 2; return finish(g); },
  stump(o = {}) { const g = new THREE.Group(); mesh(cyl(0.4, 0.5, 0.6, 12), std('#5b4432'), 0, 0.3, 0, g); mesh(cyl(0.38, 0.38, 0.02, 12), std('#c49a6c'), 0, 0.61, 0, g); return finish(g); },
  jungle_tree(o = {}) { const g = new THREE.Group(), r = rng(o.seed || 9), s = o.size || 1, h = (10 + r() * 6) * s; mesh(cyl(0.3 * s, 0.6 * s, h, 9), std('#6b5a48', { roughness: 0.95 }), 0, h / 2, 0, g); for (let k = 0; k < 4; k++) { const rt = mesh(cyl(0.05 * s, 0.25 * s, 2.5 * s, 6), std('#6b5a48'), Math.cos(k * 1.6) * 0.7 * s, 0.9 * s, Math.sin(k * 1.6) * 0.7 * s, g); rt.rotation.set(Math.sin(k * 1.6) * 0.6, 0, -Math.cos(k * 1.6) * 0.6); }
    for (let k = 0; k < 9; k++) { const c = mesh(clump((1.9 + r() * 1.3) * s, k), std(['#2f6b2e', '#3b7d35', '#28592a', '#46883a'][k % 4], { roughness: 0.85 }), (r() - 0.5) * 4 * s, h + (r() - 0.3) * 1.5 * s, (r() - 0.5) * 4 * s, g); c.scale.y = 0.55; }
    for (let k = 0; k < 5; k++) mesh(cyl(0.03, 0.03, h * 0.6, 4), std('#3e6a2e'), (r() - 0.5) * 3 * s, h * 0.65, (r() - 0.5) * 3 * s, g); return finish(g); },
  bamboo(o = {}) { const g = new THREE.Group(), r = rng(o.seed || 12); for (let k = 0; k < 9; k++) { const h = 6 + r() * 4, x = (r() - 0.5) * 2, z = (r() - 0.5) * 2; mesh(cyl(0.06, 0.07, h, 7), std('#7fa24a', { roughness: 0.6 }), x, h / 2, z, g); for (let j = 1; j < h; j += 0.8) mesh(cyl(0.08, 0.08, 0.05, 7), std('#5f7f38'), x, j, z, g); const lf = mesh(new THREE.IcosahedronGeometry(0.8, 0), std('#5c8f3a', { flatShading: true }), x, h, z, g); lf.scale.set(1, 0.4, 1); } return finish(g); },
  pagoda(o = {}) { const g = new THREE.Group(), tiers = o.tiers || 3, wall = std(o.wall || '#b8362e', { roughness: 0.7 }), roof = std(o.roof || '#3a3a44', { roughness: 0.6 }), wood = std('#f1e6cf'); let y = 0;
    mesh(new THREE.BoxGeometry(9, 0.8, 9), std('#9a948a'), 0, 0.4, 0, g); y = 0.8;
    for (let k = 0; k < tiers; k++) { const s = 6 - k * 1.3; mesh(new THREE.BoxGeometry(s, 2.8, s), wall, 0, y + 1.4, 0, g); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) mesh(new THREE.BoxGeometry(dx ? 0.05 : s * 0.5, 1.6, dz ? 0.05 : s * 0.5), wood, dx * s / 2, y + 1.5, dz * s / 2, g);
      const rf = new THREE.CylinderGeometry(0.3, s * 0.95, 1.4, 4, 1); rf.rotateY(Math.PI / 4); const rm = mesh(rf, roof, 0, y + 3.4, 0, g); rm.scale.set(1, 1, 1);
      for (const a of [0, 1, 2, 3]) { const tip = mesh(new THREE.ConeGeometry(0.18, 0.9, 6), roof, Math.cos(a * Math.PI / 2 + Math.PI / 4) * s * 0.92, y + 2.95, Math.sin(a * Math.PI / 2 + Math.PI / 4) * s * 0.92, g); tip.rotation.z = Math.PI / 3; }
      y += 3.9; }
    mesh(cyl(0.08, 0.12, 2.5, 8), std('#c9a24a', { metalness: 0.8, roughness: 0.3 }), 0, y + 1.0, 0, g); return finish(g); },
  torii(o = {}) { const g = new THREE.Group(), red = std(o.color || '#c8302c', { roughness: 0.5 }), blk = std('#1d1d22'); for (const z of [-2.2, 2.2]) mesh(cyl(0.22, 0.26, 5.5, 12), red, 0, 2.75, z, g); const top = mesh(new THREE.BoxGeometry(0.45, 0.35, 6.4), blk, 0, 5.7, 0, g); mesh(new THREE.BoxGeometry(0.4, 0.3, 5.6), red, 0, 5.35, 0, g); mesh(new THREE.BoxGeometry(0.3, 0.25, 5.2), red, 0, 4.4, 0, g); return finish(g); },
  paper_lantern(o = {}) { const g = new THREE.Group(); mesh(new THREE.SphereGeometry(0.2, 14, 10), std(o.color || '#e8453c', { emissive: o.color || '#e8453c', emissiveIntensity: o.on ? 1.2 : 0.2, roughness: 0.6 }), 0, o.h || 2.6, 0, g).scale.y = 1.3; return finish(g); },
  asian_house(o = {}) { const g = new THREE.Group(), w = o.w || 8, d = o.d || 6, wall = std('#efe6d4', { roughness: 0.9 }), wood = std('#5a3b26'); mesh(new THREE.BoxGeometry(d, 3.2, w), wall, 0, 1.8, 0, g); mesh(new THREE.BoxGeometry(d + 0.4, 0.4, w + 0.4), std('#8a8378'), 0, 0.2, 0, g);
    for (let k = 0; k <= 4; k++) for (const z of [w / 2 + 0.02, -w / 2 - 0.02]) mesh(new THREE.BoxGeometry(0.15, 3.2, 0.06), wood, -d / 2 + k * d / 4, 1.8, z, g);
    const rf = mesh(gableGeo(w + 2.2, 2.0, d + 2.2), std(o.roof || '#3d3f4a', { roughness: 0.6, flatShading: true }), 0, 3.4, 0, g); return finish(g); },
  cabin(o = {}) { const g = new THREE.Group(), w = o.w || 7, d = o.d || 6, wood = std('#7a5432', { roughness: 0.9 }); for (let k = 0; k < 9; k++) { for (const z of [w / 2, -w / 2]) { const l = mesh(cyl(0.18, 0.18, d + 0.6, 8), wood, 0, 0.2 + k * 0.34, z, g); l.rotation.z = Math.PI / 2; } for (const x of [d / 2, -d / 2]) { const l = mesh(cyl(0.18, 0.18, w + 0.6, 8), wood, x, 0.37 + k * 0.34, 0, g); l.rotation.x = Math.PI / 2; } }
    mesh(gableGeo(w + 1.2, 2.0, d + 1.0), std(o.roof || '#4a3a30', { flatShading: true }), 0, 3.2, 0, g); mesh(new THREE.BoxGeometry(0.1, 2.0, 1.1), std('#3a2a1e'), d / 2 + 0.2, 1.0, 0, g); mesh(new THREE.BoxGeometry(0.8, 2.0, 0.8), std('#8a8378'), -d / 3, 3.8, w / 4, g); if (o.snow) mesh(gableGeo(w + 1.3, 2.05, d + 1.1), std('#dbe3ec', { roughness: 1 }), 0, 3.32, 0, g).scale.set(1, 0.98, 1); return finish(g); },
  saloon(o = {}) { const g = new THREE.Group(), w = o.w || 9, d = o.d || 8, wood = std(o.color || '#a87a4f', { roughness: 0.9 }); mesh(new THREE.BoxGeometry(d, 5, w), wood, 0, 2.5, 0, g); mesh(new THREE.BoxGeometry(0.3, 2.2, w), wood, d / 2, 6.1, 0, g);
    const t = textTex([o.text || 'SALOON'], { w: 1024, h: 220, bg: '#5a3b26', fg: '#f2d27a', size: 150 }); const s = mesh(new THREE.PlaneGeometry(w * 0.8, 1.6), new THREE.MeshStandardMaterial({ map: t }), d / 2 + 0.17, 6.1, 0, g); s.rotation.y = Math.PI / 2;
    mesh(new THREE.BoxGeometry(2.5, 0.12, w), wood, d / 2 + 1.25, 3.3, 0, g); for (const z of [-w / 2 + 0.3, 0, w / 2 - 0.3]) mesh(cyl(0.1, 0.1, 3.3, 8), wood, d / 2 + 2.4, 1.65, z, g); mesh(new THREE.BoxGeometry(2.6, 0.2, w), std('#7a5432'), d / 2 + 1.3, 0.1, 0, g);
    for (const z of [-w / 4, w / 4]) mesh(new THREE.BoxGeometry(0.06, 1.4, 1.6), std('#2b3540', { roughness: 0.2 }), d / 2 + 0.02, 2.3, z, g); mesh(new THREE.BoxGeometry(0.06, 1.2, 1.4), std('#5a3b26'), d / 2 + 0.03, 1.4, 0, g); return finish(g); },
  water_tower(o = {}) { const g = new THREE.Group(), wood = std('#8a6a48'); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) mesh(new THREE.BoxGeometry(0.2, 6, 0.2), wood, x * 1.3, 3, z * 1.3, g); mesh(cyl(1.8, 1.8, 2.6, 16), wood, 0, 7.3, 0, g); mesh(new THREE.ConeGeometry(2, 1.2, 16), std('#5a3b26'), 0, 9.2, 0, g); return finish(g); },
  cactus(o = {}) { const g = new THREE.Group(), m = std('#5f8a4a', { roughness: 0.8 }), h = o.h || 3.5; mesh(cyl(0.3, 0.35, h, 10), m, 0, h / 2, 0, g); mesh(new THREE.SphereGeometry(0.3, 10, 8), m, 0, h, 0, g); for (const s of [-1, 1]) { mesh(cyl(0.2, 0.2, 1.2, 8), m, s * 0.7, h * 0.55, 0, g); const a = mesh(cyl(0.2, 0.2, 0.7, 8), m, s * 0.4, h * 0.42, 0, g); a.rotation.z = Math.PI / 2; mesh(new THREE.SphereGeometry(0.2, 8, 6), m, s * 0.7, h * 0.55 + 0.6, 0, g); } return finish(g); },
  wagon(o = {}) { const g = new THREE.Group(), wood = std('#8a6a48'); mesh(new THREE.BoxGeometry(3.4, 0.7, 1.6), wood, 0, 1.1, 0, g); const cover = new THREE.CylinderGeometry(0.95, 0.95, 3.2, 14, 1, true, 0, Math.PI); cover.rotateZ(Math.PI / 2); mesh(cover, std('#efe6cf', { side: THREE.DoubleSide }), 0, 1.45, 0, g); const wh = new THREE.TorusGeometry(0.55, 0.06, 6, 16); for (const [x, z] of [[1.1, 0.85], [1.1, -0.85], [-1.1, 0.85], [-1.1, -0.85]]) mesh(wh, std('#5a3b26'), x, 0.6, z, g); return finish(g); },
  hut(o = {}) { const g = new THREE.Group(); mesh(cyl(2.2, 2.4, 2.4, 14), std('#b89a6a', { roughness: 1 }), 0, 1.2, 0, g); mesh(new THREE.ConeGeometry(3.2, 2.6, 14), std('#c7a55a', { roughness: 1, flatShading: true }), 0, 3.6, 0, g); mesh(new THREE.BoxGeometry(0.1, 1.6, 1.0), std('#3a2a1e'), 2.3, 0.8, 0, g); return finish(g); },
  boat(o = {}) { const g = new THREE.Group(), L = o.length || 4; const hg = new THREE.CylinderGeometry(0.9, 0.5, L, 10, 1, false, Math.PI / 2, Math.PI); hg.rotateZ(Math.PI / 2); const h = mesh(hg, std(o.color || '#8a5a32'), 0, 0.6, 0, g); h.scale.set(1, 0.7, 0.9); for (let k = -1; k <= 1; k++) mesh(new THREE.BoxGeometry(0.25, 0.06, 1.4), std('#6b4a2d'), k * 1.0, 0.55, 0, g); return finish(g); },
  ball(o = {}) { const g = new THREE.Group(), s = o.size || 0.24; const t = canvasTex(256, 128, (c) => { c.fillStyle = o.color || '#e8dcc0'; c.fillRect(0, 0, 256, 128); c.strokeStyle = '#6b4a2d'; c.lineWidth = 4; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(k * 43, 0); c.bezierCurveTo(k * 43 + 20, 40, k * 43 - 20, 88, k * 43, 128); c.stroke(); } }); mesh(new THREE.SphereGeometry(s, 20, 14), std('#fff', { map: t, roughness: 0.7 }), 0, s, 0, g); return finish(g); },
  trench(o = {}) { const g = new THREE.Group(), L = o.length || 20, r = rng(o.seed || 2), mud = std('#5a4836', { roughness: 1 }), wood = std('#6b5240', { roughness: 0.95 }), bag = std('#b9a57a', { roughness: 0.95 });
    for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(L, 1.4, 1.6), mud, 0, 0.7, s * 1.7, g); for (let x = -L / 2; x < L / 2; x += 0.9) { const pl = mesh(new THREE.BoxGeometry(0.22, 1.5, 0.08), wood, x, 0.75, s * 0.88, g); pl.rotation.z = (r() - 0.5) * 0.1; } for (let x = -L / 2; x < L / 2; x += 0.75) mesh(new THREE.BoxGeometry(0.7, 0.28, 0.45), bag, x + (r() - 0.5) * 0.1, 1.5, s * 1.4, g); }
    for (let x = -L / 2; x < L / 2; x += 0.45) mesh(new THREE.BoxGeometry(0.35, 0.05, 1.6), wood, x, 0.03, 0, g); return finish(g); },
});

// ---------------- FOREST: pines, firs, logs, ferns, mossy clearing, river ----------------
THEMES.forest = (scene, o = {}) => {
  const r = rng(o.seed || 31), snow = !!o.snow;
  ground(scene, snow ? 'snow' : 'grass', 140, snow ? null : '#8fb07a');
  for (let i = 0; i < 30; i++) patch(scene, snow ? 'snow' : 'dirt', (r() - 0.5) * 160, (r() - 0.5) * 160, 3 + r() * 6, i + 3);
  patch(scene, snow ? 'snow' : 'dirt', 0, 0, o.clearing ?? 14, 99, 0.025);
  const keep = [[0, 0, (o.clearing ?? 14) + 2]];
  for (const [x, z] of scatter(o.trees ?? 260, r, 12, 220, keep)) { const k = r(); place(scene, k < 0.5 ? 'tree_pine' : 'tree_fir', 'fir', x, z, r, { size: 0.9 + r() * 0.8, snow, jitter: true, seed: Math.floor(r() * 99) }); }
  for (const [x, z] of scatter(80, r, 8, 90, keep)) place(scene, 'bush', 'bush', x, z, r, { size: 0.8 + r() * 0.8, color: snow ? '#d4dde8' : undefined, seed: Math.floor(r() * 99) });
  if (!snow) for (const [x, z] of scatter(120, r, 4, 60)) place(scene, 'fern', 'fern', x, z, r, { seed: Math.floor(r() * 99) });
  for (const [x, z] of scatter(14, r, 6, 50, keep)) place(scene, 'log', r() < 0.5 ? 'log' : 'stump', x, z, r, { length: 3 + r() * 3 });
  for (const [x, z] of scatter(18, r, 6, 90, keep)) place(scene, 'rock', 'rock', x, z, r, { size: 0.6 + r() * 1.6, color: '#7d7a72' });
  let up = null; if (o.river !== false) { up = water(scene, { size: 1400, at: [0, 0], color: snow ? '#7b9cb6' : '#3d7a8a', seg: 40, y: 0.05 }); const wm = scene.children[scene.children.length - 1]; wm.scale.set(0.012, 1, 1); wm.position.x = 24; }
  hills(scene, snow ? '#b8c6d6' : '#3f6a44', r, 170, 3, snow ? 70 : 45, snow ? '#e8eef4' : '#c9d8e0');
  return { exposure: snow ? 0.82 : undefined, anchors: { clearing: [0, 0, 0], edge: [10, 0, 0], river: [22, 0, 0], path: [0, 0, 8] }, update: up };
};
THEMES.snow = (scene, o = {}) => {
  const res = THEMES.forest(scene, { ...o, snow: true, river: false });
  const r = rng((o.seed || 5) + 9);
  for (const [x, z] of [[-14, -6], [-12, 10], [16, -12]]) { const c = PROPS.cabin({ snow: true }); c.position.set(x, 0, z); c.rotation.y = Math.atan2(-x, -z) + Math.PI / 2; scene.add(c); }
  return { ...res, exposure: 0.82, anchors: { ...res.anchors, cabin: [-10, 0, -4] } };
};

// ---------------- JUNGLE ----------------
THEMES.jungle = (scene, o = {}) => {
  const r = rng(o.seed || 37);
  ground(scene, 'mud', 140, '#9aa070');
  for (let i = 0; i < 40; i++) patch(scene, 'grass', (r() - 0.5) * 140, (r() - 0.5) * 140, 4 + r() * 8, i + 7);
  const keep = [[0, 0, 12]];
  for (const [x, z] of scatter(120, r, 8, 160, keep)) place(scene, 'tree_jungle', 'jungle_tree', x, z, r, { size: 0.8 + r() * 0.6, seed: Math.floor(r() * 99) });
  for (const [x, z] of scatter(40, r, 10, 80, keep)) place(scene, 'palm', 'palm', x, z, r, { height: 6 + r() * 4, seed: Math.floor(r() * 99) });
  for (const [x, z] of scatter(160, r, 6, 70)) place(scene, 'fern', 'fern', x, z, r, { color: '#3a8a3a', seed: Math.floor(r() * 99), scale: 1.6 });
  for (const [x, z] of scatter(40, r, 8, 60, keep)) place(scene, 'bush', 'bush', x, z, r, { size: 1 + r(), color: '#2f6b2e', seed: Math.floor(r() * 99) });
  for (const [x, z] of scatter(10, r, 10, 50, keep)) place(scene, 'bamboo', 'bamboo', x, z, r, { seed: Math.floor(r() * 99) });
  const up = water(scene, { size: 1400, at: [0, 0], color: '#5a7a4a', seg: 40, y: 0.05 }); const wm = scene.children[scene.children.length - 1]; wm.scale.set(0.015, 1, 1); wm.position.x = -22;
  hills(scene, '#2c5a32', r, 170, 3, 55, '#c8dcd0');
  return { anchors: { clearing: [0, 0, 0], river: [-20, 0, 0], trail: [0, 0, 10] }, update: up };
};

// ---------------- BEACH / ISLAND ----------------
THEMES.beach = (scene, o = {}) => {
  const r = rng(o.seed || 41);
  ground(scene, 'sand', 160);
  const up = water(scene, { size: 1200, at: [0, 24 + 600], color: o.sea || '#2a9ab8', seg: 90, y: 0.05 });
  patch(scene, 'mud', 0, 24, 1, 77, 0.03).scale.set(160, 4, 1); // wet sand line
  for (const [x, z] of scatter(30, r, 10, 80, [[0, 0, 8]])) if (z < 25) place(scene, 'tree_island', 'palm', x, z, r, { height: 6 + r() * 3, seed: Math.floor(r() * 99) });
  for (const [x, z] of scatter(20, r, 6, 60, [[0, 0, 6]])) if (z < 20) place(scene, 'rock', 'rock', x, z, r, { size: 0.5 + r() * 1.4, color: '#9a8f80' });
  for (let i = 0; i < 4; i++) { const h = PROPS.hut(); h.position.set(-30 + i * 14, 0, -18 - r() * 8); scene.add(h); }
  const b = PROPS.boat(); b.position.set(8, 0, 20); b.rotation.y = 0.6; scene.add(b);
  if (o.pier !== false) { const pm = pickModel('pier', r); if (pm) { pm.position.set(-6, 0, 30); scene.add(pm); } }
  hills(scene, '#4f7a4a', r, 260, 2, 40, '#d8e4ec');
  return { anchors: { shore: [0, 0, 14], palms: [-10, 0, 0], huts: [-20, 0, -20], sea: [0, 0, 60] }, update: up };
};

// ---------------- EAST ASIA: temple, village, bamboo, lanterns ----------------
THEMES.east_asia = (scene, o = {}) => {
  const r = rng(o.seed || 43);
  ground(scene, 'grass', 140, '#9ab07a');
  const court = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), std('#fff', { map: (() => { const t = groundTex('stonefloor', 4); t.repeat.set(8, 8); return t; })(), roughness: 0.8 })); court.rotation.x = -Math.PI / 2; court.position.y = 0.03; court.receiveShadow = true; scene.add(court);
  const pg = PROPS.pagoda({ tiers: o.tiers || 4 }); pg.position.set(-26, 0, 0); scene.add(pg);
  const tr = PROPS.torii(); tr.position.set(18, 0, 0); scene.add(tr);
  for (let i = 0; i < 10; i++) { const h = PROPS.asian_house({ w: 7 + r() * 3, d: 6 + r() * 2 }); const a = (i / 10) * Math.PI * 1.4 - 0.4, d = 34 + r() * 16; h.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); h.rotation.y = -a + Math.PI; scene.add(h); }
  for (let z = -14; z <= 14; z += 4) for (const x of [-6, 6]) { const l = PROPS.paper_lantern({ on: o.night }); l.position.set(x, 0, z); scene.add(l); const pole = new THREE.Mesh(cyl(0.05, 0.05, 2.4, 6), std('#3a2a1e')); pole.position.set(x, 1.2, z); scene.add(pole); }
  for (const [x, z] of scatter(16, r, 22, 60)) place(scene, 'bamboo', 'bamboo', x, z, r, { seed: Math.floor(r() * 99) });
  for (const [x, z] of scatter(30, r, 30, 90)) place(scene, 'tree', 'tree', x, z, r, { colors: ['#d98aa8', '#e6a4bd', '#c9789a'], size: 0.9 + r() * 0.4, seed: Math.floor(r() * 99) }); // blossom trees
  hills(scene, '#4f6a5a', r, 170, 3, 60, '#e8b8c0');
  return { anchors: { courtyard: [0, 0, 0], temple: [-20, 0, 0], gate: [18, 0, 0], village: [36, 0, 10] } };
};

// ---------------- FRONTIER / WILD WEST ----------------
THEMES.frontier = (scene, o = {}) => {
  const r = rng(o.seed || 47);
  ground(scene, 'sand', 140, '#d9b98a');
  const road = new THREE.Mesh(new THREE.PlaneGeometry(14, 400), std('#fff', { map: (() => { const t = groundTex('dirt', 8); t.repeat.set(3, 80); return t; })(), roughness: 1 })); road.rotation.x = -Math.PI / 2; road.position.y = 0.02; road.receiveShadow = true; scene.add(road);
  const names = ['SALOON', 'BANK', 'SHERIFF', 'GENERAL STORE', 'HOTEL', 'BARBER', 'POST OFFICE'];
  for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { const b = PROPS.saloon({ text: names[(i + (s > 0 ? 3 : 0)) % names.length], color: ['#a87a4f', '#8a6a48', '#b08a5a', '#9a7050'][i % 4] }); b.position.set(s * 13, 0, -50 + i * 14); b.rotation.y = s > 0 ? Math.PI : 0; scene.add(b); }
  place(scene, 'water_tower', 'water_tower', 28, 30, r, { rot: 0 });
  for (const [x, z] of scatter(40, r, 30, 140)) place(scene, 'cactus', 'cactus', x, z, r, { h: 2 + r() * 3 });
  for (let i = 0; i < 3; i++) { const w = PROPS.wagon(); w.position.set(i % 2 ? 6.5 : -6.5, 0, -20 + i * 22); w.rotation.y = Math.PI / 2 + (r() - 0.5) * 0.4; scene.add(w); }
  for (const [x, z] of scatter(20, r, 20, 120)) place(scene, 'rock', 'rock', x, z, r, { size: 1 + r() * 3, color: '#b07a4a' });
  hills(scene, '#a8623a', r, 190, 3, 45, '#e8d0b0');
  return { anchors: { main_street: [0, 0, 0], saloon: [9, 0, -50], sheriff: [9, 0, -22], edge_of_town: [0, 0, 60] } };
};

// ---------------- TRENCHES (WW1 / WW2 front line) ----------------
THEMES.trenches = (scene, o = {}) => {
  const r = rng(o.seed || 53), snow = !!o.snow;
  ground(scene, snow ? 'snow' : 'mud', 140);
  if (snow) for (let i = 0; i < 50; i++) patch(scene, 'mud', (r() - 0.5) * 160, (r() - 0.5) * 160, 1 + r() * 4, i + 11);
  const tr = PROPS.trench({ length: 60 }); scene.add(tr);
  const keep = o.clear || [];
  for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 160, z = 6 + r() * 80, sz = 2 + r() * 3; if (keep.some(([kx, kz, kr]) => Math.hypot(x - kx, z - kz) < kr + sz)) continue; const c = PROPS.crater({ size: sz }); c.position.set(x, 0, z); scene.add(c); }
  for (let i = 0; i < 10; i++) { const x = -40 + i * 9, z = 12 + r() * 4; if (keep.some(([kx, kz, kr]) => Math.abs(x - kx) < kr)) continue; const b = PROPS.barbedwire({ length: 8 }); b.position.set(x, 0, z); scene.add(b); }
  for (let i = 0; i < 14; i++) { const t = PROPS.tree({ size: 1 + r() * 0.5, colors: snow ? ['#c8ccd2'] : ['#3a3328'] }); t.position.set((r() - 0.5) * 160, 0, 20 + r() * 100); t.scale.set(0.6, 1, 0.6); scene.add(t); }
  if (o.enemyTrench !== false) { const t2 = PROPS.trench({ length: 60, seed: 7 }); t2.position.z = o.gap ?? 46; scene.add(t2); } // the other side's line
  for (let i = 0; i < 6; i++) { const ru = PROPS.ruin({ seed: i }); ru.position.set((r() - 0.5) * 120, 0, -30 - r() * 60); scene.add(ru); }
  hills(scene, snow ? '#9aa0a8' : '#4a4638', r, 170, 2, 22, snow ? '#d8dde4' : '#8a8a88');
  return { exposure: snow ? 0.85 : undefined, anchors: { trench: [0, 0, 0], no_mans_land: [0, 0, 23], parapet: [0, 1.4, 1.4], enemy_trench: [0, 0, o.gap ?? 46], behind_lines: [0, 0, -30] } };
};
