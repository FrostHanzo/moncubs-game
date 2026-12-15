"""Builds maps.json: Pebble region (from gen_world.py output) + 11 towns, 11 routes, 8 gym interiors, League hall.
Coordinates in the JSON use y counted UP from the bottom row (like the game)."""
import json, random
from collections import deque

random.seed(1213)
OUT = '/mnt/user-data/outputs/game/'
data = json.load(open(OUT + 'moncubs.json'))
SP = data['species']

WALK = set('.,;:"=SBFHmGoEJ')

# ------------------------------------------------------------------ helpers
class Map:
    def __init__(self, mid, name, theme, w, h, fill='.'):
        self.id, self.name, self.theme, self.w, self.h = mid, name, theme, w, h
        self.g = [[fill] * w for _ in range(h)]
        self.warps, self.npcs, self.signs, self.grass = [], [], [], []
        self.kind = 'outdoor'
    def put(self, x, r, c):
        if 0 <= x < self.w and 0 <= r < self.h: self.g[r][x] = c
    def get(self, x, r):
        return self.g[r][x] if 0 <= x < self.w and 0 <= r < self.h else 'T'
    def rect(self, x0, r0, x1, r1, c):
        for r in range(r0, r1 + 1):
            for x in range(x0, x1 + 1): self.put(x, r, c)
    def ellipse(self, cx, cr, rx, ry, c, only='.'):
        for r in range(self.h):
            for x in range(self.w):
                if ((x - cx) / rx) ** 2 + ((r - cr) / ry) ** 2 <= 1 and self.g[r][x] in only: self.g[r][x] = c
    def hpath(self, x0, x1, r, c='='):
        for x in range(min(x0, x1), max(x0, x1) + 1): self.put(x, r, c)
    def vpath(self, x, r0, r1, c='='):
        for r in range(min(r0, r1), max(r0, r1) + 1): self.put(x, r, c)
    def scatter(self, x0, r0, x1, r1, c, n, only='.'):
        for _ in range(n):
            x, r = random.randint(x0, x1), random.randint(r0, r1)
            if self.g[r][x] in only: self.g[r][x] = c
    def border(self, c='T'):
        for x in range(self.w): self.g[0][x] = c; self.g[self.h - 1][x] = c
        for r in range(self.h): self.g[r][0] = c; self.g[r][self.w - 1] = c
    def wy(self, r): return self.h - 1 - r
    def building(self, x, r, w, h, roof, wall, door=None, door_dx=None, cross=None):
        self.rect(x, r, x + w - 1, r + h - 2, roof); self.rect(x, r + h - 1, x + w - 1, r + h - 1, wall)
        if door: self.put(x + (door_dx if door_dx is not None else w // 2), r + h - 1, door)
        if cross: self.put(x + w // 2, r, cross)
    def warp(self, x, r, to, tx, ty_world, face):
        self.warps.append({"x": x, "y": self.wy(r), "to": to, "tx": tx, "ty": ty_world, "face": face})
    def rows(self): return [''.join(r) for r in self.g]
    def to_json(self):
        return {"id": self.id, "name": self.name, "theme": self.theme, "kind": self.kind, "rows": self.rows(),
                "warps": self.warps, "npcs": self.npcs, "signs": self.signs, "grass": self.grass}

FACE = {"down": 0, "up": 1, "right": 2, "left": 3}
next_npc_id = [100]

def npc(m, name, kind, x, r, face, cols, lines, **kw):
    assert m.get(x, r) in WALK, (m.id, name, x, r, m.get(x, r))
    d = {"id": next_npc_id[0], "name": name, "kind": kind, "x": x, "y": m.wy(r), "facing": FACE[face],
         "sight": kw.get("sight", 0), "cap": cols[0], "shirt": cols[1], "hair": cols[2], "lines": lines,
         "defeat": kw.get("defeat", ""), "after": kw.get("after", ""), "team": kw.get("team", []),
         "reward": kw.get("reward", 0), "badge": kw.get("badge", -1), "needBadges": kw.get("need", 0),
         "item": kw.get("item", ""), "count": kw.get("count", 0)}
    if kind == "gift" and kw.get("need"): d["needBadges"] = kw["need"]
    next_npc_id[0] += 1
    m.npcs.append(d)
    return d

DOORS = set('HmGDEJ')
def free_spot(m, min_dist=5, allow='.F', avoid_path=True, rows=None, cols=None):
    """A walkable tile away from roads, doors, exits and other people."""
    taken = [(n["x"], m.h - 1 - n["y"]) for n in m.npcs] + [(w["x"], m.h - 1 - w["y"]) for w in m.warps]
    cands = []
    r0, r1 = rows if rows else (2, m.h - 3)
    c0, c1 = cols if cols else (2, m.w - 3)
    for r in range(r0, r1 + 1):
        for x in range(c0, c1 + 1):
            if m.g[r][x] not in allow: continue
            near = [m.get(x + dx, r + dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1)]
            if any(c in DOORS for c in near): continue
            if avoid_path and any(m.get(x + dx, r + dy) == '=' for dx, dy in ((1,0),(-1,0),(0,1),(0,-1))) and random.random() < 0.7: continue
            if any(abs(x - tx) + abs(r - tr) < min_dist for tx, tr in taken): continue
            cands.append((x, r))
    if not cands:
        return free_spot(m, min_dist - 1, allow, avoid_path, rows, cols) if min_dist > 2 else None
    return random.choice(cands)

def pickup(m, x, r, item, count=1):
    return npc(m, "item", "pickup", x, r, "down", ["", "#FFFFFF", "#FFFFFF"], [], item=item, count=count)

# ------------------------------------------------------------------ MonCub picks
def stage_ok(s, level):
    if s['legendary'] or s['id'] <= 2: return False
    if level < 16: return s['stage'] == 1
    if level < 32: return s['stage'] == 2 or (s['stage'] == 1 and s['evolvesTo'] == -1)
    return s['evolvesTo'] == -1
def pick(types, level, used=()):
    c = [s for s in SP if s['type'] in types and stage_ok(s, level) and s['id'] not in used]
    if not c: c = [s for s in SP if (s['type'] in types or s['type2'] in types) and stage_ok(s, level) and s['id'] not in used]
    if not c: c = [s for s in SP if stage_ok(s, level)]
    return random.choice(c)['id']
def team(types, levels):
    out, used = [], []
    for lv in levels:
        i = pick(types, lv, used); used.append(i); out.append({"id": i, "level": lv})
    return out

PEOPLE = [["#E65100", "#FFCC80", "#4E342E"], ["", "#F48FB1", "#6D4C41"], ["#455A64", "#90A4AE", "#212121"],
          ["#33691E", "#689F38", "#3E2723"], ["#4A148C", "#7E57C2", "#000000"], ["#795548", "#A1887F", "#3E2723"],
          ["", "#26A69A", "#FFB300"], ["#1565C0", "#64B5F6", "#3E2723"], ["", "#EF5350", "#212121"], ["#F9A825", "#FFF176", "#5D4037"]]
TITLES = ["Camper", "Picnicker", "Hiker", "Ranger", "Swimmer", "Fisher", "Biker", "Scientist", "Ace Trainer", "Birdkeeper",
          "Bug Fan", "Mystic", "Black Belt", "Skier", "Painter", "Explorer"]
FIRST = ["Leo", "Mia", "Sam", "Ava", "Owen", "Ivy", "Gus", "Nova", "Theo", "Ruby", "Finn", "Luna", "Max", "Zoe", "Eli", "Nina",
         "Kai", "Lily", "Jack", "Rosa", "Ben", "Cleo", "Dex", "Fay", "Hugo", "Iris", "Jude", "Kira", "Milo", "Nell", "Otto", "Pia",
         "Quinn", "Remy", "Sage", "Tess", "Uma", "Vic", "Wren", "Yara", "Zed", "Abe", "Bea", "Cal", "Dot", "Ezra", "Gemma", "Hal"]
name_pool = FIRST[:]
random.shuffle(name_pool)
def tname():
    n = name_pool.pop() if name_pool else random.choice(FIRST)
    return random.choice(TITLES) + " " + n

TALK = ["Every town has a Rest Center. Talk to the nurse inside to heal your MonCubs!",
        "The Mart sells Catch Orbs and Potions. Stronger items appear as you earn badges.",
        "Super Orbs catch better than Catch Orbs. Ultra Orbs are even better!",
        "A MonCub with low HP is much easier to catch.",
        "Repel Spray keeps weak wild MonCubs away for a while.",
        "Escape Rope takes you back to the last Rest Center you visited.",
        "Level Treats raise a MonCub's level by one. They're rare!",
        "Gym Leaders give out badges. Collect all 8 to enter the MonCub League!",
        "Water beats Fire, Fire beats Grass, Grass beats Water. Simple!",
        "Ghost moves can't hit Normal MonCubs, and Normal moves can't hit Ghosts.",
        "Dragons are tough, but Ice, Dragon and Fairy moves hurt them a lot.",
        "Net Orbs work great on Water and Bug MonCubs.",
        "Dusk Orbs work best in dark forests and caves.",
        "Swift Orbs are amazing if you throw them on the very first turn!",
        "Timer Orbs get better the longer a battle goes on."]

# ------------------------------------------------------------------ the region plan
GYMS = [  # town index -> gym
    {"town": 1, "type": ["Grass"], "leader": "Leader Willa", "badge": "Leaf Badge", "levels": [12, 14], "trainer_lv": [9, 10]},
    {"town": 3, "type": ["Water"], "leader": "Leader Marin", "badge": "Tide Badge", "levels": [16, 17, 18], "trainer_lv": [13, 14]},
    {"town": 4, "type": ["Fire"], "leader": "Leader Pyra", "badge": "Ember Badge", "levels": [20, 21, 22], "trainer_lv": [17, 18]},
    {"town": 5, "type": ["Electric"], "leader": "Leader Volta", "badge": "Volt Badge", "levels": [24, 25, 27], "trainer_lv": [21, 22]},
    {"town": 7, "type": ["Rock", "Ground"], "leader": "Leader Petra", "badge": "Boulder Badge", "levels": [29, 30, 32], "trainer_lv": [26, 27]},
    {"town": 8, "type": ["Ice"], "leader": "Leader Nix", "badge": "Frost Badge", "levels": [34, 35, 37], "trainer_lv": [31, 32]},
    {"town": 9, "type": ["Psychic", "Ghost"], "leader": "Leader Sable", "badge": "Mind Badge", "levels": [39, 40, 42], "trainer_lv": [36, 37]},
    {"town": 10, "type": ["Dragon"], "leader": "Leader Rhydian", "badge": "Wyrm Badge", "levels": [44, 45, 46, 48], "trainer_lv": [41, 42]},
]
TOWNS = [  # index 0 is Pebble Town (already built)
    {"name": "Pebble Town", "theme": "meadow"},
    {"name": "Willowmere", "theme": "forest"},
    {"name": "Meadowbrook", "theme": "meadow"},
    {"name": "Coralport", "theme": "beach"},
    {"name": "Emberfall", "theme": "volcanic"},
    {"name": "Sparkton", "theme": "city"},
    {"name": "Harborlight", "theme": "beach"},
    {"name": "Stonereach", "theme": "mountain"},
    {"name": "Frostpeak", "theme": "snow"},
    {"name": "Mistvale", "theme": "marsh"},
    {"name": "Drakespire", "theme": "mountain"},
    {"name": "Summit City", "theme": "city"},
]
ROUTES = [  # route i connects town i-2 -> town i-1 (route 2 joins Pebble to Willowmere)
    {"n": 2, "theme": "meadow", "types": ["Normal", "Bug", "Flying", "Grass"], "lv": (4, 8)},
    {"n": 3, "theme": "forest", "types": ["Bug", "Grass", "Poison", "Fairy"], "lv": (8, 12)},
    {"n": 4, "theme": "beach", "types": ["Water", "Flying", "Normal", "Ground"], "lv": (11, 15)},
    {"n": 5, "theme": "marsh", "types": ["Poison", "Water", "Ghost", "Bug"], "lv": (14, 18)},
    {"n": 6, "theme": "volcanic", "types": ["Fire", "Rock", "Ground", "Dark"], "lv": (18, 22)},
    {"n": 7, "theme": "meadow", "types": ["Electric", "Normal", "Flying", "Steel"], "lv": (21, 25)},
    {"n": 8, "theme": "mountain", "types": ["Rock", "Ground", "Fighting", "Steel"], "lv": (24, 29)},
    {"n": 9, "theme": "snow", "types": ["Ice", "Water", "Normal", "Steel"], "lv": (28, 33)},
    {"n": 10, "theme": "forest", "types": ["Psychic", "Ghost", "Dark", "Fairy"], "lv": (32, 37)},
    {"n": 11, "theme": "volcanic", "types": ["Dragon", "Fire", "Fighting", "Dark"], "lv": (36, 41)},
    {"n": 12, "theme": "mountain", "types": ["Dragon", "Steel", "Psychic", "Fighting", "Ice", "Dark"], "lv": (42, 48)},
]
ROUTE_ITEMS = [["potion", "catch_orb", "repel"], ["potion", "super_orb", "antidote_free"], ["super_potion", "net_orb", "level_treat"],
               ["super_potion", "dusk_orb", "power_tonic"], ["revive", "super_orb", "guard_tonic"], ["hyper_potion", "swift_orb", "level_treat"],
               ["hyper_potion", "ultra_orb", "super_repel"], ["revive", "ultra_orb", "speed_tonic"], ["max_potion", "timer_orb", "level_treat"],
               ["full_restore", "ultra_orb", "max_repel"], ["max_revive", "level_treat", "full_restore"]]

maps = {}
TW, TH = 32, 21       # town size
RW, RH = 46, 19       # route size
ROAD = 10             # road row in towns

# ------------------------------------------------------------------ towns
def build_town(i):
    t = TOWNS[i]
    m = Map("town%d" % i, t["name"], t["theme"], TW, TH)
    m.border('T')
    m.hpath(0, TW - 1, ROAD)
    # north row of buildings: Rest Center, Mart, Gym (or big house), house
    m.building(3, 5, 5, 3, 'C', 'Q', 'H', cross='X'); m.vpath(5, 8, 9)
    m.building(9, 5, 5, 3, 'M', 'N', 'm'); m.vpath(11, 8, 9)
    gym = next((gm for gm in GYMS if gm["town"] == i), None)
    if gym or i == 11:
        m.building(16, 3, 7, 5, 'Y', 'y', 'G'); m.vpath(19, 8, 9)
    else:
        m.building(16, 5, 5, 3, 'R', 'W', 'D'); m.vpath(18, 8, 9)
    m.building(25, 5, 5, 3, 'R', 'W', 'D'); m.vpath(27, 8, 9)
    # south: two houses, a pond or garden, flowers
    m.building(4, 13, 5, 3, 'R', 'W', 'D'); m.vpath(6, 11, 12) if False else None
    m.building(23, 13, 5, 3, 'R', 'W', 'D')
    m.ellipse(15, 15, 4, 2.2, '~')
    m.scatter(1, 11, TW - 2, TH - 2, 'F', 10)
    m.scatter(1, 1, TW - 2, 4, 'F', 6)
    m.scatter(1, 16, TW - 2, TH - 2, 'T', 6)
    # exits (gaps in the tree border)
    m.put(0, ROAD, '='); m.put(TW - 1, ROAD, '=')
    m.put(2, ROAD - 1, 's')
    m.signs.append({"x": 2, "y": m.wy(ROAD - 1), "text": t["name"].upper() + " - " + random.choice(
        ["A friendly place to rest.", "Home of brave trainers.", "Where the wind smells of adventure.", "Welcome, traveler!"])})
    # townspeople
    return m, gym

def town_people(m, i):
    """Townspeople, spread out across the town (never on roads or by doors)."""
    regions = [((1, 4), (2, 13)), ((11, 18), (2, 13)), ((1, 4), (18, 29)), ((11, 18), (18, 29))]
    random.shuffle(regions)
    for k in range(3):
        rows, cols = regions[k]
        sp = free_spot(m, 6, rows=rows, cols=cols)
        if not sp: continue
        npc(m, random.choice(["Townsperson", "Old Man", "Lass", "Youngster", "Gardener", "Sailor", "Artist"]), "talker", sp[0], sp[1],
            random.choice(["down", "left", "right"]), random.choice(PEOPLE), [random.choice(TALK)])
    gifts = []
    if i == 2: gifts.append(("Kind Grandpa", ["", "#8D6E63", "#EEEEEE"], ["You look like a hard-working trainer. Take this!"], "level_treat", 3, "Use those Level Treats wisely!", 0))
    if i == 6: gifts.append(("Dock Worker", ["#FFB300", "#1E88E5", "#3E2723"], ["The sea gives, and I give too! Here."], "ultra_orb", 5, "Catch something great with those!", 0))
    if i == 3:
        gifts.append(("Fisher Dale", ["#455A64", "#90A4AE", "#212121"], ["That old rod won't hook the big ones. Try this Better Rod!", "Press F while facing water to fish."], "better_rod", 1, "Bigger rods find tougher MonCubs.", 0))
        gifts.append(("Surf Coach Kai", ["#00ACC1", "#4DD0E1", "#FFB300"],
                      ["You've got the Tide Badge! You're ready to ride the waves.", "Take this Surfboard. Walk into water to surf, and MonCubs live out there too!"],
                      "surfboard", 1, "Look for islands with treasure out on the water!", 2))
    if i == 6: gifts.append(("Old Captain", ["#263238", "#37474F", "#ECEFF1"], ["Only the deepest water hides the rarest MonCubs. Here's my Expert Rod."], "expert_rod", 1, "Fish everywhere. You never know what's down there!", 0))
    for (nm, cols_, lines, item, cnt, after, need) in gifts:
        sp = free_spot(m, 5)
        npc(m, nm, "gift", sp[0], sp[1], "down", cols_, lines, item=item, count=cnt, after=after, need=need)

def build_gym(i, gym, town_map):
    tp = gym["type"][0]
    m = Map("gym%d" % i, TOWNS[i]["name"] + " Gym", "gym_" + tp.lower(), 15, 17, 'o')
    m.kind = 'indoor'
    m.border('w')
    for r in range(3, 14, 3):  # statues/blocks making lanes
        m.put(3, r, 'k'); m.put(11, r, 'k')
    m.rect(1, 1, 13, 1, 'w')
    m.put(7, 15, 'E')
    m.warp(7, 15, town_map.id, 19, town_map.wy(8), 0)
    town_map.warp(19, 7, m.id, 7, m.wy(14), 1)
    for k, lv in enumerate(gym["trainer_lv"]):
        x, r = (5, 11) if k == 0 else (9, 7)
        face = "right" if k == 0 else "left"
        npc(m, "Gym Trainer " + random.choice(FIRST), "trainer", x, r, face, random.choice(PEOPLE),
            ["You'll have to get past me to reach " + gym["leader"].split()[1] + "!"], sight=3,
            team=team(gym["type"], [lv, lv]), defeat="Go on, the Leader is waiting.", after="Good luck up there!",
            reward=lv * 40)
    lead_cols = {"Grass": ["", "#43A047", "#5D4037"], "Water": ["", "#1E88E5", "#0D47A1"], "Fire": ["", "#E53935", "#FF6F00"],
                 "Electric": ["#FDD835", "#FBC02D", "#212121"], "Rock": ["#6D4C41", "#8D6E63", "#3E2723"], "Ice": ["", "#81D4FA", "#ECEFF1"],
                 "Psychic": ["", "#AB47BC", "#4A148C"], "Dragon": ["", "#5E35B1", "#B71C1C"]}[tp]
    npc(m, gym["leader"], "leader", 7, 3, "down", lead_cols,
        ["Welcome to the " + TOWNS[i]["name"] + " Gym! I'm " + gym["leader"].split()[1] + ".",
         "My " + " and ".join(gym["type"]) + " MonCubs are ready. Show me your strength!"],
        team=team(gym["type"], gym["levels"]), badge=GYMS.index(gym), reward=gym["levels"][-1] * 120,
        defeat="You've earned the " + gym["badge"] + "!",
        after="Keep training. The next Gym will be even tougher!")
    return m

def build_league(town_map):
    m = Map("league", "MonCub League Hall", "gym_dragon", 15, 17, 'o')
    m.kind = 'indoor'
    m.border('w'); m.rect(1, 1, 13, 1, 'w')
    for r in range(4, 14, 3): m.put(4, r, 'k'); m.put(10, r, 'k')
    m.put(7, 15, 'E')
    m.warp(7, 15, town_map.id, 19, town_map.wy(8), 0)
    town_map.warp(19, 7, m.id, 7, m.wy(14), 1)
    npc(m, "League Ace Corvin", "trainer", 7, 10, "down", ["#212121", "#424242", "#9E9E9E"],
        ["Only the strongest trainers reach the Champion. Prove you belong!"], sight=4,
        team=team(["Dark", "Ghost", "Steel", "Fighting"], [50, 51, 52]), defeat="You're the real deal.", after="The Champion awaits.", reward=3000)
    champ_team = []
    used = []
    for tp, lv in zip(["Dragon", "Water", "Fire", "Grass", "Electric", "Psychic"], [53, 53, 54, 54, 55, 56]):
        i2 = pick([tp], lv, used); used.append(i2); champ_team.append({"id": i2, "level": lv})
    npc(m, "Champion Aurora", "champion", 7, 3, "down", ["", "#FFFFFF", "#FFD54F"],
        ["So you collected all eight badges and climbed all the way here.",
         "I'm Aurora, the MonCub Champion. Let's make this a battle to remember!"],
        team=champ_team, badge=8, reward=10000, defeat="Incredible! You are the new MonCub Champion!",
        after="Champion, the world of MonCubs is yours to explore. Can you complete the MonDex?")
    return m

# ------------------------------------------------------------------ routes
def build_route(k, prev_map, next_map, prev_exit, next_entry):
    rd = ROUTES[k]
    m = Map("route%d" % rd["n"], "Route %d" % rd["n"], rd["theme"], RW, RH)
    m.border('T')
    rin, rout = prev_exit[2], ROAD   # entry row in this map / exit row
    rin = random.randint(5, RH - 6)
    # winding path
    x, r = 0, rin
    m.put(0, r, '=')
    turns = sorted(random.sample(range(6, RW - 6), 3))
    for tx in turns:
        m.hpath(x, tx, r); x = tx
        nr = random.randint(3, RH - 4)
        m.vpath(x, r, nr); r = nr
    m.hpath(x, RW - 1, r)
    rout = r
    # grass patches (some across the path so they can't all be avoided)
    for _ in range(6):
        cx, cr = random.randint(4, RW - 5), random.randint(3, RH - 4)
        m.ellipse(cx, cr, random.uniform(3, 6), random.uniform(2, 3.5), ',', only='.')
    for _ in range(2):
        cx = random.choice(turns) + random.randint(-2, 2)
        m.ellipse(cx, random.randint(4, RH - 5), 3, 2.5, ',', only='.=')
    # water / decor by theme
    m.island_spots = []
    if rd["theme"] == "beach":
        # open sea along the bottom with a small treasure island (reach it by surfing)
        for r in range(RH - 6, RH - 1):
            for x in range(1, RW - 1):
                if m.g[r][x] in '.,TF' and not (r == RH - 6 and random.random() < 0.4): m.g[r][x] = '~'
        ix = random.randint(12, RW - 12)
        m.ellipse(ix, RH - 3.5, 3, 1.2, 'S', only='~')
        m.island_spots.append((ix, RH - 4 if m.get(ix, RH - 4) == 'S' else RH - 3))
    elif rd["theme"] != "volcanic":
        cx = random.randint(10, RW - 10)
        cr = random.choice([4, RH - 5])
        m.ellipse(cx, cr, random.uniform(5, 7.5), 2.6, '~', only='.,TF')
        if rd["theme"] in ("snow", "marsh", "forest"):
            m.ellipse(cx, cr, 1.6, 0.8, 'S', only='~')
            if m.get(cx, cr) == 'S': m.island_spots.append((cx, cr))
    if rd["theme"] == "volcanic":
        m.ellipse(random.randint(10, RW - 10), random.choice([3, RH - 4]), random.uniform(4, 6), 2.0, '~', only='.')   # lava pool
    if rd["theme"] in ("mountain", "volcanic"):
        m.scatter(1, 1, RW - 2, RH - 2, 'r', 22)
        m.ellipse(random.randint(8, RW - 8), random.choice([3, RH - 4]), random.uniform(4, 7), 2.0, '#', only='.r')
    m.scatter(1, 1, RW - 2, RH - 2, 'T', 40)
    m.scatter(1, 1, RW - 2, RH - 2, 'F', 8)
    # keep the path clear and edges open
    m.put(0, rin, '='); m.put(RW - 1, rout, '=')
    m.put(1, rin - 1 if rin > 1 else rin + 1, 's')
    m.signs.append({"x": 1, "y": m.wy(rin - 1 if rin > 1 else rin + 1),
                    "text": "ROUTE %d.  West: %s   East: %s" % (rd["n"], prev_map.name, next_map.name)})
    # warps
    m.warp(0, rin, prev_map.id, prev_exit[0], prev_exit[1], 3)
    m.warp(RW - 1, rout, next_map.id, next_entry[0], next_entry[1], 2)
    return m, (1, m.wy(rin)), (RW - 2, m.wy(rout))

def path_tiles(m):
    return [(x, r) for r in range(m.h) for x in range(m.w) if m.g[r][x] == '=']

def add_route_people(m, k):
    rd = ROUTES[k]
    lo, hi = rd["lv"]
    # trainers next to the path, facing it
    cands = []
    for (x, r) in path_tiles(m):
        if x < 4 or x > m.w - 5: continue
        for dx, dr, face in ((0, -2, "down"), (0, 2, "up"), (-2, 0, "right"), (2, 0, "left")):
            nx, nr = x + dx, r + dr
            mid = (x + dx // 2, r + dr // 2)
            if m.get(nx, nr) in '.,F' and m.get(*mid) in '.,F=' and m.get(nx, nr) != '=':
                cands.append((nx, nr, face))
    random.shuffle(cands)
    placed = []
    n_tr = 4 if rd["n"] < 12 else 6
    for (x, r, face) in cands:
        if len(placed) >= n_tr: break
        if any(abs(x - px) + abs(r - pr) < 8 for px, pr in placed): continue
        lv = random.randint(lo, hi)
        n = 1 if lv < 10 else (2 if lv < 35 else 3)
        tn = tname()
        npc(m, tn, "trainer", x, r, face, random.choice(PEOPLE),
            [random.choice(["Hey, you! Let's battle!", "My MonCubs are itching for a fight!", "You look strong. Prove it!",
                            "I've been training here all day. Battle me!", "Our eyes met! That means a battle!"])],
            sight=3, team=team(rd["types"], [max(2, lv - j) for j in range(n)][::-1]),
            defeat=random.choice(["Wow, you're tough!", "I need more training...", "Good battle!", "Aww, I lost!"]),
            after=random.choice(["Keep going, you'll be a champion someday.", "There are rare MonCubs in this grass.",
                                 "I'll train harder for our next battle!"]),
            reward=lv * 30)
        placed.append((x, r))
    # item pickups off the path
    items = ROUTE_ITEMS[k]
    for it in items:
        if it == "antidote_free": it = "potion"
        sp = free_spot(m, 5, allow='.F', avoid_path=False)
        pickup(m, sp[0], sp[1], it, 2 if it in ("potion", "catch_orb") else 1)
    for (x, r) in getattr(m, "island_spots", []):
        if m.get(x, r) == 'S':
            d = pickup(m, x, r, random.choice(["level_treat", "ultra_orb", "max_revive", "full_restore"]), 1)
            d["surfOnly"] = True
    # badge gate: guard stands at the east exit until you have enough badges (set by caller)

# ------------------------------------------------------------------ Pebble Town + Route 1 (split from the old Pebble region)
peb_rows = [l for l in open(OUT + 'world_map.txt').read().split('\n') if l]
peb_npc = json.load(open(OUT + 'npcs.json'))
PH = len(peb_rows)

r1 = Map("route1", "Route 1", "meadow", len(peb_rows[0]), PH)
r1.g = [list(r) for r in peb_rows]
pt = Map("pebble", "Pebble Town", "meadow", 23, 18)
pt.g = [list(peb_rows[r][:23]) for r in range(18)]
for x in range(23): pt.g[0][x] = 'T'; pt.g[17][x] = 'T'
for r in range(18): pt.g[r][0] = 'T'; pt.g[r][22] = 'T'
pt.g[8][21] = '='; pt.g[8][22] = '='          # east exit
pt.g[16][10] = '='; pt.g[17][10] = '='        # south exit
for x in range(12, 17):                       # middle-north house becomes the Mart
    for r in (4, 5): pt.g[r][x] = 'M'
    pt.g[6][x] = 'N'
pt.g[6][14] = 'm'
for x in range(4, 9):                         # top-left house becomes Dr. Hazel's MonCub Lab
    for r in (4, 5): pt.g[r][x] = 'L'
    pt.g[6][x] = 'l'
pt.g[6][6] = 'J'
for r in range(17):                           # the town area is no longer part of Route 1
    for x in range(23): r1.g[r][x] = 'T'
r1.g[8][23] = '='
r1.g[17][10] = '='
pt.warp(22, 8, "route1", 24, r1.wy(8), 2); r1.warp(23, 8, "pebble", 21, pt.wy(8), 3)
pt.warp(10, 17, "route1", 10, r1.wy(18), 0); r1.warp(10, 17, "pebble", 10, pt.wy(16), 1)

for d in peb_npc["npcs"]:
    for k2 in ("badge", "needBadges", "item", "count"): d.setdefault(k2, -1 if k2 == "badge" else (0 if k2 != "item" else ""))
    row = PH - 1 - d["y"]
    if d["x"] <= 21 and row <= 16:            # townspeople move into Pebble Town
        if d["kind"] == "orbs":
            d["kind"] = "talker"; d["name"] = "Mart Helper Finn"
            d["lines"] = ["The Mart next door sells Catch Orbs and Potions.", "Earn Coins by beating trainers, then shop!"]
        if d["name"] == "Grandma Rose":
            d["lines"] = ["Welcome to Pebble Town, dear!", "Wild MonCubs only live out on the routes, in tall grass and in water. Never in town!"]
        pt.npcs.append(d)
    else:
        r1.npcs.append(d)
for s_ in peb_npc["signs"]:
    row = PH - 1 - s_["y"]
    if s_["x"] <= 21 and row <= 16: pt.signs.append({"x": s_["x"], "y": pt.wy(row), "text": s_["text"]})
    else: r1.signs.append(s_)
# spread the townspeople out (rows 3-14, cols 3-19 inside the fence)
placed_town = pt.npcs[:]
pt.npcs = []
for d in placed_town:
    sp = free_spot(pt, 5, rows=(3, 14), cols=(3, 19))
    d["x"], d["y"] = sp[0], pt.wy(sp[1])
    pt.npcs.append(d)
sp = free_spot(pt, 5, rows=(3, 14), cols=(3, 19))
npc(pt, "Old Fisher Ray", "gift", sp[0], sp[1], "down", ["#5D4037", "#8D6E63", "#BDBDBD"],
    ["Wild MonCubs live on the routes: in tall grass, and in the water!", "Here's my old Fishing Rod. Face some water and press F to fish."],
    item="fishing_rod", count=1, after="Some MonCubs only bite on a better rod.")
# ---- Dr. Hazel's MonCub Lab (inside) ----
lab = Map("lab", "MonCub Lab", "lab", 13, 11, 'o')
lab.kind = 'indoor'
lab.border('w')
for x in range(1, 12): lab.g[1][x] = random.choice('bbz')
lab.g[1][5] = 'z'; lab.g[1][7] = 'z'
for x in (5, 6, 7): lab.g[4][x] = 'q'           # the table with the three starter orbs
lab.g[7][1] = 'b'; lab.g[8][1] = 'b'; lab.g[7][11] = 'z'; lab.g[8][11] = 'z'
lab.g[9][6] = 'E'
lab.warp(6, 9, "pebble", 6, pt.wy(7), 0)
pt.warp(6, 6, "lab", 6, lab.wy(8), 1)
npc(lab, "Dr. Hazel", "scientist", 6, 3, "down", ["", "#FFFFFF", "#8D6E63"],
    ["Ah, you made it! I'm Dr. Hazel, and this is my MonCub Lab.",
     "MonCubs are wonderful creatures. Some trainers spend their whole lives studying them!",
     "I've raised three young MonCubs. Walk up to the table and take a look at the orbs. Pick the one you like best!"],
    after="Train your MonCub well, and try to fill up your MonDex! Wild MonCubs live out on the routes.")
npc(lab, "Lab Assistant", "talker", 10, 6, "left", ["", "#E0F2F1", "#37474F"],
    ["Dr. Hazel has been studying MonCub evolution for years.", "Did you know some MonCubs evolve twice? Keep training yours!"])
pt.signs.append({"x": 3, "y": pt.wy(7), "text": "DR. HAZEL'S MONCUB LAB - Where every trainer's journey begins."})
pt.g[7][3] = 's'
pt.signs.append({"x": 3, "y": pt.wy(13), "text": "YOUR HOUSE"})
pt.g[13][3] = 's'

PEB_EXIT = (62, 8)
pickup(r1, 60, 16, "potion", 2); pickup(r1, 6, 38, "super_orb", 2); pickup(r1, 60, 40, "level_treat", 1)
START = (6, pt.wy(13))   # outside your house

# ------------------------------------------------------------------ chain it all together
towns = [pt]
gyms = []
for i in range(1, 12):
    tm, gym = build_town(i)
    towns.append(tm)
    if gym: gyms.append(build_gym(i, gym, tm))
league = build_league(towns[11])

routes = [r1]
for k in range(11):
    a, b = (r1 if k == 0 else towns[k]), towns[k + 1]
    if k == 0:
        a_exit_tile = (PEB_EXIT[0], PEB_EXIT[1]); a_back = (PEB_EXIT[0] - 1, r1.wy(PEB_EXIT[1]))
    else:
        a_exit_tile = (TW - 1, ROAD); a_back = (TW - 2, a.wy(ROAD))
    b_entry_tile = (0, ROAD); b_in = (1, b.wy(ROAD))
    rm, r_in, r_out = build_route(k, a, b, (a_back[0], a_back[1], 0), b_in)
    a.warp(a_exit_tile[0], a_exit_tile[1], rm.id, r_in[0], r_in[1], 2)
    b.warp(b_entry_tile[0], b_entry_tile[1], rm.id, r_out[0], r_out[1], 3)
    add_route_people(rm, k)
    routes.append(rm)

for gi, gym in enumerate(GYMS):
    tm = towns[gym["town"]]
    npc(tm, "Guard", "gate", TW - 2, ROAD, "left", ["#37474F", "#546E7A", "#212121"],
        ["Sorry, you can't go this way yet.", "Come back after you've beaten this town's Gym and earned the " + gym["badge"] + "."],
        need=gi + 1)
npc(towns[11], "League Guard", "gate", 19, 8, "down", ["#37474F", "#546E7A", "#212121"],
    ["Only trainers with all 8 Gym badges may enter the MonCub League."], need=8)
for i in range(1, 12): town_people(towns[i], i)

all_maps = [pt, lab, r1] + towns[1:] + routes[1:] + gyms + [league]

# ------------------------------------------------------------------ which MonCubs live where
WILD = [s for s in SP if s['stage'] == 1 and not s['legendary'] and s['id'] > 2]
def has(s, types): return s['type'] in types or s['type2'] in types
LV = {"route1": None}
grass_tables = []   # (map, tile, types, lo, hi)
grass_tables += [(r1, ",", ["Normal", "Grass", "Bug", "Flying", "Electric", "Fairy"], 2, 6),
                 (r1, '"', ["Water", "Ice", "Poison", "Ground"], 6, 9),
                 (r1, ";", ["Bug", "Grass", "Poison", "Ghost", "Dark", "Psychic", "Fairy"], 7, 11),
                 (r1, ":", ["Rock", "Ground", "Steel", "Fighting", "Fire", "Dragon", "Ice"], 10, 15)]
for k, rd in enumerate(ROUTES):
    grass_tables.append((routes[k + 1], ",", rd["types"], rd["lv"][0], rd["lv"][1]))
assign = {i: [] for i in range(len(grass_tables))}
# the original wild MonCubs stay where players first met them (Route 1)
assign[0] += [3, 5, 6]      # Sparkbeetle, Puffbun, Mossnail in the meadow
assign[2] += [6]            # Mossnail in the forest too
assign[3] += [4]            # Pebblit in the highlands
assign[1] += [7]            # Ripplefin in the lake reeds
PINNED = {3, 4, 5, 6, 7}
pool = [s for s in WILD if s['id'] not in PINNED]
random.shuffle(pool)
for s in pool:
    if s['type'] == 'Water': continue                 # water MonCubs live in water (and lake reeds)
    c = [i for i, t in enumerate(grass_tables) if has(s, t[2])] or list(range(len(grass_tables)))
    best = min(len(assign[i]) for i in c)
    pick_ = random.choice([i for i in c if len(assign[i]) == best])
    assign[pick_].append(s['id'])
for i, t in enumerate(grass_tables):                  # top up thin tables with matching MonCubs
    extra = [s['id'] for s in WILD if has(s, t[2]) and s['id'] not in assign[i] and s['type'] != 'Water']
    random.shuffle(extra)
    while len(assign[i]) < 7 and extra: assign[i].append(extra.pop())
assign[1] += [s['id'] for s in WILD if s['type'] == 'Water'][:2]   # a couple of water MonCubs in the lake reeds
for i, t in enumerate(grass_tables):
    t[0].grass.append({"tile": t[1], "method": "grass", "types": t[2], "species": assign[i], "min": t[3], "max": t[4]})

# water: surf + three rods on every non-lava water
WATERY = [s for s in WILD if has(s, ["Water"])]
water_i = [0]
def water_pick(n, extra_types, first=None):
    out = [first] if first is not None else []
    for _ in range(n):
        out.append(WATERY[water_i[0] % len(WATERY)]['id']); water_i[0] += 1
    ex = [s['id'] for s in WILD if has(s, extra_types) and s['type'] != 'Water']
    random.shuffle(ex)
    out += ex[:2] if extra_types else []
    return list(dict.fromkeys(out))
THEME_EXTRA = {"snow": ["Ice"], "marsh": ["Poison"], "beach": ["Flying"], "mountain": ["Dragon"], "forest": ["Bug"], "meadow": [], "city": []}
route_lv = {"route1": (6, 10)}
for k, rd in enumerate(ROUTES): route_lv["route%d" % rd["n"]] = rd["lv"]
for m in all_maps:
    if m.kind != 'outdoor' or m.theme == 'volcanic': continue
    if not any('~' in row for row in m.g): continue
    if m.id in route_lv: lo, hi = route_lv[m.id]
    else:   # towns use the route just before them
        idx = towns.index(m)
        lo, hi = route_lv["route%d" % (idx + 1)] if idx > 0 else (5, 8)
    ext = THEME_EXTRA.get(m.theme, [])
    m.grass += [
        {"tile": "~", "method": "rod1", "types": ["Water"], "species": water_pick(2, [], 7 if m.id == "route1" else None), "min": max(2, lo - 3), "max": lo},
        {"tile": "~", "method": "rod2", "types": ["Water"], "species": water_pick(3, []), "min": lo, "max": hi},
        {"tile": "~", "method": "rod3", "types": ["Water"], "species": water_pick(3, ext), "min": hi, "max": hi + 5},
        {"tile": "~", "method": "surf", "types": ["Water"], "species": water_pick(3, ext), "min": lo + 1, "max": hi + 2},
    ]

placed = set()
for m in all_maps:
    for g in m.grass: placed.update(g["species"])
missing = [s['name'] for s in WILD if s['id'] not in placed]
print("wild MonCubs:", len(WILD), "placed:", len([s for s in WILD if s['id'] in placed]), "missing:", missing)

# ------------------------------------------------------------------ checks
def reach(m, surf):
    blocked = {(n["x"], m.h - 1 - n["y"]) for n in m.npcs if n["kind"] not in ("gate",)}
    starts = [(w["x"], m.h - 1 - w["y"]) for w in m.warps][:1]
    ok = WALK | ({'~'} if surf else set())
    seen = set(starts); q = deque(starts)
    while q:
        x, r = q.popleft()
        for dx, dr in ((1,0),(-1,0),(0,1),(0,-1)):
            nx, nr = x+dx, r+dr
            if 0<=nx<m.w and 0<=nr<m.h and (nx,nr) not in seen and m.g[nr][nx] in ok and (nx,nr) not in blocked:
                seen.add((nx,nr)); q.append((nx,nr))
    return seen

def check(m):
    seen = reach(m, False)
    seen_s = reach(m, m.theme != 'volcanic')
    problems = []
    for w in m.warps:
        if (w["x"], m.h-1-w["y"]) not in seen: problems.append(("warp", w))
    for n in m.npcs:
        x, r = n["x"], m.h-1-n["y"]
        S = seen_s if n.get("surfOnly") else seen
        if not any((x+dx, r+dr) in S for dx, dr in ((1,0),(-1,0),(0,1),(0,-1))): problems.append(("npc", n["name"]))
    # people must be spread out (gates and Gym statues aside)
    ppl = [(n["x"], n["y"], n["name"]) for n in m.npcs if n["kind"] not in ("gate", "pickup")]
    for a_ in range(len(ppl)):
        for b_ in range(a_ + 1, len(ppl)):
            if abs(ppl[a_][0] - ppl[b_][0]) + abs(ppl[a_][1] - ppl[b_][1]) < 4 and m.kind == 'outdoor':
                problems.append(("crowded", ppl[a_][2], ppl[b_][2]))
    return problems

def warp_targets_ok():
    ids = {m.id: m for m in all_maps}
    bad = []
    for m in all_maps:
        for w in m.warps:
            t = ids[w["to"]]
            r = t.h - 1 - w["ty"]
            if t.get(w["tx"], r) not in WALK: bad.append((m.id, w, t.get(w["tx"], r)))
    return bad

for m in all_maps:
    p = check(m)
    if p: print("PROBLEM", m.id, p[:4])
print("bad warp targets", warp_targets_ok())

out = {"start": "pebble", "startX": START[0], "startY": START[1], "mapVersion": 4,
       "badges": [g["badge"] for g in GYMS], "maps": [m.to_json() for m in all_maps]}
json.dump(out, open(OUT + 'maps.json', 'w'), indent=0)
print(len(all_maps), "maps,", sum(len(m.npcs) for m in all_maps), "npcs,",
      sum(1 for m in all_maps for n in m.npcs if n["kind"] in ("trainer", "leader", "champion")), "trainers")
for m in [pt, routes[3], towns[3]]:
    print(m.id); print('\n'.join(m.rows()))
