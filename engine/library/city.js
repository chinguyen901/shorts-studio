// In City: the night places of the channel's city (references/channel-in-city.md).
//   lib_apartment_hall  a corridor with numbered doors and a lift at the far end
//   lib_subway          a platform, a track and a tiled wall with the station name
//   lib_store24         a 24-hour store: shelves, fridges, a counter
// Props that change inside a shot (shot-local seconds): lift, metro, departures. They are registered when a set of
// this file is used by the spec. All three sets are indoors (no sky).
// Extra dressing uses the model packs (scripts/import_blend.py, import_pack.py); a missing model is simply left out.
// "decor": false gives the older, plainer look (to re-render an earlier episode unchanged).
import * as THREE from 'three';
import * as P from './painters.js';
import { box, cyl, flat, mesh } from './common.js';
import { canvasTex, photoTex } from '../src/core/textures.js';
import { modelInstance } from '../src/core/assets.js';

const glow = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

/** a flat panel with centred text; returns { mesh, set(text) } that only redraws when the text changes */
function label(parent, text, w, h, x, y, z, { fg = '#f4efe2', bg = '#171a21', lit = true, ry = 0 } = {}) {
  let c2d, shown = null;
  const W = 512, H = Math.max(64, Math.round(512 * h / w));
  const tex = canvasTex(W, H, (g) => { c2d = g; });
  const draw = (value) => {
    const s = String(value);
    if (s === shown) return;
    shown = s;
    c2d.fillStyle = bg; c2d.fillRect(0, 0, W, H);
    c2d.fillStyle = fg; c2d.textAlign = 'center'; c2d.textBaseline = 'middle';
    const lines = s.split('\n');
    let px = Math.floor(H * 0.7 / lines.length);
    for (; px > 12; px -= 2) { c2d.font = `900 ${px}px "Archivo Black", sans-serif`; if (lines.every(l => c2d.measureText(l).width < W * 0.9)) break; }
    lines.forEach((l, i) => c2d.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * px * 1.15));
    tex.needsUpdate = true;
  };
  draw(text);
  const mat = lit ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z); m.rotation.y = ry; parent.add(m);
  return { mesh: m, set: draw };
}

/** a named group the board counts as one object of set dressing */
function group(scene, x = 0, y = 0, z = 0, rotY = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; g.userData.prop = true; scene.add(g); return g;
}

/** a pack model of a given length along x, or nothing when the pack is not imported */
function extra(scene, name, x, z, { rot = 0, y = 0, length, color } = {}) {
  const m = modelInstance(name, { length, color });
  if (!m) return null;
  const g = group(scene, x, y, z, rot); g.add(m); return g;
}

const HALL = ['bx_boxes_02', 'bx_boxes_03', 'bx_boxes_09', 'potted_plant_01', 'potted_plant_02', 'drawer_cabinet'];
const METRO = ['ic_trash_can_06', 'ic_trash_03', 'ic_graffiti_03', 'ic_billboard_2x1_03', 'fire_hydrant', 'cs_prop_traffic_cone', 'cs_prop_safety_barricade_fence', 'cs_prop_aframe_warning_sign'];
const STORE = ['car_sedan_19', 'bx_boxes_02', 'bx_boxes_05', 'potted_plant_01', 'cs_prop_aframe_warning_sign', 'ic_trash_can_06'];

function lamp(scene, x, y, z, color, power, range, shadow = false) {
  const l = new THREE.PointLight(color, power, range, 1.4); l.position.set(x, y, z);
  l.castShadow = shadow; if (shadow) l.shadow.mapSize.set(1024, 1024);
  scene.add(l); return l;
}

function ease(t, t0, dur) { const u = Math.min(1, Math.max(0, (t - t0) / dur)); return u * u * (3 - 2 * u); }

/** lift {floor: "4", floors: [[t, "13"], ...], open: seconds, close: seconds}; faces +z, 2.6 m wide */
function makeLift(o = {}) {
  const g = new THREE.Group(), steel = flat('#9aa3ad', { metalness: 0.65, roughness: 0.35 }), frame = flat('#4a4f58', { metalness: 0.5 });
  box(g, 2.3, 3.0, 0.05, flat('#d8c9a0', { emissive: '#6a5a34', emissiveIntensity: 0.8 }), 0, 1.5, -0.1);    // the lit car
  box(g, 2.2, 0.05, 0.05, steel, 0, 1.05, -0.06);                                                            // handrail
  const doors = [-1, 1].map((s) => box(g, 1.14, 2.98, 0.08, steel, s * 0.575, 1.49, 0));
  for (const s of [-1, 1]) box(g, 0.16, 3.2, 0.16, frame, s * 1.23, 1.6, 0.05);
  box(g, 2.62, 0.16, 0.16, frame, 0, 3.08, 0.05);
  const display = label(g, o.floor ?? '1', 0.9, 0.42, 0, 3.45, 0.09, { fg: '#ff5a3c', bg: '#14090a' });
  box(g, 0.2, 0.42, 0.05, frame, 1.55, 1.45, 0.04);
  mesh(g, new THREE.SphereGeometry(0.045, 10, 8), glow('#ffcf5a'), 1.55, 1.52, 0.08);
  g.userData.update = (t) => {
    let k = o.open != null ? ease(t, o.open, o.openFor ?? 1.1) : (o.doors === 'open' ? 1 : 0);
    if (o.close != null) k *= 1 - ease(t, o.close, 1.1);
    doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (0.575 + k * 1.02); d.scale.x = 1 - k * 0.8; });
    let value = o.floor ?? '1';
    for (const [at, f] of o.floors || []) if (t >= at) value = f;
    display.set(value);
  };
  g.userData.update(0);
  return g;
}

/** metro {arrive: seconds, leave: seconds, color, empty}; runs along x, its windows face +z */
function makeMetro(o = {}) {
  const g = new THREE.Group(), cars = new THREE.Group(); g.add(cars);
  const body = flat(o.color || '#cfd6de', { metalness: 0.45, roughness: 0.4 });
  for (let c = -1; c <= 1; c++) {
    const x = c * 9.2;
    box(cars, 9, 2.7, 2.6, body, x, 1.45, 0);
    box(cars, 9.02, 0.3, 2.62, flat(o.stripe || '#e0662b'), x, 0.9, 0);
    for (let i = -3; i <= 3; i++) {
      const door = Math.abs(i) === 2;
      box(cars, door ? 0.8 : 0.95, door ? 2.1 : 0.95, 0.04, glow(o.empty === false ? '#ffe6ad' : '#d6f0d8'), x + i * 1.2, door ? 1.3 : 1.95, 1.32);
    }
  }
  g.userData.update = (t) => {
    let x = 0;
    if (o.arrive != null) x = -34 * (1 - ease(t, o.arrive, o.arriveFor ?? 2.2));
    if (o.leave != null && t > o.leave) x = 34 * Math.pow(Math.min(1, (t - o.leave) / 2.5), 2);
    cars.position.x = x;
  };
  g.userData.update(0);
  return g;
}

/** departures {lines: ["LINE 4  00:13"], changes: [[t, ["NOT IN SERVICE"]]]}; faces +z */
function makeDepartures(o = {}) {
  const g = new THREE.Group(), first = [].concat(o.lines || ['LINE 4   00:13']);
  box(g, 2.9, 1.15, 0.12, flat('#2b2f36', { metalness: 0.5 }), 0, 0, -0.07);
  const panel = label(g, first.join('\n'), 2.75, 1.0, 0, 0, 0.01, { fg: o.color || '#ffb23c', bg: '#0c0d10' });
  g.userData.update = (t) => {
    let lines = first;
    for (const [at, next] of o.changes || []) if (t >= at) lines = [].concat(next);
    panel.set(lines.join('\n'));
  };
  return g;
}

/** povdoors {open: seconds, openFor}: seen from inside the lift, two steel doors slide apart; the camera stands at +z */
function makePovDoors(o = {}) {
  const g = new THREE.Group(), steel = flat('#7d868f', { metalness: 0.75, roughness: 0.32 }), frame = flat('#3a3f46', { metalness: 0.6, roughness: 0.4 });
  const doors = [-1, 1].map((s) => {
    const d = new THREE.Group(); d.position.x = s * 0.62; g.add(d);
    box(d, 1.24, 3.5, 0.07, steel, 0, 1.75, 0);
    for (const y of [0.9, 2.6]) box(d, 0.9, 1.3, 0.02, steel, 0, y, 0.045);
    box(d, 0.04, 3.5, 0.09, frame, -s * 0.6, 1.75, 0);
    return d;
  });
  for (const s of [-1, 1]) box(g, 2.8, 4.4, 0.16, frame, s * 2.65, 2.2, 0.05);
  box(g, 2.6, 0.9, 0.16, frame, 0, 3.95, 0.05);
  const display = label(g, o.floor ?? '13', 0.5, 0.25, 0, 3.3, 0.15, { fg: '#ff5a3c', bg: '#14090a' });
  g.userData.update = (t) => {
    const k = ease(t, o.open ?? 0.5, o.openFor ?? 1.6);
    doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (0.62 + k * 1.25); });
    display.set(o.floor ?? '13');
  };
  g.userData.update(0);
  return g;
}

export default function ({ THEMES, registerProp }) {
  registerProp('povdoors', makePovDoors);
  registerProp('lift', makeLift);
  registerProp('metro', makeMetro);
  registerProp('departures', makeDepartures);

  // ---- corridor: |x| < 4, the lift wall at z = -13, numbered doors on both sides ----
  // "mood": "night" (default, a tired old building) | "horror" (cold, dead and flickering lamps) | "lobby"
  // "flicker": 0..1, "window": true/false (a rainy window on the end wall), "lift": false, "floor", "numbers"
  THEMES.lib_apartment_hall = (scene, o = {}) => {
    const W = 8, H = 4.4, Z0 = -13, Z1 = 19, L = Z1 - Z0, mid = (Z0 + Z1) / 2;
    const mood = o.mood || (o.dim ? 'horror' : 'night'), horror = mood === 'horror', lobby = mood === 'lobby';
    const flicker = o.flicker ?? (horror ? 1 : mood === 'night' ? 0.15 : 0);
    const C = {
      night:  { wall: '#b9a88c', wain: '#2f4a47', trim: '#d9cfba', floor: '#8a6a52', carpet: ['#5e1f27', '#b98a4a'], ceil: '#8f877a', sky: '#aab8d8', ground: '#2a2430', hemi: 0.5, lamp: '#ffd39a', power: 9, bg: '#0d0b12' },
      horror: { wall: '#71828a', wain: '#1d2b30', trim: '#6d7a7c', floor: '#3f3a38', carpet: ['#6a1a22', '#6b4a2c'], ceil: '#394247', sky: '#5d7694', ground: '#0c1014', hemi: 0.3, lamp: '#cfe3d8', power: 8, bg: '#05080b' },
      lobby:  { wall: '#c4b496', wain: '#5a3628', trim: '#e6dcc4', floor: '#9a8d7a', carpet: ['#1f4750', '#c9a45c'], ceil: '#a89f90', sky: '#c4d0e8', ground: '#3a2c28', hemi: 0.6, lamp: '#ffdcae', power: 10, bg: '#100d12' },
    }[mood];
    const r = P.rand(o.seed || (horror ? 13 : 4));
    scene.background = new THREE.Color(C.bg);
    scene.add(new THREE.HemisphereLight(C.sky, C.ground, C.hemi));

    // surfaces: the real photos when the asset library is there, painted ones otherwise
    const surface = (kind, fallback, color, rx, ry, rough = 0.9) => {
      const t = photoTex(kind);
      if (t) { t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, color, roughness: rough }); }
      return P.mat(fallback, rx, ry, { color });
    };
    const wall = surface('wall', P.plaster(8, 34), C.wall, 14, 2), wain = flat(C.wain, { roughness: 0.6 }), trim = flat(C.trim, { roughness: 0.55 });
    box(scene, W, 0.1, L, surface('wood', P.planks(3), C.floor, 3, 12, 0.55), 0, -0.05, mid).castShadow = false;
    for (const s of [-1, 1]) {
      box(scene, 0.2, H, L, wall, s * (W / 2 + 0.1), H / 2, mid);
      const x = s * (W / 2 - 0.03);
      box(scene, 0.06, 1.25, L, wain, x, 0.625, mid);
      box(scene, 0.11, 0.09, L, trim, x, 1.29, mid);                       // dado rail
      box(scene, 0.1, 0.2, L, flat('#1a1614'), x, 0.1, mid);               // skirting
      box(scene, 0.22, 0.14, L, trim, x, H - 0.07, mid);                   // cornice
      for (let z = Z0 + 0.8; z < Z1; z += 1.5) box(scene, 0.035, 0.72, 1.05, flat(C.wain, { roughness: 0.4 }), s * (W / 2 - 0.085), 0.68, z);
    }
    box(scene, W, H, 0.2, wall, 0, H / 2, Z0 - 0.1);
    box(scene, W, H, 0.2, wall, 0, H / 2, Z1 + 0.1);
    box(scene, W, 0.1, L, flat(C.ceil), 0, H + 0.05, mid).castShadow = false;
    for (let z = -11; z <= 13; z += 4) box(scene, W, 0.2, 0.34, flat(C.ceil, { roughness: 0.7 }), 0, H - 0.1, z);   // beams give depth
    for (const dx of [-3.3, -3.0]) { const pipe = cyl(scene, 0.07, 0.07, L, flat('#5b5148', { metalness: 0.6, roughness: 0.5 }), dx, H - 0.32, mid, 10); pipe.rotation.x = Math.PI / 2; }

    // the runner: a border and a repeating medallion
    const rug = canvasTex(256, 512, (g) => {
      const [base, gold] = C.carpet;
      g.fillStyle = base; g.fillRect(0, 0, 256, 512);
      g.strokeStyle = gold; g.lineWidth = 9; g.strokeRect(16, -20, 224, 552); g.lineWidth = 3; g.strokeRect(34, -20, 188, 552);
      for (let y = 64; y < 512; y += 128) {
        g.save(); g.translate(128, y); g.rotate(Math.PI / 4); g.lineWidth = 6; g.strokeRect(-34, -34, 68, 68); g.fillStyle = gold; g.fillRect(-9, -9, 18, 18); g.restore();
      }
      for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.16})`; g.fillRect(r() * 256, r() * 512, 3, 3); }
    });
    rug.wrapS = rug.wrapT = THREE.RepeatWrapping; rug.repeat.set(1, L / 4.8);
    box(scene, 2.5, 0.025, L - 1, new THREE.MeshStandardMaterial({ map: rug, roughness: 0.95 }), 0, 0.012, mid).castShadow = false;

    // decals: damp stains, peeling paper, cobwebs
    const decal = (parent, w, h, x, y, z, ry, draw, opacity = 1) => {
      const t = canvasTex(256, 256, draw);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity, depthWrite: false, roughness: 1 }));
      m.position.set(x, y, z); m.rotation.y = ry; parent.add(m); return m;
    };
    const stain = (g) => { for (let i = 0; i < 9; i++) { const x = 70 + r() * 110, y = 40 + r() * 90, rad = 25 + r() * 55; const gr = g.createRadialGradient(x, y, 3, x, y, rad); gr.addColorStop(0, 'rgba(40,30,15,0.45)'); gr.addColorStop(1, 'rgba(40,30,15,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); }
      for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(40,30,15,0.28)'; g.fillRect(80 + r() * 100, 100, 3 + r() * 4, 60 + r() * 90); } };
    const web = (g) => { g.strokeStyle = 'rgba(230,235,240,0.55)'; g.lineWidth = 1.6; for (let a = 0; a <= 6; a++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a * Math.PI / 12) * 250, Math.sin(a * Math.PI / 12) * 250); g.stroke(); }
      for (let d = 40; d < 240; d += 30) { g.beginPath(); for (let a = 0; a <= 6; a++) { const k = a % 2 ? 0.92 : 1; g.lineTo(Math.cos(a * Math.PI / 12) * d * k, Math.sin(a * Math.PI / 12) * d * k); } g.stroke(); } };
    const peel = (g) => { g.fillStyle = 'rgba(70,60,45,0.85)'; g.beginPath(); g.moveTo(90, 20); for (let i = 0; i < 9; i++) g.lineTo(90 + r() * 80, 30 + i * 22); g.lineTo(70, 225); g.closePath(); g.fill(); g.fillStyle = 'rgba(215,200,170,0.9)'; g.beginPath(); g.moveTo(92, 25); g.quadraticCurveTo(170, 80, 120, 175); g.lineTo(100, 100); g.closePath(); g.fill(); };
    const worn = horror ? 7 : lobby ? 0 : 3;
    for (let i = 0; i < worn; i++) {
      const s = i % 2 ? 1 : -1, z = -11 + i * 2.3 + r();
      decal(scene, 1.5, 1.8, s * (W / 2 - 0.02), 2.6 + r() * 0.8, z, -s * Math.PI / 2, i % 3 === 2 ? peel : stain);
    }
    if (!lobby) for (const s of [-1, 1]) { const m = decal(scene, 1.3, 1.3, s * 3.35, H - 0.68, Z0 + 0.06, 0, web, horror ? 0.9 : 0.5); if (s > 0) m.scale.x = -1; }

    // numbered doors in deep frames; a strip of light under the ones that are lived in
    const numbers = o.numbers || ['401', '402', '403', '404', '405', '406', '407', '408'];
    numbers.forEach((n, i) => {
      const s = i % 2 ? 1 : -1, z = -10 + Math.floor(i / 2) * 4.2, g = group(scene, s * (W / 2 - 0.1), 0, z, -s * Math.PI / 2);
      for (const dx of [-0.78, 0.78]) box(g, 0.2, 3.15, 0.2, trim, dx, 1.575, 0.04);
      box(g, 1.86, 0.2, 0.24, trim, 0, 3.22, 0.04);
      const wood = surface('wood', P.planks(i % 3 + 1), horror ? '#4a3a30' : '#8a5a3c', 0.6, 1, 0.5);
      box(g, 1.36, 3.02, 0.08, wood, 0, 1.51, 0);
      for (const y of [0.72, 2.0]) { box(g, 0.98, 0.98, 0.03, trim, 0, y, 0.05); box(g, 0.86, 0.86, 0.04, wood, 0, y, 0.06); }
      mesh(g, new THREE.SphereGeometry(0.065, 14, 10), flat('#c9a24a', { metalness: 0.9, roughness: 0.25 }), 0.5, 1.36, 0.13);
      box(g, 0.1, 0.22, 0.02, flat('#c9a24a', { metalness: 0.8, roughness: 0.3 }), 0.5, 1.2, 0.08);
      label(g, n, 0.46, 0.24, 0, 2.72, 0.1, { fg: '#2b2118', bg: '#c9a24a', lit: false });
      box(g, 0.05, 0.05, 0.02, flat('#111'), 0, 2.42, 0.08);
      box(g, 0.85, 0.035, 0.55, flat(horror ? '#2a211c' : '#5b4636'), 0, 0.03, 0.42);
      if (!horror || i === 3) box(g, 1.2, 0.035, 0.03, glow('#ffb45a'), 0, 0.07, 0.07);
      if (horror && i % 3 === 0) for (let k = 0; k < 5; k++) box(g, 0.42, 0.04, 0.3, flat('#b8b09c'), -0.45 + k * 0.05, 0.05 + k * 0.045, 0.45).rotation.y = r() - 0.5;   // papers nobody took in
    });

    // things along the walls: they catch the light and give the corridor a floor plan
    const extinguisher = group(scene, 3.72, 0, -11.9);
    cyl(extinguisher, 0.17, 0.17, 0.72, flat('#a82b25', { metalness: 0.4, roughness: 0.35 }), 0, 0.95, 0);
    box(extinguisher, 0.2, 0.08, 0.08, flat('#22242a'), 0, 1.38, 0);
    const fuse = group(scene, -3.86, 2.35, -7.9, Math.PI / 2);
    box(fuse, 0.9, 0.75, 0.14, flat('#707a80', { metalness: 0.7, roughness: 0.45 }), 0, 0, 0);
    label(fuse, 'DANGER', 0.55, 0.16, 0, 0.2, 0.08, { fg: '#111111', bg: '#e8c23a', lit: false });
    for (const dx of [-0.25, 0.1]) cyl(fuse, 0.03, 0.03, 1.4, flat('#2a2d32'), dx, -1.05, 0, 6);
    const radiator = group(scene, -3.72, 0, 0.4, Math.PI / 2);
    for (let k = 0; k < 9; k++) box(radiator, 0.11, 0.8, 0.22, flat('#8a8f92', { metalness: 0.6, roughness: 0.5 }), -0.6 + k * 0.15, 0.55, 0);
    const chair = group(scene, 3.35, 0, -7.9, -0.7);
    const cw = flat(horror ? '#2f241d' : '#6b4a32', { roughness: 0.6 });
    box(chair, 0.62, 0.09, 0.6, cw, 0, 0.62, 0); box(chair, 0.62, 0.8, 0.07, cw, 0, 1.05, -0.27);
    for (const dx of [-0.26, 0.26]) for (const dz of [-0.25, 0.25]) box(chair, 0.07, 0.62, 0.07, cw, dx, 0.31, dz);
    const stair = group(scene, -2.6, 3.5, Z0 + 0.05);
    label(stair, 'STAIRS', 1.1, 0.4, 0, 0, 0, { fg: '#e9ffe9', bg: '#1f7a46' });

    if (o.decor !== false) {
      extra(scene, 'drawer_cabinet', -3.5, -5.6, { rot: Math.PI / 2, length: 1.3 });
      extra(scene, 'potted_plant_02', -3.45, -5.6, { y: 0.92, length: 0.45 });
      extra(scene, 'potted_plant_01', 3.4, -3.7, { length: 0.8 });
      extra(scene, 'potted_plant_01', -3.45, -11.7, { length: 0.8 });
      extra(scene, 'bx_boxes_03', 3.3, -1.0, { rot: -Math.PI / 2 + 0.15, length: 0.95 });
      extra(scene, 'bx_boxes_02', -3.35, -2.9, { rot: Math.PI / 2 - 0.2, length: 0.8 });
      extra(scene, 'bx_boxes_09', 3.35, -9.6, { rot: -Math.PI / 2, length: 0.8 });
    }

    // the window at the end: the city at night and rain running down the glass
    let rainTex = null;
    if (o.window !== false && !lobby) {
      const win = group(scene, 2.45, 2.45, Z0 + 0.02);
      const city = canvasTex(256, 384, (g) => {
        const sky = g.createLinearGradient(0, 0, 0, 384); sky.addColorStop(0, '#0b1430'); sky.addColorStop(1, '#2c3f66'); g.fillStyle = sky; g.fillRect(0, 0, 256, 384);
        g.fillStyle = 'rgba(220,232,255,0.95)'; g.beginPath(); g.arc(190, 74, 26, 0, 7); g.fill();
        for (let i = 0; i < 9; i++) { const x = i * 30 - 8, h = 90 + r() * 150; g.fillStyle = '#070b17'; g.fillRect(x, 384 - h, 34, h); for (let y = 384 - h + 10; y < 370; y += 18) for (const dx of [6, 20]) if (r() < 0.22) { g.fillStyle = '#ffd27a'; g.fillRect(x + dx, y, 6, 8); } }
      });
      const view = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 2.0), new THREE.MeshBasicMaterial({ map: city, toneMapped: false })); view.position.z = 0.02; win.add(view);
      rainTex = canvasTex(256, 384, (g) => { g.strokeStyle = 'rgba(210,230,255,0.55)'; g.lineWidth = 2; for (let i = 0; i < 120; i++) { const x = r() * 256, y = r() * 384; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 5, y + 14 + r() * 26); g.stroke(); } });
      rainTex.wrapS = rainTex.wrapT = THREE.RepeatWrapping;
      const rain = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 2.0), new THREE.MeshBasicMaterial({ map: rainTex, transparent: true, depthWrite: false, toneMapped: false })); rain.position.z = 0.035; win.add(rain);
      for (const [w, h, x, y] of [[1.55, 0.11, 0, 1.05], [1.55, 0.16, 0, -1.07], [0.11, 2.2, -0.72, 0], [0.11, 2.2, 0.72, 0], [0.07, 2.0, 0, 0], [1.4, 0.07, 0, 0.1]]) box(win, w, h, 0.12, trim, x, y, 0.06);
    }
    const moon = new THREE.PointLight('#7fa6ff', horror ? 9 : 3, 9, 1.4); moon.position.set(2.4, 2.8, Z0 + 1.2); scene.add(moon);

    // hanging lamps that sway; in the horror mood some are dead and the rest stutter
    const lamps = [];
    [-10, -6, -2, 2, 6, 10].forEach((z, i) => {
      const dead = horror && (i === 0 || i === 3);
      const g = group(scene, 0, H - 0.14, z);
      cyl(g, 0.015, 0.015, 0.5, flat('#1b1b20'), 0, -0.25, 0, 6);
      mesh(g, new THREE.ConeGeometry(0.42, 0.26, 24, 1, true), flat(horror ? '#22302c' : '#3b5a4a', { metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide }), 0, -0.56, 0);
      const bulb = new THREE.MeshBasicMaterial({ color: dead ? '#20262a' : C.lamp, toneMapped: false });
      mesh(g, new THREE.SphereGeometry(0.11, 14, 10), bulb, 0, -0.66, 0).castShadow = false;
      let light = null, cone = null;
      if (!dead) {
        light = new THREE.PointLight(C.lamp, C.power, 8.5, 1.5); light.position.set(0, -0.8, 0); light.castShadow = z === -2;
        if (light.castShadow) light.shadow.mapSize.set(1024, 1024);
        g.add(light);
        cone = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.6, 28, 1, true), new THREE.MeshBasicMaterial({ color: C.lamp, transparent: true, opacity: horror ? 0.055 : 0.03, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
        cone.position.y = -1.95; g.add(cone);
      }
      lamps.push({ g, light, cone, bulb, seed: i * 1.7 + 0.3, dead });
    });
    if (lobby) { const rose = group(scene, 0, H - 0.6, -4.5); for (let k = 0; k < 8; k++) mesh(rose, new THREE.SphereGeometry(0.09, 10, 8), glow('#ffe2a8'), Math.cos(k * Math.PI / 4) * 0.6, 0, Math.sin(k * Math.PI / 4) * 0.6); mesh(rose, new THREE.TorusGeometry(0.6, 0.04, 8, 32), flat('#c9a24a', { metalness: 0.8, roughness: 0.3 }), 0, -0.02, 0).rotation.x = Math.PI / 2; }

    if (o.lift !== false) { const lift = makeLift({ floor: o.floor ?? '4', doors: o.doors }); lift.position.set(0, 0, Z0 + 0.14); lift.userData.prop = true; scene.add(lift); }

    // the same picture every render: flicker comes from the time, never from a random number
    const noise = (x) => { const v = Math.sin(x * 127.1) * 43758.5453; return v - Math.floor(v); };
    const update = (t) => {
      for (const l of lamps) {
        l.g.rotation.z = Math.sin(t * 1.1 + l.seed * 3) * (horror ? 0.035 : 0.01);
        if (l.dead) continue;
        let k = 1;
        if (flicker) {
          const beat = Math.floor(t * 11 + l.seed * 37), burst = noise(Math.floor(t * 0.9 + l.seed * 5) + l.seed) < 0.28 * flicker;
          if (burst && noise(beat) < 0.55) k = 0.08 + noise(beat + 9) * 0.3;
          else k = 1 - flicker * 0.08 * noise(beat + 3);
        }
        l.light.intensity = C.power * k; l.bulb.color.set(C.lamp).multiplyScalar(0.12 + 0.88 * k); l.cone.material.opacity = (horror ? 0.022 : 0.012) * k;
      }
      if (rainTex) rainTex.offset.y = (t * 0.9) % 1;
    };
    update(0);
    return {
      indoor: true, update,
      charFlat: horror ? 0.66 : 0.82, charLight: horror ? 0.18 : 0.25, exposure: horror ? 1.0 : 1.05,
      anchors: { hall: [0, 0, 0], lift: [0, 0, Z0 + 0.14], at_lift: [0, 0, Z0 + 2.2], door_left: [-2.7, 0, -1.6], door_right: [2.7, 0, -1.6], near_end: [0, 0, 6] },
    };
  };
  THEMES.lib_apartment_hall.indoor = true;
  THEMES.lib_apartment_hall.models = (o) => (o.decor === false ? [] : HALL);

  // ---- platform: stand at z > -3; the track is behind, the station wall at z = -10 ----
  THEMES.lib_subway = (scene, o = {}) => {
    const W = 34, H = 6, decor = o.decor !== false;
    scene.background = new THREE.Color('#10141a');
    scene.add(new THREE.HemisphereLight(decor ? '#a9bde8' : '#dfeaff', '#2c3038', o.dim ? 0.4 : decor ? 0.5 : 0.95));
    box(scene, W, 0.1, 22, P.mat(P.stone(4, 210, 6, 56), 14, 9, decor ? { color: '#8b93a6' } : {}), 0, -0.05, 8).castShadow = false;     // platform
    box(scene, W, 0.04, 0.35, flat('#f2c230'), 0, 0.03, -2.75);                                              // the yellow line
    box(scene, W, 0.06, 6.6, flat('#23252b'), 0, -0.02, -6.4).castShadow = false;                            // track bed
    for (const z of [-5.3, -6.9]) box(scene, W, 0.1, 0.12, flat('#8d939c', { metalness: 0.7 }), 0, 0.07, z);
    for (let x = -16; x <= 16; x += 1.1) box(scene, 0.35, 0.05, 2.4, flat('#4b3a2c'), x, 0.03, -6.1);
    const tiles = P.mat(P.stone(9, 190, 18, 74), 14, 2, decor ? { color: '#a7b6c8' } : {});
    box(scene, W, H, 0.3, tiles, 0, H / 2, -10);
    box(scene, W, 0.5, 0.06, flat(o.stripe || '#e0662b'), 0, 2.9, -9.82);
    box(scene, W, H, 0.3, tiles, 0, H / 2, 19);
    for (const s of [-1, 1]) box(scene, 0.3, H, 29, tiles, s * (W / 2), H / 2, 4.5);
    box(scene, W, 0.1, 29, flat('#4a4f58'), 0, H + 0.05, 4.5).castShadow = false;
    for (const x of [-8, 0, 8]) { const g = group(scene, x, 3.6, -9.8); label(g, o.station || 'ORCHARD ST', 3.4, 0.8, 0, 0, 0, { fg: '#ffffff', bg: '#1d3f8a' }); }
    for (const x of [-11, -5, 5, 11]) {
      const g = group(scene, x, 0, -1.6);
      box(g, 0.6, H, 0.6, flat('#48705f', { metalness: 0.3 }), 0, H / 2, 0);
      box(g, 0.72, 0.5, 0.72, flat('#2f4a40'), 0, 0.25, 0);
    }
    for (const x of [-7.6, 7.6]) {
      const g = group(scene, x, 0, 0.4);
      box(g, 2.2, 0.1, 0.55, P.mat(P.planks(2), 1, 0.3), 0, 0.62, 0);
      box(g, 2.2, 0.6, 0.08, P.mat(P.planks(2), 1, 0.5), 0, 1.05, -0.26);
      for (const dx of [-0.95, 0.95]) box(g, 0.1, 0.62, 0.5, flat('#2f333a'), dx, 0.31, 0);
    }
    if (!(decor && extra(scene, 'ic_trash_can_06', -3.6, -0.9, { length: 0.85 }))) {
      const bin = group(scene, -3.6, 0, -0.9);
      cyl(bin, 0.32, 0.28, 0.9, flat('#3d5a4a', { metalness: 0.4 }), 0, 0.45, 0);
    }
    if (decor) {   // a tired station late at night: paint on the wall, rubbish, works nobody finished
      extra(scene, 'ic_graffiti_03', -3.1, -9.7, { y: 0.45, length: 2.6 });
      extra(scene, 'ic_graffiti_03', 9.5, -9.7, { y: 1.2, length: 2.2 });
      extra(scene, 'ic_trash_03', 2.6, -2.3, { length: 0.6 });
      extra(scene, 'fire_hydrant', 5.9, -1.3, { length: 0.45 });
      extra(scene, 'cs_prop_safety_barricade_fence', -6.3, -2.2, { length: 1.8, rot: 0.15 });
      extra(scene, 'cs_prop_traffic_cone', -4.9, -2.1, { length: 0.42 });
      extra(scene, 'cs_prop_aframe_warning_sign', 2.9, 0.9, { length: 0.7, rot: -0.4 });
      for (const x of [-13.5, 13.5]) extra(scene, 'ic_billboard_2x1_03', x, -9.4, { length: 4 });
    }
    const vend = group(scene, 3.9, 0, -1.3);
    box(vend, 1.1, 2.3, 0.6, flat('#b8332e'), 0, 1.15, 0);
    box(vend, 0.8, 1.3, 0.04, glow('#dff3ff'), 0, 1.45, 0.32);
    for (let i = 0; i < 9; i++) box(vend, 0.16, 0.28, 0.02, flat(['#e9b23a', '#4a86c5', '#6f9a3a'][i % 3]), -0.24 + (i % 3) * 0.24, 1.9 - Math.floor(i / 3) * 0.4, 0.35);
    const clock = group(scene, -2.9, 4.1, -9.8);
    label(clock, o.time || '13:07', 1.3, 0.55, 0, 0, 0.02, { fg: '#ff5a3c', bg: '#14090a' });
    for (const [x, c] of [[-4.4, '#c8452f'], [-2.2, '#3f7f6a'], [2.2, '#d99a2b'], [4.4, '#5a4a9a']]) {
      const g = group(scene, x, 1.75, -9.8);
      box(g, 1.3, 1.7, 0.05, flat('#e8e4da'), 0, 0, 0);
      box(g, 1.14, 1.54, 0.04, flat(c), 0, 0, 0.03);
      mesh(g, new THREE.SphereGeometry(0.28, 14, 10), flat('#f4efe2'), 0, 0.25, 0.04).scale.z = 0.15;
    }
    for (let x = -12; x <= 12; x += 6) {
      const tube = group(scene, x, H - 0.05, -0.5);
      box(tube, 2.6, 0.08, 0.35, glow(o.dim ? '#8f9aa8' : '#eaf6ff'), 0, 0, 0);
      lamp(scene, x, H - 0.6, -0.5, '#e4f0ff', o.dim ? 8 : decor ? 14 : 18, 13, decor ? Math.abs(x) <= 6 : x === 0);
    }
    lamp(scene, -5, 4.5, -7.5, '#bcd4ff', 12, 12); lamp(scene, 5, 4.5, -7.5, '#bcd4ff', 12, 12);
    return {
      indoor: true,
      anchors: { platform: [0, 0, 0], edge: [0, 0, -2.3], bench: [-7.6, 0, 1.3], board: [0, 4.4, -2], track: [0, 0, -6.1], machine: [3.0, 0, -0.6] },
    };
  };
  THEMES.lib_subway.indoor = true;
  THEMES.lib_subway.models = (o) => (o.decor === false ? [] : METRO);

  // ---- 24-hour store: counter on the right, shelves left and back, the glass door front-left ----
  THEMES.lib_store24 = (scene, o = {}) => {
    const W = 14, H = 4.4, decor = o.decor !== false;
    scene.background = new THREE.Color('#0d1018');
    scene.add(new THREE.HemisphereLight('#f4f8ff', '#4a4640', o.dim ? (decor ? 0.28 : 0.4) : decor ? 0.45 : 0.65));
    box(scene, W, 0.1, 27, P.mat(P.marble(10), 5, 9, { color: decor ? '#5f6a7a' : '#8d949c' }), 0, -0.05, 5.5).castShadow = false;
    const wall = P.mat(P.plaster(9, 190), 5, 1, decor ? { color: '#8fa8a6' } : {});
    box(scene, W, H, 0.2, wall, 0, H / 2, 19);
    if (!decor) box(scene, W, H, 0.2, wall, 0, H / 2, -8.1);
    else {
      // the back wall leaves a window open on the street: x -5.6 .. -1.3, y 1 .. 3
      box(scene, 1.4, H, 0.2, wall, -6.3, H / 2, -8.1); box(scene, 8.3, H, 0.2, wall, 2.85, H / 2, -8.1);
      box(scene, 4.3, 1, 0.2, wall, -3.45, 0.5, -8.1); box(scene, 4.3, H - 3, 0.2, wall, -3.45, (H + 3) / 2, -8.1);
      const frame = group(scene, -3.45, 2, -7.98), alu = flat('#3b424d', { metalness: 0.6, roughness: 0.4 });
      for (const y of [-1.02, 1.02]) box(frame, 4.45, 0.1, 0.14, alu, 0, y, 0);
      for (const x of [-2.17, 0, 2.17]) box(frame, 0.1, 2.1, 0.14, alu, x, 0, 0);
      // outside: a wet road, a parked car, a street lamp and dark buildings with a few lit windows
      box(scene, 14, 0.1, 9, flat('#1b2030', { roughness: 0.25, metalness: 0.4 }), -3.5, -0.05, -12.8).castShadow = false;
      const sky = new THREE.Mesh(new THREE.PlaneGeometry(30, 14), new THREE.MeshBasicMaterial({ color: '#16244a', toneMapped: false })); sky.position.set(-4, 5, -18); scene.add(sky);
      const far = P.rand(5);
      for (let i = 0; i < 8; i++) {
        const x = -10 + i * 1.7, h = 2 + far() * 2.6;
        box(scene, 1.6, h, 0.4, flat('#141a2e'), x, h / 2, -16.5);
        for (let y = 0.7; y < h - 0.3; y += 0.55) for (const dx of [-0.4, 0.3]) if (far() < 0.28) box(scene, 0.22, 0.26, 0.02, glow('#ffc76a'), x + dx, y, -16.28);
      }
      extra(scene, 'car_sedan_19', -3.7, -10.3, { length: 4.6, color: '#8c2f3a' });
      const pole = group(scene, -1.9, 0, -11.6);
      cyl(pole, 0.05, 0.07, 3.3, flat('#2a2f3a', { metalness: 0.5 }), 0, 1.65, 0, 8);
      mesh(pole, new THREE.SphereGeometry(0.16, 12, 10), glow('#ffd27a'), 0, 3.0, 0);
      lamp(scene, -1.9, 2.9, -10.9, '#ffc97a', 24, 9);
    }
    for (const s of [-1, 1]) box(scene, 0.2, H, 27.2, wall, s * (W / 2 + 0.1), H / 2, 5.5);
    box(scene, W, 0.1, 27, flat('#aeb4b8'), 0, H + 0.05, 5.5).castShadow = false;
    const colors = ['#d8452f', '#e9b23a', '#4a86c5', '#6f9a3a', '#c65f9a', '#e07a2f'];
    const r = P.rand(o.seed || 21);
    const shelf = (x, z, len, rotY) => {
      const g = group(scene, x, 0, z, rotY), metal = flat('#9aa3ad', { metalness: 0.55, roughness: 0.45 });
      for (const dx of [-len / 2, len / 2]) box(g, 0.06, 2.3, 0.6, metal, dx, 1.15, 0);
      for (const y of [0.18, 0.85, 1.52, 2.2]) {
        box(g, len, 0.05, 0.62, metal, 0, y, 0);
        if (y > 2) continue;
        for (let px = -len / 2 + 0.22; px < len / 2 - 0.15; px += 0.3 + r() * 0.08) {
          const h = 0.26 + r() * 0.3;
          box(g, 0.22, h, 0.3, flat(colors[Math.floor(r() * colors.length)]), px, y + 0.03 + h / 2, 0.08);
        }
      }
    };
    shelf(-5.4, -3.5, 4, Math.PI / 2); shelf(-5.4, 1.5, 4, Math.PI / 2); if (!decor) shelf(-2.8, -5.2, 3.4, 0);
    for (let i = 0; i < 4; i++) {                                                                  // fridges, back wall
      const g = group(scene, -0.2 + i * 1.55, 0, -7.6);
      box(g, 1.45, 3.0, 0.7, flat('#e6ebee', { metalness: 0.3 }), 0, 1.5, 0);
      box(g, 1.2, 2.5, 0.04, glow(o.dim ? '#5d8a9a' : '#cfefff'), 0, 1.6, 0.37);
      for (let y = 0.7; y < 2.7; y += 0.6) for (let k = -2; k <= 2; k++) cyl(g, 0.08, 0.08, 0.36, flat(colors[(i + k + 8 + Math.round(y)) % colors.length]), k * 0.22, y, 0.44, 10);
    }
    const counter = group(scene, 4.2, 0, -1.6);
    box(counter, 1.3, 1.15, 3.6, P.mat(P.planks(1), 1, 1), 0, 0.575, 0);
    box(counter, 1.45, 0.08, 3.75, flat('#2f333a'), 0, 1.19, 0);
    box(counter, 0.6, 0.35, 0.55, flat('#3a3f47'), 0, 1.4, 0.9);
    box(counter, 0.04, 0.34, 0.45, glow('#bfe8c8'), -0.33, 1.66, 0.9);
    for (let i = 0; i < 8; i++) box(counter, 0.22, 0.16, 0.18, flat(colors[i % colors.length]), -0.35, 1.31, -1.5 + i * 0.24);
    const stand = group(scene, 2.2, 0, -4.6);                                                        // a snack stand mid floor
    for (let k = 0; k < 3; k++) {
      box(stand, 1.3 - k * 0.3, 0.3, 0.7 - k * 0.14, flat(colors[k + 1]), 0, 0.18 + k * 0.36, 0);
      box(stand, 1.4 - k * 0.3, 0.05, 0.78 - k * 0.14, flat('#9aa3ad', { metalness: 0.5 }), 0, 0.35 + k * 0.36, 0);
    }
    const baskets = group(scene, -2.6, 0, -2.6);
    for (let k = 0; k < 4; k++) box(baskets, 0.7, 0.14, 0.5, flat('#c8303c'), 0, 0.1 + k * 0.16, 0);
    if (decor) {
      extra(scene, 'bx_boxes_02', -4.2, -6.6, { length: 1.1 });
      extra(scene, 'bx_boxes_05', -1.6, -6.9, { length: 0.9 });
      extra(scene, 'potted_plant_01', 5.6, -5.8, { length: 0.9 });
      extra(scene, 'cs_prop_aframe_warning_sign', 1.5, -1.9, { length: 0.65, rot: -0.3 });
      extra(scene, 'ic_trash_can_06', 5.0, 1.2, { length: 0.7 });
    }
    const sign = group(scene, 4.6, 3.3, -8.0);
    label(sign, o.name || 'OPEN 24 HOURS', 3.6, 0.75, 0, 0, 0.02, { fg: '#ffffff', bg: '#1f7a6a' });
    const clock = group(scene, -3.2, 3.4, -7.98);
    label(clock, o.time || '3:07', 1.2, 0.5, 0, 0, 0.02, { fg: '#ff5a3c', bg: '#14090a' });
    const door = group(scene, -6.94, 0, 6, Math.PI / 2);                                           // the night outside
    box(door, 2.6, 3.3, 0.06, flat('#4a4f58', { metalness: 0.5 }), 0, 1.65, 0);
    box(door, 2.3, 3.0, 0.02, glow('#141d3a'), 0, 1.6, 0.05);
    for (const [x, y] of [[-0.7, 2.3], [0.5, 1.9], [0.85, 2.6]]) mesh(door, new THREE.SphereGeometry(0.07, 8, 6), glow('#ffd77a'), x, y, 0.08);
    for (let x = -3.5; x <= 3.5; x += 3.5) for (const z of [-4, 2]) {
      box(group(scene, x, H - 0.02, z), 1.6, 0.06, 0.4, glow(o.dim ? '#97a0a8' : '#ffffff'), 0, 0, 0);
      lamp(scene, x, H - 0.4, z, '#eef5ff', o.dim ? 2.5 : decor ? 5 : 4, decor ? 8 : 10, decor ? x === 0 : x === 0 && z === 2);
    }
    return {
      indoor: true,
      anchors: { aisle: [0, 0, 0], counter: [3.0, 0, -1.4], behind_counter: [5.6, 0, -1.6], shelves: [-4.2, 0, -1], fridges: [2.0, 0, -6.2], door: [-5.6, 0, 6] },
    };
  };
  THEMES.lib_store24.indoor = true;
  THEMES.lib_store24.models = (o) => (o.decor === false ? [] : STORE);
}
