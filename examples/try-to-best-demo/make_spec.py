"""Writes spec.json of the Try to Best demo (a Boss vs Leader run: boulder, burning trench with a plank bridge, iron gate, glowing door).
Run: python make_spec.py   (shot lengths below are the guesses the voice then fixes; see build/timing.json)"""
import json, pathlib
HERE = pathlib.Path(__file__).parent
W = {"color": "#f6f6fa"}
ZS = {"leader": 1.0, "m1": -0.35, "m2": 2.4, "m3": 0.45, "m4": 1.8, "m5": 1.25}
names = list(ZS)
DUR = {"A": 3.3, "B": 2.7, "C": 3.0, "D": 3.2, "E": 3.2}

def gap(x): return round(0.3 + 2.6 * round((x - 0.3) / 2.6), 2)          # the nearest gap between merlons: where the boss can stand

def runner(who, x0, x1, dur, delay, extra=None, act="run"):
    z = ZS[who]; d = delay
    a = [{"t": 0, "do": "idle"}] if d else []
    a.append({"t": d, "do": act, "to": [x1, 0, z], "dur": max(0.5, dur - d - 0.1)})
    return {"who": who, "at": [x0, 0, z], "actions": a + (extra or [])}

def cam(x0, x1, y=2.4, z=15.5, look=3.2, fov=50, off=1.6):
    return {"from": [x0 + off, y, z], "to": [x1 + off, y, z - 0.8], "look_from": [x0 + off - 0.3, look, 0], "look_to": [x1 + off - 0.3, look, 0], "fov": fov}

def keys_of(actor, y, z):
    """Tag keys that follow an actor: its position at the start and at the end of every action that moves it."""
    x = actor["at"][0]; ks = [{"t": 0, "at": [x, y, z], "ease": "linear"}]
    for a in actor["actions"]:
        if "to" in a:
            if a["t"] > ks[-1]["t"]: ks.append({"t": a["t"], "at": [x, y, z], "ease": "linear"})
            x = a["to"][0]; ks.append({"t": round(a["t"] + a["dur"], 3), "at": [x, y, z], "ease": "linear"})
    return ks

def tag_props(leader, bossa):
    return [{"type": "nametag", "at": leader["at"], "text": "LEADER", "color": "#ffd23a", "size": 0.75, "height": 2.95, "keys": keys_of(leader, 0, 0.8)},
            {"type": "nametag", "at": [bossa["at"][0], 4.95, -3.4], "text": "BOSS", "color": "#ff6b6b", "size": 0.75, "height": 2.95, "keys": keys_of(bossa, 4.95, -3.4)}]

def tags(d, xl0, xl1, bx, bx1=None):
    return [{"type": "nametag", "at": [xl0, 0, 0.8], "text": "LEADER", "color": "#ffd23a", "size": 0.75, "height": 2.95,
             "keys": [{"t": 0, "at": [xl0, 0, 0.8], "ease": "linear"}, {"t": d, "at": [xl1, 0, 0.8], "ease": "linear"}]},
            {"type": "nametag", "at": [bx, 4.95, -3.4], "text": "BOSS", "color": "#ff6b6b", "size": 0.75, "height": 2.95,
             "keys": [{"t": 0, "at": [bx, 4.95, -3.4], "ease": "linear"}, {"t": d, "at": [bx1 if bx1 is not None else bx, 4.95, -3.4], "ease": "linear"}]}]

def boss(bx, d, acts, to=None, t_run=0.2):
    a = acts[:]
    if to is not None: a.append({"t": t_run, "do": "run", "to": [to, 4.95, -3.4], "dur": d - t_run - 0.2})
    return {"who": "boss", "at": [bx, 4.95, -3.4], "actions": sorted(a, key=lambda x: x["t"])}

def chain(who, x0, segs, delay=0.0):
    """One actor's timeline from segments [(do, dx, dur, extra)]; each segment moves it dx metres along the lane (dx 0 = in place)."""
    z = ZS[who]; t = delay; x = x0; acts = [{"t": 0, "do": "idle"}] if delay else []
    for do, dx, dur, *ex in segs:
        a = {"t": round(t, 3), "do": do, "dur": dur, **(ex[0] if ex else {})}
        if dx: x = round(x + dx, 3); a["to"] = [x, 0, z]
        acts.append(a); t += dur
    return {"who": who, "at": [x0, 0, z], "actions": acts}

shots = []
# ---- A: the boss throws, a boulder falls into the lane and the team runs
d = DUR["A"]; xs = {"leader": -0.5, "m1": -3.0, "m2": -2.2, "m3": -4.0, "m4": -1.2, "m5": -3.3}
A_acts = [chain("leader", xs["leader"], [("run", 6.4, d - 0.15)], 0.0),
          chain("m1", xs["m1"], [("run", 2.0, 1.0), ("jump", 1.6, 0.85, {"height": 1.3, "air": 0.6}), ("run", 2.4, d - 1.85 - 0.15)], 0.25),
          chain("m2", xs["m2"], [("run", 5.6, d - 0.4)], 0.15),
          chain("m3", xs["m3"], [("run", 4.6, d - 0.6)], 0.45),
          chain("m4", xs["m4"], [("run", 2.2, 1.0), ("jump", 1.8, 0.85, {"height": 1.6, "air": 0.6}), ("run", 3.0, d - 1.85 - 0.3)], 0.0),
          chain("m5", xs["m5"], [("run", 5.3, d - 0.5)], 0.35)]
BA = boss(gap(-2.3), d, [{"t": 0, "do": "idle"}, {"t": 0.15, "do": "throw"}], to=gap(4.2), t_run=1.2)
shots.append({"id": "A", "world": "night", "camera": cam(-1.5, 3.8),
  "props": tag_props(A_acts[0], BA) + [{"type": "boulder", "at": [-4.6, 0, 0.75], "r": 1.05, "fall": 5.5, "t0": 0.5, "dx": 10.5, "dur": 2.6}],
  "actors": [BA] + A_acts, "shake": [{"t": 1.0, "amp": 0.3, "dur": 0.5}], "sfx": [{"type": "thud", "t": 1.05, "gain": 0.7}]})
# ---- B: close chase, the leader looks back at the boulder
d = DUR["B"]; xs = {"leader": 5.2, "m1": 3.0, "m2": 3.9, "m3": 2.3, "m4": 4.6, "m5": 2.7}
B_acts = [chain("leader", xs["leader"], [("run", 6.4, d - 0.1, {"turn": 0.6})], 0.0),
          chain("m1", xs["m1"], [("run", 5.6, d - 0.3)], 0.2),
          chain("m2", xs["m2"], [("run", 1.5, 0.9), ("fall", 0.6, 0.9, {"dir": 1}), ("run", 2.8, d - 1.8 - 0.4)], 0.1),
          chain("m3", xs["m3"], [("run", 4.6, d - 0.5)], 0.4),
          chain("m4", xs["m4"], [("run", 3.0, 1.2), ("jump", 1.8, 0.8, {"height": 1.2, "air": 0.55}), ("run", 1.2, d - 2.0 - 0.3)], 0.0),
          chain("m5", xs["m5"], [("run", 5.2, d - 0.4)], 0.3)]
BB = boss(gap(6), d, [{"t": 0, "do": "idle"}, {"t": 0.0, "do": "shout"}], to=gap(11), t_run=0.6)
shots.append({"id": "B", "world": "night", "camera": cam(5.0, 10.2, z=13.5, look=2.5, fov=48),
  "props": tag_props(B_acts[0], BB) + [{"type": "boulder", "at": [2.6, 0, 0.75], "r": 1.05, "dx": 10.0, "dur": 2.7, "t0": 0}],
  "actors": [BB] + B_acts})
# ---- C: a trench of fire; the boss tips a plank (a bridge); some cross it, some leap
d = DUR["C"]; X0, X1 = 13.8, 18.6                                              # trench edges
xs = {"leader": 10.8, "m1": 8.6, "m2": 9.6, "m3": 7.6, "m4": 10.2, "m5": 8.0}
def cross(w, x0, delay, how):
    z = ZS[w]; a = [{"t": 0, "do": "idle"}] if delay else []
    if how == "bridge":
        a += [{"t": delay, "do": "run", "to": [X0 - 0.3, 0, z], "dur": 1.0 + (X0 - 0.3 - x0) / 3.2 - 0.6}, ]
        t1 = a[-1]["t"] + a[-1]["dur"]
        a += [{"t": t1, "do": "run", "to": [X1 + 2.4, 0, z], "dur": (X1 + 2.7 - X0) / 3.6}]
    else:
        a += [{"t": delay, "do": "run", "to": [X0 - 1.0, 0, z], "dur": 0.8 + (X0 - 1.0 - x0) / 3.2 - 0.6}]
        t1 = a[-1]["t"] + a[-1]["dur"]
        a += [{"t": t1, "do": "jump", "to": [X1 + 0.8, 0, z], "dur": 1.15, "height": 1.9, "air": 0.85}, {"t": t1 + 1.15, "do": "run", "to": [X1 + 3.2, 0, z], "dur": 0.9}]
    return {"who": w, "at": [x0, 0, z], "actions": a}
C_acts = [cross("leader", xs["leader"], 0, "bridge"), cross("m1", xs["m1"], 0.1, "bridge"), cross("m2", xs["m2"], 0.05, "leap"),
          cross("m3", xs["m3"], 0.3, "bridge"), cross("m4", xs["m4"], 0.1, "leap"), cross("m5", xs["m5"], 0.5, "bridge")]
BC = boss(gap(12), d, [{"t": 0, "do": "idle"}, {"t": 0.2, "do": "push"}], to=gap(20), t_run=1.2)
shots.append({"id": "C", "world": "night", "camera": {"from": [13.6, 2.4, 15.0], "to": [17.2, 2.4, 14.2], "look_from": [14.6, 3.1, 0], "look_to": [18.0, 3.1, 0], "fov": 50},
  "props": tag_props(C_acts[0], BC) + [{"type": "fire_pit", "at": [(X0 + X1) / 2, 0, 0.8], "len": X1 - X0, "r": 1.55, "size": 1.0},
    {"type": "plank", "at": [X0 - 0.4, 0.4, 0.8], "len": X1 - X0 + 1.1, "width": 1.7, "t0": 0.35, "up": 1.3}],
  "actors": [BC] + C_acts})
# ---- D: the gate drops; everybody squeezes under
d = DUR["D"]; xs = {"leader": 20.3, "m1": 18.4, "m2": 19.2, "m3": 17.6, "m4": 19.9, "m5": 18.0}
GX = 25.0
D_acts = []
for i, w in enumerate(names):
    x0 = xs[w]; z = ZS[w]; sp = 3.7
    a = [{"t": 0.0, "do": "run", "to": [GX + 3.6, 0, z], "dur": (GX + 3.6 - x0) / sp}]
    D_acts.append({"who": w, "at": [x0, 0, z], "actions": a})
D_acts[-1] = chain("m5", xs["m5"], [("run", GX - 0.2 - xs["m5"], 1.55), ("fall", 1.3, 0.8, {"dir": 1}), ("run", 2.6, 0.9)], 0.0)
D_acts[2] = chain("m2", xs["m2"], [("run", 3.6, 1.0), ("jump", 1.6, 0.7, {"height": 0.8, "air": 0.45}), ("run", 4.3, 1.4)], 0.0)
BD = boss(gap(21), d, [{"t": 0, "do": "idle"}, {"t": 0.3, "do": "pull"}], to=gap(28), t_run=1.6)
shots.append({"id": "D", "world": "night", "camera": {"from": [22.2, 2.3, 14.5], "to": [26.6, 2.3, 13.8], "look_from": [22.6, 3.0, 0], "look_to": [26.8, 3.0, 0], "fov": 50},
  "props": tag_props(D_acts[0], BD) + [{"type": "portcullis", "at": [GX, 0, -1.55], "rot": -90, "w": 4.2, "h": 4.4, "t0": 0.7, "dur": 1.5}],
  "actors": [BD] + D_acts, "shake": [{"t": 2.2, "amp": 0.35, "dur": 0.5}], "sfx": [{"type": "thud", "t": 2.2, "gain": 0.7}]})
# ---- E: the glowing door, the team arrives and cheers
d = DUR["E"]; DX = 36.0
xs = {"leader": 31.0, "m1": 29.0, "m2": 29.8, "m3": 28.2, "m4": 30.4, "m5": 28.6}
stop = {"leader": 35.2, "m1": 33.6, "m2": 34.6, "m3": 32.6, "m4": 34.0, "m5": 33.0}
E_acts = []
for i, w in enumerate(names):
    z = ZS[w]; run_d = (stop[w] - xs[w]) / 3.4
    E_acts.append({"who": w, "at": [xs[w], 0, z], "actions": [{"t": 0, "do": "run", "to": [stop[w], 0, z], "dur": run_d},
        {"t": run_d + 0.05 + 0.08 * i, "do": "cheer"}, {"t": run_d + 0.9 + 0.1 * i, "do": "jump", "height": 0.9, "air": 0.5}]})
shots.append({"id": "E", "world": "night", "camera": {"from": [32.0, 2.3, 14.0], "to": [34.4, 2.2, 12.6], "look_from": [33.0, 3.0, 0], "look_to": [35.0, 3.0, 0], "fov": 50},
  "props": [{"type": "glow_door", "at": [DX, 0, -1.55], "rot": -90, "w": 3.2, "h": 4.3, "t0": 0.6}, {"type": "war_drum", "at": [31.5, 0, 2.6], "rot": -20, "scale": 0.8, "t0": 0.2, "every": 0.45, "n": 9}] + [tag_props(E_acts[0], boss(gap(33), d, []))[0]],
  "actors": E_acts})

script = "[[A]] One boss. One wall. [[hold 1.6]] [[B]] The boulder comes first. [[hold 1.3]] [[C]] Then the fire. [[hold 2.0]] [[D]] Then the gate. [[hold 2.2]] [[E]] And the door was open. [[hold 1.5]]"
spec = {"title": "Try to Best demo", "size": [1080, 1920], "fps": 30, "tail": 0.6, "style": "story", "series": "try-to-best", "output": "final",
  "voice": {"provider": "kokoro", "kokoro_voice": "am_puck", "speed": 1.0}, "music": {"file": "music/video2_story.mp3"},
  "quality": {"post": True, "bloom": 0.35}, "captions": {"size": 90, "y": 0.8, "max_words": 3}, "script": script,
  "cast": {"boss": {**W, "signature": "scarf", "signatureColor": "#8a2be2"}, "leader": {**W, "signature": "scarf", "signatureColor": "#ffd23a"}, **{m: dict(W) for m in names[1:]}},
  "worlds": {"night": {"theme": "lib_castle_night", "sky": "night_lit", "seed": 9}}, "shots": shots}
(HERE / "spec.json").write_text(json.dumps(spec, indent=1), encoding="utf-8")
print("wrote spec.json")
