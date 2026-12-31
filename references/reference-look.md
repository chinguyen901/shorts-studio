# The reference look (mandatory, every video)

Measured on `video_example/…Why-He-Painted-Rust-on-His-New-Car….mp4` (74 s, about 35 cuts, 1080x1920) and required
since 2026-12-31. Read it with `directing.md`.

## 1. The camera never stands still
- The opening is **one continuous take** (reference: 6.7 s): close on the act, pull back to show the whole place,
  swing to the second person, push into their face. Use `camera.path` (spec.md). A first shot with a path may run 7 s.
- A line of 6 words or more gets a travelling camera: start one step wider and about 0.3 rad to one side, land on the
  framing. A short line keeps the engine's own small push. A big pull inside 1 s reads as a whip (the check flags it).
- Low and wide for people and cars (fov 50-64), high for a lonely or searched-for figure.
- Put something in the near foreground (fence, plant, mug, car pillar) when the frame feels flat.

## 2. Cuts
Hard cuts, and continuity inside one place: the next shot starts where the eye already is. Match on action (the hand
reaches, cut to the thing). `whip` or `zoom` at most twice a video; `dissolve` / `dip` only for a jump in time.

## 3. Faces
Every surprise, joke and hurt gets a close-up with a big, single expression.

## 4. Characters
New videos use solid figures (`"characters": "3d"`): film them three-quarter and from the side as well as from the front, let
the camera travel round them, and let them turn when they walk. (In City keeps its painted look until the user asks.)

## 5. Cars
A car is never a box and never drives on grass.
- Use `{"type": "sedan"}` (open windows, full cabin) with a `driver`; it runs on a road (`lib_cartoon_street`, middle
  lane z about -10.8, `"traffic": false` so nothing drives through it) with `keys` for the motion.
- Two shots at least: outside (low, road in frame, `camera.follow`), then **inside** the cabin with the steering wheel,
  dashboard, mirror and the street through the windows: `pos` = car + [1.8, 2.3, -0.8], `look` = car + [-0.1, 1.9, 0.6],
  fov 56-64, `follow` the car.

## 6. Things
- No bare boxes, cylinders or spheres standing in for food, furniture or gadgets.
- Order of choice: built-in detailed props (`sandwich`, `lunchbox`, `mug`, `phone`, `worktop`, `blanket_chair`,
  `sedan`), then a downloaded model (`{"type": "model", "src": …}`; Poly Haven CC0 has furniture, bread, cake, fruit),
  then download a new one (licence must allow monetised video: CC0, CC-BY with credit, or royalty free; record it),
  then model it properly in the project's `custom.js`: bevelled shapes, textures, glossy materials, real parts.
- An object the line is about gets an **insert**: a detail shot that moves (around it or down onto it).
- Every new prop is looked at in a still before the video is built.

## 7. Light and surface
Saturated sky against warm windows, glossy paint and china (clearcoat), a warm light inside cabins. Drawn faces do not
take prop shadows (`"receiveShadow": false` on actors).
