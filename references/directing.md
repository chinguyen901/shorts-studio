# MASTER RULE: camera director (mandatory, every video)

You direct every scene and shot yourself, like a film director of cinematic cartoon Shorts. Never ask the user to pick
angles, sizes, perspectives or transitions. No random camera moves, no slideshow of still pictures.

## 1. Shot size
| use | size | in spec.json (`camera.frame`) |
|---|---|---|
| a new place, a full-body action | wide / full | `"size": "wide"` or `"full"` |
| dialogue, interaction, two shot | medium | `"medium"`, `who` lists both |
| important line, change of feeling (medium close-up) | close | `"close"` |
| surprise, fear, anger, joy, comedy reaction | close-up | `"close"` |
| object, hands, eyes (extreme close-up) | detail | `"size": "detail"` + `prop` / `on` / `hand` |
| through a character's eyes | POV | `"size": "pov"` + `"hands"` + `handheld`, or `"kind": "pov"` |
| conversation, confrontation | over the shoulder | `"kind": "ots"` |

Do not repeat a size without a story reason.

## 2. Perspective
Third person is the default. POV only for a discovery, an important object, a hands-on action, or to make the viewer
live the moment.
- **Sandwich it:** face first (who is looking), then the POV, then the reaction. A POV with no face around it loses the
  viewer.
- At most about a quarter of the shots, never more than 3 POV shots in a row (a discovery walk may take 4).
- The narrator's POV shows his own hands (`"hands"`), at eye height, with a handheld camera.

## 3. Camera movement (every move has a purpose)
| moment | move |
|---|---|
| dialogue | locked (`"move": "hold"`; the engine keeps a breath of drift) |
| walking / running | track / follow; handheld with `walk` in POV |
| growing tension | slow push in |
| reveal | pull out, or cut to the reveal |
| comedy reaction | static close-up |
| fast action | tracking; shake only on an impact |

## 4. Scene structure (flexible, not a template)
Establishing → action → reaction → insert (only if needed) → payoff / reveal. No filler shots.

## 5. Transitions
Hard cut is the default (`"transition": "cut"`), also for reaction and POV cuts. A match cut is a cut where the shape or
action carries over. Dissolve only for a jump in time or place; a whip or zoom at most once or twice a video. Set the
top-level `"transition": "cut"` and override single shots, so the engine's automatic effects do not take over.

## 6. Continuity
Keep the 180-degree line, screen direction, positions, costumes, prop positions and states, light and set. A thing that
moved stays moved. Each shot continues from the one before.

## 7. Shorts pacing
Hook in the first second (the wrong thing already moving) → setup fast → actions and reactions → climax with the
tightest framing → payoff → an ending image or line that stays. No long establishing shots.

## 8. Vertical 9:16 (added)
- One subject per frame, in the middle column; layer foreground, subject, background for depth.
- Faces and key props clear of the caption band (64-77 % down) and of the bottom 20 % (platform buttons).
- A new picture every 1.5-3 s in action and comedy; an emotional scene holds 4-7 s when something is building inside it.

## 9. Suspense and horror (added)
- **Sound leads the picture:** breathing, a creak or a hum starts before we see its cause.
- Hold one beat before the reveal, then drop the sound. The quiet frightens more than the noise.
- Empty space beside the subject, one unstable lamp, a slow push. Darkness still shows the face and the clue.
- Show the reaction before the thing, when the thing can wait.
- No gore and no jump-scare noise wall (see the monetization policy).

## 10. Performance (added)
An action has a start, a peak and a settle. Eyes move before the head, the head before the body. Nobody is frozen:
breath, blink, weight shift. One clear emotion per shot, changed on the key word.

## 11. Moves measured on the reference Shorts
- **Open close, pull out.** Start on the act itself (hand, brush, face) and in the first 1-2 s pull back to show where
  it happens (`"move": "pull"`, or two camera keys).
- **A held shot keeps changing.** A shot over 5 s must grow while we watch: more people arrive, a number climbs, a
  thing fills up.
- **Colour contrast per place:** name the two colours before building (blue sky and red paint, blue night and yellow
  windows). Do not wash a whole video in one warm tone.

## Output: the shot list
Before building, write `shotlist.md` in the project, one row per shot: shot ID, scene ID, duration, size, angle,
perspective (third / POV / OTS), movement, position, action, expression, environment, transition, intent (what the
viewer must understand or feel). `spec.json` is what generates the picture, so no text-to-video prompt is needed.

## Director's self-check (before the render)
Is the angle right? Is the action understood with the sound off? Are the emotions visible? Is every move needed? Is
continuity kept? Are the shots varied? Is POV set up and paid off? Would a viewer stay at 3 s, 15 s and 60 s?
Then run the board and fix what it reports.
