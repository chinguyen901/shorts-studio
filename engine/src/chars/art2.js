// "art": "v2" in spec.json: richer drawing for the chibi style (glossy eyes, tapered brows, shaded hair with locks,
// detailed clothes, tapered arms with mitten hands). Off by default, so earlier videos look as before.
import { INK, CX, CY, R, shade } from './face.js';

let ON = false;
export const setArt = (v) => { ON = v === 'v2'; };
export const art2On = () => ON;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const TAU = Math.PI * 2;

/** fill the current path with a top-to-bottom gradient of one colour, then outline it */
function paintShape(g, color, y0, y1, lw = 9, line = INK) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, shade(color, 1.18)); gr.addColorStop(0.55, color); gr.addColorStop(1, shade(color, 0.76));
  g.fillStyle = gr; g.fill();
  g.strokeStyle = line; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke();
}
function curve(g, from, c, to, w, color) {
  g.beginPath(); g.moveTo(...from); g.quadraticCurveTo(...c, ...to);
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.stroke();
}
const hex = (c, fallback) => (typeof c === 'string' && c.startsWith('#') && c.length === 7 ? c : fallback);

// ---------------- eyes and brows ----------------
export function eye(g, x, y, s, E, f, skin, farScale, look) {
  const w = R * 0.14 * farScale, h = R * 0.19, st = E.style;
  const blink = f.blink > 0.5 || (E.winkL && s < 0);
  if (st === 'happy') { curve(g, [x - w, y + h * 0.3], [x, y - h * 0.75], [x + w, y + h * 0.3], 11, INK); return true; }
  if (st === 'closed' || blink) {
    curve(g, [x - w, y], [x, y + h * 0.6], [x + w, y], 10, INK);
    if (look.lashes) curve(g, [x + s * w * 0.8, y + h * 0.18], [x + s * w * 1.2, y + h * 0.25], [x + s * w * 1.4, y + h * 0.05], 6, INK);
    return true;
  }
  if (st) return false;   // hearts and crosses keep the usual drawing
  const gaze = f.gaze ?? E.look?.[0] ?? 0, gazeY = f.gazeY ?? E.look?.[1] ?? 0;
  const lid = clamp((E.lid ?? 0.3) + (f.lidAdd || 0), 0, 0.9), tilt = (E.tilt || 0) * -s;
  const cut = y - h + 2 * h * Math.max(0, lid - 0.18) * 0.85;
  const almond = () => { g.beginPath(); g.ellipse(x, y, w, h, 0, 0, TAU); };
  g.save();
  g.beginPath(); g.moveTo(x - w * 1.6, cut - tilt * w); g.lineTo(x + w * 1.6, cut + tilt * w); g.lineTo(x + w * 1.6, y + h * 2); g.lineTo(x - w * 1.6, y + h * 2); g.closePath(); g.clip();
  almond(); g.fillStyle = '#ffffff'; g.fill(); g.save(); g.clip();
  const small = clamp((E.pupil ?? 0.62) / 0.62, 0.55, 1.05), ir = Math.min(w, h) * 0.86 * small;
  const ix = x + gaze * w * 0.3, iy = y + gazeY * h * 0.22 + h * 0.1;
  const iris = hex(s > 0 && look.eyeColor2 || look.eyeColor, '#7a4526'), gr = g.createLinearGradient(0, iy - ir, 0, iy + ir);
  gr.addColorStop(0, shade(iris, 0.35)); gr.addColorStop(1, shade(iris, 1.45));
  g.beginPath(); g.ellipse(ix, iy, ir, ir * 1.14, 0, 0, TAU); g.fillStyle = gr; g.fill();
  g.beginPath(); g.ellipse(ix, iy, ir * 0.5, ir * 0.62, 0, 0, TAU); g.fillStyle = '#160f14'; g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(ix - ir * 0.36, iy - ir * 0.48, ir * 0.34, 0, TAU); g.fill();
  g.beginPath(); g.arc(ix + ir * 0.34, iy + ir * 0.5, ir * 0.17, 0, TAU); g.fill();
  g.restore();
  almond(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
  g.restore();
  // the upper lash line follows the lid, or the top of the eye when it is wide open
  const top = Math.max(cut, y - h);
  const half = w * Math.sqrt(Math.max(0.25, 1 - ((top - y) / h) ** 2));
  if (lid > 0.22) curve(g, [x - half * 1.05, top - tilt * half * 0.6], [x, top - 7], [x + half * 1.05, top + tilt * half * 0.6], 11, INK);
  else { g.beginPath(); g.ellipse(x, y, w, h, 0, Math.PI * 1.08, Math.PI * 1.92); g.strokeStyle = INK; g.lineWidth = 11; g.lineCap = 'round'; g.stroke(); }
  if (look.lashes) {
    const ly = top + tilt * s * half * 0.6 + 4;
    curve(g, [x + s * half * 0.9, ly], [x + s * w * 1.35, ly - 4], [x + s * w * 1.5, ly - 18], 7, INK);
  }
  return true;
}

export function brow(g, inner, mid, outer, look) {
  const color = shade(hex(look.browColor || look.hairColor, '#3a2a22'), 0.55), t = look.lashes ? 11 : 16;
  g.beginPath(); g.moveTo(inner[0], inner[1] - t * 0.6);
  g.quadraticCurveTo(mid[0], mid[1] - t * 0.75, outer[0], outer[1]);
  g.quadraticCurveTo(mid[0], mid[1] + t * 0.25, inner[0], inner[1] + t * 0.45);
  g.closePath(); g.fillStyle = color; g.fill(); g.strokeStyle = color; g.lineWidth = 4; g.lineJoin = 'round'; g.stroke();
}

export function cheeksAndNose(g, cx, cy, turn, look) {
  for (const s of [-1, 1]) {
    const x = cx + s * R * 0.55, y = cy + R * 0.24, gr = g.createRadialGradient(x, y, 2, x, y, 32);
    gr.addColorStop(0, `rgba(238,92,112,${look.lashes ? 0.5 : 0.3})`); gr.addColorStop(1, 'rgba(238,92,112,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, 34, 20, 0, 0, TAU); g.fill();
  }
  curve(g, [cx + turn * 6 - 7, cy + R * 0.2], [cx + turn * 16, cy + R * 0.27], [cx + turn * 6 + 8, cy + R * 0.2], 5, 'rgba(90,45,40,0.55)');
}

// ---------------- ears ----------------
export function ears(g, skin, turn, look) {
  for (const s of [-1, 1]) {
    if ((s < 0 && turn > 0.45) || (s > 0 && turn < -0.45)) continue;
    const x = CX + s * R * 0.99 - turn * 14, y = CY + 34;
    g.beginPath(); g.ellipse(x, y, 16, 22, s * 0.12, 0, TAU); g.fillStyle = skin; g.fill(); g.strokeStyle = INK; g.lineWidth = 8; g.stroke();
    curve(g, [x - s * 3, y - 12], [x + s * 10, y], [x - s * 2, y + 11], 4, shade(hex(skin, '#d9a080'), 0.7));
    if (look.signature === 'earring') {
      g.beginPath(); g.arc(x + s * 3, y + 36, 11, 0, TAU); g.fillStyle = hex(look.signatureColor, '#e8b93a'); g.fill(); g.lineWidth = 5; g.strokeStyle = INK; g.stroke();
      g.beginPath(); g.arc(x, y + 33, 3.5, 0, TAU); g.fillStyle = '#ffffff'; g.fill();
    }
  }
}

// ---------------- hair ----------------
export const HAIR = ['bun', 'short', 'messy', 'long', 'curly', 'tousled', 'nova', 'flame', 'waves'];
const P = (x, y) => [CX + x * R, CY + y * R];
function path(g, start, segs) {
  g.beginPath(); g.moveTo(...P(...start));
  for (const s of segs) g.bezierCurveTo(...P(s[0], s[1]), ...P(s[2], s[3]), ...P(s[4], s[5]));
  g.closePath();
}
const fillHair = (g, c) => paintShape(g, c, CY - R * 1.45, CY + R * 0.9, 9);
function gloss(g, c, y = -0.86) {
  g.save(); g.globalAlpha = 0.55;
  curve(g, P(-0.62, y + 0.16), P(-0.3, y - 0.16), P(0.08, y - 0.14), 15, shade(c, 1.75));
  curve(g, P(0.24, y - 0.11), P(0.36, y - 0.08), P(0.44, y - 0.03), 13, shade(c, 1.75));
  g.restore();
}

export function hairBack(g, style, color, sway, look = {}) {
  const c = hex(color, '#6b4226'), d = sway * 0.12;
  if (style === 'long') {
    path(g, [-1.02, -0.4], [[-1.28, 0.3, -1.1 + d, 0.95, -0.98 + d, 1.22], [-0.7 + d, 1.34, -0.3 + d, 1.2, 0, 1.18], [0.3 + d, 1.2, 0.7 + d, 1.34, 0.98 + d, 1.22], [1.1 + d, 0.95, 1.28, 0.3, 1.02, -0.4], [0.6, -1.3, -0.6, -1.3, -1.02, -0.4]]);
    paintShape(g, shade(c, 0.8), CY - R, CY + R * 1.3, 9);
  }
  if (style === 'nova') {   // a wind-blown mane that flicks out on one side
    path(g, [-1.02, -0.5], [[-1.3, 0.1, -1.16 + d, 0.6, -1.42 + d, 0.86], [-0.96 + d, 0.84, -0.8, 0.7, -0.6, 0.62], [0, 0.7, 0.6, 0.62, 0.86, 0.66], [1.2 + d, 0.86, 1.62 + d, 0.6, 1.78 + d, 0.18], [1.4 + d, 0.3, 1.24, 0.06, 1.16, -0.3], [0.9, -1.4, -0.7, -1.4, -1.02, -0.5]]);
    paintShape(g, shade(c, 0.86), CY - R, CY + R, 9);
  }
  if (style === 'waves') {  // very long waves to the waist
    path(g, [-1.02, -0.4], [[-1.42, 0.3, -0.94 + d, 0.7, -1.34 + d, 1.2], [-1.56 + d, 1.6, -1.04 + d, 1.9, -0.7 + d, 1.8], [-0.4 + d, 1.6, -0.3, 1.9, 0, 1.76], [0.3, 1.9, 0.4 + d, 1.6, 0.7 + d, 1.8], [1.04 + d, 1.9, 1.56 + d, 1.6, 1.34 + d, 1.2], [0.94 + d, 0.7, 1.42, 0.3, 1.02, -0.4], [0.6, -1.32, -0.6, -1.32, -1.02, -0.4]]);
    const gr = g.createLinearGradient(0, CY - R, 0, CY + R * 1.85);
    gr.addColorStop(0, c); gr.addColorStop(0.45, c); gr.addColorStop(1, hex(look.streakColor, shade(c, 1.5)));
    g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.lineWidth = 9; g.lineJoin = 'round'; g.stroke();
    for (const s of [-1, 1]) curve(g, P(s * 1.06, 0.3), P(s * (0.86 - d), 0.9), P(s * 1.12, 1.45), 7, shade(c, 1.5));
  }
  if (style === 'bun') {
    g.beginPath(); g.ellipse(...P(0.04 + d, -1.12), R * 0.38, R * 0.34, 0, 0, TAU); fillHair(g, c);
    curve(g, P(-0.2 + d, -1.14), P(0.02 + d, -1.38), P(0.26 + d, -1.16), 7, shade(c, 0.62));
    curve(g, P(-0.12 + d, -1.04), P(0.06 + d, -1.22), P(0.2 + d, -1.05), 6, shade(c, 0.62));
  }
}

export function hairFront(g, style, color, sway, turn, look = {}) {
  const c = hex(color, '#6b4226'), dark = shade(c, 0.62), t = turn * 0.22, d = sway * 0.1;
  if (style === 'bun') {
    // side-swept fringe with a thin lock in front of each ear
    path(g, [-1.02, 0.02], [[-1.12, -0.72, -0.68, -1.09, 0, -1.09], [0.68, -1.09, 1.12, -0.72, 1.02, 0.02],
      [0.96, -0.22, 0.86, -0.38, 0.72, -0.46], [0.42, -0.34, 0.14 + t, -0.4, -0.04 + t, -0.66],
      [-0.2 + t, -0.44, -0.56 + t, -0.36, -0.74, -0.48], [-0.9, -0.36, -0.98, -0.2, -1.02, 0.02]]);
    fillHair(g, c);
    for (const s of [-1, 1]) {
      path(g, [s * 0.9, -0.32], [[s * 1.02, -0.14, s * (0.9 - d), -0.02, s * (0.9 - d), 0.14], [s * (1.02 - d), 0.02, s * 1.07, -0.14, s * 1.0, -0.3]]);
      paintShape(g, c, CY - R * 0.3, CY + R * 0.45, 6);
    }
    curve(g, P(-0.04 + t, -0.66), P(-0.06 + t, -0.92), P(0.16, -1.02), 6, dark);
    curve(g, P(0.3 + t, -0.48), P(0.42, -0.72), P(0.68, -0.8), 6, dark);
    curve(g, P(-0.5 + t, -0.5), P(-0.56, -0.74), P(-0.76, -0.78), 6, dark);
    // hair tie at the base of the bun
    g.beginPath(); g.roundRect(CX - R * 0.2, CY - R * 1.12, R * 0.48, R * 0.14, R * 0.07); g.fillStyle = '#f2c14e'; g.fill(); g.strokeStyle = INK; g.lineWidth = 6; g.stroke();
    gloss(g, c, -0.84);
  } else if (style === 'short' || style === 'messy') {
    const m = style === 'messy';
    path(g, [-1.02, 0.04], [[-1.18, -0.8, -0.66, -1.2, -0.04, -1.14], [m ? 0.1 : 0.0, -1.32, 0.34, -1.3, m ? 0.38 : 0.2, -1.1], [0.86, -1.04, 1.16, -0.66, 1.02, 0.04],
      [0.94, -0.2, 0.9, -0.34, 0.76, -0.46], [0.66, -0.3, 0.5 + t, -0.3, 0.42 + t, -0.34], [0.4 + t, -0.52, 0.28 + t, -0.56, 0.2 + t, -0.58],
      [0.06 + t + d, -0.36, -0.22 + t + d, -0.3, -0.34 + t + d, -0.3], [-0.3 + t, -0.46, -0.4 + t, -0.56, -0.5 + t, -0.58], [-0.82, -0.44, -0.94, -0.22, -1.02, 0.04]]);
    fillHair(g, c);
    curve(g, P(0.2 + t, -0.58), P(0.26, -0.86), P(0.5, -0.94), 6, dark);
    curve(g, P(-0.5 + t, -0.58), P(-0.5, -0.8), P(-0.72, -0.82), 6, dark);
    gloss(g, c, -0.86);
  } else if (style === 'tousled') {
    // the narrator: a thick fringe of soft pointed locks and short sideburns
    g.beginPath(); g.moveTo(...P(-1.04, 0.22));
    g.bezierCurveTo(...P(-1.22, -0.72), ...P(-0.7, -1.18), ...P(0, -1.16));
    g.bezierCurveTo(...P(0.7, -1.18), ...P(1.22, -0.72), ...P(1.04, 0.22));
    let from = [1.04, 0.22];
    for (const [x, y] of [[0.86, -0.34], [0.6, -0.2], [0.34, -0.5], [0.08 + d, -0.22], [-0.18, -0.56], [-0.46 + d, -0.26], [-0.62, -0.54], [-0.9, -0.3], [-1.04, 0.22]]) {
      g.quadraticCurveTo(...P((from[0] + x) / 2 + t * 0.5 + 0.07, (from[1] + y) / 2 - 0.03), ...P(x + (Math.abs(x) < 1 ? t : 0), y)); from = [x, y];
    }
    g.closePath(); fillHair(g, c);
    const sheen = shade(c, 2.6);
    curve(g, P(-0.14 + t, -0.58), P(-0.04, -0.86), P(0.3, -0.98), 6, sheen);
    curve(g, P(0.38 + t, -0.54), P(0.56, -0.76), P(0.8, -0.72), 6, sheen);
    curve(g, P(-0.58 + t, -0.58), P(-0.62, -0.76), P(-0.84, -0.7), 6, sheen);
    gloss(g, shade(c, 1.6), -0.88);
  } else if (style === 'long') {
    path(g, [-1.04, 0.3], [[-1.22, -0.7, -0.7, -1.14, 0, -1.14], [0.7, -1.14, 1.22, -0.7, 1.04, 0.3], [0.92, -0.06, 0.82, -0.28, 0.6, -0.44],
      [0.34, -0.3, -0.06 + t, -0.34, -0.2 + t, -0.74], [-0.3 + t, -0.44, -0.66, -0.3, -0.82, -0.3], [-0.92, -0.12, -0.98, 0.08, -1.04, 0.3]]);
    fillHair(g, c);
    curve(g, P(-0.2 + t, -0.74), P(-0.1, -0.98), P(0.2, -1.04), 6, dark);
    gloss(g, c, -0.86);
  } else if (style === 'nova') {   // side-swept fringe with one bright streak
    path(g, [-1.04, 0.3], [[-1.26, -0.8, -0.6, -1.36, 0.14, -1.26], [0.5, -1.5, 0.86, -1.34, 0.9, -1.12], [1.14, -0.9, 1.2, -0.4, 1.04, 0.14],
      [0.96, -0.2, 0.86, -0.42, 0.7, -0.52], [0.5 + t, -0.16, -0.1 + t + d, -0.06, -0.62 + t + d, -0.04], [-0.3 + t, -0.24, -0.16 + t, -0.44, -0.12 + t, -0.64],
      [-0.5, -0.4, -0.84, -0.3, -1.04, 0.3]]);
    fillHair(g, c);
    const streak = hex(look.streakColor, '#2fe0ff');
    path(g, [0.04, -1.2], [[0.3 + t, -1.0, 0.16 + t, -0.56, -0.36 + t + d, -0.12], [0.3 + t, -0.34, 0.54 + t, -0.74, 0.42, -1.18], [0.3, -1.24, 0.16, -1.24, 0.04, -1.2]]);
    g.save(); g.shadowColor = streak; g.shadowBlur = 22; paintShape(g, streak, CY - R * 1.2, CY, 6); g.restore();
    curve(g, P(-0.3 + t, -0.66), P(-0.5, -0.98), P(-0.82, -0.84), 6, dark);
    gloss(g, c, -0.9);
  } else if (style === 'flame') {  // tall spikes with burning tips
    const spikes = [[-1.04, 0.1], [-1.42, -0.5], [-1.0, -0.72], [-1.16 + d, -1.32], [-0.58, -1.1], [-0.4 + d, -1.72], [-0.02, -1.24], [0.36 + d, -1.68], [0.54, -1.14], [1.14 + d, -1.36], [0.96, -0.74], [1.4, -0.52], [1.04, 0.1],
      [0.88, -0.34], [0.62 + t, -0.28], [0.44 + t, -0.56], [0.18 + t + d, -0.22], [0 + t, -0.56], [-0.3 + t + d, -0.26], [-0.46 + t, -0.56], [-0.8, -0.32]];
    g.beginPath(); spikes.forEach((q, i) => i ? g.lineTo(...P(...q)) : g.moveTo(...P(...q))); g.closePath();
    const tip = hex(look.streakColor, '#ff8a1f'), gr = g.createLinearGradient(0, CY - R * 1.7, 0, CY - R * 0.4);
    gr.addColorStop(0, '#ffd23f'); gr.addColorStop(0.3, tip); gr.addColorStop(0.72, c); gr.addColorStop(1, c);
    g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.lineWidth = 9; g.lineJoin = 'round'; g.stroke();
    curve(g, P(-0.2 + t, -0.6), P(-0.3, -0.92), P(-0.6, -0.96), 6, shade(c, 2.2));
    curve(g, P(0.22 + t, -0.6), P(0.4, -0.9), P(0.7, -0.9), 6, shade(c, 2.2));
  } else if (style === 'waves') {
    path(g, [-1.06, 0.34], [[-1.26, -0.72, -0.72, -1.2, 0, -1.2], [0.72, -1.2, 1.26, -0.72, 1.06, 0.34], [0.9, -0.02, 0.94, -0.3, 0.66, -0.48],
      [0.4, -0.22, 0.08 + t, -0.4, 0 + t, -0.72], [-0.1 + t, -0.4, -0.4, -0.22, -0.68, -0.46], [-0.96, -0.3, -0.86, -0.02, -1.06, 0.34]]);
    fillHair(g, c);
    for (const s of [-1, 1]) curve(g, P(s * 0.16 + t, -0.8), P(s * 0.6, -0.96), P(s * 0.88, -0.5), 6, dark);
    gloss(g, shade(c, 1.2), -0.9);
    const x = CX + R * 0.66, y = CY - R * 0.66, star = hex(look.streakColor, '#ffd23f');
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 17 : 40; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath();
    g.save(); g.shadowColor = star; g.shadowBlur = 20; paintShape(g, '#ffe27a', y - 40, y + 40, 6); g.restore();
  } else if (style === 'curly') {
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * (0.98 + k / 8.6), x = CX + Math.cos(a) * R * 0.92, y = CY + Math.sin(a) * R * 0.92;
      g.beginPath(); g.arc(x, y, R * 0.29, 0, TAU); paintShape(g, c, y - R * 0.29, y + R * 0.29, 8);
      curve(g, [x - 16, y - 8], [x, y - 26], [x + 16, y - 6], 6, shade(c, 1.6));
    }
  }
}

// ---------------- hats ----------------
export const HATS = ['cap_back', 'cap', 'goggles', 'headphones'];
/** cap_back: a snapback worn backwards (the narrator's cap): panelled crown, brim behind, strap arch with hair in it */
export function hat(g, kind, look, turn) {
  if (kind === 'goggles') return goggles(g, look, turn);
  if (kind === 'headphones') return headphones(g, look, turn);
  const col = hex(look.hatColor || look.accent, '#d5332a'), trim = hex(look.brimColor, shade(col, 0.72)), seam = shade(col, 0.6);
  const t = turn * 0.2, back = kind === 'cap_back';
  const crown = () => path(g, [-1.07, -0.4], [[-1.16, -1.08, -0.62, -1.42, 0, -1.42], [0.62, -1.42, 1.16, -1.08, 1.07, -0.4], [0.5, -0.66, -0.5, -0.66, -1.07, -0.4]]);
  g.save(); g.translate(turn * R * 0.08, 0);
  if (back) {          // the brim sticks out behind, to the side the head is turned away from
    const k = turn > 0.3 ? -1 : turn < -0.3 ? 1 : -1;
    path(g, [k * 0.82, -0.72], [[k * 1.34, -0.82, k * 1.66, -0.44, k * 1.5, -0.14], [k * 1.3, -0.08, k * 1.1, -0.26, k * 0.98, -0.4], [k * 0.96, -0.52, k * 0.9, -0.62, k * 0.82, -0.72]]);
    paintShape(g, trim, CY - R * 0.82, CY - R * 0.08, 9);
    curve(g, P(k * 1.04, -0.58), P(k * 1.38, -0.56), P(k * 1.44, -0.24), 5, shade(trim, 1.5));
  }
  crown(); paintShape(g, col, CY - R * 1.42, CY - R * 0.4, 9);
  g.save(); crown(); g.clip();
  curve(g, P(t, -1.44), P(t * 1.6 - 0.5, -1.12), P(t * 2 - 0.62, -0.5), 6, seam);
  curve(g, P(t, -1.44), P(t * 1.6 + 0.5, -1.12), P(t * 2 + 0.62, -0.5), 6, seam);
  g.globalAlpha = 0.45; curve(g, P(-0.82, -0.82), P(-0.66, -1.2), P(-0.22, -1.3), 18, '#ffffff'); g.globalAlpha = 1;
  g.restore();
  for (const s of [-1, 1]) { g.beginPath(); g.arc(...P(t + s * 0.56, -1.14), 7, 0, TAU); g.fillStyle = seam; g.fill(); }
  g.beginPath(); g.ellipse(...P(t, -1.43), R * 0.11, R * 0.08, 0, 0, TAU); paintShape(g, trim, CY - R * 1.5, CY - R * 1.35, 7);
  if (back) {          // the opening over the strap, with hair showing through
    g.beginPath(); g.ellipse(...P(t, -0.63), R * 0.29, R * 0.27, 0, Math.PI, TAU); g.closePath();
    g.fillStyle = hex(look.hairColor, '#17151a'); g.fill(); g.strokeStyle = INK; g.lineWidth = 7; g.stroke();
    g.beginPath(); g.roundRect(CX + t * R - R * 0.34, CY - R * 0.67, R * 0.68, R * 0.11, R * 0.05); paintShape(g, trim, CY - R * 0.67, CY - R * 0.56, 6);
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.arc(CX + t * R + i * 17, CY - R * 0.615, 3.5, 0, TAU); g.fillStyle = seam; g.fill(); }
  } else {             // peak to the front
    path(g, [-0.9 + t, -0.5], [[-0.5 + t, -0.74, 0.5 + t, -0.74, 0.9 + t, -0.5], [0.86 + t * 1.6, -0.3, -0.86 + t * 1.6, -0.3, -0.9 + t, -0.5]]);
    paintShape(g, trim, CY - R * 0.74, CY - R * 0.3, 8);
  }
  g.restore();
}

/** aviator goggles pushed up on the forehead */
function goggles(g, look, turn) {
  const band = hex(look.hatColor, '#6b4226'), lens = hex(look.lensColor, '#39d0ff'), t = turn * 0.24;
  curve(g, P(-1.02, -0.42), P(t, -0.98), P(1.02, -0.42), 40, INK); curve(g, P(-1.02, -0.42), P(t, -0.98), P(1.02, -0.42), 24, band);
  for (const s of [-1, 1]) {
    const [x, y] = P(t + s * 0.34, -0.74);
    g.beginPath(); g.ellipse(x, y, R * 0.3, R * 0.25, s * 0.14, 0, TAU); paintShape(g, '#e8b93a', y - R * 0.25, y + R * 0.25, 9);
    g.beginPath(); g.ellipse(x, y, R * 0.21, R * 0.17, s * 0.14, 0, TAU); paintShape(g, lens, y - R * 0.17, y + R * 0.17, 6);
    curve(g, [x - 24, y + 2], [x - 16, y - 20], [x + 6, y - 20], 8, '#ffffff');
  }
}
/** big over-ear headphones with a lit ring */
function headphones(g, look, turn) {
  const col = hex(look.hatColor, '#2b2b33'), glow = hex(look.lensColor, '#2fe0ff'), t = turn * 14;
  const band = () => { g.beginPath(); g.ellipse(CX - t, CY + 10, R * 1.06, R * 1.3, 0, Math.PI * 1.03, Math.PI * 1.97); };
  g.lineCap = 'round';
  band(); g.strokeStyle = INK; g.lineWidth = 40; g.stroke(); band(); g.strokeStyle = col; g.lineWidth = 22; g.stroke();
  for (const s of [-1, 1]) {
    const x = CX + s * R * 1.04 - t, y = CY + 22;
    g.beginPath(); g.ellipse(x, y, 34, 58, s * 0.08, 0, TAU); paintShape(g, col, y - 58, y + 58, 9);
    g.save(); g.shadowColor = glow; g.shadowBlur = 24; g.beginPath(); g.ellipse(x + s * 6, y, 16, 32, s * 0.08, 0, TAU); g.strokeStyle = glow; g.lineWidth = 10; g.stroke(); g.restore();
  }
}

// ---------------- clothes (torso) ----------------
export const OUTFITS = ['dress', 'shirt', 'hoodie', 'jacket', 'suit', 'coat', 'bomber'];
export function outfit(g, kind, look, skin) {
  const col = hex(look.color, kind === 'dress' ? '#d1495b' : kind === 'suit' ? '#2f3644' : '#6fa8dc');
  const acc = hex(look.accent, '#f2c14e'), dark = shade(col, 0.6), light = '#fbf7ef';
  const line = (pts, w, c = dark) => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); };
  const dot = (x, y, r, c) => { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); };
  const tri = (a, b, c, fill, lw = 6) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); };
  if (kind === 'dress') {
    const skirt = () => { g.beginPath(); g.moveTo(198, 540); g.bezierCurveTo(176, 660, 120, 770, 100, 852); g.quadraticCurveTo(178, 892, 256, 866); g.quadraticCurveTo(334, 892, 412, 852); g.bezierCurveTo(392, 770, 336, 660, 314, 540); g.closePath(); };
    skirt(); paintShape(g, col, 540, 880);
    g.save(); skirt(); g.clip();
    for (const [x0, x1] of [[222, 168], [256, 256], [290, 344]]) curve(g, [x0, 566], [(x0 + x1) / 2 - 6, 720], [x1, 872], 7, dark);
    curve(g, [96, 832], [178, 870], [256, 846], 15, light); curve(g, [256, 846], [334, 870], [416, 832], 15, light);
    g.restore();
    g.beginPath(); g.moveTo(206, 397); g.quadraticCurveTo(182, 400, 186, 450); g.lineTo(198, 548); g.lineTo(314, 548); g.lineTo(326, 450); g.quadraticCurveTo(330, 400, 306, 397); g.quadraticCurveTo(256, 470, 206, 397); g.closePath(); paintShape(g, col, 397, 560);
    g.beginPath(); g.moveTo(206, 399); g.quadraticCurveTo(256, 471, 306, 399); g.quadraticCurveTo(256, 440, 206, 399); g.fillStyle = skin; g.fill();
    curve(g, [200, 402], [256, 488], [312, 402], 11, light);
    for (const y of [486, 512]) dot(256, y, 6, acc);
    g.beginPath(); g.roundRect(192, 532, 128, 26, 10); paintShape(g, acc, 532, 560, 6);
    for (const s of [-1, 1]) tri([256, 546], [256 + s * 36, 530], [256 + s * 36, 564], acc);
    dot(256, 546, 10, acc);
    return;
  }
  if (kind === 'coat') {   // a long open coat with bright lining and trim
    const coat = () => { g.beginPath(); g.moveTo(206, 396); g.quadraticCurveTo(166, 402, 168, 462); g.bezierCurveTo(170, 600, 138, 700, 112, 806); g.quadraticCurveTo(180, 826, 236, 790); g.lineTo(256, 610); g.lineTo(276, 790); g.quadraticCurveTo(332, 826, 400, 806); g.bezierCurveTo(374, 700, 342, 600, 344, 462); g.quadraticCurveTo(346, 402, 306, 396); g.closePath(); };
    g.beginPath(); g.moveTo(214, 420); g.lineTo(298, 420); g.lineTo(312, 724); g.lineTo(200, 724); g.closePath(); paintShape(g, '#fbf7ef', 420, 724, 6);
    coat(); paintShape(g, col, 396, 820);
    g.save(); coat(); g.clip();
    curve(g, [108, 790], [180, 812], [238, 776], 16, acc); curve(g, [274, 776], [332, 812], [404, 790], 16, acc);
    for (const [x, y, r] of [[196, 660, 7], [172, 720, 5], [214, 742, 4], [330, 640, 5], [346, 710, 7], [306, 752, 4]]) { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * 0.4 : r * 2; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = acc; g.fill(); }
    g.restore();
    for (const s of [-1, 1]) { tri([256 + s * 40, 397], [256 + s * 76, 462], [256 + s * 20, 572], shade(col, 1.45)); line([[256 + s * 40, 399], [256 + s * 20, 572], [256 + s * 4, 640]], 7, acc); }
    g.beginPath(); g.roundRect(196, 600, 120, 24, 10); paintShape(g, '#3a2a22', 600, 624, 6); dot(256, 612, 13, acc);
    return;
  }
  const body = () => { g.beginPath(); g.roundRect(168, 395, 176, 330, [62, 62, 44, 44]); };
  body(); paintShape(g, col, 395, 725);
  g.save(); body(); g.clip();
  curve(g, [186, 520], [206, 600], [188, 690], 7, dark); curve(g, [328, 540], [310, 620], [326, 700], 7, dark);
  g.restore();
  if (kind === 'bomber') {   // a flight jacket with a thick fur collar
    g.beginPath(); g.moveTo(232, 420); g.lineTo(280, 420); g.lineTo(268, 690); g.lineTo(244, 690); g.closePath(); paintShape(g, '#2b2b33', 420, 690, 6);
    line([[244, 450], [252, 688]], 6, acc);
    for (const s of [-1, 1]) line([[256 + s * 40, 590], [256 + s * 74, 568]], 9, acc);
    g.beginPath(); g.roundRect(170, 680, 172, 44, 16); paintShape(g, shade(col, 0.7), 680, 724, 6);
    for (let x = 186; x < 340; x += 18) line([[x, 688], [x, 716]], 4, shade(col, 0.45));
    for (const s of [-1, 1]) for (const [x, y, r] of [[24, 456, 22], [46, 436, 27], [68, 414, 26], [80, 396, 20]]) { g.beginPath(); g.arc(256 + s * x, y, r, 0, TAU); paintShape(g, '#f3e6cc', y - r, y + r, 6); }
    g.beginPath(); g.arc(214, 540, 24, 0, TAU); paintShape(g, acc, 516, 564, 5);
  } else if (kind === 'hoodie') {
    curve(g, [196, 400], [256, 486], [316, 400], 22, dark);
    for (const s of [-1, 1]) { line([[256 + s * 20, 448], [256 + s * 25, 540]], 6, light); dot(256 + s * 25, 546, 7, light); }
    g.beginPath(); g.moveTo(200, 670); g.lineTo(218, 600); g.lineTo(294, 600); g.lineTo(312, 670); g.closePath(); g.strokeStyle = dark; g.lineWidth = 8; g.lineJoin = 'round'; g.stroke();
    g.beginPath(); g.roundRect(170, 690, 172, 34, 14); paintShape(g, shade(col, 0.82), 690, 724, 6);
  } else if (kind === 'jacket' || kind === 'suit') {
    g.beginPath(); g.moveTo(216, 397); g.lineTo(296, 397); g.lineTo(276, 721); g.lineTo(236, 721); g.closePath(); g.fillStyle = light; g.fill(); g.strokeStyle = INK; g.lineWidth = 6; g.stroke();
    for (const s of [-1, 1]) tri([256 + s * 40, 397], [256 + s * 64, 470], [256 + s * 18, 560], shade(col, 1.2));
    if (kind === 'suit') { tri([244, 418], [268, 418], [256, 436], acc, 4); tri([250, 434], [262, 434], [270, 560], acc, 4); }
    else { curve(g, [218, 400], [256, 446], [294, 400], 11, dark); for (const s of [-1, 1]) line([[256 + s * 46, 620], [256 + s * 76, 612]], 8); }
    for (const y of [590, 640]) dot(284, y, 7, '#2b2b33');
  } else {   // shirt
    for (const s of [-1, 1]) tri([256, 436], [256 + s * 58, 396], [256 + s * 48, 456], light);
    tri([236, 399], [276, 399], [256, 428], skin, 5);
    line([[256, 444], [256, 690]], 6);
    for (const y of [480, 540, 600, 660]) dot(264, y, 6, light);
    g.beginPath(); g.roundRect(286, 500, 40, 42, [4, 4, 14, 14]); g.strokeStyle = dark; g.lineWidth = 6; g.stroke();
    g.beginPath(); g.roundRect(170, 690, 172, 30, 10); paintShape(g, '#5a3d2b', 690, 720, 6);
    dot(256, 705, 10, acc);
  }
}

// ---------------- arms and hands ----------------
/** points along the arm: a rubber-hose curve through shoulder, elbow and wrist */
function along(p) {
  const [a, b, d] = p, c = [b[0] + (b[0] - (a[0] + d[0]) / 2) * 0.55, b[1] + (b[1] - (a[1] + d[1]) / 2) * 0.55];
  return Array.from({ length: 19 }, (_, i) => { const t = i / 18, u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * d[0], u * u * a[1] + 2 * u * t * c[1] + t * t * d[1]]; });
}
function taper(g, pts, from, to, w0, w1, color, extra) {
  g.strokeStyle = color; g.lineCap = 'round';
  for (let i = from; i < to; i++) {
    g.beginPath(); g.moveTo(...pts[i]); g.lineTo(...pts[i + 1]);
    g.lineWidth = w0 + (w1 - w0) * (i / (pts.length - 2)) + extra; g.stroke();
  }
}
export function arm(g, p, skin, sleeve, fist, look) {
  const pts = along(p), W0 = 40, W1 = 25, short = ['dress', 'shirt'].includes(look?.outfit || 'shirt');
  const cloth = hex(look?.color, hex(sleeve, '#6fa8dc')), bare = short ? skin : look?.sleeve || cloth;
  taper(g, pts, 0, 18, W0, W1, INK, 15);
  taper(g, pts, 0, 18, W0, W1, bare, 0);
  if (short) {                                    // a short sleeve over the upper arm, with a trimmed hem
    taper(g, pts, 0, 5, W0 + 12, W0 + 10, INK, 13);
    taper(g, pts, 0, 5, W0 + 12, W0 + 10, cloth, 0);
    const [hx, hy] = pts[5], [nx, ny] = pts[6], len = Math.hypot(nx - hx, ny - hy) || 1, ox = -(ny - hy) / len * 22, oy = (nx - hx) / len * 22;
    curve(g, [hx + ox, hy + oy], [hx, hy], [hx - ox, hy - oy], 9, look?.outfit === 'dress' ? '#fbf7ef' : shade(cloth, 0.7));
  } else {
    taper(g, pts, 15, 17, W1 + 14, W1 + 14, INK, 10);
    taper(g, pts, 15, 17, W1 + 14, W1 + 14, shade(hex(bare, cloth), 0.78), 0);
  }
  const d = p[2], c = pts[15], a = Math.atan2(d[1] - c[1], d[0] - c[0]);
  g.save(); g.translate(d[0], d[1]); g.rotate(a);
  const side = d[0] < 256 ? -1 : 1;
  const blob = (x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, TAU); g.fillStyle = skin; g.fill(); g.strokeStyle = INK; g.lineWidth = 8; g.stroke(); };
  if (fist) { blob(14, 0, 29, 27); for (const y of [-9, 5]) curve(g, [28, y], [36, y + 6], [28, y + 12], 4, 'rgba(90,45,40,0.6)'); }
  else {
    blob(9, side * 23, 15, 11, side * 0.75);       // thumb
    blob(18, 0, 30, 24);
    for (const y of [-8, 7]) curve(g, [30, y], [38, y], [45, y + 1], 4, 'rgba(90,45,40,0.55)');
  }
  g.restore();
}
