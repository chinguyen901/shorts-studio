# The standard: "The Robbery That Became Scrap Paper"

Every new video should look and move like this one (Northern Bank robbery, Belfast 2004; 20 shots, ~50 s).

What to copy from `spec.json`:
- **Cast** – each person reads at a glance: gang in beanies / flat cap and dark hoodies (g1 stubble, g2 moustache,
  g3 purple), worker1 suit + red tie + glasses, worker2 shirt + side tufts, the boss grey hair, moustache, glasses,
  navy suit with a green tie. Different outfit colours, never two identical silhouettes.
- **Acting** – every actor has an `actions` timeline that changes every 1-1.5 s (run → cheer, carry → laugh,
  hammer → nod → hammer), with `expr` and `emote` (sweat, idea, !?, anger, zzz) on the key word.
- **Worlds** – one place in several looks: `night` (wet street, lamps), `day` (golden), `vault`, `hq` (office).
  Real photo asphalt, paving, wood floors and plaster walls come on automatically.
- **The story as things** – boards (PRINT NEW MONEY, RECALL OUR NOTES, £10 brown → green), a white van, cash crates,
  flying notes (`custom.js`: plain coloured slips, never a real banknote design).
- **Camera** – shots E, K and L use `camera.frame` (close / low medium with an arc / high medium); S has
  `"sun": "behind"`, T `"sun": "front"`. Shakes and SFX sit on the beats.
- **Board check** – shots C, H and R are establishing shots with nobody in them: the board flags them `no-person`.
  For a new video put a figure in them (a driver in the van, someone at a window).

Render: `python <skill>/scripts/build.py examples/robbery-standard --voice kokoro`.
