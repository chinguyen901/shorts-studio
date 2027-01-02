"""Try to Best, format B (captioned tale, ~40 s): two white stick figures light lamps until a thousand raiders believe in an army.
No voice: one thin serif sentence per shot high in the frame, the music carries the video.  Run: python make_spec.py"""
import json, pathlib, random
HERE = pathlib.Path(__file__).parent
R = random.Random(5)
W = {"color": "#f4f4f8", "stick": True}
LINES = [("A", "A thousand raiders were coming.", 1.6), ("B", "Two lamplighters were left.", 1.5), ("C", "No walls. No swords.", 1.5),
         ("D", "So they lit one lantern.", 1.4), ("E", "Then a hundred.", 1.6), ("F", "Then the whole hill.", 1.6),
         ("G", "The raiders saw an army's fires.", 1.5), ("H", "They counted and counted.", 1.4), ("I", "And went home before dawn.", 1.6),
         ("J", "Two lamps were the whole army.", 2.2)]
script = " ".join(f"[[{k}]] {t} [[hold {h}]]" for k, t, h in LINES)
GX = 5.0
def fire(x, z, t0, size=0.45, r=0.22, light=False):
    return {"type": "fire_pit", "at": [x, 0, z], "r": r, "size": size, "t0": t0, "dur": 0.5, "light": light}
def shot(sid, cam, props=(), actors=(), **kw): return {"id": sid, "world": "night", "camera": cam, "props": list(props), "actors": list(actors), **kw}
def cam(a, b, la, lb, fov=50): return {"from": a, "to": b, "look_from": la, "look_to": lb, "fov": fov}
HAT = {**W, "signature": "scarf", "signatureColor": "#19c3b1", "hat": "conical"}
TEAL = {**W, "signature": "scarf", "signatureColor": "#19c3b1"}
gate = {"type": "portcullis", "at": [GX + 4, 0, -1.55], "rot": -90, "w": 4.2, "h": 4.4, "t0": -9, "dur": 0.3}
lamp1 = lambda acts, x=2.0, z=1.6: {"who": "lampa", "at": [x, 0, z], "actions": acts}
lamp2 = lambda acts, x=3.6, z=1.2: {"who": "lampb", "at": [x, 0, z], "actions": acts}
shots = []
shots.append(shot("A", cam([-2, 2.7, 14.5], [1.8, 2.3, 11.8], [1, 3.4, 0], [2.6, 3.2, 0], 54), [gate],
    [lamp1([{"t": 0, "do": "idle"}, {"t": 1.5, "do": "look", "dur": 1.0}]), lamp2([{"t": 0, "do": "idle"}])]))
shots.append(shot("B", cam([1.0, 1.5, 6.6], [1.7, 1.5, 5.8], [2.2, 1.9, 1], [2.9, 1.9, 1], 42), [gate],
    [lamp1([{"t": 0, "do": "idle"}, {"t": 1.2, "do": "shrug", "dur": 1.0}]), lamp2([{"t": 0, "do": "idle"}, {"t": 1.6, "do": "sad", "dur": 1.2}])]))
shots.append(shot("C", cam([2.0, 1.0, 5.2], [2.8, 1.1, 4.4], [2.8, 1.5, 1.3], [3.0, 1.6, 1.3], 40), [gate],
    [lamp1([{"t": 0, "do": "shrug", "dur": 1.3}, {"t": 1.5, "do": "idle"}], 2.4, 1.5), lamp2([{"t": 0.3, "do": "shrug", "dur": 1.2}], 3.8, 1.3)]))
shots.append(shot("D", cam([1.0, 1.5, 8.2], [2.2, 1.5, 7.2], [3.0, 1.2, 1.8], [3.0, 1.2, 1.8], 40), [gate, fire(3.6, 1.9, 1.1, 0.5, 0.24, True)],
    [lamp1([{"t": 0, "do": "idle"}, {"t": 0.5, "do": "point", "dur": 0.9}, {"t": 1.6, "do": "cheer", "dur": 1.2}], 2.3, 1.7), lamp2([{"t": 0, "do": "idle"}, {"t": 1.4, "do": "cheer", "dur": 1.0}], 4.6, 1.4)]))
many = [(x, z) for x in [i * 1.1 - 6 for i in range(18)] for z in (0.3, 2.8, 5.0, 7.3)]
R.shuffle(many)
props = [gate, fire(3.6, 1.9, -1)] + [fire(x + R.uniform(-0.3, 0.3), z + R.uniform(-0.3, 0.3), 0.2 + i * 0.045, 0.35, 0.2) for i, (x, z) in enumerate(many[:36])]
shots.append(shot("E", cam([-2, 2.0, 11.5], [4.0, 2.4, 9.6], [3, 1.3, 3], [3, 1.3, 3], 56), props,
    [lamp1([{"t": 0, "do": "run", "to": [-1.0, 0, 2.6], "dur": 1.2}, {"t": 1.4, "do": "run", "to": [6.0, 0, 3.4], "dur": 2.0}], 2.3, 1.7), lamp2([{"t": 0, "do": "run", "to": [8.0, 0, 3.0], "dur": 1.6}, {"t": 1.7, "do": "run", "to": [0.0, 0, 4.4], "dur": 2.0}], 4.6, 1.4)]))
props2 = [gate, fire(3.6, 1.9, -1)] + [fire(x + R.uniform(-0.3, 0.3), z + R.uniform(-0.3, 0.3), -1, 0.4, 0.22) for (x, z) in many] + \
         [fire(-6 + i * 0.9, 9.0 + (i % 2) * 0.6, 0.3 + i * 0.05, 0.5, 0.25) for i in range(32)]
shots.append(shot("F", cam([0, 1.6, 12.6], [3.0, 7.0, 11.6], [3, 1.6, 3], [3, 1.0, 1], 60), props2,
    [lamp1([{"t": 0, "do": "cheer", "dur": 1.5}, {"t": 2.0, "do": "idle"}], 2.3, 1.7), lamp2([{"t": 0, "do": "cheer", "dur": 1.5}], 4.6, 1.4)]))
# the raiders: a dark crowd on the lane below the wall, seen from the wall side
raiders = {"at": [3, 0, 5.2], "count": 30, "radius": 3.6, "spreadX": 2.6, "looks": [{"color": "#50506a", "stick": True}], "actions": ["idle", "tremble"], "vary": True, "height": 2.4}
fires_far = [fire(-5 + i * 1.0, 2.6 + (i % 3) * 0.8, -1, 0.4, 0.22) for i in range(24)] + [fire(-5 + i * 0.9, 10.2 + (i % 2) * 0.5, -1, 0.5, 0.25) for i in range(24)]
shots.append(shot("G", cam([3.5, 2.1, -0.6], [3.0, 2.3, -0.8], [3.0, 1.0, 8.0], [3.0, 1.2, 8.0], 62), [gate] + fires_far,
    [lamp1([{"t": 0, "do": "idle"}], 1.4, 0.4), lamp2([{"t": 0, "do": "idle"}], 2.4, 0.2)], crowds=[raiders]))
shots.append(shot("H", cam([3.0, 1.6, 0.6], [3.0, 1.7, 1.6], [3.0, 1.3, 8.0], [3.0, 1.4, 8.0], 40), [gate] + fires_far,
    [lamp1([{"t": 0, "do": "idle"}], 1.2, 0.2), lamp2([{"t": 0, "do": "idle"}], 1.9, 0.1)], crowds=[{**raiders, "count": 20, "radius": 3.0, "at": [3, 0, 4.6], "actions": ["tremble", "idle"]}]))
runners = [{"who": f"r{i}", "at": [1.0 + (i % 5) * 1.3, 0, 3.6 + (i // 5) * 1.4], "actions": [{"t": 0.3 + 0.12 * i, "do": "run", "to": [1.0 + (i % 5) * 1.3 + R.uniform(-1, 1), 0, 16.0], "dur": 2.6 + R.uniform(0, 0.6)}]} for i in range(10)]
shots.append(shot("I", cam([3.0, 2.2, -0.6], [3.0, 2.5, -0.8], [3.0, 0.9, 9.0], [3.0, 1.0, 10.5], 62), [gate] + fires_far,
    [lamp1([{"t": 0, "do": "cheer", "dur": 1.2}], 1.4, 0.4), lamp2([{"t": 0.3, "do": "cheer", "dur": 1.2}], 2.4, 0.2)] + runners))
shots.append(shot("J", cam([1.8, 1.5, 6.0], [2.6, 1.9, 9.0], [2.6, 1.6, 1.4], [2.8, 2.2, 1.0], 48), [gate] + fires_far[:24] + [fire(3.6, 1.9, -1, 0.5, 0.24, True)],
    [lamp1([{"t": 0, "do": "idle"}, {"t": 0.8, "do": "sit", "dur": 1.5}], 2.5, 1.8), lamp2([{"t": 0, "do": "idle"}, {"t": 1.2, "do": "sit", "dur": 1.5}], 4.3, 1.6)]))
spec = {"title": "Try to Best demo (format B)", "size": [1080, 1920], "fps": 30, "tail": 0.6, "style": "story", "series": "try-to-best", "format": "B", "output": "final",
  "characters": "stick3d", "voice": {"provider": "none"}, "music": {"file": "music/video2_story.mp3"}, "endcard": False, "transition": "cut",
  "quality": {"post": True, "bloom": 0.35}, "captions": {"mode": "sentence", "font": "Cormorant Garamond Medium", "size": 100, "y": 0.13}, "script": script,
  "cast": {"lampa": HAT, "lampb": TEAL, **{f"r{i}": {"color": "#50506a", "stick": True} for i in range(10)}},
  "worlds": {"night": {"theme": "lib_castle_night", "sky": "night_lit", "seed": 4}}, "shots": shots}
(HERE / "spec.json").write_text(json.dumps(spec, indent=1), encoding="utf-8")
print("wrote spec.json")
