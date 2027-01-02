# Two videos per script (English + Vietnamese)

**Since 2027-01-02 every render makes two videos from the same spec.json:** `final_en.mp4` (English voice, for the US channel;
`final.mp4` is the same file) and `final_vi.mp4` (Vietnamese VieNeu voice, Vietnamese captions, for the Vietnamese channel).
Same shots, worlds, characters, camera and music; only the words change. The English script stays the main one: write the
Vietnamese version as a `"vi"` block inside spec.json (full description at the top of `scripts/bilingual.py`):

```json
"vi": {"script": "[[A]] ... [[B]] ...",            // same [[markers]] in the same order; spoken Vietnamese with diacritics
       "voice": {"vieneu_voice": "Thiện Minh"},       // default Thiện Minh
       "cast": {"mia": {"vieneu_voice": "Mai Anh"}},
       "cards": [{"kind": "hook", "text": "NẾU MỘT NGÀY...", "from": "A", "to": "B"}],
       "texts": {"LEADER": "TRƯỞNG NHÓM"}}             // exact English text in signs / name tags -> Vietnamese
```
- Try to Best (no narration, `voice.provider: "none"`): the `vi` block only holds `texts` (and `cards`/`captions`; a captioned tale also
  gives `script` with the Vietnamese caption text). If no shot changes, the English shots are reused (no second 3D render).
- Other series: the voice timing differs, so the shots are rendered again with the Vietnamese timing. The Vietnamese voice is cached
  in `<project>/vi/build/`; `--skip-voice` reuses it only when the Vietnamese words did not change.
- `build.py <project> --lang en|vi|both` (default both). Without a `vi` block only the English video is made and
  `final_vi.skipped.txt` says why. The dashboard shows both (Tiếng Anh / Tiếng Việt) and downloads each.
- The older whole-Vietnamese mode below (`"lang": "vi"` on the project itself) still works for projects made that way.

# Vietnamese videos (`"lang": "vi"`)

Any series (If One Day, In City, Try to Best) can be made in Vietnamese. English stays the default: no `lang` key means
English, and nothing below changes an English video.

## Spec
```json
"lang": "vi"
```
That one key does three things:
1. **Voice:** the provider defaults to `vieneu` (VieNeu-TTS v3 Turbo, Apache-2.0, offline, CPU is enough). Chatterbox and
   Kokoro only speak English. Set it up once with `scripts/setup_vieneu.ps1` (Windows) or `scripts/setup_vieneu.sh`.
2. **Captions and cards:** the font becomes **Be Vietnam Pro**. Poppins and Archivo Black have no glyphs for letters like
   ơ ư ạ ấ ề ộ ữ ỵ, so they must not be used for Vietnamese text. Text on 3D signs falls back to Be Vietnam Pro by itself.
3. **Word times:** captions are aligned with multilingual whisper (`base`, language `vi`), not `base.en`.

## Voice settings
```json
"voice": {"vieneu_voice": "Thiện Minh", "vieneu_speed": 1.0, "ref_audio": null}
```
- `vieneu_voice`: a preset name. The model has 25 (North, Central, South; default `Thiện Minh`). List them with
  `Vieneu().list_preset_voices()` in the VieNeu venv.
- `ref_audio`: a clean 3-5 s wav to clone a voice. Only a recording the user owns or has rights to.
- Characters in `{{who: ...}}` lines: `cast.<who>.vieneu_voice` (or `ref_audio`); without it they get `Hải Đăng`, `Mai Anh`,
  `Phạm Tuyên`, `Ngọc Huyền` in order of first appearance. Give the narrator and the characters different voices.
- Tones (`tone`, `tones`) only change the pause after a sentence with this provider. Write the mood into the words and the
  punctuation. `[[hold N]]` works as before.

## Writing the script
- Write the whole script in Vietnamese with full diacritics, in spoken Vietnamese (short sentences, no written-style
  "tuy nhiên", "do đó"). Keep one idea per sentence; end every sentence with `.`, `?` or `!` (the voice is made sentence by
  sentence).
- Write numbers and units as words ("mười hai giờ", "ba mươi phút"), and spell out foreign names the way they are read.
- **Length:** one Vietnamese word is one syllable, so a line has more whitespace words than an English one. Plan by
  seconds, not by the English word counts: measure the first voice take, then trim or extend. The limits in seconds (never
  over 175 s for a long episode, 60-70 s for a true-story Short, 35-60 s for Try to Best) stay the same.
- **Opening question** (If One Day): "Nếu một ngày, bạn có thể tàng hình một giờ mỗi ngày... bạn sẽ làm gì?" as line 1.
  Cards: `"IF ONE DAY..."` becomes `"NẾU MỘT NGÀY..."` and `"WHAT WOULD YOU DO?"` becomes `"BẠN SẼ LÀM GÌ?"`. In City keeps its
  own card texts, translated the same way.
- `publish.json`: the title, description and tags in Vietnamese; the description still says it is fiction
  ("Truyện hư cấu.") and ends with the question; `ai_disclosure` as before.
- Captions: two or three words per group read well in Vietnamese. Keep the size the series uses; accents make the lines
  taller, so keep `y` at 0.70 or above.
- Hero and place names: Vietnamese first names are fine; keep the hero blocks of If One Day unchanged (Nova, Leo, Mia).

## Checks before a hand-over
1. Open three stills with accents in the caption and the card: the letters ơ, ư, ạ, ề, ữ must show, no boxes.
2. Listen to the first 20 s: numbers, names and the question must be read correctly.
3. Captions follow the voice (no drift after the middle of the video).
4. The policy gate and the episode-log row are written in English as before, with `lang: vi` in the row.
