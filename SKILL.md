---
name: shorts-studio
description: Make animated story Shorts; the default series is "If One Day" / "Nếu một ngày" (the user gives one title, the skill invents a 2-3 minute "what would you do?" story); "In City" (2-3 minute strange stories about one city) and 60-70 s true-story Shorts still work. "Ricks Clips" style with one engine (three.js in headless Chrome, spec.json). The house standard is "The Robbery That Became Scrap Paper" (examples/robbery-standard) - ink-outlined cartoon characters with expressive faces, varied hair, hats, outfits and facial hair, a real action on every line (run, carry, cheer, hammer, phone...), acting in full 3D worlds (city streets, offices, vaults, history eras) with real photo surfaces, HDR skies and real CC0 models. Auto-framed cameras (close/medium/full/wide, eye/low/high/top) that land settled and keep moving, a per-shot framing board and a measured camera check. Chatterbox narration (MIT, offline, monetisation-safe), word-timed captions, generated background music and an animated Subscribe badge in the corner over the last seconds. Use for /makevideo, /findstory, /learnfrom (measure a successful Short and compare ours with it), YouTube Shorts or TikTok story cartoons.
---

# Shorts Studio

Turns one story into a finished vertical video (1080×1920, 30 fps).

## Monetization policy (mandatory, every video)

Before proposing or building **any** video, read `references/monetization-policy.md` and follow its five steps: read
`references/story-bible.md` and `references/episode-log.md`, compare the idea, write, run the POLICY GATE, fix every
FAIL. Never hand over a failing script. Deliver with it: the gate (`policy_gate.md` in the project), the new log row,
the bible update and `ai_disclosure` in `publish.json`. Only episodes that get built are added to the log.

## The Director (mandatory for If One Day and In City)

Read `references/director.md`: you write and build as Director Claude (on Opus; the `director` agent when this session is
not Opus). Scenes are played by the characters, with silences, reaction shots and sound; the user reads the script before
anything is built. It wins over older rules about narration and dialogue.

## Vietnamese (optional, any series)

When the user wants a video in Vietnamese, set `"lang": "vi"` and read `references/vietnamese.md`: VieNeu-TTS voice, Be Vietnam Pro font
(Poppins and Archivo Black cannot show Vietnamese letters), script rules and checks. English stays the default.

## Directing (mandatory, every video)

Follow `references/directing.md`: you are the director. Choose every size, angle, perspective, move and transition
Also mandatory: `references/reference-look.md` (solid 3D characters for new videos, continuous camera moves, cars with a real cabin, no box-shaped food or
furniture, moving inserts).
yourself, write `shotlist.md`, and run its self-check before rendering. Where it differs from the shot rules below, it wins.

## Animation (mandatory, every video)

Follow `references/animation.md` for how every character moves, reacts and handles things; run its quality check on the
rendered clip.

## Production standard (mandatory, In City)

Follow `references/production.md`: set quality, colour, first person with hands, suspense sound and the review order.

## Default series: If One Day ("Nếu một ngày")

Unless the user asks for In City, a true story or another channel, make an **If One Day** episode: read
`references/channel-what-if.md`, then template E in `references/story-formula.md`. The user gives one title; you invent
the story. It **overrides** these rules of this file: length about 2 minutes (330-380 words, never over 175 s); fiction
(no fact research, `sources.md` is `Original fiction`); `"series": "what-if"`, `"style": "story"`; `cards` for the title
and the closing question; the middle of the story differs from the last 5 log rows. The shot rules, casting and review
steps still apply.

## Try to Best (only when the user asks for it)

Read `references/channel-try-to-best.md` and template F in `references/story-formula.md`. Two formats in one series:
**A. Boss vs Leader** (stick-figure team past a boss's traps, almost no words) and **B. Captioned tale** (one big caption
per shot). It is used **only** when the user picks "Try to Best"; If One Day, In City and true stories are unchanged. It
uses its own fixed music track (`music/video2_story.mp3`) and no other series does. `"series": "try-to-best"`, 35-60 s,
original fiction.

## In City

For an **In City** episode read
`references/channel-in-city.md` first, then template D in `references/story-formula.md`. It **overrides** these rules
of this file:
- **Length** about 2 minutes (330-380 words), never over 175 s. Not 60-70 s.
- **Fiction:** skip the fact research; `sources.md` is the line `Original fiction`.
- **Spec:** `"series": "in-city"`, `"genre"`, `"style": "story"`; the narrator's cast block is copied from the profile.
- **Light:** night. "Bright and warm / no dark shots" is replaced by "readable": faces lit, warm lamps near the action.
  The board's `dark` limit and the pace limits follow the genre.
- **Ending:** follows the genre; a mystery or horror episode does not end on a joke.
- **Sets:** `lib_apartment_hall`, `lib_subway`, `lib_store24`, `lib_home`, `lib_cartoon_street`, `lib_suburb` (at night),
  then `urban` night and `interior`; see the places table of the profile.

The shot rules, camera, casting, props that change and keep their state, and the review steps still apply.
The rest of this file describes the 60-70 s true-story format.

**Pipeline:** story → `spec.json` (script with a `[[A]]` mark per shot, cast, worlds, shots, voice, music) → voice
(Chatterbox; Kokoro for drafts; word times from TTS) → **board** (one frame per shot + framing check) → fix → full
render → music + Subscribe badge → `final.mp4` → contact sheet + camera/framing checks (`build/checks.json`).
Schema: **`references/spec.md`**, everything you can use: **`references/catalog.md`**.

**The standard to match: `examples/junes-cake/`** ("Who Ate June's Cake?"): a story the viewer can follow with the
sound off. Read its `spec.json` and `custom.js` before writing a new one: `"style": "story"`, one bright warm place,
the story's things built as props that change on screen (the slice goes, the cake grows, the wall rises) and keep their
state, small captions (size 100, 3 words), no labels stuck over the picture, a catchphrase and a twist.
`examples/robbery-standard/` stays the reference for casts, faces, action timelines and true stories.
The animation-engine and 3D-cutout skills were folded into this engine on 2026-12-22 (their ideas: auto framing,
the board audit, the camera check, the lighting values); projects made with them keep their videos but cannot be
re-rendered.

## Before the first video (once per computer)

1. macOS/Linux: `bash <skill>/scripts/setup.sh`; Windows: `powershell -ExecutionPolicy Bypass -File <skill>\scripts\setup.ps1`
   (also installs Node.js, Python, ffmpeg, Git for Windows and Claude Code with winget / the official installer). It installs three.js, Playwright Chromium, numpy/scipy/soundfile/requests, and downloads the
   real-world asset library: HDR skies, photo textures, a real car model — `scripts/get_assets.py`).
   It also installs the default voice, **Chatterbox** (Resemble AI, MIT licence, offline, OK for monetised channels),
   into its own venv `~/.venvs/chatterbox` (Python 3.11 + torch; CUDA build if an NVIDIA GPU is found).
   It also installs Kokoro (fast draft voice and the character dialogue voices; skip with `--no-kokoro` / `-NoKokoro`).
   `setup.sh` runs `get_assets.py --polyhaven`, which also downloads the curated **Poly Haven (CC0) model packs**
   (real fir/pine trees, stumps, rocks, palms, hydrants, barrels, crates, pier…). Real models replace the procedural
   props of the same kind automatically. More: `get_assets.py --search <word>`, then add ids to
   `engine/assets/packs.json`. Sketchfab (CC0/CC-BY only) via `scripts/sketchfab.py` – the user puts their own
   token in the `SKETCHFAB_TOKEN` environment variable (never in chat or files); CC-BY credits go to
   `engine/assets/CREDITS.txt` → paste them into the video description.
2. No voice key is needed. ElevenLabs is optional (`"provider": "elevenlabs"`, needs a *paid* plan for commercial
   use): the user sets `ELEVENLABS_API_KEY` in their shell profile. Never ask for the key in chat and never write it
   into spec.json or any project file.
3. The asset library (HDR skies, **real photo surfaces**: asphalt, paving, wood floors, floor tiles, plaster walls,
   grass, sand, mud, dirt, cobblestone, snow, marble; and the CC0 model packs, ~250 MB) lives in `<data>/assets`,
   joined to `engine/assets` by a junction on Windows.
   Model packs the user downloaded into `<skill>/model` (ithappy Cartoon City Free, Kenney City Kit Suburban) are added
   with `python <skill>/scripts/import_pack.py`. `get_assets.py` re-downloads any file that came down broken
   (a Git LFS pointer or the wrong size).
4. Channel badge: fill `<skill>/channel.json` (`name`, optional `avatar` image path). Setup creates it from
   `channel.example.json`; it is per computer and not in git.
5. Fonts: Poppins (captions) and Archivo Black (signs). The setup script downloads them into `engine/assets/fonts`
   and installs them for the user. `build.py` also hands that folder to ffmpeg, so captions never fall back to Arial.

## Dashboard: Media Risk Skill (web app on the user's computer)

`python3 <skill>/dashboard/server.py` (or double-click `start-dashboard.bat` on Windows / `start-dashboard.sh`) opens http://127.0.0.1:8765 (only reachable from this computer; projects live in
`~/MediaRiskStudio/videos/`, change with `--home` or `MRS_HOME`). Vietnamese UI for non-technical users:
- **Tạo video mới**: a brief (story, length, tone, voice, preferred worlds, notes) → runs Claude Code headless
  (`claude -p`, the user's own subscription). By default it first only proposes 1-2 scripts (`pitches.json`); after the user
  approves one (or edits its words) it does the rest of workflow steps 3-6, writes `publish.json` and `risk.json`, then renders.
  With the approval box off it does steps 1-6 in one pass.
- **Hàng đợi render**: one job at a time, live progress, time left, logs, cancel.
- **Rủi ro**: automatic checks (sources, sensitive words, hate symbols, 3D-asset licences, music, draft voice, API keys left in
  files, duration/size/loudness) plus Claude's `risk.json`. High risks must be marked handled before approval.
- **Duyệt video cuối**: every render is kept as `versions/vN.mp4`; approve, or write feedback → Claude revises → re-render.
  The voice is reused when only visuals changed.
- **Đăng tải**: title, description, hashtags and the CC-BY credits ready to copy; download the approved file.
- **Video mẫu**: add a successful reference Short (a path or an upload). It runs `scripts/analyze.py` (cuts, pace,
  light, loudness, speech, sheet), then Claude fills `seen` (shot sizes, angles, text on things, story build). Compare
  any project that has a board; Claude can add the lessons to `references/lessons.md`.
When Claude Code runs from the dashboard it gets a brief in the prompt: follow it, never run the full render, and always
write `publish.json` (`title`, `description`, `hashtags`) and `risk.json` (list of `{level: ok|warn|high, area, detail, fix}`,
area/detail/fix in Vietnamese).

## Commands the user may type

- `/findstory <topic>` → research 5 candidate stories (web search, real sources), each with hook, the "mocker",
  the twist, one exact number and the **story score** (`references/story-formula.md` section 1, five points, 17/25 to
  pass) with the one concept a viewer could repeat. Mark anything unverified. Let the user pick. With no topic (or "what's hot"), first run
  `scripts/trends.py` for today's signals and follow "Finding stories" in `references/story-formula.md` (risk rules included).
  For the World History channel, also follow `references/channel-world-history.md` (pillars, idea filter, titles, do-not-remake list).
- `/makevideo <story or number>` → the full workflow below, in a new folder `videos/<slug>/`.
- `/learnfrom <video file>` → run `python <skill>/scripts/analyze.py <file> --name <name>`.
  1. Look at `sheet.jpg`. Fill `seen` in `profile.json` and the "Seen on the sheet" part of `profile.md`.
  2. Compare with the latest project: `analyze.py --compare videos/<slug> <name>`.
  3. Add only the lessons that can be acted on to the top of `references/lessons.md`.

## Workflow

1. **Facts first.** Search the web and confirm every number, date and name the script will say; two independent
   sources per fact in `videos/<slug>/sources.md`. If a famous anecdote is disputed, drop it or say "legend says".
2. **Score, then script** (`references/story-formula.md`): score the angle (17/25 or more, else re-angle), write the
   hook as a paradox or question with the answer hidden until 70-80 %, pick the six-beat or concept-explainer template,
   give 1-2 short lines to characters (`{{g1: Spend it slowly, lads.}}` + a Kokoro `voice` on that cast member), and
   end on a comic callback. 200-235 words, 60-70 s: `spec.json` with the script, a `[[A]]` … `[[T]]` mark before every
   shot (24-32 a minute), `"style": "story"`, `voice`, `music`. Write `story.json` (score, concept,
   hook_type, reveal_at). Read `references/lessons.md` (what worked in successful reference videos).
3. **Cast and worlds** like the standard: each person a distinct silhouette (hat or hair, outfit colour, facial hair,
   glasses), worlds chosen from the table below, two or three looks of one place (night/day, inside/outside).
4. **Camera brief for the hardest shot** (from animation-engine): in two lines, where the camera starts, what it
   follows and where it must be on which word. Build that shot first and check it with `--stills`.
5. **Shots** with `camera.frame` (auto framing, see *Shot rules*) or hand keys; an `actions` timeline for everyone.
6. **Board:** `python <skill>/scripts/build.py videos/<slug> --board --voice kokoro` → `stills/board.jpg` (one frame
   per shot; red frame = a problem; dashed = caption band) + `stills/board_checks.txt` + `build/checks.json`. Fix
   spec.json until the framing says `clean` (re-run with `--board --skip-voice`). Closer look: `--stills 9.6,26 --skip-voice`.
7. **Draft render:** `python <skill>/scripts/build.py videos/<slug> --skip-voice` (or let the dashboard do it) →
   `final.mp4`, `sheet.jpg` (one frame a second), `build/checks.json` (camera: `spike`, `whip`, `still`; framing).
   **Review with one question:** *where does the picture stop keeping up with the words?* Fix that, measured.
8. **After approval:** render with the Chatterbox voice, check 6-8 frames and the loudness (≈ -14 LUFS), then hand
   over the file with `publish.json` (title < 40 chars, description with sources and CC-BY credits, 3-5 hashtags)
   and `risk.json`.

## Shot rules (the standard, measured)

- **Act on the word.** Every shot shows someone doing that line's verb (`run`, `carry`, `hammer`, `phone`, `cheer`,
  `facepalm`…); change `expr`/`emote` on the key word (`"t"` from the word times), never just stand.
- **A person in every shot**, also establishing shots (a figure at a window, a driver). The board reports `no-person`.
- **Shot mix like a 3 M-view Short.** Mostly close and medium (heads 15-36 % of the frame), and also:
  - a `detail` shot (hands counting money, a stack, a phone screen) at least every 4-5 shots;
  - a `pov` or `ots` shot when two people face each other;
  - one `wide` establishing shot per new place (with a person in it);
  - `low` for threats and heroes, `high`/`top` for crowds and maps, a little `roll` for unease or a joke.
- **Cut rhythm (`"style": "story"`, measured on two reference Shorts):** 24-32 cuts a minute, mostly 1.5-3 s; 0.6-1 s
  punches before the twist; a shot may hold to 4.5 s (the first) or 8 s when something is happening in it. The board's
  `pace` and `variety` checks measure this, and the words a minute (185-220).
- **Things change on screen.** Build the story's objects in `custom.js` and animate them inside the shot with
  `userData.update(t)` and the helpers in `engine/library/anim.js` (`phase`, `pop`, `popIn`, `onUpdate`). Once changed,
  they stay changed in later shots.
- **Bright and warm:** mean brightness about 0.5, no dark shots; night has warm lamps and keeps the things' colours.
- **Act with things.** In every shot someone acts on an object: `count_money`, `push_cart` (+ `trolley`), `load`,
  `hand_over`, `hold_up`, `phone`, `write`, `hammer`… Two people react to each other at least once
  (`look_at` + `react`), and there is a crowd or group shot.
- **Frame with `camera.frame`**, not by hand: `{"frame": {"who": ["g1","g2"], "size": "close|medium|full|wide",
  "angle": "eye|low|high|top", "yaw": 0.3, "x": 0.5, "move": "push|pull|arc|drift|hold"}}`. It backs off until every
  head (and hat) fits at both ends of the move, puts heads 42 % down the frame and uses the `beat` ease: the cut lands
  settled (~0.45 s), one eased move of 0.5-0.9 s, then a slow drift. Low angle for heroes and threats, high for a crowd
  or a lonely figure, top to map a place.
- **New place or angle at every cut**; never three shots in a row with the same world, size and angle (`repeat`).
- **Groups stand close:** pairs about 0.75 m apart, staggered in depth; three about 0.7 m apart.
- **The story beat is a thing on screen, and words live on real things:** a TV headline (`tv`), a phone screen
  (`phone_screen`), a newspaper, a running LED total (`counter`), a receipt, a stamped `document`, a generic
  `banknote` that changes colour across shots (brown £10 → green), a sign someone holds up (`hold_up`). At most
  2 wall `board`s per video (`wall-text`). Props sit in hands (`item`, `carry`, `hold`).
- **Dense sets:** at least 5 objects in view in every shot that is not a detail (`sparse`). Use the story rooms
  (`bank`, `vault`, `counting`, `police`, `newsroom`, `home`) and dress empty corners with world `props`.
- **A cast you can tell apart:** each role differs in silhouette (`build`: thin, wide, short, tall), hat, outfit
  and colour (`lookalike`), and carries one `signature` all video (scarf, eyepatch, gold tooth, bow tie…;
  `no-signature`).
- **Night must read:** `"sky": "night_lit"` plus `lamp` {on} props near the action; the board flags `dark` and `flat`.
- **Faces clear:** nothing solid between the lens and a face (`hidden`), no face in the caption band 64-77 % (`in-band`).
- **Light:** `"sun": "behind"` on a shot or world puts the sun beyond the subject (shadows run toward the lens, rim on
  the figures); `"sun": "front"` lights signs and smoke. Grades `day`, `interior`, `night_lit` (measured values).
- **Real surfaces are on by default** (photo ground, floors, walls, sidewalks); `"real": false` on a world turns them off.

Every video is 60-70 s (never rush the voice to make 60): over its last 3.6 s a small animated Subscribe badge (top-left, with a click and bell
sound) plays while the story keeps running; the video does not get longer. It also carries background music about 18 dB under
the voice (generated score: licence-safe; badge by `scripts/post/finish.py`). Opt out per video with `"endcard": false` or
`"music": {"mood": "none"}`. Voice settings: `references/voice.md`.

**Music and voice tone follow the story (always set both).** Read the script beat by beat and choose:
- `music.cues`: a mood per story section from catalog.md "Music" (e.g. a robbery: `heist` → `tense` at the hostages →
  `curious` at "here's the thing" → `playful` with `"drop": true` on the reveal);
- `voice.tone` plus `voice.tones` at the same marks from voice.md "Tone" (`suspense` for danger, `curious` for the
  trick, `playful` for the reveal, `deadpan` for a dry punchline).
The two should agree: a tense section gets a suspense tone, the comic ending a playful one.

## Commands

`python <skill>/scripts/build.py videos/<slug>` with `--board` (board + checks, no render), `--stills [t1,t2]`,
`--skip-voice` (reuse the voice after visual-only changes), `--shot C` (re-render one shot), `--voice kokoro`,
`--software-gl`. `python <skill>/scripts/checks.py videos/<slug>` re-reads the checks. More examples:
`examples/{ghost-army,christmas-truce,bogota-mimes,theme-reel}/spec.json`.

### Choosing the world

| Story setting | theme | useful options | sky |
|---|---|---|---|
| modern city, traffic, police, business | `urban` | `traffic:false`, `clear`, `parked`, `pedestrians:N`, `wet`, `carModels` | golden, noon, night_lit |
| farms, villages, WW2 fronts, rural history | `countryside` | `battle:true` (mud, craters, ruins, wire) | golden, overcast, storm |
| WW1 / WW2 front line, trench life | `trenches` | `snow:true`, `gap` (distance to the enemy line, 46), `clear:[[x,z,r]]` | storm, night, dawn |
| ancient Greece / Rome, philosophers, senate | `ancient` | `culture:"greek"|"roman"`, `sea:false` | noon, golden |
| kings, knights, plague, castles | `medieval` | `bannerColor` | dusk, overcast, night |
| Egypt, deserts, Middle East, oases | `desert` | `egypt:false` (no pyramids), `river:false` | desert, dusk |
| forests, hunters, lumberjacks, fairy tales | `forest` | `clearing` (radius), `trees` (count), `river:false` | golden, dawn, overcast |
| polar, mountains, winter wars, cabins | `snow` | `trees` | overcast, dawn |
| explorers, lost cities, Amazon, Vietnam | `jungle` | – | noon, storm |
| islands, castaways, beaches, pirates ashore | `beach` | `sea` (colour), `pier:false` | golden, noon |
| Japan / China / Korea history, temples, samurai | `east_asia` | `tiers` (pagoda), `night:true` (lit lanterns) | dusk, dawn, night |
| Wild West, gold rush, frontier towns | `frontier` | – | desert, dusk |
| gods, myths, heaven, legends | `olympus` | weather `sparkle` | heaven, storm |
| pirates, navies, vikings, explorers | `sea` | props `ship` (`oars`, `sail`) | storm, golden |
| banks, heists, police, news, homes | `interior` | `room:"bank|vault|counting|police|newsroom|home"` (dense story rooms with text on screens; see catalog) | – |
| offices, throne rooms, war rooms, taverns, labs, schools, prisons | `interior` | `room:"office|throne|bunker|tavern|lab|classroom|cell"` | – |

Mix worlds freely inside one video (e.g. `trenches` at night → `trenches` with `snow:true` at dawn).

Indoors at home use `lib_home` (living room, kitchen, bedroom, Christmas room, dog or cat; needs
`import_blend.py` for the furniture).
For bright daylight or a cosy evening outdoors use `lib_suburb` (front yard, house, lawn; day, night, snow) or
`lib_cartoon_street` (pavement, road, cars, towers): the look of the reference Shorts (references/catalog.md
*Bright outdoor sets*).

First check the set library (`python scripts/setlib.py`, references/spec.md 'Set library').
If nothing fits (e.g. a space station, a Japanese castle, a jungle), write a small `custom.js` in the project
(see `references/spec.md` → *Custom worlds and props*) – build it from the existing props and primitives.

## Style rules

- The look to aim for: flat 2D characters with expressive eyes (whites, pupils, drooping lids), thick brows,
  big mouths and moving hair, acting inside warm, sunlit 3D sets with long soft shadows. Use close/medium
  shots for faces (camera 3-5 m away), put characters in places that suit the action (a driver in a car,
  the boss leaning back in the office chair, a reporter holding a mic to a shouting citizen).
- Characters are always the engine's flat 2D style. Design costumes from the catalog; never draw a known
  cartoon/brand character or a real person's likeness.
- War stories: uniforms by colour and helmet only. Never draw swastikas or other hate symbols, even for
  historical accuracy — a grey uniform and an officer cap tell the story.
- Camera always moves (`from`→`to`), low and close for characters, high for establishing shots.
- Use real models where it matters: hero cars as `"model": "sportscar"` (or the user's own GLB models listed in
  `engine/assets/manifest.json`), real HDR sky lighting (automatic). See *Real-world assets* in `references/catalog.md`.
- Characters must act, never just stand: every actor gets an `actions` timeline (walk, run, jump, point, laugh,
  tremble, cheer, facepalm, fall, talk…) that changes every ~1 s, plus expressions and emotes. See *Acting tips*
  in `references/spec.md` and the action list in `references/catalog.md`.
- One idea per shot; expressions carry the emotion (smug mocker, calm hero, shocked crowd).
- Film look (on by default): lit characters, ambient occlusion, auto depth of field on close-ups, bloom, colour
  grade per world (`grade: {preset: film|teal_orange|warm|vintage|night|bleach|war|fantasy}`), haze; add
  `sunbeams`, `weather` (dust/pollen/snow/rain), `birds` FX for atmosphere. `quality.motionBlur: 4` for action shots.
  `quality.pathtrace: {samples: 256}` = experimental physically based path tracing (needs a real GPU, minutes per frame).
- Cuts are silent (no automatic whoosh). Add 1-2 story SFX per shot (`thud`, `crash`, `ding`, `crowd`…) only where
  something happens on screen.
- Shots flow into each other: every cut gets a transition chosen automatically (`"transition": "auto"`):
  new world/time → dissolve; wide → close-up → zoom punch-in; close-up → wide → focus pull; camera swinging to a new
  angle → whip pan in that direction; small change → quick dissolve. Override per shot (`"transition": "whip"` or
  `{"type": "push", "dir": [-1, 0], "dur": 0.4}`) — see *Transitions* in `references/spec.md`.
- Link shots, don't just join them: continue the camera (`"from": "continue"` starts where the last shot's camera
  ended), keep the movement direction across the cut (a whip left follows a camera drifting left), keep the main
  character at the same screen spot, and match action (a hand goes up at the end of one shot, lands in the next).

## Files

- `scripts/build.py` (voice → shots → audio → captions → finish → sheet → board → checks), `scripts/render.mjs`
  (`shots`, `stills`, `board`, `camera`), `scripts/checks.py` (camera + framing → `build/checks.json`), `scripts/audio.py`.
- `scripts/post/` – `finish.py` (Subscribe corner badge, loudness), `endcard.py`, `music.py`, `review.py` (contact sheet), `util.py`.
- `engine/src/...` – the three.js engine (`main.js`: framing, beat ease, sun modes, audit, board; `core/textures.js`:
  photo surfaces); `engine/assets` (junction to `<data>/assets`), `scripts/get_assets.py`, `scripts/sketchfab.py`.
- `scripts/tts.py` (Chatterbox via `tts_chatterbox.py` / ElevenLabs / Kokoro), `scripts/trends.py`, `channel.json`.
- `scripts/analyze.py`: measures a reference Short into `<data>/samples/<name>/` (`profile.json`, `profile.md`,
  `sheet.jpg`). `--compare <project> <name>` writes `build/compare.md`.
- `references/lessons.md`: what worked in successful reference videos. Every video reads it.
- `examples/robbery-standard/` (the standard), `examples/{ghost-army,christmas-truce,bogota-mimes,theme-reel}/`.
- `dashboard/server.py` – the Media Risk Skill dashboard API (Python standard library only); it serves the UI in `web/` (React + Tailwind, built to `web/dist` by setup or `cd web && npm run build`). `dashboard/legacy.html` is the old one-file page, served at `/legacy` and used when `web/dist` is missing.
- `dashboard/worker.py` + `web/api`, `web/server`, `web/db` – the same dashboard as a website (Vercel + Neon, one user behind a password; files are stored in Neon, videos of the 5 newest projects only); the worker on the PC replays the web's requests with `server.apply_action` and mirrors queue, logs, projects and files back. Setup steps: README, "Web dashboard". Keys live only in Vercel settings and environment variables.
- `references/spec.md`, `references/catalog.md`, `references/story-formula.md`, `references/channel-world-history.md`,
  `references/voice.md`, `references/lessons.md`.
