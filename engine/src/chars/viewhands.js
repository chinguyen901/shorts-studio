// First person: the narrator's own hands at the bottom of the frame, like a first-person game. A shot asks for them
// with "hands": {"pose": "empty"|"phone"|"bag"|"photo"|"knock"|"reach", "lines": [...], "t": 0.4, "tremble": 0..1}
// The group lives in camera space (x right, y up, z towards the viewer) and is placed on the camera every frame.
import * as THREE from 'three';
import { canvasTex } from '../core/textures.js';

const clamp = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.62, ...o });

function capsule(parent, radius, length, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 8, 18), material);
  m.position.set(x, y, z); parent.add(m); return m;
}

/** a capsule from a to b (in the parent's space) */
function bone(parent, radius, a, b, material) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(radius, d.length(), 8, 18), material);
  m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); parent.add(m); return m;
}

/** one arm: orange sleeve, ribbed cuff, palm and four bending fingers. side -1 = left. The wrist is the origin. */
function arm(side, look) {
  const g = new THREE.Group(), sleeve = mat(look.color || '#f2731d', { roughness: 0.85 }), skin = mat(look.skin || '#f7dcc4', { roughness: 0.55 });
  bone(g, 0.047, [0, -0.015, 0.02], [side * 0.11, -0.2, 0.3], sleeve);
  bone(g, 0.043, [0, 0, 0], [side * 0.012, -0.022, 0.035], mat('#c95a12', { roughness: 0.9 }));
  const hand = new THREE.Group(); g.add(hand);
  const palm = capsule(hand, 0.031, 0.028, skin, 0, 0.038, -0.006); palm.scale.set(1.25, 1, 0.72);
  const fingers = [];
  for (let i = 0; i < 4; i++) {
    const base = new THREE.Group(); base.position.set(side * (0.03 - i * 0.02), 0.068, -0.006); hand.add(base);
    capsule(base, 0.0105, 0.026, skin, 0, 0.022, 0);
    const tip = new THREE.Group(); tip.position.set(0, 0.044, 0); base.add(tip);
    capsule(tip, 0.0098, 0.018, skin, 0, 0.016, 0);
    fingers.push({ base, tip });
  }
  const thumb = new THREE.Group(); thumb.position.set(-side * 0.038, 0.02, -0.01); hand.add(thumb);
  capsule(thumb, 0.0125, 0.034, skin, -side * 0.01, 0.024, -0.004).rotation.z = side * 0.55;
  const curl = (k) => fingers.forEach((f, i) => { f.base.rotation.x = -k * (0.9 + i * 0.05); f.tip.rotation.x = -k * 1.1; });
  return { g, curl };
}

function screen(lines, title) {
  return canvasTex(256, 512, (g) => {
    g.fillStyle = '#0d1220'; g.fillRect(0, 0, 256, 512);
    g.fillStyle = '#c8303c'; g.fillRect(14, 80, 228, 250);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 30px "Archivo Black", "Be Vietnam Pro", sans-serif'; g.fillText(title || 'NEW ORDER', 128, 118);
    const all = [].concat(lines || []);
    all.forEach((l, i) => { let px = 40; for (; px > 14; px -= 2) { g.font = `900 ${px}px "Archivo Black", "Be Vietnam Pro", sans-serif`; if (g.measureText(l).width < 208) break; } g.fillText(l, 128, 190 + i * 52); });
    g.fillStyle = '#9fb0d0'; g.font = '700 26px Poppins, "Be Vietnam Pro", sans-serif'; g.fillText('13:07', 128, 40);
  });
}

function photo() {
  return canvasTex(384, 480, (g) => {
    g.fillStyle = '#f4efe2'; g.fillRect(0, 0, 384, 480);
    g.fillStyle = '#7d9bb5'; g.fillRect(24, 24, 336, 340);
    g.fillStyle = '#f2731d'; g.beginPath(); g.roundRect(112, 236, 160, 128, 50); g.fill();
    g.fillStyle = '#f7ead8'; g.beginPath(); g.arc(192, 170, 80, 0, 7); g.fill();
    g.fillStyle = '#d5332a'; g.beginPath(); g.arc(192, 148, 82, Math.PI, 0); g.fill();
    g.fillStyle = '#1b1b22'; for (const x of [164, 220]) { g.beginPath(); g.ellipse(x, 178, 8, 12, 0, 0, 7); g.fill(); }
    g.lineWidth = 8; g.strokeStyle = '#1b1b22'; g.beginPath(); g.arc(192, 200, 26, 0.2, Math.PI - 0.2); g.stroke();
    g.fillStyle = '#c9a06a'; for (const x of [70, 268]) g.fillRect(x, 262, 58, 90);
    g.fillStyle = '#1b1b22'; g.font = '900 54px "Archivo Black", "Be Vietnam Pro", sans-serif'; g.textAlign = 'center'; g.fillText('9 YEARS', 192, 436);
  });
}

export function makeViewHands(cfg, look = {}) {
  const pose = cfg.pose || 'empty', root = new THREE.Group(), body = new THREE.Group();
  root.add(body); root.userData.viewhands = true; root.userData.cutout = true;   // not counted as set dressing
  const L = arm(-1, look), R = arm(1, look); body.add(L.g, R.g);
  const plane = (tex, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));

  if (pose === 'phone') {
    const phone = new THREE.Group(); phone.position.set(0, -0.2, -0.9); phone.rotation.x = -0.22; body.add(phone);
    phone.add(new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.37, 0.018), mat('#14151b', { metalness: 0.5, roughness: 0.3 })));
    const s = plane(screen(cfg.lines, cfg.title), 0.172, 0.344); s.position.z = 0.0105; phone.add(s);
  } else if (pose === 'photo') {
    const card = plane(photo(), 0.29, 0.362); card.position.set(0, -0.19, -0.9); card.rotation.x = -0.2; body.add(card);
  } else if (pose === 'bag') {
    const bag = new THREE.Group(); bag.position.set(0, -0.37, -0.95); body.add(bag);
    bag.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.27, 0.22), mat('#c9a06a', { roughness: 0.95 })));
    const fold = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.05, 0.23), mat('#a87f4c', { roughness: 0.95 })); fold.position.y = 0.15; bag.add(fold);
    const slip = plane(canvasTex(256, 128, (g) => { g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#1b1b22'; g.textAlign = 'center'; g.font = '900 40px "Archivo Black", "Be Vietnam Pro", sans-serif'; g.fillText('FLOOR 13', 128, 56); g.fillText('FLAT 4', 128, 104); }), 0.17, 0.085);
    slip.position.set(0, 0.01, 0.112); bag.add(slip);
  }

  // where each wrist is at time t: [x, y, z, roll, pitch, curl]
  const rest = {
    empty: { L: [-0.19, -0.42, -0.88, 0.25, -0.5, 0.25], R: [0.19, -0.42, -0.88, -0.25, -0.5, 0.25] },
    phone: { L: [-0.118, -0.33, -0.88, -0.25, -0.15, 0.45], R: [0.118, -0.33, -0.88, 0.25, -0.15, 0.45] },
    photo: { L: [-0.165, -0.33, -0.88, -0.3, -0.15, 0.5], R: [0.165, -0.33, -0.88, 0.3, -0.15, 0.5] },
    bag: { L: [-0.2, -0.42, -0.92, -0.4, -0.35, 0.55], R: [0.2, -0.42, -0.92, 0.4, -0.35, 0.55] },
    knock: { L: [-0.21, -0.48, -0.85, 0.3, -0.5, 0.3], R: [0.085, -0.2, -0.9, -0.1, -0.15, 0.95] },
    reach: { L: [-0.21, -0.48, -0.85, 0.3, -0.5, 0.3], R: [0.09, -0.19, -1.0, -0.15, -0.55, 0.1] },
  }[pose] || null;

  root.userData.update = (t) => {
    const shake = cfg.tremble ?? 0;
    for (const [hand, key, side] of [[L, 'L', -1], [R, 'R', 1]]) {
      let [x, y, z, roll, pitch, curl] = rest[key];
      if (pose === 'knock' && side > 0) {                      // two raps, a breath, one more
        for (const hit of [cfg.t ?? 0.45, (cfg.t ?? 0.45) + 0.32, (cfg.t ?? 0.45) + 1.05]) {
          const u = (t - hit) / 0.22;
          if (u > -0.9 && u < 1) z += u < 0 ? 0.06 * smooth(u + 0.9) : 0.06 - 0.2 * Math.sin(Math.PI * clamp(u * 1.3));
        }
      }
      if (pose === 'reach' && side > 0) { const k = smooth((t - (cfg.t ?? 0.3)) / 1.1); x += (1 - k) * 0.08; y -= (1 - k) * 0.2; z += (1 - k) * 0.15; curl += (1 - k) * 0.4; }
      // coming into frame, breathing, and a tremor when afraid
      const enter = 1 - smooth(t / 0.45);
      y += -0.12 * enter + Math.sin(t * 2.1 + side) * 0.006 + Math.sin(t * 31 + side * 2) * 0.004 * shake;
      x += Math.sin(t * 1.3 + side) * 0.003 + Math.sin(t * 27 + side) * 0.0045 * shake;
      hand.g.position.set(x, y, z); hand.g.rotation.set(pitch, 0, roll);
      hand.curl(curl + Math.sin(t * 1.7 + side * 3) * 0.04);
    }
  };
  root.userData.update(0);
  return root;
}
