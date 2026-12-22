#!/usr/bin/env python3
"""Find and download free Sketchfab models (CC0 / CC-BY only) into engine/assets.

Needs your own Sketchfab API token in an environment variable (never put it in a file or a chat):
  export SKETCHFAB_TOKEN=...        # sketchfab.com -> Settings -> Password & API -> API token

  python sketchfab.py search "vintage car"                      # CC0 + CC-BY, downloadable, sorted by likes
  python sketchfab.py search "street lamp" --license cc0 --max-faces 30000
  python sketchfab.py get <uid> --name lamp_01 --kind lamp --themes urban --height 4.5
  python sketchfab.py get <uid> --name beetle --car --front +z --length 4.1   # a car for "carModels" / {"type":"car","model":...}

Licences: CC0 needs no credit. CC-BY needs a credit line in your video description - every download is added to
engine/assets/CREDITS.txt in the right form. NonCommercial (NC) and NoDerivatives (ND) models are refused because
a monetised channel cannot use them. Add --allow-sa to also accept CC-BY-SA.
"""
import argparse, io, json, os, pathlib, sys, urllib.parse, urllib.request, zipfile

HERE = pathlib.Path(__file__).resolve().parent
A = HERE.parent / "engine" / "assets"
API = "https://api.sketchfab.com/v3"
OK = {"cc0", "by"}


def token():
    t = os.environ.get("SKETCHFAB_TOKEN", "").strip()
    if not t:
        sys.exit("Set SKETCHFAB_TOKEN in your shell first (sketchfab.com > Settings > Password & API).")
    return t


def call(url, auth=False):
    h = {"User-Agent": "shorts-studio/1.0"}
    if auth:
        h["Authorization"] = f"Token {token()}"
    with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=60) as r:
        return json.load(r)


def lic_slug(m):
    l = m.get("license") or {}
    s = (l.get("slug") or l.get("label") or "").lower()
    if "cc0" in s or "public domain" in s: return "cc0"
    for k in ("by-nc-nd", "by-nc-sa", "by-nc", "by-nd", "by-sa", "by"):
        if k in s.replace(" ", "-").replace("attribution", "by").replace("noncommercial", "nc").replace("sharealike", "sa").replace("noderivs", "nd"):
            return k
    return s or "?"


def search(a):
    out = []
    for lic in a.license.split(","):
        q = {"type": "models", "q": a.query, "downloadable": "true", "license": lic, "sort_by": "-likeCount", "count": 24}
        if a.max_faces: q["max_face_count"] = a.max_faces
        out += call(f"{API}/search?{urllib.parse.urlencode(q)}").get("results", [])
    seen = set()
    for m in sorted(out, key=lambda m: -(m.get("likeCount") or 0)):
        if m["uid"] in seen: continue
        seen.add(m["uid"])
        print(f"{m['uid']}  {lic_slug(m):6s} faces={m.get('faceCount','?'):>7}  likes={m.get('likeCount',0):>5}  {m['name'][:50]}  by {m['user']['username']}")


def get(a):
    info = call(f"{API}/models/{a.uid}")
    slug = lic_slug(info)
    allowed = OK | ({"by-sa"} if a.allow_sa else set())
    if slug not in allowed:
        sys.exit(f"Refused: licence is {slug!r}. Only {sorted(allowed)} are allowed for a monetised channel.")
    dl = call(f"{API}/models/{a.uid}/download", auth=True)
    name = a.name or a.uid
    dest = A / "models" / name
    dest.mkdir(parents=True, exist_ok=True)
    if dl.get("glb"):
        data = urllib.request.urlopen(dl["glb"]["url"], timeout=300).read()
        (dest / f"{name}.glb").write_bytes(data); src = f"models/{name}/{name}.glb"
    else:
        data = urllib.request.urlopen(dl["gltf"]["url"], timeout=300).read()
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            for n in z.namelist():  # extract safely inside dest only
                p = (dest / n).resolve()
                if dest.resolve() in p.parents or p == dest.resolve():
                    if n.endswith("/"): p.mkdir(parents=True, exist_ok=True)
                    else: p.parent.mkdir(parents=True, exist_ok=True); p.write_bytes(z.read(n))
        g = next(dest.rglob("scene.gltf"), None) or next(dest.rglob("*.gltf"))
        src = str(g.relative_to(A)).replace(os.sep, "/")
    user = info["user"].get("displayName") or info["user"]["username"]
    label = (info.get("license") or {}).get("label", slug)
    credit = f"\"{info['name']}\" by {user} ({label}) {info.get('viewerUrl', 'https://sketchfab.com/3d-models/' + a.uid)}"
    man = json.loads((A / "manifest.json").read_text())
    entry = {"src": src, "credit": credit, "license": slug, "source": "sketchfab", "uid": a.uid}
    if a.car:
        entry.update({"front": a.front, "length": a.length or 4.5})
    else:
        entry.update({"kind": a.kind or name, "themes": a.themes.split(",") if a.themes else []})
        if a.height: entry["height"] = a.height
        if a.max: entry["max"] = a.max
    man.setdefault("models", {})[name] = entry
    (A / "manifest.json").write_text(json.dumps(man, indent=1))
    with open(A / "CREDITS.txt", "a", encoding="utf-8") as f:
        if slug != "cc0": f.write(credit + "\n")
    print("saved", src)
    print("credit:", credit if slug != "cc0" else "(CC0 - no credit required)")
    if a.car:
        print("Car: open it once in a still and set 'paint'/'glass' mesh names in manifest.json if the colours look wrong.")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = p.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("search"); s.add_argument("query"); s.add_argument("--license", default="cc0,by"); s.add_argument("--max-faces", type=int, default=0)
    g = sp.add_parser("get"); g.add_argument("uid"); g.add_argument("--name"); g.add_argument("--kind"); g.add_argument("--themes", default="")
    g.add_argument("--height", type=float); g.add_argument("--max", type=int); g.add_argument("--car", action="store_true")
    g.add_argument("--front", default="+z"); g.add_argument("--length", type=float); g.add_argument("--allow-sa", action="store_true")
    a = p.parse_args()
    search(a) if a.cmd == "search" else get(a)


if __name__ == "__main__":
    main()
