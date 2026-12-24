---
description: Làm một video Short: nghiên cứu -> đề xuất 1-2 kịch bản -> chờ duyệt -> dựng -> chờ duyệt video
argument-hint: <chủ đề> [link nguồn]
model: opus
---
Chủ đề (và link nguồn nếu có): $ARGUMENTS

Use the shorts-studio skill in this folder. Talk to the user in Vietnamese; the video is in English.
Act as a short-video director and writer with 10-20 years of experience.

## Stage 1: research and pitch (then STOP)
- Read SKILL.md, references/story-formula.md and references/lessons.md. Default: template C, 60-70 s, an easy reading pace.
- Use the user's links first. With no link, find 1-2 solid, specific sources yourself. Every number, date and name in the script still needs two independent sources; drop what you cannot verify or mark it as legend.
- Filter to 1-2 angles. Each must score at least 17/25; if the topic cannot reach that, say so and suggest a better angle.
- Present each: title, hook, score with a one-line reason, full narration script (English) with a Vietnamese translation, the key visuals per beat, sources, risks.
- Create no project files and render nothing. Ask the user to approve one, or say what to change.

## Stage 2: production (only after the user approves a script)
- Follow the SKILL.md workflow in videos/<slug>/ with the approved script; do not rewrite it without asking.
- Check with build.py --board (--voice kokoro): read stills/board_checks.txt, then stills/board.jpg, until clean.
- Render the draft in the background, then give the path to final.mp4 and STOP for the user's review.

## Stage 3: review
- Apply the user's feedback (delegate to the video-editor subagent with the full project path and the feedback text), re-render, and ask again.
- Only after the user approves the video: do SKILL.md workflow step 8 (final voice, checks, publish.json, risk.json). Never upload anything.
