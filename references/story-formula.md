# Story formula (true-story cartoon Shorts)

Length **60 s** including pauses, **180-200 words**, told by a gripping storyteller talking to a friend. Present tense,
contractions (it's, they'd, won't), and now and then straight to the viewer ("you"). No dates in the hook, at most one
name, one exact number in the setup. The structure stays the same six beats; the words get richer.

| Beat | Time | Words | What happens |
|---|---|---|---|
| 1. Hook | 0-5 s | 12-20 | A strange action with the reason hidden. ("Four soldiers just picked up a forty-ton tank.") |
| 2. Setup | 5-14 s | 25-32 | Who, where, the stakes, one exact number. Camera travels across the world. |
| 3. The mocker | 14-20 s | 15-22 | Someone laughs at the hero with one short sarcastic line (a close-up). The hero stays calm. |
| 4. Escalation | 20-43 s | 65-80 | It gets weirder three times (three steps of ~20-28 words); the mocker gets cockier each time. |
| 5. "You see," | 43-51 s | 22-28 | The trick explained once, through something the viewer has done themselves. |
| 6. Payoff | 51-60 s | 20-26 | The reveal lands on the mocker. The final line is the biggest reveal. No moral after it. |

For a 30 s video aim for 85-95 words, for 45 s 130-145 words (shrink every beat in proportion).

## Writing rules

**Rhythm.** Mix punches of 2-5 words with flowing sentences of 15-25 words. Never more than three sentences of the same
length in a row. Every beat has at least one short punch. Read it aloud in your head: no tongue-twisters, and no two
sentences in a row starting with the same word.

**Keep them watching.**
- End a beat on an open loop now and then ("But that's not the strange part.", "Then it gets weirder."): at most twice
  per video, worded differently each time.
- Concrete, sensory detail beats adjectives: the sound, the smell, the heat, the size compared with something familiar.
- One exact number plus one everyday comparison, so it can be pictured ("Two thousand tons of petrol, roughly an
  Olympic pool of it.").
- Call back an early detail in the last line (the hook's object, the mocker's words).
- Dialogue lines are short and in quotes, with a speaker the viewer can see: `The captain just says, "Give it a month."`
- Verbs do the work: "vanish", "drag", "pop up", "stack" instead of "is/has/there are" sentences.

**Vary the joins.** Each transition between beats uses a different turn of phrase, never repeated in one video:
"Here's the thing.", "So they try something stranger.", "Within a week…", "Then it gets weirder.", "Now picture this:",
"Meanwhile, on the other side…", "That's when someone notices…", "There's just one problem.", "By morning…",
"Nobody laughs for long."

**Never write** (filler and AI-sounding clichés): "Little did they know", "In a world where", "But here's where it gets
interesting", "This is the story of", "history was made", "changed everything forever", "the rest is history",
"buckle up", "let that sink in", "you won't believe". Use "incredible", "amazing", "shocking", "insane" at most once
per video, better never. No moral or lesson after the payoff. No date as the first words.

**Mechanics.**
- Write numbers the way they should be said when it matters ("forty-ton", "eleven hundred"); captions show what you write.
- Years as digits are fine ("1944"); spelled out ("nineteen forty-two") reads more naturally in the middle of a sentence.
  Listen once and spell out odd numbers if Chatterbox stumbles.
- Eleven v3 audio tags may be used sparingly for delivery: `[whispers]`, `[laughs]`, `[sarcastic]`, `[excited]`.
  They are spoken as direction and stripped from captions. Max 2-3 per video.
- Put a `[[MARK]]` where shots change: about every 10-18 words, always at a sentence or clause break, never inside a word.
- Pace: 180-200 words in 60 s is about 3.3 words per second, pauses included. Voice speed defaults to `chatterbox_speed` 1.08 and
  Kokoro `speed` 1.12 (`references/voice.md`). Listen to the Kokoro draft: if it runs over 60 s, cut words. Never push
  the speed above 1.15.

## Before and after

Too thin (old style: every sentence the same length, no picture, no pull):
> Four soldiers lift a tank. It is 1944. The army needs to fool the enemy. They have an idea. It is a secret.

Richer (rhythm, a concrete picture, an open loop):
> Four soldiers just picked up a forty-ton tank. With their bare hands. Somewhere behind them, a whole army is
> pretending to be somewhere it isn't, and the enemy is about to believe every second of it.

## Full example (198 words, 58 s with Kokoro at 1.12; facts from Operation Bertram, sourced in Wikipedia and HistoryOfWar.org)

Words per beat: HOOK 19 · SETUP 29 · MOCKER 21 · ESC1 27 · ESC2 21 · ESC3 30 · YOUSEE 27 · PAYOFF 24.

```
[[HOOK]] An army is building a water pipeline across the desert. It's made of junk, and it's going nowhere fast.
[[SETUP]] Egypt, nineteen forty-two. The British are about to attack, and enemy planes photograph every inch of sand. You can't hide an army out here. There's nothing to hide behind.
[[MOCKER]] Enemy pilots study the pipeline and do the maths. "Five miles a day? That thing won't be ready for weeks. Relax."
[[ESC1]] Here's the thing. The pipe is fake. It's crushed petrol cans. Each night, crews fill in yesterday's trench, dig a new stretch, and drag the pipe along.
[[ESC2]] So they try something stranger. Seven hundred and twenty-two tanks get light canvas shells that turn them into boring supply trucks.
[[ESC3]] Then it gets weirder. Two thousand tons of petrol, roughly an Olympic pool of it, vanish into slit trenches. Over seven hundred fake supply stacks pop up in the south.
[[YOUSEE]] You see, it's like a loading bar on your phone. At sixty percent, you don't grab your coat yet. The enemy reads that pipeline the same way.
[[PAYOFF]] On the twenty-third of October, the guns open fire. The pipeline still looks unfinished. And that pipe? It never carried a drop of water.
```

What makes it work: the hook hides why anyone would build junk; the setup states the stakes in one image
("nothing to hide behind"); the mocker's line is a plausible reading of the evidence, not an invented quote by a real
person; three escalations each add a bigger fake; the loading-bar comparison is something every viewer knows; the last
line calls back the hook's pipe.

## Shot planning (per beat)

- Hook: tight, dramatic, mid-action (prop animation + dust/sfx).
- Setup: one wide/high establishing shot of the world, then medium shots.
- Mocker: close-up, low angle, `smug`/`laugh` expression, maybe `point`.
- Escalation: same location, bigger each time (more props, crowd grows, sign counter changes).
- Reveal: the mocker's face changes (`changes` → `shocked`), crowd reacts, final hold ~1 s (`tail`).

## Finding stories (/findstory)

World History channel: `channel-world-history.md` has the pillars, the six-point idea filter, title patterns and the
do-not-remake list.

Good sources: odd military deceptions, economics paradoxes (Peltzman effect, cobra effect), inventions by
accident, historical pranks, animal behaviour, engineering tricks, sports loopholes, myths with a real origin.
Check each candidate has: a visual strange action, a doubter, a counter-intuitive mechanism, a satisfying reveal.

What is hot right now: `python <skill>/scripts/trends.py <out.json> [--geo US]` collects key-free signals:
- Wikipedia most-read and "on this day";
- Google Trends daily RSS;
- Reddit top posts of the week. Reddit needs a free script app in env `REDDIT_CLIENT_ID` / `REDDIT_CLIENT_SECRET`.
  Without it, search reddit.com by web search.

A hot topic is often a doorway to an older true story (a film in the news → the real event behind it). The dashboard's
"Tìm ý tưởng" tab runs this plus Claude and writes `ideas.json`.

Risk rules for ideas:
- Crime: prefer solved or historical cases. No gore, and respect victims. Mark it high when the investigation is
  ongoing, minors are involved, or the victims are recent.
- Living people and drama: at least warn. Use only facts confirmed by mainstream outlets and never speculate
  (defamation).
- Politics, health and money claims: warn.
- Drop anything that cannot be verified with 2 reliable sources.
