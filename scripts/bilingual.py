#!/usr/bin/env python3
"""Every script renders two videos: English (final_en.mp4) and Vietnamese (final_vi.mp4).

The Vietnamese one is built from the SAME spec.json (same shots, worlds, characters, camera, music). Only the words change,
through an optional "vi" block in spec.json:

  "vi": {
    "script": "[[A]] Nếu một ngày ... [[B]] ...",          # same [[shot]] markers as the English script (required when the English video has a voice)
    "voice": {"vieneu_voice": "Thiện Minh"},                # default Thiện Minh (VieNeu); "ref_audio" / "vieneu_speed" also allowed
    "cast": {"mia": {"vieneu_voice": "Mai Anh"}},           # voices of {{who: ...}} characters
    "cards": [{"kind": "hook", "text": "NẾU MỘT NGÀY...", "from": "A", "to": "B"}],   # same times as spec.cards
    "captions": {},                                          # caption style overrides (font falls back to Be Vietnam Pro)
    "texts": {"LEADER": "TRƯỞNG NHÓM", "BOSS": "SẾP"}        # exact English text -> Vietnamese, in signs, name tags, cards (any "text" key)
  }

Series without narration (Try to Best: voice.provider "none", music + text only): the video has no voice, so the Vietnamese
video only swaps the text ("texts" / "cards" / "captions"). When no shot changes, the English shots are reused (no second 3D render).

build.py calls derive() after the English video; the result lives in <project>/vi/ (its own build folder) and is copied to
<project>/final_vi.mp4.
"""
import copy, json, pathlib, re, shutil

DEFAULT_VOICE = "Thiện Minh"
MARK = re.compile(r"\[\[\s*([A-Za-z0-9_]+)\s*\]\]")
# keys of the spec that only change the words (everything else must stay identical for the shots to be reused)
WORD_KEYS = ("script", "voice", "cast", "captions", "cards", "output", "lang", "vi", "title")


def silent(spec):
    return (spec.get("voice") or {}).get("provider") == "none"


def marks(script):
    return [m for m in MARK.findall(script or "") if not m.lower().startswith("hold")]


def translate_texts(node, texts):
    """Replace every "text"/"label" string that has an exact entry in texts (walks dicts and lists)."""
    n = 0
    if isinstance(node, dict):
        for k, v in node.items():
            if k in ("text", "label") and isinstance(v, str) and v in texts: node[k] = texts[v]; n += 1
            else: n += translate_texts(v, texts)
    elif isinstance(node, list):
        for v in node: n += translate_texts(v, texts)
    return n


def derive(proj):
    """spec.json + its "vi" block -> the Vietnamese spec (dict), or (None, reason) when there is nothing to make."""
    proj = pathlib.Path(proj)
    spec = json.loads((proj / "spec.json").read_text(encoding="utf-8-sig"))
    if spec.get("lang") == "vi": return None, "the project itself is Vietnamese"
    vi = spec.get("vi")
    if not isinstance(vi, dict): return None, 'spec.json has no "vi" block (Vietnamese script, texts, voice)'
    s = copy.deepcopy(spec); s.pop("vi", None)
    texts = vi.get("texts") or {}
    body = {k: s[k] for k in s if k not in WORD_KEYS}
    changed = translate_texts(body, texts) if texts else 0
    s.update(body)
    s["lang"], s["output"] = "vi", "final_vi"
    if vi.get("title"): s["title"] = vi["title"]
    if silent(spec):
        s["voice"] = {"provider": "none"}
        if vi.get("script"):   # a captioned tale (captions.mode "sentence") reads its text on screen: Vietnamese words, same markers
            if marks(vi["script"]) != marks(spec.get("script")):
                return None, f'"vi.script" must have the same [[shot]] markers in the same order as "script": {marks(spec.get("script"))} vs {marks(vi["script"])}'
            s["script"] = vi["script"]
    else:
        if not vi.get("script"): return None, 'the "vi" block has no "script" (the English video has a voice)'
        if marks(vi["script"]) != marks(spec.get("script")):
            return None, f'"vi.script" must have the same [[shot]] markers in the same order as "script": {marks(spec.get("script"))} vs {marks(vi["script"])}'
        s["script"] = vi["script"]
        v = {"provider": "vieneu", "vieneu_voice": DEFAULT_VOICE}
        v.update({k: x for k, x in (vi.get("voice") or {}).items() if x is not None})
        v["provider"] = "vieneu"; s["voice"] = v
        cast = s.get("cast") or {}
        for who, c in cast.items():
            if not isinstance(c, dict): continue
            for k in ("voice", "voice_speed"): c.pop(k, None)   # English (Chatterbox) voice settings do not apply
            c.update(((vi.get("cast") or {}).get(who)) or {})
    cards = vi.get("cards")
    if cards is None and spec.get("cards"):
        cards = copy.deepcopy(spec["cards"]); translate_texts(cards, texts)
    if cards is not None: s["cards"] = cards
    if vi.get("captions"): s["captions"] = {**(s.get("captions") or {}), **vi["captions"]}
    m = s.get("music") or {}
    if isinstance(m.get("file"), str) and not pathlib.Path(m["file"]).is_absolute():   # the derived project lives in <project>/vi/
        for base in (proj, proj.parent, pathlib.Path(__file__).resolve().parent.parent, pathlib.Path(__file__).resolve().parent.parent / "assets" / "music"):
            if (base / m["file"]).exists(): m["file"] = str((base / m["file"]).resolve()); break
    s["_vi_shots_changed"] = bool(changed)   # texts inside the 3D shots changed: the English shots cannot be reused
    return s, ""


def prepare(proj):
    """Write <proj>/vi/spec.json (+ custom.js). Returns (vi_dir, reuse_shots) or (None, reason)."""
    proj = pathlib.Path(proj)
    s, why = derive(proj)
    if s is None: return None, why
    d = proj / "vi"; d.mkdir(exist_ok=True)
    changed = s.pop("_vi_shots_changed")
    (d / "spec.json").write_text(json.dumps(s, ensure_ascii=False, indent=1), encoding="utf-8")
    for extra in ("custom.js",):
        if (proj / extra).exists(): shutil.copy2(proj / extra, d / extra)
    return d, (not changed and silent(s))
