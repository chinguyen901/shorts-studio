# spec.json reference

Coordinates are metres. y is up. Ground is y = 0 (urban sidewalks are y = 0.25).
A position can be `[x, z]`, `[x, y, z]`, or an anchor string `"@name"` / `"@name:dx,dy,dz"` (offset from the anchor).
Rotations are degrees around y. Props face +x when `rot` is 0. Shot-local times (`t`, `time`, `keys[].t`) are
seconds from the start of that shot.

```jsonc
{
  "title": "The Ghost Army",
  "size": [1080, 1920], "fps": 30,
  "tail": 1.0,                       // seconds held after the last word
  "cards": [                         // optional big words over the picture (drawn with the captions)
    {"kind": "hook", "text": "IF ONE DAY...", "from": "A", "to": "B"},        // gold title near the top
    {"kind": "question", "text": "WHAT WOULD YOU DO?", "from": "ASK"}         // picture dims, words under the face,
  ],                                 // no word captions meanwhile. "from"/"to": shot mark or seconds; no "to" = to the end
  "lang": "vi",                      // optional: Vietnamese video (voice vieneu, font Be Vietnam Pro); omit = English; see vietnamese.md
  "characters": "3d",                // solid 3D figures (chibi proportions, same actions and faces); "chibi" = painted cards; "stick3d" = plain white faceless 3D stick figures (Try to Best; cast entries {"color","stick":true}); omit = stick figures
  "art": "v2",                       // chibi only: detailed eyes, hair, clothes, hands (use it for new videos)
  "motion": "natural",              // overshoot between poses, varied talking gestures, gripped items (use it for new videos)
  "volume": false,                   // optional: flat characters as before (default: rounded shading, curved stick limbs)
  "style": "story",                  // story pacing: 24-32 cuts/min, shots up to 8 s, checks 185-220 words a minute
  "output": "ghost_army",            // -> <project>/ghost_army.mp4
  "voice": {
    "provider": "chatterbox",        // default (MIT, offline, OK to monetise) | "elevenlabs" | "kokoro" (draft) | "none" (silent: music + text only, no TTS, music not ducked; Try to Best)
    "exaggeration": 0.55, "cfg_weight": 0.5, "temperature": 0.8,   // chatterbox: emotion, pacing, variety
    "ref_audio": null,               // chatterbox: ~10 s wav to clone (path relative to the project); null = built-in voice
    "chatterbox_speed": 1.0,         // chatterbox: tempo change after generation (default 1.0, max 1.15)
    "seed": 7,                       // optional: same seed -> same take
    "voice": "Brian",                // elevenlabs: name lookup, or "voice_id": "..."
    "model": "eleven_v3",            // elevenlabs: falls back to eleven_multilingual_v2 automatically
    "stability": 0.5, "similarity": 0.8, "style": 0.35, "speed": 1.12,   // elevenlabs and kokoro (kokoro default 1.12)
    "kokoro_voice": "am_puck"
  },
  "music": {"cues": [{"at": "A", "mood": "heist"}, {"at": "M", "mood": "playful", "drop": true}]},
                                     // or {"mood": "curious"}; moods and how to pick them: catalog.md "Music"
  "quality": {"post": true, "ao": true, "bloom": 0.32},   // film look: contact shadows, glow, colour grade (set post:false for fast drafts)
  "captions": {"mode": "sentence" /* Try to Best B: one thin serif sentence per shot, high in frame; font "Cormorant Garamond Medium", size 100, y 0.13 */, "font": "Poppins", "size": 150, "y": 0.70, "max_words": 2,
               "highlight": {"words": ["zero", "1944"], "color": "&H0035C8F5"}},  // ASS colour &HBBGGRR
  "script": "[[A]] Four American soldiers just picked up a forty-ton tank. [[B]] And two French farmers ... [[F]] {{farmer: It's made of rubber!}}",
                                     // {{castid: line}} = that character says the line in its own Kokoro voice; its mouth
                                     // moves on that voice and the caption shows it in quotes, in its colour

  "cast": {                          // reusable looks (see catalog.md for every option)
    "gi": {"hat": "helmet_ww2", "outfit": "uniform_ww2"},
    "farmer": {"hat": "beret", "outfit": "overalls", "facial": "mustache",
               "voice": "bm_george", "voice_speed": 1.05, "caption": "#FFE680"}   // dialogue voice (references/voice.md)
  },

  "worlds": {                        // each world is built once and reused by many shots
    "farm": {"theme": "countryside", "sky": "golden", "seed": 7, "clear": 34,
             "props": [ {"type": "house", "at": [20, 30], "style": "stone", "roof": "tile"} ],   // permanent props
             "fx": [ {"type": "smoke", "at": [40, 0, -30], "size": 3} ],                        // permanent effects
             "weather": "rain",      // rain | snow | embers | sparkle | ash
             "exposure": 1.15, "ibl": 0.9,                       // brightness, sky fill light
             "grade": {"warm": 0.05, "contrast": 1.06, "saturation": 1.08, "vignette": 0.35, "grain": 0.02}}
  },

  "shots": [
    {
      "id": "A",                     // matches [[A]] in the script; start time comes from the voice
      "world": "farm",
      "camera": {
        "from": [-4, 0.9, -1.5], "to": [-2.2, 1.2, 0.6],          // camera path during the shot ("from": "continue" = start where the previous shot's camera ended, same world)
        "look_from": [8, 1.4, 6], "look_to": [8, 2.0, 6],         // or "look": [...] for a fixed target
        "fov": 50,                    // 40 = tighter, 60 = wider
        "ease": "drift",              // drift (default) | inout | out | in | linear
        "tilt": 0.45                  // optional: hold, then pan the look target from 45 % of the shot
        // or "orbit": {"center": [8,0,6], "radius": 7, "height": 2, "from": 200, "to": 240, "look": [8,1.5,6]}
      },
      "props": [
        {"type": "tank", "at": [8, 6], "rot": 75,
         "keys": [{"t": 0.2, "at": [8, 0, 6]}, {"t": 2.2, "at": [8, 1.5, 6], "ease": "out"}]}   // at / rot / scale keys
      ],
      "actors": [
        {"who": "gi", "at": [6.2, 0, 3.4], "height": 2.6,
         "look": {"item": "pump"},            // per-shot costume overrides
         "pose": "stand", "expr": "neutral",  // starting pose / face
         "actions": [                         // timeline, sorted by t (seconds from shot start)
           {"t": 0.0, "do": "walk", "to": [8, 0, 3.4], "dur": 1.2},          // moves while walking
           {"t": 1.2, "do": "point", "side": true, "expr": "smug"},
           {"t": 1.9, "do": "laugh", "emote": "!"}
         ],
         "talk": [[0.0, 1.2]],                // mouth follows the narration in these windows (or true)
         "flip": false, "scale": 1,
         "ghost": [{"t": 0, "v": 0}, {"t": 0.6, "v": 1}]}                 // optional: turning invisible (v 1) and back (0)
      ],
      "crowds": [{"at": [-4, 0, 6], "count": 30, "radius": 9, "spreadX": 1.6, "looks": [{"hat": "helmet_ww2", "outfit": "uniform_ww2"}],
                  "exprs": ["neutral", "happy"], "actions": ["idle", "wave", "cheer", "clap"], "vary": false, "height": 2.5}],
      "fx": [{"type": "dust", "at": [8, 0, 6], "time": 0.25, "size": 1.6}],
      "sfx": [{"type": "thud", "t": 0.25, "gain": 0.6}],
      "shake": [{"t": 0.3, "amp": 0.4, "dur": 0.6}],
      "focus": [8, 0, 6], "shadow": 25,     // optional: shadow area centre/half-size (auto from camera otherwise)
      "exposure": 1.1,                      // optional per-shot brightness
      "grade": {"preset": "teal_orange"},   // optional per-shot colour grade (else world, else quality.grade)
      "dof": "auto",                        // auto (default) | false | {"focus": 4.5, "aperture": 1}
      "motionBlur": "auto",                 // auto (default): 3-5 sub-frames only while the camera moves fast; or a number, 1 = off
      "hideExtras": false,                  // true hides the theme's background pedestrians in this shot
      "transition": "auto",                 // how this shot comes in: auto (default) | cut | dissolve | dip | flash | whip | push | zoom | luma | wipe | blur
      "whoosh": false                       // optional cut sound (off by default: cuts are silent)
    }
  ]
}
```

## First person, handheld, dread sounds
```json
{"size": "pov", "angle": "eye", "dof": false,
 "camera": {"from": [0, 1.9, 4], "to": [0, 1.9, 2], "look_from": [0, 1.5, -4], "look_to": [0, 1.5, -6], "fov": 62,
            "handheld": {"walk": true}},                    // breathing drift; walk adds step bob and sway
 "hands": {"pose": "phone", "lines": ["FLOOR 13"], "tremble": 0.4},
 "sfx": [{"type": "breath", "t": 0, "d": 3, "rate": 0.6, "gain": 0.5}]}
```
- `hands.pose`: empty, phone (`lines`, `title`), bag, photo, knock (`t` = first rap), reach (`t`); colours come from the
  cast member `hands.who` (default `hero`).
- Ambient sounds (give `d`, the length; without it a default length plays): `breath` (`rate` breaths a second), `drone`, `buzz`, `creak`, `heartbeat`, `rain`, `birds`, `fridge`. A gain of 1
  peaks about three times the voice level.
- `"transition": "cut"` at the top makes hard cuts the default.

## Acting tips (what makes it feel alive)

- Give every visible character an action; change it every 0.8-1.5 s on the beat of the narration
  (e.g. `walk` → `point` → `laugh`). A character that only stands reads as a cardboard cut-out.
- Reactions sell the story: the mocker `laugh`s / `point`s, the crowd `cheer`s or `tremble`s, the victim `facepalm`s.
- When the narration quotes a character, set `talk` for that window so the mouth moves with the voice.
- Use `emote` for instant readability: "!" when surprised, "?" when confused, `sweat` when nervous.
- Movement across the frame (`walk`/`run` with `to`) between two spots 3-6 m apart reads best;
  keep it in the direction the camera drifts.
- Big physical moments (jump, fall, lift) pair with an SFX (`pop`, `thud`, `womp`) and sometimes `shake`.

## Automatic framing (`camera.frame`) — use it for most character shots

```json
"camera": {"frame": {"who": ["g2", "g3"], "size": "medium", "angle": "low", "yaw": -0.4, "x": 0.5, "headAt": 0.42,
                     "move": "arc", "dir": 1, "fov": 50}, "move_at": 0.45, "move_dur": 0.8}
```
- `who`: cast names in this shot (default: every main actor). Their heads are taken at the start, middle and end of
  the shot, so a walking actor stays in frame.
- `size` (head height ÷ frame height): `close` 0.36, `medium` 0.22 (default), `full` 0.14, `wide` 0.08.
- `angle`: `eye` (default), `low` (camera below the heads, looking up: heroes, threats), `high` (looking down: a
  crowd, a lonely figure), `top` (maps a place), or an elevation in radians.
- `yaw` turns the camera around the group (radians; 0 = from +z looking toward −z); `x` puts the group across the
  frame (0.5 centre); `headAt` how far down the heads sit (0.42).
- `move`: `push` (default, eases in from 1.22× the distance), `pull`, `arc` (±0.2 rad around, `dir` ±1), `drift`, `hold`.
- The camera backs off until every head and hat fits at both ends of the move. The ease is `beat`: settled for
  `move_at` s (0.45), one eased move of `move_dur` s (0.5-0.9) to 85 %, then a slow drift to the end. `"ease": "beat"`
  also works on hand-keyed cameras.
- Any other camera key (`shake`, `smooth`, `fov`) still applies.
- One person in a `close`/`medium` shot sits on a third (x 0.38 / 0.62, alternating sides shot to shot) unless `x` is set.
- `roll`: degrees of camera tilt (Dutch angle, 5-12 for unease or comedy). `foreground`: a prop spec (`{"type":
  "cash_bag"}`) placed a third of the way from the camera to the subject, low and to one side (`side` ±1, `depth`).

Special kinds (they replace the head fitting):
```json
{"frame": {"size": "detail", "prop": "ms", "angle": "high", "yaw": 0.5}}       // close on a thing: "prop" (its id), "on": [x,y,z] + "r", or "hand": "g1"
{"frame": {"kind": "pov", "from": "worker2", "at": "worker1"}}                 // through worker2's eyes ("at": cast id, prop id or "on")
{"frame": {"kind": "ots", "from": "worker2", "at": "worker1", "side": 1}}      // over worker2's shoulder; worker2 is drawn from behind
```
`detail` fills about half the frame with the thing (`fill`), default angle `high` (looking down at hands and tables).
`pov` widens the lens until the face fits. `ots` keeps the foreground head on one third. Board sizes show as
`detail`, `pov`, `ots`; the framing check does not flag the cropped people in them.

## One continuous move (`camera.path`) and following (`camera.follow`)
```json
"camera": {"path": [{"u": 0, "frame": {"who": ["mia"], "size": "close", "yaw": 0.45, "angle": "low"}},
                    {"u": 0.45, "frame": {"who": ["mia"], "size": "full"}},
                    {"u": 1, "pos": [1, 2, 3], "look": [0, 1.5, 0], "fov": 50}],
           "size": "medium", "follow": "car"}
```
`u` is the share of the shot (it survives a change of voice). A key is either a `frame` (any framing above, including
`detail` on a prop) or `pos` / `look` / `fov`. The camera flows through the keys; repeat a key to hold. `size` is what
the variety check counts. `follow` adds the movement of a prop with `keys` to the whole move.

## Light per shot
`"sun": "behind"` (on a shot or a world) puts the sun beyond the subject as seen from the shot's first camera pose,
0.6 rad right of the view line and 0.55 rad high: shadows run toward the lens, figures get a rim. `"sun": "front"`
lights signs, boards and smoke from behind the camera. `{"mode": "behind", "az": 0.3, "el": 0.4}` for custom angles.
Measured grades: `"grade": {"preset": "day"}` (exterior, punchy), `"interior"`, `"night_lit"` (readable night; chosen
automatically for `night` / `night_lit` skies and worlds with `"night": true` unless a preset is given).

## Checks
`build.py --board` writes `stills/board.jpg` (a frame from the middle of each shot, red border = a problem, dashed
lines = the caption band) and `stills/board_checks.txt`, one line per problem: `shot K t 26.20 g3 in-band`.
Problems: `head-cut` (a head cut by the frame edge), `in-band` (a face in the caption band 64-77 %), `no-person`,
`hidden` (something solid between the lens and a face), `body-hidden` (the chest is covered, e.g. boxes or a chair in front:
the viewer cannot see what the actor is doing), `tiny` (largest head under 6 % of the frame, not a `wide`
shot). `scripts/checks.py` adds the camera: `spike` (an isolated jolt), `whip` (faster than ~80°/s outside a planned
`shake`), `still` (stopped dead for 1.5 s) → `build/checks.json`. A full render runs both.
Pace and variety (from `build/board.json`, the size each shot is seen at): (with `"style": "story"`: first shot up to 4.5 s, 20-34 cuts a minute, shots up to 8 s, `words-a-minute` outside 185-220)
`slow-open` (shot 1 over 1.2 s or fewer than
2 cuts in the first 5 s), `even` (cut lengths vary under 35 %), `long` (a shot over 5 s, unless the camera flies 6 m+, then up to 8 s), `no-tight` (4 shots in a
row without close/detail/pov/ots), `no-detail`, `no-wide`, `repeat` (3 shots in a row with the same world, size and angle).
Set and light (board): `sparse` (under 5 objects in view, 3 in a close-up; detail and pov shots are exempt; walls,
floors and people do not count), `dark` (mean brightness under 0.2: use `night_lit` and lamps), `flat` (no contrast).
Design (from `spec.json`): `lookalike` (two roles with the same hat, outfit, build, facial hair and glasses, and close
colours or the same hair), `no-signature` (a named role without a `signature`), `wall-text` (more than 2 different
`board` / `banner` texts: put words on a TV, phone, newspaper, document or counter instead).

## Camera tips

- Character close-up: camera 3.5-5 m from the actor, y 1.0-1.4, look at y ≈ 2 (face). Actors are 2.6 m tall.
- Two characters: put them ~1.5 m apart, both 4-6 m from the camera, at slightly different depths.
- Establishing: y 30-60, look at the action spot; move `to` lower/closer for a crane-down.
- Vertical frames are narrow; anything more than ~14° left/right of the look direction is off screen at fov 50.
- A prop between camera and actor hides the actor — check stills.
- Camera paths are Gaussian-smoothed (like animation-engine's `Shot(sd=.145)`): starts, stops and the joins between
  `from`/`to`/`continue` never jerk. Width in seconds: `"camera": {"smooth": 0.2}` per shot or `quality.smooth`
  for the video; `0` turns it off (orbit moves are not smoothed).
- Ink outlines on 3D props (inverted hull, matches the characters' ink style): `"quality": {"outlines": true,
  "outlineWidth": 0.04}` (metres) or `"outline": true` on one prop. Transparent/alpha-cut models are skipped.
- Shadows are graded cool violet and never pure black (post grade). Every render also writes `sheet.jpg`
  (one frame per second) beside the video for review.

## Set library (ready-made worlds)

`python scripts/setlib.py` lists every set a world's `"theme"` can use beside the built-in themes: `lib_bridge`,
`lib_temple`, `lib_village`, `lib_mountains`, plus sets the user saved from earlier videos (dashboard, Board tab).
Use a library set when it fits the story; write a custom set only when none does. Their code is in `engine/library/`
(`common.js` has ground, skyline, trees, rocks, houses, water; `painters.js` has painted wood, stone, grass, roof
tiles, marble) and a custom set may import nothing from there: copy what it needs.

Check every new set on the board, in the vertical frame:
- nothing tall within about 4 m of the action (a post across a face, a huge blurred object in front);
- the frame is only about half as wide as it is tall: put landmarks behind the actor, not far to the side;
- signs and carved words face the camera, are not mirrored and are not cut off by the frame edge;
- no shot with an empty flat background: there is something at the middle distance and on the horizon;
- anything below ground level (under a bridge, a pit): lift the whole set up instead, the camera cannot go below y 0.

## Custom worlds and props (custom.js)

Put `custom.js` in the project folder; it runs before the worlds are built:

```js
export default function ({ THREE, THEMES, PROPS, registerProp, ACTIONS, POSES, EXPR }) {
  // new action: (rig, secondsIntoAction, params) -> rig ; see engine/src/chars/rig.js
  ACTIONS.salute_wave = (s, t) => { s.armR = [2.2, 2.9 + 0.3 * Math.sin(t * 10)]; return s; };
  // new prop from primitives
  registerProp('rocket', (o = {}) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 8, 24), new THREE.MeshStandardMaterial({ color: o.color || '#e9e9ef' }));
    body.position.y = 4; body.castShadow = true; g.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(1, 2.5, 24), new THREE.MeshStandardMaterial({ color: '#c8303c' }));
    nose.position.y = 9.25; nose.castShadow = true; g.add(nose);
    return g;
  });
  // new theme: reuse another and add to it
  THEMES.launchpad = (scene, o) => {
    const base = THEMES.desert(scene, { ...o, egypt: false, river: false });
    const r = PROPS.rocket(); r.position.set(0, 0, -20); scene.add(r);
    return { anchors: { ...base.anchors, pad: [0, 0, -20] } };
  };
}
```

Theme functions get `(scene, worldOptions)` and return `{ anchors, update(t) }`. Use `PROPS.*` for set dressing,
deterministic randomness (`seed`) and keep the action area around the origin clear.

## World options shared by all outdoor themes
`theme`, `sky`, `seed` (changes the random layout), `exposure`, `grade` {preset…}, `fx` [...], `props` [...],
`hdri` (name or false), `ibl` (0-1.5 environment light), `charLight` / `charFlat` (how lit vs flat characters look),
`models: false` (no downloaded scenery models), `useModels: ["name"]`, `real: false` (painted ground and walls
instead of the photo surfaces), `sun: "behind"|"front"`.

## Experimental: path tracing
`"quality": {"pathtrace": {"samples": 256, "bounces": 4, "tiles": 2, "denoise": true, "sigma": 4, "threshold": 0.12}}`.
Every frame is path traced (three-gpu-pathtracer) then denoised and graded. Only practical on a real GPU and for short
hero shots: render one shot with `build.py … --skip-voice --shot C` using a copy of the spec with `pathtrace` set.

## Transitions (smooth, linked cuts)
Around every cut both shots are rendered at the same moment and blended; the outgoing camera keeps moving past its cut
and the incoming shot already runs, so motion flows through the transition. Set it on the shot it leads INTO, or for
the whole video with top-level `"transition"`.

| type | what it looks like | good for | default length |
|---|---|---|---|
| auto | picks one of the below from the two cameras and worlds | default | – |
| cut | hard cut | punchlines, shocks | 0 |
| dissolve | soft cross-fade | new place or time, calm beats | 0.5 s |
| dip | fade through a colour (`color`, default black) | "years later", endings | 0.6 s |
| flash | fade through white | explosions, revelations, memories | 0.3 s |
| whip | fast blurred pan in `dir` | energy, "meanwhile", same scene new angle | 0.32 s |
| push | the new shot slides the old one out (`dir`) | lists, comparisons, next step | 0.42 s |
| zoom | rush into the old frame, land on the new | wide → close-up, "look closer" | 0.36 s |
| luma | bright areas of the new shot appear first | dreamy, sunrise, heaven | 0.6 s |
| wipe | soft diagonal wipe (`dir`) | before/after | 0.5 s |
| blur | old shot defocuses, new one racks into focus | close-up → wide, thinking, flashbacks | 0.5 s |

`{"type": "whip", "dur": 0.3, "dir": [-1, 0]}` — `dir` is the direction the picture moves on screen ([-1,0] = to the
left, i.e. the camera pans right). Lengths are capped at 60 % of either shot.

Linking tips: end a shot with the camera moving the way the next shot continues (auto whip follows it); use
`"from": "continue"` for a second shot in the same place (camera never jumps, only the action changes); keep the
speaker at the same screen position across a cut; match action across the cut (a fall starts in one shot and lands in
the next); use the same transition type for the same kind of jump through the video (all time jumps = dip).
