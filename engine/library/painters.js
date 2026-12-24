// Canvas2D painted surfaces for the set library. All deterministic.
// Adapted from cartoon-short-kit/engine/paint.js (shared with the user; no licence file in that kit - it says it
// builds on github.com/mromidev/claude-animated-shorts, MIT).
import * as THREE from 'three';

export const rand = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
const blob = (g, x, y, rx, ry, color, rot = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, 7); g.fill(); };

/** canvas -> repeating colour texture */
export const tex = (c, rx = 1, ry = 1) => {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
/** standard material from a painter canvas */
export const mat = (c, rx = 1, ry = 1, o = {}) => new THREE.MeshStandardMaterial({ map: tex(c, rx, ry), roughness: 0.85, ...o });

export function planks(seed = 1) {
  const [c, g] = cv(512, 512), r = rand(seed), w = 64;
  for (let i = 0; i < 8; i++) {
    const L = 52 + r() * 10, H = 30 + r() * 6;
    g.fillStyle = hsl(H, 42, L); g.fillRect(i * w, 0, w, 512);
    for (let k = 0; k < 14; k++) { g.strokeStyle = hsl(H - 4, 40, L - 10 - r() * 8, 0.5); g.lineWidth = 1 + r() * 2; g.beginPath(); const x = i * w + 4 + r() * (w - 8); g.moveTo(x, 0); g.bezierCurveTo(x + r() * 6 - 3, 170, x + r() * 6 - 3, 340, x + r() * 4 - 2, 512); g.stroke(); }
    const cut = r() * 512; g.fillStyle = 'rgba(40,24,14,.9)'; g.fillRect(i * w, cut, w, 4);
    for (const y of [cut - 18, cut + 18]) { blob(g, i * w + w * 0.3, y, 2.6, 2.6, '#2b2620'); blob(g, i * w + w * 0.7, y, 2.6, 2.6, '#2b2620'); }
    g.fillStyle = 'rgba(30,18,10,.95)'; g.fillRect(i * w, 0, 3, 512);
    if (r() < 0.5) blob(g, i * w + w / 2, r() * 512, 5, 9, hsl(H, 40, L - 16, 0.8));
  }
  return c;
}

export function beam(seed = 2) {
  const [c, g] = cv(256, 512), r = rand(seed);
  g.fillStyle = hsl(30, 40, 40); g.fillRect(0, 0, 256, 512);
  for (let k = 0; k < 40; k++) { g.strokeStyle = hsl(27, 40, 32 - r() * 10, 0.45); g.lineWidth = 1 + r() * 3; g.beginPath(); const x = r() * 256; g.moveTo(x, 0); g.bezierCurveTo(x + 8, 170, x - 8, 340, x + r() * 10 - 5, 512); g.stroke(); }
  return c;
}

/** a wet pile: dark lower part, moss, rot holes, pale fungus */
export function rotten(seed = 3) {
  const [c, g] = cv(256, 1024), r = rand(seed);
  const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, '#6b4a2e'); gr.addColorStop(0.45, '#4f3722'); gr.addColorStop(0.8, '#33281c'); gr.addColorStop(1, '#22231a');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 1024);
  for (let k = 0; k < 50; k++) { g.strokeStyle = `rgba(20,12,6,${0.3 + r() * 0.4})`; g.lineWidth = 1 + r() * 3; g.beginPath(); const x = r() * 256; g.moveTo(x, 0); g.bezierCurveTo(x + 10, 300, x - 10, 700, x + r() * 10 - 5, 1024); g.stroke(); }
  for (let i = 0; i < 260; i++) blob(g, r() * 256, 650 + Math.pow(r(), 0.6) * 374, 4 + r() * 12, 3 + r() * 6, hsl(85 + r() * 25, 45, 26 + r() * 14, 0.85));
  for (let i = 0; i < 9; i++) blob(g, r() * 256, 200 + r() * 760, 10 + r() * 26, 18 + r() * 50, '#120c08');
  for (let i = 0; i < 40; i++) blob(g, r() * 256, 150 + r() * 700, 2 + r() * 4, 2 + r() * 3, `rgba(226,214,180,${0.5 + r() * 0.4})`);
  return c;
}

export function stone(seed = 4, hue = 36, sat = 14, lig = 66) {
  const [c, g] = cv(512, 512), r = rand(seed), bw = 128, bh = 64;
  g.fillStyle = '#4a4238'; g.fillRect(0, 0, 512, 512);
  for (let row = 0; row < 8; row++) for (let col = -1; col < 5; col++) {
    const x = col * bw + (row % 2) * bw / 2, y = row * bh, L = lig - 6 + r() * 12;
    g.fillStyle = hsl(hue + r() * 8 - 4, sat, L); g.beginPath(); g.roundRect(x + 3, y + 3, bw - 6, bh - 6, 6); g.fill();
    g.fillStyle = hsl(hue, sat, L + 7, 0.6); g.fillRect(x + 6, y + 5, bw - 14, 5);
    g.fillStyle = hsl(hue, sat, L - 12, 0.5); g.fillRect(x + 6, y + bh - 10, bw - 12, 5);
    for (let k = 0; k < 6; k++) blob(g, x + r() * bw, y + r() * bh, 2 + r() * 5, 1 + r() * 3, hsl(hue, sat, L - 8 - r() * 8, 0.6));
  }
  return c;
}

/** moss and ivy painted over another surface */
export function mossy(base, seed = 5, amt = 1) {
  const [c, g] = cv(base.width, base.height), r = rand(seed); g.drawImage(base, 0, 0);
  for (let i = 0; i < 500 * amt; i++) blob(g, r() * c.width, c.height * (0.4 + 0.6 * Math.pow(r(), 0.5)), 4 + r() * 10, 3 + r() * 6, hsl(90 + r() * 30, 40, 28 + r() * 16, 0.85));
  for (let s = 0; s < 8 * amt; s++) {
    let x = r() * c.width, y = c.height;
    for (let k = 0; k < 40; k++) { x += (r() - 0.5) * 18; y -= 8 + r() * 6; blob(g, x, y, 7, 5, hsl(100 + r() * 20, 45, 30 + r() * 15), r() * 3); }
  }
  return c;
}

export function grass(seed = 6) {
  const [c, g] = cv(512, 512), r = rand(seed);
  g.fillStyle = '#6fa04a'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 90; i++) blob(g, r() * 512, r() * 512, 20 + r() * 50, 12 + r() * 30, hsl(85 + r() * 20, 42, 38 + r() * 14, 0.5), r() * 3);
  for (let i = 0; i < 1400; i++) { const x = r() * 512, y = r() * 512; g.strokeStyle = hsl(80 + r() * 30, 45, 30 + r() * 25, 0.9); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 4 - 2, y - 5 - r() * 7); g.stroke(); }
  for (let i = 0; i < 30; i++) blob(g, r() * 512, r() * 512, 2.5, 2.5, ['#f3e27a', '#ffffff', '#e8a0c0'][i % 3]);
  return c;
}

export function dirt(seed = 7) {
  const [c, g] = cv(512, 512), r = rand(seed);
  g.fillStyle = '#a88a62'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 300; i++) blob(g, r() * 512, r() * 512, 3 + r() * 14, 2 + r() * 8, hsl(30 + r() * 10, 25, 40 + r() * 25, 0.6), r() * 3);
  return c;
}

export function plaster(seed = 8, hue = 40) {
  const [c, g] = cv(256, 256), r = rand(seed);
  g.fillStyle = hsl(hue, 40, 82); g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) blob(g, r() * 256, r() * 256, 10 + r() * 30, 6 + r() * 16, hsl(hue, 30, 72 + r() * 8, 0.5));
  g.fillStyle = hsl(hue, 20, 55, 0.5); g.fillRect(0, 236, 256, 20);
  return c;
}

export function roof(seed = 9) {
  const [c, g] = cv(256, 256), r = rand(seed);
  g.fillStyle = '#7b2e1c'; g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const x = col * 32 + (row % 2) * 16, y = row * 32; g.fillStyle = hsl(12 + r() * 8, 58, 42 + r() * 10);
    g.beginPath(); g.ellipse(x + 16, y + 16, 14, 17, 0, 0, Math.PI); g.lineTo(x + 2, y); g.fill();
    g.fillStyle = 'rgba(255,220,180,.25)'; g.fillRect(x + 6, y + 2, 5, 22);
  }
  return c;
}

export function marble(seed = 10) {
  const [c, g] = cv(256, 512), r = rand(seed);
  g.fillStyle = '#efe7d6'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(160,140,110,.25)'; g.fillRect(i * 32 + 2, 0, 6, 512); }
  for (let k = 0; k < 10; k++) { g.strokeStyle = 'rgba(150,140,130,.35)'; g.lineWidth = 1.5; g.beginPath(); let x = r() * 256, y = 0; g.moveTo(x, y); while (y < 512) { x += r() * 30 - 15; y += 20 + r() * 30; g.lineTo(x, y); } g.stroke(); }
  return c;
}

/** a hanging cloth banner; `text` is optional */
export function banner(color = '#b8282b', text = '') {
  const [c, g] = cv(256, 512);
  g.fillStyle = color; g.fillRect(0, 0, 256, 512);
  g.fillStyle = 'rgba(0,0,0,.18)'; for (let i = 0; i < 5; i++) g.fillRect(20 + i * 50, 0, 12, 512);
  g.strokeStyle = '#e6b84a'; g.lineWidth = 12; g.strokeRect(14, 14, 228, 484);
  g.lineWidth = 9; g.beginPath(); g.arc(128, 180, 60, 0, 7); g.stroke();
  g.fillStyle = '#e6b84a'; g.textAlign = 'center'; g.font = 'bold 56px "Archivo Black", serif'; if (text) g.fillText(text, 128, 320, 200);
  return c;
}
