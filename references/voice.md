# Voice

`scripts/tts.py` makes `build/voice.wav` plus per-word timings (`build/words.json`) for captions, shot starts and
lip-sync. Pick the provider with `"voice": {"provider": ...}` in spec.json or `--voice <provider>` on build.py.

| provider | licence / cost | when |
|---|---|---|
| `chatterbox` (default) | MIT, offline, free. OK for monetised YouTube | every final video |
| `kokoro` | Apache-2.0, offline, fast | quick drafts |
| `elevenlabs` | paid plan needed for commercial use (the free plan is not) | only if the user has a paid plan |

## Chatterbox (default)
Resemble AI's open model. It runs on the user's machine and needs no key. It lives in its own venv (Python 3.11 +
torch) that `scripts/setup.ps1` / `setup.sh` create. The first run downloads the model (~3 GB) from Hugging Face.

Where the big files go: `setup.ps1 -DataDir D:\ShortsStudio` puts the venv, the pip/HF/torch caches and the Kokoro
models there. It records the paths in `<skill>/voice_paths.json`, and `tts.py` and the dashboard read that file.
The env vars `CHATTERBOX_PY`, `HF_HOME` and `KOKORO_DIR` override it. Without `-DataDir`, files go to
`%USERPROFILE%\.shorts-studio`.

- Speed: with an NVIDIA GPU a 60 s Short takes under a minute. On CPU (measured: Intel i-series, ~1 min per 13 s of speech) it takes about 4-6 minutes. Because of that,
  draft with `--voice kokoro` and rebuild visuals with `--skip-voice`. The dashboard reuses the voice when only the
  visuals changed.
- How it works: each sentence is generated separately, silence is trimmed, and the sentences are joined with
  pauses (0.28 s after . ! ?). faster-whisper (`base.en`) then hears the words, and they are aligned back onto
  the script words. Captions keep the script's spelling, and words whisper missed are interpolated.
- Settings (in `voice`):
  - `exaggeration` 0.5 is neutral. Use 0.55-0.7 for lively storytelling. Above 0.8 it gets theatrical and speeds up.
  - `cfg_weight` 0.5 is the default. Lower it (0.3-0.4) if the delivery feels rushed at high exaggeration.
  - `temperature` 0.8. Lower it for steadier takes.
  - `seed` (e.g. 7) makes a take repeatable. Change it to get a different read of the same script.
  - `ref_audio` is a path to a clean ~10 s wav of one speaker (relative to the project) to clone that voice.
    Only use a recording the user owns or has rights to. Leave it `null` for the built-in voice.
  - `chatterbox_speed` changes the tempo after generation (ffmpeg atempo). Default 1.0: 185-220 words a minute, not
    rushed and not slow. A script that runs over 70 s gets cut; do not raise the speed to fit. Never above 1.15.
- Audio tags like `[excited]` are not understood. They are stripped. Use punctuation and `exaggeration` instead.
- English only. For Vietnamese use the `vieneu` provider (`"lang": "vi"`, see `vietnamese.md`).
- Output carries Resemble's inaudible Perth watermark. YouTube does not care.

## Tone (choose it for the story)
`"voice": {"tone": "curious", "tones": [{"at": "D", "tone": "suspense"}, {"at": "N", "tone": "playful"}]}`: the tone
changes at the shot mark and holds until the next one. A character line takes its own tone as `{{dad|sad: ...}}`
(Kokoro speed, pause and loudness), and `[[hold 1.5]]` adds silence (a mark written just before it, `[[M]] [[hold 1.5]]`,
starts its shot with the silence). Each sentence gets that tone's settings:

| tone | Chatterbox exaggeration / cfg / temp | Kokoro speed | pause after a sentence | use for |
|---|---|---|---|---|
| `neutral` | 0.5 / 0.5 / 0.8 | ×1.0 | 0.28 s | plain facts |
| `warm` | 0.55 / 0.5 / 0.8 | ×1.0 | 0.28 s | "you see," comparisons, people |
| `curious` | 0.6 / 0.45 / 0.8 | ×1.02 | 0.26 s | the hook, "here's the thing" |
| `suspense` | 0.42 / 0.6 / 0.7 | ×0.94 | 0.42 s | danger, hostages, the plan in the dark |
| `serious` | 0.4 / 0.55 / 0.7 | ×0.97 | 0.34 s | victims, consequences |
| `sad` | 0.4 / 0.6 / 0.7 | ×0.92 | 0.42 s | loss (rare) |
| `playful` | 0.72 / 0.4 / 0.85 | ×1.05 | 0.22 s | the reveal, the comic ending |
| `excited` | 0.82 / 0.35 / 0.85 | ×1.08 | 0.18 s | the big number, the heist pays off |
| `deadpan` | 0.3 / 0.6 / 0.6 | ×0.96 | 0.36 s | a dry one-liner before the punchline |

With `tone`/`tones` set, these replace `exaggeration`, `cfg_weight` and `temperature`; `chatterbox_speed` and the Kokoro
`speed` still set the overall pace. Slower tones add time: re-check the length (up to 70 s) after changing them.

## Writing for the voice (any provider)
- Punctuation shapes delivery: commas for small pauses, "…" for a beat, "?" lifts, short sentences hit harder.
- Sentences of 6-20 words sound best with Chatterbox. Very long sentences can drift or repeat, so split them.
- Keep one voice (same `ref_audio`/seed settings) for the whole channel.

## Kokoro (draft)
Installed by `setup.ps1` / `setup.sh` by default (skip with `-NoKokoro` / `--no-kokoro`). It needs
`kokoro-onnx` in the main python plus two model files in `<DataDir>\kokoro`. Select it with `"provider": "kokoro"`,
`--voice kokoro`, or the dashboard's draft tick box.
`"kokoro_voice": "am_puck"`, `speed` 1.12 (default). Timings are estimated from syllables.

## Character dialogue (Kokoro, one voice per character)
A line inside the script, `{{g1: Spend it slowly, lads.}}`, is spoken by cast member `g1` in its own Kokoro voice,
whatever provider reads the narration. `tts.py` makes the narration in one pass, cuts it at the word boundary, and
splices each line in with a short pause, matched to the narration's loudness. Set the voice in the cast:
`"cast": {"g1": {..., "voice": "bm_george", "voice_speed": 1.05, "caption": "#FFE680"}}`.

| voice | sounds like | good for |
|---|---|---|
| `am_michael` | American man, warm, middle-aged | boss, officer, dad |
| `am_fenrir` | American man, deep, rough | villain, tough guy |
| `am_eric` | American man, crisp | reporter, official |
| `am_puck` | American man, bright, playful | joker, young guy (the default narrator voice, avoid for lines) |
| `bm_george` | British man, older | British boss, banker, butler |
| `bm_lewis` | British man, deep | British police, soldier |
| `af_bella` | American woman, warm | mum, presenter |
| `af_nicole` | American woman, soft, close | secret, whisper |
| `af_sarah` | American woman, clear | officer, expert |
| `bf_emma` | British woman | British official, teacher |

Without a `voice`, cast members get distinct voices from this list in order. Lines for a British story use `bm_`/`bf_`.
Dialogue needs the Kokoro model files even when Chatterbox reads the narration.

## ElevenLabs (optional)
- Key: `ELEVENLABS_API_KEY` in the user's shell profile. Never put it in spec.json, a script, or the chat.
- `"voice": "Brian"` (name lookup) or `"voice_id"`. `eleven_v3` by default (stability snaps to 0.0/0.5/1.0), and it
  falls back to `eleven_multilingual_v2`. It uses `/with-timestamps`, so timings are exact. v3 audio tags work here.
- Commercial use (monetised channels) needs a paid ElevenLabs plan.
