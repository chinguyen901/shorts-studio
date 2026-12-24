// lib_mountains: an open mountain valley: a winding path, a stream, pines, boulders and snowy peaks.
import * as P from './painters.js';
import { box, ground, pine, rock, skyline, river } from './common.js';

export default function ({ THEMES }) {
  THEMES.lib_mountains = (scene, o = {}) => {
    const r = P.rand(o.seed || 61), path = P.mat(P.dirt(7), 1, 1);
    ground(scene, P.grass(6), 700, 8, 0);
    for (let i = 0; i < 26; i++) { const z = 14 - i * 3.2, p = box(scene, 4.2, 0.05, 4, path, Math.sin(i * 0.33) * 4.5 - 0.6, 0.005 + (i % 2) * 0.004, z); p.rotation.y = Math.cos(i * 0.33) * 0.4; p.castShadow = false; }
    const water = river(scene, 500, 5, 0.04); scene.children[scene.children.length - 1].position.z = -34;
    box(scene, 5, 0.3, 7, P.mat(P.planks(1), 1, 2), -1, 0.35, -34);                                              // footbridge
    for (let i = 0; i < 130; i++) {
      const x = (r() - 0.5) * 130, z = -80 + r() * 100;
      if (Math.abs(x) < 9 && z > -30) continue;
      pine(scene, x, z, 0.8 + r() * 1.1);
    }
    for (let i = 0; i < 40; i++) { const s = i % 2 ? 1 : -1; rock(scene, s * (6 + r() * 30), -45 + r() * 58, 0.3 + r() * (i % 7 ? 0.6 : 2.2), 0, '#8b8a86', i + 1); }
    skyline(scene, o.seed || 61, { rock: '#6f7b92' });
    return { anchors: { path: [0, 0, 0], boulder: [6, 0, -6], bridge: [-1, 0.5, -34], meadow: [-7, 0, -4], far_path: [3, 0, -22] }, update: water };
  };
}
