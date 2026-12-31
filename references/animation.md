# MASTER RULE: natural animation and motion (mandatory, every video)

You are the animation director. Nobody slides, freezes or jumps from one pose to another: every character feels alive.
The characters are chibi figures (solid with `"characters": "3d"`, painted cards with `"chibi"`), so the target is **a very
good cartoon**, not human motion capture. Where this file and the engine disagree, do what the engine can and note the gap in the shot list.

## 1. Body
Weight and balance; head, shoulders, torso, arms and legs move together; constant proportions; arcs, not straight
lines; ease in and ease out; no sudden position change, no twisting; momentum carries through.

## 2. Walking, running, stopping
Alternating legs, opposite arm swing, slight hip, shoulder and head motion, planted feet (no sliding), one speed and
direction. Running: lean, arm pumping, push-off, air time, landing. Starting and stopping accelerate and decelerate;
the body settles after it stops.

## 3. Anticipation and follow-through
A big action is prepared (crouch before a jump, lean before a run, arm back before a throw, eyes before the head) and
settles afterwards. Hair, hood and loose parts follow late. Small actions in a 2 s shot need none.

## 4. Face
Blink, moving eyes and brows, lip sync, feelings that build (neutral → suspicious → surprised → shocked), no instant
switch. In a short Short the build takes 0.3-0.6 s, and a shock may snap.

## 5. Eyes
Always a target: the person spoken to, or the object before the hand reaches it. No empty stare, no random darting.

## 6. Hands and objects
Reach, contact, move, release. The hand arrives where the object is, nothing floats, intersects or vanishes, and the
object stays as it was left in the next shot.

## 7. The twelve principles
Squash and stretch (gentle: keep the chibi's volume), anticipation, staging, pose to pose, follow-through, slow in and
out, arcs, secondary action, timing, exaggeration, solid drawing, appeal.

## 8. Never frozen
Breath, blink, small head adjustments, weight shifts. Subtle: never competing with the main action.

## 9. Body language
| feeling | body |
|---|---|
| happy | relaxed, open, energetic |
| sad | shoulders and head low, slow, few gestures |
| angry | tense, leaning forward, firm |
| surprised | quick start back, brows up, eyes wide |
| scared (added) | pulled in, small steps back, hands close, fast breathing, eyes to the threat first |
| embarrassed | eyes away, small awkward gestures |

## 10. With the camera
Follows `directing.md`: no needless move, track a walk, keep the character framed and the screen direction; shake only
for an impact or a handheld POV.

## 11. Continuity
The next shot starts from the last pose, position, direction, props, costume and light. No unexplained reset.

## 12. Quality check before the final render
Natural? Believable weight? Smooth starts and stops? Feet grounded? Eyes on the right thing? Face matches the feeling?
Hands on the object? Enough secondary motion, not too much? No jitter or deformation? Does it play like a film?
Watch the rendered clip, not only stills: motion cannot be judged from a board. Fix the spec or the engine and re-render.

## What the engine does today (checked in engine/src/chars/rig.js, keep this list current)
| rule | state |
|---|---|
| walk and run cycle with planted feet, arm swing, lean | yes |
| breathing idle, automatic blink, lip sync, hair lag, `look_at` | yes |
| jump with crouch and landing | yes |
| acceleration and deceleration of walk / run | yes (chibi) |
| blending from one action to the next | yes (chibi), arms, body and head |
| gradual change of expression | yes (chibi), with a blink when the eye shape changes |
| eyes leading the head, weight shifts, breathing while acting | yes for `look_at` and `look_around`; weight shifts (chibi) |
| pose carried over to the next shot | by hand in the spec only |
| fingers wrapping an object | first-person hands only; chibi hands are round |
