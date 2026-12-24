// lib_bridge: a long wooden bridge over a river, seen along its length. The deck is 6 m up so that the camera can
// also go underneath, to a jetty among the rotting piles.
import * as THREE from 'three';
import * as P from './painters.js';
import { box, cyl, ground, house, cypress, rock, skyline, river, flat } from './common.js';

export default function ({ THEMES }) {
  THEMES.lib_bridge = (root, o = {}) => {
    const scene = new THREE.Group(); scene.position.y = 6; root.add(scene);   // everything below is relative to the deck
    const r = P.rand(o.seed || 31), L = 44, W = 8;                // deck: x in [-4, 4], z in [-22, 22], top at y 0
    const deck = P.mat(P.planks(1), 1, 10), wood = P.mat(P.beam(2), 1, 2), pile = P.mat(P.mossy(P.rotten(3), 5, 0.5), 1, 1);
    box(scene, W, 0.3, L, deck, 0, -0.15, 0);
    for (const x of [-W / 2 + 0.15, W / 2 - 0.15]) {
      for (let z = -L / 2; z <= L / 2; z += 2.75) box(scene, 0.22, 1.25, 0.22, wood, x, 0.6, z);
      box(scene, 0.18, 0.16, L, wood, x, 1.18, 0); box(scene, 0.12, 0.12, L, wood, x, 0.66, 0);
      box(scene, 0.4, 0.5, L, wood, x, -0.55, 0);                  // the beam that carries the deck
    }
    for (let z = -18; z <= 18; z += 6) {
      for (const x of [-3.2, 3.2]) cyl(scene, 0.34, 0.4, 8, pile, x, -4.3, z, 12);
      box(scene, 7.4, 0.3, 0.3, wood, 0, -2.2, z);
      if (z < 0) for (const s of [-1, 1]) { const b = box(scene, 7.4, 0.2, 0.2, wood, 0, -3.8, z + 0.2 * s); b.rotation.z = 0.42 * s; }
    }
    box(scene, 4, 0.4, 7, P.mat(P.planks(3), 1, 2), 0, -5.8, 3);        // jetty under the deck (top: 0.4 above ground)
    const water = river(scene, 500, 34, -6);
    const bank = P.mat(P.grass(6), 40, 20), wall = P.mat(P.stone(4), 30, 2);
    for (const s of [-1, 1]) {                                     // the two banks and their stone walls
      box(scene, 500, 1, 150, bank, 0, -0.55, s * 96.5);
      box(scene, 500, 6, 1.2, wall, 0, -3.6, s * 21.4);
      box(scene, 500, 1, 150, flat('#4d5a3a'), 0, -7.4, s * 90);
      box(scene, W, 0.06, 70, P.mat(P.dirt(7), 1, 9), 0, -0.02, s * 57);
      for (let i = 0; i < 14; i++) rock(scene, (i % 2 ? 1 : -1) * (6 + r() * 30), s * (18 + r() * 3), 0.5 + r() * 1.1, -6.2, '#7f7a70', i + 3);
    }
    ground(scene, P.dirt(11), 700, 9, -8);
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1;
      house(scene, side * (9 + r() * 22), -(26 + r() * 26), { rot: r() * 0.6 - 0.3, wall: P.plaster(8 + i, 30 + (i % 3) * 8), w: 5 + r() * 3 });
      cypress(scene, -side * (7 + r() * 16), -(24 + r() * 30), 0.9 + r() * 0.7);
    }
    skyline(scene, o.seed || 31, { base: -2 });
    return { anchors: { deck: [0, 6, 0], railing: [2.6, 6, 0], far_end: [0, 6, -18], near_end: [0, 6, 16], under: [0, 0.4, 3], riverbank: [9, 5.95, -24] }, update: water };
  };
}
