"""Adds an inside to every Mart (the blue-roofed 'm' door) in maps.json, like the Poke Marts of Gen 4-5.

Run from the project folder:   python Tools/gen_marts.py
Run it after gen_centers.py (and again whenever gen_region.py remakes the towns). Safe to run again:
it removes the Mart interiors it made before and rebuilds them.

Inside each one, two clerks stand behind the counter:
  - the main clerk sells the standard supplies. Every Mart has the same ones, and more are unlocked
    with each badge (see Items.StandardStock);
  - the specialty clerk sells things you can only buy in that town.
Talk to either one across the counter for Buy / Sell / See ya!

Interior tiles (drawn by SpriteFactory, theme "mart"):
  w wall   O window   b wall shelf   v counter   Z standing shelf   o floor   U potted plant   E exit mat
"""
import json, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from gen_houses import SHIRTS, HAIRS, CAPS   # noqa: E402

MAPS = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources', 'maps.json')

ROOM = [
    "wwwwwwwwwwwww",
    "wbbbwwOwwbbbw",
    "wooooooooooow",
    "wvvvvvoZZoZZw",
    "wooooooooooow",
    "wUooooZZoZZow",
    "wooooooooooow",
    "wooooooooooUw",
    "woooooEooooow",
    "wwwwwwwwwwwww",
]
MAIN_X, SPECIAL_X, CLERK_ROW = 2, 4, 2
SHOPPER_SPOTS = [(8, 4), (11, 4), (6, 6), (9, 6), (2, 6), (7, 7)]

CHATTER = [
    ["Every time you earn a Gym badge, all the Marts start selling more supplies."],
    ["The clerk on the right sells things you can't buy anywhere else. Every town is different!"],
    ["Buy 10 Catch Orbs at once and they throw in a free Super Orb!"],
    ["I always stock up on Potions before a long route."],
    ["You can sell treasures and spare items here too. The clerk pays half what they cost."],
    ["Repel Spray keeps weaker wild MonCubs away. Handy when you just want to get somewhere!"],
    ["I'm saving up for Ultra Orbs. They only sell them once you have 5 badges."],
]


def main():
    for row in ROOM:
        assert len(row) == 13, (row, len(row))
    d = json.load(open(MAPS))
    d["maps"] = [m for m in d["maps"] if not m["id"].startswith("mart_")]
    for m in d["maps"]:
        m["warps"] = [w for w in (m.get("warps") or []) if not w["to"].startswith("mart_")]

    ih = len(ROOM)
    wy = lambda row: ih - 1 - row
    mat = next((c, wy(r)) for r, row in enumerate(ROOM) for c, ch in enumerate(row) if ch == "E")
    nid = 4000
    made = 0
    for m in list(d["maps"]):
        if m.get("kind") != "outdoor":
            continue
        rows = m["rows"]
        doors = [(c, len(rows) - 1 - r) for r, row in enumerate(rows) for c, ch in enumerate(row) if ch == "m"]
        for k, (dx, dy) in enumerate(doors):
            rng = random.Random(sum(map(ord, m["id"])) * 1931 + k)
            mid = "mart_%s" % m["id"] + ("" if k == 0 else "_%d" % k)
            npcs = []

            def person(name, kind, x, row, facing, lines, item="", cap=None, shirt=None, hair=None):
                nonlocal nid
                nid += 1
                npcs.append({"id": nid, "name": name, "kind": kind, "x": x, "y": wy(row), "facing": facing, "sight": 0,
                             "cap": cap if cap is not None else (rng.choice(CAPS) if rng.random() < 0.35 else ""),
                             "shirt": shirt or rng.choice(SHIRTS), "hair": hair or rng.choice(HAIRS),
                             "lines": lines, "defeat": "", "after": "", "team": [], "reward": 0, "badge": -1,
                             "needBadges": 0, "item": item, "count": 0})

            # clerks wear the Mart's blue uniform and cap
            person("Mart Clerk", "clerk", MAIN_X, CLERK_ROW, 0, ["Hi there! Welcome to the Mart.", "May I help you?"],
                   item="main", cap="#3F7EDC", shirt="#3F7EDC", hair=rng.choice(HAIRS))
            person("Specialty Clerk", "clerk", SPECIAL_X, CLERK_ROW, 0,
                   ["Welcome! At this counter we sell things you can only find here in %s." % m["name"], "Would you like to take a look?"],
                   item="special", cap="#3F7EDC", shirt="#5C9BEA", hair=rng.choice(HAIRS))
            spots = SHOPPER_SPOTS[:]
            rng.shuffle(spots)
            talk = CHATTER[:]
            rng.shuffle(talk)
            for i in range(1 if rng.random() < 0.5 else 2):
                x, row = spots[i]
                person(rng.choice(["Shopper", "Lass", "Youngster", "Hiker", "Lady", "Old Man", "Camper", "Ace Trainer"]),
                       "talker", x, row, rng.choice([1, 2, 3]), talk[i])

            interior = {"id": mid, "name": "%s Mart" % m["name"], "theme": "mart", "kind": "indoor", "rows": ROOM,
                        "warps": [{"x": mat[0], "y": mat[1], "to": m["id"], "tx": dx, "ty": dy - 1, "face": 0}],
                        "npcs": npcs, "signs": [], "grass": []}
            d["maps"].append(interior)
            m["warps"].append({"x": dx, "y": dy, "to": mid, "tx": mat[0], "ty": mat[1] + 1, "face": 1})
            made += 1

    json.dump(d, open(MAPS, "w"), indent=0)
    print("made %d Mart interiors" % made)


if __name__ == "__main__":
    main()
