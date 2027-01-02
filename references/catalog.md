# Catalog

## Skies (`worlds.*.sky`)
golden (warm low sun, purple shadows – default) · noon · dusk · dawn · night (stars) · **night_lit** (readable night: bright moon, cool rim light from behind, picks the `night_lit` grade by itself; use it for every night street) · overcast · storm · heaven (golden glow) · desert.
At night put `lamp` {on: true} props near the action: each throws a warm pool of light on the ground (`power`, `pool` radius).
Interiors have their own lights.

Vivid pair (used by `lib_suburb` and `lib_cartoon_street` unless the world sets `sky`): **clear_day** (deep saturated
blue sky) · **blue_hour** (bright blue evening, warm rim; windows and lamps stand out).

## Bright outdoor sets (the look of the two reference Shorts)
| theme | options | anchors |
|---|---|---|
| `lib_suburb` | `night`, `mood` horror, `snow`, `lights` (string lights, on at night), `color` (the house), `car` false or "#hex" | lawn, path, porch, wall, driveway, car, gate, mailbox |
| `lib_cartoon_street` | `night` (lit windows and lamps), `mood` horror, `traffic` false | pavement, kerb, road, bus_stop, shop, near_end |
| `lib_home` | `room` living / kitchen / bedroom, `christmas` (living only), `night`, `mood` horror, `color` (wall), `pet` "dog" or "cat", `boxes` | floor, rug, sofa, left, right, door |

They bring their own sky and grade (`vivid`, `vivid_night`). Prefer them for daylight and cosy-evening comedy and
true stories; horror keeps the In City sets.

## Night castle (Try to Best: `lib_castle_night`, `engine/library/castle_night.js`)
Use `"theme": "lib_castle_night"` with `"sky": "night_lit"`. Options: `seed`, `moonX`, `moonY`, `lantern` (colour). Two tiers seen from the side
(camera at +z): the **lane** at y 0, z about 0 to 1.5 for the LEADER and the team, and the **rampart** at y 4.95, z -3.4 for the BOSS (stand him at a
gap between merlons, x = 0.3 + 2.6 n). Anchors: lane, lane_start, lane_end, rampart, rampart_edge, wall, moon, torch. The wall face is at z -2.
Props added with it (all with shot-local times; `rot: -90` turns a prop to face the camera, e.g. a door set into the wall at z -1.55):
| prop | options | what it does |
|---|---|---|
| `boulder` | `r`, `dx`, `t0`, `dur`, `drop`, `height`, `hideAfter` | a stone that rolls `dx` m along +x from t0 (or falls from `height` with `drop`) |
| `plank` | `len`, `width`, `t0`, `dur`, `mode` bridge\|drop, `up`, `height` | a board swinging down flat from a ledge (bridge) or dropped from above (drop) |
| `stone_block` | `w`, `h`, `d`, `t0`, `fall`, `push:[t,dx,dur]` | a stone block that drops in with a bounce and slides `dx` m when pushed |
| `haze` | `at`, `w`, `d`, `n`, `color`, `opacity` | soft warm mist (drifting sprites) over an area; keep opacity 0.05-0.08 so it does not wash out the frame |
| `portcullis` | `w`, `h`, `t0`, `dur`, `raise` | iron grille in a stone arch that lowers with a slam (or raises) |
| `fire_pit` | `r`, `size`, `t0`, `dur` | stone ring with flames and warm light; with `t0` the flames burst up then |
| `glow_door` | `w`, `h`, `t0`, `color` | stone doorway full of white-gold light; at `t0` it flares |
| `war_drum` | `r`, `len`, `t0`, `every`, `n`, `beat[]` | red taiko that jumps and flashes a ring on every beat |
| `nametag` | `text`, `color`, `size`, `height` | a word above a head (BOSS / LEADER), always facing the camera; key its `at` to follow a walker |
Characters are the default white stick figures (`"color": "#f6f6fa"` in the cast); the leader gets a yellow `scarf` signature, the boss a purple one.
Example: `examples/try-to-best-demo/`.

## Imported model packs (`scripts/import_pack.py`, files stay out of git)
- `ic_*`: ithappy Cartoon City Free (cars `ic_car_06/13/16/19`, `ic_van`, `ic_futuristic_car_1`; towers
  `ic_eco_building_*`; traffic lights, bins, bus stop, fountain, billboards, roads). Free in videos; never share the files.
- `ks_*`: Kenney City Kit Suburban (CC0), used for `lib_suburb`'s neighbour houses when imported.

`scripts/import_blend.py` (packs in `model/cgtrader/<pack>/`, CGTrader Royalty Free, no AI; needs `bpy` 5.0 in its
own venv: `<venv>/python -I scripts/import_blend.py`):
- `fu_*` 44 pieces of furniture (beds, sofas, chairs, tables, wardrobes, kitchen units, bathroom)
- `xm_*` 29 Christmas pieces (fireplace, tree, gift boxes, armchair, wreath, train)
- `lr_*` 19 cosy living-room props (sofas, TV, cabinet, lamps, plants, pictures)
- `bx_boxes_01..10` cardboard boxes, `pet_cartoonanimal_dog` / `_cat`
- `cs_prop_*` 30 construction-site props (cone, barricade, barrier, ladder, dumpster, generator, pallets)
- `car_sedan_01..22`, `car_truck_01..05`, `car_tractor_01..03` from the low-poly car pack (`model/*.blend`); `color`
  repaints the body. The pack's palette image is missing, so the importer gives each part a flat material.
Use any of them with `{"type": "model", "src": "<id>", "at": [x, 0, z], "rot": r}`. Keep wide or full shots level
in `lib_home` (a high angle fills the frame with floor).
- Use: `{"type": "car", "model": "ic_car_13", "color": "#2f8fe0"}` or `{"type": "model", "src": "ic_fountain_03"}`
  (`"night": true` lights a tower's windows; `"length"` in metres resizes). Characters are about 2.5 m tall.

## Themes and anchors
| theme | anchors (use as "@name") |
|---|---|
| urban | street, sidewalk (y 0.25), crossing, corner, rooftop |
| countryside | road, crossroads, farm, field, hedgerow, hill |
| ancient | plaza, temple, temple_steps, colonnade, statue, harbor |
| medieval | square, well, market, castle_gate, castle_wall, keep |
| desert | obelisks, village, river, pyramids, dunes |
| olympus | throne, temple, edge, plaza |
| sea | deck, horizon |
| trenches | trench, parapet (y 1.4), no_mans_land, enemy_trench, behind_lines — the trench runs along x at z=0 (walls at z ±1.7); the enemy line at z=`gap` |
| forest / snow | clearing, edge, river, path (snow adds cabins: cabin) |
| jungle | clearing, river, trail |
| beach | shore, palms, huts, sea (the sea starts at z=24) |
| east_asia | courtyard, temple (pagoda), gate (torii), village |
| frontier | main_street (road along z), saloon, sheriff, edge_of_town |
| interior (office: green walls, venetian blinds with sun slicing through, red office chair) | chair, desk, behind_desk, window, door |
| interior (bank) {name, signBg, wall}: teller counter with glass screens, queue rope, clock, name sign; the middle window (x 0, counter top y 1.16, z −1.95) is kept clear for detail shots of notes and papers | teller, counter, customer, queue, door, hall |
| interior (vault) {doorOpen}: round steel door, shelves of cash, deposit boxes, trolleys | door, shelves_left, shelves_right, center, trolley, exit |
| interior (counting) {label, from, to, dur}: tables of cash, a running LED total on the wall | table1, table2, wall_total, shelves, door |
| interior (police) {caseName, night, siren}: desks, an evidence board with red string, cabinets | desk, desk2, board, cabinets, door, window |
| interior (newsroom) {name, accent, headline[], ticker}: anchor desk and a wall of news TVs | anchor, desk, tvwall, studio_floor, cameras |
| interior (home) {tvText[], ticker, paper, night, sofa}: sofa, TV, coffee table, kitchen | sofa, tv, coffee_table, kitchen, fridge, window |
| interior (throne) | throne, hall, entrance |
| interior (bunker) | map_table, beside_table, wall |
| interior (tavern) | bar, tables, fireplace |
| interior (lab) | bench, window |
| interior (classroom) | blackboard, desks |
| interior (cell) | cell, bars |

Countryside keeps a clear radius around the origin (`clear`, default 30). Hedgerows run along x/z = ±18, ±54 …
Urban roads are at x/z = 0, ±40, ±80; blocks between them; cars drive unless `traffic: false`.
Urban street life (on by default unless noted): window interiors (rooms with curtains/blinds behind the glass),
fire escapes, grime streaks, hydrants, bins, benches, bollards, news boxes, street signs, manholes, power poles with
sagging wires (`wires:false`), `streetProps:false` to remove props; `parked:true` parked cars along both kerbs
(`parkedGap` 0-1), `pedestrians: 8` background people walking the sidewalks, `wet:true` puddles.
`clear: [[x0,z0,x1,z1]]` keeps an area free of street props for your actors.
Anchors can be written `"@sidewalk"` or just `"sidewalk"`, with an offset `"@sidewalk:1,0,2"`.

## Props (`type` + options)
- **detailed things** (use these, never boxes): `roses` {at_t, dead}, `watering_can` {color}, `bicycle` {color},
  `pot_plant` {color}, `sedan` {color, seat, driver, driverActions, driverHeight 1.9, steer}
  (glossy car, open windows, full cabin, front +x, wheels spin with `keys`), `worktop` {color} (kitchen island, top at
  y 1.01), `sandwich` {trim: t} (crusts fall away from t), `lunchbox` {color, from}, `mug` {color, float}, `phone`
  {charge, cable}, `blanket_chair` {t0}
- **downloaded models** `{"type": "model", "src": …, "scale"}` (Poly Haven, CC0): `painted_wooden_chair_02`,
  `dining_chair_02`, `GreenChair_01`, `round_wooden_table_01`, `side_table_01` (top at 0.83 x scale/1.5),
  `hamburger_buns`, `croissant`, `food_apple_01`, `carrot_cake`, `wooden_bowl_02`, `wall_clock`, `classic_laptop`,
  `potted_plant_04`. More: `get_assets.ph_model(id)`, then add it to `manifest.json` with `"scale": 1.5`.
- vehicles: `car` {color, taxi, tint, driver…} (sedan with see-through windows), `taxi`, `tank` {color, inflatable}, `truck` {color, canvas}, `jeep`, `ship` {length, oars, sail, color}
- war: `sandbags` {length}, `barbedwire` {length}, `crater` {size}, `ruin`, `cannon`, `tent` {color}, `crate` {size, color}, `barrel`
- buildings: `house` {w, d, h, style: brick|brick2|cream|beige|teal|tower|grey|stone|plaster|mud|marble, roof: gable|tile|thatch|flat|cone, roofColor, timber, door}, `tower` {h, r, roof}, `wall` {length, h, gate}, `temple` {cols, depthCols, height, color, roof}, `column` {height, broken}, `pyramid` {size}, `obelisk` {height}
- nature: `tree` {size, colors[]}, `pine`, `fir` {size, snow}, `cypress`, `palm` {height}, `jungle_tree`, `bamboo`, `bush`, `fern`, `log` {length}, `stump`, `cactus` {h}, `rock` {size, color}, `hedge` {length}, `haystack`, `cloud` {size}
- regional buildings: `pagoda` {tiers, wall, roof}, `torii`, `asian_house`, `paper_lantern` {color, on}, `cabin` {snow}, `saloon` {text, color}, `water_tower`, `wagon`, `hut`, `boat`, `trench` {length}
- street: `hydrant`, `trash_can`, `bench`, `bollard`, `news_box`, `street_sign` {text, text2}, `power_pole`, `manhole`, `puddle`, `awning_sign`
- sport: `ball` {size, color} (animate with `keys`)
- village: `well`, `stall` {color}, `fence` {length}, `campfire`, `torch`, `banner` {h, color, accent}, `flag` {h, colors[]}
- signs: `sign` {text:["LINE1","LINE2"], w, h, bg, fg, border}, `board` {text, w, h, bg, fg} (flat panel, faces +x)
- furniture: `table` {w, d, map}, `chair`, `office_chair` {color}, `desk`, `desk_lamp`, `mug`, `papers`, `cabinet`, `pot_plant`, `throne` {color}, `bookshelf`, `lamp` {h, on}
- street: `traffic_light` {on: red|yellow|green}, `news_van` {text}, `bicycle` {color}
- statues: `statue` {gold}
- money and goods (people act with them): `trolley` {length, width, height, load 0..1, cash} (wire cash cage on castors, handle at −x), `money_stack` {count, color[]} (bundles of plain coloured notes with paper bands), `cash_bag` {size, label "£", color}, `box` {size, tall, label}. Give a prop an `"id"` to frame it with `camera.frame.prop`.

- **text on things** (put words here, not on wall boards; all face +x, `rot` to turn them, `flat: true` lays them face up on a table):
  `tv` {text, sub, ticker (scrolls), label, bg, accent, wall, height, size}; `phone_screen` {app: chat|bank|news|call, lines[], title, value, time, size} (4x real size, made for detail shots);
  `newspaper` {name, text[], sub, size}; `counter` {from, to, t0, dur, prefix "£", suffix, decimals, label, color, wall, height} (an LED number that runs);
  `receipt` {title, lines: [["item", "£2"]], total}; `banknote` {value, color, cur, label, serial} (always a plain generic design, never a real note);
  `document` {title, lines[], stamp "VOID", stampColor, wall, height}

## Characters (`cast` looks)
`{ skin, hair, hairColor, facial, facialColor, hat, outfit, color, accent, sleeve, cape, item, itemText, glasses, lashes, blush, thickBrows, shoe, legColor }`
- hair (moves with the body — sways when they turn, jump or run): short, messy, spiky, curly, afro, bob, long, ponytail, bun, sidetufts (balding), mohawk, stubble, bald, none
- facial: mustache, beard, longbeard · glasses: true · lashes: true (feminine eyes)
- hat: flatcap, delivery_cap, beanie, police, helmet_ww2, helmet_ww2_grey, officer_cap, beret, crown, laurel, roman_helmet, greek_helmet, viking, knight, top_hat, cowboy, pharaoh, wizard, hardhat, chef, turban, hood, tricorne, bowler, cap, straw, samurai, halo
- outfit: shirt, suit, jacket (pockets, buttons), blouse (with lanyard; `lanyard:false`), delivery, mime (stripes + braces), police_vest, uniform_ww2, uniform_grey, toga, chiton, armor, tunic, peasant, robe, king_robe, dress, labcoat, overalls, kimono, sailor, hoodie
- item (in the right hand): mic (itemText = logo on the cube, e.g. "CH 6"), phone, coffee, cup, clipboard, newspaper, wrench, hammer, shovel, broom, camera, spear, sword, torch, scroll, sign (itemText "LINE\nLINE"), shield, flag, binoculars, pump, staff, trident, lightning, book, gun, money
- expr: neutral, bored, happy, proud, laugh, excited, smug, sly, wink, thinking, scared, shocked, worried, nervous, annoyed, angry, furious, shouting, sad, crying, confused, determined, sleepy, evil, disgusted, love, dead
  (eyes have whites, pupils with a highlight, eyelids that droop or slant; brows and mouth shapes come with each expression)
- pose (resting arms an action starts from): stand, point, point_side, point_down, hips, crossed, shrug, raise, lift, hold, wave, salute, binoculars, facepalm, think, fist, push, clap, belly, cover, behind_head, mic, sit
- build (silhouette): normal, thin, wide, short, tall. No two roles share hat + outfit + build + colour.
- signature (one mark the viewer remembers all video; `signatureColor`): on the body scarf, bowtie, badge, medal; on the head eyepatch, bandage, scar, earring, gold_tooth.
  Every named role gets one (the `design` check flags `no-signature`).
- emote (above the head): "!", "?", "!?", sweat, anger, heart, zzz, sparkle, shock, music, idea

**Richer art (chibi):** `"art": "v2"` redraws eyes (`eyeColor`), brows, ears, hands; hair `bun short messy long curly
tousled`, hats `cap_back cap`, outfits `dress shirt hoodie jacket suit`; anything else keeps the older drawing.
`"motion": "natural"` adds overshoot, varied gestures and a grip on held items.
Statement looks (3d and chibi v2): hair `nova` (swept mane, `streakColor` streak), `flame` (tall spikes, `streakColor` tips), `waves`
(very long, fading to `streakColor`, star clip); hats `goggles`, `headphones` (`hatColor`, `lensColor`); outfits `coat`
(long, `accent` trim), `bomber` (fur collar); signatures `longscarf`, `hourglass`; `eyeColor2` for a second eye colour.

**Character style:** top-level `"characters": "3d"` (with `"art": "v2"`, `"motion": "natural"`) makes every person a solid 3D
figure with a big head and short body: they turn, walk in profile, sit in cars and can be filmed from any side. Cast blocks,
actions and expressions are the same as for the painted cards. `facing` (degrees, 0 = toward +z) fixes which way a figure
looks; `inner` colours the top under an open jacket. **Painted cards:** `"characters": "chibi"` draws every person with a big head, a short sturdy body,
round hands, trousers and sneakers (same poses and actions). Extra looks made for it: `hair: "tousled"`,
`hat: "cap_back"` (backwards snapback), `shoe` and `legColor` colours.

**In City apartment set** `lib_apartment_hall` options: `mood` night | horror | lobby, `flicker` 0-1, `window`, `lift`,
`floor`, `numbers`, `exposure`, `decor` false (no pack dressing). Props from the same file: `lift`, `povdoors` {open, openFor, floor} (seen from inside
the lift), `metro`, `departures`.

## Actions (`actions[].do`) — every visible character should be doing one
| group | actions |
|---|---|
| move (with `to` + `dur`) | walk, run, march, sneak, carry, mimic (exaggerated copy-walk) — real gait: the feet stay planted and the step length matches the distance covered; crossing the frame sideways shows a profile walk (knees forward, arms swinging, head turned), walking toward/away from the camera shows a front walk. Options: `stride` (metres per step), `turn` (look back while walking); actor `gait: "side"|"front"` forces one view |
| body | jump {height, air}, hop, fall {dir}, faint, bow, dance, sleep, lean |
| hands & tools (hands reach the tool with IK) | drive {steer, speed} (steering wheel), pedal (bicycle), wrench {bx, by}, hammer, dig (shovel), sweep (broom), drink (cup/coffee to mouth), phone (to the ear, talking), mic {side} (holds a microphone out to someone), write (clipboard/desk), read (newspaper), type, row, pull (rope), pump |
| arms | wave, point {side}, lift, strain, push, throw, clap, cheer, fist_shake, salute, facepalm, think, shrug, hold, stop_sign, binoculars |
| seated | sit, sit_back {side, lean} (leaning back, feet up on the desk, hands behind head) |
| talk / head | talk (mouth follows the voice + gestures), shout (fist up, yelling, head turned), nod, headshake, look_around |
| emotion | laugh, tremble, idle (breathing + blinking, default) |
| acting with things (each draws its own hand-held prop) | push_cart (walks with `to`, hands on a handle: pair with a `trolley` keyed along the same path), count_money {cycle, n, color} (flicks notes off a stack), load {what: box\|bag\|cash, cycle, dir} (bends to the pile, lifts forward), hand_over {what: envelope\|cash\|bag, side ±1, label} (arm out to someone), hold_up {text, bg, fg, w, h, what} (a sign or a stack above the head) |
| two people | look_at {who: "g2"} or {at: [x,y,z]} or {side ±1} (head and eyes turn to them), react {who, react: shocked\|laugh\|angry…, emote} (recoils from them, face and emote on) |

Actions suggest a matching face (laugh → laugh, shout → shouting, tremble → scared, sit_back → bored…) unless the entry sets `expr`.
Actor options: `turn` (-1..1, 3/4 head turn), `facing` (degrees: a fixed cardboard-cut-out direction instead of always facing the camera), `flip`, `scale`, `height`.

## Real-world assets (engine/assets, filled by scripts/get_assets.py)
- **Photo surfaces (on by default):** asphalt, paving (sidewalks), wood (floors), stonefloor (floor tiles), wall
  (painted plaster, tinted with the wall colour), grass, sand, mud, dirt, cobble, snow, marble — Poly Haven CC0 photos
  with normal and roughness maps, used wherever a theme lays that ground (`manifest.json` → `surfaces`). A world opts
  out with `"real": false`.
- `"model": "sportscar"` on a `car` prop (or `{"type": "model", "src": "sportscar"}`) uses a real GLB car with clear-coat paint in any `color`; `driver` works with it.
- Worlds use a real HDR sky for lighting and reflections automatically (golden → sunset HDRI, noon → city day…); set `"hdri": "<name>"` or `false`. `"hdriBackground": true` shows the photo sky.
- Brick buildings use a real brick photo recoloured to each building's colour.
- Urban traffic can mix real models: world `"carModels": ["sportscar"], "modelShare": 0.4`.
- **Model packs** (`get_assets.py --polyhaven`, CC0): every manifest model with `"kind": "<prop name>"` and `"themes": [...]`
  replaces that procedural prop in worlds of those themes (e.g. kind `fir` → real fir trees in `forest`/`snow`), up to
  `max` copies per scene, then procedural ones fill in. A world can opt out with `"models": false` or opt in to extra
  models with `"useModels": ["name"]`. Any prop in a shot (`{"type": "barrel"}`) also uses a real barrel if one exists;
  `"procedural": true` forces the built-in version.
- **Sketchfab**: `python scripts/sketchfab.py search "old tram" --license cc0,by` → `get <uid> --name tram --kind ... --themes urban --height 3.2`
  (or `--car --front +z --length 4.2` for cars). NonCommercial/NoDerivs licences are refused. CC-BY credit lines are
  appended to `engine/assets/CREDITS.txt` — paste them into the video description.
- Add your own: put `.glb` files in `engine/assets/models/` and list them in `engine/assets/manifest.json` → `models` with `src`, `front` (+x/-x/+z/-z), `length` (m), mesh names for `paint` / `glass` / `trim`, and `seat` [x,y,z] for a driver. A project can also use `"/project/assets/file.glb"` directly. Good free sources: Poly Haven (CC0), Sketchfab models marked CC0 or CC-BY (credit the author), Kenney / Quaternius (CC0, stylised); paid packs give the most realistic cities. Keep each model's credit for the video description.

## Drivers
Any vehicle prop can carry a seated character: `{"type": "car", "driver": "castName", "driverExpr": "evil", "driverActions": [{"t": 0, "do": "drive", "steer": 0.3}], "driverTalk": true}`.
The glass is see-through and the driver animates with the car's `keys`.

Era presets (start here):
- WW2 US soldier `{hat: helmet_ww2, outfit: uniform_ww2}`; enemy officer `{hat: officer_cap, accent: "#5c6266", outfit: uniform_grey}`
- Roman senator `{hat: laurel, outfit: toga, hair: short}`; legionary `{hat: roman_helmet, outfit: armor, item: spear}`
- Greek philosopher `{outfit: chiton, facial: longbeard, hair: short, hairColor: "#9a9a9a", item: scroll}`
- Knight `{hat: knight, outfit: armor, cape: "#9c1f2e", item: sword}`; king `{hat: crown, outfit: king_robe, facial: beard}`; peasant `{hat: straw, outfit: peasant}`
- Pharaoh `{hat: pharaoh, outfit: robe, color: "#f4efe4", accent: "#e0b44c"}`
- Zeus `{hair: long, hairColor: "#e8e8e8", facial: longbeard, outfit: chiton, item: lightning}`
- Viking `{hat: viking, outfit: tunic, facial: beard, item: shield}`; pirate `{hat: tricorne, outfit: sailor, item: sword}`
- Scientist `{hair: messy, outfit: labcoat}`; CEO `{hair: short, outfit: suit}`; police `{hat: police, outfit: police_vest}`

## Effects (`fx`)
- `smoke` {at, size, color, start, end} · `fire` {at, size} · `explosion` {at, time, size} · `dust` {at, time, size, color}
- `debris` {at, time, colors[], count} · `weather` {kind: rain|snow|embers|sparkle|ash, at, radius} · `lightning` {at:[x,z], time}
- `glow` {at, color, intensity, size, start, end}
- `sunbeams` {at, count, length, width, spread, opacity} (god rays along the sun direction, through haze)
- `birds` {at, count, dir:[x,z], speed} (a flock crossing the sky) · weather kinds also: dust, pollen, leaves

## Film look (`quality` for the whole video; `grade` also per world or per shot)
- `grade: {preset, saturation, vignette, grain, bloom, fringe, ao, aoIntensity}` — presets: film (default), teal_orange,
  warm, vintage, night, bleach (snow, cold), war (desaturated, dirty), fantasy (lifted purples).
  Measured presets (from the 3D-cutout kit's lighting notes): `day` (exterior: contrast 1.22, sat 1.12, bloom 0.42),
  `interior` (soft: contrast 1.06), `night_lit` (cool lift, readable faces), `vivid` / `vivid_night` (saturated, no warm
wash: blue stays blue, green stays green).
- Depth of field is automatic on close-ups (the subject stays sharp, the background melts). Per shot:
  `"dof": {"focus": 4.5, "aperture": 1}` or `"dof": false`.
- `quality.motionBlur: 4` (sub-frames per frame; 1 = off), `quality.shutter: 0.5`. Use 3-5 for fast action shots
  (`"motionBlur": 4` on a single shot works too). Render time grows with it.
- Characters are lit by the scene (shadows from trees/buildings fall on them). Per world: `charLight` (0-1.5,
  how much scene light shades them) and `exposure`.
- `quality.pathtrace: {samples: 256, bounces: 4, tiles: 2, denoise: true}` — experimental path tracing
  (three-gpu-pathtracer): true soft shadows, colour bleeding, glossy reflections. GPU only; 10-100× slower;
  particles are drawn on top; use it for a few hero shots (`--shot C`) rather than whole videos.
Explosions add a boom, lightning a thunder, dust a thud, debris a crash automatically.

## Sound effects (`sfx`)
whoosh, swoosh_up, boom, thunder, crash, shing, clang, ding, bell, horn, click, pop, womp (fail), hiss, gunshot, splash,
crowd, heartbeat, thud, drumroll, tick, clap (two claps), magic (shimmer), crunch (bite), scribble (crayon on paper), knock (two door knocks), scrape (chair on floor).
Ambient (give `d`, the length; without it a default length plays): rain, birds, fridge, breath, drone, buzz, creak, heartbeat.

## Music (choose it for the story: score made in code, licence-safe)

| mood | sounds like | use for |
|---|---|---|
| `documentary` | low strings, soft frame drum | neutral history, setup |
| `curious` | light plucked arpeggio | "here's the thing", explaining a trick |
| `mystic` | slow pad and bells | legends, mysteries, ancient places |
| `tense` | fast pulse, dark pad | danger, hostages, chases, a countdown |
| `heist` | sneaky walking bass, off-beat stabs | robberies, cons, smuggling, secret plans |
| `epic` | big drums, strings | battles, huge scale |
| `triumphant` | major chords, big drums | the hero wins, the plan works |
| `playful` | bouncy major plucks | the funny reveal, the comic ending |
| `sad` | slow strings, a few bells, no drums | loss, a tragic turn (keep it short) |

Change the mood where the story changes: `"music": {"cues": [{"at": "A", "mood": "heist"}, {"at": "D", "mood":
"tense"}, {"at": "M", "mood": "playful", "drop": true}]}`. `"drop": true` stops the music for 0.6 s just before that
shot and brings it back on the word: use it once, before the reveal or the punchline. 2-5 cues per video; a cue on a
shot shorter than 3 s is wasted. `"duck_db"` (default 17) sets how far under the voice it sits. `"mood": "none"` for
no music; `{"file": "music/x.mp3"}` for a royalty-free file the user owns.
