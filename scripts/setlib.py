"""The set library: engine/library (built in) and engine/library/saved (sets the user kept from earlier videos).

  python setlib.py                                        list every set
  python setlib.py <project> <theme> <name> "<what it shows>"   keep a theme of the project's custom.js as lib_<name>
"""
import json, re, sys
from pathlib import Path

LIB = Path(__file__).resolve().parent.parent / "engine" / "library"


def _index(folder):
    try: return json.loads((folder / "index.json").read_text(encoding="utf-8"))
    except (OSError, ValueError): return []


def listing():
    """[(theme name, one-line description)] of every set a spec can use."""
    return [(n, d) for f in (LIB, LIB / "saved") for item in _index(f) for n, d in (item.get("themes") or {}).items()]


def project_sets(proj):
    """Themes the project defines in its own custom.js and uses in spec.json: the ones that can be kept."""
    proj = Path(proj)
    try:
        code = (proj / "custom.js").read_text(encoding="utf-8")
        worlds = json.loads((proj / "spec.json").read_text(encoding="utf-8")).get("worlds") or {}
    except (OSError, ValueError): return []
    used = {w.get("theme") for w in worlds.values() if isinstance(w, dict)}
    return sorted(n for n in set(re.findall(r"THEMES(?:\.|\[['\"])(\w+)(?:['\"]\])?\s*=(?!=)", code)) if n in used)


def save(proj, theme, name, about):
    """Copy the project's custom.js into the library and expose one of its themes as lib_<name>."""
    proj = Path(proj)
    name = re.sub(r"[^a-z0-9]+", "_", str(name or "").lower()).strip("_")[:40]
    about = " ".join(str(about or "").split())[:200]
    if not name: raise ValueError("Tên bối cảnh cần có chữ cái hoặc số (không dấu)")
    if not about: raise ValueError("Hãy mô tả ngắn bối cảnh để lần sau Claude biết lúc nào dùng")
    if theme not in project_sets(proj): raise ValueError("Không tìm thấy bối cảnh này trong video")
    code = (proj / "custom.js").read_text(encoding="utf-8")
    if re.search(r"(?:from|import)\s*\(?\s*['\"]\.", code): raise ValueError("custom.js đang gọi file khác trong dự án nên chưa lưu được")
    saved = LIB / "saved"; saved.mkdir(parents=True, exist_ok=True)
    full = "lib_" + name
    if full in (n for item in _index(LIB) for n in item.get("themes") or {}): raise ValueError("Tên này trùng bối cảnh có sẵn")
    (saved / f"{name}.src.js").write_text(code, encoding="utf-8")
    (saved / f"{name}.js").write_text(
        f"// {full}: kept from the video '{proj.name}'\nimport src from './{name}.src.js';\n"
        "export default async function (ctx) {\n"
        "  const own = Object.create(ctx.THEMES);\n"
        "  await src({ ...ctx, THEMES: own });\n"
        f"  ctx.THEMES.{full} = own[{json.dumps(theme)}];\n"
        "}\n", encoding="utf-8")
    items = [i for i in _index(saved) if i.get("file") != f"{name}.js"] + [{"file": f"{name}.js", "themes": {full: about}}]
    (saved / "index.json").write_text(json.dumps(items, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    return full


def prompt_text():
    """The short list given to Claude when it builds a video."""
    return ("Ready-made sets (use as a world's \"theme\" when one fits the story; write a custom set only when none does; "
            "options and anchors as described): " + "; ".join(f"{n} = {d}" for n, d in listing()) + ".")


if __name__ == "__main__":
    if len(sys.argv) == 5: print("saved", save(*sys.argv[1:5]))
    else: print("\n".join(f"{n}: {d}" for n, d in listing()))
