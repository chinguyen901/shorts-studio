#!/usr/bin/env python3
"""Copy downloaded model packs into the asset library and list them in engine/assets/manifest.json.

  python import_pack.py                     # looks in <skill>/model
  python import_pack.py <folder> [...]      # folders (or zip files) you downloaded

Packs it knows:
  ithappy "Cartoon City Free" (the Godot download): ids "ic_<name>". Free for videos, but the files themselves must
    never be shared (ithappystudios.com/free-asset-usage-policy), so they stay out of git.
  Kenney "City Kit Suburban" (kenney.nl/assets/city-kit-suburban, CC0): ids "ks_<name>". Download it in a browser and
    put the zip (or the unpacked folder) in <skill>/model, then run this again.

Only .glb meshes, textures and material text files are read; nothing in the download is executed.
"""
import json, pathlib, re, shutil, sys, tempfile, zipfile

SKILL = pathlib.Path(__file__).resolve().parent.parent
ASSETS = SKILL / "engine" / "assets"
SCALE = 1.4     # characters are about 2.5 m tall: models made to real size are enlarged to match


def res_file(root, res):
    """'res://ithappy/cartoon_city_free/x' -> the file inside root (the cartoon_city_free folder), or None."""
    p = root / res.split("cartoon_city_free/", 1)[-1]
    return p if p.resolve().is_relative_to(root.resolve()) else None


def godot_material(root, path, out):
    """A Godot StandardMaterial3D (.tres) as the few values the engine applies. Copies the textures it names."""
    text = path.read_text(encoding="utf-8")
    ext = {m[1]: m[0] for m in re.findall(r'\[ext_resource [^\]]*?path="([^"]+)" id="([^"]+)"\]', text)}
    name = re.search(r'resource_name = "([^"]+)"', text)
    body = dict(re.findall(r"^(\w+) = (.+)$", text, re.M))
    mat = {}

    def tex(key):
        ref = re.match(r'ExtResource\("([^"]+)"\)', body.get(key, ""))
        src = ref and res_file(root, ext.get(ref[1], ""))
        if not src or not src.is_file():
            return None
        dest = out / "textures" / src.name.replace(" ", "_")
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dest)
        return dest.relative_to(ASSETS).as_posix()

    for key, field in (("map", "albedo_texture"), ("normal", "normal_texture"), ("rough", "roughness_texture"),
                       ("emissiveMap", "emission_texture")):
        rel = tex(field)
        if rel:
            mat[key] = rel
    color = re.match(r"Color\(([^)]+)\)", body.get("albedo_color", ""))
    if color:
        r, g, b, a = (float(v) for v in color[1].split(","))
        mat["color"] = "#%02x%02x%02x" % tuple(round(v * 255) for v in (r, g, b))
        if a < 1:
            mat["opacity"] = round(a, 3)
    for key, field in (("roughness", "roughness"), ("metalness", "metallic")):
        if field in body and not body[field].startswith("Ext"):
            mat[key] = round(float(body[field]), 3)
    if body.get("emission_enabled") == "true":
        energy = float(body.get("emission_energy_multiplier", 1))
        # the pack uses a white emission for screens and lamps and a grey one to lift paint and roads a little
        grey = re.match(r"Color\(([\d.]+)", body.get("emission", ""))
        mat["emissive"] = round(energy * (float(grey[1]) if grey else 0), 3)
    if body.get("vertex_color_use_as_albedo") == "true":
        mat["vertex"] = True
    return (name[1] if name else path.stem), mat


def copy_glb(src, out, rel):
    dest = out / "meshes" / rel
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src, dest)
    return dest.relative_to(ASSETS).as_posix()


def import_ithappy(root, man):
    out = ASSETS / "packs" / "ithappy_city"
    mats = {}
    for tres in sorted((root / "materials").glob("*.tres")):
        name, mat = godot_material(root, tres, out)
        if name in ("Car_Headlights", "Car_Taillights"):
            mat["emissive"] = 0.35          # lamps that are not switched on should not glow in daylight
        mats[name] = mat
    man.setdefault("materialSets", {})["ithappy_city"] = mats

    prefabs = root / "prefabs" / "assets"
    scenes = {p.relative_to(prefabs).with_suffix("").as_posix(): p.read_text(encoding="utf-8")
              for p in sorted(prefabs.rglob("*.tscn"))}
    children = {}     # prefab -> [(child prefab, [x, y, z])]
    for key, text in scenes.items():
        ext = {}
        for res, rid in re.findall(r'\[ext_resource type="PackedScene"[^\]]*?path="([^"]+)" id="([^"]+)"\]', text):
            ext[rid] = res.split("prefabs/assets/", 1)[-1].removesuffix(".tscn")
        kids = []
        for block in re.split(r"^(?=\[node )", text, flags=re.M):
            ref = re.search(r'instance=ExtResource\("([^"]+)"\)', block)
            if ref and ref[1] in ext:
                t = re.search(r"^transform = Transform3D\(([^)]+)\)", block, re.M)
                pos = [round(float(v), 4) for v in t[1].split(",")[9:12]] if t else [0, 0, 0]
                kids.append((ext[ref[1]], pos))
        children[key] = kids
    is_part = {k for kids in children.values() for k, _ in kids}
    count = 0
    for key in scenes:
        glb = root / "meshes" / "assets" / (key + ".glb")
        if key in is_part or not glb.is_file():
            continue
        name = key.split("/")[-1]
        entry = {"src": copy_glb(glb, out, key + ".glb"), "materials": "ithappy_city", "scale": SCALE,
                 "credit": "Cartoon City Free by ithappy (free asset licence)", "license": "ithappy-free"}
        if key.startswith("cars/"):
            entry["front"] = "+z"
        parts = []
        for child, pos in children[key]:
            src = root / "meshes" / "assets" / (child + ".glb")
            if not src.is_file():
                continue
            part = {"src": copy_glb(src, out, child + ".glb"), "at": pos}
            wheel = re.search(r"wheel_(front|rear)_(left|right)$", child)
            if wheel:
                part["name"] = "wheel_" + wheel[1][0] + wheel[2][0]
            if child.endswith("night_light"):
                part["night"] = True
            parts.append(part)
        if parts:
            entry["parts"] = parts
        man["models"]["ic_" + name] = entry
        count += 1
    print(f"ithappy Cartoon City Free: {count} models, {len(mats)} materials")
    return count


def import_kenney_suburban(folder, man):
    """folder holds Kenney's .glb files (and Textures/ next to them, which the files point to)."""
    out = ASSETS / "packs" / "kenney_suburban"
    out.mkdir(parents=True, exist_ok=True)
    if (folder / "Textures").is_dir():
        shutil.copytree(folder / "Textures", out / "Textures", dirs_exist_ok=True)
    count = 0
    for glb in sorted(folder.glob("*.glb")):
        shutil.copyfile(glb, out / glb.name)
        name = glb.stem.replace("-", "_")
        man["models"]["ks_" + name] = {"src": (out / glb.name).relative_to(ASSETS).as_posix(),
                                       "credit": "City Kit Suburban by Kenney (CC0)", "license": "CC0"}
        count += 1
    print(f"Kenney City Kit Suburban: {count} models")
    return count


def scan(folder, man):
    found = 0
    for mats in folder.rglob("cartoon_city_free/materials"):
        found += import_ithappy(mats.parent, man)
    for house in folder.rglob("building-type-a.glb"):
        found += import_kenney_suburban(house.parent, man)
    return found


def main():
    paths = [pathlib.Path(a) for a in sys.argv[1:]] or [SKILL / "model"]
    ASSETS.mkdir(parents=True, exist_ok=True)
    mf = ASSETS / "manifest.json"
    man = json.loads(mf.read_text(encoding="utf-8")) if mf.exists() else {}
    man.setdefault("models", {})
    found = 0
    with tempfile.TemporaryDirectory() as tmp:
        for i, p in enumerate(paths):
            if not p.exists():
                print("  ! not found:", p)
                continue
            zips = [p] if p.suffix.lower() == ".zip" else sorted(p.glob("*.zip"))
            for j, z in enumerate(zips):
                with zipfile.ZipFile(z) as zf:
                    zf.extractall(pathlib.Path(tmp) / f"{i}_{j}")     # zipfile drops "..", absolute paths
            if p.is_dir():
                found += scan(p, man)
        found += scan(pathlib.Path(tmp), man)
    if not found:
        sys.exit("no known pack found in: " + ", ".join(map(str, paths)))
    mf.write_text(json.dumps(man, indent=1), encoding="utf-8")
    print("listed in", mf)


if __name__ == "__main__":
    main()
