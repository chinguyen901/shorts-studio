# Lessons from successful reference videos

Every video prompt reads this file. Each entry compares a video that did very well with one of ours and keeps only
the lessons that can be acted on. `scripts/analyze.py` measures a reference clip (cuts, shot lengths, brightness,
loudness) into `<data>/samples/<name>/profile.json`; `analyze.py --compare <project> <name>` scores one of our videos
against it. Add new lessons at the top.

## Two "story in actions" Shorts (74 s each): the current standard

Measured: 23 and 32 cuts a minute, mean brightness 0.44 and 0.52, no dark shots, 192 and 216 words a minute. Every
sentence is visible on screen, one place, things keep their state, a catchphrase, a twist. Where this differs from the
riskclip notes below (first shot, cut speed, 60 s), this section wins.

## riskclip (3 M views): police put spikes on steering wheels

Compared with "The Robbery That Became Scrap Paper". Loudness is equal (−14.2 LUFS). The gap is in the places below.

Measured by `analyze.py` (profile in `<data>/samples/riskclip`). "Before" is the old robbery video; "after" is the
rebuilt standard (`--compare`):

| measure | riskclip | robbery before | robbery after |
|---|---|---|---|
| shots, cuts a minute | 29, 28.9 | 20, ~20 | 28, 26.9 |
| first shot / cuts in the first 5 s | 0.9 s / 2 | 2.6 s / 1 | 0.5 s / 4 |
| mean / longest shot | 2.1 s / 7.1 s (an aerial flight) | 3.1 s / 8.4 s (static) | 2.2 s / 4.5 s |
| variety of shot length (cv) | 0.65 | low | 0.44 (still too even) |
| tight shots (close, detail, pov, ots) | 34 % | ~15 % | 54 % |
| brightness / contrast | 0.43 / 0.21 | dark at night | 0.41 / 0.23 |
| words a minute | 225 | ~185 | 186 (too slow) |

Still to fix in the next videos:
- **Vary the shot lengths more.** Use 0.7-1 s punches next to one 5-8 s camera flight.
- **Write denser scripts.** Do not speed the voice up instead.

1. **Story.**
   - The first line is a paradox that the viewer wants resolved, and the answer comes late.
   - The video leaves one concept the viewer can repeat to a friend.
   - It escalates three times, characters speak in their own voices, and the ending is a joke that calls back the
     opening.
   - Ours told the ending in line 2 ("the bank prints new money").
   - Rule: `story-formula.md` sections 1-5.
2. **Camera.**
   - It uses close detail shots (hands, objects), shots from a character's eyes, over-the-shoulder shots, top shots
     and low shots.
   - The opening cuts fast, several cuts in the first 5 s.
   - Ours mostly used medium shots at eye level, with even cut lengths throughout.
3. **Acting.**
   - People do things *with* objects: they push, count, load, hand over and hold up.
   - Two people react to each other.
   - Ours mostly had characters standing and gesturing.
4. **Sets.**
   - Rooms are full of objects (counters, shelves, screens, clutter).
   - Text lives on real things in the scene: a phone screen, a TV, a newspaper, a receipt, a running counter.
   - Ours had empty office walls with flat banners.
5. **Night.**
   - Night scenes are bright and readable: moonlit rims, pools of street light, lit windows.
   - Ours were dark and flat.

Also: the cast reads at a glance. Builds and silhouettes differ, and the hero has one signature detail.
