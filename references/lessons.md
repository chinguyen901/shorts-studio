# Lessons from successful reference videos

Every video prompt reads this file. Each entry compares a video that did very well with one of ours and keeps only
the lessons that can be acted on. `scripts/analyze.py` measures a reference clip (cuts, shot lengths, brightness,
loudness) into `<data>/samples/<name>/profile.json`; `analyze.py --compare <project> <name>` scores one of our videos
against it. Add new lessons at the top.

## riskclip (3 M views): police put spikes on steering wheels

Compared with "The Robbery That Became Scrap Paper". Both are technically equal: −14.2 LUFS loudness and about 150
words a minute. The gap is in five places.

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
