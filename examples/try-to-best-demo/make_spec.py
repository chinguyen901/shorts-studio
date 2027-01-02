"""Try to Best, format A (Boss vs Leader, ~37 s): white 3D stick figures, no voice, music only, labels BOSS / LEADER.
Writes spec.json:  python make_spec.py"""
import json, pathlib
HERE = pathlib.Path(__file__).parent
WHITE, DARK, BOSSC = {"color": "#f4f4f8", "stick": True}, {"color": "#a9a9b8", "stick": True}, {"color": "#7a7a8a", "stick": True}
ZS = {"leader": 1.0, "m1": -0.5, "m2": 2.6, "m3": 0.4, "m4": 1.9, "m5": 3.0}
OFF = {"leader": 0.0, "m1": -4.0, "m2": 1.8, "m3": -6.2, "m4": -2.0, "m5": 3.6}   # where each one runs behind the leader
DELAY = {"leader": 0.0, "m1": 0.35, "m2": 0.1, "m3": 0.6, "m4": 0.05, "m5": 0.25}
names = list(ZS)
BZ = {"boss": -2.7, "b1": -3.5, "b2": -2.3, "b3": -3.9, "b4": -2.9}
DUR = {"A": 3.4, "B": 4.2, "B2": 1.8, "C": 4.6, "C2": 1.6, "D": 5.2, "E": 5.0, "F": 4.4, "G": 3.6, "H": 3.2}
BY = 4.95
BOFF = [-2.2, 3.0, -4.6, 1.2]

def chain(who, x0, z, y, segs, delay=0.0):
    t = delay; x = x0; acts = [{"t": 0, "do": "idle"}] if delay else []
    for do, dx, dur, *ex in segs:
        a = {"t": round(t, 3), "do": do, "dur": round(dur, 3), **(ex[0] if ex else {})}
        if dx: x = round(x + dx, 3); a["to"] = [x, y, z]
        acts.append(a); t += dur
    return {"who": who, "at": [x0, y, z], "actions": acts}

def member(who, xa, xb, d, delay=None, ev=None):
    """run from xa to xb inside d seconds; ev = (fraction of the run, action, metres moved by it, its seconds, extra) splices a jump / fall / push in."""
    delay = DELAY[who] if delay is None else delay
    T = d - delay - 0.08; L = xb - xa
    if not ev: return chain(who, xa, ZS[who], 0, [("run", L, T)], delay)
    f, do, dxe, de, ex = ev
    v = (L - dxe) / (T - de); d1 = f * (L - dxe)
    return chain(who, xa, ZS[who], 0, [("run", d1, d1 / v), (do, dxe, de, ex), ("run", L - dxe - d1, (L - dxe - d1) / v)], delay)

def stand(who, x, acts, z=None):
    return {"who": who, "at": [x, 0, ZS[who] if z is None else z], "actions": acts}

def keys_of(actor, y, z):
    x = actor["at"][0]; ks = [{"t": 0, "at": [x, y, z], "ease": "linear"}]
    for a in actor["actions"]:
        if "to" in a:
            if a["t"] > ks[-1]["t"]: ks.append({"t": a["t"], "at": [x, y, z], "ease": "linear"})
            x = a["to"][0]; ks.append({"t": round(a["t"] + a["dur"], 3), "at": [x, y, z], "ease": "linear"})
    return ks

def tags(leader, boss):
    return [{"type": "nametag", "at": leader["at"], "text": "LEADER", "color": "#ffd23a", "size": 0.62, "height": 2.75, "keys": keys_of(leader, 0, ZS["leader"])},
            {"type": "nametag", "at": boss["at"], "text": "BOSS", "color": "#ff6b6b", "size": 0.62, "height": 2.95, "keys": keys_of(boss, BY, BZ["boss"])}]

def rampart(x0, x1, d, acts=None, run_at=0.3):
    """the boss and his three men run along the wall above, a little ahead of the team; acts = {who: [actions before the run]}"""
    out = []
    for i, (w, z) in enumerate(BZ.items()):
        pre = (acts or {}).get(w, []); ax = x0 + (0 if w == "boss" else BOFF[i - 1]); bx = x1 + (0 if w == "boss" else BOFF[i - 1])
        a = list(pre) + [{"t": run_at + 0.15 * i, "do": "run", "to": [bx, BY, z], "dur": d - run_at - 0.15 * i - 0.1}]
        out.append({"who": w, "at": [ax, BY, z], "height": 3.2, "actions": a})
    return out

def react(ramp, rs):
    """rs = {who: [(t, action, dur)]}: the man stops running at t, does the action for dur seconds, then runs on at the same speed"""
    for a in ramp:
        ev = sorted(rs.get(a["who"], []))
        if not ev: continue
        run = next(x for x in a["actions"] if x.get("do") == "run" and "to" in x); rest = [x for x in a["actions"] if x is not run]
        x0 = a["at"][0]; x1 = run["to"][0]; t0 = run["t"]; T = run["dur"]; tt = t0; xx = x0; out = []
        moving = T - sum(d for _, _, d in ev); v = (x1 - x0) / moving if moving > 0 else 0
        for (te, do, de) in ev:
            te = max(te, tt)
            if te > tt: nx = xx + v * (te - tt); out.append({"t": round(tt, 3), "do": "run", "to": [round(nx, 3), BY, a["at"][2]], "dur": round(te - tt, 3)}); xx = nx
            out.append({"t": round(te, 3), "do": do, "dur": de}); tt = te + de
        if tt < t0 + T + sum(d for _, _, d in ev) - 0.05: out.append({"t": round(tt, 3), "do": "run", "to": [x1, BY, a["at"][2]], "dur": round(max(0.1, t0 + T - tt + 0.0), 3)})
        a["actions"] = rest + out
    return ramp

def cam(x0, x1, y=3.4, z=13.6, look=4.4, fov=62, off=1.0):
    return {"from": [x0 + off, y, z], "to": [x1 + off, y, z - 0.8], "look_from": [x0 + off - 0.3, look, 0], "look_to": [x1 + off - 0.3, look, 0], "fov": fov}

shots = []
def add(sid, cam_, props, actors, **kw): shots.append({"id": sid, "world": "night", "camera": cam_, "props": props, "actors": actors, **kw})
def team(x_lead0, x_lead1, d, evs=None, delay0=0.0):
    evs = evs or {}
    return [member(w, x_lead0 + OFF[w], x_lead1 + OFF[w], d, (DELAY[w] + delay0), evs.get(w)) for w in names]

# ---- A: the wall, the boss above, the team below; they set off
d = DUR["A"]
A_team = [stand(w, -1.0 + OFF[w], [{"t": 0, "do": "idle"}, {"t": 2.3 + DELAY[w], "do": "run", "to": [3.0 + OFF[w], 0, ZS[w]], "dur": d - 2.3 - DELAY[w] - 0.1}]) for w in names]
A_ramp = rampart(-1.5, 3.5, d, {"boss": [{"t": 0, "do": "idle"}, {"t": 0.3, "do": "point"}], "b1": [{"t": 0, "do": "laugh"}], "b2": [{"t": 0, "do": "idle"}, {"t": 0.6, "do": "cheer"}], "b3": [{"t": 0, "do": "idle"}, {"t": 0.9, "do": "laugh"}]}, run_at=2.4)
add("A", cam(-4.6, -1.0, fov=52), tags(A_team[0], A_ramp[0]), A_ramp + A_team)
# ---- B: a big plank drops from the wall; the team hops over it
d = DUR["B"]; PX = 11.0
B_team = team(3.0, 20.0, d, {w: (0.5 - 0.06 * names.index(w), "jump", 2.0, 0.75, {"height": 1.1, "air": 0.55}) for w in names})
B_ramp = rampart(1.5, 21.5, d, {"boss": [{"t": 0, "do": "idle"}, {"t": 0.3, "do": "point"}], "b1": [{"t": 0, "do": "push"}], "b2": [{"t": 0, "do": "push"}]}, run_at=1.2)
B_ramp = react(B_ramp, {"boss": [(1.0, "point", 1.0)], "b2": [(1.4, "laugh", 1.2)], "b4": [(1.6, "cheer", 1.2)], "b1": [(2.9, "facepalm", 1.0)]})
add("B", cam(1.0, 17.6), tags(B_team[0], B_ramp[0]) + [{"type": "plank", "at": [PX, 0, 0.9], "mode": "drop", "len": 4.4, "width": 1.5, "t0": 0.8, "height": 5.2}], B_ramp + B_team,
    shake=[{"t": 1.3, "amp": 0.3, "dur": 0.4}], sfx=[{"type": "thud", "t": 1.3, "gain": 0.7}])
# ---- B2: close and low: the big plank slams down, two men leap over it
d = DUR["B2"]
B2_team = [chain("leader", 9.4, 1.0, 0, [("run", 1.4, 0.5), ("jump", 3.0, 0.8, {"height": 1.2, "air": 0.55}), ("run", 3.0, 0.7)]),
           chain("m2", 8.6, 2.0, 0, [("run", 1.4, 0.5), ("jump", 3.0, 0.8, {"height": 1.3, "air": 0.55}), ("run", 3.0, 0.7)], 0.15)]
add("B2", {"from": [9.0, 0.6, 7.2], "to": [11.0, 1.1, 6.0], "look_from": [10.8, 1.2, 0], "look_to": [11.4, 1.4, 0], "fov": 55},
    [{"type": "plank", "at": [PX, 0, 0.9], "mode": "drop", "len": 4.4, "width": 1.5, "t0": 0.2, "height": 5.2}], B2_team, shake=[{"t": 0.7, "amp": 0.4, "dur": 0.4}], sfx=[{"type": "thud", "t": 0.7, "gain": 0.7}])
# ---- C: a boulder drops among them and rolls after them; one stumbles and gets up
d = DUR["C"]
C_team = team(20.0, 38.0, d, {"m2": (0.55, "fall", 1.3, 0.85, {"dir": 1}), "m4": (0.3, "jump", 1.8, 0.75, {"height": 1.3, "air": 0.55})})
C_ramp = rampart(18.5, 39.0, d, {"boss": [{"t": 0, "do": "idle"}, {"t": 0.1, "do": "throw"}], "b1": [{"t": 0, "do": "push"}], "b3": [{"t": 0, "do": "shout"}]}, run_at=1.2)
C_ramp = react(C_ramp, {"boss": [(0.6, "throw", 0.9), (3.4, "facepalm", 1.0)], "b1": [(1.0, "push", 1.0)], "b3": [(1.5, "shout", 1.0)], "b4": [(2.4, "laugh", 1.3)]})
add("C", cam(17.8, 35.0), tags(C_team[0], C_ramp[0]) + [{"type": "boulder", "at": [19.6, 0, 0.8], "r": 1.15, "fall": 5.6, "t0": 0.3, "dx": 17.0, "dur": 4.4}], C_ramp + C_team,
    shake=[{"t": 0.9, "amp": 0.35, "dur": 0.5}], sfx=[{"type": "thud", "t": 0.85, "gain": 0.7}])
# ---- C2: close: the boulder thunders past the camera; one man dives clear
d = DUR["C2"]
C2_team = [chain("m3", 21.0, 1.4, 0, [("run", 2.4, 0.7), ("fall", 1.3, 0.7, {"dir": 1}), ("run", 3.0, 0.8)]),
           chain("m4", 20.0, 2.6, 0, [("run", 2.6, 0.7), ("jump", 2.4, 0.7, {"height": 1.0, "air": 0.5}), ("run", 2.5, 0.6)], 0.1)]
add("C2", {"from": [19.5, 0.9, 7.0], "to": [22.5, 1.2, 6.0], "look_from": [21.0, 1.3, 0], "look_to": [23.0, 1.4, 0], "fov": 55},
    [{"type": "boulder", "at": [18.0, 0, 0.8], "r": 1.15, "dx": 7.0, "dur": 1.5, "t0": 0.0}], C2_team, shake=[{"t": 0.4, "amp": 0.3, "dur": 0.5}])
# ---- D: a trench of fire; a plank tips over it; some cross, some leap
d = DUR["D"]; X0, X1 = 47.0, 51.8
def cross(w, xa, delay, how):
    z = ZS[w]; a = [{"t": 0, "do": "idle"}] if delay else []
    if how == "bridge":
        a += [{"t": delay, "do": "run", "to": [X0 - 0.4, 0, z], "dur": (X0 - 0.4 - xa) / 3.6}]; t1 = a[-1]["t"] + a[-1]["dur"]
        a += [{"t": t1, "do": "run", "to": [X1 + 4.0, 0, z], "dur": (X1 + 4.4 - X0) / 3.6}]
    else:
        a += [{"t": delay, "do": "run", "to": [X0 - 1.1, 0, z], "dur": (X0 - 1.1 - xa) / 3.6}]; t1 = a[-1]["t"] + a[-1]["dur"]
        a += [{"t": t1, "do": "jump", "to": [X1 + 0.9, 0, z], "dur": 1.2, "height": 2.0, "air": 0.9}, {"t": t1 + 1.2, "do": "run", "to": [X1 + 4.0, 0, z], "dur": 0.9}]
    return {"who": w, "at": [xa, 0, z], "actions": a}
xs = {w: 39.0 + OFF[w] for w in names}
hows = {"leader": "bridge", "m1": "bridge", "m2": "leap", "m3": "bridge", "m4": "leap", "m5": "bridge"}
D_team = [cross(w, xs[w], DELAY[w] * 0.5, hows[w]) for w in names]
D_ramp = rampart(39.0, 56.0, d, {"boss": [{"t": 0, "do": "idle"}, {"t": 0.3, "do": "point"}], "b2": [{"t": 0, "do": "idle"}, {"t": 0.5, "do": "push"}]}, run_at=1.6)
D_ramp = react(D_ramp, {"boss": [(1.4, "point", 1.2)], "b2": [(0.9, "push", 1.0)], "b3": [(2.5, "laugh", 1.2)], "b1": [(3.7, "sad", 1.0)]})
add("D", {"from": [43.0, 2.9, 12.8], "to": [51.5, 2.9, 12.2], "look_from": [44.0, 4.0, 0], "look_to": [52.5, 4.0, 0], "fov": 50},
    tags(D_team[0], D_ramp[0]) + [{"type": "fire_pit", "at": [(X0 + X1) / 2, 0, 0.9], "len": X1 - X0, "r": 1.6, "size": 1.0},
    {"type": "plank", "at": [X0 - 0.4, 0.4, 0.9], "len": X1 - X0 + 1.2, "width": 1.7, "t0": 1.0, "up": 1.3}], D_ramp + D_team)
# ---- E: a stone block drops in the lane; the team braces and pushes it out of the way
d = DUR["E"]; SX = 64.0
E_team = []
for w in names:
    xa = 55.5 + OFF[w] * 0.8; z = ZS[w]
    if w in ("leader", "m2", "m4", "m5"):   # pushers line up behind the block
        px = SX - 1.6 - (0.0 if w == "leader" else 0.5 * names.index(w))
        E_team.append(chain(w, xa, z, 0, [("run", px - xa, (px - xa) / 3.6), ("push", 3.4, 1.5), ("run", 5.0, 1.5)], DELAY[w] * 0.5))
    else:   # the others climb over it
        E_team.append(chain(w, xa, z, 0, [("run", SX - 1.7 - xa, (SX - 1.7 - xa) / 3.6), ("jump", 3.6, 0.95, {"height": 2.6, "air": 0.8}), ("run", 4.0, 1.2)], DELAY[w] * 0.5))
E_ramp = rampart(54.0, 70.0, d, {"boss": [{"t": 0, "do": "idle"}, {"t": 0.3, "do": "pull"}], "b1": [{"t": 0, "do": "laugh"}]}, run_at=2.0)
E_ramp = react(E_ramp, {"boss": [(0.6, "pull", 1.0)], "b1": [(1.2, "laugh", 1.0)], "b4": [(2.0, "cheer", 1.2)], "b2": [(3.4, "facepalm", 1.0)]})
tpush = max(a["t"] for a in E_team[0]["actions"] if a["do"] == "push")
add("E", cam(58.0, 71.0), tags(E_team[0], E_ramp[0]) + [{"type": "stone_block", "at": [SX, 0, 1.2], "w": 1.8, "h": 2.2, "d": 2.6, "fall": 5.4, "t0": 0.4, "push": [round(tpush, 2), 3.4, 1.5]}], E_ramp + E_team,
    shake=[{"t": 0.95, "amp": 0.4, "dur": 0.5}], sfx=[{"type": "thud", "t": 0.9, "gain": 0.8}])
# ---- F: the gate drops; everybody squeezes under
d = DUR["F"]; GX = 82.0
F_team = []
for w in names:
    xa = 72.0 + OFF[w]; z = ZS[w]
    if w == "m5": F_team.append(chain(w, xa, z, 0, [("run", GX - 0.6 - xa, (GX - 0.6 - xa) / 3.7), ("fall", 1.3, 0.8, {"dir": 1}), ("run", 3.0, 0.9)], DELAY[w] * 0.5))
    else:
        k = names.index(w); xs0 = xa - 0.7 * k; xe = GX + 3.0 + 1.3 * k
        F_team.append(chain(w, xs0, z, 0, [("run", xe - xs0, (xe - xs0) / (3.1 + 0.22 * k))], DELAY[w]))
F_ramp = rampart(71.0, 88.0, d, {"boss": [{"t": 0, "do": "idle"}, {"t": 0.3, "do": "pull"}]}, run_at=1.7)
F_ramp = react(F_ramp, {"boss": [(0.8, "pull", 1.0), (3.2, "sad", 1.0)], "b3": [(2.0, "laugh", 1.2)], "b4": [(1.4, "shout", 1.0)]})
add("F", cam(70.0, 84.0), tags(F_team[0], F_ramp[0]) + [{"type": "portcullis", "at": [GX, 0, -1.55], "rot": -90, "w": 4.2, "h": 4.4, "t0": 0.9, "dur": 1.5}], F_ramp + F_team,
    shake=[{"t": 2.4, "amp": 0.35, "dur": 0.5}], sfx=[{"type": "thud", "t": 2.4, "gain": 0.7}])
# ---- G: the glowing door; the team arrives and cheers; the bosses react
d = DUR["G"]; DX = 99.0
stop = {w: 95.4 + OFF[w] * 0.35 for w in names}
G_team = []
for i, w in enumerate(names):
    xa = 88.0 + OFF[w]; z = ZS[w]; rd = (stop[w] - xa) / 3.6
    G_team.append(chain(w, xa, z, 0, [("run", stop[w] - xa, rd), ("cheer", 0, 0.9 + 0.1 * i), ("jump", 0, 0.7, {"height": 0.9, "air": 0.5}), ("cheer", 0, 2.0)], DELAY[w] * 0.5))
G_ramp = []
for i, (w, z) in enumerate(BZ.items()):
    bx = 93.5 + (0 if w == "boss" else BOFF[i - 1])
    G_ramp.append({"who": w, "at": [bx - 2.0, BY, z], "height": 3.2, "actions": [{"t": 0, "do": "run", "to": [bx, BY, z], "dur": 1.0}, {"t": 1.2, "do": "facepalm" if w in ("boss", "b3") else "laugh" if w == "b4" else "sad"}]})
add("G", {"from": [90.0, 3.0, 13.6], "to": [94.5, 2.9, 12.4], "look_from": [91.0, 4.1, 0], "look_to": [95.5, 4.1, 0], "fov": 60},
    tags(G_team[0], G_ramp[0]) + [{"type": "glow_door", "at": [DX, 0, -1.55], "rot": -90, "w": 3.2, "h": 4.3, "t0": 0.4}, {"type": "war_drum", "at": [89.6, 0, -0.9], "rot": -20, "scale": 0.8, "t0": 0.3, "every": 0.5, "n": 8}], G_ramp + G_team)
# ---- H: low close camera, the whole team runs into the glowing door
d = DUR["H"]
H_team = []
for w in names:
    k = names.index(w); xa = 94.5 + OFF[w] * 0.45
    H_team.append(chain(w, xa, ZS[w] * 0.55, 0, [("run", DX + 2.0 - xa, (DX + 2.0 - xa) / (3.3 + 0.2 * k))], 0.15 * k))
add("H", {"from": [94.0, 0.8, 8.8], "to": [98.0, 1.1, 6.2], "look_from": [97.0, 1.7, 0], "look_to": [99.4, 2.2, 0], "fov": 62},
    [{"type": "glow_door", "at": [DX, 0, -1.55], "rot": -90, "w": 3.2, "h": 4.3, "t0": 0.0}], H_team + [{"who": "boss", "at": [DX - 2.0, BY, BZ["boss"]], "height": 3.2, "actions": [{"t": 0, "do": "facepalm"}]}],
    shake=[{"t": 0.3, "amp": 0.2, "dur": 0.4}])
order = list(DUR); shots.sort(key=lambda s: order.index(s['id']))
script = " ".join(f"[[{k}]] [[hold {v}]]" for k, v in DUR.items())
spec = {"title": "Try to Best demo (format A)", "size": [1080, 1920], "fps": 30, "tail": 0.5, "style": "story", "series": "try-to-best", "format": "A", "output": "final",
  "characters": "stick3d", "voice": {"provider": "none"}, "music": {"file": "music/video2_story.mp3"}, "endcard": False, "transition": "cut",
  "quality": {"post": True, "bloom": 0.3}, "captions": {"enabled": False}, "script": script,
  "cast": {"boss": {**BOSSC, "build": "tall", "signature": "scarf", "signatureColor": "#8a2be2"}, "leader": {**WHITE, "signature": "scarf", "signatureColor": "#ffd23a"},
           **{m: dict(WHITE) for m in names[1:]}, **{b: dict(DARK) for b in ("b1", "b2", "b3", "b4")}},
  "worlds": {"night": {"theme": "lib_castle_night", "sky": "night_lit", "seed": 9}}, "shots": shots}
(HERE / "spec.json").write_text(json.dumps(spec, indent=1), encoding="utf-8")
print("wrote spec.json", sum(DUR.values()), "s")
