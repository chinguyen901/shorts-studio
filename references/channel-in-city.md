# Channel profile: In City (the default channel)

> **Vietnamese:** English is the default. When the user asks for Vietnamese, set `"lang": "vi"` and follow `references/vietnamese.md` (script, cards, voice, font).

Strange things that happen around one city at night. Every story is **original fiction**, 2-3 minutes, in English,
told by the man it happens to. The viewer should think "that could be my building" and stay to find out why.

## Fixed rules of the series
- **The city** has no name: the narrator says "the city" or "this city". No real places, brands or people.
- **The narrator** has no name. He speaks as "I", present tense, and is in almost every shot. He takes night jobs
  (delivering food, covering a shift, returning lost things, fixing a lift), which is why he can be anywhere.
  He is curious, a little broke, braver than he should be, and jokes when he is nervous. Other people call him
  "you", "kid" or "delivery guy".
- **Genre per episode:** `mystery`, `horror` or `comedy`, chosen by what the story needs.
- **Episodes stand alone**, in the same city. In every episode one small thing from the city's hidden pattern is in
  frame and never explained: the number **13:07** (a clock, a receipt, a departures board, a door). Viewers who watch
  more notice it.
- Say it is fiction: `sources.md` starts with the line `Original fiction`, and `publish.json`'s description says
  "A fictional story."

## Ending (never a cliffhanger)
The episode's own problem is solved or its price is paid, and we see it: he gets out, returns the thing, pays the debt, loses
the job. The last line is a statement ("I never took that lift again."), not a question, and never "part two". Only the
city's pattern (13:07) stays unexplained: show it once in the last shot. `story-formula.md` "Endings".

## Places (ready sets first)
| place | world |
|---|---|
| apartment corridor and lift | `lib_apartment_hall` |
| metro platform and train | `lib_subway` |
| 24-hour store | `lib_store24` |
| his flat, someone's living room, kitchen, bedroom | `lib_home` {`room`, `night: true`, `pet`, `boxes`} |
| city street with shops, cars, a bus stop, road works | `lib_cartoon_street` {`night: true`} |
| a house with a front yard outside the centre | `lib_suburb` {`night: true`} |
| alley, rooftop | `urban` with `"sky": "night_lit"`, `"wet": true`, `lamp` {on} props near the action |
| office, police desk | `interior` rooms (`office`, `police`) |

For dread use `"mood": "horror"` on `lib_apartment_hall`, `lib_home`, `lib_cartoon_street` and `lib_suburb`, and
`"dim": true` on `lib_subway` and `lib_store24`. Use the ready sets before `urban` and `interior`: they carry the
model packs. Vehicles for the story: `{"type": "model", "src": "car_sedan_01".."car_sedan_22" (a yellow or white one
reads as a taxi with "color"), "car_truck_01".."05", "car_tractor_01".."03", "at": [x, 0, z], "rot": r}`.
Street and site objects: `cs_prop_traffic_cone`, `cs_prop_safety_barricade_fence`, `cs_prop_dumpster_skip`,
`cs_prop_step_ladder_aframe`, `cs_prop_aframe_warning_sign`; parcels `bx_boxes_01`..`10`.

Return to the same places across episodes. One episode: one main place with 2-4 corners of it, plus at most two more.

## The narrator in `spec.json` (copy exactly)
Every In City episode draws its people in the chibi style: `"characters": "chibi"`, `"art": "v2"` (the richer drawing) and
`"motion": "natural"`.
```json
"hero": {"hair": "tousled", "hairColor": "#17151a", "hat": "cap_back", "hatColor": "#d5332a",
         "outfit": "hoodie", "color": "#f2731d", "sleeve": "#f2731d", "hood": true, "legColor": "#2b2b33",
         "shoe": "#d5332a", "thickBrows": true, "signature": "earring", "signatureColor": "#f2b134"}
```
Never draw a logo or lettering on him. He is the narration voice: do **not** put his words in `{{hero: ...}}`; only other
characters speak in `{{id: ...}}` lines. While the narrator talks his mouth stays closed; he acts the line.

## Every episode
First-person shots with the narrator's hands at the discoveries; for mystery and horror a cold, unstable set and the
suspense sound layer (`production.md`). Set `"transition": "cut"`.

## Spec header for every episode
`"series": "in-city", "genre": "mystery" | "horror" | "comedy", "style": "story", "characters": "chibi", "art": "v2", "motion": "natural"`

## Idea filter: all five
1. **A place everyone knows, with one thing wrong.** "The lift shows a floor the building doesn't have."
2. **A pressure that drives him:** a rule, a debt, a deadline, a person to help, a mistake to undo. Do not use
   "someone states a rule, then he breaks it" in two episodes out of five.
3. **Escalation three or four times**, each visibly bigger.
4. **A twist planted early**: something seen in the first 20 % that means something else at the end.
5. **Drawable with this engine:** flat characters who walk, run, hold, point, phone and react; rooms, streets,
   props with text, doors, trains, running numbers. No fights, crowds in panic, or anything that needs a new body.

## Safety (keeps the videos publishable)
- No gore, no dead bodies shown, no self-harm, no harm to children, no sexual content, no hate symbols.
- Horror is dread: a sound, a number, an empty seat, a door that opens by itself.
- Never copy or retell an existing creepypasta, urban legend post, comic, film or game. Write the situation,
  the rule and the twist yourself. Our own earlier episodes (`~/MediaRiskStudio/videos/*`) count as done.

## Title and hook
- Title under 40 characters: "The Floor That Wasn't There", "Order for Apartment 13:07".
- Line 1 is the wrong thing, already happening: "The lift in my building just stopped at a floor we don't have."
