# Channel profile: Try to Best ("Try to Best")

**Only when the user picks "Try to Best".** Every other series (If One Day, In City, true stories) is unchanged and keeps
its own music and look. Original fiction, vertical 9:16, 35-60 seconds.

One series, two formats. The user says which one, or you choose by the story:

| format | reference look | length | words on screen | best for |
|---|---|---|---|---|
| **A. Boss vs Leader** | a crowd of white stick figures in a night castle: a **BOSS** above sets traps, a **LEADER** and a team below get past them | 35-45 s | almost none: the labels BOSS and LEADER only | a challenge run, a race of wits, team vs obstacles |
| **B. Captioned tale** | one or two white stick figures in a lit night setting; one large caption sentence per shot | 45-60 s | one short sentence per shot, low-centre, big | a clever plan, an underdog, a turn the viewer did not see |

## Shared look (both formats)
- **Characters: plain WHITE 3D stick figures, no face, no eyes.** `"characters": "stick3d"` and cast entries
  `{"color": "#f4f4f8", "stick": true}`: a round plain head, a thin stick body and thin limbs, a soft shadow. Only a coloured
  item tells them apart: `"signature": "scarf"` + `"signatureColor"` (turquoise, yellow = LEADER, purple = BOSS) or
  `"hat": "conical"`. A team in grey is a different `color`. No lettering on a body; BOSS and LEADER are `nametag` props.
  Do **not** use the chibi or painted-face characters for this series.
- **No voice-over, ever.** `"voice": {"provider": "none"}`: no TTS (no Kokoro, Chatterbox or VieNeu) and no narration. Music
  plus on-screen text carry the video. The script is only the timeline: `[[X]]` shot marks and `[[hold N]]` seconds.
- **No title card, no hook or question card, no Subscribe badge:** `"endcard": false`, `"cards"` empty.
- **Motion is the point:** nobody stands and slides. Every shot has the team `run`ning (`to` + `dur`, a few tenths of a
  second of delay between members so they do not move as one block), `jump`ping (`height`, `air`), `push`ing, `pull`ing,
  `fall`ing, `cheer`ing. A crowd is a set of named actors, not `crowds` (crowd members stand in place) - except for a
  still, watching crowd. Each obstacle has a wind-up, a visible impact and a result.
- **Camera:** continuous 3D, wide and following for A; in B close, low and tracking shots, fast cuts (one per sentence),
  and one wide shot near the end.

## Format A: Boss vs Leader (35-40 s)
Night castle `lib_castle_night`: blue-purple stone wall in two tiers. The BOSS (dark grey, tall, purple scarf) and 3-5 men
stand on the upper tier (the rampart); the LEADER (yellow scarf) and 5-6 men run along the lower tier. The only text is the
two small name tags. A wide side camera follows the team. Obstacles, each faster than the last: a big plank dropping, a
boulder (`boulder`), a fire pit with a plank bridge (`fire_pit` + `plank`), an iron gate (`portcullis`), a stone block
(`stone_block`) and a glowing door (`glow_door`) at the end. Working example: `examples/try-to-best-demo/`
(`make_spec.py` regenerates `spec.json`).

## Format B: captioned tale (45-55 s)
White stick figures in a lit night setting (one with a turquoise scarf, one with a conical hat), a city gate, a big drum,
lanterns, haze. Captions: `"captions": {"mode": "sentence", "font": "Cormorant Garamond Medium", "size": 100, "y": 0.13}`:
thin white serif English text, centred, about 13 % from the top, one short sentence (at most 7 words) per shot, with a soft
fade. Write an **original** story; never copy the plot of the reference video. Working example:
`examples/try-to-best-tale/`. Fonts live in `engine/assets/fonts` (not in git; the setup scripts fetch them).

## Music (fixed for this series)
One track for every Try to Best video: `music/video2_story.mp3`.
```json
"music": {"file": "music/video2_story.mp3"}
```
Copy the file into the project's `music/` folder first. With `voice.provider: "none"` the music is **not ducked**: it is
normalised and the final loudness is -14 LUFS (measured -13.9 on both demos, same as the track). It loops or fades out to
fit the video length. It is not used by any other series.

## Language
Format B captions are the story: English in `final_en.mp4`; the Vietnamese twin holds the same captions in Vietnamese
(`vi.script` with the same markers). Format A has only labels (`vi.texts`).

## Shape of an episode
| beat | share | what happens |
|---|---|---|
| Hook | 0-8 % | The odds, as a number or a picture ("100,000 were coming. Two were left."). |
| Try 1 | 8-35 % | The first try, the simplest answer. It works a little, or fails in a funny way. |
| Try 2 | 35-60 % | Bigger: a trap that needs two people, or a plan that needs nerve. |
| Try 3 | 60-85 % | The biggest, and the cost is visible. The hero uses the thing planted in Try 1. |
| Turn | 85-95 % | What the viewer did not expect: the bluff was the weapon, the boss was also a trap. |
| Out | last 2-3 s | One calm image and one line (a caption in B). No question card. |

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
`"series": "try-to-best", "style": "story", "format": "A" | "B", "characters": "stick3d", "voice": {"provider": "none"},
"music": {"file": "music/video2_story.mp3"}, "endcard": false, "transition": "cut"`; `sources.md` is `Original fiction`.
