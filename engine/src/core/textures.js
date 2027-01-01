import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

function shade(hex, f) {
  const c = new THREE.Color(hex);
  if (f >= 0) c.lerp(new THREE.Color('#ffffff'), f); else c.lerp(new THREE.Color('#000000'), -f);
  return '#' + c.getHexString();
}

export const STYLES = {
  brick:  { base: '#b5523b', trim: '#efe3cf', brick: true,  store: '#2f5d50' },
  brick2: { base: '#c46a3f', trim: '#f3ead8', brick: true,  store: '#7b2d2d' },
  cream:  { base: '#e8d9bd', trim: '#ffffff', brick: false, store: '#355c7d' },
  beige:  { base: '#d8b98f', trim: '#f6efe2', brick: false, store: '#8a3b2e' },
  teal:   { base: '#1fa39a', trim: '#f2f0e6', brick: true,  store: '#174b47' },
  tower:  { base: '#9fb1c4', trim: '#dfe7ef', brick: false, glass: true },
  grey:   { base: '#a9a49c', trim: '#e9e5dd', brick: false, store: '#4b4b55' },
  stone:  { base: '#b8ad98', trim: '#e3dccb', brick: true,  store: null, small: true },
  plaster:{ base: '#efe6d2', trim: '#8b5a3c', brick: false, store: null, small: true },
  mud:    { base: '#c9a46e', trim: '#a8834f', brick: false, store: null, small: true, dark: true },
  marble: { base: '#eeeae2', trim: '#ffffff', brick: false, store: null, small: true },
};

const facadeCache = new Map();
export function facade(styleName, cols, floors, seed = 1) {
  const key = `${styleName}|${cols}|${floors}|${seed % 3}`;
  if (facadeCache.has(key)) return facadeCache.get(key);
  const s = STYLES[styleName];
  const cw = 64, ch = 80, top = 26;
  const W = Math.max(1, cols) * cw, H = floors * ch + top;
  const r = rng(seed * 7919 + cols * 31 + floors);
  const tex = canvasTex(W, H, (g) => {
    g.fillStyle = s.base; g.fillRect(0, 0, W, H);
    const photo = (typeof window !== 'undefined') && window.__ASSET_IMG?.brick;
    if (s.brick && photo) {
      // real brick photo, recoloured to the building's colour (keeps the photo's light and mortar)
      const tile = 300;
      for (let y = 0; y < H; y += tile) for (let x = 0; x < W; x += tile) g.drawImage(photo, x, y, tile, tile);
      g.globalCompositeOperation = 'color'; g.fillStyle = s.base; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'soft-light'; g.fillStyle = s.base; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over';
    } else if (s.brick) {
      for (let y = 0; y < H; y += 7) {
        g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(0, y, W, 1);
        const off = (y / 7) % 2 ? 0 : 7;
        for (let x = off; x < W; x += 14) {
          g.fillStyle = `rgba(0,0,0,${0.03 + r() * 0.07})`; g.fillRect(x, y + 1, 13, 6);
        }
      }
    } else {
      for (let i = 0; i < W * H / 300; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.04})`; g.fillRect(r() * W, r() * H, 3, 3); }
    }
    // cornice
    g.fillStyle = s.trim; g.fillRect(0, 0, W, top - 6);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, top - 6, W, 6);
    for (let f = 0; f < floors; f++) {
      const y0 = top + f * ch;
      const ground = f === floors - 1 && s.store;
      for (let c = 0; c < cols; c++) {
        const x0 = c * cw;
        if (s.glass) {
          const gg = g.createLinearGradient(0, y0, 0, y0 + ch);
          gg.addColorStop(0, '#cfe0f2'); gg.addColorStop(1, '#5d7896');
          g.fillStyle = gg; g.fillRect(x0 + 4, y0 + 6, cw - 8, ch - 12);
          g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x0 + 4, y0 + 6, 6, ch - 12);
          continue;
        }
        if (ground) {
          g.fillStyle = s.store; g.fillRect(x0 + 2, y0 + 4, cw - 4, ch - 4);
          const gg = g.createLinearGradient(0, y0 + 26, 0, y0 + ch);
          gg.addColorStop(0, '#b9d1e6'); gg.addColorStop(1, '#41566e');
          g.fillStyle = gg; g.fillRect(x0 + 8, y0 + 28, cw - 16, ch - 30);
          // awning
          g.fillStyle = c % 2 ? '#e8e2d6' : s.store; g.fillRect(x0, y0 + 6, cw, 16);
          g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x0, y0 + 22, cw, 4);
          continue;
        }
        if (s.small && r() < 0.45) continue;
        if (s.dark) { g.fillStyle = '#3a2a1c'; g.fillRect(x0 + 22, y0 + 22, cw - 44, ch - 44); continue; }
        const wx = x0 + 15, wy = y0 + 14, ww = cw - 30, wh = ch - 30;
        g.fillStyle = s.trim; g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
        const lit = r() < 0.12, curtain = r() < 0.25;
        const gg = g.createLinearGradient(0, wy, 0, wy + wh);
        if (lit) { gg.addColorStop(0, '#ffe7a8'); gg.addColorStop(1, '#f0b860'); }
        else { gg.addColorStop(0, '#a8c6e6'); gg.addColorStop(1, '#2f4258'); }
        g.fillStyle = gg; g.fillRect(wx, wy, ww, wh);
        if (curtain) { g.fillStyle = '#e9dcc3'; g.fillRect(wx, wy, ww * 0.35, wh); }
        g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(wx + 2, wy + 2, 4, wh - 4);
        g.fillStyle = s.trim; g.fillRect(wx - 1, wy + wh / 2 - 1, ww + 2, 3);
        g.fillStyle = s.trim; g.fillRect(wx - 7, wy + wh + 4, ww + 14, 5);
        g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(wx - 7, wy + wh + 9, ww + 14, 3);
      }
    }
    // weathering: rain streaks under sills, stains, darker top edge
    for (let i = 0; i < W * H / 9000; i++) { const x = r() * W, y = top + r() * (H - top), len = 30 + r() * 120; const sg = g.createLinearGradient(0, y, 0, y + len); sg.addColorStop(0, `rgba(30,25,20,${0.08 + r() * 0.1})`); sg.addColorStop(1, 'rgba(30,25,20,0)'); g.fillStyle = sg; g.fillRect(x, y, 3 + r() * 8, len); }
    for (let f = 0; f < floors - 1; f++) for (let c = 0; c < cols; c++) { const x0 = c * cw + 12, y0 = top + f * ch + 72; const sg = g.createLinearGradient(0, y0, 0, y0 + 40); sg.addColorStop(0, 'rgba(20,18,16,0.16)'); sg.addColorStop(1, 'rgba(20,18,16,0)'); g.fillStyle = sg; g.fillRect(x0, y0, cw - 24, 40); }
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(60,50,40,${0.04 + r() * 0.05})`; g.beginPath(); g.ellipse(r() * W, top + r() * (H - top), 20 + r() * 60, 15 + r() * 40, r() * 3, 0, 7); g.fill(); }
    // grounding darkening
    const gd = g.createLinearGradient(0, H * 0.82, 0, H);
    gd.addColorStop(0, 'rgba(0,0,0,0)'); gd.addColorStop(1, 'rgba(20,10,30,0.35)');
    g.fillStyle = gd; g.fillRect(0, H * 0.82, W, H * 0.18);
  });
  facadeCache.set(key, tex);
  return tex;
}

export function textTex(lines, opts) {
  const { w = 1024, h = 256, bg = '#1f8f5a', fg = '#ffffff', font = 'Archivo Black', border = null, size = 90 } = opts;
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16); }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `${size}px "${font}", "Be Vietnam Pro"`;
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.1));
  });
}

// ---- real photo surfaces (Poly Haven CC0, downloaded by scripts/get_assets.py --polyhaven) ----
// PHOTO[kind] = { map, normal, rough: HTMLImageElement, k }. k = how many photo tiles fit in one procedural tile, so
// callers keep setting repeat in their own units. A world turns photos off with "real": false (setReal(false)).
export const PHOTO = {};
let REAL = true;
export const setReal = (on) => { REAL = on !== false; };
class ScaledRepeat extends THREE.Vector2 { constructor(k) { super(k, k); this.k = k; } set(x, y) { return super.set(x * this.k, y * this.k); } }
// one GPU upload per photo: every use is a clone sharing the image source, with its own tiling
const BASE = new Map();
function imgTex(img, srgb, repeat) {
  let base = BASE.get(img);
  if (!base) { base = new THREE.Texture(img); base.wrapS = base.wrapT = THREE.RepeatWrapping; base.anisotropy = 8; if (srgb) base.colorSpace = THREE.SRGBColorSpace; base.needsUpdate = true; BASE.set(img, base); }
  const t = base.clone(); if (repeat) t.repeat = repeat;
  return t;
}
// a photo texture for `kind` (or null when it isn't downloaded / photos are off). t.repeat.set() works in caller units.
export function photoTex(kind) {
  const P = REAL && PHOTO[kind]; if (!P?.map) return null;
  const t = imgTex(P.map, true, new ScaledRepeat(P.k || 1)); t.userData.pbr = kind; return t;
}
// after a world is built: every material whose map is a photo also gets its normal and roughness maps (same tiling)
export function applyPbr(scene) {
  scene.traverse(o => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      const kind = m?.map?.userData?.pbr; if (!kind || m.userData.pbrDone) continue;
      const P = PHOTO[kind];
      if (P.normal) { m.normalMap = imgTex(P.normal, false, m.map.repeat); m.normalScale = new THREE.Vector2(0.9, 0.9); m.bumpMap = null; }
      if (P.rough) { m.roughnessMap = imgTex(P.rough, false, m.map.repeat); m.roughness = 1; }
      m.userData.pbrDone = true; m.needsUpdate = true;
    }
  });
}

// tiled ground textures: grass | field | dirt | sand | mud | cobble | marble | snow | wood | carpet | stonefloor | asphalt
// (a real photo when one is downloaded for that kind, otherwise painted procedurally)
export function groundTex(kind, seed = 1, size = 512) {
  const ph = photoTex(kind); if (ph) return ph;
  const r = rng(seed * 131 + kind.length);
  const P = {
    grass: ['#6f9a45', '#5f8a3a', '#86ad55'], field: ['#c9b15a', '#b59c48', '#d8c272'], dirt: ['#9b7a55', '#8a6a48', '#ad8a62'],
    sand: ['#e6c98f', '#dcbb7c', '#f0d7a2'], mud: ['#6e5a45', '#5e4b39', '#7d6851'], cobble: ['#8d8a84', '#7b7872', '#a19d96'],
    marble: ['#ddd5c8', '#d0c7b8', '#e6dfd3'], snow: ['#dfe6ee', '#d2dbe6', '#eaf0f6'], wood: ['#9a6b43', '#875c38', '#ad7c50'],
    carpet: ['#8e1f2c', '#7a1925', '#a3283a'], asphalt: ['#6f7277', '#676a70', '#7a7d83'], stonefloor: ['#a8a196', '#958e84', '#bab3a8'],
  }[kind] || ['#888', '#777', '#999'];
  return canvasTex(size, size, (g) => {
    g.fillStyle = P[0]; g.fillRect(0, 0, size, size);
    if (kind === 'cobble' || kind === 'stonefloor' || kind === 'marble') {
      const n = kind === 'cobble' ? 16 : 8, cs = size / n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const off = kind === 'cobble' && y % 2 ? cs / 2 : 0;
        g.fillStyle = P[Math.floor(r() * 3)];
        if (kind === 'cobble') { g.beginPath(); g.roundRect(x * cs + off + 2, y * cs + 2, cs - 4, cs - 4, cs * 0.3); g.fill(); }
        else { g.fillRect(x * cs + 1, y * cs + 1, cs - 2, cs - 2); }
      }
      if (kind === 'marble') for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(120,110,100,0.12)'; g.lineWidth = 1.5; g.beginPath(); let x = r() * size, y = r() * size; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (r() - 0.5) * 60; y += (r() - 0.5) * 60; g.lineTo(x, y); } g.stroke(); }
      return;
    }
    if (kind === 'wood') { for (let y = 0; y < size; y += 32) { g.fillStyle = P[Math.floor(r() * 3)]; g.fillRect(0, y, size, 30); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y + 30, size, 2); } return; }
    if (kind === 'field') { for (let y = 0; y < size; y += 16) { g.fillStyle = P[1]; g.fillRect(0, y, size, 6); } }
    for (let i = 0; i < size * size / 40; i++) { g.fillStyle = P[Math.floor(r() * 3)]; const w = 2 + r() * 5; g.fillRect(r() * size, r() * size, w, w); }
    if (kind === 'asphalt') {
      for (let i = 0; i < size * size / 6; i++) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(20,20,24,${0.25 * r()})` : `rgba(210,210,215,${0.18 * r()})`; g.fillRect(r() * size, r() * size, 1.5, 1.5); }
      g.strokeStyle = 'rgba(30,30,34,0.45)'; g.lineWidth = 1.2; for (let i = 0; i < 6; i++) { g.beginPath(); let x = r() * size, y = r() * size; g.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 40; y += (r() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
      for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(40,40,46,0.18)'; g.beginPath(); g.ellipse(r() * size, r() * size, 20 + r() * 40, 10 + r() * 20, r() * 3, 0, 7); g.fill(); }
    }
    if (kind === 'grass') for (let i = 0; i < 600; i++) { g.fillStyle = 'rgba(40,70,25,0.25)'; g.fillRect(r() * size, r() * size, 2, 6); }
  }, { repeat: true });
}

export function softDot(color = '#ffffff', size = 128) {
  return canvasTex(size, size, (g) => {
    const rg = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    rg.addColorStop(0, color); rg.addColorStop(0.55, color + 'aa'); rg.addColorStop(1, color + '00');
    g.fillStyle = rg; g.fillRect(0, 0, size, size);
  });
}
