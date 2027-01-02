# Channel profile: Try to Best ("Try to Best")

**Only when the user picks "Try to Best".** Every other series (If One Day, In City, true stories) is unchanged and keeps
its own music and look. Original fiction, vertical 9:16, 35-60 seconds.

One series, two formats. The user says which one, or you choose by the story:

| format | reference look | length | words on screen | best for |
|---|---|---|---|---|
| **A. Boss vs Leader** | a crowd of white stick figures in a night castle: a **BOSS** above sets traps, a **LEADER** and a team below get past them | 35-45 s | almost none: the labels BOSS and LEADER only | a challenge run, a race of wits, team vs obstacles |
| **B. Captioned tale** | one or two white stick figures in a lit night setting; one large caption sentence per shot | 45-60 s | one short sentence per shot, low-centre, big | a clever plan, an underdog, a turn the viewer did not see |

## Shared look (both formats)
- **Characters:** use the skill's own characters (the default stick-figure body, or `"characters": "chibi"/"3d"` like the
  other series): a plain colour per team (`"color": "#f6f6fa"` is the white team of the demo) and one coloured item each that
  tells them apart (a scarf signature: yellow = the LEADER, purple = the BOSS). No lettering on a body; the words BOSS and
  LEADER are `nametag` props that follow the character.
- **Motion is the point:** nobody stands and slides. Every shot has the team `run`ning (`to` + `dur`, a few tenths of a
  second of delay between members so they do not move as one block), `jump`ping (`jump` with `to`, `height`, `air`), pushing
  (`push`), pulling (`pull`), `fall`ing, `cheer`ing. The leader may look back while running (`"turn": 0.6`). A crowd is a set
  of named actors, not `crowds` (crowd members stand in place). Each obstacle has a wind-up, a visible impact and a result.
- **World:** night, the set `lib_castle_night` (blue-purple stone wall in two tiers, merlons, round towers, torches, red lanterns,
  a big moon). The props are `boulder`, `plank`, `portcullis`, `fire_pit`, `glow_door`, `war_drum` and `nametag`
  (BOSS / LEADER labels); all are listed in `catalog.md` ("Night castle"). Other sets to start from: `lib_village`,
  `lib_temple`, `lib_bridge`, `lib_mountains`. The working example is `examples/try-to-best-demo/`.
- **Camera:** continuous. Format A: a side view that follows the team along the wall (two tiers: boss above, leader
  below), with one close insert per trap. Format B: close and low shots, push-ins on the hands and the props, one wide
  shot of the whole place near the end.
- **Motion:** physical, not floaty. Crowd members each get a small offset so they do not move as one block. A trap has a
  wind-up, an impact and a clear result (the plank falls, the boulder rolls, the team jumps).

## Music (fixed for this series)
Use one track for every Try to Best video: `music/video2_story.mp3` (taken from the second reference video).
```json
"music": {"file": "music/video2_story.mp3"}
```
Copy the file into the project's `music/` folder first. Keep `duck_db` at the default under narration. It is **not** used
by any other series. The owner says the track is free to use.

## Language
The captions and narration follow the language in the spec: `"lang": "en"` (default) or `"lang": "vi"` once Vietnamese
is enabled (see `voice.md`). Format B captions are the story, so write them in the video's language.

## Shape of an episode
| beat | share | what happens |
|---|---|---|
| Hook | 0-8 % | The odds, as a number or a picture ("100,000 were coming. Two were left."). |
| Try 1 | 8-35 % | The first try, the simplest answer. It works a little, or fails in a funny way. |
| Try 2 | 35-60 % | Bigger: a trap that needs two people, or a plan that needs nerve. |
| Try 3 | 60-85 % | The biggest, and the cost is visible. The hero uses the thing planted in Try 1. |
| Turn | 85-95 % | What the viewer did not expect: the bluff was the weapon, the boss was also a trap. |
| Out | last 2-3 s | One calm image and one line. A question card only if the story ends on a choice. |

Format A runs three to five obstacles, each faster than the last, and ends at a glowing door. Format B runs one
sentence per shot, 8-12 shots.

## Idea filter: all five
1. **Anyone can picture the odds** in one line.
2. **A limit that hurts:** time, numbers, no weapon.
3. **Three tries**, each visibly bigger.
4. **A result that rewards wit or teamwork**, not only strength.
5. **Drawable with stick figures:** running, jumping, pushing, carrying, playing an instrument, sweeping, pointing.

## Ending
The Out beat closes the run: the team gets through, or fails, and we see which. The last line is a statement that
lands (the bluff was the weapon, the door was open). No "next level" teaser. `story-formula.md` "Endings".

## Safety and originality
Follow `monetization-policy.md`. No gore (a trap ends with the victim tumbling away, not hurt on screen), no real people
or brands, no retelling a specific film, game or web story. A well-known historical trick may inspire a tale, but write
the setting, the characters and the lines yourself, and log it as `Original fiction`.

## Spec header
`"series": "try-to-best", "style": "story", "format": "A" | "B", "transition": "cut"`; `sources.md` is
`Original fiction`. Cards: a title card at the start (`TRY TO BEST`) and, for format B, the last caption as the ending.
