// Project props: a plain white box van (no logo, no dish) and a cash crate.
export default function ({ THREE, registerProp }) {
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
  const box = (w, h, d, m, x, y, z, g) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; g.add(b); return b; };
  registerProp('white_van', (o = {}) => {
    const g = new THREE.Group(), body = std(o.color || '#f2f2ee', { roughness: 0.35, metalness: 0.15 }), dark = std('#1d1d22', { roughness: 0.8 });
    const glass = std('#24303a', { metalness: 0.5, roughness: 0.15 });
    box(3.6, 2.3, 2.1, body, -0.7, 1.55, 0, g);          // cargo box
    box(1.5, 1.5, 2.05, body, 1.85, 1.15, 0, g);         // cab
    box(0.9, 0.8, 1.9, glass, 1.95, 1.7, 0, g);          // windscreen/side glass
    box(0.15, 0.35, 2.05, std('#9a9da3', { metalness: 0.6 }), 2.62, 0.65, 0, g); // bumper
    for (const z of [0.75, -0.75]) box(0.06, 0.18, 0.3, std('#fff6d0', { emissive: '#fff1b0', emissiveIntensity: o.lights ? 2 : 0.2 }), 2.62, 1.0, z, g);
    const wg = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 18); wg.rotateX(Math.PI / 2);
    for (const [x, z] of [[1.7, 1.0], [1.7, -1.0], [-1.6, 1.0], [-1.6, -1.0]]) { const w = new THREE.Mesh(wg, dark); w.position.set(x, 0.42, z); w.castShadow = true; g.add(w); }
    return g;
  });
  registerProp('cash_crate', (o = {}) => {
    const g = new THREE.Group(), s = o.size || 0.7;
    box(s, s * 0.7, s, std(o.color || '#3c4a5c', { roughness: 0.6 }), 0, s * 0.35, 0, g);
    box(s * 0.85, 0.06, s * 0.85, std('#7dbb6a', { roughness: 0.7 }), 0, s * 0.7 + 0.03, 0, g); // stacks of notes on top
    return g;
  });
  // a single flying banknote (plain coloured slip, no real note design); animate with keys (at + rot)
  registerProp('note', (o = {}) => {
    const g = new THREE.Group(), inner = new THREE.Group(), s = o.size || 1;
    const slip = new THREE.Mesh(new THREE.BoxGeometry(0.52 * s, 0.015, 0.26 * s), std(o.color || '#2e9e4f', { roughness: 0.8 }));
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.12 * s, 0.02, 0.265 * s), std('#f4efe0', { roughness: 0.8 }));
    band.position.x = -0.12 * s; slip.castShadow = true; inner.add(slip, band);
    inner.rotation.set(o.tilt ?? 0.9, 0, o.roll ?? 0.4); g.add(inner);
    return g;
  });
}
