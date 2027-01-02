// "characters": "3d" in spec.json: every actor is a real 3D figure (big head, short body, chibi proportions) instead
// of a painted card. The acting is the same as for the cards: rig.js works out the pose in canvas pixels (actions,
// hand IK, faces, lip sync) and this file places solid parts on those points. Canvas → world: 1 px = height / 1024.
import * as THREE from 'three';
import * as CH from './chibi.js';
import * as A2 from './art2.js';
import { face, shade, CX, CY, R } from './face.js';
import { facialHair, item } from './draw.js';
import { armPoints, upperM, toCanvas, ik, prop2d, emote, signatureHead } from './rig.js';

const HR = 150 * CH.HEAD;                 // head radius, px
const NECK = 305;                         // neck height above the hips, px
const HEADUP = (395 - 250) * CH.HEAD;     // head centre above the neck, px
const FACE_PX = 336;                      // side of the square of face drawing wrapped on the head
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const col = (c, d) => (typeof c === 'string' && c.startsWith('#') ? c : d);

// ink line round the solid parts: an inverted hull pushed out in view space, so stretched parts keep an even line
function inkMaterial(width) {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { w: { value: width }, c: { value: new THREE.Color('#1d1220') }, o: { value: 1 } },
    vertexShader: 'uniform float w; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); mv.xyz += normalize(normalMatrix * normal) * w; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 c; uniform float o; void main(){ gl_FragColor = vec4(c, o); }' });
}

/** a soft rubber limb through shoulder → elbow → hand, rebuilt every frame (round at both ends) */
class Hose {
  constructor(mat, r0, r1, segs = 14, sides = 12) {
    this.r0 = r0; this.r1 = r1; this.segs = segs; this.sides = sides;
    const rings = segs + 1 + 6, n = rings * (sides + 1), geo = new THREE.BufferGeometry(), idx = [];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (let i = 0; i < rings - 1; i++) for (let j = 0; j < sides; j++) { const a = i * (sides + 1) + j, b = a + sides + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    geo.setIndex(idx); this.mesh = new THREE.Mesh(geo, mat); this.mesh.frustumCulled = false;
  }
  set(a, b, c) {
    const ctrl = b.clone().multiplyScalar(2).addScaledVector(a.clone().add(c), -0.5);      // the curve passes through b
    const curve = new THREE.QuadraticBezierCurve3(a, ctrl, c);
    const P = this.mesh.geometry.attributes.position, N = this.mesh.geometry.attributes.normal;
    let up = V(0, 0, 1), k = 0;
    const ring = (p, t, r, lean) => {
      let x = new THREE.Vector3().crossVectors(up, t); if (x.lengthSq() < 1e-8) x = new THREE.Vector3().crossVectors(V(1, 0, 0), t); x.normalize();
      const y = new THREE.Vector3().crossVectors(t, x).normalize(); up = y;
      for (let j = 0; j <= this.sides; j++) {
        const q = j / this.sides * Math.PI * 2, d = x.clone().multiplyScalar(Math.cos(q)).addScaledVector(y, Math.sin(q));
        const nn = d.clone().multiplyScalar(Math.cos(lean)).addScaledVector(t, Math.sin(lean)).normalize();
        P.setXYZ(k, p.x + d.x * r * Math.cos(lean) + t.x * r * Math.sin(lean), p.y + d.y * r * Math.cos(lean) + t.y * r * Math.sin(lean), p.z + d.z * r * Math.cos(lean) + t.z * r * Math.sin(lean));
        N.setXYZ(k, nn.x, nn.y, nn.z); k++;
      }
    };
    const tan = (u) => curve.getTangent(clamp(u, 0.001, 0.999)).normalize();
    for (const lean of [-1.55, -1.05, -0.5]) ring(a, tan(0), this.r0, lean);
    for (let i = 0; i <= this.segs; i++) { const u = i / this.segs; ring(curve.getPoint(u), tan(u), lerp(this.r0, this.r1, u), 0); }
    for (const lean of [0.5, 1.05, 1.55]) ring(c, tan(1), this.r1, lean);
    P.needsUpdate = true; N.needsUpdate = true;
  }
  /** colours along the limb: stops [[0..1, '#hex'], ...] */
  paint(stops) {
    const rings = this.segs + 7, per = this.sides + 1, out = new Float32Array(rings * per * 3), c = new THREE.Color(), d = new THREE.Color();
    for (let i = 0; i < rings; i++) {
      const u = clamp((i - 3) / this.segs);
      let k = 0; while (k < stops.length - 2 && u > stops[k + 1][0]) k++;
      c.set(stops[k][1]).lerp(d.set(stops[k + 1][1]), clamp((u - stops[k][0]) / (stops[k + 1][0] - stops[k][0])));
      for (let j = 0; j < per; j++) c.toArray(out, (i * per + j) * 3);
    }
    this.mesh.geometry.setAttribute('color', new THREE.BufferAttribute(out, 3));
  }
}

/** a cap of the sphere whose lower edge is the hairline: edge(azimuth 0 = front, ±π = back) = angle from the top */
function cap(radius, edge, color, colorAt, az = 72, down = 16) {
  const pos = [], cols = [], idx = [], c = new THREE.Color();
  for (let i = 0; i <= az; i++) {
    const a = -Math.PI + i / az * Math.PI * 2, m = edge(a);
    for (let j = 0; j <= down; j++) {
      const t = j / down * m, x = Math.sin(t) * Math.sin(a), y = Math.cos(t), z = Math.sin(t) * Math.cos(a);
      pos.push(x * radius, y * radius, z * radius);
      c.set(colorAt ? colorAt(y) : color); cols.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < az; i++) for (let j = 0; j < down; j++) { const p = i * (down + 1) + j, q = p + down + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals(); return g;
}

export class Body3D {
  constructor(actor, height) {
    this.a = actor; const look = this.look = { ...actor.look, art: A2 };
    const u = this.u = height / 1024;
    this.root = new THREE.Group(); this.root.userData.cutout = true;
    const stick = this.stick = !!look.stick;    // "characters": "stick": plain white 3D stick figures, no face (references/channel-try-to-best.md)
    this.mats = []; this.inks = []; this.small = actor.res < 0.8 || stick;
    this.ink = inkMaterial(u * 5.5); this.inks.push(this.ink);
    const skin = this.skin = col(look.skin, '#f6d2b8');
    const shirt = this.shirt = col(look.color, { dress: '#d1495b', suit: '#2f3644' }[look.outfit] || '#6fa8dc');
    const sleeve = this.sleeve = col(look.sleeve, ['toga', 'chiton', 'dress'].includes(look.outfit) ? skin : shirt);
    this.skinM = this.mat(skin); this.shirtM = this.mat(shirt); this.sleeveM = this.mat(sleeve);
    this.legM = this.mat(col(look.legColor, '#2b2b33'));
    if (stick) { const w = col(look.color, '#f4f4f8'); this.skinM = this.shirtM = this.sleeveM = this.legM = this.mat(w, { roughness: 0.85 }); this.shirt = w; }

    this.legs = [-1, 1].map(() => new Hose(this.legM, (stick ? 9 : 27) * u, (stick ? 7 : 22) * u));
    this.shoes = [-1, 1].map(() => this.shoe(col(look.shoe, '#3f3d48')));
    this.legs.forEach((h) => this.add(this.root, h.mesh, true));
    this.shoes.forEach((s) => this.root.add(s));

    this.upper = new THREE.Group(); this.root.add(this.upper);
    if (stick) this.stickTorso(look); else this.torso(look);
    this.arms = [-1, 1].map(() => new Hose(this.sleeveM, (stick ? 8.5 : 30) * u, (stick ? 6.5 : 20) * u));
    this.hands = [-1, 1].map((s) => this.hand(s));
    this.arms.forEach((h) => this.add(this.upper, h.mesh, true));
    this.hands.forEach((h) => this.upper.add(h));

    this.neck = new THREE.Group(); this.neck.position.set(0, NECK * u, 0); this.upper.add(this.neck);
    this.head = new THREE.Group(); this.head.position.y = HEADUP * u; this.neck.add(this.head);
    if (stick) this.stickHead(look); else this.headParts(look);
    this.sheets = {};
  }
  // ---------- building blocks ----------
  mat(color, opt = {}) {
    const { glow = 0, ...rest } = opt, m = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0, envMapIntensity: 0.35, ...rest });
    m.userData.base = new THREE.Color(opt.vertexColors ? '#ffffff' : color); m.userData.glow = glow; this.mats.push(m); return m;
  }
  add(parent, mesh, ink = false) {
    mesh.userData.cutout = true; mesh.castShadow = true; mesh.receiveShadow = this.a.a.receiveShadow !== false; parent.add(mesh);
    if (ink && !this.small) { const o = new THREE.Mesh(mesh.geometry, this.ink); o.userData.outline = true; o.userData.cutout = true; o.frustumCulled = mesh.frustumCulled; mesh.add(o); }
    return mesh;
  }
  /** an ellipsoid; sizes and places in canvas pixels */
  ball(parent, m, x, y, z, rx, ry = rx, rz = rx, ink = true) {
    const u = this.u, b = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), m);
    b.scale.set(rx * u, ry * u, rz * u); b.position.set(x * u, y * u, z * u); return this.add(parent, b, ink);
  }
  box(parent, m, x, y, z, w, h, d, ink = false) {
    const u = this.u, b = new THREE.Mesh(new THREE.BoxGeometry(w * u, h * u, d * u), m);
    b.position.set(x * u, y * u, z * u); return this.add(parent, b, ink);
  }
  torus(parent, m, x, y, z, r, t, arc = Math.PI * 2, ink = false) {
    const u = this.u, b = new THREE.Mesh(new THREE.TorusGeometry(r * u, t * u, 10, 40, arc), m);
    b.position.set(x * u, y * u, z * u); return this.add(parent, b, ink);
  }
  cone(parent, m, x, y, z, r, h, dir, ink = true) {
    const u = this.u, g = new THREE.ConeGeometry(r * u, h * u, 12); g.translate(0, h * u / 2, 0);
    const b = new THREE.Mesh(g, m); b.position.set(x * u, y * u, z * u); b.quaternion.setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()); return this.add(parent, b, ink);
  }
  cyl(parent, m, x, y, z, rt, rb, h, ink = true, open = false) {
    const u = this.u, b = new THREE.Mesh(new THREE.CylinderGeometry(rt * u, rb * u, h * u, 36, 1, open), m);
    b.position.set(x * u, y * u, z * u); return this.add(parent, b, ink);
  }
  /** a turned shape: points [radius, height] in pixels, flattened front to back */
  turned(parent, m, pts, flat, ink = true) {
    const u = this.u, g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * u, y * u)), 40);
    g.scale(1, 1, flat); g.computeVertexNormals(); return this.add(parent, new THREE.Mesh(g, m), ink);
  }
  shoe(color) {
    if (this.stick) { const g = new THREE.Group(); this.ball(g, this.legM, 0, 2, 10, 10, 8, 15, false); return g; }
    const g = new THREE.Group(), m = this.mat(color, { roughness: 0.45 }), white = this.mat('#ffffff');
    this.ball(g, m, 0, 4, 14, 36, 28, 52);
    this.ball(g, white, 0, -15, 16, 38, 11, 55, false);
    this.ball(g, white, 0, 22, 34, 14, 5, 16, false);
    return g;
  }
  hand(side) {
    const g = new THREE.Group();
    if (this.stick) { this.ball(g, this.skinM, 0, 0, 0, 11, 11, 11, false); return g; }
    this.ball(g, this.skinM, 0, 0, 0, 33, 35, 29);
    this.ball(g, this.skinM, -side * 22, 9, 10, 10, 15, 10);
    return g;
  }
  // ---------- body and clothes ----------
  torso(look) {
    const up = this.upper, kind = look.outfit || 'shirt', u = this.u;
    const acc = col(look.accent, '#f2c14e'), accM = this.mat(acc), white = this.mat('#fbf7ef'), dark = this.mat(shade(this.shirt, 0.62));
    const FLAT = 0.68, main = this.shirtM;
    this.turned(up, main, [[0, -32], [70, -30], [94, -6], [96, 40], [88, 100], [94, 170], [104, 230], [88, 278], [48, 304], [0, 312]], FLAT);
    const front = (y) => (y > 230 ? lerp(104, 50, (y - 230) / 75) : y > 100 ? lerp(88, 104, (y - 100) / 130) : lerp(96, 88, clamp(y / 100))) * FLAT + 3;
    const patch = (m, y, w, h, x = 0, rz = 0) => { const b = this.box(up, m, x, y, front(y), w, h, 6); b.rotation.z = rz; b.rotation.x = y > 232 ? -0.45 : 0; return b; };
    this.cyl(up, this.skinM, 0, NECK, 0, 34, 36, 44, false);
    const skirt = ['dress', 'robe', 'king_robe', 'toga', 'chiton', 'kimono', 'coat', 'labcoat'].includes(kind);
    this.skirt = null;
    if (skirt) {
      const hem = kind === 'dress' ? -150 : kind === 'coat' || kind === 'labcoat' ? -105 : -190, flare = kind === 'coat' || kind === 'labcoat' ? 128 : 172;
      const s = this.skirt = new THREE.Group(); s.position.y = 70 * u; up.add(s);
      const wide = [[flare, hem - 70], [flare - 22, hem - 45], [118, -110], [99, -20], [94, 20]];
      this.turned(s, main, wide, 0.82).material.side = THREE.DoubleSide;
      const band = this.cyl(s, kind === 'coat' ? dark : white, 0, hem - 62, 0, flare - 4, flare + 2, 18, false, true); band.scale.z = 0.82; band.material.side = THREE.DoubleSide;
    }
    const collar = (m, t = 9) => { const c = this.torus(up, m, 0, NECK - 12, 0, 40, t); c.rotation.x = Math.PI / 2; };
    const belt = (m, y = 20, h = 20) => { const b = this.cyl(up, m, 0, y, 0, 101, 100, h, false, true); b.scale.z = FLAT + 0.02; };
    if (kind === 'suit') { patch(white, 250, 46, 80); patch(accM, 210, 20, 150); for (const s of [-1, 1]) patch(dark, 232, 18, 120, s * 32, s * 0.28); }
    else if (kind === 'hoodie') { const h = this.torus(up, main, 0, NECK - 30, -30, 62, 26, Math.PI * 2, true); h.rotation.x = Math.PI / 2 - 0.35; patch(dark, 60, 96, 52); for (const s of [-1, 1]) patch(white, 230, 7, 80, s * 22); }
    else if (kind === 'bomber' || kind === 'jacket' || kind === 'coat' || kind === 'labcoat') {
      const inner = this.mat(col(look.inner, '#f4f1e8'));
      const vg = new THREE.PlaneGeometry(1, 1, 8, 16), vp = vg.attributes.position;      // a V laid on the curved chest
      for (let n = 0; n < vp.count; n++) { const t = vp.getY(n) + 0.5, y = 170 + t * 122, x = vp.getX(n) * 76 * t; vp.setXYZ(n, x * u, y * u, (front(y) + 2 - x * x / 340 - (y > 270 ? (y - 270) * 0.5 : 0)) * u); }
      vg.computeVertexNormals(); this.add(up, new THREE.Mesh(vg, inner));
      patch(accM, 80, 7, 150);
      for (const s of [-1, 1]) { patch(accM, 236, 9, 112, s * 27, -s * 0.26); patch(dark, 80, 42, 11, s * 56, s * 0.3); }
      collar(dark, 13); if (kind === 'bomber') belt(dark, -8, 30);
    } else if (kind === 'dress') { collar(white, 8); belt(accM, 68, 18); this.ball(up, accM, 0, 68, front(68), 13, 13, 8, false); }
    else if (kind === 'overalls') { const d = this.mat('#3d6aa8'); patch(d, 120, 120, 150); for (const s of [-1, 1]) patch(d, 245, 18, 100, s * 46); belt(d, 30, 60); }
    else if (kind === 'sailor') { const navy = this.mat('#22346a'); patch(navy, 262, 150, 44); patch(this.mat('#c8303c'), 215, 30, 56); }
    else if (kind === 'police_vest') { const hi = this.mat('#cdf03c'); patch(hi, 140, 150, 190); belt(this.mat('#d3d7de'), 80, 16); }
    else if (kind === 'armor') { const metal = this.mat(col(look.color, '#c99a3a'), { metalness: 0.6, roughness: 0.35 }); this.ball(up, metal, 0, 160, 18, 100, 118, 68); belt(accM, 20, 30); }
    else if (kind === 'mime') { const k = this.mat('#1d1a1f'); for (const y of [40, 110, 180, 240]) belt(k, y, 26); }
    else { collar(dark, 9); for (const y of [215, 165, 115]) this.ball(up, white, 0, y, front(y) + 2, 7, 7, 5, false); if (['robe', 'king_robe', 'kimono', 'tunic', 'peasant'].includes(kind)) belt(accM, 40, 26); }
    if (kind === 'king_robe') { const fur = this.torus(up, white, 0, NECK - 55, 0, 70, 24, Math.PI * 2, true); fur.rotation.x = Math.PI / 2; fur.scale.y = 0.75; }
    if (look.cape) { const c = this.mat(col(look.cape, '#9c1f2e'), { side: THREE.DoubleSide }); const g = new THREE.CylinderGeometry(150 * u, 90 * u, 420 * u, 24, 1, true, Math.PI * 0.62, Math.PI * 0.76); const m = new THREE.Mesh(g, c); m.position.set(0, 60 * u, 0); this.add(up, m, false); }
    this.signature(look, front);
  }
  signature(look, front) {
    const up = this.upper, k = look.signature, c = col(look.signatureColor, null), u = this.u;
    this.tail = null;
    if (k === 'scarf' || k === 'longscarf') {
      const m = this.mat(c || '#e8322f');
      const ring = this.torus(up, m, 0, NECK - 18, 0, 52, 23, Math.PI * 2, true); ring.rotation.x = Math.PI / 2;
      const t = this.tail = new THREE.Group(); t.position.set(48 * u, (NECK - 30) * u, (k === 'longscarf' ? -46 : 46) * u); up.add(t);
      this.box(t, m, 8, k === 'longscarf' ? -110 : -70, 0, 46, k === 'longscarf' ? 210 : 130, 14, true);
    } else if (k === 'bowtie') { const m = this.mat(c || '#c8303c'); for (const s of [-1, 1]) this.cone(up, m, 0, 262, front(262) + 6, 20, 44, V(s, 0, 0)); this.ball(up, m, 0, 262, front(262) + 8, 10); }
    else if (k === 'badge' || k === 'medal') {
      const x = k === 'medal' ? -40 : 46, y = 190, sh = new THREE.Shape();
      for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? 11 : 26) * u; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 8 * u, bevelEnabled: false }), this.mat(c || '#e8b93a', { metalness: 0.4, roughness: 0.3, glow: 0.25 }));
      m.position.set(x * u, y * u, (front(y) + 2) * u); this.add(up, m, true);
      if (k === 'medal') this.box(up, this.mat('#2b5aa8'), x, y + 40, front(y + 40), 22, 40, 5);
    } else if (k === 'hourglass') {
      const m = this.mat(c || '#2fe0ff', { glow: 0.8 }), gold = this.mat('#e8b93a', { metalness: 0.5 }), z = front(150) + 14;
      for (const s of [-1, 1]) { const line = this.box(up, gold, s * 24, 232, front(232) + 4, 6, 110, 4); line.rotation.z = -s * 0.42; this.cone(up, m, 0, 150 + s * 34, z, 22, 34, V(0, -s, 0)); this.cyl(up, gold, 0, 150 + s * 38, z, 28, 28, 9, false); }
    }
  }
  /** a thin stick body: one slim trunk, a shoulder bar the arms hang from, a scarf if the cast asks for one */
  stickTorso(look) {
    const up = this.upper, m = this.shirtM;
    this.tail = null; this.skirt = null;
    this.turned(up, m, [[0, -26], [13, -24], [17, 0], [14, 120], [16, 230], [12, 285], [0, 300]], 0.85, false);
    const bar = this.cyl(up, m, 0, 262, 0, 10, 10, 2 * 98, false); bar.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) this.ball(up, m, s * 98, 262, 0, 10, 10, 10, false);
    this.cyl(up, m, 0, NECK + 6, 0, 8, 9, 40, false);
    const k = look.signature, c = col(look.signatureColor, null), u = this.u;
    if (k === 'scarf' || k === 'longscarf') {
      const sm = this.mat(c || '#e8322f', { roughness: 0.8 });
      const ring = this.torus(up, sm, 0, NECK - 8, 0, 24, 12); ring.rotation.x = Math.PI / 2;
      const t = this.tail = new THREE.Group(); t.position.set(22 * u, (NECK - 16) * u, -20 * u); up.add(t);
      this.box(t, sm, 6, k === 'longscarf' ? -95 : -58, 0, 26, k === 'longscarf' ? 190 : 116, 9);
    }
    if (look.band) {   // a band round the upper arm (the LEADER's yellow band)
      const bm = this.mat(col(look.band, '#ffd23f'), { roughness: 0.7 });
      this.bandM = bm;
    }
  }
  stickHead(look) {
    const h = this.head, u = this.u, r = 104;
    h.position.y = 118 * u;
    this.ball(h, this.skinM, 0, 0, 0, r, r * 0.99, r * 0.98, false);
    if (look.hat === 'conical') {   // a conical straw hat
      const hm = this.mat(col(look.hatColor, '#e6cf8f'), { roughness: 0.9, side: THREE.DoubleSide });
      const g = new THREE.ConeGeometry(r * 1.55 * u, r * 0.85 * u, 40, 1, true); g.translate(0, r * 0.42 * u, 0);
      const cone = new THREE.Mesh(g, hm); cone.position.set(0, r * 0.62 * u, 0); this.add(h, cone, false);
    }
  }
  // ---------- head ----------
  headParts(look) {
    const h = this.head, u = this.u;
    this.ball(h, this.skinM, 0, 0, 0, HR, HR * 0.97, HR * 0.96);
    for (const s of [-1, 1]) { this.ball(h, this.skinM, s * HR * 0.98, -34, -6, 18, 28, 16); this.ball(h, this.mat(shade(this.skin, 0.82)), s * HR * 1.06, -34, 4, 6, 13, 6, false); }
    // face: the same drawing as the cards, projected straight onto the front of the head
    this.faceC = document.createElement('canvas'); this.faceC.width = this.faceC.height = 512;
    this.faceG = this.faceC.getContext('2d');
    this.faceT = new THREE.CanvasTexture(this.faceC); this.faceT.colorSpace = THREE.SRGBColorSpace; this.faceT.anisotropy = 4;
    const g = new THREE.SphereGeometry(1, 64, 48, Math.PI * 0.08, Math.PI * 0.84, Math.PI * 0.14, Math.PI * 0.76);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) * HR / (FACE_PX * CH.HEAD), 0.5 + p.getY(i) * HR / (FACE_PX * CH.HEAD));
    g.scale(HR * 1.006 * u, HR * 0.976 * u, HR * 0.966 * u);
    const fm = new THREE.MeshStandardMaterial({ map: this.faceT, emissiveMap: this.faceT, emissive: '#ffffff', alphaTest: 0.04, transparent: true, depthWrite: false, roughness: 0.7, metalness: 0, envMapIntensity: 0.25 });
    fm.userData.base = new THREE.Color('#ffffff'); fm.userData.face = true; this.mats.push(fm);
    const fmesh = this.add(h, new THREE.Mesh(g, fm)); fmesh.castShadow = false; fmesh.receiveShadow = false; fmesh.renderOrder = 1;
    if (look.glasses) {
      const gm = this.mat('#231d26', { roughness: 0.3 });
      for (const s of [-1, 1]) this.torus(h, gm, s * 62, -18, HR * 0.95, 38, 6).rotation.y = s * 0.32;
      this.box(h, gm, 0, -12, HR * 0.99, 46, 8, 8);
    }
    this.hair(look); this.hat(look);
  }
  hair(look) {
    const h = this.head, style = look.hair || 'short', u = this.u;
    if (style === 'bald' || style === 'none') return;
    const c = col(look.hairColor, '#6b4226'), streak = col(look.streakColor, shade(c, 1.5));
    const m = this.mat('#ffffff', { vertexColors: true, side: THREE.DoubleSide, roughness: 0.42 }), solid = this.mat(c, { roughness: 0.42 });
    const hats = look.hat && !['none', 'headphones', 'goggles', 'halo', 'laurel'].includes(look.hat);
    const edge = (front, side, back, teeth = 0, sweep = 0) => (a) => {
      const k = Math.abs(a) / Math.PI, base = k < 0.5 ? lerp(front, side, clamp((k - 0.22) / 0.2)) : lerp(side, back, clamp((k - 0.5) / 0.3));
      return (base + (k < 0.3 ? teeth * Math.abs(((a * 7) % 2 + 2) % 2 - 1) + sweep * a : 0)) * Math.PI;
    };
    const put = (geo, mat = m) => { const mesh = this.add(h, new THREE.Mesh(geo, mat), true); mesh.scale.set(u, u, u); return mesh; };
    const shell = (e, at, r = 1.06) => put(cap(HR * r, e, c, at));
    const sphere = (x, y, z, rx, ry = rx, rz = rx) => this.ball(h, solid, x, y, z, rx, ry, rz);
    /** a lock: a tapered tube through points given in head radii */
    const lock = (mat, pts, r0, r1, stops) => { const hose = new Hose(mat, r0 * u, r1 * u, 18, 10); hose.set(...pts.map(([x, y, z]) => V(x * HR * u, y * HR * u, z * HR * u))); if (stops) hose.paint(stops); this.add(h, hose.mesh, true); };
    /** hair falling behind: an open sheet round the back of the head */
    const curtain = (len, flare, wave, at) => {
      const g = new THREE.CylinderGeometry(1, 1, 1, 48, 24, true, Math.PI * 0.55, Math.PI * 0.9), p = g.attributes.position, cols = [], cc = new THREE.Color();
      for (let i = 0; i < p.count; i++) {
        const t = 0.5 - p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), rad = HR * (1.04 + flare * t + wave * Math.sin(t * 17 + a * 7) * t);
        p.setXYZ(i, Math.sin(a) * rad, lerp(HR * 0.15, -len * HR, t), Math.cos(a) * rad * 0.92 - HR * 0.06);
        cc.set(at ? at(t) : c); cols.push(cc.r, cc.g, cc.b);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.computeVertexNormals(); put(g);
    };
    if (style === 'waves') {
      const tint = (t) => '#' + new THREE.Color(c).lerp(new THREE.Color(streak), clamp((t - 0.35) * 1.7)).getHexString();
      shell(edge(0.31, 0.56, 0.7, 0, 0.012));
      curtain(2.05, 0.34, 0.11, tint);
      for (const s of [-1, 1]) lock(m, [[s * 0.9, 0.34, 0.42], [s * 1.08, -0.55, 0.4], [s * 0.98, -1.56, 0.42]], 42, 8, [[0, c], [0.5, c], [1, streak]]);
      lock(solid, [[-0.1, 0.94, 0.4], [0.42, 0.8, 0.74], [0.86, 0.34, 0.6]], 46, 16);
      const sh = new THREE.Shape(); for (let i = 0; i <= 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = (i % 2 ? 14 : 34) * u; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 14 * u, bevelEnabled: false }), this.mat('#ffd23f', { glow: 0.7 }));
      star.position.set(HR * 0.66 * u, HR * 0.72 * u, HR * 0.68 * u); star.rotation.set(-0.55, 0.6, 0); this.add(h, star, true);
    } else if (style === 'nova') {      // a wind-blown mane: thick curved locks sweeping to one side and back
      shell(edge(0.3, 0.68, 0.86, 0, 0.035));
      const sm = this.mat(streak, { glow: 0.55, roughness: 0.42 });
      lock(solid, [[-0.62, 0.8, 0.48], [0.14, 1.12, 0.66], [0.98, 0.46, 0.46]], 66, 10);
      lock(sm, [[-0.1, 1.08, 0.5], [0.3, 0.92, 0.82], [-0.22, 0.46, 0.94]], 30, 4);
      for (const [a, b, c2, r] of [[[0.1, 1.0, 0.1], [0.9, 1.08, -0.1], [1.42, 0.62, -0.25], 62], [[0.6, 0.6, -0.4], [1.2, 0.36, -0.5], [1.58, -0.14, -0.42], 58], [[0.55, 0.15, -0.65], [1.05, -0.2, -0.72], [1.2, -0.72, -0.5], 56],
        [[-0.55, 0.45, -0.6], [-1.05, 0.05, -0.55], [-1.0, -0.6, -0.4], 58], [[-0.1, 0.5, -0.9], [0.05, -0.1, -1.22], [0.35, -0.68, -0.95], 70], [[-0.2, 1.0, -0.2], [0.35, 1.22, -0.55], [0.95, 0.9, -0.7], 52]]) lock(solid, [a, b, c2], r, 6);
    } else if (style === 'flame') {     // swept-up locks that turn into fire at the tips
      const tip = col(look.streakColor, '#ff8a1f'), fire = [[0, c], [0.42, c], [0.72, tip], [1, '#ffd23f']];
      shell(edge(0.3, 0.5, 0.74, 0.035));
      for (const [a, b, e2, r] of [[[0, 0.84, 0.45], [-0.14, 1.34, 0.56], [0.2, 1.72, 0.32], 70], [[-0.4, 0.8, 0.3], [-0.74, 1.2, 0.3], [-0.54, 1.62, 0.1], 66], [[0.4, 0.8, 0.3], [0.74, 1.16, 0.3], [0.9, 1.56, 0.04], 66],
        [[-0.7, 0.55, 0], [-1.14, 0.72, -0.05], [-1.16, 1.14, -0.2], 56], [[0.7, 0.55, 0], [1.12, 0.66, -0.05], [1.26, 1.08, -0.22], 56], [[0, 0.93, -0.1], [-0.05, 1.44, -0.3], [0.32, 1.7, -0.62], 74],
        [[-0.4, 0.68, -0.5], [-0.66, 1.0, -0.88], [-0.44, 1.26, -1.18], 62], [[0.4, 0.68, -0.5], [0.66, 0.96, -0.88], [0.76, 1.14, -1.18], 62], [[0, 0.42, -0.83], [0.05, 0.6, -1.32], [0.22, 0.92, -1.5], 64]]) lock(m, [a, b, e2], r, 3, fire);
    } else if (style === 'bun') {
      shell(edge(0.3, 0.55, 0.7, 0, 0.02)); sphere(8, HR * 1.14, -20, HR * 0.4, HR * 0.36);
      const tie = this.torus(h, this.mat('#f2c14e'), 8, HR * 0.99, -16, HR * 0.24, 13); tie.rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) lock(solid, [[s * 0.9, 0.3, 0.5], [s * 1.04, -0.12, 0.42], [s * 0.93, -0.4, 0.46]], 20, 5);
    } else if (style === 'long' || style === 'bob' || style === 'ponytail') {
      shell(edge(0.3, 0.56, 0.72, 0, 0.025));
      if (style === 'long') { curtain(1.5, 0.22, 0.02); for (const s of [-1, 1]) lock(solid, [[s * 0.92, 0.3, 0.4], [s * 1.08, -0.45, 0.3], [s * 0.9, -1.15, 0.36]], 38, 14); }
      if (style === 'bob') curtain(0.85, 0.16, 0);
      if (style === 'ponytail') { sphere(0, HR * 0.5, -HR * 1.0, 48); lock(solid, [[0, 0.5, -1.05], [0.1, -0.05, -1.5], [0.05, -0.85, -1.22]], 62, 16); }
    } else if (style === 'curly' || style === 'afro') {
      const afro = style === 'afro', n = afro ? 90 : 60, r = afro ? 1.14 : 1.0, ball = afro ? 62 : 46;
      for (let i = 0; i < n; i++) {
        const y = 1 - (i + 0.5) / n * 1.5, t = i * 2.39996, q = Math.sqrt(Math.max(0, 1 - y * y)), x = Math.cos(t) * q, z = Math.sin(t) * q;
        if ((z > 0.45 && y < 0.6) || (z > 0.1 && y < 0.05)) continue;
        sphere(x * HR * r, y * HR * r, z * HR * r, ball);
      }
      shell(edge(0.27, 0.45, 0.6), null, 1.02);
    } else if (style === 'sidetufts') { for (const s of [-1, 1]) sphere(s * HR * 0.92, -10, -20, 46, 70, 64); }
    else if (style === 'mohawk') { for (let i = 0; i < 6; i++) { const t = -0.5 + i * 0.36; this.cone(h, solid, 0, Math.cos(t) * HR * 0.97, -Math.sin(t) * HR * 0.97, 34, 110, V(0, Math.cos(t), -Math.sin(t))); } }
    else if (style === 'stubble') { put(cap(HR * 1.012, edge(0.3, 0.5, 0.62), shade(c, 1.4))); }
    else if (style === 'tousled') { shell(edge(0.29, 0.52, 0.66, 0.07)); lock(solid, [[-0.45, 0.9, 0.42], [0.05, 1.06, 0.66], [0.5, 0.82, 0.68]], 40, 10); }
    else {   // short, messy, spiky
      shell(edge(0.29, 0.5, 0.64, 0.02, 0.028), null, hats ? 1.04 : 1.06);
      if (!hats) lock(solid, [[-0.5, 0.86, 0.45], [0.1, 1.02, 0.7], [0.62, 0.74, 0.62]], 42, 12);
      if (style !== 'short') for (const [x, z] of [[-0.3, 0.1], [0.12, -0.2], [0.45, 0.05], [-0.55, -0.3], [0.05, 0.3]]) { const y = Math.sqrt(1 - x * x - z * z); lock(solid, [[x, y * 0.98, z], [x * 1.3 + 0.12, y * 1.25, z * 1.2], [x * 1.3 + 0.36, y * 1.28, z * 1.2]], 36, 3); }
    }
    if (look.facial && look.facial !== 'none') { /* drawn on the face */ }
  }
  hat(look) {
    const h = this.head, kind = look.hat, u = this.u;
    if (!kind || kind === 'none') return;
    const acc = col(look.accent, null), own = col(look.hatColor, null);
    const dome = (color, r = 1.1, down = 0.4, tilt = -0.12) => { const g = new THREE.SphereGeometry(HR * r * u, 40, 20, 0, Math.PI * 2, 0, Math.PI * down); const m = new THREE.Mesh(g, this.mat(color, { side: THREE.DoubleSide })); m.rotation.x = tilt; return this.add(h, m, true); };
    const brim = (color, y, r, z = 0, t = 16) => { const c = this.cyl(h, this.mat(color), 0, y, z, r, r, t); return c; };
    const peak = (color, dir = 1) => { const c = this.cyl(h, this.mat(color), 0, HR * 0.56, dir * HR * 0.8, HR * 0.62, HR * 0.62, 14); c.scale.z = 0.82; c.rotation.x = dir * 0.16; };
    const band = (color, y, r, t = 14) => { const b = this.torus(h, this.mat(color), 0, y, 0, r, t); b.rotation.x = Math.PI / 2; return b; };
    switch (kind) {
      case 'cap_back': dome(own || acc || '#d5332a'); peak(col(look.brimColor, own || acc || '#a5261f'), -1); break;
      case 'cap': dome(own || acc || '#c8303c'); peak(col(look.brimColor, own || acc || '#a5261f')); break;
      case 'delivery_cap': dome(acc || '#8a6232'); peak('#5a3f20'); this.box(h, this.mat('#f2c230'), 0, HR * 0.86, HR * 0.82, 60, 36, 10).rotation.x = -0.75; break;
      case 'flatcap': { const d = dome(acc || '#6b6b70', 1.12, 0.36); d.scale.z = 1.1; peak(acc || '#6b6b70'); break; }
      case 'police': case 'officer_cap': { dome(kind === 'police' ? '#f7f7f4' : (acc || '#6d7466'), 1.14, 0.34, -0.05); band('#20242d', HR * 0.56, HR * 0.98, 22); peak('#14161c'); this.ball(h, this.mat('#e7b93c', { metalness: 0.6 }), 0, HR * 0.72, HR * 0.95, 18, 18, 10); break; }
      case 'beanie': dome(acc || '#2b4f9e', 1.1, 0.4); band(shade(acc || '#2b4f9e', 0.75), HR * 0.4, HR * 1.01, 20); break;
      case 'beret': { const b = this.ball(h, this.mat(acc || '#22283a'), 26, HR * 0.88, -10, HR * 0.98, HR * 0.3, HR * 0.98); b.rotation.z = -0.18; break; }
      case 'hardhat': dome('#f5c518', 1.14, 0.4, -0.05); band('#f5c518', HR * 0.42, HR * 1.12, 12); break;
      case 'helmet_ww2': case 'helmet_ww2_grey': { const c = kind === 'helmet_ww2' ? '#5b6b3a' : '#5c6266'; dome(c, 1.2, 0.42); band(c, HR * 0.34, HR * 1.16, 12); break; }
      case 'samurai': dome('#2a2a30', 1.16, 0.42); for (const s of [-1, 1]) this.cone(h, this.mat('#e0b44c', { metalness: 0.6 }), s * 40, HR * 0.95, HR * 0.6, 14, 140, V(s * 0.7, 1, 0)); break;
      case 'viking': dome('#8d939a', 1.12, 0.42); band('#8d939a', HR * 0.36, HR * 1.07, 16); for (const s of [-1, 1]) this.cone(h, this.mat('#efe6cf'), s * HR * 0.92, HR * 0.55, 0, 36, 150, V(s, 0.85, 0)); break;
      case 'knight': { const d = dome('#a7adb5', 1.14, 0.46, -0.1); d.material.metalness = 0.7; d.material.roughness = 0.3; break; }
      case 'roman_helmet': case 'greek_helmet': { dome('#c99a3a', 1.14, 0.42); const crest = this.torus(h, this.mat(acc || '#c8303c'), 0, 20, 0, HR * 1.18, 30, Math.PI * 0.75, true); crest.rotation.set(0, Math.PI / 2, 0.4); break; }
      case 'top_hat': brim('#1d1d22', HR * 0.72, HR * 0.95); this.cyl(h, this.mat('#1d1d22'), 0, HR * 1.22, 0, HR * 0.6, HR * 0.58, HR * 0.95); band(acc || '#7a1f2a', HR * 0.86, HR * 0.6, 16); break;
      case 'bowler': dome('#2a2420', 1.02, 0.36); brim('#2a2420', HR * 0.6, HR * 0.98); break;
      case 'cowboy': { const c = acc || '#8a5a32'; brim(c, HR * 0.68, HR * 1.4); this.cyl(h, this.mat(c), 0, HR * 1.04, 0, HR * 0.55, HR * 0.68, HR * 0.68); break; }
      case 'straw': brim('#e2c25e', HR * 0.66, HR * 1.45, 0, 12); dome('#e2c25e', 1.06, 0.34, 0); band(acc || '#c8303c', HR * 0.72, HR * 0.92, 16); break;
      case 'tricorne': { dome('#1d1d22', 1.06, 0.36); const b = this.cyl(h, this.mat('#1d1d22'), 0, HR * 0.64, 0, HR * 1.3, HR * 1.3, 18); b.geometry.dispose(); b.geometry = new THREE.CylinderGeometry(HR * 1.3 * u, HR * 1.3 * u, 18 * u, 3); break; }
      case 'wizard': { const c = acc || '#3b3f9c'; brim(c, HR * 0.68, HR * 1.25); this.cone(h, this.mat(c), 0, HR * 0.68, 0, HR * 0.72, HR * 1.6, V(0.18, 1, 0)); break; }
      case 'pharaoh': { dome('#f2c230', 1.14, 0.45, -0.1); for (const s of [-1, 1]) this.box(h, this.mat('#2b4f9e'), s * HR * 0.98, -HR * 0.3, 0, 50, HR * 1.5, 90, true); break; }
      case 'crown': { const gm = this.mat('#f2c230', { metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }); this.cyl(h, gm, 0, HR * 1.0, 0, HR * 0.6, HR * 0.55, 70, true, true); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; this.cone(h, gm, Math.sin(a) * HR * 0.59, HR * 1.1, Math.cos(a) * HR * 0.59, 24, 70, V(0, 1, 0)); } this.ball(h, this.mat('#d1263a', { glow: 0.4 }), 0, HR * 1.0, HR * 0.62, 15); break; }
      case 'laurel': for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; if (Math.cos(a) > 0.92) continue; const l = this.ball(h, this.mat('#d4b23a'), Math.sin(a) * HR * 1.03, HR * 0.5, Math.cos(a) * HR * 1.03, 28, 13, 13); l.rotation.set(0.4, a, 0.5); } break;
      case 'chef': this.cyl(h, this.mat('#ffffff'), 0, HR * 1.02, 0, HR * 0.66, HR * 0.6, HR * 0.5); for (const x of [-0.4, 0, 0.4]) this.ball(h, this.mat('#ffffff'), x * HR, HR * 1.38, 0, HR * 0.4); break;
      case 'turban': { const t = this.ball(h, this.mat(acc || '#f0e6d2'), 0, HR * 0.68, -20, HR * 1.08, HR * 0.6, HR * 1.04); t.rotation.x = -0.15; this.ball(h, this.mat('#2b7ad9', { glow: 0.4 }), 0, HR * 0.72, HR * 0.98, 16); break; }
      case 'hood': { const g = new THREE.SphereGeometry(HR * 1.16 * u, 40, 24, Math.PI * 0.75, Math.PI * 1.5, 0, Math.PI * 0.78); const m = new THREE.Mesh(g, this.mat(acc || '#5a4632', { side: THREE.DoubleSide })); this.add(h, m, true); dome(acc || '#5a4632', 1.16, 0.27, -0.25); break; }
      case 'halo': band('#f5d76e', HR * 1.35, HR * 0.75, 12).material.userData.glow = 1; break;
      case 'goggles': {
        const strap = this.torus(h, this.mat(own || '#6b4226'), 0, HR * 0.55, 0, HR * 0.93, 17); strap.rotation.x = Math.PI / 2 - 0.22;
        const lens = this.mat(col(look.lensColor, '#39d0ff'), { glow: 0.45, roughness: 0.15 }), gold = this.mat('#e8b93a', { metalness: 0.5, roughness: 0.3 });
        for (const s of [-1, 1]) {
          const g = new THREE.Group(); g.position.set(s * 52 * u, HR * 0.7 * u, HR * 0.8 * u); g.lookAt(V(s * 130 * u, HR * 1.5 * u, HR * 2.4 * u)); h.add(g);
          this.torus(g, gold, 0, 0, 8, 34, 11, Math.PI * 2, true); this.ball(g, lens, 0, 0, 6, 30, 30, 12, false); this.ball(g, this.mat('#ffffff', { glow: 0.8 }), -10, 10, 18, 7, 7, 3, false);
        }
        break;
      }
      case 'headphones': {
        const body = this.mat(own || '#2b2b33', { roughness: 0.3 }), glow = this.mat(col(look.lensColor, '#2fe0ff'), { glow: 0.9 });
        this.torus(h, body, 0, -10, 12, HR * 1.22, 18, Math.PI, true);
        for (const s of [-1, 1]) {
          this.ball(h, body, s * HR * 1.2, -26, 12, 40, 68, 60);
          const ring = this.torus(h, glow, s * HR * 1.2 + s * 39, -26, 12, 34, 8); ring.rotation.y = Math.PI / 2; ring.scale.x = 0.9;
        }
        break;
      }
      default: dome(acc || '#444a55');
    }
  }
  // ---------- painted planes (held things, emotes) ----------
  sheet(name, w, h, parent) {
    let s = this.sheets[name];
    if (!s) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * this.u, h * this.u), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.4, side: THREE.DoubleSide, toneMapped: false }));
      mesh.userData.cutout = true; parent.add(mesh);
      s = this.sheets[name] = { c, g: c.getContext('2d'), t, mesh };
    }
    s.mesh.visible = true; s.g.setTransform(1, 0, 0, 1, 0, 0); s.g.clearRect(0, 0, w, h); s.t.needsUpdate = true; return s;
  }
  // ---------- posing ----------
  /** where an arm joint drawn at [x, y] (upper body canvas) sits in depth: in front of the body and of the head */
  depth(p, st, k) {
    const x = p[0] - 256, y = p[1];
    let z = st.front ? 90 : 4;
    const inBody = clamp((120 - Math.abs(x)) / 45) * clamp((y - 405) / 40);
    z = Math.max(z, 98 * inBody);
    const d = Math.hypot(x, y - (395 - HEADUP));
    if (d < HR + 45) z = Math.max(z, Math.sqrt(Math.max(0, (HR + 45) ** 2 - d * d)) * 0.92);
    return z * k;
  }
  pose(st, look, τ, sway, seated) {
    const u = this.u, side = !!st.sideDir, b = st.body || {}, hd = st.head || {}, M = upperM(b);
    const drop = CH.DROP - (st.sit ? CH.SIT_LIFT : 0);
    const W = (x, y, z = 0) => V((x - 256) * u, (1024 - y) * u, z * u);                 // figure canvas → root
    const L = (x, y, z = 0) => V((x - 256) * u, (700 - y) * u, z * u);                  // upper-body canvas → upper group
    this.upper.position.set((b.x || 0) * u, (1024 - 700 - M.by - drop) * u, 0);
    this.upper.rotation.set(side ? M.tl * st.sideDir : 0, 0, side ? 0 : -M.tl);
    if (this.skirt) { this.skirt.scale.y = st.sit ? 0.4 : 1; this.skirt.rotation.x = st.sit ? -0.5 : 0; }
    if (this.tail) this.tail.rotation.set(side ? 0.5 * Math.min(1, Math.abs(sway) * 3 + 0.4) : 0, 0, -sway * 0.7);

    // legs
    [-1, 1].forEach((s, i) => {
      const hip = toCanvas(M, [s < 0 ? 228 : 284, 700]); hip[1] += drop; hip[0] += b.x || 0;
      const lg = (s < 0 ? st.legL : st.legR) || {};
      let foot = s < 0 ? st.footL : st.footR;
      let H, K, F, toeOut = s * 0.16;
      if (side) {   // the drawn profile: x is forward and back
        const f = [256 + (foot[0] - 256) * CH.STRIDE, 984 + (foot[1] - 984) * CH.STRIDE];
        const [knee, ff] = ik([256, hip[1]], f, CH.TH, CH.SN, st.sideDir > 0 ? -1 : 1);
        const x = 256 + s * 34;
        H = W(x, hip[1]); K = W(x, knee[1], (knee[0] - 256) * st.sideDir); F = W(x, ff[1], (ff[0] - 256) * st.sideDir); toeOut = 0;
      } else if (st.sit && !foot) {
        H = W(hip[0], hip[1]); K = W(hip[0] + s * 22, hip[1] + 16, 98); F = W(hip[0] + s * 30, Math.min(984, hip[1] + 16 + CH.SN), 112);
      } else {
        foot = foot || [(s < 0 ? 228 : 284) + (lg.dx ?? s * 10), 984 - (lg.lift || 0) * 170];
        let [knee, f] = ik(hip, foot, CH.TH, CH.SN, s < 0 ? 1 : -1);
        if (lg.bend) knee = [knee[0] + s * lg.bend * 30, knee[1]];
        H = W(hip[0], hip[1]); K = W(knee[0], knee[1], 6); F = W(f[0], f[1]);
      }
      this.legs[i].set(H, K, F);
      this.shoes[i].position.copy(F); this.shoes[i].rotation.set((st.toe?.[s < 0 ? 0 : 1] || 0), toeOut, 0);
      this.legs[i].mesh.visible = this.shoes[i].visible = !seated;
    });

    // arms and hands (positions are on the upper body, as in the drawing)
    const at = (s) => {
      const now = armPoints(s, st, M);
      if (!st.prev) return now;
      const was = armPoints(s, st.prev, M);
      return now.map((p, i) => { const k = i === 2 ? st.mixHand ?? st.mix : st.mix; return [lerp(was[i][0], p[0], k), lerp(was[i][1], p[1], k)]; });
    };
    const pts = [at(-1), at(1)];
    const hands = [-1, 1].map((s, i) => {
      const [sh, el, hand] = pts[i];
      let S, E, H;
      if (side) {
        S = L(256 + s * 92, sh[1]); E = L(256 + s * 122, el[1], (el[0] - 256) * st.sideDir); H = L(256 + s * 116, hand[1], (hand[0] - 256) * st.sideDir);
      } else {
        const low = clamp((hand[1] - 520) / 120) * clamp((Math.abs(hand[0] - 256) - 50) / 40);   // hanging arms stand off the body
        S = L(sh[0] + s * 26, sh[1]); E = L(el[0] + s * (20 + 26 * low), el[1], this.depth(el, st, 0.6)); H = L(hand[0] + s * 30 * low, hand[1], this.depth(hand, st, 1));
      }
      this.arms[i].set(S, E, H);
      this.hands[i].position.copy(H);
      const fist = s < 0 ? st.fistL : st.fistR; this.hands[i].scale.setScalar(fist ? 1.1 : 1);
      return H;
    });

    // held item (the drawing, on a card at the right hand) and 2D things (wheel, paper, box...)
    for (const s of Object.values(this.sheets)) s.mesh.visible = false;
    if (look.item && st.showItem !== false) {
      const s = this.sheet('item', 640, 900, this.upper);
      s.g.translate(320, 480); s.g.rotate(st.itemRot || 0); item(s.g, look.item, 0, 0, look);
      s.mesh.position.copy(hands[1]).add(V(0, 30 * u, 30 * u));
    }
    if (st.prop2d && !(seated && st.prop2d.type === 'wheel')) {
      const s = this.sheet('prop', 768, 1024, this.root);
      s.g.translate(128, drop); prop2d(s.g, st.prop2d);
      s.mesh.position.set((b.x || 0) * u, 512 * u, (st.prop2d.behind ? -90 : 130) * u);
    }

    // head
    this.neck.position.y = (NECK - (hd.dy || 0)) * u;
    this.neck.rotation.set(0, side ? 0 : clamp(hd.turn || 0, -1.2, 1.2) * 0.55, -(hd.tilt || 0));
    if (!this.stick) this.drawFace(st, look, τ);
    if (!this.stick && st.face?.emote && !['sweat', 'anger'].includes(st.face.emote)) {
      const s = this.sheet('emote', 512, 512, this.root);
      s.g.translate(256 - (CX + R * 1.1), 256 - (CY - R * 0.95)); emote(s.g, st.face.emote, τ);
      s.mesh.position.set(((b.x || 0) + HR * 1.05) * u, (1024 - CH.HEAD_CENTRE + HR * 0.95) * u, 60 * u);
    }
    if (st.binoculars) {
      if (!this.bins) { this.bins = new THREE.Group(); const m = this.mat('#2b2b2b'); for (const x of [-52, 52]) this.cyl(this.bins, m, x, 0, 0, 34, 40, 90).rotation.x = Math.PI / 2; this.head.add(this.bins); }
      this.bins.position.set(0, -20 * u, HR * 1.12 * u); this.bins.visible = true;
    } else if (this.bins) this.bins.visible = false;
  }
  drawFace(st, look, τ) {
    const f = st.face || {};
    const key = JSON.stringify([f.expr, f.from, f.mix && +f.mix.toFixed(2), +(f.mouth || 0).toFixed(2), f.blink, f.gaze && +f.gaze.toFixed(2), f.gazeY, f.emote, f.browLift, f.lidAdd, f.expr === 'crying' || f.from === 'crying' ? Math.round(τ * 20) : 0]);
    if (key === this.faceKey) return; this.faceKey = key;
    const g = this.faceG, k = this.faceC.width / FACE_PX;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.faceC.width, this.faceC.height);
    g.setTransform(k, 0, 0, k, -(CX - FACE_PX / 2) * k, -(CY - FACE_PX / 2) * k);
    face(g, { ...f, turn: 0, t: τ }, this.skin, look);
    if (look.facial) facialHair(g, look.facial, look.facialColor || look.hairColor);
    signatureHead(g, { ...look, signature: look.signature === 'earring' ? null : look.signature }, 0);
    this.faceT.needsUpdate = true;
  }
  // ---------- light and invisibility ----------
  light(scene) {
    const k = scene?.userData.charLight ?? 1, flat = scene?.userData.charFlat ?? 1;
    const lit = 0.8 * Math.pow(k, 0.45), glow = 0.3 * flat, see = this.see || 0;
    for (const m of this.mats) {
      const base = m.userData.base;
      if (m.userData.face) { m.color.setScalar(lit * 0.55); m.emissive.setScalar(0.58 * flat); }
      else if (m.vertexColors) { m.color.setScalar(lit); m.emissive.setScalar(glow * 0.12); }
      else { m.color.copy(base).multiplyScalar(lit); m.emissive.copy(base).multiplyScalar(glow + (m.userData.glow || 0)); }
      if (see > 0) m.emissive.lerp(new THREE.Color('#3fb4dc'), see * 0.6);
    }
  }
  fade(opacity, see) {
    const on = see > 0.01; this.see = see; this.opacity = opacity;
    for (const m of this.mats) {
      const face_ = m.userData.face;
      if (!face_ && m.transparent !== on) { m.transparent = on; m.needsUpdate = true; }
      m.opacity = opacity;
    }
    for (const o of this.inks) { o.transparent = on; o.uniforms.o.value = on ? opacity * opacity : 1; }
    this.root.traverse((o) => { if (o.isMesh && !o.userData.outline) o.castShadow = see < 0.5 && !o.material.userData?.face; });
  }
}
