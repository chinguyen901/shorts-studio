# House production standard (mandatory, every In City video)

Learned from the user's reviews of episode 1. Use with `directing.md`, `animation.md` and `monetization-policy.md`.

## Picture: the best-looking 3D the engine can give
- Quality before file size and render time. Keep the high encode quality.
- The asset library must be there (`engine/assets/textures`, `hdri`); if not: `python scripts/get_assets.py --polyhaven`
  (the tree model packs are over 1.5 GB: `--packs interior` when only rooms are needed).
- A set is never a plain box: architecture with depth (panels, mouldings, beams, frames), props that tell the story, a
  window or far layer, something moving (swaying lamp, rain, dust), real photo surfaces.
- Colour follows the story: warm for safety, cold and dim for the wrong place; the two must contrast. Faces stay readable.
- Never reuse one flat warm light for a whole suspense episode.

## Characters
- `"characters": "chibi"` with `"art": "v2"` and `"motion": "natural"`, motion by `animation.md`. When holding something the elbows point out.
- Look at every new action or prop in a still: crossed arms, a hand over the face, a wrong symbol on a prop.

## First person (what the user means by POV)
Like a first-person game: **the narrator's own hands are in the frame** and the world is in front of them.
`"size": "pov"`, `"hands": {"pose": ...}`, `"camera": {"handheld": {...}}`, eye height about 1.9 m, `"dof": false`.
Use it for arriving somewhere, walking a corridor, reading a phone or a note, holding an object, knocking, a door opening.

## Sound for suspense and horror
Breathing that speeds up, a low drone, a dying lamp, a creaking door, a heartbeat before the worst moment, silence when
it breaks. `sfx` entries with `"d"` (seconds); made in code, so licence-safe. Start the sound before we see its cause.

## Review order (never skip to the full render)
1. Script and policy gate approved. 2. Before / after or sample stills of new sets and characters. 3. A short audio
sample and a short motion clip when either is new. 4. Full draft render (draft voice). 5. Final voice after approval.
Keep the PC awake while rendering (a sleeping PC stops the render).
