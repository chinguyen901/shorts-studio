import * as THREE from 'three';
import { registerProp, std } from './index.js';
import { canvasTex } from '../core/textures.js';

// Text that lives on real things in the scene (a 3 M-view Short puts its words on a phone, a TV, a newspaper or a
// receipt, not on a wall banner). Every prop faces +x like the rest of the library; "flat": true lays it on a table
// (face up). Screens glow (unlit material). A prop may animate its texture: obj.userData.update(tl) is called every
// frame with the shot-local time (see stateAt in main.js).

const FONT = (px, w = 900) => `${w} ${px}px "Archivo Black", "Be Vietnam Pro", "Arial Black", sans-serif`;
const BODY = (px, w = 600) => `${w} ${px}px Poppins, "Be Vietnam Pro", Arial, sans-serif`;
function fit(g, text, maxW, px, font = FONT) { for (; px > 10; px -= 2) { g.font = font(px); if (g.measureText(text).width <= maxW) break; } return px; }
function lines(g, arr, x, y, maxW, px, font = FONT, lh = 1.15, align = 'center') {
  g.textAlign = align; g.textBaseline = 'middle';
  arr.forEach((t, i) => { const p = fit(g, t, maxW, px, font); g.font = font(p); g.fillText(t, x, y + i * px * lh); });
}
const glow = (tex) => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
const paper = (tex) => std('#e6e1d6', { map: tex, roughness: 0.95 });   // off-white: pure white paper blows out under lamps
function panel(g, mat, w, h, y, depth = 0.002) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.rotation.y = Math.PI / 2; m.position.set(depth, y, 0); g.add(m); return m; }
function layFlat(g, o) { if (o.flat) { const r = new THREE.Group(); g.rotation.z = Math.PI / 2; r.add(g); return r; } return g; }   // face up

// a TV: "BREAKING"-style news screen with a headline and a scrolling ticker. {text, sub, ticker, bg, wall, size}
registerProp('tv', (o = {}) => {
  const g = new THREE.Group(), s = o.size || 1, w = 1.6 * s, h = 0.9 * s, y = o.wall ? (o.height ?? 2.0) : 0.75 + h / 2;
  const tick = [].concat(o.ticker || o.sub || 'LIVE').join('  •  ') + '  •  ';
  const tex = canvasTex(1024, 576, () => {});
  const draw = (tl = 0) => {
    const c = tex.image, x = c.getContext('2d');
    const gr = x.createLinearGradient(0, 0, 0, 576); gr.addColorStop(0, o.bg || '#1b2b5a'); gr.addColorStop(1, '#0c1430'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 576);
    x.fillStyle = o.accent || '#c8303c'; x.fillRect(0, 300, 1024, 120);
    x.fillStyle = '#ffffff'; x.font = FONT(44); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(o.label || 'BREAKING', 30, 270);
    lines(x, [].concat(o.text || 'NEWS'), 512, 360, 960, 84);
    x.fillStyle = '#f4f1e8'; x.fillRect(0, 470, 1024, 70); x.fillStyle = '#1b1b22'; x.font = BODY(40, 700); x.textAlign = 'left';
    const tw = x.measureText(tick).width, off = (tl * 160) % tw; for (let k = -1; k < 3; k++) x.fillText(tick, k * tw - off + 20, 506);
    if (o.picture !== false) { x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(620, 40, 360, 200); x.fillStyle = 'rgba(255,255,255,0.5)'; x.font = FONT(30); x.textAlign = 'center'; x.fillText(o.live || 'LIVE', 800, 140); }
    tex.needsUpdate = true;
  };
  draw();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.08, h + 0.08, w + 0.08), std('#141418', { roughness: 0.4, metalness: 0.3 })); box.position.set(-0.04, y, 0); g.add(box);
  panel(g, glow(tex), w, h, y);
  if (!o.wall) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.5), std('#222')); st.position.y = 0.73; g.add(st); const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, y - h / 2 - 0.73, 0.05), std('#222')); leg.position.y = (y - h / 2 + 0.73) / 2; g.add(leg); }
  g.userData.update = (tl) => draw(tl);
  return g;
});

// a phone, screen out: chat bubbles, a bank balance, a news alert or a map pin. {app: chat|bank|news|call, lines[], title, value, size}
registerProp('phone_screen', (o = {}) => {
  const g = new THREE.Group(), s = o.size || 1, w = 0.075 * s * 4, h = 0.155 * s * 4;   // shown 4x real size by default: it is read in a detail shot
  const tex = canvasTex(512, 1060, (x) => {
    x.fillStyle = '#f6f6f8'; x.fillRect(0, 0, 512, 1060);
    x.fillStyle = '#1b1b22'; x.font = BODY(26, 700); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(o.time || '21:47', 30, 34);
    const app = o.app || 'chat', L = [].concat(o.lines || []);
    if (app === 'bank') {
      x.fillStyle = o.accent || '#1f6f4a'; x.fillRect(0, 70, 512, 260); x.fillStyle = '#fff'; lines(x, [o.title || 'BALANCE'], 256, 140, 460, 40);
      lines(x, [o.value || '£0.00'], 256, 230, 460, 96);
      x.fillStyle = '#1b1b22'; L.forEach((t, i) => { x.fillStyle = i % 2 ? '#ffffff' : '#ececf0'; x.fillRect(20, 370 + i * 110, 472, 96); x.fillStyle = '#1b1b22'; x.font = BODY(32, 600); x.textAlign = 'left'; x.fillText(t, 40, 418 + i * 110); });
    } else if (app === 'news' || app === 'call') {
      x.fillStyle = '#1b1b22'; x.fillRect(0, 70, 512, 990);
      x.fillStyle = app === 'call' ? '#2fb36a' : (o.accent || '#c8303c'); x.beginPath(); x.roundRect(30, 120, 452, 300, 26); x.fill();
      x.fillStyle = '#fff'; lines(x, [o.title || (app === 'call' ? 'INCOMING CALL' : 'NEWS ALERT')], 256, 175, 410, 34);
      lines(x, L.length ? L : ['…'], 256, 260, 410, 46, FONT, 1.2);
    } else {   // chat
      x.fillStyle = '#e9e9ee'; x.fillRect(0, 60, 512, 80); x.fillStyle = '#1b1b22'; lines(x, [o.title || 'Unknown'], 256, 100, 460, 36);
      L.forEach((t, i) => { const me = (typeof t === 'object' ? t.me : i % 2 === 1), txt = typeof t === 'object' ? t.text : t;
        x.font = BODY(34, 600); const tw = Math.min(400, x.measureText(txt).width + 40), bx = me ? 492 - tw : 20, by = 180 + i * 120;
        x.fillStyle = me ? '#2b7cf6' : '#ffffff'; x.beginPath(); x.roundRect(bx, by, tw, 90, 30); x.fill(); x.strokeStyle = '#d8d8de'; x.lineWidth = me ? 0 : 3; if (!me) x.stroke();
        x.fillStyle = me ? '#ffffff' : '#1b1b22'; x.textAlign = 'left'; x.textBaseline = 'middle'; fit(x, txt, tw - 36, 34, (p) => BODY(p, 600)); x.fillText(txt, bx + 18, by + 45); });
    }
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.03 * s * 4 / 4, h + 0.04, w + 0.04), std('#16161a', { roughness: 0.3, metalness: 0.4 }));
  body.position.set(-0.01, h / 2 + 0.02, 0); g.add(body);
  panel(g, glow(tex), w, h, h / 2 + 0.02, 0.006);
  return layFlat(g, o);
});

// a newspaper front page. {name (masthead), text (headline lines), sub, flat, size}
registerProp('newspaper', (o = {}) => {
  const g = new THREE.Group(), s = o.size || 1, w = 0.6 * s, h = 0.8 * s;
  const tex = canvasTex(600, 800, (x) => {
    x.fillStyle = '#efe9db'; x.fillRect(0, 0, 600, 800); x.fillStyle = '#1b1b22';
    lines(x, [o.name || 'THE DAILY POST'], 300, 60, 560, 56, (p) => `900 ${p}px Georgia, serif`);
    x.fillRect(20, 100, 560, 4); x.fillRect(20, 110, 560, 2);
    lines(x, [].concat(o.text || 'HEADLINE'), 300, 180, 560, 74, FONT, 1.05);
    const n = [].concat(o.text || 'H').length, top = 180 + n * 78;
    if (o.sub) lines(x, [o.sub], 300, top + 10, 560, 30, (p) => `italic 600 ${p}px Georgia, serif`);
    x.fillStyle = '#b9b2a2'; x.fillRect(30, top + 50, 260, 200);
    for (let k = 0; k < 14; k++) for (const cx of [310, 450]) { x.fillStyle = '#8f8a80'; x.fillRect(cx, top + 50 + k * 16, 120 - (k % 3) * 18, 7); }
    for (let k = 0; k < 9; k++) { x.fillRect(30, top + 270 + k * 16, 540 - (k % 4) * 40, 7); }
  });
  panel(g, paper(tex), w, h, h / 2 + 0.01);
  return layFlat(g, o);
});

// a running number on an LED board: {from, to, t0, dur, prefix "£", suffix, decimals, label, size, wall, color}
registerProp('counter', (o = {}) => {
  const g = new THREE.Group(), s = o.size || 1, w = 2.2 * s, h = 0.8 * s, y = o.height ?? (o.wall ? 2.4 : 1.4 + h / 2);
  const tex = canvasTex(1100, 400, () => {});
  const ease = (u) => 1 - Math.pow(1 - u, 3);
  const draw = (tl = 0) => {
    const x = tex.image.getContext('2d'), u = Math.min(1, Math.max(0, (tl - (o.t0 ?? 0)) / (o.dur ?? 2)));
    const v = (o.from ?? 0) + ((o.to ?? 1000000) - (o.from ?? 0)) * ease(u);
    const num = (o.prefix || '') + v.toLocaleString('en-GB', { minimumFractionDigits: o.decimals || 0, maximumFractionDigits: o.decimals || 0 }) + (o.suffix || '');
    x.fillStyle = '#0d0f12'; x.fillRect(0, 0, 1100, 400);
    if (o.label) { x.fillStyle = '#9aa3ad'; lines(x, [o.label], 550, 70, 1000, 50, FONT); }
    x.fillStyle = o.color || '#ff4d3a'; x.shadowColor = o.color || '#ff4d3a'; x.shadowBlur = 30; lines(x, [num], 550, o.label ? 240 : 200, 1040, 200, (p) => `700 ${p}px "Courier New", monospace`); x.shadowBlur = 0;
    tex.needsUpdate = true;
  };
  draw();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.12, h + 0.1, w + 0.1), std('#1d1f24', { metalness: 0.4, roughness: 0.5 })); box.position.set(-0.06, y, 0); g.add(box);
  panel(g, glow(tex), w, h, y);
  if (!o.wall) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, y - h / 2, 0.08), std('#2a2a2e')); leg.position.y = (y - h / 2) / 2; g.add(leg); }
  g.userData.update = (tl) => draw(tl);
  return g;
});

// a till receipt: {title, lines: [["Item", "£2.00"], ...], total, flat, size}
registerProp('receipt', (o = {}) => {
  const g = new THREE.Group(), s = o.size || 1, L = o.lines || [['ITEM', '£0.00']], hpx = 330 + L.length * 60, w = 0.32 * s, h = w * hpx / 400;
  const tex = canvasTex(400, hpx, (x) => {
    x.fillStyle = '#fbfaf4'; x.fillRect(0, 0, 400, hpx); x.fillStyle = '#26262c';
    lines(x, [o.title || 'RECEIPT'], 200, 50, 360, 40, (p) => `700 ${p}px "Courier New", monospace`);
    x.font = '600 28px "Courier New", monospace'; x.textBaseline = 'middle';
    L.forEach(([a, b], i) => { x.textAlign = 'left'; x.fillText(a, 24, 130 + i * 60); x.textAlign = 'right'; x.fillText(b, 376, 130 + i * 60); });
    const ty = 130 + L.length * 60; x.fillRect(24, ty, 352, 3);
    x.font = '700 34px "Courier New", monospace'; x.textAlign = 'left'; x.fillText('TOTAL', 24, ty + 50); x.textAlign = 'right'; x.fillText(o.total || '', 376, ty + 50);
    for (let k = 0; k < 20; k++) { x.fillStyle = '#fbfaf4'; x.beginPath(); x.moveTo(k * 20, hpx); x.lineTo(k * 20 + 10, hpx - 10); x.lineTo(k * 20 + 20, hpx); x.fill(); }
  });
  panel(g, paper(tex), w, h, h / 2 + 0.01);
  return layFlat(g, o);
});

// a generic banknote (never a real design): big value, a plain emblem, "PAY THE BEARER". {value, color, cur "£", label, size, flat}
registerProp('banknote', (o = {}) => {
  const g = new THREE.Group(), s = o.size || 1, w = 0.9 * s, h = 0.45 * s, c = o.color || '#8a5a32';
  const tex = canvasTex(900, 450, (x) => {
    x.fillStyle = c; x.fillRect(0, 0, 900, 450);
    x.fillStyle = 'rgba(255,255,255,0.18)'; for (let k = 0; k < 30; k++) x.fillRect(0, k * 15, 900, 6);
    x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 10; x.strokeRect(20, 20, 860, 410);
    x.fillStyle = 'rgba(255,255,255,0.9)'; x.beginPath(); x.arc(660, 225, 120, 0, 7); x.fill();
    x.fillStyle = c; lines(x, [(o.cur ?? '£') + (o.value ?? '10')], 660, 225, 200, 120);
    x.fillStyle = '#ffffff'; lines(x, [o.label || 'BANK NOTE'], 300, 120, 440, 54); lines(x, ['PAY THE BEARER'], 300, 220, 440, 34, (p) => BODY(p, 700));
    lines(x, [(o.cur ?? '£') + (o.value ?? '10')], 120, 360, 200, 70); lines(x, [o.serial || 'AB 123456'], 360, 360, 300, 36, (p) => `700 ${p}px "Courier New", monospace`);
  });
  panel(g, std('#ffffff', { map: tex, roughness: 0.8, side: THREE.DoubleSide }), w, h, h / 2 + 0.01);
  return layFlat(g, o);
});

// a document: title, a few lines, an optional rubber stamp. {title, lines[], stamp, stampColor, flat, size, wall}
registerProp('document', (o = {}) => {
  const g = new THREE.Group(), s = o.size || 1, w = 0.42 * s, h = 0.594 * s;
  const tex = canvasTex(420, 594, (x) => {
    x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, 420, 594); x.fillStyle = '#1b1b22';
    lines(x, [].concat(o.title || 'MEMO'), 210, 60, 370, 40);
    x.font = BODY(22, 500); x.textAlign = 'left'; x.textBaseline = 'middle';
    const L = [].concat(o.lines || []); L.forEach((t, i) => x.fillText(t, 30, 140 + i * 40));
    for (let k = L.length; k < 10; k++) { x.fillStyle = '#b8b8bc'; x.fillRect(30, 140 + k * 40, 360 - (k % 3) * 50, 8); }
    if (o.stamp) { x.save(); x.translate(250, 470); x.rotate(-0.22); x.strokeStyle = o.stampColor || '#c8303c'; x.lineWidth = 8; x.strokeRect(-150, -45, 300, 90); x.fillStyle = o.stampColor || '#c8303c'; lines(x, [o.stamp], 0, 0, 270, 50); x.restore(); }
  });
  panel(g, paper(tex), w, h, o.wall ? (o.height ?? 1.6) : h / 2 + 0.01);
  return layFlat(g, o);
});
