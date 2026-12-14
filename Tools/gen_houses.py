"""Adds a furnished interior with people to talk to behind every house door ('D') in maps.json.

Run from the project folder:   python Tools/gen_houses.py
Safe to run again: it removes the interiors it made before and rebuilds them.

Interior tiles (drawn by SpriteFactory):
  w wall   O wall window   b bookshelf   K kitchen counter   o wood floor   u rug   E exit mat
  A table  c chair   V TV   U potted plant   I bed (head)   i bed (foot)
"""
import json, os, random

HERE = os.path.dirname(os.path.abspath(__file__))
MAPS = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources', 'maps.json')
DEX = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources', 'moncubs.json')

TEMPLATES = [
    # family room with a kitchen
    ["wwwwwwwwwww",
     "wbbOwwwOKKw",
     "wooooooooow",
     "woAAAooooow",
     "wococooooUw",
     "wUoouuuooVw",
     "wooouuuooow",
     "wooooEoooow",
     "wwwwwwwwwww"],
    # bedroom
    ["wwwwwwwwwww",
     "wOwwbbbwOww",
     "wIoooooooUw",
     "wioooooooIw",
     "woooAAoooiw",
     "woooccoooow",
     "wUoooooooVw",
     "wooooEoooow",
     "wwwwwwwwwww"],
    # study
    ["wwwwwwwwwww",
     "wbbbbOwbbbw",
     "wooooooooow",
     "woAAoooAAow",
     "wocooooocow",
     "wooooooooow",
     "wUoouuuooUw",
     "wooooEoooow",
     "wwwwwwwwwww"],
    # kitchen and diner
    ["wwwwwwwwwww",
     "wKKKKwOwbbw",
     "wooooooooow",
     "wooAAAoooow",
     "woococoooUw",
     "wooooooooow",
     "wVoooooooow",
     "wUoooEoooUw",
     "wwwwwwwwwww"],
]

# Floor tiles where people may stand, per template (column, row from the top)
SPOTS = [
    [(7, 2), (3, 4), (8, 4), (2, 6), (8, 6)],
    [(2, 2), (8, 3), (6, 5), (3, 5), (2, 6)],
    [(3, 5), (8, 5), (2, 2), (8, 2), (5, 3)],
    [(2, 2), (4, 5), (8, 3), (6, 2), (8, 6)],
]

NAMES = [("Mom", False), ("Grandpa", False), ("Grandma", False), ("Little Girl", False), ("Young Boy", True),
         ("Gentleman", False), ("Lady", False), ("Bookworm", False), ("Cook", True), ("Old Man", False),
         ("Hiker", True), ("Fisherman", True), ("Student", False), ("Collector", True), ("Twin", False)]
SHIRTS = ["#E57373", "#64B5F6", "#81C784", "#FFB74D", "#BA68C8", "#4DB6AC", "#F06292", "#A1887F", "#90A4AE", "#FFD54F"]
HAIRS = ["#3E2723", "#5D4037", "#212121", "#F5D06F", "#B0BEC5", "#E0E0E0", "#8D6E63", "#C62828"]
CAPS = ["#D32F2F", "#1976D2", "#388E3C", "#F57C00", "#7B1FA2"]

WEAK = {  # what each Gym type is weak to
    "grass": "Fire, Ice, Flying, Poison or Bug", "water": "Grass or Electric", "fire": "Water, Ground or Rock",
    "electric": "Ground", "rock": "Water, Grass, Fighting, Ground or Steel", "ice": "Fire, Fighting, Rock or Steel",
    "psychic": "Bug, Ghost or Dark", "dragon": "Ice, Dragon or Fairy",
}

TIPS = [
    "Hold Shift to run! You'll get around twice as fast.",
    "If your MonCubs get tired, rest at a Rest Center. Look for the red roof with the white cross.",
    "Press P to see your team. Pick Follow and that MonCub will walk along behind you!",
    "Face the water and press F to fish. Some MonCubs only live underwater!",
    "Different orbs are better at catching different MonCubs. A Net Orb works great on Water and Bug types.",
    "Press Esc to open the menu. Don't forget to save your game!",
    "Fire beats Grass, Grass beats Water, and Water beats Fire. It's the first thing every trainer learns!",
    "MonCubs grow stronger and sometimes evolve as they level up. Isn't that amazing?",
    "A Repel Spray keeps weak wild MonCubs away for a while. Handy on long routes!",
    "Wild MonCubs only live on routes, in the tall grass and in the water. Towns are safe!",
    "Your MonDex keeps track of every MonCub you've seen and caught. Try to fill it up!",
    "Talk to everyone you meet. People hand out useful items all the time!",
]
FLAVOUR = [
    "Make yourself at home! Would you like some tea?",
    "I've lived in this house my whole life. I love this town.",
    "My MonCub is napping in the garden. It loves the sunshine.",
    "I'm reading a book about the history of MonCubs. It's fascinating!",
    "When I was young, I wanted to be a Gym Leader. Now I just like watching battles.",
    "Shh! My little brother is sleeping.",
    "Dinner's almost ready! Oh, you're not my son...",
    "I collect pretty stones. This one sparkles when the sun hits it.",
    "Have you met the Gym Leader yet? They're really tough!",
    "My dream is to see every MonCub in the region.",
    "I just got back from a long trip. There's no place like home!",
    "Isn't it cozy in here? I just cleaned up.",
]
GIFTS = [("potion", 3), ("super_potion", 2), ("super_orb", 3), ("revive", 1), ("repel", 2), ("ultra_orb", 2),
         ("hyper_potion", 1), ("fizzy_pop", 3), ("level_treat", 1)]


def main():
    d = json.load(open(MAPS))
    dex = json.load(open(DEX))
    species = {s["id"]: s["name"] for s in dex["species"]}
    maps = {m["id"]: m for m in d["maps"]}

    # remove anything this script made before
    d["maps"] = [m for m in d["maps"] if not m["id"].startswith("house_")]
    for m in d["maps"]:
        m["warps"] = [w for w in (m.get("warps") or []) if not w["to"].startswith("house_")]
    maps = {m["id"]: m for m in d["maps"]}

    gym_of = {"town%d" % i: maps["gym%d" % i] for i in range(1, 12) if ("gym%d" % i) in maps}
    nid = 2000
    made = 0
    for m in list(d["maps"]):
        if m.get("kind") != "outdoor":
            continue
        rows = m["rows"]
        H = len(rows)
        doors = [(c, H - 1 - r) for r, row in enumerate(rows) for c, ch in enumerate(row) if ch == "D"]
        routes = sorted({w["to"] for w in m["warps"] if w["to"].startswith("route")})
        for k, (dx, dy) in enumerate(doors):
            rng = random.Random(sum(map(ord, m["id"])) * 131 + k * 7919)
            hid = "house_%s_%d" % (m["id"], k)
            t = rng.randrange(len(TEMPLATES)) if m["id"] != "pebble" else 0
            tpl = TEMPLATES[t]
            assert all(len(r) == 11 for r in tpl), (t, [len(r) for r in tpl])
            ih = len(tpl)
            mat = next((c, ih - 1 - r) for r, row in enumerate(tpl) for c, ch in enumerate(row) if ch == "E")
            npcs = []

            def person(name, x, y, facing, lines, kind="talker", item="", count=0, after=""):
                nonlocal nid
                nid += 1
                is_cap = rng.random() < 0.35
                npcs.append({"id": nid, "name": name, "kind": kind, "x": x, "y": ih - 1 - y, "facing": facing, "sight": 0,
                             "cap": rng.choice(CAPS) if is_cap else "", "shirt": rng.choice(SHIRTS), "hair": rng.choice(HAIRS),
                             "lines": lines, "defeat": "", "after": after, "team": [], "reward": 0, "badge": -1,
                             "needBadges": 0, "item": item, "count": count})

            spots = SPOTS[t][:]
            rng.shuffle(spots)
            if m["id"] == "pebble":
                name = "Your House"
                person("Mom", 7, 2, 0, ["Welcome home, sweetie! You look tired. Let me take care of your MonCubs.",
                                        "There! Everyone's feeling much better. Don't push yourself too hard out there!"], kind="healer")
                person("Little Sister", 3, 5, 1, ["Big sibling! When I grow up, I'm going on an adventure too!",
                                                  "Can I see your MonCub? Pleeease?"])
            else:
                name = "%s House" % m["name"]
                who = rng.sample(NAMES, 3)
                count = 2 + (1 if rng.random() < 0.5 else 0)
                lines_pool = []
                gym = gym_of.get(m["id"])
                if gym:
                    ty = gym["theme"].split("_", 1)[1]
                    lines_pool.append(["The %s uses %s-type MonCubs." % (gym["name"], ty.capitalize()),
                                       "If you want to win, bring MonCubs with %s-type moves!" % WEAK.get(ty, "strong")])
                for r in routes:
                    rm = maps[r]
                    ids = [i for g in (rm.get("grass") or []) for i in (g.get("species") or [])]
                    if ids:
                        a = species.get(rng.choice(ids))
                        lines_pool.append(["I went for a walk on %s and saw a wild %s!" % (rm["name"], a),
                                           "If you want one, look in the tall grass. Or try fishing!"])
                lines_pool.append([rng.choice(TIPS)])
                lines_pool.append([rng.choice(FLAVOUR)])
                lines_pool.append([rng.choice(TIPS), rng.choice(FLAVOUR)])
                rng.shuffle(lines_pool)
                for i in range(count):
                    x, y = spots[i]
                    nm, _ = who[i]
                    facing = rng.choice([0, 0, 2, 3])
                    if i == 0 and k == 0:   # the first house in each town has a gift
                        item, n = rng.choice(GIFTS)
                        person(nm, x, y, facing, ["Oh, a visitor! You look like a trainer on a big journey.", "Here, take this. It'll help you out!"],
                               kind="gift", item=item, count=n, after=lines_pool[i][0])
                    else:
                        person(nm, x, y, facing, lines_pool[i % len(lines_pool)])

            interior = {"id": hid, "name": name, "theme": "house", "kind": "indoor", "rows": tpl,
                        "warps": [{"x": mat[0], "y": mat[1], "to": m["id"], "tx": dx, "ty": dy - 1, "face": 0}],
                        "npcs": npcs, "signs": [], "grass": []}
            d["maps"].append(interior)
            m["warps"].append({"x": dx, "y": dy, "to": hid, "tx": mat[0], "ty": mat[1] + 1, "face": 1})
            made += 1

    json.dump(d, open(MAPS, "w"), indent=0)   # same style as gen_region.py
    print("made %d house interiors" % made)


if __name__ == "__main__":
    main()
