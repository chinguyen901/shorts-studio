// The "chibi" drawing style ("characters": "chibi" in spec.json): a big head, a short sturdy body, thick limbs,
// round hands and sneakers. The rig (poses, actions, hand IK) is the same as for the stick figures: only the drawing
// changes. The upper body is drawn DROP canvas pixels lower and the head HEAD times larger around the neck, so a hand
// that holds something still holds it; the legs are what gets shorter.
import { INK, sf, ln } from './face.js';

export const DROP = 90;                 // how far the upper body sits below the stick figure's
export const HEAD = 1.25;               // head scale around the neck
export const NECK_Y = 395;
export const TORSO_W = 1.12;            // wider body
export const TH = 97, SN = 97;            // thigh and shin
export const SIT_LIFT = 75;             // sitting: the body sinks less on short legs
export const STRIDE = 0.62;             // profile steps shrink with the legs
export const HEAD_CENTRE = NECK_Y - (NECK_Y - 250) * HEAD + DROP;   // canvas y of the head centre
export const HEAD_RADIUS = 150 * HEAD;
export const SKIRTS = ['dress', 'robe', 'king_robe', 'toga', 'chiton', 'kimono'];

const PANTS = '#2b2b33', SHOE = '#3f3d48';

/** a thick limb with an ink edge through the given points */
function limb(g, pts, width, color) { ln(g, pts, width + 16, INK); ln(g, pts, width, color); }

export function arm(g, p, skin, sleeve, fist) {
  limb(g, p, 36, sleeve);
  g.beginPath(); g.arc(p[2][0], p[2][1], fist ? 33 : 30, 0, 7); sf(g, skin, 8);
}

/** a sneaker with a white sole; d = the way the toe points (+1 right, -1 left) */
export function sneaker(g, x, y, d, color, turn = 0) {
  g.save(); g.translate(x, y); g.rotate(turn);
  g.beginPath(); g.ellipse(d * 14, -6, 46, 27, 0, 0, 7); sf(g, color || SHOE, 8);
  g.beginPath(); g.roundRect(-30 + d * 14, 8, 60, 13, 6); sf(g, '#ffffff', 6);
  g.beginPath(); g.ellipse(d * 22, -14, 13, 6, 0, 0, 7); g.fillStyle = 'rgba(255,255,255,0.75)'; g.fill();
  g.restore();
}

export function leg(g, pts, color) { limb(g, pts, 40, color || PANTS); }

/** the seat of the trousers, so the two legs join the body */
export function hips(g, x, y, color) { g.beginPath(); g.roundRect(x - 74, y - 34, 148, 62, 26); sf(g, color || PANTS, 8); }
