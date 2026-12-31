// Food and small things that have to look real in a close-up: rounded shapes, crust and crumb textures, wavy
// lettuce, glazed china, a glossy phone. Sizes are for the chibi cast (a sandwich is about 0.6 across).
//   sandwich {trim: t0}     bread, lettuce, tomato, cheese (with "trim" the crusts peel off from t0 seconds)
//   lunchbox {color, from}  open box with a sandwich, an apple and biscuits ("from": it pops in)
//   mug      {color, float, steam}
//   phone    {charge: seconds, cable}
//   worktop  {color}        a kitchen island with a stone top and drawers (top at y 1.01)
//   blanket_chair {t0}      a wooden chair and a soft striped blanket that settles over it
//   roses {at_t, dead}      a rose bush in a clay planter that bursts into flower at at_t
//   watering_can {color}    pours by itself
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, rng } from '../core/textures.js';
import { modelInstance } from '../core/assets.js';
import { registerProp } from './index.js';

const RB = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2));
const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, ...o });
const add = (g, geo, m, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = !m.transparent; k.receiveShadow = true; g.add(k); return k; };
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const tween = (g, fn) => { g.userData.update = fn; fn(0); return g; };

// speckled surface: crumb, crust, biscuit, stone
function speckle(base, dots, n = 1400, max = 5, seed = 3) {
  const t = canvasTex(256, 256, (c) => {
    c.fillStyle = base; c.fillRect(0, 0, 256, 256); const r = rng(seed);
    for (let i = 0; i < n; i++) { c.fillStyle = dots[Math.floor(r() * dots.length)]; c.beginPath(); c.ellipse(r() * 256, r() * 256, 1 + r() * max, 1 + r() * max * 0.6, r() * 3, 0, 7); c.fill(); }
  }, { repeat: true });
  return t;
}

// the outline of a slice of bread: square below, domed top ("top" is toward -z once laid flat)
function breadShape(s = 1) {
  const p = new THREE.Shape(), w = 0.29 * s;
  p.moveTo(-w, -w); p.quadraticCurveTo(0, -w * 1.08, w, -w);
  p.lineTo(w, w * 0.55); p.bezierCurveTo(w * 1.3, w * 1.05, w * 0.45, w * 1.35, 0, w * 1.16);
  p.bezierCurveTo(-w * 0.45, w * 1.35, -w * 1.3, w * 1.05, -w, w * 0.55);
  p.lineTo(-w, -w);
  return p;
}
function slice(g, y, { crust = true, thick = 0.07, s = 1 } = {}) {
  const geo = new THREE.ExtrudeGeometry(breadShape(s), { depth: thick, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 4, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2);
  const crumb = mat('#ffffff', { map: speckle('#f8e2ae', ['#eccf92', '#fff0c8', '#e4c07c'], 900, 4), roughness: 0.85 }); crumb.map.repeat.set(2, 2);
  const skin = mat('#ffffff', { map: speckle('#b9712f', ['#9c5a20', '#cf8b43', '#8a4d1c'], 500, 7, 9), roughness: 0.6, clearcoat: 0.15 });
  const m = add(g, geo, crust ? [crumb, skin] : [crumb, crumb], 0, y, 0);
  return m;
}
// a lettuce leaf: a disc whose rim waves up and down
function lettuce(g, y) {
  const geo = new THREE.CylinderGeometry(0.34, 0.34, 0.022, 90, 1, false), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x), k = Math.min(1, r / 0.34);
    const out = 1 + 0.09 * Math.sin(a * 9) * k + 0.05 * Math.sin(a * 17 + 1) * k;
    p.setXYZ(i, x * out, p.getY(i) + Math.sin(a * 13) * 0.04 * k * k, z * out);
  }
  geo.computeVertexNormals();
  return add(g, geo, mat('#6fc13c', { map: speckle('#79c93f', ['#a6e066', '#57a52c'], 500, 6, 5), roughness: 0.5, side: THREE.DoubleSide }), 0, y, 0);
}
function tomato(g, x, y, z) {
  const face = canvasTex(256, 256, (c) => {
    c.fillStyle = '#e4352a'; c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#ff7a5c'; c.beginPath(); c.arc(128, 128, 96, 0, 7); c.fill();
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; c.fillStyle = '#e8473a'; c.beginPath(); c.ellipse(128 + Math.cos(a) * 52, 128 + Math.sin(a) * 52, 34, 24, a, 0, 7); c.fill(); c.fillStyle = '#ffe28a'; for (let k = -1; k <= 1; k++) { c.beginPath(); c.arc(128 + Math.cos(a) * 52 - Math.sin(a) * k * 15, 128 + Math.sin(a) * 52 + Math.cos(a) * k * 15, 5, 0, 7); c.fill(); } }
  });
  const skin = mat('#d8261f', { roughness: 0.25, clearcoat: 0.8 }), cut = mat('#ffffff', { map: face, roughness: 0.3, clearcoat: 0.6 });
  return add(g, new THREE.CylinderGeometry(0.13, 0.13, 0.035, 40), [skin, cut, cut], x, y, z);
}
function cheese(g, y) {
  const geo = new THREE.BoxGeometry(0.6, 0.022, 0.6, 16, 1, 16), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), edge = Math.max(0, Math.abs(x * z) * 4 / 0.36 - 0.35); p.setY(i, p.getY(i) - edge * 0.075); }
  geo.computeVertexNormals();
  const m = add(g, geo, mat('#ffc233', { roughness: 0.3, clearcoat: 0.5 }), 0, y, 0); m.rotation.y = 0.5; return m;
}
function sandwichGroup() {
  const g = new THREE.Group();
  slice(g, 0.018); lettuce(g, 0.125); tomato(g, -0.12, 0.165, 0.09); tomato(g, 0.13, 0.17, -0.05); cheese(g, 0.2);
  const top = slice(g, 0.228); top.rotation.y = 0.06;
  return g;
}

registerProp('sandwich', (o = {}) => {
  if (o.trim == null) return sandwichGroup();
  // one slice on a board: the knife's work, four strips of crust falling away one after another
  const g = new THREE.Group(), wood = mat('#e8c79a', { map: speckle('#e8c79a', ['#d9b380', '#f1d6ac'], 300, 26, 8), roughness: 0.6 });
  add(g, RB(1.15, 0.05, 0.82, 0.02), wood, 0, 0.025, 0);
  slice(g, 0.07, { crust: false, s: 0.82 });
  const skin = mat('#a9662a', { map: speckle('#d08a3e', ['#b96f28', '#e6a75a'], 300, 7, 9), roughness: 0.75 });
  const strips = [[0, 0.265, 0.5, 0.055], [0, -0.3, 0.46, 0.06], [-0.265, 0, 0.055, 0.46], [0.265, 0, 0.055, 0.46]].map(([x, z, w, d]) => add(g, RB(w, 0.088, d, 0.008), skin, x, 0.105, z));
  return tween(g, (t) => strips.forEach((m, i) => {
    const s = (m.userData.p ||= m.position.clone()), k = smooth((t - o.trim - i * 0.35) / 0.3);
    m.position.set(s.x * (1 + k * 0.42), s.y - k * 0.04, s.z * (1 + k * 0.42));
  }));
});

registerProp('lunchbox', (o = {}) => {
  const g = new THREE.Group(), all = new THREE.Group(); g.add(all);
  const c = o.color || '#2f9bd8', shell = mat(c, { roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }), inner = mat('#f4f1ea', { roughness: 0.4, clearcoat: 0.4 });
  add(all, RB(0.92, 0.07, 0.62, 0.03), shell, 0, 0.035, 0);
  for (const [x, z, w, d] of [[0, 0.29, 0.92, 0.05], [0, -0.29, 0.92, 0.05], [-0.435, 0, 0.05, 0.6], [0.435, 0, 0.05, 0.6]]) add(all, RB(w, 0.2, d, 0.022), shell, x, 0.14, z);
  add(all, RB(0.84, 0.02, 0.54, 0.008), inner, 0, 0.08, 0);
  add(all, RB(0.03, 0.15, 0.54, 0.012), inner, 0.14, 0.155, 0);
  const lid = new THREE.Group(); lid.position.set(0, 0.24, -0.31); lid.rotation.x = -1.95; all.add(lid);
  add(lid, RB(0.94, 0.07, 0.64, 0.03), shell, 0, 0, 0.31); add(lid, RB(0.8, 0.02, 0.5, 0.008), inner, 0, -0.04, 0.31);
  add(all, RB(0.16, 0.07, 0.04, 0.02), mat('#ffd23f', { roughness: 0.25, clearcoat: 1 }), 0, 0.2, 0.32);
  const sw = sandwichGroup(); sw.scale.setScalar(0.74); sw.position.set(-0.16, 0.09, 0.02); sw.rotation.y = 0.12; all.add(sw);
  const apple = modelInstance('food_apple_01');
  if (apple) { apple.scale.multiplyScalar(1.15); apple.position.set(0.29, 0.09, -0.1); all.add(apple); }
  for (let i = 0; i < 3; i++) { const b = add(all, new THREE.CylinderGeometry(0.085, 0.085, 0.035, 28), mat('#ffffff', { map: speckle('#d79a4a', ['#6b3a1a', '#e8b06a'], 60, 14, 4 + i), roughness: 0.75 }), 0.29, 0.11 + i * 0.038, 0.14); b.rotation.y = i; }
  return tween(g, (t) => { const k = o.from == null ? 1 : Math.max(0.001, smooth((t - o.from) / 0.45)); all.scale.setScalar(k); });
});

registerProp('mug', (o = {}) => {
  const g = new THREE.Group(), m = new THREE.Group(); g.add(m);
  const china = mat(o.color || '#e84a5f', { roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 });
  const pts = [[0, 0], [0.11, 0], [0.135, 0.02], [0.15, 0.17], [0.158, 0.31], [0.149, 0.322], [0.138, 0.31], [0.13, 0.18], [0.115, 0.04], [0, 0.04]].map(p => new THREE.Vector2(...p));
  add(m, new THREE.LatheGeometry(pts, 48), china);
  const h = add(m, new THREE.TorusGeometry(0.085, 0.024, 14, 32, Math.PI * 1.25), china, 0.162, 0.17, 0); h.rotation.z = -Math.PI * 0.62;
  add(m, new THREE.CylinderGeometry(0.136, 0.136, 0.012, 40), mat('#5a3016', { roughness: 0.08, clearcoat: 1 }), 0, 0.27, 0);
  add(m, new THREE.TorusGeometry(0.154, 0.006, 8, 48), mat('#fff8ee', { roughness: 0.15, clearcoat: 1 }), 0, 0.14, 0).rotation.x = Math.PI / 2;
  const puffs = [];
  if (o.steam !== false) for (let i = 0; i < 5; i++) puffs.push(add(m, new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, depthWrite: false })));
  return tween(g, (t) => {
    puffs.forEach((p, i) => { const u = (t * 0.45 + i / 5) % 1; p.position.set(Math.sin(u * 7 + i) * 0.035, 0.34 + u * 0.3, 0); p.scale.setScalar(0.5 + u); p.material.opacity = 0.24 * (1 - u); });
    if (o.float) { m.position.y = Math.sin(t * 3.2) * 0.07; m.rotation.z = Math.sin(t * 2.3) * 0.14; }
  });
});

registerProp('phone', (o = {}) => {
  const g = new THREE.Group();
  add(g, RB(0.4, 0.045, 0.78, 0.022), mat('#c9ced6', { metalness: 0.9, roughness: 0.18 }), 0, 0.025, 0);
  add(g, RB(0.385, 0.012, 0.765, 0.006), mat('#0d0e14', { roughness: 0.05, clearcoat: 1 }), 0, 0.05, 0);
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const x = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const scr = add(g, new THREE.PlaneGeometry(0.36, 0.72), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0.0575, 0); scr.rotation.x = -Math.PI / 2; scr.castShadow = false;
  if (o.cable !== false) {
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.025, 0.4], [0.05, 0.02, 0.56], [0.3, 0.02, 0.55], [0.45, 0.02, 0.2], [0.5, 0.02, -0.35]].map(p => new THREE.Vector3(...p))), 60, 0.017, 10), mat('#f7f4ec', { roughness: 0.3, clearcoat: 0.6 }));
    add(g, RB(0.07, 0.05, 0.09, 0.02), mat('#f7f4ec', { roughness: 0.3 }), 0, 0.025, 0.43);
  }
  let shown = -1;
  return tween(g, (t) => {
    const pct = Math.round(12 + 76 * smooth(t / (o.charge || 2)));
    if (pct === shown) return; shown = pct;
    const gr = x.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#24306b'); gr.addColorStop(1, '#0e1430'); x.fillStyle = gr; x.fillRect(0, 0, 256, 512);
    x.textAlign = 'center'; x.fillStyle = '#ffffff'; x.font = 'bold 66px Arial'; x.fillText('10:42', 128, 100);
    x.lineWidth = 10; x.strokeStyle = '#ffffff'; x.strokeRect(58, 210, 130, 74); x.fillStyle = '#ffffff'; x.fillRect(190, 230, 14, 34);
    x.fillStyle = '#4dee7a'; x.fillRect(68, 220, 110 * pct / 100, 54);
    x.fillStyle = '#4dee7a'; x.font = 'bold 54px Arial'; x.fillText(pct + '%', 128, 370);
  });
});

registerProp('worktop', (o = {}) => {
  const g = new THREE.Group();
  const wood = mat(o.color || '#2f7f74', { roughness: 0.35, clearcoat: 0.5 }), panel = mat(o.panel || '#3a9486', { roughness: 0.35, clearcoat: 0.5 });
  const stone = mat('#ffffff', { map: speckle('#f4efe6', ['#d9d2c6', '#ffffff', '#c9bfae'], 700, 5, 12), roughness: 0.12, clearcoat: 1 });
  const brass = mat('#e8b95a', { metalness: 1, roughness: 0.25, emissive: '#7a5a1a', emissiveIntensity: 0.2 });
  add(g, RB(2.2, 0.82, 0.78, 0.04), wood, 0, 0.51, 0);
  add(g, RB(2.05, 0.1, 0.66, 0.02), mat('#1d2b2a'), 0, 0.05, 0);
  add(g, RB(2.42, 0.09, 0.96, 0.035), stone, 0, 0.965, 0);
  for (const x of [-0.72, 0, 0.72]) {
    add(g, RB(0.62, 0.2, 0.04, 0.018), panel, x, 0.76, 0.395); add(g, RB(0.62, 0.42, 0.04, 0.018), panel, x, 0.38, 0.395);
    for (const y of [0.76, 0.52]) { const h = add(g, new THREE.CapsuleGeometry(0.018, 0.16, 4, 10), brass, x, y, 0.44); h.rotation.z = Math.PI / 2; }
  }
  return g;
});

registerProp('blanket_chair', (o = {}) => {
  const g = new THREE.Group();
  const chair = modelInstance('painted_wooden_chair_02');
  if (chair) { chair.scale.multiplyScalar(1.05); g.add(chair); }
  const stripes = canvasTex(256, 256, (c) => {
    c.fillStyle = '#f2795a'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 64) { c.fillStyle = '#ffd9a0'; c.fillRect(i + 20, 0, 14, 256); c.fillStyle = 'rgba(120,40,40,0.35)'; c.fillRect(0, i + 30, 256, 9); }
    const r = rng(4); for (let i = 0; i < 2200; i++) { c.fillStyle = `rgba(255,255,255,${r() * 0.12})`; c.fillRect(r() * 256, r() * 256, 2, 2); }
  }, { repeat: true });
  // a cloth sheet: lies over the seat and hangs in soft folds in front and at the sides
  const geo = new THREE.PlaneGeometry(1.25, 1.35, 48, 56), p = geo.attributes.position, seatY = 0.95, half = 0.42, front = 0.4;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i);               // u across, v from the back (+) to the front (-)
    let x = u, y = seatY, z = -v + 0.05;
    const overF = Math.max(0, z - front), overS = Math.max(0, Math.abs(u) - half);
    if (overF) { z = front + 0.05 + Math.sin(u * 17) * 0.045 * Math.min(1, overF * 4); y -= overF; }
    if (overS) { x = Math.sign(u) * (half + 0.05 + Math.sin(v * 19) * 0.035); y -= overS * 1.3; }
    y += Math.sin(u * 9 + v * 6) * 0.018 + 0.03;
    p.setXYZ(i, x, Math.max(0.12, y), z);
  }
  geo.computeVertexNormals();
  const cloth = add(g, geo, mat('#ffffff', { map: stripes, roughness: 0.95, side: THREE.DoubleSide }));
  return tween(g, (t) => { const k = 1 - smooth((t - (o.t0 ?? 0.15)) / 0.8); cloth.position.y = k * 0.75; cloth.rotation.z = k * 0.2; });
});

registerProp('roses', (o = {}) => {
  const g = new THREE.Group(), clay = mat('#c4673f', { roughness: 0.55, clearcoat: 0.2 });
  const pot = add(g, new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.4, 0.05], [0.48, 0.36], [0.55, 0.4], [0.55, 0.47], [0.47, 0.47], [0.45, 0.43], [0, 0.43]].map((q) => new THREE.Vector2(...q)), 48), clay);
  pot.scale.set(1.35, 1, 0.75);
  add(g, new THREE.CircleGeometry(0.46, 40).rotateX(-Math.PI / 2), mat('#4a3123', { roughness: 1 }), 0, 0.445, 0).scale.set(1.3, 1, 0.72);
  const stem = mat('#3f8a3a'), leaf = mat('#3fa047', { side: THREE.DoubleSide, clearcoat: 0.3 }), blade = new THREE.Shape();
  blade.moveTo(0, 0); blade.quadraticCurveTo(0.075, 0.05, 0, 0.17); blade.quadraticCurveTo(-0.075, 0.05, 0, 0);
  const heads = [], buds = [], r = rng(11);
  [[-0.45, 0.62, 0.05], [-0.22, 0.95, -0.08], [0.02, 0.74, 0.12], [0.25, 1.05, -0.02], [0.46, 0.7, 0.06]].forEach(([x, h, z], i) => {
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(x * 0.6, 0.42, 0), new THREE.Vector3(x * 0.85 + 0.04, 0.42 + h * 0.55, z * 0.5), new THREE.Vector3(x, 0.42 + h, z)]);
    add(g, new THREE.TubeGeometry(path, 20, 0.018, 8), stem);
    for (let k = 0; k < 6; k++) { const at = path.getPoint(0.2 + k * 0.11), l = add(g, new THREE.ShapeGeometry(blade, 8), leaf, at.x, at.y, at.z); l.rotation.order = 'YXZ'; l.rotation.set(0.7 + r() * 0.6, k * 2.4 + i, 0); l.scale.setScalar(0.8 + r() * 0.5); }
    buds.push(add(g, new THREE.SphereGeometry(0.06, 14, 12), mat('#8a6a4a'), x, 0.43 + h, z));
    const head = new THREE.Group(); head.position.set(x, 0.45 + h, z); head.rotation.x = 0.35; g.add(head); heads.push(head);
    const c = i % 2 ? '#ff5d8f' : '#e8283f', petal = mat(c, { side: THREE.DoubleSide, emissive: c, emissiveIntensity: 0.12, sheen: 0.4 });
    for (let ring = 0; ring < 3; ring++) for (let k = 0; k < 6 - ring; k++) {
      const a = k / (6 - ring) * Math.PI * 2 + ring * 0.5, q = 0.11 - ring * 0.033;
      const p = add(head, new THREE.SphereGeometry(0.088 - ring * 0.012, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), petal, Math.cos(a) * q, ring * 0.035, Math.sin(a) * q);
      p.rotation.z = Math.cos(a) * -(0.75 - ring * 0.25); p.rotation.x = Math.sin(a) * (0.75 - ring * 0.25); p.scale.y = 0.7;
    }
  });
  return tween(g, (t) => heads.forEach((m, i) => { const k = o.dead ? 0 : smooth((t - (o.at_t ?? 0.6) - i * 0.16) / 0.35); m.scale.setScalar(Math.max(0.001, k * 1.15)); buds[i].visible = k < 0.5; }));
});

registerProp('watering_can', (o = {}) => {
  const g = new THREE.Group(), m = new THREE.Group(); g.add(m);
  const paint = mat(o.color || '#2f9bd8', { roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide }), brass = mat('#e2b04a', { metalness: 0.85, roughness: 0.3 });
  add(m, new THREE.LatheGeometry([[0, -0.16], [0.18, -0.16], [0.2, -0.13], [0.185, 0.12], [0.2, 0.15], [0.17, 0.155], [0.16, 0.13]].map((q) => new THREE.Vector2(...q)), 40), paint);
  for (const y of [-0.12, 0.1]) add(m, new THREE.TorusGeometry(0.19, 0.011, 8, 40).rotateX(Math.PI / 2), brass, 0, y, 0);
  const spout = new THREE.CatmullRomCurve3([[-0.16, -0.08, 0], [-0.3, 0.02, 0], [-0.44, 0.15, 0]].map((q) => new THREE.Vector3(...q)));
  add(m, new THREE.TubeGeometry(spout, 16, 0.035, 12), paint);
  const rose = add(m, new THREE.CylinderGeometry(0.085, 0.038, 0.08, 24), brass, -0.47, 0.18, 0); rose.rotation.z = 0.75;
  add(m, new THREE.TorusGeometry(0.15, 0.026, 10, 28, Math.PI), paint, 0.01, 0.15, 0);
  add(m, new THREE.TorusGeometry(0.11, 0.022, 10, 24, Math.PI), paint, 0.18, 0, 0).rotation.z = -Math.PI / 2;
  const water = mat('#8fd8ff', { roughness: 0.1, emissive: '#5ab8ee', emissiveIntensity: 0.3 });
  const drops = Array.from({ length: 16 }, () => add(g, new THREE.SphereGeometry(0.022, 10, 8), water));
  return tween(g, (t) => {
    m.rotation.z = 0.35 + Math.sin(t * 2) * 0.08;
    drops.forEach((d, i) => { const u = (t * 1.4 + i / 16) % 1; d.position.set(-0.52 - u * 0.2 + Math.sin(i * 5) * 0.02, 0.01 - u * u * 0.75, Math.sin(i * 7) * 0.05); d.scale.set(1, 1 + u, 1); });
  });
});
