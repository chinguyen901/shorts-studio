# The standard: "The Robbery That Became Scrap Paper"

Every new video should look and move like this one (Northern Bank robbery, Belfast 2004; 28 shots, ~61 s).
The board passes every check: camera, framing, pace, variety and design.

What to copy from `spec.json`:
- **Story**: `story.json` scores 19/25 and the answer arrives at 0.68 of the running time. Two dialogue lines:
  `{{g1: ...}}` and `{{boss: ...}}`, each spoken in its own Kokoro voice.
- **Fast open**: A is 0.5 s (a detail of hands on the cash). A2 and A3 cut inside the first sentence, so the first
  5 s average under 1.5 s per shot.
- **Cast**: every role reads at a glance and has one signature it keeps all video:
  - g1: wide build, red scarf;
  - g2: thin, eyepatch;
  - g3: short, gold tooth;
  - worker1: glasses, bank badge;
  - worker2: tall, plaster;
  - boss: wide, green bow tie;
  - anchor: earring;
  - cop: tall, badge.
- **Rooms that tell the story**: `bank`, `vault`, `counting` (the LED total runs to £26.5M), `recall` (the same
  room, counting recalled notes), `home` at night, `police` (an evidence board), `newsroom` (a TV wall) and `hq`.
  The office is dressed so every shot has at least 5 objects in view.
- **Text on things, not on walls**:
  - news TVs;
  - the LED counter;
  - a phone call screen;
  - generic banknotes (`banknote`: plain design, never a real note);
  - a "VOID" notice;
  - an "APPROVED" document;
  - a shop receipt reading REFUSED;
  - the boss holding up a RECALL sign (`hold_up`);
  - a newspaper in the foreground of the last shot.
- **Camera**:
  - eight `detail` shots: hands, cash, notes, documents;
  - two over-the-shoulder shots (`ots`): D2 and Q;
  - low, high and top angles;
  - a tilted (`roll`) shot at I.
  - No three shots in a row share the same world, size and angle.
- **Night**: `"sky": "night_lit"` gives a bright moon, a cool rim light and warm pools of light under the street lamps.
  The grade picks the `night_lit` preset on its own.

Board only (fast): `python <skill>/scripts/build.py examples/robbery-standard --board --voice kokoro`.
Full render: `python <skill>/scripts/build.py examples/robbery-standard`.
