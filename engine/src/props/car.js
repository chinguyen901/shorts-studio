// A glossy toy-sized sedan with open windows and a full cabin, built for the chibi cast: the driver is seen from outside
// and the camera can go inside (wheel, dashboard, seats, roof lining). Front faces +x, wheels on y = 0.
// {"type": "sedan", "color", "seat", "driver": "<cast>", "driverExpr", "driverActions", "driverHeight": 1.9, "keys"}
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex } from '../core/textures.js';
import { registerProp } from './index.js';

const RB = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2));
const phys = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.45, ...o });

function gauges() {
  return canvasTex(512, 192, (c) => {
    c.fillStyle = '#14161c'; c.fillRect(0, 0, 512, 192);
    for (const [x, label, v] of [[130, 'km/h', 0.62], [382, 'FUEL', 0.3]]) {
      c.strokeStyle = '#e9eef5'; c.lineWidth = 6;
      for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.8 + i * 0.175); c.beginPath(); c.moveTo(x + Math.cos(a) * 68, 112 + Math.sin(a) * 68); c.lineTo(x + Math.cos(a) * 82, 112 + Math.sin(a) * 82); c.stroke(); }
      const a = Math.PI * (0.8 + v * 1.4);
      c.strokeStyle = '#ff5a4a'; c.lineWidth = 9; c.beginPath(); c.moveTo(x, 112); c.lineTo(x + Math.cos(a) * 66, 112 + Math.sin(a) * 66); c.stroke();
      c.fillStyle = '#e9eef5'; c.font = 'bold 26px Arial'; c.textAlign = 'center'; c.fillText(label, x, 170);
    }
  });
}

export function sedan(o = {}) {
  const g = new THREE.Group();
  const add = (geo, m, x = 0, y = 0, z = 0, parent = g) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = !m.transparent; k.receiveShadow = true; parent.add(k); return k; };
  const paint = phys(o.color || '#e8a317', { metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.3 });
  const chrome = phys('#e8edf2', { metalness: 0.85, roughness: 0.18, envMapIntensity: 1.6, emissive: '#8a929c', emissiveIntensity: 0.18 });
  const black = phys('#1a1b20', { roughness: 0.75 }), rubber = phys('#232429', { roughness: 0.92 });
  const leather = phys(o.seat || '#c9855a', { roughness: 0.5, clearcoat: 0.25 }), trim = phys('#5a3a2c', { roughness: 0.4, clearcoat: 0.4 });
  const lining = phys('#f1e4cc', { roughness: 0.95, emissive: '#f1e4cc', emissiveIntensity: 0.12, side: THREE.DoubleSide });
  const glass = phys('#cfe8ff', { roughness: 0.4, metalness: 0, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.6, specularIntensity: 0.15 });

  // side panels: one smooth profile with the two wheel arches cut out, rounded by a wide bevel
  const side = () => {
    const s = new THREE.Shape();
    s.moveTo(-2.85, 0.55);
    s.quadraticCurveTo(-3.05, 1.15, -2.8, 1.42);
    s.quadraticCurveTo(-2.3, 1.6, -1.45, 1.56);
    s.lineTo(1.35, 1.5);
    s.quadraticCurveTo(2.55, 1.42, 2.92, 1.12);
    s.quadraticCurveTo(3.1, 0.8, 2.9, 0.55);
    s.lineTo(2.55, 0.5);
    s.absarc(1.85, 0.5, 0.7, 0, Math.PI, false);
    s.lineTo(-1.15, 0.5);
    s.absarc(-1.85, 0.5, 0.7, 0, Math.PI, false);
    s.lineTo(-2.85, 0.55);
    return new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.11, bevelSize: 0.08, bevelSegments: 6, curveSegments: 32 });
  };
  const sg = side();
  add(sg, paint, 0, 0, 1.14); add(sg, paint, 0, 0, -1.3);
  // hood, boot, floor, sills
  const hood = add(RB(1.75, 0.34, 2.42, 0.16), paint, 2.0, 1.26, 0); hood.rotation.z = -0.12;
  add(RB(1.35, 0.4, 2.42, 0.18), paint, -2.2, 1.31, 0);
  add(RB(5.5, 0.3, 2.3, 0.12), black, 0, 0.55, 0);
  add(RB(0.5, 0.75, 2.45, 0.2), paint, 2.78, 0.86, 0);
  add(RB(0.45, 0.8, 2.45, 0.2), paint, -2.7, 0.95, 0);
  for (const z of [1.42, -1.42]) add(RB(2.3, 0.16, 0.1, 0.05), chrome, 0.02, 0.62, z);
  // window sills and door handles
  for (const z of [1.3, -1.3]) {
    add(RB(2.95, 0.07, 0.2, 0.03), chrome, -0.08, 1.57, z);
    for (const x of [0.05, -1.05]) add(RB(0.34, 0.08, 0.1, 0.04), chrome, x, 1.3, z * 1.1);
    add(RB(0.012, 0.85, 0.02, 0.005), black, -0.55, 1.05, z * 1.092);
  }
  // roof and pillars: tubes along the outline, windows left open (wound down) on the sides
  add(RB(2.35, 0.2, 2.5, 0.1), paint, -0.45, 2.98, 0);
  const ceil = add(RB(2.2, 0.04, 2.3, 0.02), lining, -0.45, 2.86, 0); ceil.castShadow = false;
  const tube = (pts, r, m) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 24, r, 10), m);
  for (const z of [1.2, -1.2]) {
    tube([[1.42, 1.5, z], [1.05, 2.2, z * 0.98], [0.68, 2.9, z * 0.96]], 0.085, paint);
    tube([[-0.58, 1.55, z], [-0.62, 2.2, z * 0.98], [-0.66, 2.9, z * 0.96]], 0.075, black);
    tube([[-2.0, 1.55, z], [-1.8, 2.3, z * 0.98], [-1.5, 2.93, z * 0.96]], 0.12, paint);
  }
  const wind = add(new THREE.PlaneGeometry(2.3, 1.58), glass, 1.05, 2.2, 0); wind.rotation.order = 'YXZ'; wind.rotation.y = Math.PI / 2; wind.rotation.x = -0.49; wind.renderOrder = 3;
  const rear = add(new THREE.PlaneGeometry(2.3, 1.45), glass, -1.76, 2.24, 0); rear.rotation.order = 'YXZ'; rear.rotation.y = -Math.PI / 2; rear.rotation.x = -0.34; rear.renderOrder = 3;
  // mirrors, lamps, grille, bumpers, plates
  for (const z of [1.56, -1.56]) { add(RB(0.22, 0.26, 0.36, 0.1), paint, 1.42, 1.72, z); add(RB(0.03, 0.18, 0.28, 0.01), chrome, 1.29, 1.72, z); add(RB(0.1, 0.06, 0.2, 0.02), black, 1.42, 1.62, z * 0.9); }
  const lamp = phys('#fff8dc', { emissive: '#ffefbb', emissiveIntensity: o.lights === false ? 0.25 : 1.6, roughness: 0.1 });
  const tail = phys('#c1202c', { emissive: '#ff2030', emissiveIntensity: 0.8, roughness: 0.15, clearcoat: 1 });
  for (const z of [0.82, -0.82]) {
    const h = add(new THREE.SphereGeometry(0.2, 24, 16), lamp, 2.98, 1.06, z); h.scale.set(0.45, 1, 1.5);
    add(RB(0.1, 0.2, 0.55, 0.05), tail, -2.93, 1.18, z);
  }
  add(RB(0.08, 0.34, 0.85, 0.04), black, 3.04, 0.9, 0);
  for (let i = 0; i < 4; i++) add(RB(0.04, 0.025, 0.78, 0.01), chrome, 3.09, 0.79 + i * 0.075, 0);
  add(RB(0.22, 0.2, 2.6, 0.09), chrome, 2.98, 0.6, 0); add(RB(0.22, 0.2, 2.6, 0.09), chrome, -2.92, 0.65, 0);
  // wheels: the inner group is what spins
  g.userData.wheels = [];
  for (const [x, z] of [[1.85, 1.24], [1.85, -1.24], [-1.85, 1.24], [-1.85, -1.24]]) {
    const w = new THREE.Group(); w.position.set(x, 0.55, z); w.rotation.y = Math.PI / 2; g.add(w);
    const spin = new THREE.Group(); w.add(spin); g.userData.wheels.push(spin);
    const tyre = add(new THREE.TorusGeometry(0.4, 0.17, 16, 40), rubber, 0, 0, 0, spin); tyre.rotation.y = Math.PI / 2;
    const out = z > 0 ? 1 : -1;
    const disc = add(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 36), chrome, 0, 0, 0, spin); disc.rotation.z = Math.PI / 2;
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const sp = add(new THREE.CapsuleGeometry(0.035, 0.18, 4, 8), black, out * 0.11, Math.cos(a) * 0.18, Math.sin(a) * 0.18, spin); sp.rotation.x = a; }
    add(new THREE.SphereGeometry(0.08, 16, 12), chrome, out * 0.12, 0, 0, spin);
  }
  // cabin: dashboard, gauges, wheel, column, seats, door cards, mirror
  add(RB(0.5, 0.42, 2.2, 0.16), trim, 1.22, 1.4, 0);
  add(RB(0.3, 0.12, 2.22, 0.06), black, 1.02, 1.62, 0);
  const panel = add(new THREE.PlaneGeometry(0.72, 0.27), new THREE.MeshBasicMaterial({ map: gauges(), toneMapped: false }), 0.862, 1.5, 0.55); panel.rotation.y = -Math.PI / 2;
  const sw = new THREE.Group(); sw.position.set(0.62, 1.5, 0.55); sw.rotation.z = 0.42; g.add(sw);
  const turn = new THREE.Group(); sw.add(turn);
  const rim = add(new THREE.TorusGeometry(0.34, 0.052, 16, 48), black, 0, 0, 0, turn); rim.rotation.y = Math.PI / 2;
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) { const sp = add(new THREE.CapsuleGeometry(0.028, 0.26, 4, 8), chrome, 0, Math.cos(a) * 0.17, Math.sin(a) * 0.17, turn); sp.rotation.x = a; }
  add(new THREE.SphereGeometry(0.095, 20, 14), chrome, 0, 0, 0, turn);
  const col = add(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 12), black, 0.2, 0, 0, sw); col.rotation.z = Math.PI / 2;
  g.userData.wheelTurn = turn;
  for (const z of [0.55, -0.55]) {
    add(RB(0.75, 0.25, 0.85, 0.11), leather, -0.2, 0.98, z);
    const back = add(RB(0.28, 1.15, 0.85, 0.13), leather, -0.66, 1.6, z); back.rotation.z = 0.12;
    add(RB(0.22, 0.34, 0.45, 0.1), leather, -0.77, 2.34, z);
  }
  add(RB(0.6, 0.9, 2.3, 0.16), leather, -1.45, 1.15, 0);
  for (const z of [1.11, -1.11]) { add(RB(2.7, 0.85, 0.06, 0.03), lining, -0.05, 1.1, z); add(RB(0.7, 0.1, 0.12, 0.05), trim, -0.05, 1.25, z * 0.95); }
  add(RB(0.08, 0.16, 0.46, 0.04), black, 0.72, 2.68, 0);
  if (o.roofSign) add(RB(0.7, 0.3, 1.1, 0.1), phys(o.roofSign, { emissive: o.roofSign, emissiveIntensity: 0.3 }), -0.4, 3.22, 0);

  // a warm light in the cabin, so faces and seats read like a film interior
  const cab = new THREE.PointLight('#ffd9a8', o.cabinLight ?? 2.2, 3.4, 1.4); cab.position.set(0.3, 2.6, -0.25); g.add(cab);
  g.userData.seat = new THREE.Vector3(o.seatX ?? -0.05, 0.62, 0.55);
  // "steer": the wheel twitches by itself (a car nobody is in charge of)
  g.userData.update = (t) => { turn.rotation.x = o.steer ? Math.sin(t * o.steer) * 0.7 : 0; };
  return g;
}
registerProp('sedan', sedan);
