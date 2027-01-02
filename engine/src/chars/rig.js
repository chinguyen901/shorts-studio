import * as THREE from 'three';
import { facialHair, hat, outfit, item } from './draw.js';
import { face, headShape, hairBack, hairFront, EXPR, sf, ln, INK, CX, CY, R, shade, hose, hasVolume, setVolume } from './face.js';
import * as CH from './chibi.js';
import * as A2 from './art2.js';
import { Body3D } from './body3d.js';
export { EXPR };

// "characters": "chibi" in spec.json draws everybody in the chibi style (chars/chibi.js); main.js sets it once
let STYLE = 'stick';
export function setCharacterStyle(style) { STYLE = style || 'stick'; }

// =====================================================================================================
// Animated cartoon character (v3). Canvas 768x1024; the body is drawn in a 512-wide frame offset by
// X0 so arms, props and feet can reach sideways. Rig state (all optional):
//   armL/armR: [upper, lower] radians from straight down (+ = away from body)   OR   handL/handR: [x, y] IK target
//   footL/footR: [x, y] IK targets   |   legL/legR: {dx, lift, bend} (legacy)   |   sit: true (front-view seated)
//   body: {x, y, tilt}   head: {tilt, dy, turn -1..1}   face: {expr, mouth, blink, gaze, gazeY, emote, browLift, lidAdd}
//   front: arms over the head   prop2d: {type: wheel|handlebar|bike|newspaper, x, y, r, rot}   item rotation: itemRot
// =====================================================================================================
const X0 = 128, W = 768;
const SH = [[192, 440], [320, 440]], HIP = [[228, 700], [284, 700]], FLOOR = 984;
const UA = 112, FA = 104, TH = 142, SN = 142;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const clone = (s) => JSON.parse(JSON.stringify(s));
// chibi walking and running: speed builds up over the first fifth and dies down over the last (same total distance)
const RAMP = 0.2;
const accel = (k) => (k < RAMP ? k * k / (2 * RAMP) : k > 1 - RAMP ? 1 - RAMP - (1 - k) * (1 - k) / (2 * RAMP) : k - RAMP / 2) / (1 - RAMP);
const POSE_BLEND = 0.24;
// spec "motion": "natural" = poses flow with a little overshoot, the hand trails the elbow, talking has varied
// gestures and a held object is gripped. Off by default, so earlier videos render as before.
let NATURAL = false;
export const setMotion = (m) => { NATURAL = m === 'natural'; };
const overshoot = (x) => { x = clamp(x) - 1; return 1 + x * x * (2.4 * x + 1.4); };   // eases out past the target, then settles
// talking gestures: [right arm, left arm (null = resting), head tilt, hands in front of the body]
const GESTURES = [
  [[0.25, 0.15], null, 0, false],            // hand down, just the head talks
  [[0.95, 1.75], null, 0.05, false],         // open hand out to the side
  [[0.6, 2.75], null, -0.05, false],         // forearm up, explaining
  [[0.4, -2.0], null, 0.07, true],           // hand to the chest
  [[1.0, 1.8], [1.0, 1.8], -0.04, false],    // both hands open
  [[1.35, 2.0], null, 0.03, false],          // reaching towards the listener
  [[0.25, 0.15], [0.95, -0.75], -0.06, false], // one hand on the hip
];
const rnd = (a, b) => { const x = Math.sin(a * 91.7 + b * 47.3) * 43758.5453; return x - Math.floor(x); };
function gestureTalk(s, τ, p) {
  const per = 1.25, seed = p.phase || 1, i = Math.floor(τ / per);
  const pick = (n) => (n < 0 ? 0 : 1 + Math.floor(rnd(n, seed) * (GESTURES.length - 1)));
  const at = (n) => { let g = pick(n); if (g === pick(n - 1)) g = 1 + (g % (GESTURES.length - 1)); return GESTURES[g]; };
  const A = at(i - 1), B = at(i), u = τ - i * per, k = overshoot(u / 0.42), late = overshoot((u - 0.08) / 0.42);
  const rest = [0.2, 0.12], beat = Math.sin(τ * 7.3) * 0.07;
  const arm = (a, b) => [lerp((a || rest)[0], (b || rest)[0], k), lerp((a || rest)[1], (b || rest)[1], late) + (b ? beat : 0)];
  if (!p.still && !s.handR) s.armR = arm(A[0], B[0]);
  if (!p.still && !s.handL) s.armL = arm(A[1], B[1]);
  s.head.tilt = (s.head.tilt || 0) + lerp(A[2], B[2], k);
  s.head.dy = (s.head.dy || 0) + Math.abs(Math.sin(τ * 5)) * 4 + (u < 0.25 ? Math.sin(u / 0.25 * Math.PI) * 7 : 0);
  s.body.tilt = (s.body.tilt || 0) + lerp(A[2], B[2], late) * 0.45;
  s.front = B[3];
}                                    // seconds to move from one action's pose into the next
const FACE_BLEND = { shocked: 0.14, scared: 0.18 };         // a shock snaps, other feelings build

const SLEEVE = { suit: '#2f3644', police_vest: '#2c3442', uniform_ww2: '#6b6a45', uniform_grey: '#6c7276', armor: '#7a4a2a', tunic: '#7a5a3a', robe: '#4a3f8c', king_robe: '#9c1f2e', labcoat: '#f8f8f6', kimono: '#2b4f8e', hoodie: '#3f4a5a', peasant: '#a88a5c', sailor: '#f4f4f2', overalls: '#d9534f', mime: '#ffffff', jacket: '#5c6b3c', blouse: '#d12c2c', delivery: '#8a6232', vest_brown: '#8a6232' };

// two-bone IK: returns elbow/knee point; bend = +1/-1 picks the side the joint bulges to
export function ik(a, t, L1, L2, bend) {
  const dx = t[0] - a[0], dy = t[1] - a[1]; let d = Math.hypot(dx, dy);
  const reach = L1 + L2 - 0.5; let tt = t;
  if (d > reach) { tt = [a[0] + dx / d * reach, a[1] + dy / d * reach]; d = reach; }
  d = Math.max(d, Math.abs(L1 - L2) + 1);
  const ang = Math.atan2(tt[1] - a[1], tt[0] - a[0]);
  const c = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1);
  const k = ang + bend * Math.acos(c);
  return [[a[0] + Math.cos(k) * L1, a[1] + Math.sin(k) * L1], tt];
}

// ---------------- painter ----------------
export function upperM(b) { const by = b.y || 0, tl = b.tilt || 0; return { by, tl, c: Math.cos(tl), s: Math.sin(tl) }; }
export const toCanvas = (M, p) => { const x = p[0] - 256, y = p[1] - 700; return [256 + x * M.c - y * M.s, 700 + M.by + x * M.s + y * M.c]; };
const toLocal = (M, p) => { const x = p[0] - 256, y = p[1] - 700 - M.by; return [256 + x * M.c + y * M.s, 700 - x * M.s + y * M.c]; };

export function armPoints(side, st, M) {
  const sh = st.sideDir ? [256 + (side < 0 ? -12 : 12) * st.sideDir, 440] : SH[side < 0 ? 0 : 1], tgt = side < 0 ? st.handL : st.handR;
  if (tgt) {
    const to = toLocal(M, tgt);
    // chibi, holding something in front of the body: the elbows stick out, or the thick arms cross each other
    const out = st.chibi && !st.sideDir && to[1] > sh[1] + 40 ? -1 : 1;
    const [e, h] = ik(sh, to, UA, FA, (side < 0 ? -1 : 1) * out); return [sh, e, h];
  }
  const a = (side < 0 ? st.armL : st.armR) || [0.2, 0.12];
  const e = [sh[0] + side * Math.sin(a[0]) * UA, sh[1] + Math.cos(a[0]) * UA];
  return [sh, e, [e[0] + side * Math.sin(a[1]) * FA, e[1] + Math.cos(a[1]) * FA]];
}
function drawArm(g, p, skin, sleeve, fist) {
  hose(g, p, 17, INK); hose(g, p, 9, sleeve);
  g.beginPath(); g.arc(p[2][0], p[2][1], fist ? 19 : 16, 0, 7); sf(g, skin, 7);
}
/** fingers across the front of a held object and a thumb on the other side */
function grip(g, at, rot, skin) {
  g.save(); g.translate(at[0], at[1]); g.rotate(rot);
  const finger = (x0, y0, x1, y1, w) => { for (const [c, lw] of [[INK, w + 7], [skin, w]]) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineCap = 'round'; g.lineWidth = lw; g.strokeStyle = c; g.stroke(); } };
  for (const y of [-12, 3, 18]) finger(34, y, 17, y + 2, 9);
  finger(-30, 6, -23, -14, 10);
  g.restore();
}
function drawLeg(g, side, st, M, color, shoe) {
  if (st.sideDir) return drawSideLeg(g, side, st, M, color, shoe);
  const chibi = st.chibi, drop = chibi ? st.drop : 0;
  const base = HIP[side < 0 ? 0 : 1], hip = toCanvas(M, [base[0], base[1]]);
  hip[1] += drop;
  const L = (side < 0 ? st.legL : st.legR) || {};
  let foot = side < 0 ? st.footL : st.footR;
  if (!foot) foot = [HIP[side < 0 ? 0 : 1][0] + (L.dx ?? side * 10), FLOOR - (L.lift || 0) * 170];
  let knee;
  if (st.sit && !(side < 0 ? st.footL : st.footR)) { knee = [hip[0] + side * 26, hip[1] + 34]; foot = [knee[0] + side * 6, Math.max(knee[1] + 60, foot[1])]; }
  else { const r = ik(hip, foot, chibi ? CH.TH : TH, chibi ? CH.SN : SN, side < 0 ? 1 : -1); knee = r[0]; foot = r[1]; if (L.bend) knee = [knee[0] + side * L.bend * 30, knee[1]]; }
  if (chibi) { CH.leg(g, [hip, knee, foot], color); CH.sneaker(g, foot[0], foot[1], side, shoe); return; }
  hose(g, [hip, knee, foot], 15, color || INK);
  g.beginPath(); g.ellipse(foot[0] + side * 14, foot[1], 34, 15, 0, 0, 7); sf(g, shoe);
}

// profile leg: hip at the body centre, knee bends forward (toward the walking direction), shoe points forward
function drawSideLeg(g, side, st, M, color, shoe) {
  const d = st.sideDir, far = side < 0;
  const hip = toCanvas(M, [256 + (far ? -6 : 6) * d, 700]);
  let foot = far ? st.footL : st.footR;
  if (st.chibi) { hip[1] += CH.DROP; foot = [256 + (foot[0] - 256) * CH.STRIDE, FLOOR + (foot[1] - FLOOR) * CH.STRIDE]; }
  const [knee, f] = ik(hip, foot, st.chibi ? CH.TH : TH, st.chibi ? CH.SN : SN, d > 0 ? -1 : 1);
  const col = far ? '#3a3640' : (color || INK);
  const toe = (st.toe?.[far ? 0 : 1]) || 0;
  if (st.chibi) { CH.leg(g, [hip, knee, f], far ? '#201f27' : color); CH.sneaker(g, f[0], f[1], d, shoe, toe * d); return; }
  hose(g, [hip, knee, f], 15, col);
  g.save(); g.translate(f[0], f[1]); g.rotate(toe * d); g.beginPath(); g.ellipse(d * 16, 0, 36, 14, 0, 0, 7); sf(g, far ? '#2e2c33' : shoe); g.restore();
}

export function prop2d(g, P) {
  if (!P) return;
  const { x = 256, y = 600, r = 95, rot = 0 } = P;
  g.save(); g.translate(x, y); g.rotate(rot);
  if (P.type === 'wheel') {
    g.beginPath(); g.ellipse(0, 0, r, r * 0.92, 0, 0, 7); g.strokeStyle = INK; g.lineWidth = 30; g.stroke(); g.strokeStyle = '#2b2a30'; g.lineWidth = 20; g.stroke();
    for (const a of [Math.PI / 2, Math.PI + 0.35, -0.35]) ln(g, [[0, 0], [Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.85]], 16, '#2b2a30');
    g.beginPath(); g.arc(0, 0, r * 0.28, 0, 7); sf(g, '#3a3a42', 7);
  } else if (P.type === 'handlebar' || P.type === 'bike') {
    if (P.type === 'bike') { g.beginPath(); g.ellipse(0, 300, 22, 128, 0, 0, 7); g.strokeStyle = INK; g.lineWidth = 16; g.stroke(); ln(g, [[0, 30], [0, 300]], 12, P.color || '#c8303c'); }
    ln(g, [[-118, 0], [118, 0]], 14, '#3a3a42'); ln(g, [[0, 0], [0, 40]], 14, '#3a3a42');
    for (const s of [-1, 1]) { g.beginPath(); g.roundRect(s * 118 - 18, -12, 36, 24, 8); sf(g, '#1d1a1f', 5); }
  } else if (P.type === 'newspaper') { g.rotate(-rot); item(g, 'newspaper', 0, 0, {}); }
  else if (P.type === 'cash') {          // a stack of plain green notes (never a real banknote design)
    const n = P.n ?? 5; for (let k = 0; k < n; k++) { g.beginPath(); g.rect(-70 + (k % 2) * 4, -k * 9, 140, 52); sf(g, k === n - 1 ? (P.color || '#8cc97a') : '#6fae5e', 6); }
    g.beginPath(); g.rect(-14, -(n - 1) * 9, 28, 52); sf(g, '#e9e2c8', 4);
    if (P.flick) { g.save(); g.translate(40, -n * 9); g.rotate(-0.5 - P.flick * 0.9); g.beginPath(); g.rect(-6, -48, 140, 50); sf(g, P.color || '#8cc97a', 6); g.restore(); }
  } else if (P.type === 'box') { g.beginPath(); g.rect(-r, -r * 0.8, r * 2, r * 1.6); sf(g, P.color || '#c9a26b', 9); ln(g, [[-r, -r * 0.35], [r, -r * 0.35]], 6, '#8a6a3e'); ln(g, [[0, -r * 0.8], [0, -r * 0.35]], 8, '#8a6a3e'); }
  else if (P.type === 'bag') { g.beginPath(); g.moveTo(-r * 0.8, -r * 0.4); g.quadraticCurveTo(-r * 1.05, r, 0, r); g.quadraticCurveTo(r * 1.05, r, r * 0.8, -r * 0.4); g.closePath(); sf(g, P.color || '#7a6a52', 9); g.beginPath(); g.ellipse(0, -r * 0.5, r * 0.45, r * 0.2, 0, 0, 7); sf(g, shade(P.color || '#7a6a52', 0.8), 7); if (P.label !== false) { g.font = `900 ${Math.round(r * 0.7)}px Archivo Black, "Be Vietnam Pro", Arial Black, sans-serif`; g.fillStyle = '#f2e6b8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(P.label || '£', 0, r * 0.35); } }
  else if (P.type === 'envelope') { g.beginPath(); g.rect(-75, -48, 150, 96); sf(g, P.color || '#f1e7cf', 7); ln(g, [[-75, -48], [0, 8], [75, -48]], 6); }
  else if (P.type === 'sign') {          // a hand-held sign: text in Archivo Black, auto-sized
    const w = P.w ?? 300, h = P.h ?? 150; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 12); sf(g, P.bg || '#fbfaf6', 9);
    const lines = [].concat(P.text || ''); let fs = Math.min(h * 0.8 / lines.length, 70);
    g.fillStyle = P.fg || '#1d1a22'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (; fs > 14; fs -= 2) { g.font = `900 ${fs}px Archivo Black, "Be Vietnam Pro", Arial Black, sans-serif`; if (lines.every(l => g.measureText(l).width < w * 0.88)) break; }
    lines.forEach((l, i) => g.fillText(l, 0, (i - (lines.length - 1) / 2) * fs * 1.1));
  }
  g.restore();
}

export function emote(g, kind, t) {
  if (!kind || kind === 'sweat' || kind === 'anger') return;
  const x = CX + R * 1.1, y = CY - R * 0.95 + Math.sin(t * 6) * 6;
  g.save(); g.font = 'bold 120px "Archivo Black", "Be Vietnam Pro", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = INK;
  if (['!', '?', '!?', '!!', '?!'].includes(kind)) { g.fillStyle = kind.startsWith('?') ? '#5ab0ff' : '#ffcf2e'; g.strokeText(kind, x, y); g.fillText(kind, x, y); }
  else if (kind === 'heart') { g.beginPath(); g.moveTo(x, y + 40); g.bezierCurveTo(x - 60, y, x - 30, y - 50, x, y - 18); g.bezierCurveTo(x + 30, y - 50, x + 60, y, x, y + 40); g.fillStyle = '#e5344a'; g.fill(); g.stroke(); }
  else if (kind === 'zzz') { g.font = 'bold 70px "Archivo Black", "Be Vietnam Pro", sans-serif'; g.fillStyle = '#fff'; ['z', 'z', 'Z'].forEach((c, i) => { g.strokeText(c, x - 30 + i * 30, y + 30 - i * 30); g.fillText(c, x - 30 + i * 30, y + 30 - i * 30); }); }
  else if (kind === 'sparkle') { for (let i = 0; i < 3; i++) { const a = i * 2.1 + t * 2, px = x + Math.cos(a) * 40, py = y + Math.sin(a) * 30; g.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? 6 : 22, an = k * Math.PI / 4; g.lineTo(px + Math.cos(an) * r, py + Math.sin(an) * r); } g.closePath(); g.fillStyle = '#ffe27a'; g.fill(); } }
  else if (kind === 'shock') { for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i - 2) * 0.45; ln(g, [[CX + Math.cos(a) * R * 1.2, CY - 30 + Math.sin(a) * R * 1.2], [CX + Math.cos(a) * R * 1.5, CY - 30 + Math.sin(a) * R * 1.5]], 9); } }
  else if (kind === 'idea') { g.beginPath(); g.arc(x, y - 10, 34, 0, 7); g.fillStyle = '#ffe27a'; g.fill(); g.stroke(); g.beginPath(); g.rect(x - 16, y + 22, 32, 22); g.fillStyle = '#9aa0a8'; g.fill(); g.stroke(); }
  else if (kind === 'music') { g.fillStyle = INK; g.fillText('♪', x, y); }
  g.restore();
}

// look.signature: one detail the viewer remembers this person by (the hero should have one):
// scarf | longscarf | bowtie | badge | medal | hourglass | eyepatch | bandage | earring | scar | gold_tooth ; colour: signatureColor
function signatureBody(g, look) {
  const c = look.signatureColor, k = look.signature;
  if (k === 'scarf') { g.beginPath(); g.roundRect(186, 400, 140, 46, 20); sf(g, c || '#c8303c', 8); g.beginPath(); g.moveTo(290, 430); g.lineTo(320, 560); g.lineTo(282, 556); g.lineTo(268, 440); g.closePath(); sf(g, c || '#c8303c', 7); }
  if (k === 'longscarf') { g.beginPath(); g.roundRect(180, 398, 152, 54, 24); sf(g, c || '#e8322f', 8); ln(g, [[196, 424], [316, 420]], 6, shade(c || '#e8322f', 0.7)); }
  if (k === 'hourglass') { ln(g, [[214, 410], [256, 500], [298, 410]], 6, '#e8b93a'); g.beginPath(); g.moveTo(230, 492); g.lineTo(282, 492); g.lineTo(264, 526); g.lineTo(282, 560); g.lineTo(230, 560); g.lineTo(248, 526); g.closePath(); g.save(); g.shadowColor = c || '#2fe0ff'; g.shadowBlur = 26; sf(g, c || '#2fe0ff', 7); g.restore(); for (const y of [486, 558]) { g.beginPath(); g.roundRect(222, y, 68, 12, 5); sf(g, '#e8b93a', 5); } }
  if (k === 'bowtie') { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(256, 425); g.lineTo(256 + s * 46, 405); g.lineTo(256 + s * 46, 447); g.closePath(); sf(g, c || '#c8303c', 7); } g.beginPath(); g.arc(256, 426, 11, 0, 7); sf(g, c || '#c8303c', 6); }
  if (k === 'badge' || k === 'medal') { const y = k === 'medal' ? 520 : 500, x = k === 'medal' ? 222 : 300; if (k === 'medal') { g.beginPath(); g.rect(x - 14, y - 50, 28, 40); sf(g, '#2b5aa8', 5); } g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 12 : 28; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); sf(g, c || '#e8b93a', 6); }
}
export function signatureHead(g, look, turn) {
  const c = look.signatureColor, k = look.art && look.signature === 'earring' ? null : look.signature, cx = CX + turn * R * 0.32;
  if (k === 'eyepatch') { ln(g, [[cx - R * 0.95, CY - 60], [cx + R * 0.9, CY + 30]], 8); g.beginPath(); g.ellipse(cx + R * 0.32, CY + 16, 38, 32, 0, 0, 7); sf(g, '#1b1b22', 6); }
  if (k === 'bandage') { g.save(); g.translate(cx - R * 0.45, CY - R * 0.55); g.rotate(-0.5); g.beginPath(); g.roundRect(-46, -16, 92, 32, 8); sf(g, c || '#f2d7b0', 6); ln(g, [[-10, -16], [-10, 16]], 4, '#c9a27a'); ln(g, [[10, -16], [10, 16]], 4, '#c9a27a'); g.restore(); }
  if (k === 'scar') { ln(g, [[cx - R * 0.55, CY - 40], [cx - R * 0.35, CY + 40]], 7, '#b0524a'); for (let i = 0; i < 3; i++) ln(g, [[cx - R * 0.55 - 12 + i * 4, CY - 22 + i * 26], [cx - R * 0.35 + 12 + i * 4, CY - 30 + i * 26]], 5, '#b0524a'); }
  if (k === 'earring') { g.beginPath(); g.arc(CX - R * 0.98, CY + 50, 12, 0, 7); sf(g, c || '#e8b93a', 5); }
  if (k === 'gold_tooth') { g.beginPath(); g.rect(cx + 8, CY + 80, 16, 16); sf(g, c || '#e8b93a', 4); }
}

export function paint(g, look, st, t = 0, sway = 0) {
  g.clearRect(0, 0, W, 1024);
  const skin = look.skin || '#fbfaf6';
  const sleeve = look.sleeve || (['toga', 'chiton', 'dress'].includes(look.outfit) ? skin : SLEEVE[look.outfit] || look.color || '#9fc8ec');
  const chibi = !!look.chibi, drop = chibi ? CH.DROP - (st.sit ? CH.SIT_LIFT : 0) : 0;
  if (chibi) st = raiseForBigHead({ ...st, chibi: true, drop });
  const shoe = look.shoe || (['toga', 'chiton'].includes(look.outfit) ? '#8a5a32' : chibi ? null : '#24242a');
  const v2 = chibi && A2.art2On();
  if (v2) look = { ...look, art: A2 };
  const armOf = v2 ? (g, p, sk, sl, fist) => A2.arm(g, p, sk, sl, fist, look) : chibi ? CH.arm : drawArm;
  const b = st.body || {}, hd = st.head || {}, M = upperM(b);
  g.save(); g.translate(X0 + (b.x || 0), 0);
  drawLeg(g, -1, st, M, look.legColor, shoe); drawLeg(g, 1, st, M, look.legColor, shoe);
  if (st.prop2d?.behind) { g.save(); g.translate(0, drop); prop2d(g, st.prop2d); g.restore(); }
  if (chibi && !st.sit) CH.hips(g, ...toCanvas(M, [256, 700]).map((v, i) => v + (i ? drop : 0)), look.legColor);
  // upper body frame
  g.save(); g.translate(0, drop); g.translate(256, 700 + M.by); g.rotate(M.tl); g.translate(-256, -700);
  if (look.cape) { g.beginPath(); g.moveTo(170, 410); g.lineTo(342, 410); g.lineTo(400 - sway * 120, 900); g.lineTo(112 - sway * 120, 900); g.closePath(); sf(g, look.cape); }
  if (look.signature === 'longscarf') {   // the loose end streams behind
    const c = look.signatureColor || '#e8322f', d = sway * 90;
    g.beginPath(); g.moveTo(300, 404); g.bezierCurveTo(400 - d, 380, 420 - d, 500, 496 - d, 452); g.lineTo(480 - d, 500); g.lineTo(506 - d, 534); g.bezierCurveTo(420 - d, 580, 392 - d, 440, 306, 456); g.closePath(); sf(g, c, 8);
  }
  const headT = () => { g.translate(256, 395 + (hd.dy || 0)); g.rotate(hd.tilt || 0); if (chibi) g.scale(CH.HEAD, CH.HEAD); g.translate(-256, -395); };
  // "hood": true — the hood of a sweater resting on the back, seen round the neck
  if (look.hood) { g.beginPath(); g.ellipse(256, 420, 128, 68, 0, 0, Math.PI * 2); sf(g, shade(look.color || '#3f4a5a', 0.82)); }
  const ownHair = v2 && A2.HAIR.includes(look.hair);
  g.save(); headT(); (ownHair ? A2.hairBack : hairBack)(g, look.hair, look.hairColor, sway, look); g.restore();
  const pL0 = armPoints(-1, st, M);
  if (st.sideDir) { armOf(g, pL0, skin, shade(sleeve.startsWith('#') ? sleeve : '#888888', 0.7), st.fistL); g.save(); g.translate(256, 0); g.scale(0.84, 1); g.translate(-256, 0); }
  g.save();
  if (chibi) { g.translate(256, 395); g.scale(CH.TORSO_W, CH.SKIRTS.includes(look.outfit) ? 0.9 : 1); g.translate(-256, -395); }
  (v2 && A2.OUTFITS.includes(look.outfit || 'shirt') ? A2.outfit : outfit)(g, look.outfit || 'shirt', look, skin);
  g.restore();
  if (st.sideDir) g.restore();
  signatureBody(g, look);
  // soft side shading on the torso
  g.save(); g.beginPath(); g.roundRect(168, 395, 176, 330, 70); g.clip(); const sg = g.createLinearGradient(200, 0, 344, 0); sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(0.6, 'rgba(0,0,0,0)'); sg.addColorStop(1, hasVolume() ? 'rgba(20,10,40,0.36)' : 'rgba(20,10,40,0.22)'); g.fillStyle = sg; g.fillRect(160, 390, 200, 340);
  if (hasVolume()) { const hg = g.createLinearGradient(178, 0, 250, 0); hg.addColorStop(0, 'rgba(255,255,255,0.28)'); hg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = hg; g.fillRect(168, 395, 90, 330); }
  g.restore();
  const armsAt = (side) => {
    const now = armPoints(side, st, M);
    if (!st.prev) return now;
    const was = armPoints(side, st.prev, M);
    return now.map((p, i) => { const k = i === 2 ? st.mixHand ?? st.mix : st.mix; return [lerp(was[i][0], p[0], k), lerp(was[i][1], p[1], k)]; });
  };
  const pL = armsAt(-1), pR = armsAt(1);
  const arms = () => {
    if (!st.sideDir) armOf(g, pL, skin, sleeve, st.fistL);
    const held = look.item && st.showItem !== false;
    const drawItem = () => { g.save(); g.translate(pR[2][0], pR[2][1]); g.rotate(st.itemRot || 0); if (NATURAL) g.scale(1.7, 1.7); item(g, look.item, 0, 0, look); g.restore(); };
    if (held && NATURAL) { armOf(g, pR, skin, sleeve, true); drawItem(); grip(g, pR[2], st.itemRot || 0, skin); return; }
    if (held) drawItem();
    armOf(g, pR, skin, sleeve, st.fistR);
  };
  // the big chibi head would swallow a raised hand: draw the arms over it then
  const late = st.front || (st.prop2d && !st.prop2d.behind) || (chibi && (pL[2][1] < 400 || pR[2][1] < 400));
  if (!late) arms();
  // head
  g.save(); headT();
  headShape(g, skin);
  if (st.back) {   // seen from behind (over-the-shoulder foreground): back of the head, no face
    if (!['bald', 'none'].includes(look.hair)) { g.beginPath(); if (chibi) g.ellipse(CX, CY, R * 0.99, R * 0.9, 0, 0, Math.PI * 2); else g.ellipse(CX, CY - 10, R * 0.98, R * 0.92, 0, Math.PI * 0.92, Math.PI * 2.08); g.closePath(); sf(g, look.hairColor || '#3a2a22', 8); }
    if (v2 && A2.HATS.includes(look.hat)) A2.hat(g, look.hat, look, hd.turn || 0); else if (look.hat && look.hat !== 'none') hat(g, look.hat, look);
    g.restore(); g.restore();
    if (late) { g.save(); g.translate(0, drop); g.translate(256, 700 + M.by); g.rotate(M.tl); g.translate(-256, -700); arms(); g.restore(); }
    g.restore(); return;
  }
  if (v2) A2.ears(g, skin, hd.turn || 0, look);
  if (ownHair) A2.hairFront(g, look.hair, look.hairColor, sway, hd.turn || 0, look); else hairFront(g, look.hair, look.hairColor, sway, hd.turn || 0);
  face(g, { ...st.face, turn: hd.turn, t }, skin, look);
  if (look.facial) { g.save(); g.translate((hd.turn || 0) * R * 0.32, 0); facialHair(g, look.facial, look.facialColor || look.hairColor); g.restore(); }
  if (look.glasses) { const cx = CX + (hd.turn || 0) * R * 0.32; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * R * 0.32, CY + 18, R * 0.2, 0, 7); g.strokeStyle = INK; g.lineWidth = 8; g.stroke(); } ln(g, [[cx - R * 0.12, CY + 14], [cx + R * 0.12, CY + 14]], 7); }
  if (v2 && A2.HATS.includes(look.hat)) A2.hat(g, look.hat, look, hd.turn || 0);
  else if (look.hat && look.hat !== 'none') { g.save(); g.translate((hd.turn || 0) * R * 0.08, 0); hat(g, look.hat, look); g.restore(); }
  signatureHead(g, look, hd.turn || 0);
  emote(g, st.face?.emote, t);
  g.restore();
  if (st.binoculars) for (const dx of [-26, 26]) { g.beginPath(); g.roundRect(256 + dx - 22, 232, 44, 64, 10); sf(g, '#2b2b2b', 7); }
  g.restore(); // upper body
  if (st.prop2d && !st.prop2d.behind) { g.save(); g.translate(0, drop); prop2d(g, st.prop2d); g.restore(); }
  if (late) { g.save(); g.translate(0, drop); g.translate(256, 700 + M.by); g.rotate(M.tl); g.translate(-256, -700); arms(); g.restore(); }
  g.restore();
}

/** things held over the head go up again: the upper body is drawn lower and the head is bigger */
function raiseForBigHead(st) {
  const out = (a, hand) => (!hand && a && a[0] > 1.9 && a[1] > 2.6 ? [a[0] - 0.25, a[1] - 0.6] : a);
  st = { ...st, armL: out(st.armL, st.handL), armR: out(st.armR, st.handR) };
  if (!st.prop2d || !(st.handL?.[1] < 300 && st.handR?.[1] < 300)) return st;
  const up = (p, side) => [256 + side * 360, p[1] - CH.DROP];   // and wider apart, beside the face
  return { ...st, handL: up(st.handL, -1), handR: up(st.handR, 1), prop2d: { ...st.prop2d, y: st.prop2d.y - CH.DROP } };
}

// ---------------- poses ----------------
const P = (o) => ({ armL: [0.2, 0.12], armR: [0.2, 0.12], body: {}, head: {}, ...o });
export const POSES = {
  stand: P({}), point: P({ armL: [2.3, 2.95], fistL: true }), point_side: P({ armR: [1.55, 1.6] }), point_down: P({ armR: [0.9, 0.7] }),
  hips: P({ armL: [0.95, -0.75], armR: [0.95, -0.75] }), crossed: P({ armL: [0.45, -1.62], armR: [0.45, -1.55], front: true }),
  shrug: P({ armL: [1.15, 2.4], armR: [1.15, 2.4], head: { tilt: 0.12 } }), raise: P({ armL: [2.6, 2.95], armR: [2.6, 2.95] }),
  lift: P({ armL: [2.55, 2.95], armR: [2.55, 2.95], legL: { dx: -40 }, legR: { dx: 40 } }), hold: P({ armR: [0.85, 2.5] }),
  wave: P({ armR: [2.1, 2.9] }), salute: P({ armR: [2.2, -2.35], front: true }),
  binoculars: P({ armL: [0.55, -2.55], armR: [0.55, -2.55], front: true, binoculars: true }),
  facepalm: P({ armR: [0.45, -2.75], front: true, head: { tilt: 0.12, dy: 6 } }), think: P({ armR: [0.35, -2.95], armL: [0.5, -1.6], front: true, head: { tilt: -0.1 } }),
  fist: P({ armL: [2.0, 3.05], fistL: true }), push: P({ armL: [1.35, 1.85], armR: [1.35, 1.85], legL: { dx: -46 }, legR: { dx: 40 } }),
  clap: P({ armL: [0.35, -1.75], armR: [0.35, -1.75], front: true }), belly: P({ armL: [0.4, -1.2], armR: [0.4, -1.2], front: true }),
  cover: P({ armL: [0.5, -2.3], armR: [0.5, -2.3], front: true }), behind_head: P({ handL: [150, 200], handR: [362, 200], front: false }),
  sit: P({ sit: true }), mic: P({ handR: [470, 430], itemRot: 0.3 }),
};

function blend(a, b, k) {
  if (k <= 0) return a; if (k >= 1) return b;
  const out = { ...a, ...b };
  for (const key of ['armL', 'armR']) if (a[key] && b[key]) out[key] = [lerp(a[key][0], b[key][0], k), lerp(a[key][1], b[key][1], k)];
  for (const key of ['handL', 'handR', 'footL', 'footR']) if (a[key] && b[key]) out[key] = [lerp(a[key][0], b[key][0], k), lerp(a[key][1], b[key][1], k)];
  for (const key of ['legL', 'legR', 'body', 'head']) { const A = a[key] || {}, B = b[key] || {}; out[key] = {}; for (const f of new Set([...Object.keys(A), ...Object.keys(B)])) out[key][f] = lerp(A[f] || 0, B[f] || 0, k); }
  out.front = k < 0.5 ? a.front : b.front; out.binoculars = k < 0.5 ? a.binoculars : b.binoculars;
  return out;
}

// ---------------- actions ----------------
const idle = (s, τ, p = {}) => { s.body.y = (s.body.y || 0) + Math.sin(τ * 2.4 + (p.phase || 0)) * 3; if (s.armL && !s.handL) s.armL[0] += Math.sin(τ * 1.7) * 0.03; if (s.armR && !s.handR) s.armR[0] += Math.sin(τ * 1.9 + 1) * 0.03; s.head.tilt = (s.head.tilt || 0) + Math.sin(τ * 0.9 + (p.phase || 0)) * 0.025; return s; };
function gait(s, τ, p, running) {
  const H = p.heightM || 2.6, pxm = 1024 / H;
  const stepM = (p.stride ?? (running ? 0.95 : 0.6)) * H / 2.6;
  const cycleM = stepM * 2;
  let φ = p.dist != null ? p.dist / cycleM : τ / (running ? 0.36 : 0.6);
  φ = ((φ % 1) + 1) % 1;
  const mode = p.motion?.mode || 'front', d = p.motion?.dir || 1;
  const liftPx = (running ? 95 : 52), S = Math.min(stepM * pxm, running ? 300 : 230);
  const footAt = (ph) => { // stance 0..0.5 (planted, slides back with the ground), swing 0.5..1 (arc forward)
    ph = ((ph % 1) + 1) % 1;
    if (ph < 0.5) { const u = ph / 0.5; return { x: S / 2 - S * u, y: 0, toe: u > 0.8 ? (u - 0.8) * 2.5 : 0 }; }
    const u = (ph - 0.5) / 0.5, e = u * u * (3 - 2 * u);
    return { x: -S / 2 + S * e, y: -Math.sin(Math.PI * u) * liftPx * (running ? 1 : 1) - (u < 0.25 ? u * 40 : 0), toe: u < 0.3 ? -0.5 * (1 - u / 0.3) : (u > 0.85 ? (0.15 - (u - 0.85)) : 0) };
  };
  const A = footAt(φ), B = footAt(φ + 0.5);
  if (mode === 'side') {
    s.sideDir = d;
    s.footR = [256 + d * A.x, FLOOR + A.y]; s.footL = [256 + d * B.x, FLOOR + B.y]; s.toe = [B.toe, A.toe];
    s.body.y = (running ? 16 : 8) - Math.cos(φ * 4 * Math.PI) * (running ? 14 : 7);
    s.body.tilt = d * (running ? 0.16 : 0.05); s.head.turn = d * 0.9; s.head.tilt = -d * (running ? 0.08 : 0.02);
    const sw = Math.sin(φ * 2 * Math.PI) * (running ? 0.9 : 0.5);
    const hand = (sh, a, bend) => { const L = running ? 150 : 200; return [sh[0] + d * Math.sin(a) * L + d * bend, sh[1] + Math.cos(a) * L - Math.abs(bend) * 0.3]; };
    s.handR = hand([256 + 12 * d, 440], -sw, running ? 50 : 12); s.handL = hand([256 - 12 * d, 440], sw, running ? 50 : 12);
    if (running) { s.fistL = s.fistR = true; }
  } else {
    // facing the camera: the swinging foot lifts and comes closer (a little lower on screen), hips sway over the planted foot
    const L = { x: -14, ...A }, Rr = { x: 14, ...B };
    s.footL = [228 - 10 + A.x * 0.08, FLOOR + A.y * 0.6 + (A.y < 0 ? 0 : 0) + (φ < 0.5 ? -6 * (1 - φ / 0.5) : 10 * Math.sin(Math.PI * (φ - 0.5) / 0.5))];
    s.footR = [284 + 10 - B.x * 0.08, FLOOR + B.y * 0.6 + (((φ + 0.5) % 1) < 0.5 ? -6 * (1 - ((φ + 0.5) % 1) / 0.5) : 10 * Math.sin(Math.PI * (((φ + 0.5) % 1) - 0.5) / 0.5))];
    s.body.x = Math.sin(φ * 2 * Math.PI) * (running ? 6 : 5);
    s.body.y = (running ? 16 : 8) - Math.cos(φ * 4 * Math.PI) * (running ? 14 : 6);
    s.body.tilt = Math.sin(φ * 2 * Math.PI) * 0.025 + (running ? 0.04 : 0);
    s.head.tilt = -Math.sin(φ * 2 * Math.PI) * 0.025; s.head.turn = p.turn ?? 0;
    if (NATURAL) s.head.dy = (s.head.dy || 0) - Math.cos(φ * 4 * Math.PI - 1.1) * (running ? 9 : 6);
    const sw = Math.sin(φ * 2 * Math.PI);
    if (!s.handL) s.armL = running ? [0.45 + 0.3 * sw, -0.7 - 0.6 * Math.max(0, sw)] : [0.2 + 0.12 * Math.max(0, sw), 0.12 + 0.45 * Math.max(0, sw)];
    if (!s.handR) s.armR = running ? [0.45 - 0.3 * sw, -0.7 - 0.6 * Math.max(0, -sw)] : [0.2 + 0.12 * Math.max(0, -sw), 0.12 + 0.45 * Math.max(0, -sw)];
  }
  return s;
}

const sitBase = (s, y = 150) => { s.sit = true; s.body.y = (s.body.y || 0) + y; return s; };
export const ACTIONS = {
  idle,
  talk(s, τ, p) { idle(s, τ, p); if (NATURAL) { gestureTalk(s, τ, p); s.talking = true; return s; } s.head.tilt += Math.sin(τ * 3.1) * 0.05; s.head.dy = (s.head.dy || 0) + Math.abs(Math.sin(τ * 5)) * 3; if (!p.still && !s.handR) s.armR = [0.75 + 0.35 * Math.sin(τ * 2.6), 1.5 + 0.7 * Math.sin(τ * 2.6 + 0.6)]; s.talking = true; return s; },
  shout(s, τ, p) { s.talking = true; s.armL = [2.1 + 0.2 * Math.sin(τ * 9), 3.0]; s.fistL = true; s.head.tilt = 0.05 * Math.sin(τ * 9); s.body.x = Math.sin(τ * 18) * 2; s.head.turn = p.turn ?? 0.3; s.suggest = { expr: 'shouting' }; return s; },
  // Walk cycle driven by distance travelled, so feet stay planted (no sliding).
  // p.motion = {mode: 'side'|'front', dir: ±1} is set by the Actor from the screen-space direction of travel.
  walk(s, τ, p) { return gait(s, τ, p, false); },
  march(s, τ, p) { ACTIONS.walk(s, τ, { ...p, stride: 0.5 }); if (!s.sideDir) { const sw = Math.sin(τ / 0.5 * Math.PI * 2); s.armL = [0.2 + 0.6 * Math.max(0, -sw), 0.2 + 0.6 * Math.max(0, -sw)]; s.armR = [0.2 + 0.6 * Math.max(0, sw), 0.2 + 0.6 * Math.max(0, sw)]; } return s; },
  run(s, τ, p) { return gait(s, τ, p, true); },
  sneak(s, τ, p) { ACTIONS.walk(s, τ, { ...p, stride: 0.45 }); s.body.y += 40; s.handL = null; s.handR = null; s.armL = [0.7, -1.3]; s.armR = [0.7, -1.3]; s.front = true; s.face = { ...s.face, gaze: Math.sin(τ * 2) }; s.head.turn = Math.sin(τ * 2) * 0.4; return s; },
  mimic(s, τ, p) { ACTIONS.walk(s, τ, { ...p, stride: 0.75 }); s.handL = null; s.handR = null; s.armL = [1.4 + 0.3 * Math.sin(τ * 9), 2.2]; s.armR = [1.4 - 0.3 * Math.sin(τ * 9), 0.6]; s.body.tilt = 0.12 * Math.sin(τ * 4.5); s.head.tilt = -0.1 * Math.sin(τ * 4.5); s.suggest = { expr: 'smug' }; return s; },
  jump(s, τ, p) { const h = p.height ?? 1.2, air = p.air ?? 0.6, pre = 0.14, w = {}; if (τ < pre) { const k = τ / pre; s.body.y = 34 * k; s.legL = { dx: -24, bend: k }; s.legR = { dx: 24, bend: k }; s.armL = [0.4 + k * 0.5, 0.3]; s.armR = [0.4 + k * 0.5, 0.3]; w.sy = 1 - 0.08 * k; w.sx = 1 + 0.05 * k; } else if (τ < pre + air) { const u = (τ - pre) / air; w.y = h * 4 * u * (1 - u); s.armL = [2.6, 2.9]; s.armR = [2.6, 2.9]; s.legL = { dx: -20, lift: 0.35 }; s.legR = { dx: 20, lift: 0.35 }; w.sy = 1.06 - 0.06 * u; w.sx = 0.97; } else { const k = clamp((τ - pre - air) / 0.18); s.body.y = 30 * (1 - k); w.sy = 1 - 0.1 * (1 - k); w.sx = 1 + 0.06 * (1 - k); s.legL = { dx: -24 }; s.legR = { dx: 24 }; } s.world = w; return s; },
  hop(s, τ, p) { const per = p.cycle || 0.42, u = (τ % per) / per; s.world = { y: (p.height ?? 0.35) * 4 * u * (1 - u), sy: 1 + 0.05 * Math.sin(u * Math.PI) }; s.legL = { dx: -10, lift: 0.15 * Math.sin(u * Math.PI) }; s.legR = { dx: 10, lift: 0.15 * Math.sin(u * Math.PI) }; return s; },
  wave(s, τ) { s.armR = [2.1, 2.85 + 0.35 * Math.sin(τ * 11)]; s.handR = null; return idle(s, τ); },
  point(s, τ, p) { const k = smooth(τ / 0.18); if (p.side) { s.armR = [lerp(s.armR?.[0] ?? 0.2, 1.55, k), lerp(s.armR?.[1] ?? 0.1, 1.58, k) + 0.08 * Math.sin(τ * 14) * (τ < 0.8 ? 1 : 0)]; s.head.turn = 0.4 * k; } else { s.armL = [lerp(s.armL?.[0] ?? 0.2, 2.3, k), lerp(s.armL?.[1] ?? 0.1, 2.95, k)]; s.fistL = true; } return idle(s, τ); },
  lift(s, τ) { s.armL = [2.55, 2.95]; s.armR = [2.55, 2.95]; s.legL = { dx: -42 }; s.legR = { dx: 42 }; s.body.y = 24 + Math.sin(τ * 3) * 4; s.body.x = Math.sin(τ * 47) * 3; s.head.dy = 8; return s; },
  strain(s, τ, p) { ACTIONS.lift(s, τ, p); s.face = { ...s.face, emote: s.face.emote || 'sweat' }; s.body.x = Math.sin(τ * 61) * 5; return s; },
  carry(s, τ, p) { ACTIONS.walk(s, τ, p); s.handL = null; s.handR = null; s.armL = [2.55, 2.95]; s.armR = [2.55, 2.95]; return s; },
  push(s, τ, p) { s.armL = [1.35, 1.85]; s.armR = [1.35, 1.85]; s.legL = { dx: -46 }; s.legR = { dx: 40 }; s.body.tilt = (p.dir ?? 1) * 0.14; s.body.x = Math.sin(τ * 40) * 3; s.body.y = 14; return s; },
  laugh(s, τ) { s.body.y = (s.body.y || 0) - Math.abs(Math.sin(τ * 13)) * 14 + 6; s.head.tilt = -0.12 + 0.05 * Math.sin(τ * 13); if (!s.sit) { s.armL = [0.4, -1.2]; s.armR = [0.4, -1.2]; s.front = true; } s.suggest = { expr: 'laugh' }; return s; },
  cheer(s, τ, p) { const u = Math.sin(τ * 9); s.armL = [2.5 + 0.25 * u, 2.95]; s.armR = [2.5 - 0.25 * u, 2.95]; s.fistL = s.fistR = true; ACTIONS.hop(s, τ, { height: p.height ?? 0.4, cycle: 0.4 }); s.suggest = { expr: 'excited' }; return s; },
  clap(s, τ) { const k = (Math.sin(τ * 14) + 1) / 2; s.armL = [0.35, -1.25 - 0.55 * k]; s.armR = [0.35, -1.25 - 0.55 * k]; s.front = true; s.body.y = (s.body.y || 0) + Math.sin(τ * 7) * 3; return s; },
  dance(s, τ) { const u = Math.sin(τ * 6.5); s.armL = u > 0 ? [2.4, 2.9] : [0.9, -0.7]; s.armR = u > 0 ? [0.9, -0.7] : [2.4, 2.9]; s.body.tilt = 0.14 * u; s.body.y = -Math.abs(Math.sin(τ * 6.5)) * 16 + 8; s.legL = { dx: -14, lift: Math.max(0, u) * 0.3 }; s.legR = { dx: 14, lift: Math.max(0, -u) * 0.3 }; s.suggest = { expr: 'happy' }; return s; },
  tremble(s, τ) { s.body.x = Math.sin(τ * 70) * 5; s.body.y = (s.body.y || 0) + 10; s.armL = [0.55, -2.2]; s.armR = [0.55, -2.2]; s.front = true; s.legL = { dx: 8 }; s.legR = { dx: -8 }; s.suggest = { expr: 'scared' }; return s; },
  shrug(s, τ) { return blend(s, { ...clone(POSES.shrug), face: s.face, sit: s.sit, body: { ...s.body, ...POSES.shrug.body } }, smooth(τ / 0.3)); },
  nod(s, τ) { s.head.dy = Math.max(0, Math.sin(τ * 10)) * 14; return idle(s, τ); },
  headshake(s, τ) { s.head.turn = Math.sin(τ * 11) * 0.7; s.head.tilt = Math.sin(τ * 11) * 0.05; return idle(s, τ); },
  look_around(s, τ) { s.head.turn = Math.sin(τ * 2.2) * 0.8; s.face = { ...s.face, gaze: Math.sin(τ * 2.2) }; return idle(s, τ); },
  facepalm(s, τ) { const k = smooth(τ / 0.3); s = blend(s, { ...clone(POSES.facepalm), face: s.face, sit: s.sit, body: s.body }, k); s.head.dy = (s.head.dy || 0) + 8 * k; return s; },
  think(s, τ) { s = blend(s, { ...clone(POSES.think), face: s.face, sit: s.sit, body: s.body }, smooth(τ / 0.3)); s.face = { ...s.face, gaze: 0.6, gazeY: -1 }; s.head.tilt = -0.1 + 0.03 * Math.sin(τ * 2); return s; },
  salute(s, τ) { return blend(s, { ...clone(POSES.salute), face: s.face, sit: s.sit, body: s.body }, smooth(τ / 0.2)); },
  fist_shake(s, τ) { s.armL = [2.1 + 0.15 * Math.sin(τ * 22), 3.0]; s.fistL = true; s.body.x = Math.sin(τ * 22) * 2; s.suggest = { expr: 'angry' }; return s; },
  throw(s, τ) { if (τ < 0.3) { const k = smooth(τ / 0.3); s.armR = [lerp(0.2, 2.8, k), lerp(0.1, 3.1, k)]; s.body.tilt = -0.1 * k; } else { const k = smooth((τ - 0.3) / 0.15); s.armR = [lerp(2.8, 1.1, k), lerp(3.1, 0.6, k)]; s.body.tilt = lerp(-0.1, 0.12, k); s.showItem = false; } return s; },
  fall(s, τ, p) { const k = clamp(τ / 0.45); s.world = { rotZ: (p.dir ?? 1) * (Math.PI / 2) * (k * k + (k === 1 ? Math.sin(Math.min((τ - 0.45) * 12, Math.PI)) * 0.04 : 0)) }; s.armL = [2.2, 2.6]; s.armR = [2.2, 2.6]; s.suggest = { expr: 'shocked' }; return s; },
  faint(s, τ, p) { ACTIONS.fall(s, τ, p); s.suggest = { expr: 'dead' }; return s; },
  bow(s, τ) { const k = smooth(Math.min(τ / 0.3, 1)) * (τ > 1.0 ? 1 - smooth((τ - 1.0) / 0.3) : 1); s.body.y += 20 * k; s.head.dy = 26 * k; s.armL = [0.1, 0]; s.armR = [0.1, 0]; return s; },
  sleep(s, τ) { s.head.tilt = 0.25; s.head.dy = 10; s.body.y = (s.body.y || 0) + 6 + Math.sin(τ * 1.5) * 4; s.suggest = { expr: 'sleepy', emote: 'zzz' }; return s; },
  binoculars(s, τ) { const f = s.face; s = clone(POSES.binoculars); s.face = f; s.head.turn = Math.sin(τ * 1.3) * 0.3; s.body.x = Math.sin(τ * 1.3) * 6; return s; },
  type(s, τ) { s.handL = [215 + Math.sin(τ * 25) * 6, 640]; s.handR = [297 + Math.sin(τ * 23 + 1) * 6, 640]; s.head.dy = 6; s.face = { ...s.face, gazeY: 0.8 }; return s; },
  hold(s, τ) { s.armR = [0.85, 2.5 + 0.05 * Math.sin(τ * 2)]; return idle(s, τ); },
  pump(s, τ) { const k = (Math.sin(τ * 9) + 1) / 2; s.armR = [0.85, 2.5]; s.body.y = 30 * k; s.legL = { dx: -30 }; s.legR = { dx: 30 }; return s; },
  // ----- seated & tool actions (hands reach real positions with IK) -----
  sit(s, τ, p) { sitBase(s, p.seat ?? 150); return idle(s, τ, p); },
  sit_back(s, τ, p) { sitBase(s, p.seat ?? 150); s.body.tilt = -(p.lean ?? 0.22); const side = p.side ?? 1; s.footL = [256 + side * 300, 690 + Math.sin(τ * 1.2) * 4]; s.footR = [256 + side * 330, 660 + Math.sin(τ * 1.2) * 4]; s.handL = [150, 215]; s.handR = [362, 215]; s.head.tilt = -0.08 + Math.sin(τ * 1.1) * 0.03; s.suggest = { expr: 'bored' }; return s; },
  drive(s, τ, p) {
    sitBase(s, p.seat ?? 120); const amp = p.steer ?? 0.35, rot = amp * Math.sin(τ * (p.speed ?? 1.4)) + (p.turnWheel ?? 0);
    const cx = 256 + (p.wx ?? 0), cy = p.wy ?? 600, r = 96;
    s.prop2d = { type: 'wheel', x: cx, y: cy, r, rot };
    s.handL = [cx + Math.cos(Math.PI + 0.45 + rot) * r * 0.98, cy + Math.sin(Math.PI + 0.45 + rot) * r * 0.9]; s.handR = [cx + Math.cos(-0.45 + rot) * r * 0.98, cy + Math.sin(-0.45 + rot) * r * 0.9];
    s.body.tilt = rot * 0.12; s.head.tilt = -rot * 0.08; s.body.y += Math.sin(τ * 9) * 1.5; s.fistL = s.fistR = true;
    if (p.wheel === false) s.prop2d = null; return s;
  },
  pedal(s, τ, p) {
    sitBase(s, 70); const sp = p.speed ?? 7, a = τ * sp;
    s.prop2d = { type: p.bike === false ? 'handlebar' : 'bike', x: 256, y: 520, color: p.color, behind: false };
    s.handL = [256 - 116, 520]; s.handR = [256 + 116, 520]; s.fistL = s.fistR = true;
    s.footL = [236 + Math.cos(a) * 10, 860 + Math.sin(a) * 60]; s.footR = [276 + Math.cos(a + Math.PI) * 10, 860 + Math.sin(a + Math.PI) * 60];
    s.body.tilt = 0.03 * Math.sin(a); s.body.y += Math.sin(a * 2) * 3; return s;
  },
  wrench(s, τ, p) {
    const cx = p.bx ?? 420, cy = p.by ?? 560, a = τ * (p.speed ?? 5);
    s.handR = [cx + Math.cos(a) * 34, cy + Math.sin(a) * 34]; s.itemRot = a + Math.PI / 2; s.handL = [cx - 60, cy + 30];
    s.body.tilt = 0.08; s.head.turn = 0.4; s.face = { ...s.face, gaze: 0.8, gazeY: 0.4 }; s.body.y += 10 + Math.sin(a) * 4; return s;
  },
  hammer(s, τ, p) { const per = p.cycle || 0.55, u = (τ % per) / per, k = u < 0.6 ? smooth(u / 0.6) : 1 - smooth((u - 0.6) / 0.15); s.armR = [lerp(0.7, 2.7, k), lerp(0.2, 3.3, k)]; s.itemRot = lerp(0.6, -0.3, k); s.body.tilt = lerp(0.1, -0.06, k); s.handL = [330, 620]; s.face = { ...s.face, gazeY: 0.6 }; return s; },
  dig(s, τ, p) { const per = p.cycle || 0.9, u = (τ % per) / per, k = Math.sin(u * Math.PI * 2); s.handR = [330, 520 + k * 50]; s.handL = [300, 610 + k * 50]; s.itemRot = 0.25; s.body.tilt = 0.12 + k * 0.05; s.body.y += 20 + k * 10; return s; },
  sweep(s, τ, p) { const k = Math.sin(τ * (p.speed ?? 5)); s.handR = [300 + k * 70, 520]; s.handL = [290 + k * 70, 630]; s.itemRot = k * 0.35; s.body.tilt = k * 0.05; return s; },
  drink(s, τ, p) { const per = p.cycle || 2.2, u = (τ % per) / per, k = u < 0.2 ? smooth(u / 0.2) : u < 0.6 ? 1 : 1 - smooth((u - 0.6) / 0.2); s.handR = [lerp(350, 300, k), lerp(600, 340, k)]; s.itemRot = -0.6 * k; s.head.tilt = -0.15 * k; s.face = { ...s.face, gazeY: -0.5 * k }; if (NATURAL) { s.handR = [lerp(350, 290, k), lerp(600, 405, k)]; s.front = k > 0.35; } return s; },
  phone(s, τ, p) { s.handR = [372, 262]; s.itemRot = -0.2; s.head.tilt = 0.1; s.talking = p.talk !== false; s.face = { ...s.face, gaze: -0.4 }; return idle(s, τ, p); },
  mic(s, τ, p) { const side = p.side ?? 1, k = smooth(τ / 0.25); s.handR = [lerp(330, 256 + side * 230, k), lerp(620, 430, k) + Math.sin(τ * 2) * 4]; s.itemRot = side * 0.25; s.head.turn = side * 0.5; s.face = { ...s.face, gaze: side * 0.8 }; return idle(s, τ, p); },
  flute(s, τ) { const b = Math.sin(τ * 3.2); s.handR = [318, 392 + b * 5]; s.handL = [262, 398 + b * 5]; s.itemRot = 1.5; s.head.tilt = 0.08; s.body.tilt = 0.06 + b * 0.02; s.body.y += 6 + b * 8; return s; },
  write(s, τ) { s.handR = [330 + Math.sin(τ * 18) * 10 + (τ % 1) * 30, 640 + Math.sin(τ * 31) * 4]; s.handL = [220, 650]; s.head.dy = 10; s.head.tilt = 0.06; s.face = { ...s.face, gazeY: 1, gaze: 0.4 }; return s; },
  read(s, τ) { s.prop2d = { type: 'newspaper', x: 256, y: 560 + Math.sin(τ * 1.3) * 3, behind: false }; s.handL = [170, 560]; s.handR = [342, 560]; s.face = { ...s.face, gazeY: 0.7, gaze: Math.sin(τ * 1.5) * 0.6 }; s.head.dy = 8; return s; },
  row(s, τ, p) { const k = Math.sin(τ * (p.speed ?? 3.5)); s.handL = [200 + k * 20, 560 + k * 50]; s.handR = [312 - k * 20, 560 + k * 50]; s.body.tilt = 0; s.body.y += 20 + k * 20; return s; },
  pull(s, τ, p) { const k = (Math.sin(τ * (p.speed ?? 4)) + 1) / 2; s.handL = [420 + k * 40, 520]; s.handR = [470 + k * 40, 480]; s.body.tilt = -0.2 - k * 0.08; s.legL = { dx: -40 }; s.legR = { dx: 50 }; s.suggest = { expr: 'determined' }; return s; },
  lean(s, τ, p) { s.body.tilt = (p.dir ?? 1) * 0.1; s.footL = [262, FLOOR]; s.footR = [222, FLOOR]; s.armL = [0.45, -1.62]; s.armR = [0.45, -1.55]; s.front = true; return idle(s, τ, p); },
  // ---- acting with things (each brings its own hand-held 2D prop; pair with a 3D prop in the scene) ----
  push_cart(s, τ, p) { gait(s, τ, { ...p, stride: 0.55 }, false); s.handL = [330 + Math.sin(τ * 6) * 4, 590]; s.handR = [360 + Math.sin(τ * 6) * 4, 575]; s.body.tilt = (p.dir ?? 1) * 0.13; s.suggest = { expr: 'determined' }; return s; },
  count_money(s, τ, p) { const per = p.cycle || 0.32, u = (τ % per) / per; s.handL = [215, 600]; s.handR = [300 + 30 * Math.sin(u * Math.PI), 585 - 25 * Math.sin(u * Math.PI)]; s.prop2d = { type: 'cash', x: 250, y: 610, n: p.n ?? 6, flick: Math.sin(u * Math.PI), color: p.color }; s.head.dy = 10; s.head.tilt = 0.05; s.face = { ...s.face, gazeY: 0.8, gaze: 0.2 }; return s; },
  load(s, τ, p) { const per = p.cycle || 1.5, u = (τ % per) / per, k = u < 0.45 ? smooth(u / 0.45) : 1 - smooth((u - 0.45) / 0.55);
    // k 0 = bent down at the pile, 1 = arms forward at the shelf / van
    s.body.y = lerp(46, 0, k); s.body.tilt = lerp(0.22, -0.05, k) * (p.dir ?? 1); s.legL = { dx: -34, bend: 1 - k }; s.legR = { dx: 34, bend: 1 - k };
    s.handL = [lerp(200, 330, k), lerp(800, 470, k)]; s.handR = [lerp(312, 430, k), lerp(800, 470, k)];
    s.prop2d = { type: p.what === 'bag' ? 'bag' : p.what === 'cash' ? 'cash' : 'box', x: lerp(256, 380, k), y: lerp(760, 420, k), r: 62, color: p.color }; s.face = { ...s.face, emote: s.face.emote || (k < 0.2 ? 'sweat' : null) }; return s; },
  hand_over(s, τ, p) { const side = p.side ?? 1, k = smooth(τ / 0.45); s.handR = [lerp(330, 256 + side * 250, k), lerp(640, 540, k)]; s.handL = null; s.head.turn = side * 0.45 * k; s.face = { ...s.face, gaze: side * 0.8 };
    s.prop2d = { type: p.what === 'cash' ? 'cash' : p.what === 'bag' ? 'bag' : 'envelope', x: lerp(330, 256 + side * 300, k), y: lerp(640, 525, k), r: 48, n: 3, color: p.color, label: p.label }; return idle(s, τ, p); },
  hold_up(s, τ, p) { const k = smooth(τ / 0.35); s.handL = [lerp(200, 150, k), lerp(640, 120, k)]; s.handR = [lerp(312, 362, k), lerp(640, 120, k)]; s.front = true;
    s.prop2d = { type: p.what || 'sign', x: 256, y: lerp(620, 60, k) + Math.sin(τ * 3) * 4, text: p.text, w: p.w ?? 460, h: p.h ?? 220, bg: p.bg, fg: p.fg, n: 6, r: 70, color: p.color }; s.suggest = { expr: p.expr || 'proud' }; return s; },
  look_at(s, τ, p) { const side = p.lookSide ?? p.side ?? 1, k = smooth(τ / 0.3); s.head.turn = side * 0.6 * k; s.face = { ...s.face, gaze: side * k }; s.body.x = side * 6 * k; return idle(s, τ, p); },
  react(s, τ, p) { const k = Math.exp(-τ * 3.5), side = p.side ?? 0; s.body.tilt = -0.14 * k + side * 0.05; s.body.y = -14 * k; s.armL = [lerp(0.3, 1.5, k), lerp(0.2, 2.2, k)]; s.armR = [lerp(0.3, 1.5, k), lerp(0.2, 2.2, k)];
    s.head.turn = side * 0.5; if (τ < 0.9) s.suggest = { expr: p.react || 'shocked', emote: p.emote ?? '!' }; return s; },
  stop_sign(s, τ, p) { s.armR = [1.5, 2.9]; s.handR = null; s.armL = [0.2, 0.1]; s.body.tilt = -0.04; s.head.turn = 0.2; s.suggest = { expr: 'determined' }; return idle(s, τ, p); },
  pose: idle,
};
export const ACTION_NAMES = Object.keys(ACTIONS);
// look.build: a different silhouette per person (thin / wide / short / tall), so a cast reads at a glance
const BUILDS = { normal: { sx: 1, sy: 1 }, thin: { sx: 0.86, sy: 1.04 }, wide: { sx: 1.2, sy: 0.98 }, short: { sx: 1.02, sy: 0.84 }, tall: { sx: 0.95, sy: 1.12 } };
const MOVERS = ['walk', 'run', 'march', 'sneak', 'carry', 'mimic', 'push_cart'];

// ---------------- Actor ----------------
export class Actor {
  constructor(look, a, height = 2.6, res = 1) {
    const B = BUILDS[look.build] || BUILDS.normal; height *= B.sy; this.bx = B.sx;   // body build: card width and height
    const chibi = STYLE === 'chibi' || STYLE === '3d' || STYLE === 'stick3d';          // 3d keeps the chibi proportions and acting
    this.look = STYLE === 'stick3d' ? { ...look, chibi: true, stick: true } : chibi ? { blush: true, thickBrows: true, ...look, chibi: true } : look; this.a = a; this.seed = a.seed ?? 7; this.res = res;
    // head centre and radius as a share of the actor's height (used for framing and the board's checks)
    this.headY = 1 - (chibi ? CH.HEAD_CENTRE : 250) / 1024; this.headR = (chibi ? CH.HEAD_RADIUS : 150) / 1024;
    this.h = height; this.ghost = a.ghost === true ? [{ t: 0, v: 1 }] : a.ghost || null;
    if (STYLE === '3d' || STYLE === 'stick3d') { this.body3d = new Body3D(this, height); this.mesh = this.body3d.root; return; }
    this.c = document.createElement('canvas'); this.c.width = W * res; this.c.height = 1024 * res;
    this.g = this.c.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    const geo = new THREE.PlaneGeometry(height * W / 1024, height); geo.translate(0, height / 2, 0);
    // lit card: mostly self-lit (flat cartoon look) but it darkens in shadow and warms in sunlight, so characters sit in the scene
    const flat = a.flat ?? (hasVolume() ? 0.68 : 0.74); this.flat = flat;
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: this.tex, color: new THREE.Color().setScalar(hasVolume() ? 0.32 : 0.24), emissive: '#ffffff', emissiveMap: this.tex, emissiveIntensity: flat,
      roughness: 1, metalness: 0, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, envMapIntensity: 0.25 }));
    this.mesh.receiveShadow = a.receiveShadow !== false;
    this.mesh.castShadow = true; this.mesh.userData.cutout = true;
    this.mesh.onBeforeRender = (rr, sc, cam, geo, mat) => { if (mat === this.mesh.material) { const gn = sc.userData.charLight ?? 1; mat.color.setScalar((hasVolume() ? 0.32 : 0.24) * gn); mat.emissiveIntensity = this.flat * (sc.userData.charFlat ?? 1); } if (mat.userData?.cutoutAware) { mat.uniforms.uMap.value = this.tex; mat.uniforms.uUseMap.value = 1; mat.uniformsNeedUpdate = true; } };
    this.mesh.onAfterRender = (rr, sc, cam, geo, mat) => { if (mat.userData?.cutoutAware) { mat.uniforms.uUseMap.value = 0; mat.uniformsNeedUpdate = true; } };
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.5 });
    // actor "ghost": [{"t", "v"}] (v 0 = solid, 1 = invisible: a faint blue figure only the viewer sees), or true
  }
  fade(τ) {
    const k = this.ghost; let v = k[0].v;
    for (let i = 1; i < k.length; i++) if (τ >= k[i - 1].t) v = lerp(k[i - 1].v, k[i].v, clamp((τ - k[i - 1].t) / Math.max(1e-3, k[i].t - k[i - 1].t)));
    const flicker = v > 0 && v < 1 ? 0.12 * Math.sin(τ * 34) : 0.03 * Math.sin(τ * 5) * v;
    this.opacity = clamp(1 - 0.66 * v + flicker, 0.2, 1);
    if (this.body3d) { this.body3d.fade(this.opacity, v); return; }
    const m = this.mesh.material;
    m.opacity = this.opacity; m.alphaTest = 0.5 * m.opacity;
    m.emissive.set('#ffffff').lerp(new THREE.Color('#7fe4ff'), v);
    this.mesh.castShadow = v < 0.5;
    // while solid it must be an ordinary cut-out: a "transparent" card gets the room's ambient occlusion printed on it
    const see = v > 0.01;
    if (m.transparent !== see) { m.transparent = see; m.depthWrite = !see; m.alphaToCoverage = !see; m.needsUpdate = true; }
  }
  track(τ, resolve) {
    const acts = this.a.actions || []; let pos = resolve(this.a.at), dist = null;
    for (let i = 0; i < acts.length; i++) {
      const ac = acts[i]; if (τ < ac.t) break; dist = null;
      if (ac.to) { const tt = Math.min(τ, acts[i + 1]?.t ?? Infinity), to = resolve(ac.to), dur = ac.dur || 1.0, k = clamp((tt - ac.t) / dur);
        const m = MOVERS.includes(ac.do) ? (this.look.chibi ? accel(k) : k) : smooth(k), L = Math.hypot(to[0] - pos[0], to[2] - pos[2]);
        if (MOVERS.includes(ac.do) && tt === τ) dist = L * m;
        pos = pos.map((v, j) => v + (to[j] - v) * m); }
    }
    return { pos, dist };
  }
  // look_at {"who": "g2"} or {"at": [x,y,z]}: which way to turn on screen (main.js sets this.others = {who: actor})
  lookSide(τ, camera, resolve) {
    const acts = this.a.actions || []; let cur = null; for (const ac of acts) { if (τ < ac.t) break; cur = ac; }
    if (cur?.do !== 'look_at' && cur?.do !== 'react') return;
    const o = cur.who && this.others?.[cur.who], tgt = o ? o.mesh.position.toArray() : cur.at ? resolve(cur.at) : null;
    if (!tgt) return;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), d = new THREE.Vector3(tgt[0], tgt[1], tgt[2]).sub(this.mesh.position);
    cur.lookSide = Math.sign(d.dot(right)) || 1; if (cur.do === 'react' && cur.side == null) cur.side = -cur.lookSide * 0.6;
  }
  rigAt(τ, tg, mouthAt, resolve) {
    const a = this.a, acts = a.actions || [];
    let pos = resolve(a.at), cur = null, expr = a.expr || 'neutral', emote = a.emote, pose = a.pose || 'stand';
    // each move starts wherever the previous one was when it got interrupted
    for (let i = 0; i < acts.length; i++) {
      const ac = acts[i]; if (τ < ac.t) break;
      cur = ac; if (ac.expr) expr = ac.expr; if (ac.emote !== undefined) emote = ac.emote; if (ac.pose) pose = ac.pose;
      if (ac.to) {
        const tt = Math.min(τ, acts[i + 1]?.t ?? Infinity), to = resolve(ac.to), dur = ac.dur || 1.0, k = clamp((tt - ac.t) / dur);
        const m = MOVERS.includes(ac.do) ? (this.look.chibi ? accel(k) : k) : smooth(k);
        pos = pos.map((v, j) => v + (to[j] - v) * m);
      }
    }
    for (const ch of a.changes || []) if (τ >= ch.t) { expr = ch.expr || expr; pose = ch.pose || pose; if (ch.emote !== undefined) emote = ch.emote; }
    let st = clone(POSES[pose] || POSES.stand); st.body ||= {}; st.head ||= {};
    st.face = { expr, emote, mouth: 0, blink: 0 };
    let name = cur?.do || a.do || (a.talk === true ? 'talk' : 'idle');
    const τa = cur ? τ - cur.t : τ;
    if (cur?.to && MOVERS.includes(cur.do) && τa > (cur.dur || 1.0)) name = cur.after || 'idle';
    const tr = this.track(τ, resolve);
    st = (ACTIONS[name] || idle)(st, τa, { ...(cur || {}), phase: this.seed, dist: tr.dist ?? (cur?.to ? null : undefined), motion: this.motion, heightM: this.h }) || st;
    if (st.suggest && !cur?.expr && !a.exprLock && !(a.expr && !cur)) st.face.expr = st.suggest.expr || st.face.expr;
    if (st.suggest?.emote && !st.face.emote) st.face.emote = st.suggest.emote;
    if (cur?.expr) st.face.expr = cur.expr;
    if ((this.look.chibi || NATURAL) && !st.world) this.alive(st, τ, tg, cur, name, τa, acts);
    if (a.turn != null) st.head.turn = (st.head.turn || 0) + a.turn;
    const line = mouthAt && this.lineAt?.(tg);   // own dialogue line: own voice level (mouthAt is null for the lag pose)
    const talking = line || st.talking || a.talk === true || (Array.isArray(a.talk) && a.talk.some(([t0, t1]) => τ >= t0 && τ <= t1));
    if (line) st.face.mouth = this.lineMouth(tg);
    else if (talking) st.face.mouth = mouthAt ? mouthAt(tg) : Math.abs(Math.sin(τ * 11)) * 0.7;
    st.face.blink = ((τ + this.seed * 0.37) % 3.3) < 0.12 ? 1 : 0;
    if (this.back) st.back = true;
    return { st, pos, cur, acts };
  }
  // chibi only: the pose flows out of the previous one, the face changes over a few frames, the eyes move before the
  // head, and a character who is doing nothing still shifts their weight
  alive(st, τ, tg, cur, name, τa, acts) {
    // weight from one foot to the other, small head adjustments
    st.body.x = (st.body.x || 0) + Math.sin(τ * 0.9 + this.seed) * 3.5;
    st.head.tilt = (st.head.tilt || 0) + Math.sin(τ * 0.63 + this.seed * 2) * 0.012;
    if (name === 'look_around') st.face.gaze = Math.sin((τa + 0.18) * 2.2);
    if (name === 'look_at') st.face.gaze = (cur?.lookSide ?? cur?.side ?? 1) * smooth(τa / 0.12);
    if (NATURAL && name === 'idle') {      // a glance now and then
      const n = Math.floor(τ / 1.7), r = rnd(n, this.seed);
      if (r > 0.55) { const k = Math.sin(clamp((τ - n * 1.7) / 1.1) * Math.PI); st.face.gaze = (r > 0.78 ? 1 : -1) * k; st.head.turn = (st.head.turn || 0) + (r > 0.78 ? 0.25 : -0.25) * k; }
    }
    // where the last change happened: a new action, or the moment a walk arrives and the body settles
    let since = null, from = null;
    if (cur) {
      const i = acts.indexOf(cur), arrived = cur.to && MOVERS.includes(cur.do) ? cur.t + (cur.dur || 1.0) : null;
      const before = acts[i - 1];
      if (arrived != null && τ >= arrived) { since = τ - arrived; from = { ac: cur, at: arrived - cur.t - 0.02 }; }
      else if (before) { since = τ - cur.t; from = { ac: before, at: cur.t - before.t }; }
    }
    const T = NATURAL ? 0.42 : POSE_BLEND;
    if (from && since < T + (NATURAL ? 0.09 : 0) && !this.back) {
      let p = clone(POSES[from.ac.pose || this.a.pose || 'stand'] || POSES.stand); p.body ||= {}; p.head ||= {}; p.face = { ...st.face };
      p = (ACTIONS[from.ac.do] || idle)(p, from.at, { ...from.ac, phase: this.seed, motion: this.motion, heightM: this.h }) || p;
      const k = NATURAL ? overshoot(since / T) : smooth(since / T);
      p.chibi = !!this.look.chibi; st.prev = p; st.mix = k;
      if (NATURAL) st.mixHand = overshoot((since - 0.09) / T);
      for (const key of ['body', 'head']) for (const f of ['x', 'y', 'tilt', 'dy', 'turn']) {
        const A = p[key]?.[f] || 0, B = st[key]?.[f] || 0; if (A || B) st[key][f] = lerp(A, B, k);
      }
    }
    // feelings build: blend from the face of the moment before
    const exprAt = (t) => {
      let e = this.a.expr || 'neutral';
      for (const ac of acts) if (t >= ac.t && ac.expr) e = ac.expr;
      for (const ch of this.a.changes || []) if (t >= ch.t && ch.expr) e = ch.expr;
      return e;
    };
    const dur = FACE_BLEND[st.face.expr] || 0.34;
    for (let back = 0.04; back < dur; back += 0.04) {
      if (τ - back < 0) break;
      const was = exprAt(τ - back);
      if (was !== exprAt(τ)) { st.face.from = was; st.face.mix = smooth((back - 0.02) / dur); break; }
    }
  }
  // 3d: the body turns to where it walks, else to the camera (or the spec's "facing", or the seat of a vehicle)
  yaw(τ, camera, pos, resolve) {
    const toCam = Math.atan2(camera.position.x - pos.x, camera.position.z - pos.z);
    if (this.heading != null) return this.heading;
    if (typeof this.a.facing === 'number') return THREE.MathUtils.degToRad(this.a.facing);
    if (this.back) return toCam + Math.PI;
    let x = 0, z = 0;
    for (let i = 0; i < 6; i++) {          // averaged over the last moments, so turning takes a few frames
      const t = Math.max(0, τ - i * 0.05), a = this.track(Math.max(0, t - 0.08), resolve).pos, b = this.track(t + 0.08, resolve).pos;
      const dx = b[0] - a[0], dz = b[2] - a[2], walking = Math.hypot(dx, dz) > 0.02, y = walking ? Math.atan2(dx, dz) : toCam;
      x += Math.sin(y); z += Math.cos(y);
    }
    return Math.atan2(x, z);
  }
  update(τ, tg, camera, resolve, mouthAt) {
    // direction of travel on screen decides profile (side) or front-facing gait
    const p0 = this.track(Math.max(0, τ - 0.06), resolve).pos, p1 = this.track(τ + 0.0001, resolve).pos;
    const v = new THREE.Vector3(p1[0] - p0[0], 0, p1[2] - p0[2]), sp = v.length();
    this.motion = { mode: 'front', dir: 1 };
    if (this.body3d) { if (sp > 0.004) this.motion = { mode: 'side', dir: 1 }; }   // solid body: walking is always the stride
    else if (sp > 0.004) { const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize(); const lat = v.dot(right) / sp; if (this.a.gait === 'side' || (this.a.gait !== 'front' && Math.abs(lat) > 0.55)) this.motion = { mode: 'side', dir: Math.sign(lat) || 1 }; }
    this.lookSide(τ, camera, resolve);
    const { st, pos, acts } = this.rigAt(τ, tg, mouthAt, resolve);
    // secondary motion: hair / cape lag behind body motion
    const pr = this.rigAt(Math.max(0, τ - 0.1), tg - 0.1, null, resolve).st;
    const dTilt = ((st.body.tilt || 0) + (st.head.tilt || 0)) - ((pr.body.tilt || 0) + (pr.head.tilt || 0));
    const dx = (st.body.x || 0) - (pr.body.x || 0), dy = ((st.world?.y) || 0) - ((pr.world?.y) || 0), dTurn = (st.head.turn || 0) - (pr.head.turn || 0);
    const sway = clamp(-(dTilt * 4 + dx * 0.01 + dTurn * 0.6) + dy * 0.8 + Math.sin(tg * 2.1 + this.seed) * 0.04, -0.5, 0.5);
    const w = st.world || {};
    this.mesh.position.set(pos[0], pos[1] + (w.y || 0), pos[2]);
    let pop = 1; for (const ch of [...acts, ...(this.a.changes || [])]) if ((ch.expr || ch.emote) && τ >= ch.t && τ < ch.t + 0.25) pop = 1 + 0.07 * Math.sin((τ - ch.t) / 0.25 * Math.PI);
    const sc = this.a.scale || 1;
    this.mesh.scale.set((this.a.flip ? -1 : 1) * sc * (w.sx || 1) * pop * (this.bx || 1), sc * (w.sy || 1) * pop, sc);
    this.mesh.rotation.z = w.rotZ || 0;
    if (this.ghost) this.fade(τ);
    if (this.body3d) {
      this.mesh.rotation.y = this.yaw(τ, camera, this.mesh.position, resolve);
      if (this.seated) this.mesh.position.y += this.h * 0.11;   // a solid driver needs the booster a card did not
      this.body3d.pose(this.look.chibi ? raiseForBigHead({ ...st, chibi: true, drop: CH.DROP - (st.sit ? CH.SIT_LIFT : 0) }) : st, { ...this.look, art: A2 }, τ, sway, !!this.seated);
      this.body3d.light(this.mesh.parent);
      return;
    }
    // facing: camera (default) or a fixed world yaw in degrees ("cardboard cut-out" look)
    const p = this.mesh.position, toCam = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
    if (typeof this.a.facing === 'number') { const f = THREE.MathUtils.degToRad(this.a.facing); let d = toCam - f; d = Math.atan2(Math.sin(d), Math.cos(d)); this.mesh.rotation.y = f + clamp(d, -1.0, 1.0) * 0.35; }
    else this.mesh.rotation.y = toCam;
    // background characters (lower resolution) repaint 15x per second; they still move every frame
    if (this.res < 1) { const key = Math.floor(tg * 15); if (key === this.lastKey) return; this.lastKey = key; }
    this.g.save(); this.g.scale(this.res, this.res); paint(this.g, this.look, st, τ, sway); this.g.restore();
    this.tex.needsUpdate = true;
  }
}

// friendly aliases
Object.assign(ACTIONS, { shiver: ACTIONS.tremble, look: ACTIONS.look_around, scared: ACTIONS.tremble, celebrate: ACTIONS.cheer, yell: ACTIONS.shout, greet: ACTIONS.wave, stand: ACTIONS.idle });
