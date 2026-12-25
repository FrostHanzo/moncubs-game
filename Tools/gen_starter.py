"""Pebble Town, rebuilt like the Gen 3-5 starter towns (Littleroot, Twinleaf, Nuvema).
Run right after gen_overworld.py (before gen_centers.py).

What makes those towns feel like home, and what this copies:
  - small and quiet, ringed by trees, with no Rest Center or Mart (Mom heals your team at home)
  - your house and your rival's house side by side, each with a mailbox you can read
  - the Professor's lab, bigger than the houses, with the road leading round to its door
  - fenced flower gardens, a pond, a sign at the town's edge, one road out to Route 1
  - the game starts upstairs in your own bedroom (bed, PC, TV), and you walk down to Mom
"""
import json, os
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
MAPS = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources', 'maps.json')
d = json.load(open(MAPS))
M = {m['id']: m for m in d['maps']}

W, H = 30, 22
g = [['.'] * W for _ in range(H)]
def put(x, r, ch): g[r][x] = ch
def rect(x0, r0, x1, r1, ch):
    for r in range(r0, r1 + 1):
        for x in range(x0, x1 + 1): g[r][x] = ch
def y(r): return H - 1 - r

# ring of trees, two deep
rect(0, 0, W - 1, 1, 'T'); rect(0, H - 2, W - 1, H - 1, 'T'); rect(0, 0, 1, H - 1, 'T'); rect(W - 2, 0, W - 1, H - 1, 'T')
for x, r in [(2, 2), (2, 3), (27, 2), (12, 2), (2, 19), (3, 19), (27, 19), (26, 19), (27, 18), (19, 19)]: put(x, r, 'T')

ROAD = 9                                 # the main road, out east to Route 1
SOUTH = 12                               # the little path south into the woods
rect(4, ROAD, W - 1, ROAD, '=')

# your house (left) and Rook's house (right): the same build, like Gen 3-5
def house(x0, r0):
    rect(x0, r0, x0 + 4, r0 + 1, 'R'); rect(x0, r0 + 2, x0 + 4, r0 + 2, 'W'); put(x0 + 2, r0 + 2, 'D')
    rect(x0 + 2, r0 + 3, x0 + 2, ROAD - 1, '=')
    return (x0 + 2, r0 + 2)
my_door = house(5, 3)
rook_door = house(18, 3)
put(4, 6, 'a'); put(23, 6, 'a')          # mailboxes

# Dr. Hazel's lab: wider and taller, the road bends round to its door
rect(11, 12, 17, 14, 'L'); rect(11, 15, 17, 15, 'l'); put(14, 15, 'J')
lab_door = (14, 15)
rect(9, ROAD, 9, 16, '='); rect(9, 16, 18, 16, '=')
rect(SOUTH, 16, SOUTH, H - 1, '=')

# fenced flower gardens either side of the lab
def garden(x0, r0, x1, r1):
    for x in range(x0, x1 + 1): put(x, r0, 'f'); put(x, r1, 'f')
    for r in range(r0, r1 + 1): put(x0, r, 'f'); put(x1, r, 'f')
    rect(x0 + 1, r0 + 1, x1 - 1, r1 - 1, 'F')
garden(3, 11, 7, 14)
garden(20, 11, 25, 14)

# a pond in the south-west corner, reeds round the edge
rect(3, 16, 7, 18, '~')
for x, r in [(2, 16), (2, 17), (2, 18), (8, 17), (8, 18), (4, 19), (5, 19), (6, 19), (7, 19)]: put(x, r, '"')

# flowers dotted about, and signs
for x, r in [(3, 2), (4, 2), (25, 2), (26, 2), (14, 4), (15, 5), (10, 7), (25, 7), (17, 18), (18, 18), (23, 17), (24, 17)]: put(x, r, 'F')
put(26, 8, 's'); put(19, 16, 's'); put(10, 17, 's')

rows = [''.join(r) for r in g]
assert all(len(r) == W for r in rows)
pb = M['pebble']

# ---------------- the houses inside ----------------
def interior(mid, name, theme, rows_, warps, npcs):
    m = M.get(mid) or {'id': mid, 'kind': 'indoor', 'signs': [], 'grass': []}
    m.update({'id': mid, 'name': name, 'theme': theme, 'kind': 'indoor', 'rows': rows_, 'warps': warps, 'npcs': npcs,
              'signs': m.get('signs', []), 'grass': []})
    if mid not in M: d['maps'].append(m); M[mid] = m
    return m

next_id = [max(n['id'] for mm in d['maps'] for n in mm['npcs']) + 1]
def npc(name, kind, x, yy, facing, cap, shirt, hair, lines, **kw):
    n = {'id': next_id[0], 'name': name, 'kind': kind, 'x': x, 'y': yy, 'facing': facing, 'sight': 0, 'cap': cap, 'shirt': shirt,
         'hair': hair, 'lines': lines, 'defeat': '', 'after': '', 'team': [], 'reward': 0, 'badge': -1, 'needBadges': 0, 'item': '', 'count': 0}
    n.update(kw); next_id[0] += 1
    return n

# Your House 1F: Mom in the kitchen, stairs up to your room
h1 = M['house_pebble_0']
F1 = ["wwwwwwwwwww",
      "wbbOwwwOKKw",
      "woooooooxow",
      "woAAAooooow",
      "wococooooUw",
      "wUoouuuooVw",
      "wooouuuooow",
      "wooooEoooow",
      "wwwwwwwwwww"]
F2 = ["wwwwwwwwwww",
      "wbbOwwOwwww",
      "woooooooxow",
      "wIooouuuoow",
      "wiooouuuoUw",
      "wpoooooooVw",
      "wUooAAoooow",
      "wwwwwwwwwww"]
H1, H2 = len(F1), len(F2)
h1['rows'] = F1
h1['warps'] = [{'x': 5, 'y': 1, 'to': 'pebble', 'tx': my_door[0], 'ty': y(my_door[1] + 1), 'face': 1},
               {'x': 8, 'y': H1 - 1 - 2, 'to': 'house_pebble_up', 'tx': 7, 'ty': H2 - 1 - 2, 'face': 3}]
for n in h1['npcs']:
    if n['kind'] == 'healer':
        n['lines'] = ["Good morning, sweetie! Dr. Hazel stopped by. She wants to see you at her lab, just past the road.",
                      "And come home whenever your MonCubs need a rest. I'll take care of them!"]
        n['x'], n['y'] = 7, H1 - 1 - 3
interior('house_pebble_up', 'Your Room', 'house', F2,
         [{'x': 8, 'y': H2 - 1 - 2, 'to': 'house_pebble_0', 'tx': 7, 'ty': H1 - 1 - 2, 'face': 3}],
         [])
M['house_pebble_up']['signs'] = [
    {'x': 9, 'y': H2 - 1 - 5, 'text': "It's a Game Cube... er, a GameBox! There's no time to play now."},
    {'x': 1, 'y': H2 - 1 - 3, 'text': "Your bed. It's all made, so you're ready to go!"},
]

# Rook's House: his mom and his little brother, Rook himself is already out on Route 1
R = ["wwwwwwwwwww",
     "wKKOwwwObbw",
     "wooooooooow",
     "woooooAAAow",
     "wUoooooocow",
     "wVoouuuooUw",
     "wooouuuooow",
     "wooooEoooow",
     "wwwwwwwwwww"]
assert all(len(r) == 11 for r in R), R
HR = len(R)
interior('house_rook', "Rook's House", 'house', R,
         [{'x': 5, 'y': 1, 'to': 'pebble', 'tx': rook_door[0], 'ty': y(rook_door[1] + 1), 'face': 1}],
         [npc("Rook's Mom", 'talker', 6, HR - 1 - 4, 0, '', '#4FC3F7', '#5D4037',
              ["Oh, hello! Rook ran off to Route 1 the second Dr. Hazel gave him a MonCub.",
               "You two have been best friends since you were tiny. Keep an eye on him for me, okay?"]),
          npc('Little Brother Pip', 'talker', 3, HR - 1 - 6, 2, '#FF7043', '#FFF176', '#5D4037',
              ["My big brother says he's gonna be Champion!", "...But I think you'll get there first. Don't tell him I said that!"])])

# ---------------- Pebble Town itself ----------------
pb['rows'] = rows
pb['warps'] = [
    {'x': W - 1, 'y': y(ROAD), 'to': 'route1', 'tx': 0, 'ty': 0, 'face': 2, 'edge': 1},
    {'x': SOUTH, 'y': 0, 'to': 'route1', 'tx': 0, 'ty': 0, 'face': 0, 'edge': 1},
    {'x': my_door[0], 'y': y(my_door[1]), 'to': 'house_pebble_0', 'tx': 5, 'ty': 2, 'face': 1},
    {'x': rook_door[0], 'y': y(rook_door[1]), 'to': 'house_rook', 'tx': 5, 'ty': 2, 'face': 1},
    {'x': lab_door[0], 'y': y(lab_door[1]), 'to': 'lab', 'tx': 6, 'ty': 2, 'face': 1},
]
# keep Route 1's real arrival tiles
for wp in M['route1']['warps']:
    if wp['to'] == 'pebble':
        if wp['face'] == 3: wp.update({'tx': W - 2, 'ty': y(ROAD)})          # walking west into town
        else: wp.update({'tx': SOUTH, 'ty': y(H - 2)})                      # walking north up the woods path
for w in pb['warps']:
    if w['to'] == 'route1':
        back = next(v for v in M['route1']['warps'] if v['to'] == 'pebble' and (v['face'] == 3) == (w['face'] == 2))
        w['tx'], w['ty'] = (back['x'] + 1, back['y']) if w['face'] == 2 else (back['x'], back['y'] - 1)
for w in M['lab']['warps']:
    if w['to'] == 'pebble': w.update({'tx': lab_door[0], 'ty': y(lab_door[1] + 1)})
# Fly lands in front of your house, like Gen 3-5
pb['fly'] = [my_door[0], y(my_door[1] + 1)]
# the pond has fish (the same as Route 1's water)
pb['grass'] = [dict(z) for z in M['route1']['grass'] if z['method'] in ('rod1', 'rod2', 'rod3')]

pb['signs'] = [
    {'x': 26, 'y': y(8), 'text': 'PEBBLE TOWN - A quiet place where every journey begins.'},
    {'x': 19, 'y': y(16), 'text': "DR. HAZEL'S MONCUB LAB - Where every trainer's journey begins."},
    {'x': 10, 'y': y(17), 'text': 'PEBBLE POND - Old Fisher Ray says the big ones bite at dawn.'},
    {'x': 4, 'y': y(6), 'text': "It's your mailbox. The name on it is yours!"},
    {'x': 23, 'y': y(6), 'text': "ROOK'S HOUSE"},
]

# townsfolk: same people, new spots (the mart is gone, so its helper now talks about home)
WALK = set('.=F,"')
def free(x, r, taken):
    return 0 < x < W - 1 and 0 < r < H - 1 and rows[r][x] in '.=' and (x, r) not in taken
SPOTS = {'Grandma Rose': (16, 7, 0), 'Mart Helper Finn': (24, 10, 3), 'Kid Theo': (8, 13, 3), 'Mira': (11, 6, 0),
         'Old Fisher Ray': (9, 18, 3), 'Neighbor': (22, 8, 0)}
taken = {(my_door[0], my_door[1] + 1), (rook_door[0], rook_door[1] + 1), (lab_door[0], lab_door[1] + 1)}
keep = []
items = iter([(26, 3), (8, 16)])
for n in pb['npcs']:
    if n['name'] == 'Rival Rook': continue        # gen_legends adds his post-League rematch
    if n['kind'] == 'pickup':
        x, r = next(items)
    else:
        x, r, f = SPOTS.get(n['name'], (15, 10, 0)); n['facing'] = f
    while not free(x, r, taken): x += 1
    taken.add((x, r)); n['x'], n['y'] = x, y(r)
    if n['name'] == 'Mart Helper Finn':
        n['name'] = 'Neighbor Finn'
        n['lines'] = ["No Rest Center or Mart here! Pebble Town's too small.", "Your mom will heal your MonCubs at home, and the next town has a Mart."]
    keep.append(n)
pb['npcs'] = keep

# the game starts in your bedroom
d['start'], d['startX'], d['startY'] = 'house_pebble_up', 3, H2 - 1 - 4

# ---------------- checks: every door and exit can be reached ----------------
def reach(m, start):
    rs = m['rows']; h = len(rs)
    occ = {(n['x'], h - 1 - n['y']) for n in m['npcs'] } | {(s['x'], h - 1 - s['y']) for s in m['signs']}
    walk = set('.,;:"=SBFHmGoEJDux%^$&+')
    seen = {start}; q = deque([start])
    while q:
        x, r = q.popleft()
        for dx, dr in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, nr = x + dx, r + dr
            if 0 <= nx < len(rs[0]) and 0 <= nr < h and (nx, nr) not in seen and rs[nr][nx] in walk and (nx, nr) not in occ:
                seen.add((nx, nr)); q.append((nx, nr))
    return seen
S = reach(pb, (W - 2, ROAD))
for w in pb['warps']:
    assert (w['x'], H - 1 - w['y']) in S, ('unreachable warp', w)
U = reach(M['house_pebble_up'], (3, 4))
assert (8, 2) in U
json.dump(d, open(MAPS, 'w'), indent=0)
print('Pebble Town rebuilt:', W, 'x', H, '| start', d['start'], d['startX'], d['startY'])
print('\n'.join(rows))
