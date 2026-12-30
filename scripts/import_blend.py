"""Split .blend model packs into one GLB per object and register them in engine/assets/manifest.json.

Needs Blender's Python module (`pip install "bpy>=5.0,<5.2"` in its own venv):
    <venv>/python -I scripts/import_blend.py [models_dir] [pack ...]

Packs live in <skill>/model/cgtrader/<pack>/ (archives already unpacked). Re-runnable.
Asset files are gitignored: the licences allow use in videos, not sharing the files.
"""
import json, re, sys
from pathlib import Path

import bpy
import mathutils

SKILL = Path(__file__).resolve().parent.parent
ASSETS = SKILL / "engine" / "assets"
MAX_TEX = 1024

# pack -> id prefix, .blend glob, how to cut it into models, scale into engine units
# split: "roots" = every top-level object, "children" = children of the single root,
#        "whole" = the whole file is one model
PACKS = {
    "furniture":   dict(prefix="fu", blend="**/furniturePackWithAlreadyTexturedObjects.blend", split="roots", skip=["Plane"], scale=1.15),
    "christmas":   dict(prefix="xm", blend="*.blend", split="children", scale=1.15),
    "living_room": dict(prefix="lr", blend="*.blend", split="roots", scale=2.8),     # modelled at about 1/3 size
    "boxes":       dict(prefix="bx", blend="*.blend", split="roots", scale=3.0),
    "dog_cat":     dict(prefix="pet", blend="**/SM_*.blend", split="whole", scale=0.75),
}


def under(o):
    return [o] + [d for c in o.children for d in under(c)]


def slug(s):
    return re.sub(r"[^a-z0-9]+", "_", s.lower().replace("sm_", "")).strip("_")


def fix_textures(folder):
    """Re-link images whose path is broken, and shrink the big ones."""
    files = {p.name.lower(): p for p in folder.rglob("*") if p.suffix.lower() in (".png", ".jpg", ".jpeg")}
    missing = []
    for im in bpy.data.images:
        if im.source != "FILE":
            continue
        if not im.packed_file and not Path(bpy.path.abspath(im.filepath)).is_file():
            name = Path(im.filepath.replace("\\", "/")).name.lower()
            hit = files.get(name) or (next(iter(files.values())) if len(files) == 1 else None)
            if not hit:
                missing.append(name or im.name)
                continue
            im.filepath = str(hit)
            im.reload()
        w, h = im.size
        if max(w, h) > MAX_TEX:
            k = MAX_TEX / max(w, h)
            im.scale(max(1, int(w * k)), max(1, int(h * k)))
            im.pack()
    return missing


def groups(spec, blend):
    scene = bpy.context.scene
    roots = [o for o in scene.objects if not o.parent and o.name not in spec.get("skip", [])]
    roots = [o for o in roots if any(x.type == "MESH" for x in under(o))]
    if spec["split"] == "whole":
        return [(blend.stem, [x for o in roots for x in under(o)])]
    if spec["split"] == "children":
        roots = [c for o in roots for c in o.children]
    return [(o.name, under(o)) for o in roots if any(x.type == "MESH" for x in under(o))]


def export(objs, dest):
    """Export objects with their footprint centred on the origin and standing on y = 0."""
    meshes = [o for o in objs if o.type == "MESH" and not o.hide_get()] or [o for o in objs if o.type == "MESH"]
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ mathutils.Vector(c) for o in meshes for c in o.bound_box]
    lo = [min(p[i] for p in pts) for i in range(3)]
    hi = [max(p[i] for p in pts) for i in range(3)]
    pivot = bpy.data.objects.new("pivot", None)
    bpy.context.scene.collection.objects.link(pivot)
    chosen = set(objs)
    tops = [o for o in objs if o.parent not in chosen]
    saved = [(o, o.parent, o.matrix_world.copy()) for o in tops]
    for o, _, mw in saved:
        o.parent = pivot
        o.matrix_world = mw
    pivot.location = (-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])
    for o in bpy.context.scene.objects:
        o.select_set(o in chosen or o == pivot)
    dest.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(dest), use_selection=True, export_format="GLB",
                              export_animations=False, export_apply=False)
    for o, parent, mw in saved:
        o.parent = parent
        o.matrix_world = mw
    bpy.data.objects.remove(pivot)
    return [round(h - l, 2) for h, l in zip(hi, lo)]


def main(argv):
    root = Path(argv[0]) if argv else SKILL / "model" / "cgtrader"
    mf = ASSETS / "manifest.json"
    man = json.loads(mf.read_text(encoding="utf-8"))
    for pack in argv[1:] or PACKS:
        spec = PACKS[pack]
        folder = root / pack
        blends = sorted(folder.glob(spec["blend"]))
        if not blends:
            print(f"skip {pack}: no .blend in {folder}")
            continue
        n = 0
        for blend in blends:
            bpy.ops.wm.open_mainfile(filepath=str(blend), use_scripts=False, load_ui=False)
            missing = fix_textures(folder)
            if missing:
                print(f"  {pack}: textures not found: {sorted(set(missing))[:6]}")
            for name, objs in groups(spec, blend):
                mid = f"{spec['prefix']}_{slug(name)}"
                rel = f"packs/cgtrader/{pack}/{mid}.glb"
                try:
                    size = export(objs, ASSETS / rel)
                except Exception as e:  # one broken object must not stop the pack
                    print(f"  {mid}: export failed: {e}")
                    continue
                man["models"][mid] = {"src": rel, "scale": spec["scale"], "license": "cgtrader-royalty-free-no-ai",
                                      "credit": f"CGTrader {pack} pack (see model/cgtrader/nguon.txt)"}
                print(f"  {mid} {size}")
                n += 1
        print(f"{pack}: {n} models")
    mf.write_text(json.dumps(man, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1:])
