import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { PHOTO } from './textures.js';

// Asset library (engine/assets/manifest.json): real HDR skies, photo textures and GLB models.
// Everything is optional: when a file is missing the engine falls back to procedural assets.
export const ASSETS = { manifest: null, models: {}, hdri: {}, images: {} };
const BASE = '/engine/assets/';

const gltf = new GLTFLoader();
const draco = new DRACOLoader(); draco.setDecoderPath('/engine/node_modules/three/examples/jsm/libs/draco/gltf/'); gltf.setDRACOLoader(draco);
const url = (p) => (p.startsWith('/') ? p : BASE + p);

export async function loadManifest() {
  try { const r = await fetch(BASE + 'manifest.json'); if (r.ok) ASSETS.manifest = await r.json(); } catch {}
  return ASSETS.manifest;
}
function loadImage(src) { if (!src) return Promise.resolve(null); return new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url(src); }); }

// collect every model / hdri the spec mentions and load them before building worlds
export async function preload(spec, extra = []) {
  const M = ASSETS.manifest; if (!M) return;
  const wantModels = new Set(extra.filter(m => M.models?.[m])), wantHdri = new Set();   // extra: what the sets declare (theme.models)
  const scan = (p) => { if (!p) return; if (p.model) wantModels.add(p.model); if (p.type === 'model' && p.src) wantModels.add(p.src); };
  for (const w of Object.values(spec.worlds || {})) {
    (w.props || []).forEach(scan); (w.carModels || []).forEach(m => wantModels.add(m));
    const h = w.hdri ?? M.sky_hdri?.[w.sky || 'golden']; if (h && w.theme !== 'interior') wantHdri.add(h);
  }
  for (const s of spec.shots || []) (s.props || []).forEach(scan);
  // models that built-in props are made of (engine/src/props/food.js)
  for (const s of spec.shots || []) for (const q of s.props || []) for (const m of ({ lunchbox: ['food_apple_01'], blanket_chair: ['painted_wooden_chair_02'] })[q.type] || []) if (M.models?.[m]) wantModels.add(m);
  // scenery models (trees, rocks, facades...) tagged with the themes that use them
  for (const w of Object.values(spec.worlds || {})) {
    if (w.models === false) continue;
    for (const [name, d] of Object.entries(M.models || {})) if (d.kind && ((d.themes || []).includes(w.theme) || (w.useModels || []).includes(name))) wantModels.add(name);
  }
  const kinds = new Set(); const scanK = (p) => p?.type && kinds.add(p.type);
  Object.values(spec.worlds || {}).forEach(w => (w.props || []).forEach(scanK)); (spec.shots || []).forEach(s => (s.props || []).forEach(scanK));
  for (const [name, d] of Object.entries(M.models || {})) if (d.kind && kinds.has(d.kind)) wantModels.add(name);
  const jobs = [];
  for (const m of wantModels) jobs.push(loadModel(m));
  for (const h of wantHdri) jobs.push(loadHdri(h));
  const T = M.textures?.brick; if (T) jobs.push(loadImage(T.map).then(im => (ASSETS.images.brick = im)), loadImage(T.bump).then(im => (ASSETS.images.brickBump = im)));
  // real photo surfaces for groundTex()/photoTex(): only when some world keeps photos on ("real" not false)
  if (Object.values(spec.worlds || {}).some(w => w.real !== false))
    for (const [kind, d] of Object.entries(M.surfaces || {}))
      jobs.push(Promise.all([loadImage(d.map), loadImage(d.normal), loadImage(d.rough)]).then(([map, normal, rough]) => { if (map) PHOTO[kind] = { map, normal, rough, k: d.k || 1 }; }));
  await Promise.all(jobs);
}

async function loadModel(name) {
  const def = ASSETS.manifest.models?.[name] || { src: name };
  try {
    const g = await gltf.loadAsync(url(def.src));
    let shadow = null; if (def.shadow) shadow = await new THREE.TextureLoader().loadAsync(url(def.shadow)).catch(() => null);
    let scene = g.scene;
    if (def.parts) {                     // a model made of several files (car body + wheels, a tower + its night lights)
      scene = new THREE.Group(); scene.add(g.scene);
      for (const p of def.parts) {
        const part = (await gltf.loadAsync(url(p.src))).scene, holder = new THREE.Group();
        holder.name = p.name || ''; holder.position.set(...p.at); holder.userData.night = !!p.night; holder.add(part); scene.add(holder);
      }
    }
    if (def.materials) await applyMaterials(scene, def.materials);
    ASSETS.models[name] = { def, scene, shadow };
  } catch (e) { console.warn('model failed', name, e.message); }
}
// Some packs ship meshes without textures: the manifest lists their materials ("materialSets") by name.
const matSets = {};
const texLoader = new THREE.TextureLoader();
function setTexture(src, color) {
  return texLoader.loadAsync(url(src)).then(t => { t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; }, () => null);
}
async function makeMaterial(name, d, vertex) {
  const [map, emissiveMap, normalMap, roughnessMap] = await Promise.all([d.map && setTexture(d.map, true), d.emissiveMap && setTexture(d.emissiveMap, true), d.normal && setTexture(d.normal), d.rough && setTexture(d.rough)]);
  const m = new THREE.MeshStandardMaterial({ name, color: d.color || '#ffffff', roughness: d.roughness ?? (roughnessMap ? 1 : 0.7), metalness: d.metalness ?? 0, vertexColors: vertex, side: THREE.DoubleSide });
  if (map) m.map = map; if (normalMap) m.normalMap = normalMap; if (roughnessMap) m.roughnessMap = roughnessMap;
  if (d.emissive) { m.emissive.set('#ffffff'); m.emissiveMap = emissiveMap || null; m.emissiveIntensity = d.emissive; if (!emissiveMap) m.emissive.set(d.color || '#ffffff'); }
  if (d.opacity != null || /graffiti|scrolling/i.test(name)) { m.transparent = true; m.opacity = d.opacity ?? 1; m.depthWrite = false; }
  return m;
}
async function applyMaterials(scene, setName) {
  const set = ASSETS.manifest.materialSets?.[setName]; if (!set) return;
  const cache = (matSets[setName] ||= new Map()), meshes = [];
  scene.traverse(m => { if (m.isMesh) meshes.push(m); });
  for (const mesh of meshes) {
    const name = mesh.material.name, d = set[name]; if (!d) continue;
    const vertex = !!d.vertex && !!mesh.geometry.attributes.color, key = name + vertex;
    if (!cache.has(key)) cache.set(key, makeMaterial(name, d, vertex));
    mesh.material = await cache.get(key);
    mesh.castShadow = !mesh.material.transparent; mesh.receiveShadow = true;
  }
}
async function loadHdri(name) {
  const def = ASSETS.manifest.hdri?.[name] || { src: name };
  try { const t = await new RGBELoader().loadAsync(url(def.src)); t.mapping = THREE.EquirectangularReflectionMapping; ASSETS.hdri[name] = t; }
  catch (e) { console.warn('hdri failed', name, e.message); }
}

// a normalised copy: front faces +x, wheels on y=0, centred, scaled to the real length
export function modelInstance(name, o = {}) {
  const A = ASSETS.models[name]; if (!A) return null;
  const def = A.def, inner = A.scene.clone(true), g = new THREE.Group(), pivot = new THREE.Group();
  pivot.add(inner); g.add(pivot);
  pivot.rotation.y = { '+z': Math.PI / 2, '-z': -Math.PI / 2, '-x': Math.PI, '+x': 0 }[def.front || '+x'];
  pivot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(pivot), size = box.getSize(new THREE.Vector3());
  const k = (o.length || def.length) ? (o.length || def.length) / size.x : (def.scale || 1);
  pivot.scale.setScalar(k); pivot.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(pivot), c = b2.getCenter(new THREE.Vector3());
  pivot.position.set(-c.x, -b2.min.y, -c.z);
  // materials: car paint with clear coat, see-through glass, chrome trim
  const paint = new THREE.MeshPhysicalMaterial({ color: o.color || def.color || '#c8303c', metalness: 0.9, roughness: 0.45, clearcoat: 1.0, clearcoatRoughness: 0.03 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0.25, roughness: 0, transmission: 0, transparent: true, opacity: o.tint ?? 0.25, depthWrite: false });
  const trim = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1.0, roughness: 0.3 });
  let tint = null;
  inner.traverse(m => {
    if (m.userData.night) m.visible = !!o.night;
    if (!m.isMesh) return; m.castShadow = !m.material.transparent; m.receiveShadow = true;
    if (def.materials && o.color && m.material.name === 'Car_Color') {   // repaint: a flat colour instead of the atlas swatch
      if (!tint) { tint = m.material.clone(); tint.map = null; tint.emissiveMap = null; tint.vertexColors = false; tint.color.set(o.color); tint.emissive.set(o.color); tint.emissiveIntensity = 0.12; }
      m.material = tint;
    }
    if ((def.paint || []).includes(m.name)) m.material = paint;
    else if ((def.glass || []).includes(m.name)) { m.material = glass; m.castShadow = false; m.renderOrder = 2; }
    else if ((def.trim || []).includes(m.name)) m.material = trim;
  });
  if (A.shadow) { // baked contact shadow under the car
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: A.shadow, blending: THREE.MultiplyBlending, toneMapped: false, transparent: true, premultipliedAlpha: true, depthWrite: false }));
    s.rotation.x = -Math.PI / 2; s.rotation.z = Math.PI / 2; s.scale.set(b2.getSize(new THREE.Vector3()).x * 1.15, b2.getSize(new THREE.Vector3()).z * 1.3, 1); s.position.y = 0.01; s.renderOrder = 1; g.add(s);
  }
  g.userData.seat = def.seat ? new THREE.Vector3(...def.seat) : null;
  g.userData.wheels = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].map(n => inner.getObjectByName(n)).filter(Boolean);
  return g;
}

export function hdriEnv(pmrem, name) { const t = ASSETS.hdri[name]; return t ? pmrem.fromEquirectangular(t).texture : null; }

// scenery model of a given kind (e.g. "tree_pine"), normalised: base on y=0, centred, scaled to def.height (m).
// Returns null if none is downloaded or the per-kind budget is used up, so callers fall back to procedural props.
const used = {};
const kindCount = {};
export function pickModel(kind, r) {
  const list = Object.entries(ASSETS.models).filter(([, A]) => A.def.kind === kind);
  if (!list.length) return null;
  const n = (kindCount[kind] = (kindCount[kind] || 0) + 1); // deterministic: same choice every time the world is rebuilt
  const [name, A] = list[r ? Math.floor(r() * list.length) % list.length : (n * 7 + 3) % list.length];
  const max = A.def.max ?? 80; used[name] = (used[name] || 0) + 1; if (used[name] > max) return null;
  if (!A.norm) {
    const box = new THREE.Box3().setFromObject(A.scene), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const k = A.def.height ? A.def.height / size.y : (A.def.scale || 1);
    A.norm = { k, off: new THREE.Vector3(-c.x * k, -box.min.y * k, -c.z * k) };
    A.scene.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; if (m.material?.map) m.material.map.anisotropy = 4; } });
  }
  const g = new THREE.Group(), inner = A.scene.clone(true);
  inner.scale.setScalar(A.norm.k); inner.position.copy(A.norm.off);
  if (A.def.rot) { const pivot = new THREE.Group(); pivot.rotation.y = THREE.MathUtils.degToRad(A.def.rot); pivot.add(inner); g.add(pivot); }   // engine props face +x
  else g.add(inner);
  g.userData.model = name; return g;
}
