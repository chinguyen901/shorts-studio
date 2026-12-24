// lib_temple: a marble forum in front of a colonnaded temple, with banners, braziers and cypresses.
import * as THREE from 'three';
import * as P from './painters.js';
import { mesh, box, cyl, flat, ground, cypress, skyline } from './common.js';

export default function ({ THEMES }) {
  THEMES.lib_temple = (scene, o = {}) => {
    const r = P.rand(o.seed || 41);
    const marble = P.mat(P.marble(10), 1, 1, { roughness: 0.55 }), stone = P.mat(P.stone(4, 38, 18, 70), 3, 1), tiles = P.mat(P.roof(9), 0.3, 0.3);
    ground(scene, P.stone(12, 36, 12, 74), 600, 7, 0);
    const column = (x, z, h = 6.4) => { cyl(scene, 0.42, 0.5, h, marble, x, 1.2 + h / 2, z, 16); box(scene, 1.2, 0.3, 1.2, marble, x, 1.35, z); box(scene, 1.25, 0.4, 1.25, marble, x, 1.2 + h + 0.2, z); };
    for (let i = 0; i < 4; i++) box(scene, 19 - i * 0.9, 0.3, 11 - i * 0.9, stone, 0, 0.15 + i * 0.3, -15);   // steps
    for (let x = -7.5; x <= 7.5; x += 3) { column(x, -11.6); column(x, -18.4); }
    box(scene, 13, 6.4, 4.6, P.mat(P.plaster(8, 34), 3, 2), 0, 4.4, -16.4);                                     // the inner room
    box(scene, 2.6, 4.2, 0.2, flat('#3a2a20'), 0, 3.3, -14.05);
    box(scene, 17.4, 0.9, 8.6, marble, 0, 8.45, -15);
    const shape = new THREE.Shape(); shape.moveTo(-9, 0); shape.lineTo(0, 3); shape.lineTo(9, 0); shape.closePath();
    mesh(scene, new THREE.ExtrudeGeometry(shape, { depth: 8.6, bevelEnabled: false }), tiles, 0, 8.9, -19.3);
    mesh(scene, new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false }), stone, 0, 8.9, -10.7).scale.set(0.86, 0.86, 1);
    const cloth = P.mat(P.banner(o.bannerColor || '#a8262c', o.bannerText || ''), 1, 1, { side: THREE.DoubleSide });
    for (const x of [-10.6, 10.6]) { cyl(scene, 0.1, 0.12, 6, flat('#5a4030'), x, 3, -8, 8); mesh(scene, new THREE.PlaneGeometry(1.7, 3.4), cloth, x, 4.1, -7.85); }
    const fire = new THREE.MeshBasicMaterial({ color: '#ffab3d' }), flames = [];
    for (const x of [-6.2, 6.2]) { cyl(scene, 0.55, 0.3, 0.5, flat('#4a3426', { metalness: 0.4 }), x, 1.25, -7.4); cyl(scene, 0.12, 0.16, 1.1, flat('#4a3426'), x, 0.55, -7.4, 8); flames.push(mesh(scene, new THREE.ConeGeometry(0.34, 0.8, 9), fire, x, 1.9, -7.4)); }
    for (const x of [-14, 14]) for (let z = -18; z <= 14; z += 8) { column(x, z, 4.6); box(scene, 1.2, 0.5, 8.2, marble, x, 6.6, z + 4); }   // side colonnades
    for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; cypress(scene, s * (19 + r() * 40), -60 + r() * 75, 0.9 + r() * 0.7); }
    skyline(scene, o.seed || 41, { green: '#98a062', rock: '#a9968a', snow: false });
    return { anchors: { plaza: [0, 0, 0], steps: [0, 0.6, -9.8], temple: [0, 1.2, -12.6], banner: [-9, 0, -7], colonnade: [-11, 0, 0] },
      update: (t) => flames.forEach((f, i) => f.scale.set(1, 1 + 0.25 * Math.sin(t * 11 + i * 2), 1)) };
  };
}
