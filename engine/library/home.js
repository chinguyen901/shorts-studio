// Rooms of a cosy cartoon home, open towards the camera.
//   lib_home  {room: 'living' | 'kitchen' | 'bedroom', christmas, night, color: wall "#hex", pet: 'dog' | 'cat', boxes}
// Living room props are the cosy pack ("lr_").
// Furniture comes from scripts/import_blend.py (ids "fu_", "lr_", "xm_", "bx_", "pet_"); without them simple blocks stand in.
import * as THREE from 'three';
import { box, flat, mesh } from './common.js';
import { canvasTex } from '../src/core/textures.js';
import { modelInstance } from '../src/core/assets.js';

function group(scene, x, y, z, rot = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; g.userData.prop = true; scene.add(g); return g;
}
/** a pack model, or a block of about the same size when the pack is not imported */
function place(scene, name, x, z, { rot = 0, y = 0, size = [1, 1, 1], color = '#9a6a4a', ...o } = {}) {
  let m = modelInstance(name, o);
  if (!m) { m = new THREE.Group(); box(m, ...size, flat(color), 0, size[1] / 2, 0); }
  const g = group(scene, x, y, z, rot); g.add(m); return g;
}

function planks() {
  const t = canvasTex(256, 256, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = ['#c98d57', '#bf8450', '#d29862', '#c48a55'][i % 4]; g.fillRect(i * 32, 0, 32, 256);
      g.fillStyle = 'rgba(70,40,20,0.35)'; g.fillRect(i * 32, 0, 2, 256); g.fillRect(i * 32, (i * 97) % 256, 32, 2);
    }
  }, { repeat: true });
  t.repeat.set(4, 4); return t;
}

function windowAt(scene, x, y, z, night) {
  const g = group(scene, x, y, z), trim = flat('#f7f4ec');
  box(g, 1.9, 1.7, 0.08, trim, 0, 0, 0);
  box(g, 1.7, 1.5, 0.04, flat(night ? '#23386a' : '#9fd8ff', { emissive: night ? '#1b2c5c' : '#7cc4ff', emissiveIntensity: night ? 0.6 : 0.5 }), 0, 0, 0.05);
  box(g, 0.08, 1.5, 0.05, trim, 0, 0, 0.09); box(g, 1.7, 0.08, 0.05, trim, 0, 0, 0.09);
  box(g, 2.1, 0.1, 0.28, trim, 0, -0.92, 0.1);
  for (const s of [-1, 1]) box(g, 0.34, 1.95, 0.12, flat('#d8503f'), s * 1.13, -0.02, 0.08);
}

const XM = ['xm_brickfireplace', 'xm_christmastree', 'xm_giftbox_green', 'xm_giftbox_redpolka', 'xm_giftbox_cream', 'xm_redarmchair', 'xm_snowywindow', 'xm_floorlamp', 'xm_toytrain', 'xm_nutcracker', 'xm_christmaswreath', 'xm_coffeetableset'];
const ROOMS = {
  living: ['lr_cozy_sofa_v2', 'lr_cozy_sofa_v1', 'lr_cozy_table', 'lr_cozy_cabinet', 'lr_cozy_lamp_v2', 'lr_cozy_plant_v2', 'lr_cozy_picture_v2'],
  kitchen: ['fu_fridge', 'fu_kitchencabinet1', 'fu_kitchencabinet1withsink', 'fu_kitchen_stove_with_oven', 'fu_upper_cabinet', 'fu_table', 'fu_chair1'],
  bedroom: ['fu_bed1', 'fu_wardrobe2', 'fu_halfwardrobe', 'fu_pctable1', 'fu_chair2', 'fu_littleone', 'lr_cozy_picture_v1', 'lr_cozy_plant_v2'],
};

const PETS = { dog: 'pet_cartoonanimal_dog', cat: 'pet_cartoonanimal_cat' };

export default async function ({ THEMES }) {
  THEMES.lib_home = (scene, o = {}) => {
    const night = !!o.night, room = o.room || 'living', xmas = !!o.christmas;
    const wall = flat(o.color || { living: xmas ? '#2f6f62' : '#7fb8c9', kitchen: '#f2c873', bedroom: '#b9a3dd' }[room], { roughness: 0.95 });
    { const m = mesh(scene, new THREE.PlaneGeometry(40, 30), flat('#ffffff', { map: planks(), roughness: 0.7 }), 0, 0, 4); m.rotation.x = -Math.PI / 2; m.castShadow = false; }
    box(scene, 26, 12, 0.3, wall, 0, 6, -5.35);
    for (const s of [-1, 1]) box(scene, 0.3, 12, 12, wall, s * 6.6, 6, 0.5);
    box(scene, 13, 0.25, 0.1, flat('#f7f4ec'), 0, 0.13, -5.15);
    const rug = mesh(scene, new THREE.CircleGeometry(2.4, 48), flat(xmas ? '#c4453a' : '#e8b85a', { roughness: 1 }), 0, 0.012, -0.2);
    rug.rotation.x = -Math.PI / 2; rug.scale.y = 0.7; rug.castShadow = false;

    if (room === 'living' && xmas) {
      place(scene, 'xm_brickfireplace', 0, -4.5, { size: [2.8, 2.1, 1], color: '#a8584a' });
      place(scene, 'xm_christmastree', -3.6, -3.7, { size: [1.6, 3, 1.6], color: '#2f6b3c' });
      [['xm_giftbox_green', -2.5, -2.6], ['xm_giftbox_redpolka', -3.1, -2.1], ['xm_giftbox_cream', -4.3, -2.3], ['xm_toytrain', -3.9, -1.2], ['xm_nutcracker', 2.0, -4.3]]
        .forEach(([n, x, z]) => place(scene, n, x, z, { size: [0.6, 0.6, 0.6], color: '#d8503f' }));
      place(scene, 'xm_redarmchair', 3.8, -3.2, { rot: -0.5, size: [1.6, 1.3, 1.5], color: '#b33a30' });
      place(scene, 'xm_floorlamp', 5.2, -3.9, { size: [0.3, 2.4, 0.3] });
      place(scene, 'xm_christmaswreath', 0, -5.0, { y: 3.2, size: [1.3, 1.3, 0.2], color: '#2f6b3c' });
      windowAt(scene, -2.0, 3.0, -5.15, night); windowAt(scene, 2.8, 3.0, -5.15, night);
    } else if (room === 'living') {
      place(scene, 'lr_cozy_sofa_v2', -0.3, -3.9, { size: [2.6, 1.1, 1.1], color: '#8a5a44' });
      place(scene, 'lr_cozy_sofa_v1', 3.0, -3.4, { rot: -0.55, size: [1.3, 1.1, 1.1], color: '#8a5a44' });
      place(scene, 'lr_cozy_table', -0.3, -2.3, { size: [1.7, 0.5, 1] });
      place(scene, 'lr_cozy_cabinet', -4.3, -4.5, { size: [1.1, 2.5, 0.7] });
      place(scene, 'lr_cozy_lamp_v2', 4.8, -4.2, { size: [0.3, 1.8, 0.3] });
      place(scene, 'lr_cozy_plant_v2', -5.0, -2.6, { size: [1.4, 1.2, 1.4], color: '#3f8a3a' });
      place(scene, 'lr_cozy_picture_v2', -0.3, -5.15, { y: 2.3, size: [2, 0.8, 0.05] });
      windowAt(scene, -2.9, 3.2, -5.15, night); windowAt(scene, 2.6, 3.2, -5.15, night);
    } else if (room === 'kitchen') {
      ['fu_fridge', 'fu_kitchencabinet1', 'fu_kitchencabinet1withsink', 'fu_kitchen_stove_with_oven', 'fu_kitchencabinet1']
        .forEach((n, i) => place(scene, n, -3 + i * 1.12, -4.6, { size: [1, i ? 1.2 : 2.3, 0.9], color: '#c98d57' }));
      for (const x of [-0.8, 1.45]) place(scene, 'fu_upper_cabinet', x, -4.85, { y: 2.2, rot: -Math.PI / 2, size: [0.9, 1.2, 0.6] });
      place(scene, 'fu_table', 3.7, -2.4, { size: [1.6, 0.95, 1.6] });
      place(scene, 'fu_chair1', 4.8, -1.8, { rot: -Math.PI / 2, size: [0.7, 1.5, 0.7] });
      windowAt(scene, 0.4, 3.3, -5.15, night);
    } else {
      place(scene, 'fu_bed1', -2.6, -4.0, { rot: Math.PI / 2, size: [2.9, 1.1, 1.3], color: '#e8e2d6' });
      place(scene, 'fu_wardrobe2', 4.4, -4.4, { rot: -Math.PI / 2, size: [1.3, 2, 0.6] });
      place(scene, 'fu_pctable1', 1.6, -4.4, { rot: -Math.PI / 2, size: [2.4, 1, 1] });
      place(scene, 'fu_chair2', 1.6, -3.4, { size: [0.7, 1.5, 0.7] });
      place(scene, 'fu_littleone', -0.6, -4.6, { size: [0.5, 0.65, 0.5] });
      place(scene, 'lr_cozy_picture_v1', 0.2, -5.15, { y: 2.4, size: [0.7, 0.9, 0.05] });
      place(scene, 'xm_floorlamp', 3.1, -4.4, { size: [0.3, 2.4, 0.3] });
      place(scene, 'lr_cozy_plant_v2', -4.9, -2.8, { size: [1.4, 1.2, 1.4], color: '#3f8a3a' });
      windowAt(scene, -2.4, 3.1, -5.15, night);
    }
    // a pet at the edge of the action, and a few parcels
    if (PETS[o.pet]) place(scene, PETS[o.pet], 1.9, -0.9, { rot: -0.35, size: [0.6, 0.9, 0.7], color: '#c98d57' });
    if (o.boxes) [['bx_boxes_03', -2.6, -1.2], ['bx_boxes_02', -3.4, -0.6], ['bx_boxes_09', -3.1, -2.0]].forEach(([n, x, z]) => place(scene, n, x, z, { size: [0.9, 0.7, 0.6], color: '#c99a5e' }));
    const lamp = new THREE.PointLight('#ffbf6e', night ? 14 : 4, 14, 1.5); lamp.position.set(-1, 3.2, -2.5); scene.add(lamp);
    if (xmas) { const fire = new THREE.PointLight('#ff8a3a', 8, 6, 1.6); fire.position.set(0, 1, -3.6); scene.add(fire); }
    return { anchors: { floor: [0, 0, 0], rug: [0, 0, -0.2], sofa: [0, 0, -3], left: [-2.2, 0, 0], right: [2.2, 0, 0], door: [5, 0, 1] } };
  };
  THEMES.lib_home.sky = (o) => (o.night ? 'blue_hour' : 'clear_day');
  THEMES.lib_home.grade = (o) => ({ preset: o.night ? 'vivid_night' : 'vivid' });
  THEMES.lib_home.models = (o) => [...(o.room && o.room !== 'living' ? ROOMS[o.room] || [] : o.christmas ? XM : ROOMS.living), 'xm_floorlamp', ...(PETS[o.pet] ? [PETS[o.pet]] : []), ...(o.boxes ? ['bx_boxes_03', 'bx_boxes_02', 'bx_boxes_09'] : [])];
}
