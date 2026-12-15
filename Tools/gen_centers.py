"""Adds an inside to every Rest Center (the red-roofed 'H' door) in maps.json.

Run from the project folder:   python Tools/gen_centers.py
Run it after gen_houses.py (it uses the same tips). Safe to run again: it removes the
Rest Center interiors it made before and rebuilds them.

Inside each one: Nurse Maple behind the front desk (talk to her across the counter and
she heals your team on the healing machine), a PC, benches, plants and a couple of
trainers resting.

Interior tiles (drawn by SpriteFactory, theme "center"):
  w wall   O window   h healing machine (on the back wall)   v front desk   p PC
  o floor  u red carpet   e bench   U potted plant   E exit mat
"""
import json, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from gen_houses import TIPS, SHIRTS, HAIRS, CAPS   # noqa: E402

MAPS = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources', 'maps.json')

# the red carpet runs from the door up to the front desk
ROOM = [
    "wwwwwwwwwwwww",
    "wOwwwhwwwwOww",
    "wooooooooooow",
    "wUovvvvvvvopw",
    "wooooouooooow",
    "weeooouoooeew",
    "wooooouooooow",
    "wUoooouooooUw",
    "wooooooEooooow"[:6] + "E" + "ooooow",
    "wwwwwwwwwwwww",
]

NURSE_X = 6          # stands behind the desk, at the end of the carpet
VISITOR_SPOTS = [(2, 4), (10, 4), (3, 6), (9, 6), (1, 6), (11, 6)]

CHATTER = [
    ["Rest Centers are free! Come back whenever your MonCubs are tired."],
    ["If your whole team faints, you'll wake up at the last Rest Center you used."],
    ["I always rest up before I take on a Gym Leader."],
    ["Nurse Maple and her sisters run every Rest Center in the region. They all look the same to me!"],
    ["That PC over there is for the MonCub Storage System. Extra MonCubs you catch get sent there."],
    ["My MonCub was so tired... Now look at it, full of energy again!"],
]


def main():
    for row in ROOM:
        assert len(row) == 13, (row, len(row))
    d = json.load(open(MAPS))
    d["maps"] = [m for m in d["maps"] if not m["id"].startswith("center_")]
    for m in d["maps"]:
        m["warps"] = [w for w in (m.get("warps") or []) if not w["to"].startswith("center_")]

    ih = len(ROOM)
    wy = lambda row: ih - 1 - row
    mat = next((c, wy(r)) for r, row in enumerate(ROOM) for c, ch in enumerate(row) if ch == "E")
    nid = 3000
    made = 0
    for m in list(d["maps"]):
        if m.get("kind") != "outdoor":
            continue
        rows = m["rows"]
        doors = [(c, len(rows) - 1 - r) for r, row in enumerate(rows) for c, ch in enumerate(row) if ch == "H"]
        for k, (dx, dy) in enumerate(doors):
            rng = random.Random(sum(map(ord, m["id"])) * 977 + k)
            cid = "center_%s" % m["id"] + ("" if k == 0 else "_%d" % k)
            npcs = []

            def person(name, kind, x, row, facing, lines, cap=None, shirt=None, hair=None):
                nonlocal nid
                nid += 1
                npcs.append({"id": nid, "name": name, "kind": kind, "x": x, "y": wy(row), "facing": facing, "sight": 0,
                             "cap": cap if cap is not None else (rng.choice(CAPS) if rng.random() < 0.35 else ""),
                             "shirt": shirt or rng.choice(SHIRTS), "hair": hair or rng.choice(HAIRS),
                             "lines": lines, "defeat": "", "after": "", "team": [], "reward": 0, "badge": -1,
                             "needBadges": 0, "item": "", "count": 0})

            person("Nurse Maple", "nurse", NURSE_X, 2, 0,
                   ["Hello, and welcome to the Rest Center!", "We restore your tired MonCubs to full health.",
                    "Would you like to rest your MonCubs?"],
                   cap="#FFFFFF", shirt="#F8BBD0", hair="#F48FB1")
            spots = VISITOR_SPOTS[:]
            rng.shuffle(spots)
            talk = CHATTER[:] + [[t] for t in rng.sample(TIPS, 3)]
            rng.shuffle(talk)
            for i in range(2 if rng.random() < 0.6 else 3):
                x, row = spots[i]
                person(rng.choice(["Trainer", "Hiker", "Lass", "Youngster", "Ace Trainer", "Old Man", "Lady", "Camper"]),
                       "talker", x, row, rng.choice([0, 2, 3]), talk[i])

            interior = {"id": cid, "name": "%s Rest Center" % m["name"], "theme": "center", "kind": "indoor", "rows": ROOM,
                        "warps": [{"x": mat[0], "y": mat[1], "to": m["id"], "tx": dx, "ty": dy - 1, "face": 0}],
                        "npcs": npcs,
                        "signs": [{"x": 11, "y": wy(3), "text": "MonCub Storage System. Your extra MonCubs are kept safe here."}],
                        "grass": []}
            d["maps"].append(interior)
            m["warps"].append({"x": dx, "y": dy, "to": cid, "tx": mat[0], "ty": mat[1] + 1, "face": 1})
            made += 1

    json.dump(d, open(MAPS, "w"), indent=0)
    print("made %d Rest Center interiors" % made)


if __name__ == "__main__":
    main()
