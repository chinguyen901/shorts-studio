import * as THREE from 'three';
import { pickModel } from '../core/assets.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTex, textTex, rng, facade, STYLES } from '../core/textures.js';
import { modelInstance } from '../core/assets.js';

// Prop library. Every prop sits on y=0, faces +x ("front"), ~real-world metres.
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0, ...o });
const RB = (w, h, d, r = 0.1, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
function mesh(geo, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
function finish(g) { g.traverse(o => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true; } }); return g; }
const cyl = (r1, r2, h, s = 16) => new THREE.CylinderGeometry(r1, r2, h, s);
// triangular roof prism: span across z, length along x, base at y=0
export function gableGeo(span, height, length) {
  const sh = new THREE.Shape(); sh.moveTo(-span / 2, 0); sh.lineTo(span / 2, 0); sh.lineTo(0, height); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: length, bevelEnabled: false }); g.translate(0, 0, -length / 2); g.rotateY(Math.PI / 2); return g;
}


// Windows you can look into: an "interior mapping" shader fakes a furnished room behind each pane,
// with parallax as the camera moves, lit/unlit rooms, curtains, blinds, mullions and sky reflection.
let WINMAT = null;
function windowMaterial() {
  if (WINMAT) return WINMAT;
  WINMAT = new THREE.ShaderMaterial({
    uniforms: { uSky: { value: new THREE.Color('#9ec2e6') }, uDepth: { value: 2.6 } },
    vertexShader: `attribute float aSeed; varying vec3 vO; varying vec3 vD; varying float vSeed;
      void main(){ mat4 M = modelMatrix * instanceMatrix; vec3 camL = (inverse(M) * vec4(cameraPosition, 1.0)).xyz;
        vO = position; vD = position - camL; vSeed = aSeed; gl_Position = projectionMatrix * viewMatrix * M * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uSky; uniform float uDepth; varying vec3 vO; varying vec3 vD; varying float vSeed;
      float h(float n){ return fract(sin(n) * 43758.5453); }
      vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
      void main(){
        vec3 d = normalize(vD); vec3 o = vO;
        float r1 = h(vSeed * 1.7), r2 = h(vSeed * 3.3 + 1.0), r3 = h(vSeed * 5.1 + 2.0), r4 = h(vSeed * 7.9 + 3.0);
        vec3 col;
        if (d.z >= -0.001) { col = lin(vec3(0.12, 0.14, 0.18)); }
        else {
          float RX = 1.4, RB = 0.75, RT = 0.62;
          float tz = (-uDepth - o.z) / d.z, tx = ((d.x > 0.0 ? RX : -RX) - o.x) / d.x, ty = ((d.y > 0.0 ? RT : -RB) - o.y) / d.y;
          float t = min(tz, min(tx, ty)); vec3 p = o + d * t;
          vec3 wall = lin(mix(mix(vec3(0.86, 0.80, 0.68), vec3(0.62, 0.72, 0.70), step(0.5, r1)), vec3(0.80, 0.62, 0.55), step(0.8, r1)));
          if (t == tz) { col = wall; float fx = p.x - (r2 - 0.5); if (abs(fx) < 0.28 && p.y > 0.0 && p.y < 0.32) col = lin(r3 > 0.5 ? vec3(0.25, 0.35, 0.5) : vec3(0.55, 0.38, 0.25));
            if (p.y < -0.35 && abs(p.x + (r3 - 0.5) * 1.6) < 0.55) col = lin(vec3(0.35, 0.22, 0.15)); }
          else if (t == ty) { if (d.y < 0.0) { col = lin(vec3(0.42, 0.30, 0.20)) * (0.85 + 0.15 * step(0.5, fract(p.z * 3.0))); } else { col = lin(vec3(0.9, 0.88, 0.84)); if (r4 > 0.55 && length(p.xz - vec2(0.0, -uDepth * 0.5)) < 0.22) col = lin(vec3(1.0, 0.92, 0.7)) * 2.0; } }
          else { col = wall * 0.78; }
          float lit = step(0.62, r4);
          col *= mix(1.0, 0.5, clamp(-p.z / uDepth, 0.0, 1.0));
          col *= lit > 0.5 ? vec3(1.35, 1.1, 0.78) : vec3(0.5, 0.55, 0.62);
        }
        // curtains / blinds on the glass
        if (r2 > 0.72 && abs(o.x) > 0.36) col = lin(mix(vec3(0.85, 0.78, 0.62), vec3(0.62, 0.22, 0.2), step(0.86, r2))) * (0.8 + 0.2 * sin(o.x * 60.0));
        if (r3 > 0.82 && o.y > 0.5 - (r3 - 0.82) * 3.0) col = lin(vec3(0.88, 0.86, 0.8)) * (0.85 + 0.15 * step(0.5, fract(o.y * 9.0)));
        // glass reflection (stronger at grazing angles)
        float fr = 0.06 + 0.5 * pow(1.0 - abs(d.z), 3.0);
        col = mix(col, lin(uSky) * (0.75 + 0.5 * (o.y + 0.5)), fr);
        // frame + mullions
        if (abs(o.x) > 0.46 || abs(o.y) > 0.47 || abs(o.x) < 0.018 || abs(o.y - 0.08) < 0.018) col = lin(vec3(0.93, 0.91, 0.86)) * 0.9;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  return WINMAT;
}

const BASE_PROPS = {
  // sedan built from side profiles: painted lower body, see-through greenhouse, seats inside
  car(o = {}) {
    if (o.model) { const mi = modelInstance(o.model, o); if (mi) return mi; }
    const g = new THREE.Group(), paint = new THREE.MeshPhysicalMaterial({ color: o.color || '#d7263d', roughness: 0.4, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.05 });
    const glass = std('#a9c7de', { roughness: 0.04, metalness: 0.4, transparent: true, opacity: o.tint ?? 0.22, depthWrite: false }), black = std('#17171b', { roughness: 0.9 }), chrome = std('#d9dde2', { metalness: 0.9, roughness: 0.25 });
    const prof = (pts, depth, bevel = 0.06) => { const sh = new THREE.Shape(); sh.moveTo(...pts[0]); for (const p of pts.slice(1)) sh.lineTo(...p); sh.closePath(); const ge = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 8 }); ge.translate(0, 0, -depth / 2); return ge; };
    const body = [[-2.25, 0.32], [-2.32, 0.62], [-2.25, 0.86], [-1.9, 0.98], [-1.3, 1.0], [1.15, 0.98], [1.9, 0.86], [2.3, 0.72], [2.32, 0.48], [2.2, 0.32]];
    mesh(prof(body, 1.66, 0.09), paint, 0, 0, 0, g);
    const gh = [[-1.38, 0.98], [-0.95, 1.43], [0.32, 1.46], [1.12, 0.98]];
    const glassM = mesh(prof(gh, 1.62, 0.04), glass, 0, 0, 0, g); glassM.renderOrder = 2;
    mesh(prof([[-0.98, 1.42], [0.34, 1.45], [0.30, 1.5], [-0.95, 1.48]], 1.6, 0.03), paint, 0, 0, 0, g);
    for (const z of [0.82, -0.82]) {
      const pil = (x1, y1, x2, y2, w = 0.07) => { const l = Math.hypot(x2 - x1, y2 - y1); const m = mesh(new THREE.BoxGeometry(l, w, 0.06), paint, (x1 + x2) / 2, (y1 + y2) / 2, z, g); m.rotation.z = Math.atan2(y2 - y1, x2 - x1); };
      pil(1.12, 0.98, 0.32, 1.46); pil(-1.38, 0.98, -0.95, 1.43, 0.12); pil(-0.28, 0.98, -0.3, 1.45);
      mesh(RB(0.12, 0.1, 0.18, 0.03), paint, 0.95, 1.05, z * 1.13, g);
    }
    const wg = cyl(0.36, 0.36, 0.26, 22); wg.rotateX(Math.PI / 2); const rg = cyl(0.22, 0.22, 0.28, 16); rg.rotateX(Math.PI / 2);
    for (const [x, z] of [[1.45, 0.82], [1.45, -0.82], [-1.45, 0.82], [-1.45, -0.82]]) { mesh(wg, black, x, 0.36, z, g); mesh(rg, chrome, x, 0.36, z * 1.01, g); }
    const hl = std('#fff6d8', { emissive: '#fff1c0', emissiveIntensity: o.lights === false ? 0.2 : 2.2 }), tl = std('#c0202a', { emissive: '#ff2030', emissiveIntensity: 1.2 });
    for (const z of [0.56, -0.56]) { mesh(RB(0.08, 0.1, 0.42, 0.03), hl, 2.31, 0.72, z, g); mesh(RB(0.08, 0.12, 0.42, 0.03), tl, -2.32, 0.78, z, g); }
    mesh(RB(0.06, 0.16, 0.9, 0.03), black, 2.33, 0.5, 0, g);
    const seatM = std(o.seat || '#d9d6cf', { roughness: 0.9 });
    for (const z of [0.42, -0.42]) { mesh(RB(0.6, 0.2, 0.6, 0.08), seatM, -0.15, 0.72, z, g); const bk = mesh(RB(0.16, 0.75, 0.56, 0.07), seatM, -0.55, 1.05, z, g); bk.rotation.z = -0.15; }
    mesh(RB(0.35, 0.3, 1.5, 0.08), std('#2b2b30', { roughness: 0.6 }), 0.85, 0.92, 0, g);
    if (o.taxi) {
      mesh(RB(0.5, 0.26, 0.9, 0.05), new THREE.MeshBasicMaterial({ map: textTex(['TAXI'], { w: 256, h: 96, bg: '#fff7cc', fg: '#1b1b22', size: 64 }), toneMapped: false }), -0.3, 1.62, 0, g);
      const checker = canvasTex(256, 32, (c) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#111' : '#f7d21c'; c.fillRect(i * 16, j * 16, 16, 16); } });
      for (const z of [0.92, -0.92]) { const sp = mesh(new THREE.PlaneGeometry(3.6, 0.16), std('#fff', { map: checker }), 0, 0.8, z, g); if (z < 0) sp.rotation.y = Math.PI; }
    }
    return finish(g);
  },
  taxi(o = {}) { return PROPS.car({ ...o, color: '#f7c51e', taxi: true }); },
  // WW2 medium tank (Sherman-ish). o.color, o.inflatable (softer, sagging look)
  tank(o = {}) {
    const g = new THREE.Group(), c = o.color || '#5b6b3a';
    const body = std(c, { roughness: o.inflatable ? 0.45 : 0.75, metalness: o.inflatable ? 0 : 0.2 }), dark = std('#2b2d26', { roughness: 0.9 });
    const rr = o.inflatable ? 0.35 : 0.12;
    mesh(RB(6.0, 1.1, 2.0, rr), body, 0, 1.15, 0, g);
    mesh(RB(5.2, 0.9, 2.7, rr), body, 0, 1.95, 0, g);
    const tur = mesh(RB(2.4, 1.0, 2.0, o.inflatable ? 0.45 : 0.3, 3), body, -0.3, 2.85, 0, g);
    const barrel = cyl(0.12, 0.14, 3.2, 12); barrel.rotateZ(Math.PI / 2); mesh(barrel, body, 2.3, 2.9, 0, g);
    mesh(cyl(0.3, 0.3, 0.3, 12), body, -0.6, 3.45, 0.5, g);
    for (const z of [1.15, -1.15]) {
      mesh(RB(6.4, 1.0, 0.65, 0.35), dark, 0, 0.55, z, g);
      for (let k = 0; k < 6; k++) { const w = cyl(0.36, 0.36, 0.7, 14); w.rotateX(Math.PI / 2); mesh(w, std('#3b3d35'), -2.4 + k * 0.96, 0.48, z, g); }
    }
    // white star
    const star = canvasTex(256, 256, (x) => { x.fillStyle = c; x.fillRect(0, 0, 256, 256); x.fillStyle = '#eeeeea'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, R = i % 2 ? 40 : 100; x.lineTo(128 + Math.cos(a) * R, 128 + Math.sin(a) * R); } x.fill(); });
    for (const z of [1.36, -1.36]) { const p = mesh(new THREE.PlaneGeometry(1.0, 1.0), std('#fff', { map: star }), 0.6, 1.95, z, g); if (z < 0) p.rotation.y = Math.PI; }
    return finish(g);
  },
  truck(o = {}) {
    const g = new THREE.Group(), c = std(o.color || '#55633a'), dark = std('#222');
    mesh(RB(2.0, 1.6, 2.2, 0.15), c, 2.0, 1.5, 0, g);
    mesh(RB(1.95, 0.6, 2.1, 0.1), std('#22303a', { metalness: 0.5, roughness: 0.2 }), 2.15, 1.95, 0, g);
    mesh(new THREE.BoxGeometry(4.2, 0.3, 2.3), c, -1.1, 1.0, 0, g);
    const cover = new THREE.CylinderGeometry(1.15, 1.15, 4.1, 16, 1, false, 0, Math.PI); cover.rotateZ(Math.PI / 2); cover.rotateX(-Math.PI / 2);
    mesh(cover, std(o.canvas || '#7a7a55'), -1.1, 1.75, 0, g);
    mesh(new THREE.BoxGeometry(4.1, 0.6, 2.3), std(o.canvas || '#7a7a55'), -1.1, 1.45, 0, g);
    const wg = cyl(0.5, 0.5, 0.35, 16); wg.rotateX(Math.PI / 2);
    for (const [x, z] of [[2.0, 1.05], [2.0, -1.05], [-1.0, 1.05], [-1.0, -1.05], [-2.4, 1.05], [-2.4, -1.05]]) mesh(wg, dark, x, 0.5, z, g);
    return finish(g);
  },
  jeep(o = {}) {
    const g = new THREE.Group(), c = std(o.color || '#5b6b3a'), dark = std('#222');
    mesh(RB(3.4, 0.9, 1.7, 0.12), c, 0, 0.95, 0, g);
    mesh(new THREE.BoxGeometry(0.08, 0.6, 1.5), std('#2a3540', { metalness: 0.5, roughness: 0.2 }), 0.6, 1.7, 0, g);
    const wg = cyl(0.42, 0.42, 0.3, 16); wg.rotateX(Math.PI / 2);
    for (const [x, z] of [[1.1, 0.85], [1.1, -0.85], [-1.1, 0.85], [-1.1, -0.85]]) mesh(wg, dark, x, 0.42, z, g);
    return finish(g);
  },
  tent(o = {}) {
    const g = new THREE.Group(), m = std(o.color || '#6f7448', { roughness: 0.95, side: THREE.DoubleSide });
    const geo = new THREE.CylinderGeometry(0.02, 2.0, 2.2, 4, 1, true); geo.rotateY(Math.PI / 4);
    const t = mesh(geo, m, 0, 1.1, 0, g); t.scale.set(1.6, 1, 1);
    return finish(g);
  },
  sandbags(o = {}) {
    const g = new THREE.Group(), m = std('#b9a57a', { roughness: 0.95 }), L = o.length || 4;
    for (let row = 0; row < 3; row++) for (let i = 0; i < Math.round(L / 0.7); i++) mesh(RB(0.7, 0.3, 0.45, 0.14), m, -L / 2 + i * 0.7 + (row % 2) * 0.35, 0.16 + row * 0.28, 0, g);
    return finish(g);
  },
  barbedwire(o = {}) {
    const g = new THREE.Group(), L = o.length || 6, m = std('#4a4a4a', { metalness: 0.6, roughness: 0.4 });
    for (let x = -L / 2; x <= L / 2; x += 2) { const a = mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), std('#5a4632'), x, 0.6, 0.3, g); a.rotation.z = 0.5; const b = mesh(new THREE.BoxGeometry(0.08, 1.4, 0.08), std('#5a4632'), x, 0.6, -0.3, g); b.rotation.z = -0.5; }
    const coil = new THREE.TorusGeometry(0.45, 0.02, 4, 18);
    for (let x = -L / 2; x <= L / 2; x += 0.3) { const c = mesh(coil, m, x, 0.7, 0, g); c.rotation.y = Math.PI / 2 + 0.3; }
    return finish(g);
  },
  crate(o = {}) { const g = new THREE.Group(), s = o.size || 1; mesh(RB(s, s, s, 0.04), std(o.color || '#9a6b43', { roughness: 0.9 }), 0, s / 2, 0, g); return finish(g); },
  barrel(o = {}) { const g = new THREE.Group(); mesh(cyl(0.4, 0.4, 1.1, 18), std(o.color || '#7a5432'), 0, 0.55, 0, g); for (const y of [0.2, 0.9]) mesh(cyl(0.42, 0.42, 0.07, 18), std('#333', { metalness: 0.6 }), 0, y, 0, g); return finish(g); },
  cannon(o = {}) {
    const g = new THREE.Group(), m = std(o.color || '#3a3d38', { metalness: 0.5, roughness: 0.4 }), wood = std('#6b4a2d');
    const b = cyl(0.18, 0.28, 3.0, 16); b.rotateZ(Math.PI / 2 - 0.25); mesh(b, m, 0.6, 1.3, 0, g);
    mesh(new THREE.BoxGeometry(2.2, 0.4, 0.9), wood, -0.4, 0.75, 0, g);
    const w = new THREE.TorusGeometry(0.6, 0.08, 8, 18); for (const z of [0.6, -0.6]) mesh(w, wood, 0, 0.62, z, g);
    return finish(g);
  },
  column(o = {}) {
    const g = new THREE.Group(), h = o.height || 7, m = std(o.color || '#efe9df', { roughness: 0.6 });
    mesh(new THREE.BoxGeometry(1.3, 0.3, 1.3), m, 0, 0.15, 0, g);
    mesh(new THREE.CylinderGeometry(0.42, 0.5, h - 0.7, 20), m, 0, 0.3 + (h - 0.7) / 2, 0, g);
    mesh(new THREE.BoxGeometry(1.25, 0.4, 1.25), m, 0, h - 0.2, 0, g);
    if (o.broken) g.children[1].scale.y = 0.6, g.children[2].visible = false;
    return finish(g);
  },
  // Greek/Roman temple. o.cols (front), o.depth cols, o.color, o.roof
  temple(o = {}) {
    const g = new THREE.Group(), nc = o.cols || 6, nd = o.depthCols || 8, sp = 2.4, h = o.height || 8, m = std(o.color || '#f1ece2', { roughness: 0.55 });
    const W = (nc - 1) * sp + 3, D = (nd - 1) * sp + 3;
    for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(D + 2 - i * 0.8, 0.45, W + 2 - i * 0.8), m, 0, 0.22 + i * 0.45, 0, g);
    const base = 1.35;
    for (let i = 0; i < nc; i++) for (const x of [-(nd - 1) * sp / 2, (nd - 1) * sp / 2]) { const c = PROPS.column({ height: h, color: o.color }); c.position.set(x, base, -(nc - 1) * sp / 2 + i * sp); g.add(c); }
    for (let i = 1; i < nd - 1; i++) for (const z of [-(nc - 1) * sp / 2, (nc - 1) * sp / 2]) { const c = PROPS.column({ height: h, color: o.color }); c.position.set(-(nd - 1) * sp / 2 + i * sp, base, z); g.add(c); }
    mesh(new THREE.BoxGeometry(D, 1.0, W), m, 0, base + h + 0.5, 0, g);
    mesh(gableGeo(W + 0.6, W * 0.2, D + 0.4), std(o.roof || '#c86b4a', { roughness: 0.8 }), 0, base + h + 1.0, 0, g);
    if (o.cella !== false) mesh(new THREE.BoxGeometry(D - 5, h, W - 5), std('#e2dacb'), 0, base + h / 2, 0, g);
    return finish(g);
  },
  statue(o = {}) {
    const g = new THREE.Group(), m = std(o.color || '#e9e4da', { roughness: 0.5 });
    mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), std('#d8d0c2'), 0, 0.8, 0, g);
    mesh(new THREE.CylinderGeometry(0.35, 0.55, 2.0, 10), m, 0, 2.6, 0, g);
    mesh(new THREE.SphereGeometry(0.42, 16, 12), m, 0, 3.95, 0, g);
    const arm = mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 8), m, 0.3, 3.6, 0.45, g); arm.rotation.x = -0.9;
    if (o.gold) g.traverse(x => { if (x.isMesh && x.material === m) x.material = std('#e0b44c', { metalness: 0.9, roughness: 0.25 }); });
    return finish(g);
  },
  pyramid(o = {}) {
    const g = new THREE.Group(), s = o.size || 40;
    const geo = new THREE.ConeGeometry(s * 0.72, s * 0.64, 4, 1); geo.rotateY(Math.PI / 4);
    mesh(geo, std(o.color || '#dcc08a', { roughness: 0.95, flatShading: true }), 0, s * 0.32, 0, g);
    if (o.cap !== false) { const c = new THREE.ConeGeometry(s * 0.07, s * 0.063, 4, 1); c.rotateY(Math.PI / 4); mesh(c, std('#f2d27a', { metalness: 0.8, roughness: 0.3 }), 0, s * 0.64 - s * 0.03, 0, g); }
    return finish(g);
  },
  obelisk(o = {}) { const g = new THREE.Group(), h = o.height || 12, m = std('#d9c08e'); mesh(new THREE.CylinderGeometry(0.55, 0.85, h, 4), m, 0, h / 2, 0, g).rotation.y = Math.PI / 4; const t = mesh(new THREE.ConeGeometry(0.62, 1.2, 4), std('#f2d27a', { metalness: 0.8, roughness: 0.3 }), 0, h + 0.6, 0, g); t.rotation.y = Math.PI / 4; return finish(g); },
  palm(o = {}) {
    const g = new THREE.Group(), r = rng(o.seed || 1), h = o.height || 7, trunk = std('#8a6a48', { roughness: 0.95 }), leaf = std('#4e8a3e', { roughness: 0.8, side: THREE.DoubleSide });
    let x = 0; for (let i = 0; i < 8; i++) { x += 0.08; mesh(cyl(0.22, 0.26, h / 8 + 0.05, 8), trunk, x, i * h / 8 + h / 16, 0, g); }
    for (let k = 0; k < 8; k++) { const l = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.7), leaf); l.geometry.translate(1.6, 0, 0); l.position.set(x, h, 0); l.rotation.set(Math.PI / 2, 0, 0); l.rotateZ(k * Math.PI / 4 + r() * 0.3); l.rotateY(0.5); g.add(l); }
    return finish(g);
  },
  // leafy street tree: trunk with branches and a lumpy canopy of displaced leaf clumps in mixed greens
  tree(o = {}) {
    const g = new THREE.Group(), r = rng(o.seed || 2), s = o.size || 1;
    const bark = std('#5b4434', { roughness: 0.95 });
    mesh(cyl(0.13 * s, 0.22 * s, 2.6 * s, 8), bark, 0, 1.3 * s, 0, g);
    for (let k = 0; k < 4; k++) { const br = mesh(cyl(0.05 * s, 0.09 * s, 1.3 * s, 6), bark, 0, 2.6 * s, 0, g); br.rotation.set((r() - 0.5) * 1.2, r() * 6, (r() - 0.5) * 1.2); br.position.y = (2.3 + r() * 0.5) * s; }
    const greens = o.colors || ['#4f8a3e', '#5f9a48', '#3f7434', '#6aa552'];
    for (let k = 0; k < 13; k++) {
      const geo = mergeVertices(new THREE.IcosahedronGeometry((0.75 + r() * 0.55) * s, 3)), pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(pos, i); const n = 1 + (Math.sin(v.x * 7 + k) * Math.cos(v.y * 6 + k) * Math.sin(v.z * 8)) * 0.14 + Math.sin(v.x * 23 + v.z * 19) * 0.03; pos.setXYZ(i, v.x * n, v.y * n, v.z * n); }
      geo.computeVertexNormals();
      const a = r() * Math.PI * 2, rad = r() * 1.1 * s;
      mesh(geo, std(greens[k % greens.length], { roughness: 0.85 }), Math.cos(a) * rad, (3.2 + r() * 1.3) * s, Math.sin(a) * rad, g);
    }
    return finish(g);
  },
  pine(o = {}) { const g = new THREE.Group(), s = o.size || 1, m = std(o.color || '#2f6a45', { flatShading: true }); mesh(cyl(0.15 * s, 0.22 * s, 1.4 * s, 6), std('#4d3527'), 0, 0.7 * s, 0, g); for (let k = 0; k < 3; k++) mesh(new THREE.ConeGeometry((1.6 - k * 0.4) * s, 2.2 * s, 8), m, 0, (1.8 + k * 1.2) * s, 0, g); return finish(g); },
  cypress(o = {}) { const g = new THREE.Group(), s = o.size || 1; mesh(cyl(0.12, 0.16, 1, 6), std('#4d3527'), 0, 0.5, 0, g); const c = mesh(new THREE.SphereGeometry(0.9 * s, 12, 10), std('#2e5a35', { flatShading: true }), 0, 3.6 * s, 0, g); c.scale.set(1, 3.4, 1); return finish(g); },
  rock(o = {}) { const g = new THREE.Group(), s = o.size || 1; const m = mesh(new THREE.DodecahedronGeometry(s, 0), std(o.color || '#8d877d', { flatShading: true }), 0, s * 0.5, 0, g); m.scale.set(1.3, 0.8, 1); m.rotation.set(0.3, 0.7, 0.1); return finish(g); },
  haystack(o = {}) { const g = new THREE.Group(); const h = mesh(new THREE.SphereGeometry(1.4, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), std('#e2c25e', { roughness: 1 }), 0, 0, 0, g); h.scale.y = 1.3; return finish(g); },
  fence(o = {}) { const g = new THREE.Group(), L = o.length || 8, m = std(o.color || '#8a6a48'); for (let x = -L / 2; x <= L / 2; x += 2) mesh(new THREE.BoxGeometry(0.15, 1.2, 0.15), m, x, 0.6, 0, g); for (const y of [0.45, 0.95]) mesh(new THREE.BoxGeometry(L, 0.1, 0.08), m, 0, y, 0, g); return finish(g); },
  hedge(o = {}) { const g = new THREE.Group(), L = o.length || 20, r = rng(o.seed || 5), m = std('#4c7d3a', { roughness: 0.95, flatShading: true }); mesh(RB(L, 2.0, 1.8, 0.6), m, 0, 1.0, 0, g); for (let x = -L / 2; x < L / 2; x += 1.6) mesh(new THREE.IcosahedronGeometry(0.9 + r() * 0.5, 0), m, x, 1.8 + r() * 0.5, (r() - 0.5) * 0.6, g); return finish(g); },
  // building with style facade: o.w, o.d, o.h, o.style, o.roof ('flat'|'gable'|'thatch'|'tile'|'cone')
  house(o = {}) {
    const g = new THREE.Group(), w = o.w || 8, d = o.d || 6, floors = Math.max(1, Math.round((o.h || 5) / 3.5)), h = floors * 3.5;
    const fx = facade(o.style || 'plaster', Math.max(1, Math.round(w / 3)), floors, o.seed || 1), fz = facade(o.style || 'plaster', Math.max(1, Math.round(d / 3)), floors, (o.seed || 1) + 1);
    const mz = std('#fff', { map: fx, bumpMap: fx, bumpScale: o.bump ?? 2.5, roughness: 0.85 }), mx = std('#fff', { map: fz, bumpMap: fz, bumpScale: o.bump ?? 2.5, roughness: 0.85 }), roofC = o.roofColor || { tile: '#b5553a', thatch: '#c7a55a', gable: '#6b4a3a', flat: '#a39d94', cone: '#3f4f7a' }[o.roof || 'gable'];
    mesh(new THREE.BoxGeometry(d, h, w), [mz, mz, std(roofC), std(roofC), mx, mx], 0, h / 2, 0, g);
    if (o.style === 'plaster' && o.timber !== false) { const beam = std('#5a3b26'); for (let k = 0; k <= Math.round(d / 2.5); k++) for (const z of [w / 2 + 0.02, -w / 2 - 0.02]) mesh(new THREE.BoxGeometry(0.18, h, 0.05), beam, -d / 2 + k * d / Math.round(d / 2.5), h / 2, z, g); for (let f = 1; f <= floors; f++) for (const z of [w / 2 + 0.02, -w / 2 - 0.02]) mesh(new THREE.BoxGeometry(d, 0.2, 0.05), beam, 0, f * 3.5 - 0.1, z, g); }
    const roof = o.roof || 'gable';
    if (roof === 'flat') mesh(new THREE.BoxGeometry(d + 0.3, 0.4, w + 0.3), std(roofC), 0, h + 0.2, 0, g);
    else if (roof === 'cone') { const c = mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.62, Math.max(w, d) * 0.9, 16), std(roofC), 0, h + Math.max(w, d) * 0.45, 0, g); }
    else { const rh = roof === 'thatch' ? w * 0.55 : w * 0.38; mesh(gableGeo(w + 0.9, rh, d + 0.8), std(roofC, { roughness: roof === 'thatch' ? 1 : 0.8, flatShading: true }), 0, h, 0, g); }
    if (o.door !== false) mesh(new THREE.BoxGeometry(0.1, 2.2, 1.2), std('#4a3324'), d / 2 + 0.04, 1.1, 0, g);
    // striped shop awnings over the ground floor
    const SA = STYLES[o.style || 'plaster'];
    if (SA && SA.store && o.awning !== false && floors > 1) {
      const rr = rng((o.seed || 1) * 13), cols2 = [['#c8303c', '#f4ede0'], ['#2f7d4a', '#f4ede0'], ['#2b4f9e', '#f4ede0'], ['#e0a02c', '#3a2a1e']][Math.floor(rr() * 4)];
      const stripe = canvasTex(256, 32, (c) => { for (let i = 0; i < 16; i++) { c.fillStyle = cols2[i % 2]; c.fillRect(i * 16, 0, 16, 32); } }); stripe.wrapS = THREE.RepeatWrapping;
      for (const [fx0, fz0, span, ax] of [[d / 2, 0, w, 'x'], [0, w / 2, d, 'z']]) {
        if (rr() < 0.35) continue;
        const t2 = stripe.clone(); t2.needsUpdate = true; t2.repeat.set(span / 2.2, 1);
        const aw = mesh(new THREE.BoxGeometry(ax === 'x' ? 1.3 : span * 0.92, 0.05, ax === 'x' ? span * 0.92 : 1.3), std('#fff', { map: t2, roughness: 0.8 }), ax === 'x' ? fx0 + 0.6 : 0, 2.95, ax === 'x' ? 0 : fz0 + 0.6, g);
        if (ax === 'x') aw.rotation.z = -0.35; else aw.rotation.x = 0.35;
        const val = mesh(new THREE.BoxGeometry(ax === 'x' ? 0.04 : span * 0.92, 0.28, ax === 'x' ? span * 0.92 : 0.04), std('#fff', { map: t2 }), ax === 'x' ? fx0 + 1.22 : 0, 2.62, ax === 'x' ? 0 : fz0 + 1.22, g);
      }
    }
    // real window sills + lintels so the facade catches light and casts small shadows
    const S = STYLES[o.style || 'plaster'];
    if (S && !S.small && !S.glass && o.sills !== false) {
      const Htex = floors * 80 + 26, faces = [[d / 2, 0, w, 'x'], [-d / 2, 0, w, 'x'], [0, w / 2, d, 'z'], [0, -w / 2, d, 'z']];
      const cnt = faces.reduce((a, f) => a + Math.max(1, Math.round(f[2] / 3)) * floors * 2, 0);
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std(S.trim, { roughness: 0.6 }), cnt); let k = 0; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
      for (const [fx0, fz0, span, ax] of faces) {
        const cols = Math.max(1, Math.round(span / 3)), cw = span / cols, out = 0.1;
        for (let f = 0; f < floors; f++) {
          if (f === floors - 1 && S.store) continue;
          for (const [py, hh] of [[26 + f * 80 + 66, 0.13], [26 + f * 80 + 10, 0.09]]) {
            const y = h * (1 - py / Htex);
            for (let c = 0; c < cols; c++) {
              const along = -span / 2 + (c + 0.5) * cw;
              if (ax === 'x') { v.set(fx0 + Math.sign(fx0) * out, y, along); sc.set(0.22, hh, cw * 0.72); }
              else { v.set(along, y, fz0 + Math.sign(fz0) * out); sc.set(cw * 0.72, hh, 0.22); }
              m4.compose(v, q, sc); im.setMatrixAt(k++, m4);
            }
          }
        }
      }
      im.count = k; im.castShadow = true; im.receiveShadow = true; g.add(im);
      if (o.interiors !== false) {
        let n = 0; for (const [, , span] of faces) n += Math.max(1, Math.round(span / 3)) * floors;
        const wm = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), windowMaterial(), n); const seeds = new Float32Array(n); let j = 0; const rr = rng((o.seed || 1) * 77);
        const qq = new THREE.Quaternion(), e3 = new THREE.Euler();
        for (const [fx0, fz0, span, ax] of faces) {
          const cols = Math.max(1, Math.round(span / 3)), cw = span / cols;
          e3.set(0, ax === 'x' ? Math.sign(fx0) * Math.PI / 2 : (fz0 > 0 ? 0 : Math.PI), 0); qq.setFromEuler(e3);
          for (let f = 0; f < floors; f++) {
            if (f === floors - 1 && S.store) continue;
            const y = h * (1 - (26 + f * 80 + 39) / Htex), wh = 50 * h / Htex;
            for (let c = 0; c < cols; c++) {
              const along = -span / 2 + (c + 0.5) * cw;
              if (ax === 'x') v.set(fx0 + Math.sign(fx0) * 0.012, y, along); else v.set(along, y, fz0 + Math.sign(fz0) * 0.012);
              m4.compose(v, qq, sc.set(cw * 34 / 64, wh, 1)); wm.setMatrixAt(j, m4); seeds[j] = rr() * 1000; j++;
            }
          }
        }
        wm.count = j; wm.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1)); wm.receiveShadow = false; wm.castShadow = false; g.add(wm);
      }
      // fire escape on some brick buildings
      if (S.brick && (o.fireEscape ?? (rng((o.seed || 1) * 5)() < 0.4)) && floors >= 3) {
        const iron = std('#2c2a2e', { metalness: 0.6, roughness: 0.5 }), cols = Math.max(1, Math.round(w / 3)), cw = w / cols, span = Math.min(w * 0.6, cw * 2.2);
        for (let f = 0; f < floors - 1; f++) {
          const y = h * (1 - (26 + f * 80 + 70) / Htex);
          mesh(new THREE.BoxGeometry(1.1, 0.06, span), iron, d / 2 + 0.6, y, 0, g);
          mesh(new THREE.BoxGeometry(0.05, 0.05, span), iron, d / 2 + 1.13, y + 0.95, 0, g);
          for (let k2 = 0; k2 <= 6; k2++) mesh(new THREE.BoxGeometry(0.03, 0.95, 0.03), iron, d / 2 + 1.13, y + 0.47, -span / 2 + k2 * span / 6, g);
          if (f < floors - 2) { const st = mesh(new THREE.BoxGeometry(0.5, 0.05, Math.hypot(3.5, span * 0.6)), iron, d / 2 + 0.6, y - 1.75, 0, g); st.rotation.x = Math.atan2(3.5, span * 0.6); }
        }
      }
    }
    return finish(g);
  },
  // castle tower / wall. o.h, o.r, o.roof (cone colour or false)
  tower(o = {}) {
    const g = new THREE.Group(), h = o.h || 16, R = o.r || 3, m = std(o.color || '#b3aa9a', { roughness: 0.95 });
    mesh(new THREE.CylinderGeometry(R, R * 1.05, h, 20), m, 0, h / 2, 0, g);
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; mesh(new THREE.BoxGeometry(0.8, 0.9, 0.8), m, Math.cos(a) * R * 0.95, h + 0.45, Math.sin(a) * R * 0.95, g); }
    if (o.roof !== false) mesh(new THREE.ConeGeometry(R * 1.15, R * 2.2, 20), std(o.roof || '#3f4f7a'), 0, h + 0.9 + R * 1.1, 0, g);
    for (let k = 0; k < 3; k++) mesh(new THREE.BoxGeometry(0.2, 1.2, 0.5), std('#2a2420'), R + 0.02, h * (0.35 + k * 0.2), 0, g);
    return finish(g);
  },
  wall(o = {}) { const g = new THREE.Group(), L = o.length || 20, h = o.h || 9, m = std(o.color || '#b3aa9a', { roughness: 0.95 }); mesh(new THREE.BoxGeometry(2.4, h, L), m, 0, h / 2, 0, g); for (let z = -L / 2 + 0.5; z < L / 2; z += 1.6) mesh(new THREE.BoxGeometry(2.6, 1.0, 0.8), m, 0, h + 0.5, z, g); if (o.gate) mesh(new THREE.BoxGeometry(2.5, 5, 4), std('#3a2a1e'), 0, 2.5, 0, g); return finish(g); },
  ship(o = {}) {
    const g = new THREE.Group(), L = o.length || 14, hull = std(o.color || '#6b4a2d', { roughness: 0.8 });
    const hg = new THREE.CylinderGeometry(1.8, 1.0, L, 12, 1, false, Math.PI / 2, Math.PI); hg.rotateZ(Math.PI / 2); const h = mesh(hg, hull, 0, 1.8, 0, g); h.scale.set(1, 1.2, 1.5);
    mesh(new THREE.BoxGeometry(L * 0.9, 0.2, 2.6), std('#9a7350'), 0, 1.85, 0, g);
    mesh(cyl(0.15, 0.18, 10, 8), std('#5a3b26'), 0, 6.8, 0, g);
    const sail = mesh(new THREE.PlaneGeometry(0.1, 1), std(o.sail || '#efe5cf', { side: THREE.DoubleSide }), 0, 7, 0, g); sail.geometry = new THREE.BoxGeometry(0.08, 6, 7); sail.material = std(o.sail || '#efe5cf');
    if (o.oars) for (let k = 0; k < 8; k++) for (const s of [1, -1]) { const oar = mesh(new THREE.BoxGeometry(0.1, 0.1, 3), std('#8a6a48'), -L / 2 + 2 + k * (L - 4) / 7, 1.6, s * 2.6, g); oar.rotation.x = s * 0.4; }
    return finish(g);
  },
  well(o = {}) { const g = new THREE.Group(), m = std('#9a9080'); mesh(new THREE.CylinderGeometry(1.1, 1.2, 1.0, 16, 1, true), m, 0, 0.5, 0, g); for (const z of [1, -1]) mesh(new THREE.BoxGeometry(0.15, 2.4, 0.15), std('#5a3b26'), 0, 1.2, z, g); const r = new THREE.CylinderGeometry(0.01, 1.4, 0.9, 4); r.rotateY(Math.PI / 4); mesh(r, std('#7a4a30'), 0, 2.7, 0, g); return finish(g); },
  stall(o = {}) { const g = new THREE.Group(); mesh(new THREE.BoxGeometry(2.4, 1.0, 1.2), std('#8a6a48'), 0, 0.5, 0, g); const stripe = canvasTex(128, 64, (x) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f4ecd8' : (o.color || '#c8303c'); x.fillRect(i * 16, 0, 16, 64); } }); const a = mesh(new THREE.BoxGeometry(2.8, 0.08, 1.6), std('#fff', { map: stripe }), 0, 2.4, 0, g); a.rotation.z = 0.15; for (const x of [-1.2, 1.2]) for (const z of [-0.5, 0.5]) mesh(new THREE.BoxGeometry(0.08, 2.4, 0.08), std('#5a3b26'), x, 1.2, z, g); for (let k = 0; k < 5; k++) mesh(new THREE.SphereGeometry(0.15, 8, 6), std(['#e0533a', '#f2b632', '#7bb04a'][k % 3]), -0.8 + k * 0.4, 1.12, 0, g); return finish(g); },
  campfire(o = {}) { const g = new THREE.Group(); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; mesh(new THREE.DodecahedronGeometry(0.25, 0), std('#777'), Math.cos(a) * 0.8, 0.15, Math.sin(a) * 0.8, g); } for (let k = 0; k < 3; k++) { const l = mesh(cyl(0.1, 0.1, 1.4, 6), std('#5a3b26'), 0, 0.2, 0, g); l.rotation.set(Math.PI / 2, 0, k * 1.05); } return finish(g); },
  torch(o = {}) { const g = new THREE.Group(); mesh(cyl(0.06, 0.08, 2.2, 6), std('#5a3b26'), 0, 1.1, 0, g); mesh(cyl(0.14, 0.09, 0.3, 8), std('#333'), 0, 2.25, 0, g); return finish(g); },
  banner(o = {}) { const g = new THREE.Group(); mesh(cyl(0.06, 0.06, o.h || 5, 6), std('#5a3b26'), 0, (o.h || 5) / 2, 0, g); const tex = canvasTex(128, 256, (x) => { x.fillStyle = o.color || '#9c1f2e'; x.fillRect(0, 0, 128, 256); x.fillStyle = o.accent || '#e9c45a'; x.beginPath(); x.arc(64, 100, 30, 0, 7); x.fill(); x.fillStyle = 'rgba(0,0,0,0)'; }); const b = mesh(new THREE.PlaneGeometry(1.2, 2.4), std('#fff', { map: tex, side: THREE.DoubleSide }), 0.65, (o.h || 5) - 1.3, 0, g); b.rotation.y = Math.PI / 2; return finish(g); },
  flag(o = {}) { const g = new THREE.Group(); mesh(cyl(0.05, 0.05, o.h || 6, 6), std('#ddd', { metalness: 0.7 }), 0, (o.h || 6) / 2, 0, g); const tex = canvasTex(180, 110, (x) => { const cs = o.colors || ['#2b5aa8', '#ffffff', '#c8303c']; cs.forEach((c, i) => { x.fillStyle = c; x.fillRect(i * 180 / cs.length, 0, 180 / cs.length + 1, 110); }); }); const f = mesh(new THREE.PlaneGeometry(1.8, 1.1), std('#fff', { map: tex, side: THREE.DoubleSide }), 0, (o.h || 6) - 0.6, 0.95, g); f.rotation.y = Math.PI / 2; return finish(g); },
  // text sign on two legs. o.text: ["LINE1","LINE2"]
  sign(o = {}) { const g = new THREE.Group(), w = o.w || 2.6, h = o.h || 1.3; const b = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textTex(o.text || ['SIGN'], { w: 768, h: Math.round(768 * h / w), bg: o.bg || '#f4f1e8', fg: o.fg || '#1b1b22', size: o.fontSize || 110, border: o.border || '#c8303c' }), toneMapped: false, side: THREE.DoubleSide }), 0, (o.height || 1.4) + h / 2, 0, g); b.rotation.y = Math.PI / 2; for (const z of [-w / 2 + 0.2, w / 2 - 0.2]) mesh(new THREE.BoxGeometry(0.08, (o.height || 1.4) + 0.2, 0.08), std('#30333a'), 0, ((o.height || 1.4) + 0.2) / 2, z, g); return finish(g); },
  // big wall sign / billboard plane, faces +x
  board(o = {}) { const g = new THREE.Group(), w = o.w || 6, h = o.h || 2; const b = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textTex(o.text || ['TEXT'], { w: 1400, h: Math.round(1400 * h / w), bg: o.bg || '#1c8a55', fg: o.fg || '#ffffff', size: o.fontSize || 120, border: o.border || null }), toneMapped: false }), 0, 0, 0, g); b.rotation.y = Math.PI / 2; return g; },
  table(o = {}) { const g = new THREE.Group(), m = std(o.color || '#7a5432'); mesh(new THREE.BoxGeometry(o.w || 2.2, 0.1, o.d || 1.2), m, 0, 1.0, 0, g); for (const x of [-(o.w || 2.2) / 2 + 0.1, (o.w || 2.2) / 2 - 0.1]) for (const z of [-(o.d || 1.2) / 2 + 0.1, (o.d || 1.2) / 2 - 0.1]) mesh(new THREE.BoxGeometry(0.1, 1.0, 0.1), m, x, 0.5, z, g); if (o.map) { const mp = mesh(new THREE.PlaneGeometry((o.w || 2.2) * 0.9, (o.d || 1.2) * 0.85), std('#d9c9a0'), 0, 1.06, 0, g); mp.rotation.x = -Math.PI / 2; } return finish(g); },
  chair(o = {}) { const g = new THREE.Group(), m = std(o.color || '#6b4a2d'); mesh(new THREE.BoxGeometry(0.6, 0.08, 0.6), m, 0, 0.6, 0, g); mesh(new THREE.BoxGeometry(0.08, 0.8, 0.6), m, -0.26, 1.0, 0, g); for (const x of [-0.26, 0.26]) for (const z of [-0.26, 0.26]) mesh(new THREE.BoxGeometry(0.06, 0.6, 0.06), m, x, 0.3, z, g); return finish(g); },
  throne(o = {}) { const g = new THREE.Group(), gold = std('#d9a93a', { metalness: 0.8, roughness: 0.3 }), red = std(o.color || '#9c1f2e'); mesh(new THREE.BoxGeometry(1.6, 0.9, 1.6), gold, 0, 0.45, 0, g); mesh(new THREE.BoxGeometry(1.3, 0.2, 1.3), red, 0.05, 1.0, 0, g); mesh(new THREE.BoxGeometry(0.3, 3.2, 1.6), gold, -0.7, 1.6, 0, g); mesh(new THREE.BoxGeometry(0.1, 2.4, 1.2), red, -0.52, 1.9, 0, g); for (const z of [0.75, -0.75]) mesh(new THREE.BoxGeometry(1.4, 0.5, 0.15), gold, 0, 1.3, z, g); mesh(new THREE.SphereGeometry(0.2, 12, 8), gold, -0.7, 3.35, 0, g); return finish(g); },
  desk(o = {}) { const g = PROPS.table({ w: 2.4, d: 1.2, color: o.color || '#5a3b26' }); mesh(new THREE.BoxGeometry(0.5, 0.35, 0.4), std('#dedad2'), 0.2, 1.23, 0.3, g); mesh(cyl(0.05, 0.12, 0.6, 8), std('#2a2a2a'), -0.7, 1.35, -0.4, g); return g; },
  bookshelf(o = {}) { const g = new THREE.Group(), m = std('#5a3b26'), r = rng(o.seed || 3); mesh(new THREE.BoxGeometry(0.5, 3.2, 2.4), m, 0, 1.6, 0, g); for (let s = 0; s < 5; s++) for (let k = 0; k < 9; k++) mesh(new THREE.BoxGeometry(0.4, 0.45 + r() * 0.1, 0.18), std(['#8e2b2b', '#2b4f8e', '#c9a24a', '#3d6b3d', '#6b3d6b'][Math.floor(r() * 5)]), 0.08, 0.35 + s * 0.62, -1.0 + k * 0.24, g); return finish(g); },
  lamp(o = {}) { const g = new THREE.Group(); mesh(cyl(0.1, 0.14, o.h || 6, 8), std('#2e3138', { metalness: 0.5 }), 0, (o.h || 6) / 2, 0, g); mesh(new THREE.SphereGeometry(0.35, 12, 8), std('#fff3c4', { emissive: '#ffd77a', emissiveIntensity: o.on ? 2.5 : 0.3 }), 0, (o.h || 6) + 0.2, 0, g); if (o.on) { const l = new THREE.PointLight('#ffcf7a', o.power ?? 30, 16, 1.4); l.position.y = (o.h || 6); g.add(l); g.add(lightPool(o.pool ?? 3.4)); } return finish(g); },
  crater(o = {}) { const g = new THREE.Group(), s = o.size || 3; const t = new THREE.Mesh(new THREE.TorusGeometry(s, s * 0.3, 8, 20), std('#5e4b39', { roughness: 1 })); t.rotation.x = Math.PI / 2; t.scale.z = 0.35; g.add(t); const d = new THREE.Mesh(new THREE.CircleGeometry(s, 20), std('#3e3229', { roughness: 1 })); d.rotation.x = -Math.PI / 2; d.position.y = 0.03; g.add(d); return finish(g); },
  ruin(o = {}) { const g = new THREE.Group(), r = rng(o.seed || 8), m = std(o.color || '#a89c8a', { roughness: 1, flatShading: true }); mesh(new THREE.BoxGeometry(0.6, 5, 8), m, 0, 2.5, 0, g); mesh(new THREE.BoxGeometry(6, 3, 0.6), m, -3, 1.5, -4, g); for (let k = 0; k < 10; k++) mesh(new THREE.BoxGeometry(0.4 + r(), 0.3 + r() * 0.5, 0.4 + r()), m, (r() - 0.5) * 6, 0.2, (r() - 0.5) * 7, g); return finish(g); },

  office_chair(o = {}) {
    const g = new THREE.Group(), red = std(o.color || '#b8282c', { roughness: 0.55 }), dark = std('#26262b', { metalness: 0.5, roughness: 0.4 });
    mesh(RB(0.75, 0.16, 0.75, 0.06), red, 0, 0.55, 0, g);
    const back = mesh(RB(0.14, 1.05, 0.72, 0.06), red, -0.36, 1.15, 0, g); back.rotation.z = -0.12;
    for (let k = 0; k < 5; k++) mesh(new THREE.BoxGeometry(0.02, 0.9, 0.04), std('#8e1c22'), -0.28, 1.15, -0.28 + k * 0.14, g).rotation.z = -0.12;
    mesh(cyl(0.05, 0.05, 0.45, 10), dark, 0, 0.3, 0, g);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; const l = mesh(new THREE.BoxGeometry(0.42, 0.05, 0.06), dark, Math.cos(a) * 0.2, 0.06, Math.sin(a) * 0.2, g); l.rotation.y = -a; mesh(new THREE.SphereGeometry(0.05, 8, 6), dark, Math.cos(a) * 0.4, 0.04, Math.sin(a) * 0.4, g); }
    for (const z of [0.38, -0.38]) mesh(RB(0.5, 0.06, 0.08, 0.02), dark, 0, 0.82, z, g);
    return finish(g);
  },
  cabinet(o = {}) { const g = new THREE.Group(), m = std(o.color || '#8a8f96', { metalness: 0.3, roughness: 0.5 }); mesh(RB(0.6, 1.3, 0.5, 0.03), m, 0, 0.65, 0, g); for (let k = 0; k < 3; k++) mesh(new THREE.BoxGeometry(0.02, 0.05, 0.2), std('#ddd', { metalness: 0.8 }), 0.31, 0.3 + k * 0.4, 0, g); return finish(g); },
  mug(o = {}) { const g = new THREE.Group(); mesh(cyl(0.06, 0.055, 0.12, 14), std(o.color || '#f4f1e8'), 0, 0.06, 0, g); const h = mesh(new THREE.TorusGeometry(0.035, 0.01, 6, 12), std(o.color || '#f4f1e8'), 0.065, 0.06, 0, g); return finish(g); },
  desk_lamp(o = {}) { const g = new THREE.Group(), m = std(o.color || '#2f6a45', { metalness: 0.4, roughness: 0.4 }); mesh(cyl(0.12, 0.14, 0.04, 16), m, 0, 0.02, 0, g); const a = mesh(cyl(0.02, 0.02, 0.45, 8), m, 0.05, 0.24, 0, g); a.rotation.z = -0.3; const sh = mesh(new THREE.ConeGeometry(0.13, 0.18, 16, 1, true), std(o.color || '#2f6a45', { side: THREE.DoubleSide }), 0.15, 0.45, 0, g); sh.rotation.z = 0.9; if (o.on !== false) { const l = new THREE.PointLight('#ffd28a', 2.5, 4, 1.5); l.position.set(0.2, 0.38, 0); g.add(l); mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff2c4' }), 0.19, 0.4, 0, g); } return finish(g); },
  pot_plant(o = {}) {   // a rimmed clay pot, soil and broad bent leaves
    const g = new THREE.Group(), r = rng(o.seed || 7), clay = new THREE.MeshPhysicalMaterial({ color: o.color || '#c4673f', roughness: 0.55, clearcoat: 0.25 });
    mesh(new THREE.LatheGeometry([[0, 0], [0.16, 0], [0.19, 0.03], [0.24, 0.34], [0.28, 0.35], [0.28, 0.43], [0.235, 0.43], [0.22, 0.38], [0, 0.38]].map((q) => new THREE.Vector2(...q)), 40), clay, 0, 0, 0, g);
    mesh(new THREE.CircleGeometry(0.225, 32).rotateX(-Math.PI / 2), std('#4a3123', { roughness: 1 }), 0, 0.392, 0, g);
    const blade = new THREE.Shape(); blade.moveTo(0, 0); blade.bezierCurveTo(0.14, 0.1, 0.15, 0.34, 0, 0.56); blade.bezierCurveTo(-0.15, 0.34, -0.14, 0.1, 0, 0);
    const greens = ['#2f8a3c', '#3fa047', '#57b354'].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.45, clearcoat: 0.3, side: THREE.DoubleSide }));
    for (let k = 0; k < 16; k++) {
      const geo = new THREE.ShapeGeometry(blade, 14), p = geo.attributes.position, bend = 0.35 + r() * 0.5;
      for (let n = 0; n < p.count; n++) { const x = p.getX(n), y = p.getY(n), t = y / 0.56; p.setXYZ(n, x, y * (1 - 0.18 * bend * t), bend * t * t * 0.3 - Math.abs(x) * 0.35); }
      geo.computeVertexNormals();
      const l = mesh(geo, greens[k % 3], 0, 0.4 + (k % 4) * 0.05, 0, g);
      l.rotation.order = 'YXZ'; l.rotation.set(0.15 + r() * 0.45 + (k < 5 ? -0.15 : 0), k * 2.39996, 0); l.scale.setScalar(0.75 + r() * 0.45);
    }
    return finish(g);
  },
  papers(o = {}) { const g = new THREE.Group(); for (let k = 0; k < 4; k++) { const p = mesh(new THREE.BoxGeometry(0.3, 0.005, 0.4), std('#f6f3ea'), (k % 2) * 0.05, 0.003 + k * 0.006, k * 0.03, g); p.rotation.y = k * 0.2; } return finish(g); },
  bicycle(o = {}) {
    const g = new THREE.Group(), fr = new THREE.MeshPhysicalMaterial({ color: o.color || '#c8303c', metalness: 0.35, roughness: 0.25, clearcoat: 1 });
    const tire = std('#1d1d22', { roughness: 0.9 }), chrome = std('#d5dbe2', { metalness: 0.9, roughness: 0.25 }), leather = std('#6a4028', { roughness: 0.55 });
    const bar = (a, b, m = fr, w = 0.022) => { const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va), t = mesh(cyl(w, w, d.length(), 10), m, 0, 0, 0, g); t.position.copy(va).addScaledVector(d, 0.5); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); return t; };
    for (const x of [-0.55, 0.55]) {
      mesh(new THREE.TorusGeometry(0.34, 0.034, 14, 56), tire, x, 0.374, 0, g); mesh(new THREE.TorusGeometry(0.3, 0.014, 10, 56), chrome, x, 0.374, 0, g);
      mesh(cyl(0.035, 0.035, 0.1, 16), chrome, x, 0.374, 0, g).rotation.x = Math.PI / 2;
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; bar([x, 0.374, k % 2 ? 0.03 : -0.03], [x + Math.cos(a) * 0.3, 0.374 + Math.sin(a) * 0.3, 0], chrome, 0.004); }
      mesh(new THREE.TorusGeometry(0.4, 0.022, 8, 40, Math.PI * (x < 0 ? 0.75 : 0.55)), fr, x, 0.374, 0, g).rotation.z = Math.PI * (x < 0 ? 0.2 : 0.3);
    }
    const bb = [-0.04, 0.34, 0], seat = [-0.18, 0.82, 0], neck = [0.4, 0.83, 0], low = [0.44, 0.68, 0];
    bar([-0.55, 0.374, 0], bb); bar(bb, seat); bar(seat, neck); bar(bb, low); bar([-0.55, 0.374, 0], seat); bar(low, neck, fr, 0.032);
    for (const z of [-0.05, 0.05]) bar([0.55, 0.374, z], [low[0], low[1], z * 0.6], chrome, 0.016);
    bar(seat, [-0.21, 0.92, 0], chrome, 0.016);
    const sad = mesh(RB(0.27, 0.06, 0.13, 0.03), leather, -0.2, 0.94, 0, g); sad.rotation.z = 0.05;
    bar(neck, [0.37, 0.99, 0], chrome, 0.016);
    for (const s of [-1, 1]) {
      const h = new THREE.CatmullRomCurve3([[0.37, 0.99, 0], [0.4, 1.0, s * 0.14], [0.32, 0.99, s * 0.25], [0.22, 0.97, s * 0.27]].map((q) => new THREE.Vector3(...q)));
      mesh(new THREE.TubeGeometry(h, 16, 0.015, 8), chrome, 0, 0, 0, g); bar([0.27, 0.98, s * 0.262], [0.19, 0.965, s * 0.273], leather, 0.025);
    }
    mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 32), chrome, bb[0], bb[1], 0.06, g); mesh(cyl(0.03, 0.03, 0.18, 12), chrome, bb[0], bb[1], 0, g).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { bar([bb[0], bb[1], s * 0.09], [bb[0] + s * 0.11, bb[1] - s * 0.08, s * 0.09], chrome, 0.013); mesh(RB(0.11, 0.035, 0.08, 0.012), tire, bb[0] + s * 0.11, bb[1] - s * 0.08, s * 0.14, g); }
    bar([bb[0], bb[1] + 0.11, 0.06], [-0.55, 0.42, 0.06], tire, 0.007); bar([bb[0], bb[1] - 0.11, 0.06], [-0.55, 0.33, 0.06], tire, 0.007);
    return finish(g);
  },
  news_van(o = {}) {
    const g = new THREE.Group(), body = std(o.color || '#f4f4f2', { roughness: 0.4, metalness: 0.2 }), dark = std('#1d1d22');
    mesh(RB(5.2, 2.2, 2.1, 0.2), body, 0, 1.45, 0, g); mesh(RB(1.2, 1.0, 2.0, 0.15), std('#24303a', { metalness: 0.5, roughness: 0.2 }), 2.15, 1.9, 0, g);
    const wg = cyl(0.42, 0.42, 0.3, 16); wg.rotateX(Math.PI / 2); for (const [x, z] of [[1.7, 1.0], [1.7, -1.0], [-1.7, 1.0], [-1.7, -1.0]]) mesh(wg, dark, x, 0.42, z, g);
    const logo = textTex([o.text || 'CH 6 NEWS'], { w: 1024, h: 256, bg: '#f4f4f2', fg: '#2b5aa8', size: 150 });
    for (const z of [1.06, -1.06]) { const p = mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: logo, toneMapped: false }), -0.4, 1.6, z, g); if (z < 0) p.rotation.y = Math.PI; }
    mesh(cyl(0.05, 0.05, 1.6, 8), std('#bbb', { metalness: 0.8 }), -1.2, 3.3, 0, g); mesh(new THREE.CylinderGeometry(0.6, 0.1, 0.25, 20), std('#e8e8e8'), -1.2, 4.1, 0, g).rotation.z = 0.6;
    return finish(g);
  },
  traffic_light(o = {}) { const g = new THREE.Group(), poleMat = std('#2e3138', { metalness: 0.5, roughness: 0.5 }); mesh(cyl(0.1, 0.12, 4, 10), poleMat, 0, 2, 0, g); const box = mesh(RB(0.45, 1.3, 0.45, 0.06), std('#22252c'), 0, 4.4, 0, g); const on = o.on || 'red'; [['red', '#ff3b30', 0.42], ['yellow', '#ffb020', 0], ['green', '#2ee06a', -0.42]].forEach(([n, c, y]) => { const l = mesh(new THREE.CircleGeometry(0.14, 16), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: n === on ? 3 : 0.1 }), 0.24, 4.4 + y, 0, g); l.rotation.y = Math.PI / 2; }); return finish(g); },
  model(o = {}) { return modelInstance(o.src, o) || new THREE.Group(); },

  hydrant(o = {}) { const g = new THREE.Group(), m = std(o.color || '#c22a2a', { roughness: 0.5, metalness: 0.2 }); mesh(cyl(0.16, 0.19, 0.6, 14), m, 0, 0.3, 0, g); mesh(new THREE.SphereGeometry(0.17, 14, 8, 0, 6.3, 0, 1.6), m, 0, 0.6, 0, g); mesh(cyl(0.05, 0.05, 0.1, 8), m, 0, 0.78, 0, g); for (const z of [-1, 1]) { const n = mesh(cyl(0.06, 0.06, 0.14, 10), m, 0, 0.42, z * 0.2, g); n.rotation.x = Math.PI / 2; } mesh(cyl(0.22, 0.22, 0.06, 14), m, 0, 0.03, 0, g); return finish(g); },
  trash_can(o = {}) { const g = new THREE.Group(), m = std(o.color || '#2f4a3a', { roughness: 0.6, metalness: 0.3 }); const b = mesh(cyl(0.3, 0.27, 0.95, 16, 1), m, 0, 0.48, 0, g); mesh(cyl(0.33, 0.33, 0.08, 16), m, 0, 0.98, 0, g); for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; mesh(new THREE.BoxGeometry(0.02, 0.85, 0.05), std('#243a2e'), Math.cos(a) * 0.3, 0.48, Math.sin(a) * 0.3, g).rotation.y = -a; } return finish(g); },
  bench(o = {}) { const g = new THREE.Group(), wood = std(o.color || '#8a5a32', { roughness: 0.8 }), iron = std('#2c2a2e', { metalness: 0.6, roughness: 0.4 }); for (let k = 0; k < 3; k++) mesh(new THREE.BoxGeometry(0.12, 0.04, 1.8), wood, -0.18 + k * 0.15, 0.45, 0, g); for (let k = 0; k < 2; k++) { const b = mesh(new THREE.BoxGeometry(0.04, 0.12, 1.8), wood, -0.33, 0.62 + k * 0.15, 0, g); b.rotation.z = 0.2; } for (const z of [-0.75, 0.75]) { mesh(new THREE.BoxGeometry(0.5, 0.05, 0.05), iron, -0.05, 0.42, z, g); mesh(new THREE.BoxGeometry(0.05, 0.45, 0.05), iron, 0.15, 0.22, z, g); mesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), iron, -0.3, 0.42, z, g).rotation.z = 0.15; } return finish(g); },
  bollard(o = {}) { const g = new THREE.Group(); mesh(cyl(0.09, 0.1, 0.9, 12), std(o.color || '#2c2a2e', { metalness: 0.5, roughness: 0.4 }), 0, 0.45, 0, g); mesh(new THREE.SphereGeometry(0.1, 12, 8), std(o.color || '#2c2a2e', { metalness: 0.5 }), 0, 0.9, 0, g); return finish(g); },
  news_box(o = {}) { const g = new THREE.Group(), m = std(o.color || '#2b5aa8', { roughness: 0.5 }); mesh(RB(0.5, 0.75, 0.45, 0.04), m, 0, 0.75, 0, g); mesh(new THREE.BoxGeometry(0.02, 0.25, 0.35), std('#c9d6e3', { roughness: 0.1 }), 0.26, 0.88, 0, g); for (const z of [-0.18, 0.18]) mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), std('#333'), 0, 0.2, z, g); return finish(g); },
  street_sign(o = {}) { const g = new THREE.Group(), pole = std('#2e3138', { metalness: 0.5 }); mesh(cyl(0.04, 0.05, 3.2, 8), pole, 0, 1.6, 0, g); const t = textTex([o.text || 'MAIN ST'], { w: 512, h: 112, bg: '#1d6b3a', fg: '#ffffff', size: 70, border: '#ffffff' }); const p1 = mesh(new THREE.BoxGeometry(0.02, 0.22, 1.0), std('#fff', { map: t }), 0, 3.05, 0, g); const p2 = mesh(new THREE.BoxGeometry(1.0, 0.22, 0.02), std('#fff', { map: textTex([o.text2 || '5TH AVE'], { w: 512, h: 112, bg: '#1d6b3a', fg: '#ffffff', size: 70, border: '#ffffff' }) }), 0, 2.8, 0, g); return finish(g); },
  power_pole(o = {}) { const g = new THREE.Group(), wood = std('#6b5240', { roughness: 0.95 }); mesh(cyl(0.12, 0.16, 9, 8), wood, 0, 4.5, 0, g); mesh(new THREE.BoxGeometry(2.2, 0.14, 0.14), wood, 0, 8.3, 0, g); for (const x of [-0.9, -0.3, 0.3, 0.9]) mesh(cyl(0.05, 0.05, 0.18, 8), std('#cfd8dc', { roughness: 0.3 }), x, 8.45, 0, g); mesh(cyl(0.22, 0.22, 0.55, 12), std('#8a9096', { metalness: 0.5 }), 0.25, 7.3, 0, g); return finish(g); },
  manhole(o = {}) { const g = new THREE.Group(); const t = canvasTex(128, 128, (c) => { c.fillStyle = '#3a3a3e'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = '#55555a'; c.lineWidth = 4; for (let r = 18; r < 60; r += 12) { c.beginPath(); c.arc(64, 64, r, 0, 7); c.stroke(); } for (let k = 0; k < 8; k++) { c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + Math.cos(k * 0.785) * 60, 64 + Math.sin(k * 0.785) * 60); c.stroke(); } }); const m = mesh(new THREE.CircleGeometry(0.42, 24), std('#fff', { map: t, metalness: 0.6, roughness: 0.4, transparent: true, alphaTest: 0.5 }), 0, 0.025, 0, g); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return g; },
  puddle(o = {}) { const g = new THREE.Group(), r = rng(o.seed || 3), s = o.size || 1.5; const sh = new THREE.Shape(); for (let k = 0; k <= 16; k++) { const a = k / 16 * Math.PI * 2, rr = s * (0.7 + r() * 0.5); k ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.6) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.6); } const m = mesh(new THREE.ShapeGeometry(sh), new THREE.MeshPhysicalMaterial({ color: '#2a2c30', roughness: 0.03, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6 }), 0, 0.02, 0, g); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return g; },
  awning_sign(o = {}) { const g = new THREE.Group(); const t = textTex([o.text || 'CAFE'], { w: 768, h: 160, bg: o.bg || '#2b2420', fg: o.fg || '#f2c230', size: 110 }); const b = mesh(new THREE.BoxGeometry(0.08, 0.7, o.w || 4), [std('#2b2420'), std('#2b2420'), std('#2b2420'), std('#2b2420'), std('#2b2420'), std('#2b2420')], 0, 0, 0, g); const f = mesh(new THREE.PlaneGeometry(o.w || 4, 0.7), new THREE.MeshBasicMaterial({ map: t, toneMapped: true }), 0.05, 0, 0, g); f.rotation.y = Math.PI / 2; return g; },
  cloud(o = {}) { const g = new THREE.Group(), r = rng(o.seed || 4), s = o.size || 4, m = std('#ffffff', { roughness: 1, flatShading: false }); for (let k = 0; k < 6; k++) mesh(new THREE.SphereGeometry(s * (0.5 + r() * 0.5), 14, 10), m, (r() - 0.5) * s * 2.4, r() * s * 0.4, (r() - 0.5) * s * 1.2, g); g.traverse(x => { if (x.isMesh) x.receiveShadow = true; }); return g; },
  // ---- things people act with (push_cart, count_money, load, hand_over) ----
  // cash trolley: wire cage on castors, optional load of note bundles ("load": 0..1), handle at -x
  trolley(o = {}) {
    const g = new THREE.Group(), L = o.length || 1.1, Wd = o.width || 0.65, Hh = o.height || 1.0, metal = std(o.color || '#a9adb3', { metalness: 0.7, roughness: 0.35 });
    const bar = (a, b) => { const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), m = mesh(cyl(0.018, 0.018, v.length(), 6), metal, 0, 0, 0, g); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); };
    mesh(new THREE.BoxGeometry(L, 0.04, Wd), std('#5b6068', { metalness: 0.5, roughness: 0.5 }), 0, 0.2, 0, g);
    for (const x of [-L / 2, L / 2]) for (const z of [-Wd / 2, Wd / 2]) { bar([x, 0.2, z], [x, Hh, z]); mesh(new THREE.SphereGeometry(0.06, 10, 8), std('#1d1d22'), x, 0.07, z, g); }
    for (const y of [0.6, Hh]) for (const z of [-Wd / 2, Wd / 2]) bar([-L / 2, y, z], [L / 2, y, z]);
    for (const x of [-L / 2, L / 2]) bar([x, Hh, -Wd / 2], [x, Hh, Wd / 2]);
    bar([-L / 2 - 0.15, Hh + 0.05, -Wd / 2], [-L / 2 - 0.15, Hh + 0.05, Wd / 2]);   // push handle
    const n = Math.round((o.load ?? 0.8) * 4);
    for (let k = 0; k < n; k++) for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
      mesh(new THREE.BoxGeometry(0.3, 0.14, 0.26), std(o.cash || '#6fae5e', { roughness: 0.8 }), -L / 2 + 0.2 + i * 0.35, 0.29 + k * 0.15, -Wd / 4 + j * Wd / 2, g);
      mesh(new THREE.BoxGeometry(0.06, 0.145, 0.265), std('#ece4c8'), -L / 2 + 0.2 + i * 0.35, 0.29 + k * 0.15, -Wd / 4 + j * Wd / 2, g);
    }
    return finish(g);
  },
  // a stack of note bundles (plain coloured slips with a paper band, never a real banknote design)
  money_stack(o = {}) {
    const g = new THREE.Group(), n = o.count || 12, r = rng(o.seed || 9), cols = [].concat(o.color || ['#6fae5e', '#7fbf6c']);
    for (let k = 0; k < n; k++) {
      const x = ((k % 3) - 1) * 0.32 + (r() - 0.5) * 0.03, z = ((Math.floor(k / 3) % 2) - 0.5) * 0.3, y = 0.07 + Math.floor(k / 6) * 0.13;
      const b = mesh(new THREE.BoxGeometry(0.3, 0.12, 0.15), std(cols[k % cols.length], { roughness: 0.85 }), x, y, z, g); b.rotation.y = (r() - 0.5) * 0.2;
      const band = mesh(new THREE.BoxGeometry(0.06, 0.125, 0.155), std('#ece4c8'), 0, 0, 0, b); band.position.set(0, 0, 0);
    }
    return finish(g);
  },
  // a canvas cash bag with a drawstring and a printed sign ("label", default £)
  cash_bag(o = {}) {
    const g = new THREE.Group(), s = o.size || 1, col = o.color || '#8a7656';
    const body = mesh(new THREE.SphereGeometry(0.28 * s, 18, 14), std(col, { roughness: 0.95 }), 0, 0.26 * s, 0, g); body.scale.set(1, 0.95, 0.85);
    mesh(cyl(0.07 * s, 0.13 * s, 0.14 * s, 12), std(col, { roughness: 0.95 }), 0, 0.55 * s, 0, g);
    mesh(new THREE.TorusGeometry(0.075 * s, 0.015 * s, 6, 14), std('#c9b27a'), 0, 0.6 * s, 0, g).rotation.x = Math.PI / 2;
    const lab = mesh(new THREE.PlaneGeometry(0.3 * s, 0.3 * s), new THREE.MeshBasicMaterial({ map: textTex([o.label || '£'], { w: 256, h: 256, bg: col, fg: '#f2e6b8', size: 190 }), toneMapped: false }), 0.24 * s, 0.27 * s, 0, g);
    lab.rotation.y = Math.PI / 2;
    return finish(g);
  },
  // a cardboard box, optionally taped and labelled
  box(o = {}) {
    const g = new THREE.Group(), s = o.size || 0.5, h = s * (o.tall || 0.75);
    mesh(RB(s, h, s * 0.8, 0.015), std(o.color || '#c9a26b', { roughness: 0.95 }), 0, h / 2, 0, g);
    mesh(new THREE.BoxGeometry(s * 1.005, 0.005, 0.07), std('#d8c79a', { roughness: 0.6 }), 0, h + 0.002, 0, g);
    if (o.label) { const l = mesh(new THREE.PlaneGeometry(s * 0.7, h * 0.45), new THREE.MeshBasicMaterial({ map: textTex([].concat(o.label), { w: 512, h: 330, bg: '#f4f0e4', fg: '#1d1a22', size: 120 }), toneMapped: false }), s / 2 + 0.003, h * 0.55, 0, g); l.rotation.y = Math.PI / 2; }
    return finish(g);
  },
};

// story-specific props can be added from a project's custom.js:  registerProp('name', (opts) => group)
// PROPS[type](opts): if a real downloaded model of that kind exists (manifest "kind": type), use it,
// else build the procedural prop. opts.procedural forces the built-in version.
const NO_SWAP = new Set(['tv', 'phone_screen', 'newspaper', 'counter', 'receipt', 'banknote', 'document', 'trolley', 'money_stack', 'cash_bag', 'box', 'car', 'taxi', 'model', 'cloud', 'house', 'tower', 'puddle', 'manhole', 'crater', 'sign', 'board', 'banner', 'flag', 'street_sign', 'awning_sign']);
// warm pool of light on the ground under a lamp: makes night streets readable
let _poolTex;
function lightPool(r = 3.4, color = '#ffcf7a') {
  if (!_poolTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); _poolTex = new THREE.CanvasTexture(c); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: _poolTex, color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = 2; return m;
}

export const PROPS = new Proxy(BASE_PROPS, {
  get(t, k) {
    const f = t[k]; if (typeof f !== 'function' || NO_SWAP.has(k)) return f;
    return (o = {}) => { const m = !o.procedural && pickModel(k); if (m) { m.scale.multiplyScalar(o.size || o.scale || 1); return m; } return f(o); };
  },
});
export function registerProp(name, fn) { PROPS[name] = fn; }
export function makeProp(type, opts = {}) {
  const f = PROPS[type];
  if (!f) { console.warn('unknown prop', type); return new THREE.Group(); }
  return f(opts);
}
