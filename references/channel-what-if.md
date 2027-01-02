# Channel profile: If One Day ("Nếu một ngày", the default series)

> **Vietnamese:** English is the default. When the user asks for Vietnamese, set `"lang": "vi"` and follow `references/vietnamese.md` (script, cards, voice, font).

The user gives one title, usually in Vietnamese ("Nếu một ngày, bạn có thể tàng hình 1 tiếng mỗi ngày"). You invent the
whole story. **Original fiction**, 2-3 minutes, in **English**. The viewer should think "what would *I* do?" before the
first ten seconds are over, and argue about the answer in the comments at the end.

## From the title to the video
- Turn the title into one English question and use it as line 1: "If one day, you could turn invisible for one hour a
  day... what would you do?" Keep the user's idea and its numbers; do not swap it for a different one.
- Line 1 is said over the first picture **of that idea already happening** (a coffee cup floating in an empty chair).
- `publish.json` `title`: under 40 characters ("If You Were Invisible 1 Hour a Day"). The description says
  "A fictional story." and ends with the question.
- A title that cannot be made safe (see Safety) is turned down with a reason and a nearby title.

## Fixed rules of the series
- **One of three heroes leads each episode** (below). Each episode is a new "what if": the hero wakes up with it, and
  nothing carries over from earlier episodes.
- **Who speaks:** the narrator talks to the viewer as "you" in the opening question and at the very end. In between the
  story follows the hero in the third person ("he", "she"), mostly played by character lines in `{{id: ...}}`
  (8-14 lines, `references/director.md`, which is mandatory for every episode).
- No In City material here: no 13:07, no In City people or places.
- `sources.md` is the line `Original fiction`. No research and no web search. A "what if" needs no real science: the
  rules of the story only have to be clear and stay the same.

## The three heroes (copy the block exactly)
`"characters": "3d"`, `"art": "v2"`, `"motion": "natural"`. One hero leads an episode; you pick by the story and say
who and why in the pitch. Same name, look, temper and voice every time. Nobody leads more than 2 episodes in a row.

| hero | temper | takes stories about |
|---|---|---|
| **Nova** | calm, thinks first | time, secrets, fate, hard choices |
| **Leo** | reckless, quick tongue | superpowers, adventure, comedy |
| **Mia** | observant, warm | family, friends, school, moving stories |

```json
"nova": {"skin":"#f4cbaa","hair":"nova","hairColor":"#e9eef8","streakColor":"#2fe0ff","browColor":"#8a93ad","eyeColor":"#1fb6e8","eyeColor2":"#f0a420","outfit":"coat","color":"#27306b","sleeve":"#27306b","accent":"#ffcf4a","legColor":"#1d2140","shoe":"#2fe0ff","lashes":true,"signature":"hourglass","signatureColor":"#2fe0ff"}
"leo": {"skin":"#e6ab80","hair":"flame","hairColor":"#241c26","streakColor":"#ff6a1f","eyeColor":"#e0701a","hat":"goggles","hatColor":"#5a3a24","lensColor":"#39d0ff","outfit":"bomber","color":"#b8292f","sleeve":"#b8292f","accent":"#ffcf4a","legColor":"#2f3347","shoe":"#ffcf4a","thickBrows":true,"signature":"longscarf","signatureColor":"#19b7a6"}
"mia": {"skin":"#f6d2b8","hair":"waves","hairColor":"#5b2a9e","streakColor":"#ff6fc0","eyeColor":"#c43ce0","hat":"headphones","hatColor":"#f4f1fa","lensColor":"#ff6fc0","outfit":"bomber","color":"#17a398","sleeve":"#17a398","accent":"#ff6fc0","legColor":"#2b2140","shoe":"#ff6fc0","lashes":true,"blush":true,"signature":"badge","signatureColor":"#ffd23f"}
```
Never draw a logo or lettering on them. A special episode may bring all three together.

## Look
`references/director.md` and `references/reference-look.md` are mandatory: one continuous opening take, travelling shots, close-up reactions, cars
shown from outside and from the cabin, detailed food and furniture.

## Shape of an episode (template E of story-formula.md)
| beat | share | what happens |
|---|---|---|
| The question | 0-6 % | The title as a question, over the first picture of it happening. Title card. |
| The rule | 6-15 % | How the hero gets it, and one clear limit ("one hour, once a day, and it starts when you say so"). |
| Try 1, 2, 3 | 15-65 % | Small fun, then greed or kindness that goes further, then what it costs. Each visibly bigger. |
| Turn | 65-85 % | The result nobody saw coming, planted in the first 20 %. |
| Choice | 85-95 % | The hero decides. A reasonable viewer could decide the other way. |
| Your turn | last 2-3 s | The hero looks at the viewer: "So... what would you do?" Question card. |

## Ending
The Choice beat is shown with its result (what happened to the hero, the person they used or helped, the thing they kept), as a
statement. Only then does the hero look at the viewer with the closing question. Nothing is left hanging before it.
`story-formula.md` "Endings".

## Cards (every episode)
```json
"tail": 2.0,
"cards": [{"kind": "hook", "text": "IF ONE DAY...", "from": "A", "to": "B"},
          {"kind": "question", "text": "WHAT WOULD YOU DO?", "from": "ASK"}]
```
`ASK` is the mark of the last shot, where the narrator says the question. In that shot the hero faces the camera in a
close or medium frame and stands still (the words sit under the face).

## Vary the middle (the monetisation policy forbids a template)
The opening question and the closing card are fixed; everything between must differ from the last 5 rows of
`episode-log.md`. Rotate:
- **Shape:** greed spiral · one good deed that keeps growing · a secret that gets harder to keep · someone else gets the
  same power · the limit runs out at the worst moment · using it to fix one mistake, again and again.
- **Ending:** gives it up · keeps it and pays · finds a smaller, better use · passes it on · it was already too late ·
  the other person was using it first.
- **Tone:** comedy, warm, mystery, gentle horror, adventure.
- **Main place and side character:** never the same pair twice in five episodes.

## Places and light
Use the ready sets (`lib_home`, `lib_cartoon_street`, `lib_suburb`, `lib_store24`, `lib_subway`,
`lib_apartment_hall`), then `interior` and other themes, or a small `custom.js`. Daylight unless the story wants night.
Bright and readable by default. 2-4 places in an episode.

## Idea filter: all five
1. **Anyone can picture it** and has already wished for it or feared it.
2. **A limit that hurts** (time, count, price). Without it there is no story.
3. **Three escalations**, each visibly bigger.
4. **A choice worth arguing about** at the end.
5. **Drawable with this engine:** people who walk, run, hold, point and react; rooms, streets, props with text, running
   numbers. An invisible hero is shown by things moving by themselves and by the hero left out of `actors`.

## Safety (keeps the videos publishable)
- No gore, no self-harm, no harm to children, no sexual content, no hate symbols, no real people or brands.
- Power used to steal, spy or hurt has a visible cost, and the video never shows a method someone could copy.
- Money, health and politics "what ifs": no advice and no claims presented as true.
- Never retell an existing film, comic, game or web story; write the rule, the turn and the choice yourself.

## Spec header for every episode
`"series": "what-if", "style": "story", "characters": "3d", "art": "v2", "motion": "natural", "transition": "cut"`
(`"genre": "mystery" | "horror"` only for a dark episode: it allows dimmer shots).
