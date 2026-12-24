// June's bakery on the village street (library set) and the props of the story.
import village from '/engine/library/village.js';
import * as P from '/engine/library/painters.js';
import { phase, pop, onUpdate, popIn } from '/engine/library/anim.js';

export default function (ctx) {
  const { THREE, THEMES, registerProp } = ctx;
  village(ctx);

  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });
  const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const box = (g, w, h, d, mat, x, y, z) => add(g, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const cyl = (g, r1, r2, h, mat, x, y, z, n = 24) => add(g, new THREE.CylinderGeometry(r1, r2, h, n), mat, x, y, z);
  const ball = (g, r, mat, x, y, z) => add(g, new THREE.SphereGeometry(r, 18, 14), mat, x, y, z);
  const label = (lines, w, h, bg, fg) => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = fg; x.lineWidth = 18; x.strokeRect(20, 20, c.width - 40, c.height - 40);
    x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
    const size = Math.min(c.height / (lines.length + 0.6), 150);
    x.font = `bold ${size}px "Archivo Black", sans-serif`;
    lines.forEach((l, i) => x.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * size * 1.08, c.width - 90));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
  };

  // ---------------- the street in front of the bakery ----------------
  THEMES.bakery = (scene, o = {}) => {
    const built = THEMES.lib_village(scene, o);
    const g = new THREE.Group(); g.position.set(0, 0, o.front ?? -9); scene.add(g);
    box(g, 7.4, 4.4, 3, P.mat(P.plaster(3, 24), 3, 2), 0, 2.2, 0);
    box(g, 8, 0.5, 3.6, P.mat(P.roof(9), 3, 0.5), 0, 4.65, 0);
    const sign = label(["JUNE'S BAKERY"], 4.4, 0.85, '#fff3d6', '#8a2f3a'); sign.position.set(0, 3.75, 1.56); g.add(sign);
    for (let i = 0; i < 12; i++) { const m = box(g, 0.6, 0.08, 1.2, std(i % 2 ? '#fff6ea' : '#e2556a'), -3.3 + i * 0.6, 2.85, 2.0); m.rotation.x = 0.28; }
    box(g, 1.2, 2.2, 0.15, P.mat(P.planks(5), 0.5, 1), 0, 1.1, 1.52);
    for (const sx of [-2.2, 2.2]) {
      box(g, 2.1, 1.5, 0.08, std('#ffd98a', { emissive: '#ffb54a', emissiveIntensity: o.night ? 0.9 : 0.25 }), sx, 1.6, 1.52);
      box(g, 2.3, 0.14, 0.45, std('#8a5a34'), sx, 0.82, 1.68);
      for (let i = 0; i < 4; i++) { const b = ball(g, 0.2, std(['#c98a45', '#b9752f', '#d9a45f'][i % 3]), sx - 0.7 + i * 0.47, 1.05, 1.68); b.scale.set(1.2, 0.75, 0.9); }
    }
    for (const sx of [-4.3, 4.3]) { cyl(g, 0.35, 0.28, 0.6, std('#b5653f'), sx, 0.3, 2.1, 16); ball(g, 0.5, std('#4f8a45', { flatShading: true }), sx, 0.95, 2.1); }
    const paving = add(scene, new THREE.CircleGeometry(9, 48), P.mat(P.stone(14, 30, 26, 68), 5.5, 5.5), 0, 0.045, -1); paving.rotation.x = -Math.PI / 2; paving.castShadow = false;
    if (o.night) for (const [x, y, z, k] of [[-2.6, 4.2, 4.5, 46], [3.4, 3.4, 2.5, 30]]) { const l = new THREE.PointLight('#ffb46a', k, 22, 1.6); l.position.set(x, y, z); scene.add(l); }
    // bunting across the street
    for (let i = 0; i < 17; i++) { const f = add(scene, new THREE.ConeGeometry(0.17, 0.34, 3), std(['#e2556a', '#ffd35c', '#4fb7a5'][i % 3]), -4.6 + i * 0.58, 5.6 - Math.sin(i / 16 * Math.PI) * 0.45, (o.front ?? -9) + 2.8); f.rotation.x = Math.PI; }
    return { ...built, anchors: { ...built.anchors, spot: [0, 0, 0] } };
  };

  // ---------------- cake: r, tiers, th (tier height); slice "gone" | "leaves" | none; grow: pops up ----------------
  registerProp('cake', (o = {}) => {
    const g = new THREE.Group(), r = o.r ?? 0.55, tiers = o.tiers ?? 1, th = o.th ?? 0.4, gap = 0.95;
    const sponge = std('#e9b96e'), cream = std('#fff0f3', { roughness: 0.5 }), jam = std('#c43a55'), pink = std('#f48fab', { roughness: 0.5 });
    const parts = [];
    const tier = (parent, rr, y, start, len) => {
      const piece = new THREE.Group(); parent.add(piece);
      const c = (h, mat, yy, k = 1) => add(piece, new THREE.CylinderGeometry(rr * k, rr * k, h, 40, 1, false, start, len), mat, 0, y + yy, 0);
      c(th * 0.4, sponge, th * 0.2); c(th * 0.12, jam, th * 0.46, 1.01); c(th * 0.4, sponge, th * 0.72); c(th * 0.14, pink, th * 0.99, 1.04);
      if (len < 6) for (const a of [start, start + len]) {       // the cut faces
        const face = (h, mat, yy) => { const f = add(piece, new THREE.PlaneGeometry(rr, h), mat, Math.sin(a) * rr / 2, y + yy, Math.cos(a) * rr / 2); f.rotation.y = a - Math.PI / 2; f.material.side = THREE.DoubleSide; };
        face(th * 0.4, sponge, th * 0.2); face(th * 0.12, jam, th * 0.46); face(th * 0.4, sponge, th * 0.72);
      }
      const n = Math.max(8, Math.round(rr * 16));
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2; let d = a - start; d = ((d % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); if (d > len) continue;
        const drop = ball(piece, th * 0.14, pink, Math.sin(a) * rr, y + th * 0.92 - (i % 3) * th * 0.07, Math.cos(a) * rr); drop.scale.y = 1.7;
        if (i % 2 === 0) ball(piece, th * 0.13, jam, Math.sin(a) * rr * 0.82, y + th * 1.14, Math.cos(a) * rr * 0.82);
      }
      return piece;
    };
    for (let i = 0; i < tiers; i++) {
      const t = new THREE.Group(); g.add(t); parts.push(t);
      const rr = r * (1 - i * 0.13), y = i * th * 1.06;
      const cut = o.slice && i === Math.min(o.sliceTier ?? 0, tiers - 1);
      if (!cut) tier(t, rr, y, 0, Math.PI * 2);
      else {
        tier(t, rr, y, gap / 2, Math.PI * 2 - gap);
        const wedge = tier(t, rr, y, -gap / 2, gap);
        if (o.slice === 'gone') wedge.visible = false;
        else onUpdate(g, (tt) => { const u = phase(tt, o.at_t ?? 0.8, 0.6); const d = Math.min(r, 0.7); wedge.position.set(0, u * d * 1.6, u * d * 1.2); wedge.rotation.x = -u * 0.7; wedge.scale.setScalar(1 - 0.45 * u); wedge.visible = u < 0.98; });
      }
    }
    parts.push(ball(g, th * 0.22, std('#d21f3c', { roughness: 0.25 }), 0, tiers * th * 1.06 + th * 0.2, 0));
    if (o.grow) popIn(g, parts, { t0: o.at_t ?? 0.3, step: o.step ?? 0.22 });
    return g;
  });

  registerProp('table', (o = {}) => {
    const g = new THREE.Group(), w = o.w ?? 1.3, wood = P.mat(P.planks(2), 1, 1);
    box(g, w, 0.1, 0.9, wood, 0, 0.95, 0);
    for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) for (const z of [-0.35, 0.35]) box(g, 0.09, 0.9, 0.09, wood, x, 0.45, z);
    if (o.slam != null) onUpdate(g, (t) => { const u = phase(t, o.slam, 0.12) * (1 - phase(t, o.slam + 0.12, 0.3)); g.position.y = u * 0.14; });
    return g;
  });
  registerProp('plate', () => { const g = new THREE.Group(); cyl(g, 0.42, 0.34, 0.05, std('#ffffff', { roughness: 0.3 }), 0, 0.03, 0); for (let i = 0; i < 9; i++) ball(g, 0.025, std('#e9b96e'), Math.sin(i * 2.4) * 0.22, 0.07, Math.cos(i * 1.7) * 0.2); return g; });
  registerProp('cream', (o = {}) => {
    const g = new THREE.Group(), m = std('#ffffff', { roughness: 0.35 });
    ball(g, 0.055, m, 0, 0, 0); ball(g, 0.035, m, 0.045, -0.02, 0); ball(g, 0.03, m, -0.035, 0.02, 0.01);
    if (o.wipe != null) onUpdate(g, (t) => g.scale.setScalar(Math.max(0.001, 1 - phase(t, o.wipe, 0.3))));
    return g;
  });
  registerProp('bell', (o = {}) => {
    const g = new THREE.Group(), gold = std('#e0ad2f', { metalness: 0.7, roughness: 0.3 });
    cyl(g, 0.1, 0.24, 0.34, gold, 0, 0.17, 0); ball(g, 0.1, gold, 0, 0.34, 0); cyl(g, 0.012, 0.012, 0.5, std('#7a4a2a'), 0, 0.62, 0);
    if (o.sock) { const s = std('#4aa3df'); const a = cyl(g, 0.17, 0.14, 0.26, s, 0, -0.02, 0.02); a.rotation.z = 0.25; const b = ball(g, 0.14, s, 0.16, -0.12, 0.06); b.scale.set(1.5, 0.8, 1); for (const y of [0.04, -0.04]) cyl(g, 0.175, 0.17, 0.035, std('#ffffff'), 0, y, 0.02); }
    if (o.swing) onUpdate(g, (t) => (g.rotation.z = Math.sin(t * 9) * 0.25 * (1 - phase(t, 1.2, 1))));
    return g;
  });
  registerProp('pan', () => { const g = new THREE.Group(), m = std('#2c2c31', { metalness: 0.6, roughness: 0.4 }); const p = cyl(g, 0.34, 0.3, 0.09, m, 0, 0, 0); p.rotation.x = Math.PI / 2; const h = box(g, 0.5, 0.08, 0.06, m, 0.55, 0, 0); h.rotation.z = 0; return g; });

  const trap = (g, x, y, z, ry) => {
    const t = new THREE.Group(); t.position.set(x, y, z); t.rotation.y = ry; g.add(t);
    box(t, 0.34, 0.07, 0.52, std('#d9a66a'), 0, 0.035, 0);
    for (const dz of [-0.17, 0.17]) box(t, 0.3, 0.035, 0.035, std('#b9bec6', { metalness: 0.8 }), 0, 0.09, dz);
    for (const dx of [-0.14, 0.14]) box(t, 0.03, 0.03, 0.34, std('#b9bec6', { metalness: 0.8 }), dx, 0.085, 0);
    const c = add(t, new THREE.ConeGeometry(0.075, 0.1, 3), std('#ffcf3a'), 0, 0.11, 0); c.rotation.y = 0.4;
    return t;
  };
  registerProp('traps', (o = {}) => {
    const g = new THREE.Group(), list = [];
    if (o.stacked) for (let i = 0; i < 40; i++) list.push(trap(g, (i % 4) * 0.38 - 0.57, Math.floor(i / 4) * 0.1, 0, 0));
    else {
      for (let i = 0; i < 24; i++) { const a = -1.75 + i * (3.5 / 23); list.push(trap(g, Math.sin(a) * 2.35, 0, Math.cos(a) * 2.35, a)); }
      for (let i = 0; i < 16; i++) { const a = -1.6 + i * (3.2 / 15); list.push(trap(g, Math.sin(a) * 3.05, 0, Math.cos(a) * 3.05, a + 0.3)); }
    }
    if (o.pop != null) popIn(g, list, { t0: o.pop, step: 0.035 });
    return g;
  });

  registerProp('goose', (o = {}) => {
    const g = new THREE.Group(), white = std('#fbfaf5'), orange = std('#f39c1f');
    const body = ball(g, 0.42, white, 0, 0.62, 0); body.scale.set(0.85, 0.82, 1.15);
    const neck = new THREE.Group(); neck.position.set(0, 0.75, 0.32); g.add(neck);
    const n = cyl(neck, 0.1, 0.14, 0.7, white, 0, 0.32, 0.08); n.rotation.x = 0.2;
    ball(neck, 0.19, white, 0, 0.72, 0.17);
    const beak = add(neck, new THREE.ConeGeometry(0.09, 0.3, 12), orange, 0, 0.68, 0.42); beak.rotation.x = Math.PI / 2;
    for (const x of [-0.09, 0.09]) { ball(neck, 0.055, std('#ffffff'), x, 0.78, 0.31); ball(neck, 0.028, std('#15151a'), x, 0.78, 0.36); }
    for (const x of [-0.16, 0.16]) { cyl(g, 0.035, 0.035, 0.3, orange, x, 0.15, 0); box(g, 0.2, 0.04, 0.28, orange, x, 0.02, 0.08); }
    const tail = add(g, new THREE.ConeGeometry(0.18, 0.35, 10), white, 0, 0.75, -0.52); tail.rotation.x = -1.9;
    if (o.napkin) { const s = new THREE.Shape(); s.moveTo(-0.26, 0); s.lineTo(0.26, 0); s.lineTo(0, -0.46); const np = add(g, new THREE.ShapeGeometry(s), std('#ffffff', { side: THREE.DoubleSide }), 0, 1.0, 0.56); for (let i = 0; i < 3; i++) ball(np, 0.03, std('#f48fab'), -0.08 + i * 0.08, -0.14 - (i % 2) * 0.08, 0.01); }
    if (o.nervous) onUpdate(g, (t) => { g.position.x += 0; neck.rotation.y = Math.sin(t * 7) * 0.7; body.position.x = Math.sin(t * 31) * 0.012; });
    else onUpdate(g, (t) => (neck.rotation.z = Math.sin(t * 2.2) * 0.12));
    return g;
  });

  // ---------------- wall, moat, drawbridge around the tall cake (centred on the prop) ----------------
  registerProp('fort', (o = {}) => {
    const g = new THREE.Group(), stone = P.mat(P.stone(4), 1, 1), water = std('#3aa0d8', { roughness: 0.15, metalness: 0.3 });
    const moat = add(g, new THREE.RingGeometry(4.0, 4.9, 64), water, 0, 0.06, 0); moat.rotation.x = -Math.PI / 2;
    const stones = [];
    for (let i = 0; i < 40; i++) {
      const a = i / 40 * Math.PI * 2; if (Math.cos(a) > 0.955) continue;        // the gate faces +z
      const b = box(g, 0.56, 0.95, 0.34, stone, Math.sin(a) * 3.6, 0.48, Math.cos(a) * 3.6); b.rotation.y = a; stones.push(b);
      if (i % 2 === 0) { const m = box(g, 0.3, 0.24, 0.36, stone, Math.sin(a) * 3.6, 1.07, Math.cos(a) * 3.6); m.rotation.y = a; stones.push(m); }
    }
    for (const x of [-1.2, 1.2]) { cyl(g, 0.34, 0.38, 1.8, stone, x, 0.9, 3.5, 14); add(g, new THREE.ConeGeometry(0.46, 0.55, 14), std('#c0394f'), x, 2.07, 3.5); }
    const hinge = new THREE.Group(); hinge.position.set(0, 0.1, 3.65); g.add(hinge);
    box(hinge, 1.8, 0.14, 1.55, P.mat(P.planks(6), 1, 1), 0, 0, 0.78);
    const lift = (u) => (hinge.rotation.x = -u * 1.35);
    lift(o.open ? 0 : 1);
    if (o.lower != null) onUpdate(g, (t) => lift(1 - phase(t, o.lower, 1.4)));
    if (o.build != null) popIn(g, stones, { t0: o.build, step: 0.025 });
    return g;
  });
  registerProp('tower', (o = {}) => {
    const g = new THREE.Group(), stone = P.mat(P.stone(8), 2, 2), h = o.h ?? 2.6;
    cyl(g, 0.7, 0.85, h, stone, 0, h / 2, 0, 18); cyl(g, 0.95, 0.9, 0.24, stone, 0, h, 0, 18);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; if (Math.cos(a) > 0.3) continue; box(g, 0.26, 0.3, 0.18, stone, Math.sin(a) * 0.86, h + 0.27, Math.cos(a) * 0.86).rotation.y = a; }
    return g;
  });
  // a lamp with a visible beam that sweeps, then settles on "to"
  registerProp('beam', (o = {}) => {
    const g = new THREE.Group(), len = o.len ?? 6;
    const geo = new THREE.ConeGeometry(o.width ?? 0.9, len, 28, 1, true); geo.translate(0, -len / 2, 0); geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    const head = new THREE.Group(); g.add(head); head.add(m);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff6cc' })); head.add(lamp);
    const aim = o.to || [0, 0, 1], sweep = o.sweep ?? 0;
    onUpdate(g, (t) => {
      const u = o.lock != null ? 1 - phase(t, o.lock, 0.5) : 1;
      head.lookAt(g.position.x + aim[0] + Math.sin(t * 2.3) * sweep * u, g.position.y + aim[1], g.position.z + aim[2]);
    });
    return g;
  });
  registerProp('booth', () => {
    const g = new THREE.Group(), wood = P.mat(P.planks(4), 1, 1);
    box(g, 1.9, 1.05, 0.8, wood, 0, 0.52, 0);
    for (const x of [-0.9, 0.9]) box(g, 0.1, 2.9, 0.1, wood, x, 1.45, -0.3);
    const s = label(['TICKETS £2'], 2.1, 0.62, '#ffd35c', '#5a1f2a'); s.position.set(0, 3.15, -0.2); g.add(s);
    const price = label(['MIDNIGHT SHOW'], 1.5, 0.36, '#fff3d6', '#8a2f3a'); price.position.set(0, 0.62, 0.42); g.add(price);
    return g;
  });
  registerProp('coins', (o = {}) => {
    const g = new THREE.Group(), gold = std('#f2c230', { metalness: 0.7, roughness: 0.3 }), list = [];
    for (let i = 0; i < (o.n ?? 46); i++) { const c = cyl(g, 0.11, 0.11, 0.035, gold, Math.sin(i * 7.3) * 0.55 * (1 - i / 60), 0.02 + Math.floor(i / 9) * 0.05, Math.cos(i * 5.1) * 0.3, 14); list.push(c); }
    if (o.pop != null) popIn(g, list, { t0: o.pop, step: 0.02 });
    return g;
  });
  registerProp('bed', () => {
    const g = new THREE.Group(), wood = std('#8a5a34');
    box(g, 1.3, 0.35, 2.1, wood, 0, 0.25, 0); box(g, 1.2, 0.2, 2.0, std('#ffffff'), 0, 0.52, 0); box(g, 1.24, 0.12, 1.3, std('#e2556a'), 0, 0.66, 0.36); box(g, 0.8, 0.18, 0.45, std('#fff6ea'), 0, 0.7, -0.72); box(g, 1.35, 1.1, 0.14, wood, 0, 0.7, -1.08);
    return g;
  });
}
