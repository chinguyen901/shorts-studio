import * as THREE from 'three';
import { rng, groundTex, facade, canvasTex, photoTex } from '../core/textures.js';
import { PROPS, std } from '../props/index.js';

// Each theme builds a world around the origin and returns { anchors, update(t) }.
// Anchors are named spots (x, y, z) a spec can use instead of raw coordinates: "at": "@plaza".

function ground(scene, kind, size = 1400, repeat = 140, seed = 1) {
  const t = groundTex(kind, seed); t.repeat.set(repeat, repeat);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), std('#ffffff', { map: t, roughness: 0.97 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; scene.add(m); return m;
}
function patch(scene, kind, x, z, w, d, rot = 0, seed = 1, y = 0.02) {
  const t = groundTex(kind, seed); t.repeat.set(w / 10, d / 10);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), std('#ffffff', { map: t, roughness: 0.97 }));
  m.rotation.set(-Math.PI / 2, 0, rot); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m;
}
function put(scene, type, x, z, opts = {}, rotY = 0, s = 1) { const p = PROPS[type](opts); p.position.set(x, 0, z); p.rotation.y = rotY; p.scale.setScalar(s); scene.add(p); return p; }
function hills(scene, color, r, R = 300, n = 14, h = 40) {
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + r() * 0.3, rad = R + r() * 80; const m = new THREE.Mesh(new THREE.SphereGeometry(60 + r() * 60, 16, 10), std(color, { roughness: 1, flatShading: true })); m.scale.y = (h + r() * h) / 100; m.position.set(Math.cos(a) * rad, -5, Math.sin(a) * rad); scene.add(m); }
}
export function water(scene, { size = 600, color = '#2f7fb0', y = -0.2, at = [0, 0], seg = 80 } = {}) {
  const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, std(color, { roughness: 0.15, metalness: 0.2, flatShading: true, transparent: true, opacity: 0.95 }));
  m.position.set(at[0], y, at[1]); m.receiveShadow = true; scene.add(m);
  const pos = geo.attributes.position, base = pos.array.slice();
  return (t) => { for (let i = 0; i < pos.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; pos.array[i * 3 + 1] = Math.sin(x * 0.12 + t * 1.3) * 0.35 + Math.cos(z * 0.15 + t * 1.1) * 0.3; } pos.needsUpdate = true; geo.computeVertexNormals(); };
}

export const THEMES = {};

// ---------------- URBAN: modern city grid ----------------
THEMES.urban = (scene, o = {}) => {
  const ROADS = [-120, -80, -40, 0, 40, 80, 120], SW = 0.25, r = rng(o.seed || 42);
  { const gm = ground(scene, 'asphalt', 1200, 300, 3); gm.material.bumpMap = gm.material.map; gm.material.bumpScale = 1.2; gm.material.roughness = 0.9; }
  const walkTex = photoTex('paving'); if (walkTex) walkTex.repeat.set(28, 28);
  const walk = walkTex ? std('#ffffff', { map: walkTex, roughness: 0.9 }) : std('#bfb8ad', { roughness: 0.9 });
  const lots = [];
  for (let i = 0; i < ROADS.length - 1; i++) for (let j = 0; j < ROADS.length - 1; j++) {
    const x = ROADS[i] + 6, z = ROADS[j] + 6, s = 28;
    const sw = new THREE.Mesh(new THREE.BoxGeometry(s, SW, s), walk); sw.position.set(x + s / 2, SW / 2, z + s / 2); sw.receiveShadow = true; scene.add(sw);
    for (const [lx, lz] of [[0, 0], [11, 0], [0, 11], [11, 11]]) lots.push([ROADS[i] + 9 + lx, ROADS[j] + 9 + lz]);
  }
  const lineM = std('#f1efe6'), yelM = std('#f2c230');
  const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.2, 0.22), lineM, 3000), yel = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 0.16), yelM, 400), zeb = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.7, 4.6), lineM, 3000);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); let di = 0, yi = 0, zi = 0;
  const P = (im, i, x, z, rot, sx = 1) => { e.set(-Math.PI / 2, 0, rot); q.setFromEuler(e); m4.compose(new THREE.Vector3(x, 0.02, z), q, new THREE.Vector3(sx, 1, 1)); im.setMatrixAt(i, m4); };
  for (const R0 of ROADS) {
    for (let k = 0; k < ROADS.length - 1; k++) { const a = ROADS[k] + 7, b = ROADS[k + 1] - 7; for (const off of [-0.18, 0.18]) { P(yel, yi++, R0 + off, (a + b) / 2, Math.PI / 2, b - a); P(yel, yi++, (a + b) / 2, R0 + off, 0, b - a); } for (let t = a + 1; t < b - 1; t += 5) for (const ln of [-3, 3]) { P(dash, di++, R0 + ln, t, Math.PI / 2); P(dash, di++, t, R0 + ln, 0); } }
    for (const R2 of ROADS) for (let s = -4.5; s <= 4.5; s += 1.3) { P(zeb, zi++, R0 + s, R2 - 8.3, 0); P(zeb, zi++, R0 + s, R2 + 8.3, 0); P(zeb, zi++, R2 - 8.3, R0 + s, Math.PI / 2); P(zeb, zi++, R2 + 8.3, R0 + s, Math.PI / 2); }
  }
  dash.count = di; yel.count = yi; zeb.count = zi; [dash, yel, zeb].forEach(m => { m.receiveShadow = true; scene.add(m); });
  const styles = o.styles || ['brick', 'brick2', 'cream', 'beige', 'grey', 'brick', 'teal', 'cream'];
  const keep = o.clear || []; // [[x0,z0,x1,z1]] areas to leave empty for story buildings
  for (const [x0, z0] of lots) {
    if (keep.some(([a, b, c, d]) => x0 + 11 > a && x0 < c && z0 + 11 > b && z0 < d)) continue;
    const far = Math.hypot(x0, z0) > 90; let h = 8 + r() * 18, st = styles[Math.floor(r() * styles.length)];
    if (far && r() < 0.35) { h = 40 + r() * 40; st = 'tower'; }
    if (Math.abs(x0) < 40 && Math.abs(z0) < 40) h = Math.min(h, o.maxNear || 14);
    const b = PROPS.house({ w: 10.4, d: 10.4, h, style: st, roof: 'flat', seed: Math.floor(r() * 999), door: false, timber: false });
    b.position.set(x0 + 5.5, SW, z0 + 5.5); scene.add(b);
  }
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, R1 = 170 + r() * 60, w = 14 + r() * 12; const b = PROPS.house({ w, d: w, h: 45 + r() * 90, style: r() < 0.6 ? 'tower' : 'cream', roof: 'flat', door: false, seed: i }); b.position.set(Math.cos(a) * R1, 0, Math.sin(a) * R1); scene.add(b); }
  for (const R0 of ROADS) for (let t = -120; t <= 120; t += 14) if (r() < 0.4 && !ROADS.some(x => Math.abs(t - x) < 9)) { const tr = PROPS.tree({ seed: t + R0, size: 0.9 }); tr.position.set(R0 + 7.6, SW, t); scene.add(tr); }
  for (const z of [-30, -10, 10, 30, 50]) { const l = PROPS.lamp({ h: 6 }); l.position.set(7.2, SW, z); scene.add(l); }
  // ---- street life: furniture, wires, parked cars, puddles, pedestrians ----
  const clearZ = o.clearZones || [];   // [[x0,z0,x1,z1]] keep empty for the story
  const free = (x, z) => !clearZ.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d) && !ROADS.some(R0 => Math.abs(z - R0) < 9.5);
  const putS = (type, x, z, rot = 0, opts = {}) => { const p = PROPS[type](opts); p.position.set(x, SW, z); p.rotation.y = rot; scene.add(p); return p; };
  if (o.streetProps !== false) {
    const kinds = ['hydrant', 'trash_can', 'bench', 'news_box', 'bollard'];
    for (const X of [-6.6, 6.6]) for (let z = -70; z <= 70; z += 9) {
      if (!free(X, z) || r() < 0.25) continue; const k = kinds[Math.floor(r() * kinds.length)];
      putS(k, X + (k === 'bench' ? Math.sign(X) * 0.6 : 0), z + r() * 3, k === 'bench' ? (X > 0 ? Math.PI : 0) : r() * 6);
    }
    for (const R0 of [-40, 0, 40]) for (const R1 of [-40, 0, 40]) putS('street_sign', R0 + 7.2, R1 + 7.2, 0, { text: ['MAIN ST', 'OAK ST', 'PARK AVE', 'ELM ST'][Math.floor(r() * 4)], text2: ['5TH AVE', '2ND ST', 'MARKET ST'][Math.floor(r() * 3)] });
  }
  if (o.manholes !== false) for (let i = 0; i < 24; i++) { const R0 = ROADS[Math.floor(r() * ROADS.length)], s = (r() - 0.5) * 220; const m = PROPS.manhole(); if (r() < 0.5) m.position.set(R0 + (r() - 0.5) * 6, 0, s); else m.position.set(s, 0, R0 + (r() - 0.5) * 6); scene.add(m); }
  if (o.wires !== false) {
    // wooden poles along the sidewalks with sagging power lines between them
    const wireM = new THREE.MeshStandardMaterial({ color: '#1d1d22', roughness: 0.6 });
    for (const X of [-7.4, 7.4]) {
      let prev = null;
      for (let z = -100; z <= 100; z += 28) {
        if (!free(X, z)) { prev = null; continue; }
        putS('power_pole', X, z);
        const top = new THREE.Vector3(X, SW + 8.45, z);
        if (prev) for (const dx of [-0.9, -0.3, 0.3, 0.9]) {
          const pts = [];
          for (let k = 0; k <= 16; k++) { const u = k / 16, p = prev.clone().lerp(top, u); p.x += dx; p.y -= Math.sin(u * Math.PI) * 0.9; pts.push(p); }
          const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.015, 4, false), wireM);
          tube.castShadow = true; scene.add(tube);
        }
        prev = top;
      }
    }
  }
  if (o.parked) {
    // parked cars along both curbs, with gaps
    const pc = ['#2b2b30', '#c8c8cc', '#8a1f24', '#1f3f6e', '#e6e6e6', '#3d5a40', '#6e6a62'];
    for (const [X, rot] of [[4.6, -Math.PI / 2], [-4.6, Math.PI / 2]]) for (let z = -60; z <= 60; z += 6.2) {
      if (!free(X, z) || r() < (o.parkedGap ?? 0.35)) continue;
      const mdl = (o.carModels || [])[Math.floor(r() * 10) % Math.max(1, (o.carModels || []).length)];
      const c = PROPS.car({ color: pc[Math.floor(r() * pc.length)], model: r() < (o.modelShare ?? 0.5) ? mdl : undefined, lights: false });
      c.position.set(X, 0, z + (r() - 0.5)); c.rotation.y = rot; scene.add(c);
    }
  }
  if (o.wet) { for (let i = 0; i < 40; i++) { const R0 = ROADS[Math.floor(r() * ROADS.length)], s = (r() - 0.5) * 160; const pd = PROPS.puddle({ seed: i, size: 0.8 + r() * 1.8 }); if (r() < 0.5) pd.position.set(R0 + (r() - 0.5) * 9, 0, s); else pd.position.set(s, 0, R0 + (r() - 0.5) * 9); pd.rotation.y = r() * 6; scene.add(pd); } }
  // background pedestrians strolling along the sidewalks (built as characters by the engine)
  const peds = [];
  const looks = [{ hair: 'short', outfit: 'suit' }, { hair: 'bob', hairColor: '#2b2420', outfit: 'dress', color: '#d1495b' }, { hair: 'messy', outfit: 'hoodie', color: '#3d8a5a' }, { hat: 'cap', outfit: 'shirt', accent: '#2b5aa8' }, { hair: 'ponytail', hairColor: '#d9a43a', outfit: 'blouse', color: '#2b4f9e', lanyard: false }, { hair: 'sidetufts', hairColor: '#9a9a9a', outfit: 'jacket', hat: 'flatcap' }, { hair: 'curly', hairColor: '#3a2a22', outfit: 'shirt', color: '#e8c35a', skin: '#c68a5e' }, { hair: 'long', hairColor: '#7a4a2a', outfit: 'hoodie', color: '#7a3fa8' }];
  for (let i = 0; i < (o.pedestrians || 0); i++) {
    const X = (r() < 0.5 ? -1 : 1) * (7.2 + r() * 1.4), z0 = (r() - 0.5) * 70, len = 12 + r() * 20, dir = r() < 0.5 ? 1 : -1, sp = 1.1 + r() * 0.4;
    const acts = []; let t = 0, z = z0;
    for (let k = 0; k < 12; k++) { const z1 = z + dir * len * (k % 2 ? -1 : 1); const dur = len / sp; acts.push({ t, do: 'walk', to: [X, SW, z1], dur }); t += dur; z = z1; }
    peds.push({ look: looks[Math.floor(r() * looks.length)], a: { at: [X, SW, z0], actions: acts, seed: i * 17 }, height: 2.4 + r() * 0.3 });
  }

  // traffic
  const cars = [], colors = ['#d7263d', '#1b98e0', '#f4f4f4', '#2e2e3a', '#f49d37', '#3f88c5', '#8e44ad', '#27ae60'];
  if (o.traffic !== false) for (const R0 of ROADS) for (const dir of [1, -1]) for (const axis of ['x', 'z']) {
    if (R0 === 0 && axis === 'z' && dir === 1) continue;
    for (let i = 0; i < 2 + Math.floor(r() * 3); i++) { const taxi = r() < 0.25; const mdl = (o.carModels || [])[Math.floor(r() * 10) % Math.max(1, (o.carModels || []).length)]; const c = taxi ? PROPS.taxi() : PROPS.car({ color: colors[Math.floor(r() * colors.length)], model: r() < (o.modelShare ?? 0.5) ? mdl : undefined }); scene.add(c); cars.push({ c, axis, lane: R0 + dir * (r() < 0.5 ? 1.6 : 4.4), dir: axis === 'z' ? -dir : dir, s0: r() * 240 - 120, v: 7 + r() * 5 }); }
  }
  return {
    actors: peds,
    anchors: { street: [0, 0, 20], sidewalk: [7.4, SW, 20], crossing: [0, 0, 0], corner: [8, SW, 8], rooftop: [20, 30, 20] },
    update: (t) => { for (const k of cars) { let s = k.s0 + k.dir * k.v * t; s = ((s + 130) % 260 + 260) % 260 - 130; if (k.axis === 'x') { k.c.position.set(s, 0, k.lane); k.c.rotation.y = k.dir > 0 ? 0 : Math.PI; } else { k.c.position.set(k.lane, 0, s); k.c.rotation.y = k.dir > 0 ? -Math.PI / 2 : Math.PI / 2; } } },
  };
};

// ---------------- COUNTRYSIDE: farms, hedgerows, dirt roads (any era). o.battle adds war damage ----------------
THEMES.countryside = (scene, o = {}) => {
  const r = rng(o.seed || 7), battle = !!o.battle;
  ground(scene, battle ? 'mud' : 'grass', 1400, 140, 2);
  if (battle) for (let i = 0; i < 30; i++) patch(scene, 'grass', (r() - 0.5) * 300, (r() - 0.5) * 300, 20 + r() * 40, 20 + r() * 40, r(), i, 0.015);
  // fields in a loose grid, separated by hedgerows
  const S = 36;
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) {
    const cx = i * S, cz = j * S; if (Math.abs(cx) < S && Math.abs(cz) < S) continue;
    if (r() < 0.55) patch(scene, r() < 0.5 ? 'field' : (battle ? 'mud' : 'dirt'), cx, cz, S - 4, S - 4, 0, i * 31 + j);
    if (r() < 0.6) { const h = PROPS.hedge({ length: S - 2, seed: i * 7 + j }); h.position.set(cx, 0, cz + S / 2); scene.add(h); }
    if (r() < 0.5) { const h = PROPS.hedge({ length: S - 2, seed: i * 5 + j }); h.position.set(cx + S / 2, 0, cz); h.rotation.y = Math.PI / 2; scene.add(h); }
  }
  // dirt roads
  patch(scene, 'dirt', 0, 0, 1400, 7, 0, 3, 0.03); patch(scene, 'dirt', 0, 0, 7, 1400, 0, 4, 0.031);
  // farmhouses + barns
  const farms = o.farms || [[-28, -22], [30, 26], [-60, 40], [70, -50], [-90, -80], [110, 60]];
  farms.forEach(([x, z], k) => {
    const ruined = battle && k % 2 === 1;
    if (ruined) { const ru = PROPS.ruin({ seed: k }); ru.position.set(x, 0, z); scene.add(ru); return; }
    const h = PROPS.house({ w: 9, d: 7, h: 6, style: k % 2 ? 'stone' : 'plaster', roof: 'tile', timber: false, seed: k }); h.position.set(x, 0, z); h.rotation.y = r() * Math.PI; scene.add(h);
    const b = PROPS.house({ w: 10, d: 8, h: 5, style: 'mud', roof: 'gable', roofColor: '#6b3a2a', door: true, seed: k + 9 }); b.position.set(x + 12, 0, z + 6); b.rotation.y = r() * Math.PI; scene.add(b);
    for (let s = 0; s < 3; s++) put(scene, 'haystack', x - 8 + s * 3, z + 12 + r() * 3);
  });
  const clear = o.clear ?? 30;
  for (let i = 0; i < 80; i++) { const x = (r() - 0.5) * 360, z = (r() - 0.5) * 360; if (Math.abs(x) < 8 || Math.abs(z) < 8 || Math.hypot(x, z) < clear) continue; const t = PROPS.tree({ seed: i, size: 0.9 + r() * 0.6, color: battle && r() < 0.5 ? '#4a4f35' : undefined }); t.position.set(x, 0, z); scene.add(t); }
  if (o.poplars !== false) for (let i = -8; i <= 8; i++) { const c = PROPS.cypress({ size: 1.3 }); c.position.set(i * 9, 0, -60); scene.add(c); }
  put(scene, 'fence', 24, 14, { length: 16 }); put(scene, 'fence', -24, -14, { length: 16 });
  hills(scene, battle ? '#6d7350' : '#7fa55a', r, 320, 16, 45);
  if (battle) {
    for (let i = 0; i < 26; i++) put(scene, 'crater', (r() - 0.5) * 160, (r() - 0.5) * 160, { size: 2 + r() * 3 });
    for (let i = 0; i < 6; i++) put(scene, 'barbedwire', -20 + i * 8, 30, { length: 8 });
    for (let i = 0; i < 5; i++) put(scene, 'sandbags', 18, -10 + i * 4.5, { length: 4 }, Math.PI / 2);
  }
  return { anchors: { road: [0, 0, 0], crossroads: [0, 0, 0], farm: [farms[0][0], 0, farms[0][1]], field: [36, 0, 36], hedgerow: [36, 0, 54], hill: [0, 0, -300] } };
};

// ---------------- ANCIENT: Greek / Roman city. o.culture 'greek'|'roman', o.sea ----------------
THEMES.ancient = (scene, o = {}) => {
  const r = rng(o.seed || 11), roman = o.culture === 'roman';
  ground(scene, 'dirt', 1400, 140, 5).material.color.set('#e8dcc0');
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(42, 48), std('#fff', { map: (() => { const t = groundTex('marble', 2); t.repeat.set(8, 8); return t; })(), roughness: 0.6 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.03; plaza.receiveShadow = true; scene.add(plaza);
  const temple = PROPS.temple({ cols: 6, depthCols: 9, height: 9, roof: roman ? '#b5553a' : '#d9cfbf' }); temple.position.set(-52, 0, 0); scene.add(temple);
  const t2 = PROPS.temple({ cols: 4, depthCols: 6, height: 7 }); t2.position.set(20, 0, -70); t2.rotation.y = -Math.PI / 2; scene.add(t2);
  for (const z of [-32, 32]) for (let x = -30; x <= 30; x += 4) { const c = PROPS.column({ height: 6 }); c.position.set(x, 0, z); scene.add(c); }
  for (const z of [-32, 32]) { const roof = new THREE.Mesh(new THREE.BoxGeometry(64, 0.8, 4), std('#efe9df')); roof.position.set(0, 6.4, z); roof.castShadow = true; scene.add(roof); }
  put(scene, 'statue', 0, 0, { gold: !!o.goldStatue }); put(scene, 'statue', 20, 18, {}, -2); put(scene, 'statue', 20, -18, {}, 2);
  for (let i = 0; i < 60; i++) { const a = r() * Math.PI * 2, d = 60 + r() * 120; const h = PROPS.house({ w: 7 + r() * 5, d: 6 + r() * 4, h: 3.5 + r() * 4, style: r() < 0.7 ? 'marble' : 'plaster', timber: false, roof: roman ? 'tile' : (r() < 0.5 ? 'flat' : 'tile'), seed: i }); h.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); h.rotation.y = r() * Math.PI; scene.add(h); }
  for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = 46 + r() * 100; const c = PROPS.cypress({ size: 1 + r() * 0.4 }); c.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); scene.add(c); }
  hills(scene, '#a5a26a', r, 320, 14, 55);
  let up = null;
  if (o.sea !== false) up = water(scene, { size: 700, at: [0, 520], color: '#2a86b8' });
  return { anchors: { plaza: [0, 0, 0], temple: [-40, 1.35, 0], temple_steps: [-38, 0, 0], colonnade: [0, 0, 28], statue: [0, 0, 0], harbor: [0, 0, 180] }, update: up };
};

// ---------------- MEDIEVAL: castle + village square ----------------
THEMES.medieval = (scene, o = {}) => {
  const r = rng(o.seed || 13);
  ground(scene, 'grass', 1400, 140, 6);
  const sq = new THREE.Mesh(new THREE.CircleGeometry(30, 40), std('#fff', { map: (() => { const t = groundTex('cobble', 3); t.repeat.set(6, 6); return t; })() }));
  sq.rotation.x = -Math.PI / 2; sq.position.y = 0.03; sq.receiveShadow = true; scene.add(sq);
  // castle on the west side
  const cx = -70;
  put(scene, 'wall', cx, 0, { length: 60, h: 11, gate: true });
  for (const z of [-30, 30]) put(scene, 'tower', cx, z, { h: 18, r: 4.5 });
  const keep = PROPS.house({ w: 18, d: 16, h: 24, style: 'stone', roof: 'flat', door: false, seed: 2 }); keep.position.set(cx - 22, 0, 0); scene.add(keep);
  for (const z of [-8, 8]) put(scene, 'tower', cx - 22, z, { h: 30, r: 3 });
  for (const z of [-30, 30]) { const w = PROPS.wall({ length: 36, h: 11 }); w.position.set(cx - 18, 0, z); w.rotation.y = Math.PI / 2; scene.add(w); }
  for (const z of [-10, 10]) put(scene, 'banner', cx + 1.5, z, { h: 9, color: o.bannerColor || '#9c1f2e' });
  // village ring
  for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 1.6 - Math.PI * 0.3, d = 36 + r() * 30; const h = PROPS.house({ w: 7 + r() * 3, d: 6 + r() * 2, h: 4 + r() * 4, style: 'plaster', roof: r() < 0.6 ? 'thatch' : 'tile', seed: i }); h.position.set(Math.cos(a) * d + 10, 0, Math.sin(a) * d); h.rotation.y = -a + Math.PI; scene.add(h); }
  put(scene, 'well', 0, 0);
  for (let k = 0; k < 4; k++) put(scene, 'stall', 14, -12 + k * 8, { color: ['#c8303c', '#2b5aa8', '#e0a02c', '#3d6b3d'][k] }, -Math.PI / 2);
  for (const [x, z] of [[-10, 18], [-10, -18], [18, 22]]) put(scene, 'torch', x, z);
  for (let i = 0; i < 160; i++) { const a = r() * Math.PI * 2, d = 110 + r() * 160; const p = PROPS.pine({ size: 1 + r() * 0.8 }); p.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); scene.add(p); }
  hills(scene, '#6f9450', r, 340, 14, 60);
  return { anchors: { square: [0, 0, 0], well: [0, 0, 0], market: [14, 0, 0], castle_gate: [cx + 3, 0, 0], castle_wall: [cx + 1.5, 11, 0], keep: [cx - 22, 0, 0] } };
};

// ---------------- DESERT / EGYPT ----------------
THEMES.desert = (scene, o = {}) => {
  const r = rng(o.seed || 17);
  const geo = new THREE.PlaneGeometry(1400, 1400, 140, 140); geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z); const amp = THREE.MathUtils.smoothstep(d, 60, 200) * 9; p.setY(i, (Math.sin(x * 0.03) * Math.cos(z * 0.025) + 0.5 * Math.sin(x * 0.07 + z * 0.04)) * amp); }
  geo.computeVertexNormals(); const t = groundTex('sand', 3); t.repeat.set(140, 140);
  const g = new THREE.Mesh(geo, std('#fff', { map: t, roughness: 1 })); g.receiveShadow = true; scene.add(g);
  if (o.egypt !== false) {
    put(scene, 'pyramid', -150, -120, { size: 90 }); put(scene, 'pyramid', -40, -200, { size: 70 }); put(scene, 'pyramid', -230, -10, { size: 55 });
    put(scene, 'obelisk', 16, -10, { height: 14 }); put(scene, 'obelisk', 16, 10, { height: 14 });
    for (let i = 0; i < 14; i++) { const h = PROPS.house({ w: 6 + r() * 3, d: 5 + r() * 3, h: 3.5, style: 'mud', roof: 'flat', roofColor: '#c9a46e', seed: i }); h.position.set(42 + r() * 40, 0, -60 + r() * 120); h.rotation.y = r() * Math.PI; scene.add(h); }
  }
  let up = null;
  if (o.river !== false) { up = water(scene, { size: 1400, at: [90, 0], color: '#3a8fb0', seg: 60 }); up.mesh = null; scene.children[scene.children.length - 1].scale.set(0.06, 1, 1); for (let i = 0; i < 40; i++) put(scene, 'palm', 40 + r() * 6, -200 + i * 10, { seed: i, height: 6 + r() * 3 }); }
  for (let i = 0; i < 20; i++) put(scene, 'palm', (r() - 0.5) * 60, (r() - 0.5) * 60 + 30, { seed: i + 50, height: 6 + r() * 3 });
  for (let i = 0; i < 14; i++) put(scene, 'rock', (r() - 0.5) * 200, (r() - 0.5) * 200, { size: 1 + r() * 2, color: '#c9a46e' });
  return { anchors: { obelisks: [16, 0, 0], village: [40, 0, 0], river: [86, 0, 0], pyramids: [-150, 0, -120], dunes: [0, 0, 120] }, update: up };
};

// ---------------- OLYMPUS: mythic realm above the clouds ----------------
THEMES.olympus = (scene, o = {}) => {
  const r = rng(o.seed || 19);
  const cloudM = std('#ffffff', { roughness: 1 }), cg = new THREE.SphereGeometry(1, 14, 10);
  const inst = new THREE.InstancedMesh(cg, cloudM, 900); const m4 = new THREE.Matrix4();
  for (let i = 0; i < 900; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 420, s = 6 + r() * 14; const dd = Math.max(d, 50); m4.compose(new THREE.Vector3(Math.cos(a) * dd, -13 + r() * 3, Math.sin(a) * dd), new THREE.Quaternion(), new THREE.Vector3(s, s * 0.4, s)); inst.setMatrixAt(i, m4); }
  inst.receiveShadow = true; scene.add(inst);
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(48, 30, 10, 40), std('#efe9df')); plat.position.y = -5; plat.receiveShadow = true; scene.add(plat);
  const top = new THREE.Mesh(new THREE.CircleGeometry(48, 48), std('#fff', { map: (() => { const t = groundTex('marble', 5); t.repeat.set(8, 8); return t; })(), roughness: 0.4 })); top.rotation.x = -Math.PI / 2; top.position.y = 0.02; top.receiveShadow = true; scene.add(top);
  const temple = PROPS.temple({ cols: 8, depthCols: 6, height: 11, color: '#f6f1e6', roof: '#e8c45a' }); temple.position.set(-28, 0, 0); scene.add(temple);
  put(scene, 'throne', -12, 0, { color: '#2b4f9e' }, 0, 1.6);
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; const c = PROPS.column({ height: 9, broken: k % 3 === 0 }); c.position.set(Math.cos(a) * 40, 0, Math.sin(a) * 40); scene.add(c); }
  for (const z of [-14, 14]) put(scene, 'statue', 8, z, { gold: true });
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.3, d = 150 + r() * 90; const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(18, 4, 24, 10), std('#cfc6b6', { flatShading: true })); p.position.y = -12; g.add(p); const t = PROPS.temple({ cols: 4, depthCols: 5, height: 7 }); g.add(t); g.position.set(Math.cos(a) * d, 20 + r() * 60, Math.sin(a) * d); scene.add(g); }
  return { anchors: { throne: [-12, 0, 0], temple: [-20, 1.35, 0], edge: [44, 0, 0], plaza: [0, 0, 0] } };
};

// ---------------- SEA: open water, ships, islands ----------------
THEMES.sea = (scene, o = {}) => {
  const r = rng(o.seed || 23);
  const up = water(scene, { size: 1600, seg: 120, color: o.color || '#2a7fb2', y: 0 });
  for (let i = 0; i < 6; i++) { const a = r() * Math.PI * 2, d = 160 + r() * 200; const isl = new THREE.Mesh(new THREE.SphereGeometry(30 + r() * 40, 16, 10), std('#8fa860', { flatShading: true })); isl.scale.y = 0.35; isl.position.set(Math.cos(a) * d, -4, Math.sin(a) * d); scene.add(isl); }
  for (let i = 0; i < 10; i++) put(scene, 'rock', (r() - 0.5) * 200, (r() - 0.5) * 200, { size: 2 + r() * 3 });
  return { anchors: { deck: [0, 2, 0], horizon: [0, 0, -300] }, update: up };
};
