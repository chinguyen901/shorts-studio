import * as THREE from 'three';
import { rng, softDot, canvasTex } from './textures.js';
const canvasBeam = () => (canvasBeam.t ||= canvasTex(64, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256); const gx = g.createLinearGradient(0, 0, 64, 0); gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.5, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = gx; g.fillRect(0, 0, 64, 256); }));
const canvasTexBird = (k) => canvasTex(64, 32, (g) => { g.strokeStyle = '#000'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); const y = k ? 8 : 22; g.moveTo(4, y); g.quadraticCurveTo(18, k ? 22 : 10, 32, 18); g.quadraticCurveTo(46, k ? 22 : 10, 60, y); g.stroke(); });

// Every effect is a pure function of global time t, so any frame renders identically on its own.
const DOT = () => (DOT.t ||= softDot('#ffffff'));
const V = (a) => new THREE.Vector3(...(a || [0, 0, 0]));
const clamp01 = (x) => Math.min(1, Math.max(0, x));

function sprite(color, opacity = 1, additive = false) {
  const m = new THREE.SpriteMaterial({ map: DOT(), color, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
  return new THREE.Sprite(m);
}

export const FX = {
  // rising smoke column. {at, start, end, color, size, rate}
  smoke(scene, o) {
    const r = rng(o.seed || 3), N = Math.round((o.rate || 6) * 4), life = 4, at = V(o.at), size = o.size || 2;
    const ps = Array.from({ length: N }, (_, i) => { const s = sprite(o.color || '#8a8580', 0.6); scene.add(s); return { s, ph: i / N, dx: (r() - 0.5), dz: (r() - 0.5) }; });
    return (t) => {
      const on = t >= (o.start ?? -1e9) && t <= (o.end ?? 1e9);
      for (const p of ps) {
        const u = ((t / life + p.ph) % 1 + 1) % 1;
        p.s.visible = on;
        p.s.position.set(at.x + p.dx * u * 4 + u * 2, at.y + u * size * 5, at.z + p.dz * u * 4);
        p.s.scale.setScalar(size * (0.6 + u * 2.2));
        p.s.material.opacity = (o.opacity ?? 0.55) * Math.sin(u * Math.PI);
      }
    };
  },
  // flickering fire with light. {at, size, start, end}
  fire(scene, o) {
    const r = rng(o.seed || 5), at = V(o.at), size = o.size || 1, N = 14;
    const light = new THREE.PointLight('#ff9a3c', 8 * size, 10 * size, 1.6); light.position.copy(at).add(new THREE.Vector3(0, size, 0)); scene.add(light);
    const ps = Array.from({ length: N }, (_, i) => { const s = sprite(i % 3 ? '#ff8a1c' : '#ffd25a', 0.9, true); scene.add(s); return { s, ph: r(), dx: (r() - 0.5) * size, dz: (r() - 0.5) * size }; });
    return (t) => {
      const on = t >= (o.start ?? -1e9) && t <= (o.end ?? 1e9);
      light.visible = on; light.intensity = 8 * size * (0.8 + 0.3 * Math.sin(t * 23) + 0.2 * Math.sin(t * 37));
      for (const p of ps) {
        const u = ((t * 1.6 + p.ph) % 1 + 1) % 1;
        p.s.visible = on;
        p.s.position.set(at.x + p.dx * (1 - u), at.y + u * size * 2.2, at.z + p.dz * (1 - u));
        p.s.scale.setScalar(size * (1.4 - u));
        p.s.material.opacity = 0.9 * (1 - u);
      }
    };
  },
  // one-shot explosion: flash, fireball, debris, smoke. {at, time, size}
  explosion(scene, o) {
    const r = rng(o.seed || 9), at = V(o.at), T = o.time ?? 0, k = o.size || 1;
    const light = new THREE.PointLight('#ffb15c', 0, 40 * k, 1.5); light.position.copy(at).add(new THREE.Vector3(0, 2 * k, 0)); scene.add(light);
    const balls = Array.from({ length: 12 }, () => { const s = sprite('#ffb347', 1, false); scene.add(s); return { s, d: new THREE.Vector3(r() - 0.5, r() * 0.8 + 0.2, r() - 0.5).normalize() }; });
    const smoke = Array.from({ length: 14 }, () => { const s = sprite('#5c5752', 0.8); scene.add(s); return { s, d: new THREE.Vector3(r() - 0.5, r() + 0.3, r() - 0.5).normalize(), sp: 0.6 + r() }; });
    const geo = new THREE.BoxGeometry(0.25, 0.25, 0.25), mat = new THREE.MeshStandardMaterial({ color: o.debrisColor || '#4a3f35', roughness: 0.9 });
    const deb = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; scene.add(m); const a = r() * 6.28; return { m, v: new THREE.Vector3(Math.cos(a) * (2 + r() * 8) * k, (6 + r() * 9) * k, Math.sin(a) * (2 + r() * 8) * k), sp: r() * 12 }; });
    return (t) => {
      const dt = t - T, on = dt >= 0;
      light.intensity = on ? 220 * k * Math.exp(-dt * 7) : 0;
      for (const b of balls) {
        b.s.visible = on && dt < 0.9;
        const g = clamp01(dt / 0.25);
        b.s.position.copy(at).addScaledVector(b.d, 3 * k * g).add(new THREE.Vector3(0, 1.2 * k + dt * 2, 0));
        b.s.scale.setScalar(k * (2 + 4 * g));
        b.s.material.color.set(dt < 0.15 ? '#fff2c2' : dt < 0.4 ? '#ffa23a' : '#c2471c');
        b.s.material.opacity = clamp01(1 - (dt - 0.3) / 0.6);
      }
      for (const s of smoke) {
        s.s.visible = on && dt > 0.15 && dt < 6;
        const u = Math.max(0, dt - 0.15);
        s.s.position.copy(at).addScaledVector(s.d, k * (2 + u * 1.6 * s.sp)).add(new THREE.Vector3(0, u * 1.8 * k, 0));
        s.s.scale.setScalar(k * (3 + u * 2.2));
        s.s.material.opacity = 0.75 * clamp01(1 - u / 5.5);
      }
      for (const d of deb) {
        d.m.visible = on;
        if (!on) continue;
        const y = 0.5 + d.v.y * dt - 9.8 * dt * dt / 2, land = y < 0.12;
        const tt = land ? (d.v.y + Math.sqrt(d.v.y ** 2 + 9.8)) / 9.8 : dt;
        d.m.position.set(at.x + d.v.x * tt, land ? 0.12 : y, at.z + d.v.z * tt);
        d.m.rotation.set(d.sp * tt, d.sp * 0.7 * tt, 0);
      }
    };
  },
  // ground dust puff. {at, time, size, color}
  dust(scene, o) {
    const r = rng(o.seed || 4), at = V(o.at), T = o.time ?? 0, k = o.size || 1;
    const ps = Array.from({ length: 10 }, (_, i) => { const s = sprite(o.color || '#d8c8a8', 0.8); scene.add(s); const a = i / 10 * 6.28; return { s, d: new THREE.Vector3(Math.cos(a), 0.15 + r() * 0.3, Math.sin(a)) }; });
    return (t) => { const dt = t - T; for (const p of ps) { p.s.visible = dt >= 0 && dt < 2.5; const u = Math.max(0, dt); p.s.position.copy(at).addScaledVector(p.d, k * (0.5 + 3 * (1 - Math.exp(-u * 2.5)))); p.s.position.y += 0.4 * k; p.s.scale.setScalar(k * (1 + u * 1.5)); p.s.material.opacity = 0.7 * clamp01(1 - u / 2.5); } };
  },
  // falling debris / confetti burst. {at, time, colors[]}
  debris(scene, o) {
    const r = rng(o.seed || 11), at = V(o.at), T = o.time ?? 0;
    const mats = (o.colors || ['#f7c51e', '#ff9f1c', '#bfe3ff']).map(c => new THREE.MeshStandardMaterial({ color: c }));
    const ps = Array.from({ length: o.count || 30 }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.22), mats[i % mats.length]); m.castShadow = true; scene.add(m); const a = r() * 6.28; return { m, v: new THREE.Vector3(Math.cos(a) * (3 + r() * 6), 4 + r() * 6, Math.sin(a) * (3 + r() * 6)), sp: r() * 10 }; });
    return (t) => { const dt = t - T; for (const p of ps) { p.m.visible = dt > 0; if (dt <= 0) continue; const y = 1 + p.v.y * dt - 4.9 * dt * dt, land = y < 0.05; const tt = land ? (p.v.y + Math.sqrt(p.v.y ** 2 + 19.6 * 0.95)) / 9.8 : dt; p.m.position.set(at.x + p.v.x * tt, land ? 0.05 : y, at.z + p.v.z * tt); p.m.rotation.set(p.sp * tt, p.sp * tt * 0.6, 0); } };
  },
  // weather around a centre. {at, radius, kind: rain|snow|embers|sparkle|ash}
  weather(scene, o) {
    const r = rng(o.seed || 21), at = V(o.at), R = o.radius || 30, kind = o.kind || 'rain', N = o.count || (kind === 'rain' ? 1800 : 900);
    const base = Array.from({ length: N }, () => [(r() - 0.5) * 2 * R, r() * 30, (r() - 0.5) * 2 * R, r()]);
    if (kind === 'rain') {
      const pos = new Float32Array(N * 6), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#c8d4e8', transparent: true, opacity: 0.45 })); lines.frustumCulled = false; scene.add(lines);
      return (t) => { base.forEach(([x, y, z, ph], i) => { const yy = ((y - t * 26 - ph * 30) % 30 + 30) % 30; pos.set([at.x + x, yy, at.z + z, at.x + x - 0.1, yy + 0.9, at.z + z], i * 6); }); g.attributes.position.needsUpdate = true; };
    }
    const cfg = { snow: ['#ffffff', 0.18, -1.6], embers: ['#ffae4a', 0.12, 1.8], sparkle: ['#ffe9a3', 0.14, 0.4], ash: ['#9a948e', 0.12, -0.8], dust: ['#ffe2b0', 0.05, 0.15], pollen: ['#fff3c0', 0.06, 0.25], leaves: ['#c8742c', 0.22, -1.1] }[kind];
    const pos = new Float32Array(N * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: cfg[0], size: cfg[1] * (o.size || 1), map: DOT(), transparent: true, depthWrite: false, blending: ['embers', 'sparkle', 'dust', 'pollen'].includes(kind) ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: kind === 'dust' ? 0.7 : 1 }));
    pts.frustumCulled = false; scene.add(pts);
    return (t) => { base.forEach(([x, y, z, ph], i) => { const yy = ((y + t * cfg[2] + ph * 30) % 30 + 30) % 30; pos.set([at.x + x + Math.sin(t + ph * 9) * 0.6, yy, at.z + z + Math.cos(t * 0.8 + ph * 7) * 0.6], i * 3); }); g.attributes.position.needsUpdate = true; };
  },
  // lightning bolt + sky flash. {at:[x,z], time}
  lightning(scene, o, ctx) {
    const r = rng(o.seed || 31), T = o.time ?? 0, [x, z] = o.at || [0, -60];
    const pts = []; let px = x, py = 90;
    while (py > 0) { const nx = px + (r() - 0.5) * 8, ny = py - 4 - r() * 6; pts.push(px, py, z, nx, Math.max(0, ny), z); px = nx; py = ny; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const bolt = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#f4f7ff', fog: false })); scene.add(bolt);
    const baseI = ctx.sky ? ctx.sky.hemi.intensity : 1;
    return (t) => { const dt = t - T; const on = dt >= 0 && dt < 0.25 && (dt < 0.06 || dt > 0.12); bolt.visible = on; if (ctx.sky) ctx.sky.hemi.intensity = baseI * (on ? 3.5 : 1); };
  },

  // volumetric-looking sun shafts: soft additive beams along the sun direction. {at, count, length, width, color, opacity, spread}
  sunbeams(scene, o, ctx) {
    const r = rng(o.seed || 41), at = V(o.at), n = o.count || 6, L = o.length || 40, Wd = o.width || 3;
    const sun = (ctx.sky?.sunDir || new THREE.Vector3(-0.5, 0.7, 0.4)).clone().normalize();
    const tex = canvasBeam();
    const beams = Array.from({ length: n }, () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, color: o.color || '#ffd9a0', transparent: true, opacity: (o.opacity ?? 0.16) * (0.6 + r() * 0.6), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
      m.scale.set(Wd * (0.5 + r()), L, 1); m.renderOrder = 5; scene.add(m);
      return { m, off: new THREE.Vector3((r() - 0.5) * (o.spread || 10), 0, (r() - 0.5) * (o.spread || 10)), ph: r() * 6 };
    });
    const up = new THREE.Vector3(), right = new THREE.Vector3(), nrm = new THREE.Vector3(), M = new THREE.Matrix4();
    return (t, cam) => {
      for (const b of beams) {
        const base = at.clone().add(b.off), c = base.clone().addScaledVector(sun, L / 2);
        up.copy(sun); const toCam = cam ? cam.position.clone().sub(c).normalize() : new THREE.Vector3(0, 0, 1);
        right.crossVectors(up, toCam).normalize(); nrm.crossVectors(right, up).normalize();
        M.makeBasis(right, up, nrm); b.m.quaternion.setFromRotationMatrix(M); b.m.position.copy(c);
        b.m.material.opacity = (o.opacity ?? 0.16) * (0.75 + 0.25 * Math.sin(t * 0.7 + b.ph));
      }
    };
  },
  // a flock of birds crossing the sky. {at, count, dir:[x,z], speed, height}
  birds(scene, o) {
    const r = rng(o.seed || 51), at = V(o.at), n = o.count || 7, dir = new THREE.Vector3(...(o.dir ? [o.dir[0], 0, o.dir[1]] : [1, 0, 0.2])).normalize();
    const frames = [0, 1].map(k => canvasTexBird(k));
    const bs = Array.from({ length: n }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: frames[0], color: '#2a2630', transparent: true, depthWrite: false })); s.scale.set(0.9, 0.45, 1); scene.add(s); return { s, off: new THREE.Vector3(-i * 1.4 + r(), (r() - 0.5) * 2, (i % 2 ? 1 : -1) * i * 0.9), ph: r() * 6 }; });
    return (t) => { for (const b of bs) { const p = at.clone().addScaledVector(dir, (t - (o.start || 0)) * (o.speed || 8)).add(b.off); p.y += Math.sin(t * 1.5 + b.ph) * 0.4; b.s.position.copy(p); b.s.material.map = frames[Math.floor(t * 8 + b.ph) % 2]; } };
  },
  // pulsing glow/aura light. {at, color, intensity}
  glow(scene, o) {
    const at = V(o.at), l = new THREE.PointLight(o.color || '#ffd77a', o.intensity || 20, o.range || 12, 1.6); l.position.copy(at); scene.add(l);
    const s = sprite(o.color || '#ffd77a', 0.5, true); s.position.copy(at); s.scale.setScalar(o.size || 3); scene.add(s);
    const up = (t) => { const on = t >= (o.start ?? -1e9) && t <= (o.end ?? 1e9); l.visible = s.visible = on; l.intensity = (o.intensity || 20) * (0.85 + 0.15 * Math.sin(t * 4)); };
    up.off = () => { l.visible = s.visible = false; };   // a shot's glow must not light other shots in the same world
    up.off();
    return up;
  },
};

export function addFx(scene, list, ctx = {}) {
  const ups = (list || []).map(o => {
    const f = FX[o.type];
    if (!f) { console.warn('unknown fx', o.type); return null; }
    return f(scene, o, ctx);
  }).filter(Boolean);
  const all = (t, cam) => ups.forEach(u => u(t, cam));
  all.off = () => ups.forEach(u => u.off?.());
  return all;
}
