// lib_castle_night: the night castle wall of the "Try to Best" series, plus the props that move in it.
// Two tiers, seen from the side (camera at +z looking towards -z):
//   lower lane  y = 0, z in [-2, 3]      where the LEADER and the team walk along x
//   rampart     y = 4.6, z in [-8.5,-2.5] where the BOSS stands and drops things on the lane
// Stone is blue-purple, torches and lanterns are warm, the moon is big. Props are added to PROPS here (new names only).
import * as THREE from 'three';
import * as P from './painters.js';
import { box, cyl, flat, mesh } from './common.js';
import { phase, pop, onUpdate } from './anim.js';

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
const glow = (color, k = 1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.6 });
const sphere = (g, r, m, x, y, z) => mesh(g, new THREE.SphereGeometry(r, 18, 14), m, x, y, z);

// a flame: a few stacked cones that flicker; returns an update function (t)
function flame(parent, { r = 0.22, h = 0.7, y = 0, color = '#ff7a1e', core = '#ffe08a', seed = 1 } = {}) {
  const g = new THREE.Group(); g.position.y = y; parent.add(g);
  const mk = (rr, hh, c, op, x, z, tilt) => { const m = new THREE.Mesh(new THREE.ConeGeometry(rr, hh, 9), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, fog: false, depthWrite: false })); m.position.set(x, hh / 2, z); m.rotation.z = tilt; g.add(m); return m; };
  const tongues = [mk(r, h, color, 0.9, 0, 0, 0), mk(r * 0.6, h * 0.85, '#ffb13a', 0.92, -r * 0.45, r * 0.1, 0.18), mk(r * 0.55, h * 0.75, '#ff9a2e', 0.9, r * 0.5, -r * 0.1, -0.2),
    mk(r * 0.38, h * 0.62, core, 0.95, 0, 0, 0), mk(r * 0.2, h * 0.38, '#ffffff', 0.9, 0, 0.02, 0)];
  return (t, k = 1) => {
    tongues.forEach((m, i) => { const f = 1 + Math.sin(t * (13 + i * 5) + seed * 3 + i) * 0.16 + Math.sin(t * (29 + i * 3) + seed + i) * 0.08; m.scale.set(1 + Math.sin(t * 11 + i + seed) * 0.08, Math.max(0.001, f), 1); m.rotation.z += Math.sin(t * 7 + i * 2 + seed) * 0.0035; });
    g.scale.set(k, Math.max(0.001, k), k);
  };
}

export default function ({ THEMES, registerProp }) {
  // ---------------------------------------------------------------- the set
  THEMES.lib_castle_night = (root, o = {}) => {
    const scene = new THREE.Group(); root.add(scene);
    const stoneFloor = P.mat(P.stone(21, 252, 20, 22), 80, 2.6), stoneWall = P.mat(P.stone(22, 256, 24, 27), 80, 2.3, { roughness: 0.9 });
    const stoneTop = P.mat(P.stone(23, 254, 20, 32), 1, 1), dark = flat('#1b1834'), roofMat = flat('#3a2450');
    const L = 300, lights = [];
    // lane: a long paved walk at the foot of the wall; the ground beyond it is dark
    box(scene, L, 0.3, 14, stoneFloor, 0, -0.15, 5);
    box(scene, L, 0.3, 60, flat('#17162c'), 0, -0.3, 42);
    // a low parapet in the foreground closes the lane (the camera looks over it), with merlon stubs and a torch now and then
    box(scene, L, 0.9, 0.7, P.mat(P.stone(27, 254, 22, 26), 80, 0.45), 0, 0.45, 11.6);
    for (let x = -L / 2 + 1; x < L / 2; x += 2.6) box(scene, 1.3, 0.5, 0.75, stoneTop, x, 1.15, 11.6);
    for (let x = -60; x <= 120; x += 2.3) for (let k = 0; k < 3; k++) { const a = box(scene, 0.35 + (k * 0.13), 0.14, 0.3 + k * 0.1, flat('#2c2a56'), x + k * 0.6 + ((x * 7) % 1), 0.07, 4 + k * 1.9 + ((x * 3) % 2)); a.rotation.y = x; }   // rubble
    // the wall: front face at z = -2, top (the rampart) at y 4.6
    box(scene, L, 4.6, 6.6, stoneWall, 0, 2.3, -5.3);
    box(scene, L, 0.35, 6.9, P.mat(P.stone(24, 254, 20, 30), 80, 3.4), 0, 4.78, -5.3);
    box(scene, L, 0.4, 0.5, flat('#2e2b58'), 0, 4.55, -1.85);                        // string course under the parapet
    for (let x = -L / 2 + 1; x < L / 2; x += 2.6) {                                // merlons along the front edge
      box(scene, 1.5, 0.8, 0.7, stoneTop, x, 5.35, -2.25);
      box(scene, 1.6, 0.16, 0.85, flat('#34306a'), x, 5.83, -2.25);
    }
    box(scene, L, 1.3, 0.7, P.mat(P.stone(25, 254, 20, 28), 80, 0.6), 0, 5.65, -8.3);                              // back parapet (solid, so the sky shows above it)
    // round towers that stand up out of the rampart, with conical roofs
    for (let x = -56; x <= 120; x += 16) {
      cyl(scene, 2.7, 2.9, 11, P.mat(P.stone(26, 256, 24, 27), 8, 3), x, 5.5, -7.4, 20);
      cyl(scene, 3.2, 3.0, 0.7, stoneTop, x, 10.9, -7.4, 20);
      mesh(scene, new THREE.ConeGeometry(3.4, 4.2, 20), roofMat, x, 13.3, -7.4);
      box(scene, 0.7, 1.3, 0.2, glow('#ffb45a', 0.9), x, 7.6, -4.55);              // a lit arrow slit
    }
    // far skyline: darker wall and towers in the mist, and a few tiny lit windows
    const far = flat('#211e45');
    box(scene, 400, 16, 4, far, 0, 8, -70);
    for (let x = -180; x <= 180; x += 22) { cyl(scene, 4, 4.4, 26 + (x % 3) * 3, far, x, 13, -72, 12); mesh(scene, new THREE.ConeGeometry(4.8, 7, 12), flat('#2a2456'), x, 30 + (x % 3) * 3, -72); }
    const rnd = P.rand(o.seed || 9);
    for (let i = 0; i < 40; i++) box(scene, 0.5, 0.8, 0.1, glow('#ffb45a', 0.8), (rnd() - 0.5) * 340, 4 + rnd() * 20, -67.8);
    // the moon: a big pale disc with a halo, low and a little left of the action
    const mx = o.moonX ?? -22, my = o.moonY ?? 27, mz = -120;
    const moon = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshBasicMaterial({ color: '#f2f0ff', fog: false })); moon.position.set(mx, my, mz); scene.add(moon);
    for (const [r, a] of [[17, 0.22], [26, 0.12], [40, 0.06]]) { const h = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshBasicMaterial({ color: '#9a8cff', transparent: true, opacity: a, depthWrite: false, fog: false })); h.position.set(mx, my, mz - 0.5); scene.add(h); }
    for (let i = 0; i < 70; i++) { const s = new THREE.Mesh(new THREE.CircleGeometry(0.16 + rnd() * 0.2, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', fog: false })); s.position.set((rnd() - 0.5) * 300, 24 + rnd() * 70, -125); scene.add(s); }
    // torches on the wall face and lanterns hanging from the parapet; a few of them carry real light
    const flames = [];
    for (let x = -56; x <= 120; x += 7.5) {
      const t = new THREE.Group(); t.position.set(x, 2.6, -1.95); scene.add(t);
      box(t, 0.12, 0.7, 0.12, flat('#4a3626'), 0, 0, 0.05); box(t, 0.34, 0.14, 0.34, flat('#3a2c24'), 0, 0.38, 0.12);
      flames.push(flame(t, { y: 0.42, r: 0.2, h: 0.62, seed: x * 0.37 }));
      if (Math.round((x + 56) / 7.5) % 2 === 0 && x <= 110) lights.push([x, 3.0, -0.6]);   // a warm light at every second torch
    }
    for (let x = -57.5; x <= 117.5; x += 7.5) {
      const l = new THREE.Group(); l.position.set(x, 4.2, -1.5); scene.add(l);
      cyl(l, 0.01, 0.01, 0.5, flat('#222'), 0, 0.4, 0, 4);
      const body = sphere(l, 0.27, glow(o.lantern || '#ff5a3a', 1.1), 0, 0, 0); body.scale.y = 1.2;
      cyl(l, 0.14, 0.14, 0.05, flat('#3a2418'), 0, 0.33, 0, 10); cyl(l, 0.14, 0.14, 0.05, flat('#3a2418'), 0, -0.33, 0, 10);
    }
    for (const [x, y, z] of lights) { const pl = new THREE.PointLight('#ff9a4a', 13, 13, 1.8); pl.position.set(x, y, z); scene.add(pl); }
    // a cool moon fill on the lane so white figures read against the stone
    const fill = new THREE.DirectionalLight('#8d9cff', 1.6); fill.position.set(-14, 22, 20); scene.add(fill);
    const update = (t) => flames.forEach((f) => f(t));
    return {
      anchors: { lane: [0, 0, 0.6], lane_start: [-16, 0, 0.6], lane_end: [16, 0, 0.6], rampart: [0, 4.95, -4.6], rampart_edge: [0, 4.95, -2.9],
        wall: [0, 2.3, -2], moon: [mx, my, mz], torch: [0, 3.1, -1.7] },
      update,
    };
  };

  // ---------------------------------------------------------------- props (new names only; faces +x, stands on y 0)
  // boulder {r, from, to, t0, dur}: a big stone that rolls dx metres along +x (rot turns it) and bursts into pieces at the end if `burst`
  registerProp('boulder', (o = {}) => {
    const g = new THREE.Group(), r = o.r ?? 1.1, dx = o.dx ?? 10, t0 = o.t0 ?? 0.3, dur = o.dur ?? 2, fallH = o.fall ?? 0, fallT = fallH ? 0.55 : 0;
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), P.mat(P.stone(31, 248, 10, 52), 2, 2, { flatShading: true, roughness: 1 }));
    rock.castShadow = true; rock.receiveShadow = true;
    const holder = new THREE.Group(); holder.add(rock); holder.position.y = r; g.add(holder);
    onUpdate(g, (t) => {
      const f = fallH ? Math.min(1, Math.max(0, (t - t0) / fallT)) : 1;                   // 0..1 while it falls from the rampart
      const u = phase(t, t0 + fallT, dur), d = u * dx;
      const bounce = fallH && t > t0 + fallT ? Math.exp(-(t - t0 - fallT) * 5) * Math.abs(Math.sin((t - t0 - fallT) * 9)) * 0.5 : 0;
      holder.position.x = d; holder.position.y = r + (1 - f * f) * fallH + bounce + (u > 0 && u < 1 ? Math.abs(Math.sin(d * 1.3)) * 0.06 : 0);
      rock.rotation.z = -d / r; rock.rotation.x = (1 - f) * 1.4;
      holder.visible = !(o.hideAfter != null && t > o.hideAfter) && !(fallH && t < t0);
    });
    return g;
  });

  // stone_block {w, h, d, t0, fall, push: [t, dx, dur]}: a heavy cut stone that drops into the lane (fall = drop height) and lands with a thud;
  // the team then pushes it: between push[0] and push[0]+push[2] it slides dx along x (pair it with actors that `push` at the same time)
  registerProp('stone_block', (o = {}) => {
    const g = new THREE.Group(), w = o.w ?? 1.8, h = o.h ?? 2.0, d = o.d ?? 1.9, t0 = o.t0 ?? 0.3, fallH = o.fall ?? 5, fallT = 0.5, push = o.push || [99, 0, 1];
    const holder = new THREE.Group(); g.add(holder);
    const stone = P.mat(P.stone(33, 250, 16, 46), 1.2, 1.2);
    box(holder, w, h, d, stone, 0, h / 2, 0);
    for (const y of [0.06, h - 0.06]) box(holder, w + 0.08, 0.12, d + 0.08, flat('#3d3a72'), 0, y, 0);
    onUpdate(g, (t) => {
      const f = Math.min(1, Math.max(0, (t - t0) / fallT));
      const bounce = t > t0 + fallT ? Math.exp(-(t - t0 - fallT) * 7) * Math.abs(Math.sin((t - t0 - fallT) * 11)) * 0.35 : 0;
      const u = phase(t, push[0], push[2]);
      holder.position.set(u * push[1], (1 - f * f) * fallH + bounce, 0); holder.rotation.z = (1 - f) * 0.5 - (u > 0 && u < 1 ? Math.sin(t * 30) * 0.012 : 0);
      holder.visible = t >= t0;
    });
    return g;
  });

  // plank {len, width, t0, dur, mode "bridge"|"drop", height}: bridge = a board hinged on a ledge that swings down flat across a gap;
  // drop = a board that falls from above (height) and lands with a bounce, then lies there
  registerProp('plank', (o = {}) => {
    const g = new THREE.Group(), len = o.len ?? 4, w = o.width ?? 1.1, t0 = o.t0 ?? 0.3, wood = P.mat(P.planks(44), len / 2, 1);
    const hinge = new THREE.Group(); g.add(hinge);
    const board = box(hinge, len, 0.16, w, wood, len / 2, 0, 0);
    for (const x of [0.4, len - 0.4]) box(hinge, 0.14, 0.2, w + 0.1, flat('#5a3a22'), x, 0.01, 0);
    if ((o.mode || 'bridge') === 'drop') {
      onUpdate(g, (t) => {
        const u = phase(t, t0, 0.5), b = t > t0 + 0.5 ? Math.exp(-(t - t0 - 0.5) * 6) * Math.abs(Math.sin((t - t0 - 0.5) * 14)) * 0.35 : 0;
        hinge.position.set(-len / 2 * 0, (1 - u * u) * (o.height ?? 4.5) + b, 0); hinge.rotation.z = (1 - u) * 0.9; hinge.position.x = -len / 2 * Math.cos(hinge.rotation.z) * 0 + (1 - u) * -1;
      });
    } else {
      onUpdate(g, (t) => { const u = pop(t, t0, o.dur ?? 0.7); hinge.rotation.z = (1 - Math.min(1.04, u)) * (o.up ?? 1.25); });
    }
    return g;
  });

  // portcullis {w, h, t0, dur, raise}: an iron grille in a stone arch; lowers (or raises) between t0 and t0+dur, with a slam
  registerProp('portcullis', (o = {}) => {
    const g = new THREE.Group(), w = o.w ?? 4.4, h = o.h ?? 4.4, t0 = o.t0 ?? 0.3, dur = o.dur ?? 0.7;
    const stone = P.mat(P.stone(36, 252, 18, 40), 2, 2), iron = std('#2a2c38', { metalness: 0.8, roughness: 0.45 });
    for (const s of [-1, 1]) box(g, 0.9, h + 1.2, 1.4, stone, 0, (h + 1.2) / 2, s * (w / 2 + 0.45));
    box(g, 1.4, 1.2, w + 1.8, stone, 0, h + 0.6, 0);
    const keep = P.mat(P.stone(37, 254, 20, 32), 3, 3);
    box(g, 1.4, 5.4, w + 1.8, keep, 0, h + 1.2 + 2.7, 0);                       // the gatehouse above the arch hides the raised grille
    for (let k = 0; k < 3; k++) box(g, 1.5, 0.7, 0.9, keep, 0, h + 6.9, -(w + 1.8) / 2 + 0.45 + k * ((w + 0.9) / 2));
    for (const sz2 of [-1, 1]) {
      cyl(g, 0.55, 0.6, 5.6, keep, 0.5, h + 1.2 + 2.8, sz2 * ((w + 1.8) / 2 - 0.1), 14);                    // corner drums
      mesh(g, new THREE.ConeGeometry(0.75, 1.1, 14), flat('#3a2450'), 0.5, h + 7.3, sz2 * ((w + 1.8) / 2 - 0.1));
      for (let k = 0; k < 3; k++) box(g, 0.1, 0.8, 0.22, glow('#ffb45a', 0.9), 0.73, h + 2.0 + k * 1.3, sz2 * (w + 1.8) / 4);   // tall arrow slits
    }
    box(g, 0.1, 1.1, 0.7, glow('#ffb45a', 0.95), 0.73, h + 4.3, 0);
    box(g, 0.2, 0.18, w + 1.6, flat('#34306a'), 0.78, h + 3.0, 0);                                           // a stone string course
    const grille = new THREE.Group(); g.add(grille);
    for (let i = 0; i <= 8; i++) box(grille, 0.16, h, 0.16, iron, 0, h / 2, -w / 2 + 0.2 + i * (w - 0.4) / 8);
    for (let j = 0; j < 6; j++) box(grille, 0.14, 0.16, w, iron, 0, 0.3 + j * (h - 0.4) / 5, 0);
    for (let i = 0; i <= 8; i++) cyl(grille, 0, 0.09, 0.4, iron, 0, 0.1, -w / 2 + 0.2 + i * (w - 0.4) / 8, 6);   // spikes at the foot
    const closedY = 0, openY = h * 0.92;
    onUpdate(g, (t) => {
      const u = o.raise ? 1 - phase(t, t0, dur * 1.6) : (t < t0 + dur ? phase(t, t0, dur) ** 2 : 1);
      grille.position.y = openY + (closedY - openY) * (o.raise ? 1 - u : u);
      if (!o.raise && t > t0 + dur) grille.position.y = Math.abs(Math.sin((t - t0 - dur) * 22)) * 0.16 * Math.exp(-(t - t0 - dur) * 7);
    });
    return g;
  });

  // fire_pit {r, size, t0, dur}: a ring of stones with flames; with t0 the flames erupt at that time (before: embers only)
  registerProp('fire_pit', (o = {}) => {
    const g = new THREE.Group(), r = o.r ?? 1.1, len = o.len ?? 0, stone = P.mat(P.stone(41, 20, 6, 30), 1, 1), sz = o.size ?? 1;
    const n = len ? Math.max(8, Math.round((len + 2 * r) / 0.55) * 2) : 12;
    const ring = (i) => { if (!len) { const a = i / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, -a]; }   // a trench: two long rows and two ends
      const h = n / 2, side = i < h ? -1 : 1, k = (i % h) / (h - 1); return [-len / 2 + k * len, side * r, 0]; };
    for (let i = 0; i < n; i++) { const [x, z, a] = ring(i); const s = box(g, 0.5, 0.36, 0.42, stone, x, 0.18, z); s.rotation.y = a; }
    const coals = len ? box(g, len, 0.1, r * 1.8, glow('#ff5a1a', 1.2), 0, 0.12, 0) : mesh(g, new THREE.CylinderGeometry(r * 0.92, r * 0.92, 0.1, 20), glow('#ff5a1a', 1.2), 0, 0.12, 0);
    const fl = [], count = len ? Math.round(len / 0.7) + 2 : 7;
    for (let i = 0; i < count; i++) {
      fl.push(flame(g, { y: 0.15, r: 0.26 + (i % 3 ? 0 : 0.08), h: (i % 3 ? 0.8 : 1.15) * sz, seed: i * 1.7 })); const grp = g.children[g.children.length - 1];
      if (len) { grp.position.x = -len / 2 + (i + 0.5) * len / count; grp.position.z = ((i % 2) - 0.5) * r * 0.8; }
      else { const a = i * 2.4, rr = i ? r * 0.45 : 0; grp.position.x = Math.cos(a) * rr; grp.position.z = Math.sin(a) * rr; }
    }
    const lights = [];
    for (let i = 0; i < (o.light === false ? 0 : len ? 2 : 1); i++) { const light = new THREE.PointLight('#ff8a32', 9 * sz, 9, 1.8); light.position.set(len ? (i ? len / 4 : -len / 4) : 0, 1.3, 0); g.add(light); lights.push(light); }
    const sparks = [];
    for (let i = 0; i < (len ? 16 : 8); i++) sparks.push(mesh(g, new THREE.SphereGeometry(0.045, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffd27a', fog: false }), 0, 1, 0));
    onUpdate(g, (t) => {
      const k = o.t0 != null ? phase(t, o.t0, o.dur ?? 0.5) : 1;
      sparks.forEach((sp, i) => { const u = (t * (0.55 + (i % 4) * 0.14) + i * 0.173) % 1; sp.position.set((len ? (i / sparks.length - 0.5) * len : Math.cos(i) * r * 0.5) + Math.sin(u * 9 + i) * 0.25, 0.3 + u * 2.6 * sz, Math.sin(i * 2.1) * r * 0.6 + Math.cos(u * 7 + i) * 0.2); sp.scale.setScalar(Math.max(0.001, (1 - u) * k)); });
      fl.forEach((f) => f(t, Math.max(0.001, k * (o.t0 != null ? pop(t, o.t0, 0.6) : 1))));
      lights.forEach((l) => { l.intensity = (8 + Math.sin(t * 19) * 1.2) * sz * (0.15 + 0.85 * k); });
      coals.material.emissiveIntensity = 0.9 + Math.sin(t * 9) * 0.25 + k * 0.6;
    });
    return g;
  });

  // glow_door {w, h, t0}: a stone arch with a doorway full of white-gold light and soft rays; with t0 the door swings open / flares
  registerProp('glow_door', (o = {}) => {
    const g = new THREE.Group(), w = o.w ?? 3, h = o.h ?? 4.2, t0 = o.t0, stone = P.mat(P.stone(51, 250, 16, 46), 1.5, 1.5), color = o.color || '#ffe9a6';
    for (const s of [-1, 1]) box(g, 0.9, h + 0.7, 1.5, stone, 0, (h + 0.7) / 2, s * (w / 2 + 0.45));
    box(g, 1.5, 0.9, w + 1.8, stone, 0, h + 0.45, 0);
    const lightMat = new THREE.MeshBasicMaterial({ color, fog: false });
    const pane = new THREE.Group(); g.add(pane);
    const shape = new THREE.Shape(); shape.moveTo(-w / 2, 0); shape.lineTo(-w / 2, h); shape.lineTo(w / 2, h); shape.lineTo(w / 2, 0); shape.closePath();
    const door = new THREE.Mesh(new THREE.ShapeGeometry(shape), lightMat); door.rotation.y = Math.PI / 2; door.position.x = 0.35; pane.add(door);
    const rays = [];
    for (let i = 0; i < 2; i++) {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(w * (1.25 + i * 0.5), h * (1.12 + i * 0.22)), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.1 - i * 0.04, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }));
      r.rotation.y = Math.PI / 2; r.position.set(0.45 + i * 0.05, h * 0.5, 0); g.add(r); rays.push(r);
    }
    const pl = new THREE.PointLight(color, 30, 16, 1.6); pl.position.set(1.6, h * 0.5, 0); g.add(pl);
    onUpdate(g, (t) => {
      const k = t0 != null ? phase(t, t0, 0.8) : 1, flare = t0 != null ? Math.exp(-Math.max(0, t - t0) * 2) * phase(t, t0 - 0.05, 0.3) : 0;
      door.scale.set(1, 0.2 + 0.8 * k, 0.2 + 0.8 * k); rays.forEach((r, i) => { r.material.opacity = (0.1 - i * 0.04) * (0.4 + 0.6 * k) * (1 + flare * 2) * (0.92 + Math.sin(t * 3 + i) * 0.08); });
      pl.intensity = 14 + 24 * k + flare * 50;
    });
    return g;
  });

  // haze {at:[x,y,z], w, d, n, color, opacity}: soft warm mist drifting over an area (sprites with a radial gradient, no scene fog needed)
  registerProp('haze', (o = {}) => {
    const g = new THREE.Group(), n = o.n ?? 8, w = o.w ?? 14, d = o.d ?? 10, c = document.createElement('canvas'); c.width = c.height = 128;
    const cx = c.getContext('2d'), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c), sp = [];
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: o.color || '#ffb877', transparent: true, opacity: o.opacity ?? 0.06, depthWrite: false, fog: false }));
      const k = (i * 0.618) % 1; s.position.set((k - 0.5) * w, 0.3 + ((i * 7) % 5) * 0.3, ((i * 0.37) % 1 - 0.5) * d); s.scale.setScalar(3 + (i % 4) * 1.0); g.add(s); sp.push([s, s.position.x, i]);
    }
    onUpdate(g, (t) => { for (const [s, x0, i] of sp) s.position.x = x0 + Math.sin(t * 0.25 + i) * 0.8; });
    return g;
  });

  // war_drum {r, beat:[t,...], every, t0}: a big red taiko on a stand; it jumps and flashes a ring on each beat
  registerProp('war_drum', (o = {}) => {
    const g = new THREE.Group(), r = o.r ?? 0.9, len = o.len ?? 1.0, red = std('#a8232b', { roughness: 0.45 }), skin = std('#efe2c4', { roughness: 0.8 });
    const body = new THREE.Group(); body.position.y = r + 0.5; g.add(body);
    const drum = mesh(body, new THREE.CylinderGeometry(r, r, len, 28), red, 0, 0, 0); drum.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { const face = mesh(body, new THREE.CylinderGeometry(r * 0.93, r * 0.93, 0.06, 28), skin, 0, 0, s * (len / 2 + 0.02)); face.rotation.x = Math.PI / 2; const rim = mesh(body, new THREE.TorusGeometry(r * 0.96, 0.05, 8, 28), std('#d4a83a', { metalness: 0.6, roughness: 0.4 }), 0, 0, s * len / 2); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; box(body, 0.05, 0.05, len * 0.95, std('#d8c9a2'), Math.cos(a) * r * 0.99, Math.sin(a) * r * 0.99, 0); }
    for (const [x, z] of [[-0.6, -0.55], [-0.6, 0.55], [0.6, -0.55], [0.6, 0.55]]) { const leg = box(g, 0.12, r + 0.5, 0.12, std('#3a2a20'), x * r, (r + 0.5) / 2, z * len); leg.rotation.z = x * -0.12; }
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * 1.0, r * 1.1, 40), new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    ring.position.set(0, r + 0.5, len / 2 + 0.2); g.add(ring);
    const beats = o.beat || (o.t0 != null ? Array.from({ length: o.n ?? 8 }, (_, i) => o.t0 + i * (o.every ?? 0.5)) : []);
    onUpdate(g, (t) => {
      let k = 0, since = 9; for (const b of beats) if (t >= b && t - b < since) since = t - b;
      k = since < 0.35 ? Math.exp(-since * 11) : 0;
      body.scale.setScalar(1 + k * 0.06); body.position.y = r + 0.5 + k * 0.06;
      ring.material.opacity = k * 0.9; ring.scale.setScalar(1 + (1 - k) * 0.5 * (since < 0.35 ? 1 : 0));
    });
    return g;
  });

  // nametag {text, color, size, height}: a small word that floats above a character's head (a sprite: it always faces the camera).
  // Put it at the character's position with y = 2.9 or so; key its "at" along the same path to make it follow.
  registerProp('nametag', (o = {}) => {
    const g = new THREE.Group(), text = o.text || 'BOSS', c = document.createElement('canvas'); c.width = 512; c.height = 160;
    const x = c.getContext('2d'); x.font = '900 104px "Archivo Black", "Be Vietnam Pro", Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineJoin = 'round'; x.lineWidth = 18; x.strokeStyle = '#0d0b22'; x.strokeText(text, 256, 84); x.fillStyle = o.color || '#ffffff'; x.fillText(text, 256, 84);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
    const s = o.size ?? 1.4; sp.scale.set(s * 3.2, s, 1); sp.position.y = o.height ?? 3.0; sp.renderOrder = 20; g.add(sp);
    onUpdate(g, (t) => { sp.position.y = (o.height ?? 3.0) + Math.sin(t * 2.2) * 0.05; });
    return g;
  });
}
