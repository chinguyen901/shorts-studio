// Outdoor story places in the look of the reference Shorts: clean shapes, saturated colours, a lawn that moves.
//   lib_suburb          a suburban front yard: the house (+z front) behind the action, picket fences, lawn, driveway
//                       and a parked car, neighbours, trees. {night, snow, lights, color, car: false | "#hex"}
//   both take "mood": "horror": a dark foggy night, most windows out, lamps that stutter
//   lib_cartoon_street  a city pavement with a road, shops across it, parked and passing cars. {night, traffic: false}
// Models come from scripts/import_pack.py (ids "ic_", "ks_"); without them the sets build simple stand-ins.
import * as THREE from 'three';
import { box, cyl, flat, mesh, rock } from './common.js';
import { canvasTex, groundTex, rng } from '../src/core/textures.js';
import { modelInstance, ASSETS } from '../src/core/assets.js';
import { addFx } from '../src/core/fx.js';

const isHorror = (o) => o.mood === 'horror';
const isNight = (o) => !!o.night || isHorror(o) || /night|blue_hour|dusk/.test(o.sky || '');

/** horror nights: fog closes in and the lamps stutter. The same picture every render: it comes from the time. */
const noise = (x) => { const v = Math.sin(x * 127.1) * 43758.5453; return v - Math.floor(v); };
function haunt(scene, lamps) {
  scene.fog = new THREE.Fog('#1b2748', 14, 80);
  return (t) => lamps.forEach(({ l, power }, i) => {
    const burst = noise(Math.floor(t * 0.9 + i * 5) + i) < 0.3;
    l.intensity = power * (burst && noise(Math.floor(t * 11 + i * 37)) < 0.55 ? 0.12 : 1);
  });
}

// the car pack (scripts/import_blend.py, ids "car_"); the city pack's car stands in without it
const carOr = (PROPS, color) => () => modelInstance('ic_car_06', { color }) || PROPS.car({ color });

/** a group the board counts as one object of set dressing */
function group(scene, x = 0, y = 0, z = 0, rotY = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; g.userData.prop = true; scene.add(g); return g;
}

/** a library model, or what fallback() builds when the pack is not imported */
function place(scene, name, x, z, { rot = 0, fallback, y = 0, ...o } = {}) {
  const m = modelInstance(name, o) || fallback?.();
  if (!m) return null;
  const g = group(scene, x, y, z, rot); g.add(m); return g;
}

function ground(scene, kind, size, repeat, color) {
  const t = groundTex(kind, 3); t.repeat.set(repeat, repeat);
  const m = mesh(scene, new THREE.PlaneGeometry(size, size), flat(color || '#ffffff', { map: t, roughness: 0.97 }));
  m.rotation.x = -Math.PI / 2; m.castShadow = false; return m;
}

function slab(scene, x, z, w, d, material, y = 0.02) {
  const m = mesh(scene, new THREE.PlaneGeometry(w, d), material, x, y, z); m.rotation.x = -Math.PI / 2; m.castShadow = false; return m;
}

/** pale concrete squares with dark joints */
function paving(rx, rz, color = '#d8d2c4') {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = color; g.fillRect(0, 0, 256, 256);
    const r = rng(9); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '90,80,70' : '255,255,255'},0.12)`; g.fillRect(r() * 256, r() * 256, 3, 3); }
    g.fillStyle = 'rgba(70,62,70,0.45)'; g.fillRect(0, 0, 256, 5); g.fillRect(0, 0, 5, 256);
  }, { repeat: true });
  t.repeat.set(rx, rz); return flat('#ffffff', { map: t, roughness: 0.92 });
}

/** separate blades that sway; skip = [[x0, z0, x1, z1]] left bare. Returns update(t). */
function lawn(scene, { count = 38000, x = [-15, 15], z = [-9, 11], skip = [], seed = 5 } = {}) {
  const geo = new THREE.PlaneGeometry(0.042, 0.16, 1, 3); geo.translate(0, 0.08, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setX(i, pos.getX(i) * (1 - pos.getY(i) / 0.175));    // taper to a point
  // normals point up so the lawn is lit like the ground under it, whichever way a blade faces
  for (let i = 0; i < pos.count; i++) geo.attributes.normal.setXYZ(i, 0, 1, 0);
  const uTime = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       float ph = instanceMatrix[3].x * 0.9 + instanceMatrix[3].z * 1.3;
       transformed.x += (sin(uTime * 1.8 + ph) * 0.6 + sin(uTime * 3.1 + ph * 2.3) * 0.25) * position.y * position.y * 3.0;`);
    // both faces keep the up normal (three flips it for back faces, which would turn half the blades dark)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
  };
  mat.customProgramCacheKey = () => 'lawn';
  const r = rng(seed), im = new THREE.InstancedMesh(geo, mat, count), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  const greens = ['#7fcb4c', '#93d857', '#6fbb45', '#a3df62', '#86d052'];
  let n = 0;
  while (n < count) {
    const px = x[0] + r() * (x[1] - x[0]), pz = z[0] + r() * (z[1] - z[0]);
    if (skip.some(([a, b, cx, d]) => px > a && px < cx && pz > b && pz < d)) { if (r() < 0.02) n++; continue; }
    e.set((r() - 0.5) * 0.5, r() * Math.PI, (r() - 0.5) * 0.5); q.setFromEuler(e);
    const s = 0.65 + r() * 0.6;
    m4.compose(new THREE.Vector3(px, 0, pz), q, new THREE.Vector3(1, s, 1));
    im.setMatrixAt(n, m4); im.setColorAt(n, c.set(greens[Math.floor(r() * greens.length)])); n++;
  }
  im.count = n; im.receiveShadow = true; im.frustumCulled = false; im.userData.noAO = true; scene.add(im);
  return (t) => { uTime.value = t; };
}

/** horizontal weather boards */
function siding(color, rep = [3, 2]) {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = color; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) { g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(0, y, 256, 6); g.fillStyle = 'rgba(20,20,50,0.28)'; g.fillRect(0, y + 28, 256, 4); }
  }, { repeat: true });
  t.repeat.set(...rep); return t;
}
function shingles(color) {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = color; g.fillRect(0, 0, 256, 256);
    for (let y = 0, row = 0; y < 256; y += 32, row++) { g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y + 29, 256, 3); for (let x = (row % 2) * 24; x < 256; x += 48) g.fillRect(x, y, 3, 30); }
  }, { repeat: true });
  t.repeat.set(0.45, 0.45); return t;
}

function windowUnit(g, x, y, z, w, h, lit) {
  const trim = flat('#f7f4ec', { roughness: 0.7 });
  box(g, w + 0.18, h + 0.18, 0.1, trim, x, y, z);
  box(g, w, h, 0.06, flat(lit ? '#ffd98a' : '#3a5a86', lit ? { emissive: '#ffb347', emissiveIntensity: 0.62 } : { roughness: 0.12, metalness: 0.5 }), x, y, z + 0.045);
  box(g, 0.07, h, 0.04, trim, x, y, z + 0.09); box(g, w, 0.07, 0.04, trim, x, y, z + 0.09);
  box(g, w + 0.4, 0.1, 0.24, trim, x, y - h / 2 - 0.13, z + 0.08);
}

/** a two-storey house with a front gable, facing +z. */
function makeHouse({ w = 7.4, d = 5.6, h = 5.6, color = '#7fc4d9', roof = '#4b5f7d', door = '#d8503f', lit = false, snow = false, lights = false, seed = 1 } = {}) {
  const g = new THREE.Group(), trim = flat('#f7f4ec', { roughness: 0.7 });
  box(g, w, h, d, flat('#ffffff', { map: siding(color, [w / 3, h / 2.4]) }), 0, h / 2, 0);
  box(g, w + 0.16, 0.5, d + 0.16, flat('#a7a39b'), 0, 0.25, 0);                      // stone footing
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.2, h, 0.2, trim, sx * w / 2, h / 2, sz * d / 2);
  box(g, w + 0.3, 0.22, d + 0.3, trim, 0, h, 0);
  // gable roof: the triangle faces the street
  const rise = w * 0.36, tri = new THREE.Shape(); tri.moveTo(-w / 2, 0); tri.lineTo(0, rise); tri.lineTo(w / 2, 0); tri.closePath();
  mesh(g, new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false }), flat('#ffffff', { map: siding(color, [0.4, 0.4]) }), 0, h + 0.1, -d / 2);
  const slope = Math.hypot(w / 2, rise), ang = Math.atan2(rise, w / 2), tiles = flat('#ffffff', { map: shingles(snow ? '#eef4ff' : roof) });
  for (const s of [-1, 1]) {
    const cx = s * w / 4, cy = h + 0.1 + rise / 2;
    const panel = box(g, slope + 0.5, 0.22, d + 0.7, tiles, cx + s * 0.16, cy + 0.04, 0); panel.rotation.z = -s * ang;
    const edge = box(g, slope + 0.55, 0.14, 0.14, trim, cx + s * 0.16, cy - 0.06, d / 2 + 0.36); edge.rotation.z = -s * ang;
    if (lights) for (let i = 0; i <= 11; i++) {
      const u = i / 11, col = ['#ff5a4a', '#ffd23f', '#5ce06a', '#56b8ff'][(i + seed) % 4];
      mesh(g, new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }), s * (w / 2 + 0.2) * (1 - u), h + u * (rise + 0.05) - 0.08, d / 2 + 0.45).castShadow = false;
    }
  }
  box(g, 0.7, 1.5, 0.7, flat('#a8584a'), w * 0.26, h + rise * 0.6, -d * 0.2);        // chimney
  if (snow) box(g, 0.82, 0.2, 0.82, flat('#f4f8ff'), w * 0.26, h + rise * 0.6 + 0.85, -d * 0.2);
  // door with a small porch roof and a step
  box(g, 1.45, 2.65, 0.1, trim, 0, 1.55, d / 2 + 0.02);
  box(g, 1.2, 2.5, 0.08, flat(door, { roughness: 0.55 }), 0, 1.5, d / 2 + 0.08);
  mesh(g, new THREE.SphereGeometry(0.08, 10, 8), flat('#f2c94c', { metalness: 0.8, roughness: 0.3 }), 0.4, 1.45, d / 2 + 0.16);
  box(g, 2.3, 0.16, 1.1, flat(snow ? '#eef4ff' : roof), 0, 3.0, d / 2 + 0.55);
  for (const sx of [-1, 1]) cyl(g, 0.07, 0.07, 2.95, trim, sx * 1.02, 1.5, d / 2 + 1.0, 10);
  box(g, 2.4, 0.18, 1.25, flat('#c3beb4'), 0, 0.09, d / 2 + 0.62);
  for (const sx of [-1, 1]) windowUnit(g, sx * w * 0.31, 1.75, d / 2 + 0.03, 1.25, 1.35, lit);
  for (const sx of [-1, 1]) windowUnit(g, sx * w * 0.24, 4.2, d / 2 + 0.03, 1.15, 1.25, lit && sx > 0);
  mesh(g, new THREE.CircleGeometry(0.45, 24), trim, 0, h + rise * 0.42, d / 2 + 0.04);
  mesh(g, new THREE.CircleGeometry(0.34, 24), flat(lit ? '#ffd98a' : '#3a5a86', lit ? { emissive: '#ffb347', emissiveIntensity: 0.55 } : {}), 0, h + rise * 0.42, d / 2 + 0.06);
  return g;
}

function fence(scene, x0, z0, x1, z1, snow) {
  const len = Math.hypot(x1 - x0, z1 - z0), g = group(scene, (x0 + x1) / 2, 0, (z0 + z1) / 2, -Math.atan2(z1 - z0, x1 - x0));
  const wood = flat('#f6f3ea', { roughness: 0.75 }), n = Math.floor(len / 0.34);
  for (let i = 0; i <= n; i++) {
    const x = -len / 2 + i * len / n;
    box(g, 0.13, 0.82, 0.06, wood, x, 0.45, 0);
    mesh(g, new THREE.ConeGeometry(0.092, 0.14, 4), wood, x, 0.93, 0).rotation.y = Math.PI / 4;
  }
  for (const y of [0.3, 0.68]) box(g, len, 0.09, 0.05, wood, 0, y, -0.05);
  if (snow) box(g, len, 0.06, 0.1, flat('#f4f8ff'), 0, 0.74, -0.04);
}

/** a round cartoon tree */
function tree(scene, x, z, s = 1, snow = false, seed = 1) {
  const g = group(scene, x, 0, z), r = rng(seed * 7 + 3);
  cyl(g, 0.16 * s, 0.26 * s, 2.2 * s, flat('#7a5236'), 0, 1.1 * s, 0, 9);
  const greens = snow ? ['#e8f0fb', '#d9e6f7'] : ['#4f9e3c', '#63b045', '#438c38'];
  for (let i = 0; i < 6; i++) {
    const m = mesh(g, new THREE.IcosahedronGeometry((0.85 + r() * 0.5) * s, 2), flat(greens[i % greens.length], { roughness: 0.95 }),
      (r() - 0.5) * 1.5 * s, (2.7 + r() * 1.4) * s, (r() - 0.5) * 1.2 * s);
    m.scale.y = 0.9;
  }
}
function bush(scene, x, z, s = 1, snow = false) {
  const g = group(scene, x, 0, z), m = flat(snow ? '#e8f0fb' : '#479a38', { roughness: 0.95 });
  for (const [dx, dy, r] of [[-0.35, 0.28, 0.34], [0, 0.42, 0.46], [0.38, 0.3, 0.36]]) mesh(g, new THREE.IcosahedronGeometry(r * s, 2), m, dx * s, dy * s, 0);
}

const SUBURB_HOUSES = ['ks_building_type_a', 'ks_building_type_c', 'ks_building_type_f', 'ks_building_type_h', 'ks_building_type_k', 'ks_building_type_n'];

export default async function ({ THEMES, PROPS }) {
  THEMES.lib_suburb = (scene, o = {}) => {
    const night = isNight(o), horror = isHorror(o), snow = !!o.snow, lights = o.lights ?? (night && !horror), lampList = [];
    { const m = mesh(scene, new THREE.PlaneGeometry(900, 900), flat(snow ? '#e4ecfb' : '#63ad3f', { roughness: 1 })); m.rotation.x = -Math.PI / 2; m.castShadow = false; }   // plain snow, or green under the blades
    const pathMat = snow ? flat('#c9d6ee') : paving(2, 8);
    slab(scene, 0, -2, 2.2, 8.4, pathMat);                                              // walk up to the door
    slab(scene, 6.4, -0.5, 3.4, 12, flat(snow ? '#b9c6e0' : '#a9a7a2'), 0.025);          // driveway
    slab(scene, 0, 8.6, 60, 2.6, flat(snow ? '#d5e0f4' : '#d9d5cc'), 0.03);              // pavement
    slab(scene, 0, 14, 200, 8, flat(snow ? '#8f9bb8' : '#5b6070'), 0.015);              // street
    // the story's house, then the neighbours (pack houses when imported)
    const hero = group(scene, -0.3, 0, -9);
    hero.add(makeHouse({ color: o.color || '#6fbfd6', lit: night && !horror, snow, lights }));
    [[-12.5, -8.5, 0.12, '#f2c265', '#8a4f3d', '#3f7a5a'], [12.5, -9.5, -0.1, '#e98a78', '#4b5f7d', '#3b5c9a'],
     [-13, 22, Math.PI, '#b9a3dd', '#5a4a6e', '#d8503f'], [1, 23, Math.PI, '#9ccf8a', '#7a4a3a', '#3b5c9a'], [15, 22, Math.PI, '#f0dca0', '#8a4f3d', '#3f7a5a']]
      .forEach(([x, z, rot, color, roof, door], i) => place(scene, SUBURB_HOUSES[i], x, z, { rot, length: 8, night: night && (!horror || i === 1), fallback: () => makeHouse({ w: 6.4, d: 5, h: 5, color, roof, door, lit: night && (horror ? i === 1 : i % 2 === 0), snow, lights: lights && i % 2 === 1, seed: i }) }));
    for (const x of [-1.75, 1.15]) {                                                        // flower pots by the door
      const g = group(scene, x, 0, -5.45);
      cyl(g, 0.24, 0.17, 0.42, flat('#c8643c'), 0, 0.21, 0);
      mesh(g, new THREE.IcosahedronGeometry(0.28, 2), flat(snow ? '#e8f0fb' : '#4f9e3c'), 0, 0.6, 0);
      if (!snow) for (const [dx, dy, dz] of [[-0.12, 0.8, 0.18], [0.14, 0.72, 0.2], [0.02, 0.88, 0.1]]) mesh(g, new THREE.SphereGeometry(0.06, 10, 8), flat(x < 0 ? '#ff6f91' : '#ffd23f'), dx, dy, dz);
    }
    for (const x of [-3.7, 3.4]) {                                                          // garden lanterns
      const g = group(scene, x, 0, -3.4);
      cyl(g, 0.04, 0.05, 0.8, flat('#2e3240', { metalness: 0.5 }), 0, 0.4, 0, 8);
      box(g, 0.22, 0.26, 0.22, flat('#ffe2a0', { emissive: '#ffc061', emissiveIntensity: night ? 1.3 : 0.1 }), 0, 0.92, 0);
      mesh(g, new THREE.ConeGeometry(0.2, 0.14, 4), flat('#2e3240'), 0, 1.12, 0).rotation.y = Math.PI / 4;
    }
    fence(scene, -5.4, -5.6, -5.4, 6.6, snow); fence(scene, 4.5, -5.6, 4.5, -4.4, snow); fence(scene, 4.5, 3.6, 4.5, 6.6, snow);   // open beside the driveway
    fence(scene, -5.4, 6.6, -1.3, 6.6, snow); fence(scene, 1.3, 6.6, 4.5, 6.6, snow);
    for (const [x, s] of [[-3.3, 1], [-2.1, 0.7], [2.1, 0.7], [3.3, 1]]) bush(scene, x, -5.7, s, snow);
    [[-8, -13, 1.3], [7.5, -13.5, 1.5], [-18, -14, 1.7], [18, -14, 1.4], [-7.4, 3.5, 0.85], [10.5, 4.5, 1], [-20, 4, 1.4], [20, 2, 1.3], [-3, -18, 1.8], [11, -19, 1.6]]
      .forEach(([x, z, s], i) => tree(scene, x, z, s, snow, i + 1));
    const mail = group(scene, -2.1, 0, 7.2);
    cyl(mail, 0.06, 0.07, 1.1, flat('#6a4a32'), 0, 0.55, 0, 8); box(mail, 0.42, 0.36, 0.62, flat('#2f7fd0', { roughness: 0.45, metalness: 0.2 }), 0, 1.25, 0); box(mail, 0.05, 0.34, 0.08, flat('#e03b30'), 0.25, 1.45, 0.1);
    if (o.car !== false) {
      const color = typeof o.car === 'string' ? o.car : '#f2b134';
      place(scene, 'car_sedan_12', 6.4, -1.6, { rot: -Math.PI / 2, color, fallback: carOr(PROPS, color) });
    }
    const ups = [];
    if (snow) {
      const white = flat('#f4f8ff', { roughness: 0.85 }), r = rng(31);
      for (let i = 0; i < 70; i++) {                                                     // drifts, clear of the action
        const x = (r() < 0.5 ? -1 : 1) * (1.5 + r() * 12), z = -6 + r() * 14, m = mesh(scene, new THREE.SphereGeometry(0.25 + r() * 0.55, 14, 10), white, x, -0.05, z);
        m.scale.y = 0.35;
      }
      const man = group(scene, 2.6, 0, -2.6), coal = flat('#23232b');                    // a snowman by the walk
      for (const [y, r2] of [[0.42, 0.5], [1.08, 0.36], [1.58, 0.26]]) mesh(man, new THREE.SphereGeometry(r2, 18, 14), white, 0, y, 0);
      for (const sx of [-1, 1]) mesh(man, new THREE.SphereGeometry(0.035, 8, 6), coal, sx * 0.09, 1.65, 0.24);
      mesh(man, new THREE.ConeGeometry(0.05, 0.28, 8), flat('#f28a2a'), 0, 1.56, 0.36).rotation.x = Math.PI / 2;
      cyl(man, 0.19, 0.19, 0.3, coal, 0, 1.94, 0); cyl(man, 0.3, 0.3, 0.04, coal, 0, 1.8, 0);
      const sack = group(scene, -2.5, 0, -2.2);                                             // parcels on the other side
      for (const [x, y, z, s, c2] of [[0, 0.3, 0, 0.6, '#e4463a'], [0.55, 0.2, 0.3, 0.4, '#2f8fe0'], [0.05, 0.77, 0, 0.34, '#f2b134']]) { box(sack, s, s, s, flat(c2), x, y, z); box(sack, s * 1.03, s * 1.03, s * 0.16, flat('#f7f4ec'), x, y, z); }
      ups.push(addFx(scene, [{ type: 'weather', kind: 'snow', at: [0, 0, 0], radius: 22, count: 1600, size: 1.0 }]));
    } else {
      ups.push(lawn(scene, { skip: [[-1.2, -6.2, 1.2, 2.2], [4.6, -7, 8.2, 6], [-4.2, -12, 3.6, -5.9]] }));
      for (const [x, z, s] of [[-4.8, -3, 0.18], [-4.9, 1.4, 0.13], [3.9, -4.6, 0.16]]) rock(scene, x, z, s, 0, '#a8a49c', 5);
    }
    if (night) {
      for (const [x, y, z, power] of [[-0.3, 2.6, -6.6, 5], [-3.6, 2.2, -4.8, 4], [3.2, 2.6, 1.5, 6]]) {
        const l = new THREE.PointLight('#ffbf6e', horror ? power * 0.7 : power, 11, 1.6); l.position.set(x, y, z); scene.add(l); lampList.push({ l, power: l.intensity });
      }
    }
    if (horror) ups.push(haunt(scene, lampList));
    return {
      ...(horror && { exposure: 1.05, charLight: 0.55 }),
      anchors: { lawn: [0, 0, 0], path: [0, 0, 2.5], porch: [-0.3, 0, -5.2], wall: [-2.6, 0, -5.6], driveway: [5.6, 0, 1.5], car: [6.4, 0, -1.6], gate: [0, 0, 6.6], mailbox: [-2.1, 0, 7.2] },
      update: (t, cam) => ups.forEach(u => u(t, cam)),
    };
  };
  THEMES.lib_suburb.sky = (o) => (isHorror(o) ? 'night_lit' : o.night ? 'blue_hour' : 'clear_day');
  THEMES.lib_suburb.grade = (o) => ({ preset: isHorror(o) ? 'night' : isNight(o) ? 'vivid_night' : 'vivid' });
  THEMES.lib_suburb.models = ['car_sedan_12', 'ic_car_06', ...SUBURB_HOUSES];

  const SHOPS = ['ic_eco_building_terrace', 'ic_eco_building_grid', 'ic_regular_building_twisted_tower_large', 'ic_eco_building_slope'];
  const CARS = ['car_sedan_04', 'car_sedan_09', 'car_sedan_19', 'car_sedan_11'], PASSING = 'car_sedan_13';
  const WORKS = ['cs_prop_traffic_cone', 'cs_prop_safety_barricade_fence', 'cs_prop_beacon_warning_light'];
  const PAINT = ['#e4463a', '#2f8fe0', '#f2b134', '#f2f2ee', '#3aa66b'];

  THEMES.lib_cartoon_street = (scene, o = {}) => {
    const night = isNight(o), horror = isHorror(o), lampList = [];
    ground(scene, 'asphalt', 900, 225, '#8f95a8');
    const walk = paving(44, 6, '#c9c6c4');
    const kerb = flat('#e7e2d8');
    box(scene, 80, 0.16, 11, walk, 0, -0.06, 0.5); box(scene, 80, 0.2, 0.3, kerb, 0, -0.04, -5.0);     // pavement under the action
    box(scene, 80, 0.16, 8, walk, 0, -0.06, -19); box(scene, 80, 0.2, 0.3, kerb, 0, -0.04, -15.0);     // the far pavement
    for (let x = -38; x <= 38; x += 3.6) slab(scene, x, -10, 1.8, 0.18, flat('#f4f1e6'), 0.012);
    const fallbackShop = (i) => () => PROPS.house({ w: 8, d: 10, h: 10 + (i % 3) * 3, style: ['cream', 'teal', 'brick', 'beige'][i % 4], roof: 'flat', door: false, timber: false, seed: i + 4 });
    [[-23, 13], [-8, 14], [8, 13], [23, 14]].forEach(([x, len], i) => place(scene, SHOPS[i], x, -30, { length: len, night: night && (!horror || i === 1), fallback: fallbackShop(i) }));
    [[-24, 6, 1], [24, 6, 2]].forEach(([x, z, i]) => place(scene, SHOPS[i], x, z, { length: 12, night: night && !horror, rot: x < 0 ? Math.PI / 2 : -Math.PI / 2, fallback: fallbackShop(i) }));
    // parked along both kerbs, one car passing on the far lane
    [[-9, -6.6, 0, 0], [8.5, -6.6, 0, 1], [-4, -13.4, Math.PI, 2], [14, -13.4, Math.PI, 4]].forEach(([x, z, rot, i]) =>
      place(scene, CARS[i], x, z, { rot, color: PAINT[i], fallback: carOr(PROPS, PAINT[i]) }));
    const passing = o.traffic === false || horror ? null : place(scene, PASSING, -30, -9, { color: PAINT[3], fallback: carOr(PROPS, PAINT[3]) });
    // road works at the kerb
    place(scene, WORKS[1], 1.9, -5.7, { fallback: () => null });
    for (const x of [0.3, 3.5]) place(scene, WORKS[0], x, -5.6, { fallback: () => null });
    place(scene, WORKS[2], -1.1, -5.7, { fallback: () => null });
    place(scene, 'ic_traffic_light_001', 5.4, -5.4, { rot: Math.PI, fallback: () => PROPS.traffic_light() });
    place(scene, 'ic_bus_stop_02', -5.6, -4.1, { fallback: () => PROPS.bench() });
    place(scene, 'ic_trash_can_06', 4.4, -4.3, { fallback: () => PROPS.trash_can() });
    place(scene, 'ic_fountain_03', 13, 0, { fallback: () => null });
    for (const [x, z] of [[-10, -4], [10, -4], [-14, -18], [2, -18], [17, -18]]) place(scene, 'ic_bush_06', x, z, { fallback: () => PROPS.trash_can({ color: '#3f8a3a' }) });
    for (const x of [-6.8, 6.8]) {
      const g = group(scene, x, 0, -4.6);
      cyl(g, 0.07, 0.11, 4.6, flat('#343a48', { metalness: 0.5 }), 0, 2.3, 0, 10);
      mesh(g, new THREE.SphereGeometry(0.24, 14, 10), flat('#fff2c8', { emissive: '#ffd27a', emissiveIntensity: night ? 3 : 0.15 }), 0, 4.75, 0);
      if (night) { const l = new THREE.PointLight('#ffc97a', 26, 14, 1.5); l.position.set(0, 4.6, 0.3); g.add(l); lampList.push({ l, power: 26 }); }
    }
    for (const x of [-3.1, 3.1]) {                                                         // planters behind the action
      const g = group(scene, x, 0, -3.6);
      box(g, 1.1, 0.55, 0.6, flat('#c8643c'), 0, 0.3, 0); box(g, 1.2, 0.08, 0.7, flat('#e0805a'), 0, 0.6, 0);
      for (const [dx, r2] of [[-0.3, 0.26], [0.05, 0.36], [0.36, 0.25]]) mesh(g, new THREE.IcosahedronGeometry(r2, 2), flat('#4f9e3c'), dx, 0.82, 0);
    }
    for (const [x, z] of [[-2.2, -16.5], [5, -16.5], [-12, -5.6]]) tree(scene, x, z, 0.9, false, Math.abs(Math.round(x)) + 1);
    place(scene, 'ic_billboard_4x1_03', 0, -19.5, { length: 7, fallback: () => null });
    const flickerLamps = horror ? haunt(scene, lampList) : null;
    return {
      ...(horror && { exposure: 1.05, charLight: 0.55 }),
      anchors: { pavement: [0, 0, 0], kerb: [0, 0, -4.2], road: [0, 0, -9], bus_stop: [-5.6, 0, -3], shop: [-8, 0, -18], near_end: [0, 0, 4] },
      update: (t) => { if (passing) passing.position.x = ((t * 7 + 12) % 70) - 35; flickerLamps?.(t); },
    };
  };
  THEMES.lib_cartoon_street.sky = THEMES.lib_suburb.sky;
  THEMES.lib_cartoon_street.grade = THEMES.lib_suburb.grade;
  THEMES.lib_cartoon_street.models = [...SHOPS, ...CARS, PASSING, ...WORKS, 'ic_car_06', 'ic_traffic_light_001', 'ic_bus_stop_02', 'ic_trash_can_06', 'ic_fountain_03', 'ic_bush_06', 'ic_billboard_4x1_03'];
}
