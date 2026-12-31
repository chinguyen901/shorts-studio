#!/usr/bin/env python3
"""Download the real-world asset library into engine/assets (run once; setup.sh calls it).

  python get_assets.py                       # starter pack from GitHub (three.js examples): HDR skies, brick photo, sports car
  python get_assets.py --polyhaven           # + Poly Haven (CC0) photo textures, HDR skies and the curated 3D model packs
  python get_assets.py --polyhaven --packs forest,urban   # only some model packs
  python get_assets.py --search pine         # list Poly Haven model ids matching a word (to add to assets/packs.json)

Model packs: every model gets a "kind" = the engine prop it replaces (fir, pine, rock, hydrant, barrel...) and the
themes it loads for. When a world uses one of those themes, the engine swaps the procedural prop for the real model
(up to "max" copies, then mixes in procedural ones). Add your own ids in engine/assets/packs.json:
  {"forest": {"some_polyhaven_id": {"kind": "bush", "themes": ["forest"], "max": 40}}}

Poly Haven assets are CC0 (no credit needed, credit appreciated). For Sketchfab models use scripts/sketchfab.py.
"""
import json, pathlib, sys, urllib.request

try:  # corporate TLS proxies: trust the system certificate store when available
    import truststore
    truststore.inject_into_ssl()
except Exception:
    pass

HERE = pathlib.Path(__file__).resolve().parent
A = HERE.parent / "engine" / "assets"
RAW = "https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/"
UA = {"User-Agent": "shorts-studio-asset-fetcher/1.0"}
STARTER = {
    "hdri/san_giuseppe_bridge_2k.hdr": "textures/equirectangular/san_giuseppe_bridge_2k.hdr",
    "hdri/venice_sunset_1k.hdr": "textures/equirectangular/venice_sunset_1k.hdr",
    "hdri/spruit_sunrise_1k.hdr": "textures/equirectangular/spruit_sunrise_1k.hdr",
    "hdri/pedestrian_overpass_1k.hdr": "textures/equirectangular/pedestrian_overpass_1k.hdr",
    "hdri/quarry_01_1k.hdr": "textures/equirectangular/quarry_01_1k.hdr",
    "hdri/moonless_golf_1k.hdr": "textures/equirectangular/moonless_golf_1k.hdr",
    "hdri/blouberg_sunrise_2_1k.hdr": "textures/equirectangular/blouberg_sunrise_2_1k.hdr",
    "textures/brick_diffuse.jpg": "textures/brick_diffuse.jpg",
    "textures/brick_bump.jpg": "textures/brick_bump.jpg",
    "textures/brick_roughness.jpg": "textures/brick_roughness.jpg",
    "models/ferrari.glb": "models/gltf/ferrari.glb",
    "models/ferrari_ao.png": "models/gltf/ferrari_ao.png",
}
# Poly Haven ids (CC0). Missing ids are skipped.
PH_TEXTURES = {"brick": "red_brick_03", "brick_wall": "brick_wall_02", "plaster": "damaged_plaster", "cladding": "exterior_wall_cladding"}
# Real photo surfaces (Poly Haven CC0, 1k): engine kind -> (id, k). k = photo tiles per engine tile: the engine's
# procedural ground tiles are ~4 m (asphalt, floors), ~10 m (grass, mud, snow), 1 m (paving, walls); a photo covers ~2 m.
SURFACES = {
    "asphalt": ("asphalt_02", 2), "paving": ("rectangular_paving", 0.5), "wood": ("wood_floor_worn", 2),
    "stonefloor": ("large_floor_tiles_02", 2), "wall": ("painted_plaster_wall", 0.5), "grass": ("leafy_grass", 5),
    "sand": ("coast_sand_01", 4), "mud": ("brown_mud_02", 5), "dirt": ("dirt", 2.5), "cobble": ("cobblestone_01", 2),
    "snow": ("snow_02", 5), "marble": ("marble_01", 2),
}
PH_HDRI = {"city_day": "potsdamer_platz", "sunset": "venice_sunset", "sunrise": "spruit_sunrise", "overcast": "pedestrian_overpass",
           "forest": "forest_slope", "snow": "snowy_field", "beach": "kloofendal_48d_partly_cloudy_puresky"}

# Curated model packs: id -> kind (engine prop it replaces), themes it loads for, max copies per scene.
ALL_OUT = ["countryside", "medieval", "forest", "snow", "jungle", "trenches", "frontier", "east_asia"]
PACKS = {
    "forest": {
        "fir_tree_01": {"kind": "fir", "themes": ["forest", "snow"], "max": 60},
        "pine_tree_01": {"kind": "pine", "themes": ["forest", "snow", "countryside", "medieval"], "max": 60},
        "tree_stump_01": {"kind": "stump", "themes": ["forest", "snow", "jungle", "medieval"]},
        "tree_stump_02": {"kind": "stump", "themes": ["forest", "snow", "jungle", "medieval"]},
        "dead_tree_trunk_02": {"kind": "log", "themes": ["forest", "snow", "trenches"]},
        "fern_02": {"kind": "fern", "themes": ["forest", "jungle"], "max": 120},
        "boulder_01": {"kind": "rock", "themes": ALL_OUT + ["beach", "desert"]},
    },
    "urban": {
        "fire_hydrant": {"kind": "hydrant", "themes": ["urban"]},
        "utility_box_01": {"kind": "news_box", "themes": ["urban"]},
        "concrete_road_barrier": {"kind": "bollard", "themes": ["urban"]},
        "Barrel_01": {"kind": "barrel", "themes": ["urban", "trenches", "frontier", "countryside", "medieval"]},
        "wooden_crate_01": {"kind": "crate", "themes": ["urban", "trenches", "frontier", "countryside", "medieval", "beach"]},
        "wooden_crate_02": {"kind": "crate", "themes": ["urban", "trenches", "frontier", "countryside", "medieval", "beach"]},
    },
    "history": {
        "stone_fire_pit": {"kind": "campfire", "themes": ["medieval", "ancient", "forest", "frontier"]},
        "wooden_lantern_01": {"kind": "torch", "themes": ["medieval", "east_asia"]},
        "vintage_oil_lamp": {"kind": "lamp", "themes": ["frontier"]},
    },
    "island": {
        "island_tree_01": {"kind": "palm", "themes": ["beach", "jungle", "sea"], "height": 8},
        "island_tree_02": {"kind": "palm", "themes": ["beach", "jungle", "sea"], "height": 9},
        "island_tree_03": {"kind": "palm", "themes": ["beach", "jungle", "sea"], "height": 7},
        "modular_wooden_pier": {"kind": "pier", "themes": ["beach"]},
    },
    "desert": {
        "quiver_tree_01": {"kind": "cactus", "themes": ["desert", "frontier"], "max": 20},
        "quiver_tree_02": {"kind": "cactus", "themes": ["desert", "frontier"], "max": 20},
        "dead_quiver_trunk": {"kind": "log", "themes": ["desert", "frontier"]},
    },
    "war": {
        "flood_lights": {"kind": "lamp", "themes": ["trenches"]},
    },
    # story rooms: only things that stand on the floor and fit any room (tables and desks stay procedural: lamps, cash and papers sit
    # at their exact height). "rot" turns a model that faces +z to face +x like the engine props.
    "interior": {
        "potted_plant_01": {"kind": "pot_plant", "themes": ["interior"], "height": 1.2},
        "potted_plant_02": {"kind": "pot_plant", "themes": ["interior"], "height": 1.1},
        "drawer_cabinet": {"kind": "cabinet", "themes": ["interior"], "height": 1.3, "rot": 90},
    },
}


def fetch_json(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return json.load(r)


def bad(dest, size=None):
    """Missing, empty, the wrong size, or a Git LFS pointer instead of the real file (an earlier failed download)."""
    if not dest.exists() or dest.stat().st_size == 0 or (size and dest.stat().st_size != size):
        return True
    if dest.stat().st_size < 400:
        with open(dest, "rb") as f:
            return f.read(40).startswith(b"version https://git-lfs")
    return False


def get(url, dest, size=None):
    dest.parent.mkdir(parents=True, exist_ok=True)
    if not bad(dest, size):
        return True
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=180) as r:
            data = r.read()
        if data.startswith(b"version https://git-lfs") or (size and len(data) != size):
            raise RuntimeError(f"got {len(data)} bytes, not the file")
        dest.write_bytes(data)
        print("  +", dest.relative_to(A))
        return True
    except Exception as e:
        print("  ! failed", url, e)
        return False


def ph_model(pid, res="1k"):
    """Download a Poly Haven model as glTF (+ its textures). Returns the .gltf path relative to assets/."""
    files = fetch_json(f"https://api.polyhaven.com/files/{pid}")
    g = files.get("gltf") or {}
    for r in (res, "1k", "2k", "4k"):
        if r in g:
            entry = g[r].get("gltf") or next(iter(g[r].values()))
            break
    else:
        raise RuntimeError("no gltf download")
    base = f"models/{pid}/"
    rel = base + pathlib.PurePosixPath(entry["url"]).name
    if not get(entry["url"], A / rel):
        raise RuntimeError("download failed")
    for inc_path, inc in (entry.get("include") or {}).items():
        get(inc["url"] if isinstance(inc, dict) else inc, A / (base + inc_path), inc.get("size") if isinstance(inc, dict) else None)
    return rel


# furniture and food for the home sets and engine/src/props/food.js
PACKS["house"] = {i: {"scale": 1.5} for i in ("painted_wooden_chair_02", "GreenChair_01", "round_wooden_table_01", "dining_chair_02", "hamburger_buns", "croissant", "food_apple_01", "carrot_cake", "wooden_bowl_02", "wall_clock", "classic_laptop", "potted_plant_04", "side_table_01")}


def load_packs():
    packs = {k: dict(v) for k, v in PACKS.items()}
    extra = A / "packs.json"
    if extra.exists():
        for k, v in json.loads(extra.read_text()).items():
            packs.setdefault(k, {}).update(v)
    return packs


def main():
    args = sys.argv[1:]
    if "--search" in args:
        word = args[args.index("--search") + 1].lower()
        assets = fetch_json("https://api.polyhaven.com/assets?t=models")
        for pid, info in sorted(assets.items()):
            hay = " ".join([pid, info.get("name", "")] + info.get("tags", []) + info.get("categories", [])).lower()
            if word in hay:
                print(f"{pid:40s} {info.get('name','')}  [{', '.join(info.get('categories', []))}]")
        return
    print("starter pack ->", A)
    for d, s in STARTER.items():
        get(RAW + s, A / d)
    if "--polyhaven" not in args:
        print("done. (add --polyhaven for CC0 textures, skies and 3D model packs)")
        return
    man = json.loads((A / "manifest.json").read_text())
    man.setdefault("models", {}); man.setdefault("textures", {}); man.setdefault("hdri", {})
    for key, pid in PH_TEXTURES.items():
        try:
            files = fetch_json(f"https://api.polyhaven.com/files/{pid}")
            maps = {"map": files["Diffuse"]["2k"]["jpg"]["url"], "rough": files["Rough"]["2k"]["jpg"]["url"]}
            if "nor_gl" in files: maps["normal"] = files["nor_gl"]["2k"]["jpg"]["url"]
            entry = {"credit": f"Poly Haven {pid} (CC0)"}
            for k, u in maps.items():
                rel = f"textures/{pid}_{k}.jpg"
                if get(u, A / rel): entry[k] = rel
            if "map" in entry: man["textures"][key] = entry
        except Exception as e:
            print("  ! poly haven texture", pid, e)
    for key, pid in PH_HDRI.items():
        try:
            files = fetch_json(f"https://api.polyhaven.com/files/{pid}")
            rel = f"hdri/{pid}_2k.hdr"
            if get(files["hdri"]["2k"]["hdr"]["url"], A / rel): man["hdri"][key] = {"src": rel, "credit": f"Poly Haven {pid} (CC0)"}
        except Exception as e:
            print("  ! poly haven hdri", pid, e)
    man.setdefault("surfaces", {})
    print("surfaces (photo ground, floors, walls)")
    for kind, (pid, k) in SURFACES.items():
        try:
            files = fetch_json(f"https://api.polyhaven.com/files/{pid}")
            entry = {"k": k, "credit": f"Poly Haven {pid} (CC0)"}
            for key, name in (("map", "Diffuse"), ("normal", "nor_gl"), ("rough", "Rough")):
                if name in files:
                    rel = f"textures/{pid}_{key}_1k.jpg"
                    if get(files[name]["1k"]["jpg"]["url"], A / rel): entry[key] = rel
            if "map" in entry: man["surfaces"][kind] = entry
        except Exception as e:
            print("  ! poly haven surface", pid, e)
    (A / "manifest.json").write_text(json.dumps(man, indent=1))
    want = None
    if "--packs" in args:
        want = set(args[args.index("--packs") + 1].split(","))
    for pack, models in load_packs().items():
        if want and pack not in want:
            continue
        print(f"model pack: {pack}")
        for pid, d in models.items():
            try:
                rel = ph_model(pid)
                man["models"][pid] = {"src": rel, **d, "credit": f"Poly Haven {pid} (CC0)", "license": "CC0"}
            except Exception as e:
                print("  ! skipped", pid, e)
            (A / "manifest.json").write_text(json.dumps(man, indent=1))
    (A / "manifest.json").write_text(json.dumps(man, indent=1))
    print("done. Credits for video descriptions are in engine/assets/manifest.json")


if __name__ == "__main__":
    main()
