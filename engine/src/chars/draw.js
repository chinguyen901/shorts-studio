import * as THREE from 'three';
import { canvasTex } from '../core/textures.js';

// Flat 2D characters: big round head, dot eyes, bean body, stick limbs, thick dark outline.
// look = { skin, hair, hairColor, facial, hat, outfit, color, accent, item, itemText }
// Canvas 512x1024; head centre (256,250) r=150; shoulders y≈430; hips y≈700; feet y≈985.
const INK = '#1b1b22', LW = 10;
const CX = 256, CY = 250, R = 150;

function sf(g, fill, lw = LW) { if (fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = INK; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
function ln(g, pts, w = 13, c = INK) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
function dot(g, x, y, r, c = INK) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); }
function hand(g, x, y, skin) { g.beginPath(); g.arc(x, y, 17, 0, 7); sf(g, skin, 7); }

// ---------------- hair & facial hair ----------------
export function hair(g, style, color) {
  const c = color || '#6b4226';
  g.beginPath();
  switch (style) {
    case 'short': g.moveTo(CX - R * 0.98, CY - R * 0.05); g.bezierCurveTo(CX - R * 1.05, CY - R * 1.2, CX + R * 1.05, CY - R * 1.2, CX + R * 0.98, CY - R * 0.05); g.bezierCurveTo(CX + R * 0.8, CY - R * 0.5, CX - R * 0.8, CY - R * 0.5, CX - R * 0.98, CY - R * 0.05); break;
    case 'messy': g.moveTo(CX - R * 0.98, CY - R * 0.1); g.bezierCurveTo(CX - R * 1.1, CY - R * 1.2, CX + R * 1.1, CY - R * 1.25, CX + R * 0.98, CY - R * 0.15); g.bezierCurveTo(CX + R * 0.7, CY - R * 0.55, CX + R * 0.2, CY - R * 0.6, CX - R * 0.1, CY - R * 0.5); g.bezierCurveTo(CX - R * 0.45, CY - R * 0.62, CX - R * 0.8, CY - R * 0.5, CX - R * 0.98, CY - R * 0.1); break;
    case 'long': g.moveTo(CX - R * 1.0, CY + R * 0.9); g.bezierCurveTo(CX - R * 1.25, CY - R * 1.3, CX + R * 1.25, CY - R * 1.3, CX + R * 1.0, CY + R * 0.9); g.lineTo(CX + R * 0.75, CY + R * 0.9); g.bezierCurveTo(CX + R * 0.85, CY - R * 0.2, CX + R * 0.4, CY - R * 0.55, CX, CY - R * 0.55); g.bezierCurveTo(CX - R * 0.4, CY - R * 0.55, CX - R * 0.85, CY - R * 0.2, CX - R * 0.75, CY + R * 0.9); g.closePath(); break;
    case 'bun': g.arc(CX, CY - R * 1.05, R * 0.32, 0, 7); sf(g, c); g.beginPath(); g.moveTo(CX - R * 0.98, CY - R * 0.05); g.bezierCurveTo(CX - R * 1.05, CY - R * 1.15, CX + R * 1.05, CY - R * 1.15, CX + R * 0.98, CY - R * 0.05); g.bezierCurveTo(CX + R * 0.7, CY - R * 0.55, CX - R * 0.7, CY - R * 0.55, CX - R * 0.98, CY - R * 0.05); break;
    case 'curly': for (let k = 0; k < 9; k++) { const a = Math.PI * (1.0 + k / 8); g.moveTo(CX + Math.cos(a) * R * 0.95 + R * 0.28, CY + Math.sin(a) * R * 0.95); g.arc(CX + Math.cos(a) * R * 0.95, CY + Math.sin(a) * R * 0.95, R * 0.28, 0, 7); } break;
    case 'bald': case 'none': default: return;
  }
  sf(g, c);
}
export function facialHair(g, kind, color) {
  const c = color || '#5a3a22';
  if (kind === 'mustache') { g.beginPath(); g.ellipse(CX - 30, CY + 82, 34, 14, 0.2, 0, 7); sf(g, c, 6); g.beginPath(); g.ellipse(CX + 30, CY + 82, 34, 14, -0.2, 0, 7); sf(g, c, 6); }
  if (kind === 'beard' || kind === 'longbeard') { const L = kind === 'longbeard' ? 210 : 120; g.beginPath(); g.moveTo(CX - R * 0.85, CY + 30); g.quadraticCurveTo(CX - R * 0.6, CY + L + 40, CX, CY + L + 70); g.quadraticCurveTo(CX + R * 0.6, CY + L + 40, CX + R * 0.85, CY + 30); g.quadraticCurveTo(CX, CY + 150, CX - R * 0.85, CY + 30); sf(g, c, 8); }
}

// ---------------- hats ----------------
export const HATS = ['cap_back', 'flatcap', 'delivery_cap', 'beanie', 'none', 'police', 'helmet_ww2', 'helmet_ww2_grey', 'officer_cap', 'beret', 'crown', 'laurel', 'roman_helmet', 'greek_helmet', 'viking', 'knight', 'top_hat', 'cowboy', 'pharaoh', 'wizard', 'hardhat', 'chef', 'turban', 'hood', 'tricorne', 'bowler', 'cap', 'straw', 'samurai', 'halo'];
export function hat(g, kind, look) {
  const top = CY - R * 0.98, acc = look.accent;
  const dome = (fill, h = 0.42, ext = 1.0) => { g.beginPath(); g.moveTo(CX - R * ext, top + R * h); g.bezierCurveTo(CX - R * (ext + 0.1), top - R * 0.15, CX + R * (ext + 0.1), top - R * 0.15, CX + R * ext, top + R * h); g.closePath(); sf(g, fill); };
  switch (kind) {
    case 'police': dome('#f7f7f4'); g.beginPath(); g.rect(CX - R * 0.86, top + R * 0.36, R * 1.72, R * 0.2); sf(g, '#20242d'); g.beginPath(); g.ellipse(CX, top + R * 0.6, R * 0.9, R * 0.12, 0, 0, Math.PI); sf(g, '#14161c'); g.beginPath(); g.arc(CX, top + R * 0.2, R * 0.12, 0, 7); sf(g, '#e7b93c'); break;
    case 'officer_cap': dome(acc || '#6d7466'); g.beginPath(); g.rect(CX - R * 0.86, top + R * 0.36, R * 1.72, R * 0.2); sf(g, '#2b2b2b'); g.beginPath(); g.ellipse(CX, top + R * 0.6, R * 0.9, R * 0.12, 0, 0, Math.PI); sf(g, '#141414'); g.beginPath(); g.ellipse(CX, top + R * 0.2, R * 0.14, R * 0.08, 0, 0, 7); sf(g, '#c9c9c9', 6); break;
    case 'helmet_ww2': case 'helmet_ww2_grey': { const c = kind === 'helmet_ww2' ? '#5b6b3a' : '#5c6266'; g.beginPath(); g.moveTo(CX - R * 1.18, top + R * 0.62); g.bezierCurveTo(CX - R * 1.1, top - R * 0.45, CX + R * 1.1, top - R * 0.45, CX + R * 1.18, top + R * 0.62); g.closePath(); sf(g, c); ln(g, [[CX - R * 1.2, top + R * 0.62], [CX + R * 1.2, top + R * 0.62]], 12); break; }
    case 'beret': g.beginPath(); g.ellipse(CX + R * 0.15, top + R * 0.2, R * 1.0, R * 0.38, -0.12, 0, 7); sf(g, acc || '#22283a'); dot(g, CX + R * 0.15, top - R * 0.16, 8); break;
    case 'crown': g.beginPath(); g.moveTo(CX - R * 0.75, top + R * 0.45); g.lineTo(CX - R * 0.8, top - R * 0.35); g.lineTo(CX - R * 0.4, top + R * 0.05); g.lineTo(CX, top - R * 0.5); g.lineTo(CX + R * 0.4, top + R * 0.05); g.lineTo(CX + R * 0.8, top - R * 0.35); g.lineTo(CX + R * 0.75, top + R * 0.45); g.closePath(); sf(g, '#f2c230'); for (const x of [-0.4, 0, 0.4]) dot(g, CX + R * x, top + R * 0.25, 10, '#d1263a'); break;
    case 'laurel': for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a = Math.PI * (s > 0 ? -0.05 - k * 0.12 : 1.05 + k * 0.12); const x = CX + Math.cos(a) * R * 0.92, y = CY - R * 0.25 + Math.sin(a) * R * 0.75; g.beginPath(); g.ellipse(x, y, 22, 11, a + Math.PI / 2, 0, 7); sf(g, '#d4b23a', 5); } break;
    case 'roman_helmet': case 'greek_helmet': { const c = '#c99a3a'; g.beginPath(); g.moveTo(CX - R * 1.06, CY + R * 0.15); g.bezierCurveTo(CX - R * 1.15, top - R * 0.4, CX + R * 1.15, top - R * 0.4, CX + R * 1.06, CY + R * 0.15); g.lineTo(CX + R * 0.8, CY + R * 0.15); g.lineTo(CX + R * 0.75, CY - R * 0.35); g.lineTo(CX - R * 0.75, CY - R * 0.35); g.lineTo(CX - R * 0.8, CY + R * 0.15); g.closePath(); sf(g, c); if (kind === 'greek_helmet') { g.beginPath(); g.rect(CX - 8, CY - R * 0.35, 16, R * 0.5); sf(g, c, 6); }
      g.beginPath(); g.moveTo(CX - R * 0.9, top + R * 0.05); g.bezierCurveTo(CX - R * 0.6, top - R * 0.9, CX + R * 0.6, top - R * 0.9, CX + R * 0.9, top + R * 0.05); g.bezierCurveTo(CX + R * 0.5, top - R * 0.4, CX - R * 0.5, top - R * 0.4, CX - R * 0.9, top + R * 0.05); sf(g, acc || '#c8303c'); break; }
    case 'viking': dome('#8d939a', 0.5, 1.05); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(CX + s * R * 0.85, top + R * 0.3); g.quadraticCurveTo(CX + s * R * 1.5, top + R * 0.1, CX + s * R * 1.35, top - R * 0.65); g.quadraticCurveTo(CX + s * R * 1.2, top - R * 0.05, CX + s * R * 0.75, top + R * 0.05); sf(g, '#efe6cf'); } ln(g, [[CX - R * 1.05, top + R * 0.5], [CX + R * 1.05, top + R * 0.5]], 14); break;
    case 'knight': g.beginPath(); g.arc(CX, CY, R * 1.04, 0, 7); sf(g, '#a7adb5'); g.beginPath(); g.rect(CX - R * 0.7, CY - R * 0.05, R * 1.4, R * 0.16); sf(g, '#1b1b22', 6); for (let k = 0; k < 5; k++) dot(g, CX - R * 0.35 + k * R * 0.17, CY + R * 0.4, 6); break;
    case 'top_hat': g.beginPath(); g.rect(CX - R * 0.6, top - R * 0.8, R * 1.2, R * 1.2); sf(g, '#1d1d22'); g.beginPath(); g.rect(CX - R * 0.6, top + R * 0.1, R * 1.2, R * 0.18); sf(g, acc || '#7a1f2a', 6); g.beginPath(); g.ellipse(CX, top + R * 0.42, R * 1.0, R * 0.12, 0, 0, 7); sf(g, '#1d1d22'); break;
    case 'bowler': g.beginPath(); g.arc(CX, top + R * 0.38, R * 0.72, Math.PI, 0); sf(g, '#2a2420'); g.beginPath(); g.ellipse(CX, top + R * 0.4, R * 0.98, R * 0.12, 0, 0, 7); sf(g, '#2a2420'); break;
    case 'cowboy': g.beginPath(); g.ellipse(CX, top + R * 0.42, R * 1.4, R * 0.22, 0, 0, 7); sf(g, acc || '#8a5a32'); g.beginPath(); g.moveTo(CX - R * 0.7, top + R * 0.35); g.bezierCurveTo(CX - R * 0.75, top - R * 0.7, CX + R * 0.75, top - R * 0.7, CX + R * 0.7, top + R * 0.35); g.closePath(); sf(g, acc || '#8a5a32'); break;
    case 'pharaoh': { g.beginPath(); g.moveTo(CX - R * 1.25, CY + R * 1.0); g.lineTo(CX - R * 0.95, top + R * 0.2); g.bezierCurveTo(CX - R * 0.6, top - R * 0.4, CX + R * 0.6, top - R * 0.4, CX + R * 0.95, top + R * 0.2); g.lineTo(CX + R * 1.25, CY + R * 1.0); g.lineTo(CX + R * 0.85, CY + R * 1.0); g.lineTo(CX + R * 0.85, CY - R * 0.3); g.lineTo(CX - R * 0.85, CY - R * 0.3); g.lineTo(CX - R * 0.85, CY + R * 1.0); g.closePath(); g.save(); g.clip(); g.fillStyle = '#f2c230'; g.fillRect(0, 0, 512, 600); for (let y = 0; y < 600; y += 34) { g.fillStyle = '#2b4f9e'; g.fillRect(0, y, 512, 16); } g.restore(); sf(g, null); g.beginPath(); g.ellipse(CX, top + R * 0.05, 14, 22, 0, 0, 7); sf(g, '#f2c230', 6); break; }
    case 'wizard': g.beginPath(); g.moveTo(CX - R * 1.15, top + R * 0.45); g.lineTo(CX + R * 0.3, top - R * 1.6); g.lineTo(CX + R * 1.15, top + R * 0.45); g.closePath(); sf(g, acc || '#3b3f9c'); for (let k = 0; k < 4; k++) dot(g, CX - R * 0.3 + k * R * 0.25, top + R * (0.1 - k * 0.3), 7, '#f2d27a'); g.beginPath(); g.ellipse(CX, top + R * 0.45, R * 1.25, R * 0.14, 0, 0, 7); sf(g, acc || '#3b3f9c'); break;
    case 'hardhat': dome('#f5c518', 0.42); ln(g, [[CX - R * 1.15, top + R * 0.45], [CX + R * 1.15, top + R * 0.45]], 14); break;
    case 'chef': g.beginPath(); g.rect(CX - R * 0.6, top - R * 0.3, R * 1.2, R * 0.75); sf(g, '#fff'); for (const x of [-0.45, 0, 0.45]) { g.beginPath(); g.arc(CX + R * x, top - R * 0.35, R * 0.35, 0, 7); sf(g, '#fff'); } break;
    case 'turban': g.beginPath(); g.ellipse(CX, top + R * 0.1, R * 1.05, R * 0.6, 0, 0, 7); sf(g, acc || '#f0e6d2'); ln(g, [[CX - R * 0.9, top + R * 0.2], [CX + R * 0.8, top - R * 0.2]], 7); dot(g, CX, top + R * 0.25, 12, '#2b7ad9'); break;
    case 'hood': g.beginPath(); g.moveTo(CX - R * 1.2, CY + R * 1.1); g.bezierCurveTo(CX - R * 1.4, top - R * 0.9, CX + R * 1.4, top - R * 0.9, CX + R * 1.2, CY + R * 1.1); g.lineTo(CX + R * 0.88, CY + R * 1.1); g.bezierCurveTo(CX + R * 0.95, CY - R * 0.7, CX - R * 0.95, CY - R * 0.7, CX - R * 0.88, CY + R * 1.1); g.closePath(); sf(g, acc || '#5a4632'); break;
    case 'tricorne': g.beginPath(); g.moveTo(CX - R * 1.25, top + R * 0.35); g.quadraticCurveTo(CX, top - R * 0.9, CX + R * 1.25, top + R * 0.35); g.quadraticCurveTo(CX, top + R * 0.1, CX - R * 1.25, top + R * 0.35); sf(g, '#1d1d22'); ln(g, [[CX - R * 1.1, top + R * 0.3], [CX + R * 1.1, top + R * 0.3]], 7, '#d9b44c'); break;
    case 'cap_back': {   // a snapback worn backwards: the strap arch at the front, the brim sticking out behind
      const col = look.hatColor || acc || '#d5332a', dark = look.brimColor || col;
      g.beginPath(); g.moveTo(CX - R * 0.85, CY - R * 0.45); g.bezierCurveTo(CX - R * 1.55, CY - R * 0.5, CX - R * 1.6, CY + R * 0.2, CX - R * 1.12, CY + R * 0.12);
      g.quadraticCurveTo(CX - R * 1.0, CY - R * 0.2, CX - R * 0.8, CY - R * 0.3); g.closePath(); sf(g, dark);
      g.beginPath(); g.moveTo(CX - R * 1.04, CY - R * 0.36); g.bezierCurveTo(CX - R * 1.12, CY - R * 1.38, CX + R * 1.12, CY - R * 1.38, CX + R * 1.04, CY - R * 0.36);
      g.quadraticCurveTo(CX, CY - R * 0.74, CX - R * 1.04, CY - R * 0.36); g.closePath(); sf(g, col);
      g.beginPath(); g.arc(CX + R * 0.12, CY - R * 0.62, R * 0.27, Math.PI, 0); g.closePath(); sf(g, look.hairColor || '#17151a', 7);
      ln(g, [[CX - R * 0.17, CY - R * 0.61], [CX + R * 0.41, CY - R * 0.61]], 15, col);
      dot(g, CX, CY - R * 1.12, 11, dark);
      break;
    }
    case 'cap': g.beginPath(); g.arc(CX, top + R * 0.42, R * 0.92, Math.PI, 0); sf(g, look.hatColor || acc || '#c8303c'); g.beginPath(); g.ellipse(CX + R * 0.75, top + R * 0.42, R * 0.6, R * 0.1, 0, 0, 7); sf(g, look.brimColor || look.hatColor || acc || '#c8303c'); break;
    case 'straw': g.beginPath(); g.ellipse(CX, top + R * 0.42, R * 1.5, R * 0.2, 0, 0, 7); sf(g, '#e2c25e'); g.beginPath(); g.arc(CX, top + R * 0.4, R * 0.7, Math.PI, 0); sf(g, '#e2c25e'); ln(g, [[CX - R * 0.7, top + R * 0.3], [CX + R * 0.7, top + R * 0.3]], 14, acc || '#c8303c'); break;
    case 'samurai': dome('#2a2a30', 0.5, 1.1); g.beginPath(); g.moveTo(CX - R * 0.5, top); g.lineTo(CX - R * 0.9, top - R * 0.8); g.lineTo(CX - R * 0.25, top - R * 0.1); g.moveTo(CX + R * 0.5, top); g.lineTo(CX + R * 0.9, top - R * 0.8); g.lineTo(CX + R * 0.25, top - R * 0.1); sf(g, '#e0b44c', 7); break;
    case 'flatcap': g.beginPath(); g.moveTo(CX - R * 1.02, top + R * 0.5); g.bezierCurveTo(CX - R * 1.0, top - R * 0.2, CX + R * 0.9, top - R * 0.25, CX + R * 1.05, top + R * 0.35); g.quadraticCurveTo(CX + R * 1.25, top + R * 0.5, CX + R * 0.9, top + R * 0.6); g.lineTo(CX - R * 1.02, top + R * 0.55); g.closePath(); sf(g, acc || '#6b6b70'); for (let k = 0; k < 4; k++) ln(g, [[CX - R * 0.7 + k * R * 0.4, top + R * 0.05], [CX - R * 0.6 + k * R * 0.4, top + R * 0.45]], 4, 'rgba(0,0,0,0.25)'); break;
    case 'delivery_cap': dome(acc || '#8a6232', 0.5, 1.0); g.beginPath(); g.ellipse(CX + R * 0.35, top + R * 0.55, R * 0.85, R * 0.13, 0.05, 0, Math.PI); sf(g, '#5a3f20'); g.beginPath(); g.rect(CX + R * 0.25, top + R * 0.05, R * 0.38, R * 0.26); sf(g, '#f2c230', 5); break;
    case 'beanie': g.beginPath(); g.arc(CX, top + R * 0.55, R * 0.98, Math.PI, 0); sf(g, acc || '#2b4f9e'); g.beginPath(); g.rect(CX - R * 1.0, top + R * 0.4, R * 2.0, R * 0.22); sf(g, acc || '#2b4f9e'); break;
    case 'halo': g.beginPath(); g.ellipse(CX, top - R * 0.3, R * 0.8, R * 0.2, 0, 0, 7); g.strokeStyle = '#f5d76e'; g.lineWidth = 16; g.stroke(); break;
  }
}

// ---------------- outfits (torso + legs) ----------------
export const OUTFITS = ['mime', 'jacket', 'blouse', 'delivery', 'shirt', 'suit', 'police_vest', 'uniform_ww2', 'uniform_grey', 'toga', 'armor', 'tunic', 'robe', 'dress', 'labcoat', 'overalls', 'king_robe', 'peasant', 'kimono', 'sailor', 'hoodie', 'chiton'];
export function outfit(g, kind, look, skin) {
  const col = look.color, acc = look.accent;
  const torso = (fill, x = 168, y = 395, w = 176, h = 330, r = 70) => { g.beginPath(); g.roundRect(x, y, w, h, r); sf(g, fill); };
  const legs = (y0 = 700, c = INK) => { ln(g, [[226, y0], [214, 975]], 15, c); ln(g, [[288, y0], [300, 975]], 15, c); };
  const shoes = (c = '#20242d') => { for (const x of [200, 314]) { g.beginPath(); g.ellipse(x, 982, 34, 15, 0, 0, 7); sf(g, c); } };
  const skirt = (fill, len = 900, flare = 70) => { g.beginPath(); g.moveTo(180, 520); g.lineTo(332, 520); g.lineTo(332 + flare, len); g.lineTo(180 - flare, len); g.closePath(); sf(g, fill); };
  switch (kind) {
    case 'suit': torso(col || '#2f3644'); g.beginPath(); g.moveTo(222, 405); g.lineTo(256, 470); g.lineTo(290, 405); g.closePath(); sf(g, '#fff', 6); g.beginPath(); g.moveTo(248, 420); g.lineTo(264, 420); g.lineTo(260, 560); g.lineTo(256, 580); g.lineTo(252, 560); g.closePath(); sf(g, acc || '#c0392b', 6); break;
    case 'police_vest': torso('#2c3442'); g.beginPath(); g.roundRect(178, 410, 156, 290, 56); sf(g, '#cdf03c'); for (const y of [560, 625]) { g.beginPath(); g.rect(180, y, 152, 20); sf(g, '#d3d7de'); } ln(g, [[256, 412], [256, 698]], 6); g.beginPath(); g.rect(208, 452, 30, 22); sf(g, '#e7b93c'); break;
    case 'uniform_ww2': case 'uniform_grey': { const c = kind === 'uniform_ww2' ? (col || '#6b6a45') : (col || '#6c7276'); torso(c); ln(g, [[256, 405], [256, 700]], 6); for (const y of [470, 540, 610]) dot(g, 256, y, 7, '#c9b26a'); g.beginPath(); g.rect(170, 600, 172, 26); sf(g, kind === 'uniform_ww2' ? '#8a7a4a' : '#2b2b2b', 7); for (const x of [210, 302]) { g.beginPath(); g.rect(x - 26, 470, 52, 40); sf(g, c, 6); } break; }
    case 'toga': case 'chiton': torso(col || '#f4efe4'); skirt(col || '#f4efe4', 880, 40); g.beginPath(); g.moveTo(180, 420); g.quadraticCurveTo(260, 560, 335, 690); g.lineTo(335, 640); g.quadraticCurveTo(270, 520, 215, 405); g.closePath(); sf(g, acc || (kind === 'toga' ? '#9c1f2e' : '#2b5aa8'), 7); break;
    case 'armor': torso('#7a4a2a'); g.beginPath(); g.roundRect(180, 405, 152, 220, 50); sf(g, col || '#c99a3a'); ln(g, [[210, 470], [256, 500], [302, 470]], 6); for (let k = 0; k < 6; k++) { g.beginPath(); g.rect(180 + k * 26, 625, 24, 75); sf(g, acc || '#7a4a2a', 6); } break;
    case 'tunic': torso(col || '#7a5a3a'); g.beginPath(); g.rect(170, 590, 172, 24); sf(g, '#3a2a1e', 7); dot(g, 256, 602, 10, '#c9a24a'); break;
    case 'peasant': torso(col || '#a88a5c'); g.beginPath(); g.moveTo(205, 405); g.lineTo(256, 450); g.lineTo(307, 405); sf(g, null, 7); g.beginPath(); g.rect(170, 610, 172, 18); sf(g, '#5a3b26', 6); break;
    case 'robe': torso(col || '#4a3f8c'); skirt(col || '#4a3f8c', 900, 60); ln(g, [[256, 410], [256, 880]], 6); g.beginPath(); g.rect(178, 560, 156, 20); sf(g, acc || '#e0b44c', 6); break;
    case 'king_robe': skirt(col || '#9c1f2e', 910, 90); torso(col || '#9c1f2e'); g.beginPath(); g.roundRect(160, 392, 192, 70, 30); sf(g, '#f6f3ee'); for (let k = 0; k < 7; k++) dot(g, 175 + k * 27, 428, 5); ln(g, [[256, 470], [256, 900]], 10, '#e0b44c'); break;
    case 'dress': torso(col || '#d1495b', 190, 400, 132, 170, 50); skirt(col || '#d1495b', 860, 80); break;
    case 'labcoat': torso('#7aa7d9'); g.beginPath(); g.roundRect(160, 398, 192, 360, 60); sf(g, '#f8f8f6'); ln(g, [[256, 410], [256, 750]], 6); g.beginPath(); g.rect(285, 470, 40, 30); sf(g, '#f8f8f6', 6); ln(g, [[296, 470], [296, 450]], 5, '#2b5aa8'); break;
    case 'overalls': torso(col || '#d9534f'); g.beginPath(); g.roundRect(186, 500, 140, 220, 30); sf(g, '#3d6aa8'); for (const x of [200, 312]) ln(g, [[x, 410], [x, 505]], 12, '#3d6aa8'); break;
    case 'kimono': skirt(col || '#2b4f8e', 900, 30); torso(col || '#2b4f8e'); g.beginPath(); g.moveTo(206, 400); g.lineTo(290, 560); g.lineTo(306, 400); sf(g, '#f4efe4', 7); g.beginPath(); g.rect(170, 560, 172, 50); sf(g, acc || '#c8303c', 7); break;
    case 'sailor': torso('#f4f4f2'); g.beginPath(); g.moveTo(180, 405); g.lineTo(332, 405); g.lineTo(300, 470); g.lineTo(212, 470); g.closePath(); sf(g, '#22346a', 7); g.beginPath(); g.moveTo(238, 470); g.lineTo(274, 470); g.lineTo(256, 510); g.closePath(); sf(g, '#c8303c', 6); break;
    case 'hoodie': torso(col || '#3f4a5a'); if (look.chibi) ln(g, [[256, 420], [256, 715]], 7); g.beginPath(); g.rect(205, 590, 102, 60); sf(g, col || '#3f4a5a', 6); ln(g, [[238, 415], [236, 480]], 5, '#f4f4f2'); ln(g, [[274, 415], [276, 480]], 5, '#f4f4f2'); break;
    case 'mime': { torso('#ffffff'); g.save(); g.beginPath(); g.roundRect(168, 395, 176, 330, 70); g.clip(); for (let y = 410; y < 730; y += 44) { g.fillStyle = '#1d1a1f'; g.fillRect(150, y, 220, 20); } g.restore(); g.beginPath(); g.roundRect(168, 395, 176, 330, 70); sf(g, null); for (const x of [208, 304]) ln(g, [[x, 400], [x, 720]], 10, acc || '#c8303c'); break; }
    case 'jacket': torso(col || '#5c6b3c'); ln(g, [[256, 405], [256, 720]], 6); for (const y of [470, 540, 610, 680]) { g.beginPath(); g.arc(262, y, 7, 0, 7); g.fillStyle = '#2b2b2b'; g.fill(); } for (const x of [208, 304]) { g.beginPath(); g.rect(x - 28, 560, 56, 46); sf(g, col || '#5c6b3c', 6); } g.beginPath(); g.moveTo(205, 400); g.lineTo(256, 450); g.lineTo(307, 400); sf(g, null, 7); break;
    case 'blouse': torso(col || '#d12c2c'); g.beginPath(); g.moveTo(220, 398); g.lineTo(256, 440); g.lineTo(292, 398); sf(g, '#f4efe4', 6); if (look.lanyard !== false) { ln(g, [[230, 410], [250, 540]], 4, '#2b4f9e'); ln(g, [[282, 410], [262, 540]], 4, '#2b4f9e'); g.beginPath(); g.rect(236, 540, 40, 52); sf(g, '#ffffff', 5); } break;
    case 'delivery': torso(col || '#8a6232'); ln(g, [[200, 410], [312, 640]], 18, '#3a2a1e'); g.beginPath(); g.rect(214, 470, 44, 30); sf(g, '#f2c230', 5); break;
    case 'vest_brown': torso(col || '#8a6232'); break;
    default: torso(col || '#9fc8ec');
  }
}

// ---------------- items held in a hand ----------------
export function item(g, kind, x, y, look) {
  switch (kind) {
    case 'spear': ln(g, [[x, y + 260], [x, y - 330]], 10, '#6b4a2d'); g.beginPath(); g.moveTo(x - 20, y - 320); g.lineTo(x, y - 400); g.lineTo(x + 20, y - 320); g.closePath(); sf(g, '#c9ccd2', 6); break;
    case 'flute': ln(g, [[x, y + 150], [x, y - 150]], 17, '#c9a25a'); for (const k of [-70, -20, 30, 80]) { g.beginPath(); g.arc(x, y + k, 5, 0, 7); g.fillStyle = '#5a3d17'; g.fill(); } break;
    case 'sword': g.beginPath(); g.rect(x - 9, y - 260, 18, 240); sf(g, '#d8dde3', 6); ln(g, [[x - 40, y - 20], [x + 40, y - 20]], 12, '#c99a3a'); break;
    case 'torch': ln(g, [[x, y + 120], [x, y - 140]], 14, '#6b4a2d'); g.beginPath(); g.moveTo(x - 30, y - 140); g.quadraticCurveTo(x - 10, y - 260, x, y - 300); g.quadraticCurveTo(x + 15, y - 240, x + 30, y - 140); g.closePath(); g.fillStyle = '#ff9a2c'; g.fill(); g.beginPath(); g.ellipse(x, y - 175, 14, 34, 0, 0, 7); g.fillStyle = '#ffe27a'; g.fill(); break;
    case 'scroll': g.beginPath(); g.rect(x - 70, y - 40, 140, 80); sf(g, '#efe2bf', 7); for (const xx of [x - 70, x + 70]) { g.beginPath(); g.ellipse(xx, y, 14, 46, 0, 0, 7); sf(g, '#e2cf9e', 6); } break;
    case 'sign': ln(g, [[x, y + 100], [x, y - 200]], 12, '#6b4a2d'); g.beginPath(); g.rect(x - 110, y - 330, 220, 140); sf(g, '#f4f1e8', 8); g.fillStyle = INK; g.font = 'bold 44px "Archivo Black", "Be Vietnam Pro", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; (look.itemText || '!').split('\n').forEach((l, i, a) => g.fillText(l, x, y - 260 + (i - (a.length - 1) / 2) * 48)); break;
    case 'cup': g.beginPath(); g.rect(x - 22, y - 30, 44, 54); sf(g, '#f4f1e8', 7); break;
    case 'shield': g.beginPath(); g.arc(x, y, 95, 0, 7); sf(g, look.accent || '#9c1f2e'); g.beginPath(); g.arc(x, y, 28, 0, 7); sf(g, '#c99a3a'); break;
    case 'flag': ln(g, [[x, y + 80], [x, y - 320]], 10, '#6b4a2d'); g.beginPath(); g.rect(x, y - 320, 150, 95); sf(g, look.accent || '#c8303c', 7); break;
    case 'binoculars': for (const dx of [-26, 26]) { g.beginPath(); g.roundRect(x + dx - 22, y - 30, 44, 64, 10); sf(g, '#2b2b2b', 7); } break;
    case 'pump': g.beginPath(); g.rect(x - 20, y - 10, 40, 150); sf(g, '#8a8f96', 7); ln(g, [[x, y - 10], [x, y - 70]], 10); ln(g, [[x - 40, y - 70], [x + 40, y - 70]], 12); break;
    case 'staff': ln(g, [[x, y + 280], [x, y - 360]], 14, '#6b4a2d'); g.beginPath(); g.arc(x, y - 380, 30, 0, 7); sf(g, look.accent || '#7fd8ff'); break;
    case 'trident': ln(g, [[x, y + 260], [x, y - 330]], 11, '#d9a93a'); for (const dx of [-36, 0, 36]) ln(g, [[x + dx, y - 330], [x + dx, y - 420]], 9, '#d9a93a'); ln(g, [[x - 36, y - 330], [x + 36, y - 330]], 9, '#d9a93a'); break;
    case 'lightning': g.beginPath(); g.moveTo(x - 20, y - 200); g.lineTo(x + 30, y - 110); g.lineTo(x, y - 110); g.lineTo(x + 40, y - 10); g.lineTo(x - 30, y - 120); g.lineTo(x, y - 120); g.closePath(); sf(g, '#ffe27a', 7); break;
    case 'book': g.beginPath(); g.rect(x - 50, y - 60, 100, 120); sf(g, look.accent || '#8e2b2b', 7); break;
    case 'phone': g.beginPath(); g.roundRect(x - 26, y - 50, 52, 96, 10); sf(g, '#222', 7); break;
    case 'gun': g.beginPath(); g.rect(x - 10, y - 200, 22, 230); sf(g, '#4a3a2a', 7); ln(g, [[x, y - 200], [x, y - 300]], 10, '#333'); break;
    case 'mic': g.save(); g.rotate(-0.25); ln(g, [[0, 20], [0, -110]], 16, '#2a2a30'); g.beginPath(); g.arc(0, -125, 26, 0, 7); sf(g, '#3a3a42', 7); g.beginPath(); g.rect(-34, -98, 68, 46); sf(g, look.accent || '#ffffff', 7); g.fillStyle = '#d62c2c'; g.font = 'bold 26px "Archivo Black", "Be Vietnam Pro", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((look.itemText || 'CH 6').slice(0, 5), 0, -75); g.restore(); break;
    case 'wrench': g.beginPath(); g.rect(-9, -150, 18, 170); sf(g, '#9aa1ab', 7); g.beginPath(); g.arc(0, -165, 26, 0.6, Math.PI * 2 - 0.6 + Math.PI); sf(g, '#9aa1ab', 7); break;
    case 'hammer': g.beginPath(); g.rect(-9, -170, 18, 190); sf(g, '#8a5a32', 7); g.beginPath(); g.roundRect(-46, -200, 92, 36, 6); sf(g, '#7d838c', 7); break;
    case 'shovel': ln(g, [[0, 40], [0, -60]], 14, '#8a5a32'); ln(g, [[0, 40], [0, 260]], 14, '#8a5a32'); g.beginPath(); g.moveTo(-36, 260); g.lineTo(36, 260); g.lineTo(28, 340); g.quadraticCurveTo(0, 370, -28, 340); g.closePath(); sf(g, '#8d939c', 7); break;
    case 'broom': ln(g, [[0, -80], [0, 260]], 12, '#b07a45'); g.beginPath(); g.moveTo(-40, 260); g.lineTo(40, 260); g.lineTo(55, 340); g.lineTo(-55, 340); g.closePath(); sf(g, '#d9b45a', 7); break;
    case 'newspaper': g.beginPath(); g.rect(-90, -70, 180, 140); sf(g, '#f2efe6', 7); for (let k = 0; k < 6; k++) ln(g, [[-70, -40 + k * 20], [70 - (k % 2) * 30, -40 + k * 20]], 5, '#8a8a8a'); break;
    case 'camera': g.beginPath(); g.roundRect(-50, -40, 100, 70, 10); sf(g, '#2b2b30', 7); g.beginPath(); g.arc(0, -5, 22, 0, 7); sf(g, '#5a6a7a', 6); break;
    case 'coffee': g.beginPath(); g.moveTo(-22, -40); g.lineTo(22, -40); g.lineTo(17, 20); g.lineTo(-17, 20); g.closePath(); sf(g, '#f4f1e8', 7); g.beginPath(); g.rect(-22, -25, 44, 18); sf(g, '#8a5a32', 5); break;
    case 'clipboard': g.beginPath(); g.rect(-55, -80, 110, 140); sf(g, '#b07a45', 7); g.beginPath(); g.rect(-42, -60, 84, 110); sf(g, '#ffffff', 5); break;
    case 'gloves': break;
    case 'money': g.beginPath(); g.rect(x - 60, y - 30, 120, 60); sf(g, '#7dbb6a', 7); dot(g, x, y, 14, '#4f8a3e'); break;
  }
}

