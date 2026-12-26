// In City: the night places of the channel's city (references/channel-in-city.md).
//   lib_apartment_hall  a corridor with numbered doors and a lift at the far end
//   lib_subway          a platform, a track and a tiled wall with the station name
//   lib_store24         a 24-hour store: shelves, fridges, a counter
// Props that change inside a shot (shot-local seconds): lift, metro, departures. They are registered when a set of
// this file is used by the spec. All three sets are indoors (no sky).
import * as THREE from 'three';
import * as P from './painters.js';
import { box, cyl, flat, mesh } from './common.js';
import { canvasTex } from '../src/core/textures.js';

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

export default function ({ THEMES, registerProp }) {
  registerProp('lift', makeLift);
  registerProp('metro', makeMetro);
  registerProp('departures', makeDepartures);

  // ---- corridor: |x| < 4, the lift wall at z = -13, numbered doors on both sides ----
  THEMES.lib_apartment_hall = (scene, o = {}) => {
    const W = 8, H = 4.4, Z0 = -13, Z1 = 19, L = Z1 - Z0, mid = (Z0 + Z1) / 2;
    scene.background = new THREE.Color('#15121a');
    scene.add(new THREE.HemisphereLight('#ffe9cc', '#3a3140', o.dim ? 0.55 : 0.95));
    const wall = P.mat(P.plaster(8, o.hue ?? 34), 6, 1), floor = box(scene, W, 0.1, L, P.mat(P.planks(3), 3, 8), 0, -0.05, mid);
    floor.castShadow = false;
    box(scene, 2.4, 0.02, L - 1, flat(o.carpet || '#7c2f36'), 0, 0.012, mid).castShadow = false;
    for (const s of [-1, 1]) {
      box(scene, 0.2, H, L, wall, s * (W / 2 + 0.1), H / 2, mid);
      box(scene, 0.08, 1.1, L, flat(o.wainscot || '#3f5a55'), s * (W / 2 - 0.02), 0.55, mid);
    }
    box(scene, W, H, 0.2, wall, 0, H / 2, Z0 - 0.1);
    box(scene, W, H, 0.2, wall, 0, H / 2, Z1 + 0.1);
    box(scene, W, 0.1, L, flat('#bdb2a2'), 0, H + 0.05, mid).castShadow = false;
    const numbers = o.numbers || ['401', '402', '403', '404', '405', '406', '407', '408'];
    numbers.forEach((n, i) => {
      const s = i % 2 ? 1 : -1, z = -10 + Math.floor(i / 2) * 4.2, g = group(scene, s * (W / 2 - 0.06), 0, z, -s * Math.PI / 2);
      box(g, 1.45, 2.95, 0.1, flat('#d9cdb4'), 0, 1.47, -0.02);
      box(g, 1.25, 2.82, 0.12, P.mat(P.planks(i % 3 + 1), 0.6, 1.4), 0, 1.41, 0);
      mesh(g, new THREE.SphereGeometry(0.06, 10, 8), flat('#e2b44a', { metalness: 0.8, roughness: 0.3 }), 0.42, 1.35, 0.1);
      label(g, n, 0.5, 0.26, 0, 2.35, 0.07, { fg: '#2b2118', bg: '#e2b44a', lit: false });
      box(g, 0.8, 0.03, 0.55, flat('#5b4636'), 0, 0.03, 0.4);
    });
    for (let z = -10; z <= 8; z += 4.5) {
      box(scene, 1.3, 0.08, 0.4, glow(o.dim ? '#8f8a78' : '#fff0cf'), 0, H - 0.02, z);
      lamp(scene, 0, H - 0.4, z, '#ffdcae', o.dim ? 4 : 9, 9, z === -1);
    }
    const plant = group(scene, -3.2, 0, -11.6);
    cyl(plant, 0.34, 0.26, 0.5, flat('#a5563a'), 0, 0.25, 0);
    mesh(plant, new THREE.SphereGeometry(0.55, 10, 8), flat('#4c7a48', { flatShading: true }), 0, 0.95, 0);
    const ext = group(scene, 3.4, 0, -11.9);
    cyl(ext, 0.18, 0.18, 0.75, flat('#c4332b'), 0, 0.95, 0);
    box(ext, 0.2, 0.08, 0.08, flat('#22242a'), 0, 1.38, 0);
    const exit = group(scene, -2.6, 3.4, Z0 + 0.05);
    label(exit, 'STAIRS', 1.1, 0.4, 0, 0, 0, { fg: '#e9ffe9', bg: '#1f7a46' });
    const mail = group(scene, 2.35, 0, Z0 + 0.12);                                                   // beside the lift
    box(mail, 1.1, 1.0, 0.18, flat('#7c858f', { metalness: 0.6, roughness: 0.4 }), 0, 1.75, 0);
    for (let i = 0; i < 9; i++) box(mail, 0.3, 0.26, 0.02, flat('#aab2bb', { metalness: 0.5 }), -0.34 + (i % 3) * 0.34, 2.07 - Math.floor(i / 3) * 0.32, 0.1);
    const notice = group(scene, -2.2, 1.9, Z0 + 0.07);
    label(notice, o.notice || 'PLEASE KEEP\nTHE LIFT DOORS\nCLEAR', 0.95, 0.8, 0, 0, 0, { fg: '#2b2118', bg: '#f1e7c9', lit: false });
    const table = group(scene, -2.3, 0, -10.8);
    box(table, 0.9, 0.08, 0.5, P.mat(P.planks(2), 1, 0.5), 0, 0.75, 0);
    for (const dx of [-0.38, 0.38]) box(table, 0.07, 0.75, 0.4, flat('#3b2b20'), dx, 0.37, 0);
    box(table, 0.42, 0.3, 0.34, flat('#b98a55'), 0.1, 0.94, 0);
    for (const z of [-9, -4.5]) {
      const g = group(scene, 0, H - 0.12, z);
      box(g, 1.5, 0.1, 0.5, glow(o.dim ? '#a89f86' : '#fff6da'), 0, 0, 0);
    }
    let live = null;
    if (o.lift !== false) { live = makeLift({ floor: o.floor ?? '4', doors: o.doors }); live.position.set(0, 0, Z0 + 0.14); live.userData.prop = true; scene.add(live); }
    return {
      indoor: true,
      anchors: { hall: [0, 0, 0], lift: [0, 0, Z0 + 0.14], at_lift: [0, 0, Z0 + 2.2], door_left: [-2.7, 0, -1.6], door_right: [2.7, 0, -1.6], near_end: [0, 0, 6] },
    };
  };
  THEMES.lib_apartment_hall.indoor = true;

  // ---- platform: stand at z > -3; the track is behind, the station wall at z = -10 ----
  THEMES.lib_subway = (scene, o = {}) => {
    const W = 34, H = 6;
    scene.background = new THREE.Color('#10141a');
    scene.add(new THREE.HemisphereLight('#dfeaff', '#2c3038', o.dim ? 0.55 : 0.95));
    box(scene, W, 0.1, 22, P.mat(P.stone(4, 210, 6, 56), 14, 9), 0, -0.05, 8).castShadow = false;     // platform
    box(scene, W, 0.04, 0.35, flat('#f2c230'), 0, 0.03, -2.75);                                              // the yellow line
    box(scene, W, 0.06, 6.6, flat('#23252b'), 0, -0.02, -6.4).castShadow = false;                            // track bed
    for (const z of [-5.3, -6.9]) box(scene, W, 0.1, 0.12, flat('#8d939c', { metalness: 0.7 }), 0, 0.07, z);
    for (let x = -16; x <= 16; x += 1.1) box(scene, 0.35, 0.05, 2.4, flat('#4b3a2c'), x, 0.03, -6.1);
    const tiles = P.mat(P.stone(9, 190, 18, 74), 14, 2);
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
    const bin = group(scene, -3.6, 0, -0.9);
    cyl(bin, 0.32, 0.28, 0.9, flat('#3d5a4a', { metalness: 0.4 }), 0, 0.45, 0);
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
      lamp(scene, x, H - 0.6, -0.5, '#e4f0ff', o.dim ? 8 : 18, 13, x === 0);
    }
    lamp(scene, -5, 4.5, -7.5, '#bcd4ff', 12, 12); lamp(scene, 5, 4.5, -7.5, '#bcd4ff', 12, 12);
    return {
      indoor: true,
      anchors: { platform: [0, 0, 0], edge: [0, 0, -2.3], bench: [-7.6, 0, 1.3], board: [0, 4.4, -2], track: [0, 0, -6.1], machine: [3.0, 0, -0.6] },
    };
  };
  THEMES.lib_subway.indoor = true;

  // ---- 24-hour store: counter on the right, shelves left and back, the glass door front-left ----
  THEMES.lib_store24 = (scene, o = {}) => {
    const W = 14, H = 4.4;
    scene.background = new THREE.Color('#0d1018');
    scene.add(new THREE.HemisphereLight('#f4f8ff', '#4a4640', o.dim ? 0.4 : 0.65));
    box(scene, W, 0.1, 27, P.mat(P.marble(10), 5, 9, { color: '#8d949c' }), 0, -0.05, 5.5).castShadow = false;
    const wall = P.mat(P.plaster(9, 190), 5, 1);
    box(scene, W, H, 0.2, wall, 0, H / 2, -8.1); box(scene, W, H, 0.2, wall, 0, H / 2, 19);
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
    shelf(-5.4, -3.5, 4, Math.PI / 2); shelf(-5.4, 1.5, 4, Math.PI / 2); shelf(-2.8, -5.2, 3.4, 0);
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
      lamp(scene, x, H - 0.4, z, '#eef5ff', o.dim ? 2.5 : 4, 10, x === 0 && z === 2);
    }
    return {
      indoor: true,
      anchors: { aisle: [0, 0, 0], counter: [3.0, 0, -1.4], behind_counter: [5.6, 0, -1.6], shelves: [-4.2, 0, -1], fridges: [2.0, 0, -6.2], door: [-5.6, 0, 6] },
    };
  };
  THEMES.lib_store24.indoor = true;
}
