# Story formula (story cartoon Shorts)

**Every script must close its story: see "Endings" below.** 

**Which part applies:** the default series is **If One Day** (fiction, 2-3 minutes): use `channel-what-if.md` and
**template E**. In City episodes use `channel-in-city.md` and **template D**. D and E replace the length, fact and ending
rules of the 60-70 s templates. A, B and C are for true-story Shorts.

Length **60-70 s** including pauses, **200-235 words**, read at an easy 185-220 words a minute, told by a gripping storyteller talking to a friend. Present tense,
contractions (it's, they'd, won't), and now and then straight to the viewer ("you"). No dates in the hook, at most one
name, one exact number in the setup.

What a 3-million-view Short does that a flat one does not (learned from a reference clip, `references/lessons.md`):
the first line is a paradox the viewer must resolve, the answer stays hidden until about three quarters in, the story
leaves the viewer with an idea they can repeat to a friend, it escalates three times, characters speak in their own
voices, and the last line is a joke that calls back the opening.

## 1. Score the story before writing (gate)

Score every candidate 1-5 on five points. **Write only stories with 17/25 or more**; below that, find a different angle
on the same facts and score again (the angle usually matters more than the facts).

| Point | 1 | 5 |
|---|---|---|
| Relatable | needs special knowledge | everyday thing (keys, queues, a phone, money, traffic) |
| Paradox | a plain sequence of events | "the fix made it worse", "they won by losing", an obvious move that fails |
| Strange picture | talking heads | an image nobody has seen (spikes on steering wheels, a fake pipeline) |
| Debate | everyone agrees | viewers will argue in the comments ("genius" vs "insane") |
| Takeaway concept | nothing to repeat | one named idea the viewer can explain to a friend (cobra effect, "make it worthless") |

Example. "Gang robs a bank, bank prints new money": relatable 3, paradox 3, picture 3, debate 2, concept 2 = 13, too
weak. New angle: **"If you can't get it back, make it worthless"**: relatable 4 (changing the locks), paradox 4
(stolen and worthless, nobody touched it), picture 3, debate 3, concept 5 = **19**. Write that one.

## 2. Hook rules

- Line 1 is a **paradox or a question**, never the answer: "A gang steals twenty-six and a half million pounds. Weeks
  later, most of it is worthless, and nobody ever touched it." Not: "...and the bank prints new money to make it useless."
- **Hide the answer until 70-80 % of the video** (`reveal_at` in `story.json`). Everything before it builds the question.
- **Shot 1 is already in motion:** the problem happens on screen while the first line is said (template C: up to 4.5 s).
  Templates A and B: under 1.2 s, then at least two more cuts inside the first 5 s.
- No date, no name, no "this is the story of" in the first line.

## 3. Three templates

**C. Story in actions (the default).** The viewer could follow it with the sound off.
- **Every sentence is something we can see:** someone does it, or a thing changes. No sentence that only explains.
- **One main place** with 2-3 corners of it. Things keep their state (the missing slice is still missing).
- **A simple want and an obstacle**, then **three escalations**, each visibly bigger than the last.
- **A catchphrase** the character says in their own voice 2-3 times; the last time it means something new.
- **A twist** at 70-85 % that the pictures had prepared, then an ending that loops back to the first shot.

True stories are told this way too (facts still need two sources). A topic with nothing to check may be an original
story: say it is fiction. Never copy another channel's story or set-up.

| Beat | Share | What happens |
|---|---|---|
| Problem | 0-10 % | It happens on screen; who did it is hidden. Catchphrase. |
| Try 1, 2, 3 | 10-60 % | A bigger fix each time, the same result, one new funny detail each. |
| The night / the moment | 60-70 % | Short punches, 2-4 words each, while something approaches. |
| Twist | 70-85 % | Who or what it really was. |
| New order + loop | 85-100 % | What they do with it, then the opening image and the catchphrase again. |

Example (195 words, 61 s, `examples/junes-cake`): "Every morning, one slice of her cake is gone." → the slam and
"Nobody touches my cake!" → a bigger cake with a cow bell → a car-sized cake with mousetraps and a nervous goose → a
cake taller than the house with a moat and a tower → at midnight someone walks in: it is June, sleepwalking → she sells
tickets → she wakes up rich and slams the table.

Use A or B when the story is an idea or a feud that needs explaining:

**A. Six beats (a story with a doubter):** the table below. Use it when the story has a hero, a mocker and a twist.

**B. Concept explainer (a strange solution to a common problem):** use it when the story teaches an idea.

| Beat | Share | What happens |
|---|---|---|
| Paradox hook | 0-8 % | The strange result, the cause hidden. |
| Setup | 8-25 % | Where, who, the problem everyone knows. |
| Three escalations | 25-70 % | The obvious fixes fail or the problem gets bigger, three times. 1-2 lines of **character dialogue** here (the doubter, the boss, the victim). |
| Reveal | 70-80 % | The strange solution, spoken by a character if possible. One visible reward (a counter, a pile, a colour change). |
| "You see," | 80-90 % | The concept in everyday words, with one comparison the viewer has lived. 2-3 quick examples are fine. |
| Comic callback | 90-100 % | A joke that turns the opening line or the dialogue line around. No moral. |

**D. City story (In City, 2-3 minutes).** Original fiction told as "I", present tense. Default **about 2 minutes,
330-380 words**; up to 170 s (470-510 words) when the story earns it; never over 175 s, the render must stay under
3 minutes. Never pad: a new event or clue at least every 12 seconds, or cut.

| Beat | Share | What happens |
|---|---|---|
| The wrong thing | 0-5 % | It happens on screen while line 1 is said. |
| Normal life | 5-15 % | Who I am, why I am here, the rule. |
| Escalation 1, 2 | 15-45 % | A clue each time, each bigger. |
| Mid turn | 45-55 % | What we believed is wrong. This holds the viewer past the first minute. |
| Escalation 3 + choice | 55-75 % | Worse, and I have to decide. |
| Truth | 75-90 % | The twist that was planted in the first 20 %. |
| Aftertaste | 90-100 % | Back to the first image, which now means something else. |

| genre | ending | cuts / words a minute | music and voice | light |
|---|---|---|---|---|
| `mystery` | answered, one thread left open | 16-30 / 160-200 | curious → mystic → tense; `curious`, `suspense` | dim but readable |
| `horror` | a quiet, wrong last image; no jump-scare noise wall | 16-30 / 160-200 | mystic → tense, a `drop` before the truth; `suspense` | darker, one warm lamp |
| `comedy` | the absurd truth and a callback joke | 20-34 / 185-220 | playful → curious → playful; `playful`, `deadpan` | bright night |

**Score for template D** (1-5 each, 17/25 to pass), written to `story.json` with the keys the dashboard reads:
`relatable` (a place everyone knows), `paradox` (how impossible the wrong thing is), `picture` (an image to
remember), `debate` (how much it escalates), `concept` (how well the planted twist pays off). `template`: "city",
`reveal_at` 0.75-0.9.

Ideas, safety and the narrator's look: `channel-in-city.md`.

**E. If One Day (the default series, 2-3 minutes).** Original fiction from one title, directed by
`references/director.md`. About 2 minutes, 260-340 words plus silences; up to 170 s when the story earns it; never over
175 s. A new event at least every 12 seconds. Cuts 14-30 a minute, 165-205 words a minute (silences not counted). The beat table, cards and endings are in `channel-what-if.md`.

**Score for template E** (1-5 each, 17/25 to pass), in `story.json`: `relatable` (anyone has wished for it or feared it),
`paradox` (the limit or turn makes the wish backfire), `picture` (an image to remember), `debate` (the final choice splits
viewers), `concept` (how well the planted turn pays off). `template`: "what-if", `hook_type`: "question",
`reveal_at` 0.65-0.85.

**F. Try to Best (only when the user picks it, 35-60 s).** Profile and both formats in `channel-try-to-best.md`. Hook with
the odds in one line, three tries each visibly bigger, a turn where wit or teamwork wins, a calm last image. Format A:
3-5 obstacles, about 10 words of text in total; format B: 8-12 caption sentences of at most 7 words each, about 100-140
words. **Score** (1-5 each, 17/25 to pass) in `story.json`: `odds`, `escalation`, `picture`, `twist`, `wit`.
`template`: "try-to-best", `reveal_at` 0.85-0.95.

## 4. Character dialogue

Characters speak their own lines in their own voices: `{{g1: Spend it slowly, lads.}}` in the script. `g1` is a cast id;
give it a Kokoro voice in the cast (`"voice": "am_michael"`, list in `references/voice.md`). The narrator stays on the
main voice. Rules:
- True-story Shorts: 1-2 lines per video, 3-10 words each. Story series (D and E): 8-14 lines, 35-45 % of the words
  (`references/director.md`). Every speaker is visible in that shot (put the line inside that shot's mark).
- A line can carry a tone, `{{dad|sad: ...}}`, and `[[hold 1.5]]` in the script adds silence (`references/director.md`).
- A line is something a person in that role would plausibly say, never an invented quote by a real, named person.
- The best line is the one the ending can turn around ("Spend it slowly" → "Turns out, slowly was too slow").
- The speaker's mouth moves on its own voice; captions show the line in quotes, in its own colour (`cast.<id>.caption`).

## 5. story.json (write it next to spec.json)

```json
{"score": {"relatable": 4, "paradox": 4, "picture": 3, "debate": 3, "concept": 5}, "total": 19,
 "concept": "If you can't get it back, make it worthless", "template": "explainer",
 "hook_type": "paradox", "reveal_at": 0.68}
```

`hook_type`: `paradox`, `question` or `other`. `reveal_at`: share of the script's words before the answer is first
said. The dashboard warns when the total is under 17, the hook is `other`, `reveal_at` is under 0.65, or shot 1 is
longer than 1.2 s (4.5 s with `"style": "story"`).

## Six-beat template

| Beat | Time | Words | What happens |
|---|---|---|---|
| 1. Hook | 0-5 s | 12-20 | A strange action with the reason hidden. ("Four soldiers just picked up a forty-ton tank.") |
| 2. Setup | 5-14 s | 25-32 | Who, where, the stakes, one exact number. Camera travels across the world. |
| 3. The mocker | 14-20 s | 15-22 | Someone laughs at the hero with one short sarcastic line (a close-up). The hero stays calm. |
| 4. Escalation | 20-43 s | 65-80 | It gets weirder three times (three steps of ~20-28 words); the mocker gets cockier each time. |
| 5. "You see," | 43-51 s | 22-28 | The trick explained once, through something the viewer has done themselves. |
| 6. Payoff | 51-60 s | 20-26 | The reveal lands on the mocker. The final line is the biggest reveal. No moral after it. |

For a 30 s video aim for 95-105 words, for 45 s 145-160 words; 200-235 for 60-70 s (scale every beat in proportion).

## Endings (every script, every series, English and Vietnamese)
A story that stops is not a story that ends. The viewer must leave knowing how it turned out.
- **Close the story in the last 10-15 %.** The problem from the hook is solved or lost, the planted twist is paid off, and
  the viewer can say in one sentence "what happened in the end". Write that sentence first (`"ending"` in `story.json`).
- **The last line is a statement, not a question.** No unanswered question, no "...", no "to be continued", no "part two",
  no "next time". A cliffhanger is a missing ending, and each episode stands alone.
- **Last beat = the result seen on screen + one line that lands** (a callback to line 1, the catchphrase with a new
  meaning, or the cost/reward in a number). One calm final image; no new clue, no new character, no new problem.
- **Mystery and horror** may leave the city's hidden pattern (13:07) unexplained, never the episode's own problem: what
  happened to the narrator and to the person he was helping is shown.
- **If One Day:** the hero's choice and its consequence are shown *before* the closing question "So... what would you
  do?". The question is an invitation, not a replacement for the ending.
- **True stories:** end on the outcome (what it led to, what it cost, what is still there today), then the callback.
  Not on a question, an aside, or a caveat about sources. No moral after the payoff.
- Every thread that opened is closed (a friend who was hurt, a lost object, a promise).
`check`: `scripts/checks.py` reports `ending: open-question | cliffhanger | no-ending` and the dashboard shows it in the
review. Fix the script, do not silence the check.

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
- Dialogue: short lines spoken by the character in their own voice, `{{captain: Give it a month.}}` (section 4).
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
- Pace: 200-235 words in 60-70 s, 185-220 words a minute. `chatterbox_speed` 1.0 (`references/voice.md`). If it runs
  over 70 s, cut words; never raise the voice speed to fit, and never stretch a thin story to fill time.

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

## Full example, concept explainer (189 words, `examples/robbery-standard`)

Score 19/25, concept "if you can't get it back, make it worthless", reveal at 0.68, two dialogue lines.

```
[[A]] A gang steals twenty-six and a half million pounds. 
[[B]] Weeks later, most of it is worthless, and nobody ever touched it. 
[[C]] Belfast, December 2004. 
[[D]] Masked men turn up at the homes of two Northern Bank workers and hold their families hostage. 
[[E]] The next evening, one worker gets the call: load the cash. 
[[F]] So they load it themselves, trolley after trolley, 
[[G]] into a plain white van. 
[[H]] It drives off… and comes back for a second load. 
[[I]] Twenty-six and a half million. Gone. 
[[J]] {{g1: Spend it slowly, lads.}} 
[[K]] Police search farms, garages and vans. Not one note turns up. The gang must be laughing. 
[[L]] Here's the thing. Over sixteen million of it is brand-new Northern Bank notes, the kind you only see in Northern Ireland. So the boss makes a strange call. 
[[M]] {{boss: We can't chase the robbers. So we chase the paper.}} 
[[N]] Every note gets recalled: new colours, new logo, new serials. 
[[O]] The brown ten turns green. 
[[P]] The purple twenty, blue. 
[[Q]] You see, it's like changing the locks after a burglar steals your keys. 
[[R]] Their keys open nothing. 
[[S]] And the gang's fortune? 
[[T]] Very expensive scrap paper. Turns out, slowly was too slow.
```

What makes it work: line 1 is a paradox (stolen, worthless, untouched) that only the bank's plan resolves; the plan is
held back while the robbery escalates (hostages, two van loads, a nationwide search); the gang's line "Spend it slowly"
is turned around by the last line; the locks-and-keys comparison is the takeaway viewers repeat.

## Shot planning (per beat)

- Hook: the problem mid-action (prop animation + sfx); template C may hold it up to 4.5 s, A and B under 1.2 s.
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
Score each one with the table in section 1 and show the score; drop anything under 17/25 or re-angle it.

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
