// Shared building blocks of the library sets. Characters are about 2.5 m tall, the action is around the origin and
// the camera usually looks towards -z: keep |x| < 4, -4 < z < 6 free of anything taller than a knee.
import * as THREE from 'three';
import * as P from './painters.js';

export function mesh(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
export const box = (parent, w, h, d, material, x, y, z) => mesh(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);
export const cyl = (parent, r1, r2, h, material, x, y, z, seg = 18) => mesh(parent, new THREE.CylinderGeometry(r1, r2, h, seg), material, x, y, z);
export const flat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...o });

export function ground(scene, canvas, size = 700, tile = 6, y = 0) {
  const m = mesh(scene, new THREE.PlaneGeometry(size, size), P.mat(canvas, size / tile, size / tile, { roughness: 0.97 }), 0, y, 0);
  m.rotation.x = -Math.PI / 2; m.castShadow = false; return m;
}

/** snow-capped mountains and round hills on the horizon */
export function skyline(scene, seed = 1, { snow = true, green = '#6f9450', rock = '#7d8799', base = 0 } = {}) {
  const r = P.rand(seed);
  for (let i = 0; i < 40; i++) {                                  // overlapping peaks make a ridge, not single pyramids
    const a = i / 40 * Math.PI * 2 + r() * 0.12, d = 260 + r() * 60, h = 28 + r() * 46, w = 30 + r() * 24;
    const x = Math.cos(a) * d, z = Math.sin(a) * d, turn = r() * 6;
    const m = mesh(scene, new THREE.ConeGeometry(w, h, 9), flat(rock, { flatShading: true }), x, base + h / 2 - 6, z); m.castShadow = false; m.rotation.y = turn;
    if (snow && h > 45) { const s = mesh(scene, new THREE.ConeGeometry(w * 0.3, h * 0.3, 9), flat('#eef3fa', { flatShading: true }), x, base + h * 0.85 - 6, z); s.castShadow = false; s.rotation.y = turn; }
  }
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2 + r() * 0.3, d = 150 + r() * 50;
    const m = mesh(scene, new THREE.SphereGeometry(22 + r() * 26, 16, 10), flat(green, { flatShading: true }), Math.cos(a) * d, base - 4, Math.sin(a) * d);
    m.scale.y = 0.35 + r() * 0.3; m.castShadow = false;
  }
}

export function cypress(scene, x, z, s = 1, y = 0) {
  cyl(scene, 0.12 * s, 0.18 * s, 1 * s, flat('#5a4030'), x, y + 0.5 * s, z, 8);
  const m = mesh(scene, new THREE.SphereGeometry(0.75 * s, 10, 14), flat('#3f6b3a', { flatShading: true }), x, y + 3.2 * s, z); m.scale.y = 3.4;
}

export function pine(scene, x, z, s = 1, y = 0) {
  cyl(scene, 0.15 * s, 0.22 * s, 1.2 * s, flat('#5a4030'), x, y + 0.6 * s, z, 8);
  for (let i = 0; i < 3; i++) mesh(scene, new THREE.ConeGeometry((1.7 - i * 0.4) * s, 2 * s, 9), flat(['#2f5b3c', '#386a45', '#43784f'][i], { flatShading: true }), x, y + (1.8 + i * 1.1) * s, z);
}

export function rock(scene, x, z, s = 1, y = 0, color = '#8b8a86', seed = 1) {
  const r = P.rand(seed), m = mesh(scene, new THREE.DodecahedronGeometry(s, 0), flat(color, { flatShading: true }), x, y + s * 0.35, z);
  m.scale.set(1, 0.55 + r() * 0.3, 0.8 + r() * 0.4); m.rotation.y = r() * 6; return m;
}

/** a small house with a painted wall, a tiled gable roof, a door and windows; it faces +z before rotation */
export function house(scene, x, z, { w = 6, d = 5, h = 3.6, rot = 0, wall, roof, y = 0 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; scene.add(g);
  box(g, w, h, d, P.mat(wall || P.plaster(8), 2, 1), 0, h / 2, 0);
  const rise = h * 0.42, shape = new THREE.Shape();
  shape.moveTo(-w / 2 - 0.4, 0); shape.lineTo(0, rise); shape.lineTo(w / 2 + 0.4, 0); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: d + 0.6, bevelEnabled: false });
  mesh(g, geo, P.mat(roof || P.roof(9), 0.35, 0.35), 0, h, -(d + 0.6) / 2);
  box(g, 1.1, 2.1, 0.12, P.mat(P.planks(3), 0.5, 1), 0, 1.05, d / 2 + 0.05);
  for (const wx of [-w / 2 + 1.1, w / 2 - 1.1]) { box(g, 0.9, 0.9, 0.1, flat('#2c3540'), wx, h * 0.62, d / 2 + 0.04); box(g, 1.05, 0.12, 0.18, flat('#7a5434'), wx, h * 0.62 - 0.52, d / 2 + 0.08); }
  return g;
}

/** animated water plane; returns update(t) */
export function river(scene, w, d, y, color = '#2f86a6') {
  const geo = new THREE.PlaneGeometry(w, d, 120, 40); geo.rotateX(-Math.PI / 2);
  const m = mesh(scene, geo, new THREE.MeshStandardMaterial({ color, roughness: 0.18, metalness: 0.2, flatShading: true }), 0, y, 0); m.castShadow = false;
  const pos = geo.attributes.position, base = pos.array.slice();
  return (t) => { for (let i = 0; i < pos.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; pos.array[i * 3 + 1] = Math.sin(x * 0.5 + t * 2.2) * 0.12 + Math.cos(z * 0.9 + t * 1.4) * 0.1; } pos.needsUpdate = true; geo.computeVertexNormals(); };
}
