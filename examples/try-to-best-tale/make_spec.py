"""Try to Best, format B (captioned tale, ~47 s): "The Lamplighters". Two white stick figures light a hillside of lanterns until a thousand
raiders believe they face an army. No voice: one thin serif sentence per shot high in the frame; the music carries the video.
Run: python make_spec.py"""
import json, pathlib, random
HERE = pathlib.Path(__file__).parent
R = random.Random(11)
W = {"color": "#f4f4f8", "stick": True}
HAT = {**W, "signature": "scarf", "signatureColor": "#19c3b1", "hat": "conical"}
TEAL = {**W, "signature": "scarf", "signatureColor": "#19c3b1"}
LINES = [("A", "A thousand raiders marched on the city.", 1.0), ("B", "Only two lamplighters were left.", 1.0), ("C", "No soldiers. No walls worth the name.", 1.0),
         ("D", "One swept the gate clean.", 1.0), ("E", "The other lit a single lantern.", 1.0), ("F", "Then another. Then ten.", 1.0),
         ("G", "They ran from hill to hill.", 1.0), ("H", "Fire climbed the whole slope.", 1.0), ("I", "The raiders saw a sea of torches.", 1.0),
         ("J", "They counted, and lost count.", 1.0), ("K", "One played the flute, calm as dawn.", 1.0), ("L", "The raiders turned and fled.", 1.0),
         ("M", "By morning, two lamps were the whole army.", 2.6)]
DUR = {k: h for k, _, h in LINES}
script = " ".join(f"[[{k}]] {t} [[hold {h}]]" for k, t, h in LINES)
def cam(a, b, la, lb, fov=50): return {"from": a, "to": b, "look_from": la, "look_to": lb, "fov": fov}
def fire(x, z, t0, size=0.45, r=0.22, y=0, light=False, keys=None):
    p = {"type": "fire_pit", "at": [x, y, z], "r": r, "size": size, "t0": t0, "dur": 0.5, "light": light}
    if keys: p["keys"] = keys
    return p
def follow(actor, dy):
    x = actor["at"][0]; z = actor["at"][2]; ks = [{"t": 0, "at": [x + 0.35, dy, z], "ease": "linear"}]
    for a in actor["actions"]:
        if "to" in a:
            if a["t"] > ks[-1]["t"]: ks.append({"t": a["t"], "at": [x + 0.35, dy, z], "ease": "linear"})
            x = a["to"][0]; z = a["to"][2]; ks.append({"t": round(a["t"] + a["dur"], 3), "at": [x + 0.35, dy, z], "ease": "linear"})
    return ks
def lamp(who, x, z, acts): return {"who": who, "at": [x, 0, z], "actions": acts}
# the raiders: red and black, each second one carries a torch
RED, BLK = "#b3202a", "#1d1d24"
NR = 18
RAID = [(0.2 + 1.5 * (i % 6) + (0.7 if (i // 6) % 2 else 0), 8.4 + 1.5 * (i // 6), i) for i in range(NR)]
def raiders(acts_for, z_shift=0.0):
    out, torches = [], []
    for x, z, i in RAID:
        a = lamp(f"r{i}", x, z + z_shift, acts_for(i)); out.append(a)
        if False: torches.append(fire(x, z + z_shift, -1, 0.3, 0.09, 1.55, False, follow(a, 1.55) if any("to" in q for q in a["actions"]) else None))
    for k in range(0, NR, 3): torches.append(fire(RAID[k][0] + 0.6, RAID[k][1] + z_shift + 0.8, -1, 0.5, 0.2))
    return out, torches
def still_acts(i): return [{"t": 0, "do": "idle"}]
def tremble_acts(i): return [{"t": 0.1 * (i % 4), "do": "tremble", "dur": 3.0}]
def flee_acts(i): return [{"t": 0.0 + 0.09 * (i % 7), "do": "run", "to": [RAID[i][0] + R.uniform(-2, 2), 0, 27.0], "dur": 3.6 + R.uniform(0, 0.8)}]
def lanterns(n, z_list, t_step, x0=-2.0, dx=1.1, t_start=0.2, size=0.4):
    out = []
    for k in range(n):
        out.append(fire(x0 + dx * (k // len(z_list)) + R.uniform(-0.2, 0.2), z_list[k % len(z_list)] + R.uniform(-0.2, 0.2), t_start + k * t_step, size, 0.2))
    return out
shots = []
def shot(sid, cam_, props, actors, **kw): shots.append({"id": sid, "world": "night", "camera": cam_, "props": props, "actors": actors, **kw})
haze = {"type": "haze", "at": [4.0, 0, 6.0], "w": 18, "d": 12, "n": 10, "opacity": 0.07}
gate = {"type": "portcullis", "at": [9.0, 0, -1.55], "rot": -90, "w": 4.2, "h": 4.4, "t0": -9, "dur": 0.3}
hill = lambda n, t0=-1: lanterns(n, [3.0, 5.0, 6.8], 0.0, t_start=t0)
# A: the raiders mass on the far ground, seen low from the wall
ra, tor = raiders(still_acts, -2.8)
shot("A", cam([2.0, 0.9, 0.6], [3.6, 1.3, 1.6], [3.5, 1.5, 7.0], [4.5, 1.7, 7.0], 62), [gate, haze, haze] + tor, ra)
# B: close on the hat lamplighter, the scarf one beside
shot("B", cam([1.0, 1.6, 5.6], [1.9, 1.6, 4.4], [2.4, 1.7, 1.5], [2.9, 1.7, 1.5], 42), [gate, haze, haze],
     [lamp("lampa", 2.2, 1.6, [{"t": 0, "do": "idle"}, {"t": 1.0, "do": "look", "dur": 1.0}, {"t": 2.2, "do": "sad", "dur": 1.0}]), lamp("lampb", 3.7, 1.2, [{"t": 0, "do": "idle"}, {"t": 1.4, "do": "shrug", "dur": 1.2}])])
# C: low tracking shot along the empty wall
shot("C", cam([-0.5, 0.5, 5.0], [4.0, 0.6, 4.6], [1.5, 1.2, 0], [4.5, 1.2, 0], 54), [gate, haze, haze],
     [lamp("lampa", 1.8, 1.4, [{"t": 0, "do": "shrug", "dur": 1.3}, {"t": 1.8, "do": "idle"}]), lamp("lampb", 3.4, 1.0, [{"t": 0.3, "do": "shrug", "dur": 1.2}])])
# D: sweeping the gate, overhead-side move
shot("D", cam([5.8, 2.7, 4.6], [3.4, 1.3, 3.2], [3.0, 0.9, 1.0], [3.0, 1.1, 1.0], 48), [gate, haze, haze],
     [{**lamp("lampa", 3.2, 1.0, [{"t": 0, "do": "sweep", "dur": 3.0}]), "look": {"item": "broom"}}, lamp("lampb", 5.6, 1.4, [{"t": 0, "do": "idle"}, {"t": 1.2, "do": "point", "dur": 1.0}])])
# E: lighting the first lantern, close and low
shot("E", cam([2.9, 0.7, 3.4], [3.7, 0.9, 2.5], [4.2, 0.7, 1.2], [4.3, 0.8, 1.2], 42), [gate, haze, fire(4.3, 1.2, 1.6, 0.6, 0.24, 0, True)],
     [{**lamp("lampb", 3.0, 1.5, [{"t": 0, "do": "idle"}, {"t": 0.5, "do": "point", "dur": 1.6}, {"t": 2.3, "do": "cheer", "dur": 1.0}]), "look": {"item": "torch"}}])
# F: another, then ten: a chase camera behind the runners while lanterns catch
shot("F", cam([-1.0, 1.7, 6.0], [8.0, 2.0, 6.2], [2.0, 0.9, 2.0], [11.0, 0.9, 2.0], 56), [gate, haze, haze] + lanterns(14, [2.2, 3.6], 0.2, x0=1.0, dx=1.0, t_start=0.4),
     [lamp("lampa", 0.0, 1.8, [{"t": 0, "do": "run", "to": [13.0, 0, 1.8], "dur": 3.5}]), lamp("lampb", -1.0, 2.6, [{"t": 0.2, "do": "run", "to": [12.0, 0, 3.0], "dur": 3.5}])])
# G: hill to hill, overhead tracking
shot("G", cam([2.0, 6.5, 7.5], [10.0, 7.6, 8.5], [6.0, 0.0, 2.5], [10.0, 0.0, 3.0], 56), [gate, haze, haze] + lanterns(22, [2.2, 3.8, 5.4], 0.0, x0=0.0, dx=1.2, t_start=-1),
     [lamp("lampa", 1.0, 2.2, [{"t": 0, "do": "run", "to": [10.5, 0, 4.4], "dur": 3.0}]), lamp("lampb", 0.0, 3.6, [{"t": 0.3, "do": "run", "to": [9.5, 0, 2.6], "dur": 3.0}])])
# H: the whole slope lit; crane up
big = lanterns(66, [2.2, 3.8, 5.4, 7.0, 8.2, 9.6], 0.0, x0=-4.0, dx=0.95, t_start=-1)
shot("H", cam([4.0, 1.3, 12.0], [4.0, 9.5, 16.0], [4.0, 1.5, 3.0], [4.0, 0.3, 3.0], 58), [gate, haze, haze] + big,
     [lamp("lampa", 3.0, 1.6, [{"t": 0, "do": "cheer", "dur": 2.0}]), lamp("lampb", 5.2, 1.4, [{"t": 0.3, "do": "cheer", "dur": 2.0}])])
# I: over the raiders' shoulders: a sea of torches beyond
ra, tor = raiders(tremble_acts, 4.5)
shot("I", cam([1.5, 3.0, 23.5], [5.5, 3.4, 22.0], [4.0, 1.0, 2.0], [4.5, 1.2, 2.0], 52), [gate, haze, haze] + big + tor, ra)
# J: close on the raiders, counting
ra, tor = raiders(tremble_acts, 1.0)
shot("J", cam([1.5, 1.3, 3.6], [3.5, 1.5, 4.8], [3.0, 1.7, 10.0], [4.5, 1.8, 10.0], 50), [gate, haze, haze] + big[:30] + tor, ra)
# K: the lamplighters sing and dance, orbit camera
shot("K", cam([0.5, 1.3, 5.2], [7.0, 1.7, 4.6], [3.8, 1.2, 1.2], [4.3, 1.3, 1.2], 46), [gate, haze, haze] + big[:40],
     [{**lamp("lampa", 3.2, 1.3, [{"t": 0, "do": "flute", "dur": 3.6}]), "look": {"item": "flute"}}, lamp("lampb", 4.7, 1.1, [{"t": 0.2, "do": "dance", "dur": 3.4}])])
# L: the raiders flee, camera behind the wall looking out
ra, tor = raiders(flee_acts, 3.0)
shot("L", cam([4.5, 2.4, 7.5], [4.5, 3.4, 10.5], [4.5, 1.2, 16.0], [4.5, 1.2, 25.0], 58), [gate, haze, haze] + big + tor, ra)
# M: last image: two lamps, push-in
shot("M", cam([2.0, 2.6, 6.5], [3.6, 1.1, 3.8], [3.8, 1.0, 1.2], [3.9, 0.7, 1.2], 46), [gate, haze, fire(4.6, 1.2, -1, 0.45, 0.2, 0, True), fire(3.0, 1.2, -1, 0.45, 0.2, 0, True)],
     [lamp("lampa", 3.4, 1.7, [{"t": 0, "do": "idle"}, {"t": 1.0, "do": "sleep", "dur": 3.0}]), lamp("lampb", 4.2, 1.6, [{"t": 0, "do": "idle"}, {"t": 1.6, "do": "nod", "dur": 1.0}])])
order = [k for k, _, _ in LINES]; shots.sort(key=lambda s: order.index(s["id"]))
cast = {"lampa": HAT, "lampb": TEAL}
for x, z, i in RAID: cast[f"r{i}"] = {"color": RED if i % 3 else BLK, "stick": True, "item": "torch" if i % 2 == 0 else "spear"}
spec = {"title": "Try to Best demo (format B)", "size": [1080, 1920], "fps": 30, "tail": 0.6, "style": "story", "series": "try-to-best", "format": "B", "output": "final",
  "characters": "stick3d", "voice": {"provider": "none"}, "music": {"file": "music/video2_story.mp3"}, "endcard": False, "transition": "cut",
  "quality": {"post": True, "bloom": 0.4}, "captions": {"mode": "sentence", "font": "Cormorant Garamond Medium", "size": 100, "y": 0.13}, "script": script,
  "cast": cast, "worlds": {"night": {"theme": "lib_castle_night", "sky": "night_lit", "seed": 4, "weather": "embers"}}, "shots": shots}
(HERE / "spec.json").write_text(json.dumps(spec, indent=1), encoding="utf-8")
print("wrote spec.json", round(sum(DUR.values()), 1), "s")
