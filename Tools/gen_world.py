"""Builds world_map.txt and npcs.json for MonCubs. Fixed seed = same world every run."""
import json, random
from collections import deque

random.seed(7)
W, H = 64, 44
g = [['.' for _ in range(W)] for _ in range(H)]

def put(x, y, c):
    if 0 <= x < W and 0 <= y < H: g[y][x] = c
def rect(x0, y0, x1, y1, c):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1): put(x, y, c)
def ellipse(cx, cy, rx, ry, c, only=None):
    for y in range(H):
        for x in range(W):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 and (only is None or g[y][x] in only):
                g[y][x] = c
def hpath(x0, x1, y, c='='):
    for x in range(min(x0, x1), max(x0, x1) + 1): put(x, y, c)
def vpath(x, y0, y1, c='='):
    for y in range(min(y0, y1), max(y0, y1) + 1): put(x, y, c)
def scatter(x0, y0, x1, y1, c, n, only='.'):
    for _ in range(n):
        x, y = random.randint(x0, x1), random.randint(y0, y1)
        if g[y][x] in only: g[y][x] = c
def house(x, y):  # 5 wide, 3 tall, door in the middle of the wall row
    rect(x, y, x + 4, y + 1, 'R'); rect(x, y + 2, x + 4, y + 2, 'W'); put(x + 2, y + 2, 'D')

# ---------------- town: Pebble Town (top-left) ----------------
rect(2, 2, 20, 15, '.')
for x in range(2, 21): put(x, 2, 'f'); put(x, 15, 'f')
for y in range(2, 16): put(2, y, 'f'); put(20, y, 'f')
house(4, 4); house(12, 4); house(4, 10)
rect(13, 9, 17, 10, 'C'); put(15, 9, 'X'); rect(13, 11, 17, 11, 'Q'); put(15, 11, 'H')   # Rest Center (door heals)
hpath(3, 19, 8); vpath(10, 3, 14); hpath(10, 15, 12); vpath(15, 12, 13)
put(6, 7, '='); put(14, 7, '='); put(6, 13, '=')    # paths to doors
scatter(3, 3, 19, 14, 'F', 10)
put(20, 8, '='); put(21, 8, '=')                  # east gate
put(10, 15, '='); put(10, 16, '=')                # south gate
put(12, 9, 's')                                   # town sign

# ---------------- Route 1: Sunny Meadow (top-middle) ----------------
hpath(21, 41, 8)
rect(24, 3, 30, 6, ','); rect(33, 10, 40, 15, ','); rect(23, 11, 29, 14, ',')
scatter(22, 2, 41, 16, 'F', 12); scatter(22, 2, 41, 16, 'T', 10)
put(23, 7, 's')

# ---------------- Breezy Lake (top-right) ----------------
ellipse(53, 8, 9, 5.5, '~')
ellipse(53, 8, 11, 7.2, '"', only='.F')            # reeds around the lake
rect(43, 15, 62, 17, 'S'); scatter(43, 15, 62, 17, 'r', 4, only='S')
hpath(42, 63, 8, 'B')                              # bridge across the lake
for x in range(42, 64):
    if g[8][x] != 'B': pass
hpath(41, 44, 8); vpath(44, 8, 15)                 # path down to the beach
put(41, 10, 's')

# ---------------- connector road ----------------
hpath(10, 50, 18); vpath(10, 16, 18); vpath(38, 8, 18)

# ---------------- Whisperwood Forest (bottom-left) ----------------
rect(1, 20, 30, 42, 'P')
# clearings and grass
for (cx, cy, rx, ry) in [(8, 25, 5, 3), (20, 24, 6, 3), (12, 33, 7, 4), (24, 36, 5, 4), (6, 39, 4, 2)]:
    ellipse(cx, cy, rx, ry, ';')
# winding path through
vpath(10, 18, 25); hpath(10, 20, 25); vpath(20, 25, 31); hpath(12, 20, 31); vpath(12, 31, 39); hpath(12, 26, 39); vpath(26, 33, 39)
scatter(2, 21, 29, 41, '.', 25, only='P')
put(11, 20, 's')

# ---------------- Cragtop Highlands (bottom-right) ----------------
rect(34, 21, 62, 42, '.')
for x in range(34, 63):
    if random.random() < 0.7: put(x, 21, '#')
rect(56, 21, 62, 27, '#'); rect(34, 38, 40, 42, '#')
for (cx, cy, rx, ry) in [(41, 26, 5, 3), (52, 31, 6, 3), (45, 36, 5, 3), (58, 37, 4, 4)]:
    ellipse(cx, cy, rx, ry, ':')
scatter(34, 22, 62, 41, 'r', 35)
vpath(50, 18, 24); hpath(42, 50, 24); vpath(42, 24, 33); hpath(42, 55, 33); vpath(55, 33, 39)
put(50, 21, '='); put(51, 20, 's')

# border of trees
for x in range(W): g[0][x] = 'T'; g[H - 1][x] = 'T'
for y in range(H): g[y][0] = 'T'; g[y][W - 1] = 'T'
# fill the bare gap between areas with some trees
scatter(31, 19, 33, 42, 'T', 30)
scatter(1, 16, 9, 19, 'T', 6)

WALK = set('.,;:"=SBFH')
start = (15, 12)   # just outside the Rest Center door (x, row)
assert g[12][15] in WALK

# ---------------- reachability ----------------
def reach(blocked=set()):
    seen = {start}; q = deque([start])
    while q:
        x, y = q.popleft()
        for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)):
            nx, ny = x+dx, y+dy
            if 0<=nx<W and 0<=ny<H and (nx,ny) not in seen and g[ny][nx] in WALK and (nx,ny) not in blocked:
                seen.add((nx,ny)); q.append((nx,ny))
    return seen

# ---------------- MonCub picks for trainer teams ----------------
data = json.load(open('/mnt/user-data/outputs/game/moncubs.json'))
sp = data['species']
def pick(types, stage=1, avoid=()):
    c = [s for s in sp if (s['type'] in types) and s['stage'] == stage and not s['legendary'] and s['id'] > 2 and s['id'] not in avoid]
    return random.choice(c)['id']
def team(types, levels, stage=1):
    out, used = [], []
    for lv in levels:
        st = stage if not isinstance(stage, list) else stage[len(out)]
        i = pick(types, st, used); used.append(i); out.append({"id": i, "level": lv})
    return out

def wy(row): return H - 1 - row     # rows -> world y (y up)

FACE = {"down":0, "up":1, "right":2, "left":3}
npcs = []
def npc(name, kind, x, row, face, colors, lines, sight=0, team_=None, defeat="", after="", reward=0):
    assert g[row][x] in WALK, (name, x, row, g[row][x])
    npcs.append({"id": len(npcs), "name": name, "kind": kind, "x": x, "y": wy(row), "facing": FACE[face],
                 "sight": sight, "cap": colors[0], "shirt": colors[1], "hair": colors[2],
                 "lines": lines, "defeat": defeat, "after": after, "team": team_ or [], "reward": reward})

# townspeople
npc("Grandma Rose", "talker", 8, 8, "down", ["", "#8E5BA8", "#DDDDDD"],
    ["Welcome to Pebble Town, dear!", "Visit the Rest Center (the big red roof) whenever your MonCubs are tired. It's free!"])
npc("Orb Keeper Finn", "orbs", 13, 8, "down", ["#2E7D32", "#81C784", "#5A3A1A"],
    ["Running low on Catch Orbs? Let me top you up!"])
npc("Kid Theo", "talker", 7, 13, "right", ["#1565C0", "#FFB300", "#3E2723"],
    ["Did you know? Water beats Fire, Fire beats Grass, and Grass beats Water!",
     "Ghost moves can't touch Normal MonCubs at all. Spooky!"])
npc("Mira", "talker", 17, 13, "left", ["", "#E91E63", "#212121"],
    ["Trainers on the routes will challenge you if you walk into their view.",
     "Beat them to earn Catch Orbs. Press M to open your MonDex!"])

# trainers (sight in tiles, toward the direction they face)
npc("Camper Leo", "trainer", 27, 9, "down", ["#E65100", "#FFCC80", "#4E342E"],
    ["Hey! You're new around here, right? Let's battle!"], 4,
    team(["Normal","Bug","Grass"], [4, 5]), "Aw, you're good!", "Keep training in the tall grass!", 3)
npc("Picnicker Mia", "trainer", 36, 7, "left", ["", "#F48FB1", "#6D4C41"],
    ["My MonCub and I were just having lunch. Battle time!"], 4,
    team(["Fairy","Flying","Electric"], [6]), "My sandwich got cold...", "The lake is just east of here.", 3)
npc("Fisher Sam", "trainer", 47, 15, "up", ["#455A64", "#90A4AE", "#212121"],
    ["Shh, you'll scare the fish! ...Fine, let's battle!"], 5,
    team(["Water","Ice"], [7, 8]), "I'll catch you next time!", "Reeds by the water hide Water MonCubs.", 4)
npc("Beachgoer Ava", "trainer", 55, 16, "up", ["#FFEB3B", "#4FC3F7", "#FF8F00"],
    ["Sun, sand and MonCub battles!"], 3,
    team(["Water","Ground"], [8, 9]), "Wiped out!", "Sand gets everywhere...", 4)
npc("Ranger Owen", "trainer", 19, 26, "right", ["#33691E", "#689F38", "#3E2723"],
    ["The forest is full of Bug and Grass MonCubs. Show me what you've got!"], 4,
    team(["Bug","Grass","Poison"], [9, 10]), "You're a natural!", "Stay on the path at night.", 5)
npc("Mystic Ivy", "trainer", 16, 39, "right", ["#4A148C", "#7E57C2", "#000000"],
    ["The spirits told me you would come..."], 5,
    team(["Ghost","Psychic","Dark"], [10, 11]), "The spirits were wrong!", "Ghost MonCubs love the deep woods.", 5)
npc("Hiker Gus", "trainer", 46, 24, "left", ["#795548", "#A1887F", "#3E2723"],
    ["These rocks build strong MonCubs! Let's go!"], 4,
    team(["Rock","Ground","Fighting"], [12, 12]), "Rock solid battle!", "Steel MonCubs hide up here too.", 6)
npc("Ace Trainer Nova", "trainer", 55, 36, "up", ["#B71C1C", "#212121", "#FFD54F"],
    ["I'm the strongest trainer in these hills. Think you can beat me?"], 3,
    [{"id": pick(["Steel"],2), "level": 13}, {"id": pick(["Ice"],2), "level": 14}, {"id": pick(["Dragon"],2), "level": 15}], "Incredible... you're the real deal!",
    "Someday I'll battle you again. Keep getting stronger!", 10)

signs = [
    {"x": 12, "y": wy(9), "text": "PEBBLE TOWN - A quiet place where every journey begins."},
    {"x": 23, "y": wy(7), "text": "ROUTE 1 - SUNNY MEADOW. East: Breezy Lake."},
    {"x": 41, "y": wy(10), "text": "BREEZY LAKE. Cross the bridge, or head south to the beach."},
    {"x": 11, "y": wy(20), "text": "WHISPERWOOD FOREST. Stay on the path!"},
    {"x": 51, "y": wy(20), "text": "CRAGTOP HIGHLANDS. Strong MonCubs ahead."},
]
for s in signs: assert g[H - 1 - s["y"]][s["x"]] == 's', s

# check reachability: every NPC tile and a spot next to each sign
blocked = {(n["x"], H - 1 - n["y"]) for n in npcs}
R = reach(blocked)
for n in npcs:
    x, row = n["x"], H - 1 - n["y"]
    ok = any((x+dx, row+dy) in R for dx, dy in ((1,0),(-1,0),(0,1),(0,-1)))
    if not ok: print("UNREACHABLE", n["name"])
for s in signs:
    x, row = s["x"], H - 1 - s["y"]
    print("sign ok" if any((x+dx, row+dy) in R for dx, dy in ((1,0),(-1,0),(0,1),(0,-1))) else ("SIGN UNREACHABLE", s))
grass_total = sum(1 for y in range(H) for x in range(W) if g[y][x] in ',;:"')
grass_reach = sum(1 for (x, y) in R if g[y][x] in ',;:"')
print("tall grass reachable", grass_reach, "/", grass_total)
for ch in ',;:"':
    print(ch, sum(1 for (x, y) in R if g[y][x] == ch))

open('/mnt/user-data/outputs/game/world_map.txt', 'w').write('\n'.join(''.join(r) for r in g) + '\n')
json.dump({"startX": start[0], "startY": wy(start[1]), "npcs": npcs, "signs": signs},
          open('/mnt/user-data/outputs/game/npcs.json', 'w'), indent=1)
print('\n'.join(''.join(r) for r in g))
for n in npcs: print(n["name"], [ (sp[t["id"]]["name"], t["level"]) for t in n["team"]])
