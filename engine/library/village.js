// lib_village: a dirt street between tiled houses, with a well, a market stall, barrels and fences.
import * as P from './painters.js';
import { box, cyl, flat, ground, house, cypress, rock, skyline, mesh } from './common.js';
import * as THREE from 'three';

export default function ({ THEMES }) {
  THEMES.lib_village = (scene, o = {}) => {
    const r = P.rand(o.seed || 51), wood = P.mat(P.beam(2), 1, 1), planks = P.mat(P.planks(1), 1, 1);
    ground(scene, P.grass(6), 700, 8, 0);
    const road = box(scene, 9, 0.06, 90, P.mat(P.dirt(7), 2, 20), 0, 0, -20); road.castShadow = false;
    const walls = [P.plaster(8, 40), P.plaster(9, 24), P.stone(4), P.plaster(10, 200)];
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
      const z = 4 - i * 8.5 - (s > 0 ? 2 : 0), wall = walls[(i + (s > 0 ? 1 : 0)) % walls.length];
      house(scene, s * (9 + r() * 1.5), z, { rot: -s * Math.PI / 2, wall, w: 6 + r() * 1.5, h: 3.4 + r() * 1.4, d: 5 });
    }
    house(scene, 0, -52, { wall: P.stone(13), w: 12, h: 6, d: 7 });
    cyl(scene, 1, 1.05, 0.9, P.mat(P.stone(4), 2, 0.5), -5, 0.45, -5, 20);                                      // well
    for (const dx of [-0.85, 0.85]) box(scene, 0.14, 2.3, 0.14, wood, -5 + dx, 1.15, -5);
    mesh(scene, new THREE.ConeGeometry(1.5, 0.8, 4), P.mat(P.roof(9), 1, 1), -5, 2.65, -5).rotation.y = Math.PI / 4;
    box(scene, 3, 0.15, 1.3, planks, 5.2, 1, -4);                                                                // stall
    for (const dx of [-1.4, 1.4]) for (const dz of [-0.55, 0.55]) box(scene, 0.12, 2.6, 0.12, wood, 5.2 + dx, 1.3, -4 + dz);
    box(scene, 3.4, 0.1, 1.8, P.mat(P.banner('#c8552f'), 3, 1), 5.2, 2.65, -4).rotation.x = 0.12;
    for (let i = 0; i < 9; i++) mesh(scene, new THREE.SphereGeometry(0.17, 10, 8), flat(['#d8452f', '#e9b23a', '#6f9a3a'][i % 3]), 4.1 + i * 0.27, 1.23, -4 + (i % 2) * 0.25);
    for (const [x, z] of [[4.6, 2], [5.3, 1.4], [-5.2, 1], [-4.8, -9]]) { cyl(scene, 0.42, 0.38, 1.05, planks, x, 0.52, z, 14); cyl(scene, 0.44, 0.44, 0.08, flat('#3b3631'), x, 0.82, z, 14); }
    for (const s of [-1, 1]) for (let z = 7; z < 22; z += 1.4) { box(scene, 0.12, 0.9, 0.12, wood, s * 5, 0.45, z); box(scene, 0.08, 0.1, 1.4, wood, s * 5, 0.7, z + 0.7); }
    for (let i = 0; i < 30; i++) { const s = i % 2 ? 1 : -1; cypress(scene, s * (15 + r() * 40), -70 + r() * 85, 0.8 + r() * 0.8); rock(scene, s * (5 + r() * 2), -40 + r() * 55, 0.12 + r() * 0.18, 0, '#9a8f7e', i + 1); }
    skyline(scene, o.seed || 51);
    return { anchors: { street: [0, 0, 0], well: [-3.2, 0, -3.4], stall: [4, 0, -3], doorway: [-5.8, 0, -13], street_end: [0, 0, -30] } };
  };
}
