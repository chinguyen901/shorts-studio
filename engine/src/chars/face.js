// Expressive cartoon face + hair for the rig. Coordinates: head centre (256,250), radius 150.
export const INK = '#1d1a1f';
export const CX = 256, CY = 250, R = 150;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

export function sf(g, fill, lw = 9) { if (fill) { g.fillStyle = fill; g.fill(); } g.strokeStyle = INK; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
export function ln(g, pts, w = 12, c = INK) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) g.lineTo(p[0], p[1]); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }

// ---------------- expression presets ----------------
// eye: {lid 0 open..1 closed, tilt (+ = inner corner down / angry, - = sad), low (lower lid), pupil size, style}
// brow: {y raise (×R), tilt (+ angry), curve}; mouth: {w, open, curve (+smile), teeth, tongue, skew, style}
export const EXPR = {
  neutral:    { eye: { lid: 0.30 }, brow: { y: 0.0, tilt: 0 }, mouth: { w: 0.18, curve: 0.05 } },
  bored:      { eye: { lid: 0.55 }, brow: { y: -0.03, tilt: -0.05 }, mouth: { w: 0.16, curve: -0.05, skew: 0.3 } },
  happy:      { eye: { style: 'happy' }, brow: { y: 0.06, tilt: -0.05, curve: 0.4 }, mouth: { w: 0.32, open: 0.35, curve: 0.9, teeth: true } },
  proud:      { eye: { lid: 0.35, low: 0.25 }, brow: { y: 0.06, tilt: -0.1 }, mouth: { w: 0.26, curve: 0.7 } },
  laugh:      { eye: { style: 'happy' }, brow: { y: 0.12, tilt: -0.1, curve: 0.5 }, mouth: { w: 0.38, open: 0.9, curve: 0.9, teeth: true, tongue: true } },
  excited:    { eye: { lid: 0, pupil: 0.5 }, brow: { y: 0.14, curve: 0.5 }, mouth: { w: 0.34, open: 0.6, curve: 0.9, teeth: true, tongue: true } },
  smug:       { eye: { lid: 0.5, low: 0.15, look: [0.3, 0] }, brow: { y: 0.02, tilt: 0.05, asym: 0.12 }, mouth: { w: 0.26, curve: 0.55, skew: 0.6 } },
  sly:        { eye: { lid: 0.55, low: 0.2, look: [0.6, 0] }, brow: { y: 0, tilt: 0.12, asym: -0.1 }, mouth: { w: 0.24, curve: 0.45, skew: -0.6 } },
  scared:     { eye: { lid: 0, pupil: 0.32, tilt: -0.3 }, brow: { y: 0.18, tilt: -0.35, curve: 0.3 }, mouth: { w: 0.16, open: 0.45, curve: -0.3, style: 'O' }, sweat: true },
  shocked:    { eye: { lid: 0, pupil: 0.28 }, brow: { y: 0.24, curve: 0.6 }, mouth: { w: 0.18, open: 0.9, style: 'O' } },
  worried:    { eye: { lid: 0.2, tilt: -0.35, look: [0, 0.2] }, brow: { y: 0.1, tilt: -0.4 }, mouth: { w: 0.18, curve: -0.3, style: 'wavy' }, sweat: true },
  nervous:    { eye: { lid: 0.1, pupil: 0.35, look: [-0.5, 0] }, brow: { y: 0.1, tilt: -0.3 }, mouth: { w: 0.24, open: 0.15, curve: 0.2, teeth: true }, sweat: true },
  annoyed:    { eye: { lid: 0.55, tilt: 0.1 }, brow: { y: -0.04, tilt: 0.2 }, mouth: { w: 0.2, curve: -0.25, skew: 0.4 } },
  angry:      { eye: { lid: 0.3, tilt: 0.45, pupil: 0.45 }, brow: { y: -0.06, tilt: 0.55 }, mouth: { w: 0.28, open: 0.35, curve: -0.5, teeth: true } },
  furious:    { eye: { lid: 0.25, tilt: 0.6, pupil: 0.38 }, brow: { y: -0.08, tilt: 0.7 }, mouth: { w: 0.34, open: 0.85, curve: -0.6, teeth: true, tongue: true }, vein: true },
  sad:        { eye: { lid: 0.35, tilt: -0.4, look: [0, 0.4] }, brow: { y: 0.08, tilt: -0.5 }, mouth: { w: 0.2, curve: -0.6 } },
  crying:     { eye: { style: 'closed', tilt: -0.3 }, brow: { y: 0.1, tilt: -0.55 }, mouth: { w: 0.3, open: 0.5, curve: -0.7 }, tears: true },
  confused:   { eye: { lid: 0.15, look: [0.4, -0.3] }, brow: { y: 0.06, asym: 0.2 }, mouth: { w: 0.18, curve: -0.1, style: 'wavy', skew: 0.4 } },
  determined: { eye: { lid: 0.35, tilt: 0.25 }, brow: { y: -0.04, tilt: 0.35 }, mouth: { w: 0.22, curve: -0.1 } },
  sleepy:     { eye: { style: 'closed' }, brow: { y: -0.02 }, mouth: { w: 0.08, open: 0.3, style: 'O' } },
  evil:       { eye: { lid: 0.45, tilt: 0.5 }, brow: { y: -0.05, tilt: 0.6 }, mouth: { w: 0.34, open: 0.3, curve: 0.9, teeth: true, skew: 0.3 } },
  disgusted:  { eye: { lid: 0.45, low: 0.35 }, brow: { y: -0.02, tilt: 0.25, asym: 0.1 }, mouth: { w: 0.24, open: 0.12, curve: -0.6, teeth: true, skew: -0.5 } },
  love:       { eye: { style: 'heart' }, brow: { y: 0.08, curve: 0.4 }, mouth: { w: 0.26, curve: 0.8 } },
  dead:       { eye: { style: 'x' }, brow: null, mouth: { w: 0.2, curve: -0.2 } },
  wink:       { eye: { lid: 0.1, winkL: true }, brow: { y: 0.06, asym: 0.1 }, mouth: { w: 0.28, curve: 0.8, skew: 0.4 } },
  thinking:   { eye: { lid: 0.3, look: [0.5, -0.6] }, brow: { y: 0.06, asym: 0.15 }, mouth: { w: 0.14, curve: -0.1, skew: 0.5 } },
  shouting:   { eye: { lid: 0.2, tilt: 0.4, pupil: 0.4 }, brow: { y: -0.04, tilt: 0.55 }, mouth: { w: 0.3, open: 0.95, curve: -0.3, teeth: true, tongue: true } },
};
export const EXPR_NAMES = Object.keys(EXPR);

function blendPart(a, b, k) {
  if (!a || !b) return k < 0.5 ? a : b;
  const out = {};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[key], y = b[key];
    if (Array.isArray(x) || Array.isArray(y)) out[key] = [0, 1].map((i) => (x?.[i] || 0) + ((y?.[i] || 0) - (x?.[i] || 0)) * k);
    else if (typeof x === 'number' || typeof y === 'number') {
      const d = key === 'lid' ? 0.3 : key === 'pupil' ? 0.62 : key === 'w' ? 0.18 : 0;   // the defaults face() and eye() assume
      out[key] = (x ?? d) + ((y ?? d) - (x ?? d)) * k;
    } else out[key] = k < 0.5 ? x : y;
  }
  return out;
}
function blendExpr(a, b, k) {
  return { ...(k < 0.5 ? a : b), eye: blendPart(a.eye, b.eye, k), brow: blendPart(a.brow, b.brow, k), mouth: blendPart(a.mouth, b.mouth, k) };
}

// ---------------- eye ----------------
function eye(g, x, y, s, E, f, skin, farScale) {
  const w = R * 0.14 * farScale, h = R * 0.17, st = E.style;
  const look = [(f.gaze ?? E.look?.[0] ?? 0), (f.gazeY ?? E.look?.[1] ?? 0)];
  const blink = f.blink > 0.5 || (E.winkL && s < 0);
  if (st === 'happy') { g.beginPath(); g.arc(x, y + h * 0.4, w * 1.05, Math.PI * 1.08, Math.PI * 1.92); g.strokeStyle = INK; g.lineWidth = 10; g.stroke(); return; }
  if (st === 'closed' || blink) { g.beginPath(); g.arc(x, y - h * 0.15, w * 1.05, Math.PI * 0.12, Math.PI * 0.88); g.strokeStyle = INK; g.lineWidth = 10; g.stroke(); return; }
  if (st === 'heart') { g.beginPath(); g.moveTo(x, y + 18); g.bezierCurveTo(x - 32, y - 4, x - 16, y - 28, x, y - 10); g.bezierCurveTo(x + 16, y - 28, x + 32, y - 4, x, y + 18); g.fillStyle = '#e5344a'; g.fill(); return; }
  if (f.dots && !st && (E.pupil ?? 0.62) >= 0.4) {   // chibi: solid dark eyes with a highlight, the lid cuts them flat
    const lid = clamp((E.lid ?? 0.3) + (f.lidAdd || 0), 0, 0.9), tilt = (E.tilt || 0) * -s, dw = R * 0.115 * farScale, dh = R * 0.17;
    const dx = x + look[0] * dw * 0.4, dy = y + look[1] * dh * 0.3, cut = dy - dh + 2 * dh * Math.max(0, lid - 0.15) * 0.8;
    g.save(); g.beginPath(); g.moveTo(dx - dw * 1.5, cut - tilt * dw); g.lineTo(dx + dw * 1.5, cut + tilt * dw); g.lineTo(dx + dw * 1.5, dy + dh * 2); g.lineTo(dx - dw * 1.5, dy + dh * 2); g.closePath(); g.clip();
    g.beginPath(); g.ellipse(dx, dy, dw, dh, 0, 0, 7); g.fillStyle = INK; g.fill();
    g.beginPath(); g.arc(dx - dw * 0.28, dy - dh * 0.2, dw * 0.36, 0, 7); g.fillStyle = '#ffffff'; g.fill();
    g.restore();
    if (E.lash) ln(g, [[dx + s * dw, dy - dh * 0.6], [dx + s * dw * 2, dy - dh]], 7);
    return;
  }
  if (st === 'x') { ln(g, [[x - 15, y - 15], [x + 15, y + 15]], 9); ln(g, [[x + 15, y - 15], [x - 15, y + 15]], 9); return; }
  // sclera
  g.save();
  g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
  g.clip();
  // pupil + highlight
  const pr = h * (E.pupil ?? 0.62), px = x + look[0] * w * 0.45, py = y + look[1] * h * 0.35 + h * 0.08;
  g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fillStyle = '#16131a'; g.fill();
  g.beginPath(); g.arc(px - pr * 0.35, py - pr * 0.38, pr * 0.28, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
  // upper lid (skin) with tilt: inner corner is toward the face centre
  const lid = clamp((E.lid ?? 0.3) + (f.lidAdd || 0), 0, 0.95), tilt = (E.tilt || 0) * -s;
  const ly = y - h + 2 * h * lid;
  g.beginPath(); g.moveTo(x - w * 1.3, y - h * 2); g.lineTo(x + w * 1.3, y - h * 2);
  g.lineTo(x + w * 1.3, ly + tilt * w * 1.3 * 0.9); g.lineTo(x - w * 1.3, ly - tilt * w * 1.3 * 0.9); g.closePath();
  g.fillStyle = skin; g.fill();
  if (lid > 0.04) { g.beginPath(); g.moveTo(x - w * 1.3, ly - tilt * w * 1.17); g.lineTo(x + w * 1.3, ly + tilt * w * 1.17); g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); }
  const low = E.low || 0;
  if (low > 0) { const by = y + h - 2 * h * low * 0.6; g.beginPath(); g.moveTo(x - w * 1.3, by); g.quadraticCurveTo(x, by - h * 0.2, x + w * 1.3, by); g.lineTo(x + w * 1.3, y + h * 2); g.lineTo(x - w * 1.3, y + h * 2); g.closePath(); g.fillStyle = skin; g.fill(); g.beginPath(); g.moveTo(x - w * 1.3, by); g.quadraticCurveTo(x, by - h * 0.2, x + w * 1.3, by); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); }
  g.restore();
  g.beginPath(); g.ellipse(x, y, w, h, 0, 0, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = 7; g.stroke();
  if (E.lash) for (let k = 0; k < 3; k++) ln(g, [[x + s * w * (0.3 + k * 0.3), y - h * 0.9 + k * 6], [x + s * w * (0.6 + k * 0.4), y - h * 1.35 + k * 8]], 6);
}

// ---------------- face ----------------
export function face(g, f, skin, look = {}) {
  let E0 = EXPR[f.expr] || EXPR.neutral;
  if (f.from && EXPR[f.from] && f.mix < 1) {   // one feeling turning into another: numbers slide, shapes swap half way
    E0 = blendExpr(EXPR[f.from], E0, f.mix);
    if ((EXPR[f.from].eye.style || '') !== (EXPR[f.expr]?.eye.style || '') && Math.abs(f.mix - 0.5) < 0.22) f = { ...f, blink: 1 };   // a blink hides the swap
  }
  const E = { ...E0, eye: { ...E0.eye, lash: look.lashes }, mouth: { ...E0.mouth } };
  const turn = f.turn || 0, cx = CX + turn * R * 0.32, cy = CY + 22, ex = R * 0.32, ey = cy - 4;
  for (const s of [-1, 1]) {
    const far = (s < 0 && turn > 0) || (s > 0 && turn < 0) ? 1 - Math.abs(turn) * 0.35 : 1;
    const x = cx + s * ex * (1 - Math.abs(turn) * 0.15);
    if (!look.art?.eye(g, x, ey, s, E.eye, f, skin, far, look)) eye(g, x, ey, s, E.eye, look.chibi ? { ...f, dots: true } : f, skin, far);
  }
  // brows
  const B = E.brow;
  if (B) for (const s of [-1, 1]) {
    const x = cx + s * ex * (1 - Math.abs(turn) * 0.15), lift = (B.y || 0) + (s > 0 ? (B.asym || 0) : 0) + (f.browLift || 0);
    const by = ey - R * 0.27 - lift * R, t = (B.tilt || 0) * R * 0.14;
    const inner = [x - s * R * 0.13, by + t], outer = [x + s * R * 0.15, by - t * 0.6], mid = [(inner[0] + outer[0]) / 2, (inner[1] + outer[1]) / 2 - (B.curve || 0.15) * 16];
    if (look.art) { look.art.brow(g, inner, mid, outer, look); continue; }
    g.beginPath(); g.moveTo(...inner); g.quadraticCurveTo(...mid, ...outer); g.strokeStyle = look.browColor || INK; g.lineWidth = look.thickBrows ? 18 : 13; g.lineCap = 'round'; g.stroke();
  }
  // mouth
  const M = E.mouth || {}, talk = f.mouth || 0;
  let w = R * (M.w || 0.18) * 1.15 * (1 + talk * 0.25), open = Math.max(M.open || 0, talk * 0.85), curve = M.curve || 0, skew = (M.skew || 0) * R * 0.06;
  const mx = cx + skew * 0.5, my = cy + R * 0.46;
  if (M.style === 'O' && talk < 0.1) { g.beginPath(); g.ellipse(mx, my + 6, R * 0.1 + w * 0.3, R * 0.06 + open * R * 0.18, 0, 0, Math.PI * 2); sf(g, '#5a1f2a', 8); }
  else if (M.style === 'wavy' && talk < 0.1) { g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(mx - w + i * w / 4, my + (i % 2 ? -6 : 6)); g.strokeStyle = INK; g.lineWidth = 8; g.stroke(); }
  else if (open < 0.06) {
    g.beginPath(); g.moveTo(mx - w, my - curve * 14 - skew); g.quadraticCurveTo(mx, my + curve * 22, mx + w, my - curve * 14 + skew); g.strokeStyle = INK; g.lineWidth = 9; g.lineCap = 'round'; g.stroke();
  } else {
    const H = R * 0.42 * open;
    g.beginPath();
    g.moveTo(mx - w, my - curve * 12 - skew);
    g.quadraticCurveTo(mx, my - curve * 4 - H * 0.15, mx + w, my - curve * 12 + skew);
    g.quadraticCurveTo(mx + w * 0.4, my + H + curve * 10, mx, my + H + curve * 8);
    g.quadraticCurveTo(mx - w * 0.4, my + H + curve * 10, mx - w, my - curve * 12 - skew);
    g.closePath();
    g.save(); g.fillStyle = '#4a1822'; g.fill(); g.clip();
    if (M.tongue || open > 0.5) { g.beginPath(); g.ellipse(mx, my + H * 0.95, w * 0.6, H * 0.45, 0, 0, Math.PI * 2); g.fillStyle = '#e8687a'; g.fill(); }
    if (M.teeth) { g.fillStyle = '#ffffff'; g.fillRect(mx - w, my - curve * 14 - 30, w * 2, 30 + Math.min(H * 0.28, 14)); }
    g.restore();
    g.strokeStyle = INK; g.lineWidth = 8; g.lineJoin = 'round'; g.stroke();
  }
  if (E0.sweat || f.emote === 'sweat') { const sx = cx + R * 0.82, sy = cy - R * 0.45; g.beginPath(); g.moveTo(sx, sy - 34); g.quadraticCurveTo(sx + 22, sy + 4, sx, sy + 14); g.quadraticCurveTo(sx - 22, sy + 4, sx, sy - 34); g.fillStyle = '#7cc8ff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); }
  if (E0.tears) for (const s of [-1, 1]) ln(g, [[cx + s * ex, ey + 18], [cx + s * ex + s * 4, ey + 70 + ((f.t || 0) * 60) % 30]], 11, '#7cc8ff');
  if (E0.vein || f.emote === 'anger') { const vx = cx + R * 0.55, vy = cy - R * 0.8; for (const [a, b] of [[[-18, -6], [-6, -6]], [[-6, -6], [-6, -18]], [[6, -18], [6, -6]], [[6, -6], [18, -6]], [[-18, 6], [-6, 6]], [[-6, 6], [-6, 18]], [[6, 18], [6, 6]], [[6, 6], [18, 6]]]) ln(g, [[vx + a[0], vy + a[1]], [vx + b[0], vy + b[1]]], 7, '#d62c2c'); }
  if (look.art) look.art.cheeksAndNose(g, cx, cy, turn, look);
  else if (look.blush || f.blush) for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * R * 0.52, cy + R * 0.22, 24, 12, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(240,120,130,0.35)'; g.fill(); }
}

// ---------------- head with soft shading ----------------
// "volume": characters read as round, not as paper: a lit side, a shaded side and a highlight ("volume": false in the spec)
let VOLUME = true;
export const setVolume = (v) => { VOLUME = v !== false; };
export const hasVolume = () => VOLUME;
/** a limb that bends like a rubber hose through [start, joint, end] */
export function hose(g, pts, w = 12, c = INK) {
  if (!VOLUME || pts.length !== 3) return ln(g, pts, w, c);
  const [a, b, d] = pts, cx = b[0] + (b[0] - (a[0] + d[0]) / 2) * 0.8, cy = b[1] + (b[1] - (a[1] + d[1]) / 2) * 0.8;
  g.beginPath(); g.moveTo(a[0], a[1]); g.quadraticCurveTo(cx, cy, d[0], d[1]); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}
/** light from the upper left over whatever path() draws: highlight, then shade towards the far edge */
export function roundShade(g, path, x, y, r) {
  if (!VOLUME) return;
  g.save(); path(); g.clip();
  const sh = g.createRadialGradient(x - r * 0.38, y - r * 0.42, r * 0.35, x - r * 0.1, y - r * 0.1, r * 1.3);
  sh.addColorStop(0, 'rgba(40,20,80,0)'); sh.addColorStop(0.55, 'rgba(40,20,80,0)'); sh.addColorStop(1, 'rgba(40,20,80,0.34)');
  g.fillStyle = sh; g.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
  const hi = g.createRadialGradient(x - r * 0.42, y - r * 0.48, 0, x - r * 0.42, y - r * 0.48, r * 0.55);
  hi.addColorStop(0, 'rgba(255,255,255,0.55)'); hi.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hi; g.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);
  g.restore();
}

export function headShape(g, skin) {
  g.beginPath(); g.ellipse(CX, CY, R * 1.03, R * 0.98, 0, 0, Math.PI * 2);
  const gr = g.createRadialGradient(CX - R * 0.35, CY - R * 0.4, R * 0.2, CX, CY, R * 1.08);
  gr.addColorStop(0, skin); gr.addColorStop(0.7, skin); gr.addColorStop(1, shade(skin, 0.86));
  g.fillStyle = gr; g.fill();
  roundShade(g, () => { g.beginPath(); g.ellipse(CX, CY, R * 1.03, R * 0.98, 0, 0, Math.PI * 2); }, CX, CY, R);
  g.beginPath(); g.ellipse(CX, CY, R * 1.03, R * 0.98, 0, 0, Math.PI * 2); g.strokeStyle = INK; g.lineWidth = VOLUME ? 12 : 10; g.stroke();
}
export function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); const r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
  const f = (v, warm) => Math.round(Math.min(255, v * k + warm));
  return `rgb(${f(r, -4)},${f(gg, -2)},${f(b, 6)})`;
}

// ---------------- hair (back layer before head, front layer after) ----------------
// sway: radians the hair lags behind head motion
export const HAIR = ['tousled', 'none', 'bald', 'short', 'messy', 'spiky', 'curly', 'afro', 'bob', 'long', 'ponytail', 'bun', 'sidetufts', 'mohawk', 'stubble'];
export function hairBack(g, style, color, sway = 0) {
  const c = color || '#6b4226';
  g.beginPath();
  g.save(); g.translate(CX, CY - R * 0.6); g.rotate(sway * 0.6); g.translate(-CX, -(CY - R * 0.6));
  g.beginPath();
  if (style === 'bob') {
    g.moveTo(CX - R * 1.15, CY + R * 0.8 + sway * 40); g.bezierCurveTo(CX - R * 1.45, CY - R * 1.45, CX + R * 1.45, CY - R * 1.45, CX + R * 1.15, CY + R * 0.8 - sway * 40);
    g.quadraticCurveTo(CX, CY + R * 0.95, CX - R * 1.15, CY + R * 0.8 + sway * 40); sf(g, c);
  } else if (style === 'long') {
    g.moveTo(CX - R * 1.05, CY + R * 1.5 + sway * 60); g.bezierCurveTo(CX - R * 1.35, CY - R * 1.35, CX + R * 1.35, CY - R * 1.35, CX + R * 1.05, CY + R * 1.5 - sway * 60);
    g.quadraticCurveTo(CX, CY + R * 1.3, CX - R * 1.05, CY + R * 1.5 + sway * 60); sf(g, c);
  } else if (style === 'ponytail') {
    const tx = CX + R * 1.0 + sway * 120, ty = CY + R * 0.4;
    g.moveTo(CX + R * 0.6, CY - R * 0.75); g.bezierCurveTo(CX + R * 1.4, CY - R * 1.0, tx + 30, ty - 60, tx, ty + 60); g.bezierCurveTo(tx - 30, ty, CX + R * 0.9, CY - R * 0.4, CX + R * 0.6, CY - R * 0.75); sf(g, c);
  } else if (style === 'afro') { g.arc(CX, CY - R * 0.2, R * 1.35, 0, Math.PI * 2); sf(g, c); }
  else if (style === 'bun') { g.arc(CX + sway * 20, CY - R * 1.08, R * 0.34, 0, Math.PI * 2); sf(g, c); }
  g.restore();
}
export function hairFront(g, style, color, sway = 0, turn = 0) {
  const c = color || '#6b4226', ox = turn * R * 0.12;
  g.save(); g.translate(ox, 0); g.beginPath();
  const cap = () => { g.beginPath(); g.moveTo(CX - R * 1.0, CY - R * 0.1); g.bezierCurveTo(CX - R * 1.08, CY - R * 1.22, CX + R * 1.08, CY - R * 1.22, CX + R * 1.0, CY - R * 0.1); };
  switch (style) {
    case 'short': cap(); g.bezierCurveTo(CX + R * 0.75, CY - R * 0.55, CX - R * 0.75, CY - R * 0.55, CX - R * 1.0, CY - R * 0.1); sf(g, c); break;
    case 'messy': cap(); for (let k = 0; k < 5; k++) { const x = CX + R * (0.75 - k * 0.37); g.lineTo(x + sway * 20, CY - R * (0.45 + (k % 2) * 0.12)); g.lineTo(x - R * 0.18, CY - R * 0.55); } g.closePath(); sf(g, c); break;
    case 'tousled': {   // a thick fringe of big locks over the forehead and sideburns (the channel's narrator)
      g.moveTo(CX - R * 1.04, CY + R * 0.3); g.bezierCurveTo(CX - R * 1.2, CY - R * 1.15, CX + R * 1.2, CY - R * 1.15, CX + R * 1.04, CY + R * 0.3);
      g.lineTo(CX + R * 0.86, CY + R * 0.02);
      const tips = [[0.88, -0.3], [0.62, -0.5], [0.5, -0.16], [0.26, -0.48], [0.02, -0.2], [-0.14, -0.55], [-0.46, -0.24], [-0.56, -0.56], [-0.86, -0.3]];
      for (const [x, y] of tips) g.lineTo(CX + R * x + sway * 18, CY + R * y);
      g.lineTo(CX - R * 0.86, CY + R * 0.02); g.closePath(); sf(g, c); break;
    }
    case 'spiky': g.moveTo(CX - R * 1.0, CY - R * 0.2); for (let k = 0; k <= 8; k++) { const a = Math.PI * (1.05 + k * 0.11); g.lineTo(CX + Math.cos(a) * R * 1.35 + sway * 25, CY - R * 0.1 + Math.sin(a) * R * 1.3); g.lineTo(CX + Math.cos(a + 0.055) * R * 0.95, CY - R * 0.1 + Math.sin(a + 0.055) * R * 0.9); } g.closePath(); sf(g, c); break;
    case 'curly': for (let k = 0; k < 9; k++) { const a = Math.PI * (1.0 + k / 8); g.moveTo(CX + Math.cos(a) * R * 0.92 + R * 0.26, CY + Math.sin(a) * R * 0.92); g.arc(CX + Math.cos(a) * R * 0.92, CY + Math.sin(a) * R * 0.92, R * 0.26, 0, Math.PI * 2); } sf(g, c); break;
    case 'bob': case 'long': case 'ponytail': case 'bun':
      cap(); g.bezierCurveTo(CX + R * 0.9, CY - R * 0.35, CX + R * 0.3, CY - R * 0.5 + sway * 10, CX - R * 0.1, CY - R * 0.42); g.bezierCurveTo(CX - R * 0.5, CY - R * 0.35, CX - R * 0.85, CY - R * 0.4, CX - R * 1.0, CY - R * 0.1); sf(g, c);
      if (style === 'bob' || style === 'long') for (const s of [-1, 1]) { g.beginPath(); g.moveTo(CX + s * R * 0.98, CY - R * 0.2); g.quadraticCurveTo(CX + s * R * 1.12, CY + R * 0.4, CX + s * R * 0.95 + sway * 30, CY + R * 0.75); g.lineTo(CX + s * R * 0.8, CY + R * 0.2); g.closePath(); sf(g, c); }
      break;
    case 'sidetufts': for (const s of [-1, 1]) { g.beginPath(); g.moveTo(CX + s * R * 0.98, CY - R * 0.45); g.quadraticCurveTo(CX + s * R * 1.18 + sway * 20, CY - R * 0.1, CX + s * R * 1.0, CY + R * 0.25); g.lineTo(CX + s * R * 0.86, CY + R * 0.05); g.quadraticCurveTo(CX + s * R * 0.95, CY - R * 0.2, CX + s * R * 0.85, CY - R * 0.5); g.closePath(); sf(g, c); } break;
    case 'mohawk': g.moveTo(CX - R * 0.18, CY - R * 0.95); for (let k = 0; k < 5; k++) g.lineTo(CX - R * 0.18 + k * R * 0.09 + sway * 15, CY - R * (1.45 - (k % 2) * 0.2)); g.lineTo(CX + R * 0.2, CY - R * 0.95); g.closePath(); sf(g, c); break;
    case 'stubble': for (const s of [-1, 1]) { g.save(); g.beginPath(); g.ellipse(CX + s * R * 0.78, CY - R * 0.25, R * 0.25, R * 0.42, s * 0.3, 0, Math.PI * 2); g.clip(); for (let i = 0; i < 60; i++) { g.fillStyle = c; g.fillRect(CX + s * R * 0.78 + (Math.sin(i * 12.9) * R * 0.25), CY - R * 0.25 + Math.cos(i * 7.3) * R * 0.42, 4, 4); } g.restore(); } break;
  }
  g.restore();
}
