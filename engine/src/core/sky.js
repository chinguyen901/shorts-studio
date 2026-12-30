import * as THREE from 'three';
import { rng } from './textures.js';

// Lighting moods. Shadows are never pure black: hemisphere fill keeps them blue/purple.
export const SKIES = {
  golden:   { hor: '#fbd9b2', mid: '#8cb2ee', zen: '#3a6bd0', sun: '#ffd3a0', sunI: 3.4, hemiS: '#a9bdf5', hemiG: '#7a6688', hemiI: 1.35, elev: 46, az: -150, fog: '#f2d8bd', fogNear: 140, fogFar: 520, exposure: 1.05 },
  noon:     { hor: '#dcecff', mid: '#8fc0f5', zen: '#3f7fe0', sun: '#fff6e8', sunI: 3.2, hemiS: '#bcd2ff', hemiG: '#8a7f78', hemiI: 1.25, elev: 68, az: -140, fog: '#dfeaf6', fogNear: 160, fogFar: 600, exposure: 1.0 },
  dusk:     { hor: '#ff9e6e', mid: '#b06aa8', zen: '#2c2f78', sun: '#ff9a5c', sunI: 2.8, hemiS: '#8a7fd8', hemiG: '#5a3d5e', hemiI: 1.2, elev: 16, az: -160, fog: '#d98a84', fogNear: 110, fogFar: 420, exposure: 1.1 },
  dawn:     { hor: '#ffd1c2', mid: '#a9c6e8', zen: '#5d7fc4', sun: '#ffc6a8', sunI: 2.6, hemiS: '#b7c8f2', hemiG: '#806a84', hemiI: 1.3, elev: 20, az: 30, fog: '#f0d2cc', fogNear: 120, fogFar: 460, exposure: 1.05 },
  night:    { hor: '#1d2a5c', mid: '#111a40', zen: '#070b1f', sun: '#9fb4ff', sunI: 0.9, hemiS: '#4a5fa8', hemiG: '#1c1626', hemiI: 0.75, elev: 55, az: -120, fog: '#141c3a', fogNear: 60, fogFar: 300, exposure: 1.15, stars: true },
  // readable night: brighter moon key + cool rim from behind so faces and silhouettes separate from the dark
  night_lit: { hor: '#2a3a78', mid: '#18245a', zen: '#0a1030', sun: '#b8ccff', sunI: 1.7, hemiS: '#6a82d0', hemiG: '#2a2238', hemiI: 1.25, elev: 50, az: -120, fog: '#1c2650', fogNear: 70, fogFar: 320, exposure: 1.4, stars: true, rim: 1.6, rimColor: '#9fc4ff' },
  // the look of the reference Shorts: a clean saturated sky by day, and a bright blue evening that makes warm windows pop
  clear_day: { hor: '#bfe0ff', mid: '#5fa6f2', zen: '#1f63cf', sun: '#fff1d6', sunI: 3.3, hemiS: '#b4d2ff', hemiG: '#6f7f5a', hemiI: 1.15, elev: 42, az: 55, fog: '#cfe4fb', fogNear: 170, fogFar: 620, exposure: 1.0 },
  blue_hour: { hor: '#7f8fd8', mid: '#3a55ac', zen: '#152a6e', sun: '#cfdcff', sunI: 1.35, hemiS: '#7f98e8', hemiG: '#3f3c60', hemiI: 1.15, elev: 36, az: 60, fog: '#4d5fa8', fogNear: 90, fogFar: 380, exposure: 1.1, stars: true, rim: 1.1, rimColor: '#ffc98a' },
  overcast: { hor: '#d6d9dd', mid: '#b9bec6', zen: '#9aa1ad', sun: '#f0f0f0', sunI: 1.3, hemiS: '#d0d6e0', hemiG: '#7d7a78', hemiI: 1.9, elev: 60, az: -140, fog: '#c9ccd1', fogNear: 60, fogFar: 330, exposure: 1.05 },
  storm:    { hor: '#6b6f7a', mid: '#4a4e5a', zen: '#2c2f38', sun: '#b8c4dd', sunI: 0.9, hemiS: '#7c86a0', hemiG: '#3a3640', hemiI: 1.4, elev: 60, az: -140, fog: '#555a66', fogNear: 30, fogFar: 220, exposure: 1.1 },
  heaven:   { hor: '#fff1cf', mid: '#ffd98f', zen: '#f3a95f', sun: '#fff0c8', sunI: 3.0, hemiS: '#fff2d6', hemiG: '#d8a878', hemiI: 1.6, elev: 38, az: -120, fog: '#ffe9c4', fogNear: 90, fogFar: 520, exposure: 1.0 },
  desert:   { hor: '#f6dcae', mid: '#9cc3ea', zen: '#3c7bd6', sun: '#ffe2b0', sunI: 3.6, hemiS: '#b8cdf2', hemiG: '#a07858', hemiI: 1.25, elev: 52, az: -150, fog: '#f3dcb5', fogNear: 160, fogFar: 650, exposure: 1.0 },
};

export function buildSky(scene, name = 'golden') {
  const s = SKIES[name] || SKIES.golden;
  const el = THREE.MathUtils.degToRad(s.elev), az = THREE.MathUtils.degToRad(s.az);
  const sunDir = new THREE.Vector3(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az)).normalize();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: sunDir }, hor: { value: new THREE.Color(s.hor) }, mid: { value: new THREE.Color(s.mid) }, zen: { value: new THREE.Color(s.zen) }, glow: { value: new THREE.Color(s.sun) } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 vP; uniform vec3 sun, hor, mid, zen, glow;
      void main(){ float y = max(vP.y, 0.0);
        vec3 c = mix(hor, mid, smoothstep(0.0,0.2,y)); c = mix(c, zen, smoothstep(0.2,0.85,y));
        float d = max(dot(normalize(vP), sun), 0.0); c += glow*pow(d,24.0)*0.55 + glow*pow(d,4.0)*0.08;
        if (vP.y < 0.0) c = hor;
        gl_FragColor = vec4(c,1.0); }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
  dome.renderOrder = -1; scene.add(dome);
  if (s.stars) {
    const r = rng(77), pts = [];
    for (let i = 0; i < 900; i++) { const a = r() * Math.PI * 2, b = Math.acos(r() * 0.95); pts.push(Math.sin(b) * Math.cos(a) * 850, Math.cos(b) * 850, Math.sin(b) * Math.sin(a) * 850); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false })));
  }
  scene.fog = new THREE.Fog(s.fog, s.fogNear, s.fogFar);
  const hemi = new THREE.HemisphereLight(s.hemiS, s.hemiG, s.hemiI); scene.add(hemi);
  const sun = new THREE.DirectionalLight(s.sun, s.sunI);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun); scene.add(sun.target);
  if (s.rim) {                                          // back light from the opposite side: rim on characters and props
    const rim = new THREE.DirectionalLight(s.rimColor || s.sun, s.rim), ra = az + Math.PI;
    rim.position.set(Math.cos(0.45) * Math.cos(ra) * 100, Math.sin(0.45) * 100, Math.cos(0.45) * Math.sin(ra) * 100); scene.add(rim);
  }
  return { sun, sunDir, hemi, dome, preset: s };
}

// aim the shadow camera at the area the shot looks at
export function aimSun(sky, focus, half) {
  sky.sun.target.position.copy(focus);
  sky.sun.position.copy(focus).addScaledVector(sky.sunDir, 160);
  const c = sky.sun.shadow.camera;
  c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = 420; c.updateProjectionMatrix();
}
