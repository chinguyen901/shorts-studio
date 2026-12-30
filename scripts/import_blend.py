"""Split .blend model packs into one GLB per object and register them in engine/assets/manifest.json.

Needs Blender's Python module (`pip install "bpy>=5.0,<5.2"` in its own venv):
    <venv>/python -I scripts/import_blend.py [models_dir] [pack ...]

The "cars" pack is one .blend beside the cgtrader folder (<skill>/model/).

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
    "construction": dict(prefix="cs", blend="**/construction_props.blend", split="roots", skip=["studio_ground"], scale=1.0),
    "cars":        dict(prefix="car", blend="011.+LowPoly_Cars_01_blend.blend", folder="..", split="cars", scale=1.2),
}

# The car pack paints every part by pointing its UVs at one cell of a 32x32 palette image that was not shipped.
# Each known cell becomes a flat material instead; a car's own largest cell is its paint ("Car_Color", repaintable).
CAR_CELLS = {
    "Car_Glass": [(14, 15), (23, 5), (23, 4), (22, 3)],
    "Car_Tyre":  [(26, 2), (28, 2), (27, 1)],
    "Car_Rim":   [(16, 2), (20, 2), (21, 3), (18, 2)],
    "Car_Trim":  [(26, 3), (24, 1), (23, 2)],
    "Car_Lamp":  [(8, 28), (8, 30), (7, 29)],
}
CAR_LOOK = {"Car_Glass": ("#24364f", 0.1, 0), "Car_Tyre": ("#141519", 0.9, 0), "Car_Rim": ("#b8bfc9", 0.35, 0),
            "Car_Trim": ("#2b2f37", 0.7, 0), "Car_Lamp": ("#ffd27a", 0.4, 2.0), "Car_Metal": ("#8d939c", 0.6, 0)}
CAR_PAINT = ["#c8303c", "#2f6fd0", "#e8b12e", "#2f9e6e", "#e6e3da", "#7a4fc0", "#e0662a", "#31363f", "#3aa6b9", "#9e2b4f"]


def under(o):
    # "-colonly" children are game collision boxes, not something to draw
    return [o] + [d for c in o.children if "colonly" not in c.name for d in under(c)]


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


def linear(hexcolor):
    return [(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4)
            for v in (int(hexcolor[i:i + 2], 16) / 255 for i in (1, 3, 5))] + [1.0]


def flat_material(name, color, rough=0.5, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = linear(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = 0.0
    if glow:
        b.inputs["Emission Color"].default_value = linear(color)
        b.inputs["Emission Strength"].default_value = glow
    return m


def cars():
    """One entry per vehicle: parts sharing a parent belong together, loose wheels on display are left out."""
    found = {}
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        xs = [(o.matrix_world @ mathutils.Vector(c)).x for c in o.bound_box]
        if not o.parent and max(xs) - min(xs) < 1.2:
            continue
        found.setdefault(o.parent.name if o.parent else o.name, []).append(o)
    count, out = {}, []
    for key, objs in sorted(found.items()):
        pts = [o.matrix_world @ mathutils.Vector(c) for o in objs for c in o.bound_box]
        length = max(max(p[i] for p in pts) - min(p[i] for p in pts) for i in (0, 1))
        kind = "tractor" if key.startswith("tractor") else "truck" if length > 8 else "sedan" if length > 4.6 else "car"
        count[kind] = count.get(kind, 0) + 1
        out.append((f"{kind}_{count[kind]:02d}", objs))
    return out


def paint_car(objs, color, shared):
    pts = [(o.matrix_world @ mathutils.Vector(c)).z for o in objs for c in o.bound_box]
    lo, height = min(pts), (max(pts) - min(pts)) or 1
    cell = {c: name for name, cells in CAR_CELLS.items() for c in cells}
    area, faces = {}, []
    for o in objs:
        uv = o.data.uv_layers.active.uv
        for p in o.data.polygons:
            d = uv[p.loop_start].vector
            c = (int(d.x * 32), int(d.y * 32))
            faces.append((o, p.index, c))
            if c not in cell and ((o.matrix_world @ p.center).z - lo) / height > 0.4:
                area[c] = area.get(c, 0) + p.area
    body = max(area, key=area.get) if area else None
    mats = dict(shared, Car_Color=flat_material("Car_Color", color, 0.35))
    names = list(mats)
    for o in objs:
        o.data = o.data.copy()
        o.data.materials.clear()
        for n in names:
            o.data.materials.append(mats[n])
    for o, i, c in faces:
        name = "Car_Color" if c == body else "Car_Tyre" if c == (27, 3) else cell.get(c, "Car_Metal")
        o.data.polygons[i].material_index = names.index(name)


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
        folder = root / spec.get("folder", pack)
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
            is_car = spec["split"] == "cars"
            shared = {n: flat_material(n, *v) for n, v in CAR_LOOK.items()} if is_car else {}
            for name, objs in (cars() if is_car else groups(spec, blend)):
                if is_car:
                    paint_car(objs, CAR_PAINT[n % len(CAR_PAINT)], shared)
                mid = f"{spec['prefix']}_{slug(name)}"
                rel = f"packs/cgtrader/{pack}/{mid}.glb"
                try:
                    size = export(objs, ASSETS / rel)
                except Exception as e:  # one broken object must not stop the pack
                    print(f"  {mid}: export failed: {e}")
                    continue
                man["models"][mid] = {"src": rel, "scale": spec["scale"], "license": "cgtrader-royalty-free-no-ai",
                                      "credit": f"CGTrader {pack} pack (see model/cgtrader/nguon.txt)"}
                if is_car:  # front is checked in the engine; "materials" lets a set repaint Car_Color
                    man["models"][mid].update(front="+x" if size[0] > size[1] else "+z", materials="flat")
                print(f"  {mid} {size}")
                n += 1
        print(f"{pack}: {n} models")
    mf.write_text(json.dumps(man, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1:])
