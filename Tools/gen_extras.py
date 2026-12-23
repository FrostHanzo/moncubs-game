"""Gap batch 3, like the Gen 3-5 games. Run after gen_field.py, then sync_web_data.py.

- In-game trades ("trade": count = the species they want, team[0] = what they give, item = its nickname)
- Berry planting: soft soil patches ("soil") and Gardener Fern in Meadowbrook, who hands out berries
- The Safari Zone: a gate building in Mistvale ("safari_gate", like Gen 4's Great Marsh). Warden Moss at its counter ("safari") lets you into a big marsh park ("safari" map) with
  30 Safari Orbs and 500 steps; Ranger Pip inside ("safari_exit") takes you back
- The Battle Tower: Tower Host Vale in Summit City ("tower", after you become Champion)
- MonCub Showcases (contests): Showcase Host Lyra in Harborlight ("contest")
NPC ids 8500-8999 belong to this script and are removed on a rerun; the "safari" map is rebuilt.
"""
import json, os, random
from collections import deque
HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources')
MAPS = os.path.join(RES, 'maps.json')
WALK = set('.,;:"=SBFHmGoEJDux%^_$&+')
d = json.load(open(MAPS))
d['maps'] = [m for m in d['maps'] if m['id'] != 'safari']
for m in d['maps']:
    m['npcs'] = [n for n in m['npcs'] if not (8500 <= n['id'] < 9000)]
M = {m['id']: m for m in d['maps']}
SP = json.load(open(os.path.join(RES, 'moncubs.json')))['species']
nid = [8500]

def H(m): return len(m['rows'])
def W(m): return len(m['rows'][0])
def npc(m, kind, x, r, name, **kw):
    n = {'id': nid[0], 'name': name, 'kind': kind, 'x': x, 'y': H(m) - 1 - r, 'facing': 0, 'sight': 0,
         'cap': '', 'shirt': '#5A7FC0', 'hair': '#3A2A1A', 'lines': [], 'defeat': '', 'after': '', 'team': [], 'reward': 0,
         'badge': -1, 'needBadges': 0, 'item': '', 'count': 0}
    n.update(kw); nid[0] += 1; m['npcs'].append(n); return n
def occupied(m):
    return {(n['x'], H(m) - 1 - n['y']) for n in m['npcs']} | {(s['x'], H(m) - 1 - s['y']) for s in m['signs']}
def warps_rc(m): return [(w['x'], H(m) - 1 - w['y']) for w in m['warps']]
DIRS = ((1, 0), (-1, 0), (0, 1), (0, -1))
def reach(m, extra_block=()):
    g = m['rows']; occ = occupied(m) | set(extra_block); st = warps_rc(m)
    seen = set(st); q = deque(st)
    while q:
        x, r = q.popleft()
        for dx, dr in DIRS:
            nx, nr = x + dx, r + dr
            if 0 <= nx < W(m) and 0 <= nr < H(m) and (nx, nr) not in seen and g[nr][nx] in WALK and (nx, nr) not in occ:
                seen.add((nx, nr)); q.append((nx, nr))
    return seen
def spot(m, near=None, need_ring=3, avoid=(), gap=4):
    """a free ground tile, near the middle (or a point), that blocks nothing"""
    R = reach(m); occ = occupied(m) | set(avoid); ws = set(warps_rc(m))
    tx, tr = near if near else (W(m) // 2, H(m) // 2)
    best = None
    for x, r in R:
        if m['rows'][r][x] not in '.o' or (x, r) in occ: continue
        if any(abs(x - a) + abs(r - b) < 3 for a, b in ws): continue
        if any(abs(x - a) + abs(r - b) < gap for a, b in occ): continue    # don't crowd other people
        if sum(m['rows'][r + dr][x + dx] in WALK for dx, dr in DIRS) < need_ring: continue
        R2 = reach(m, [(x, r)] + list(avoid))
        if len(R2) < len(R) - 1 - len(avoid): continue        # would cut something off
        dd = abs(x - tx) + abs(r - tr)
        if best is None or dd < best[0]: best = (dd, x, r)
    return best[1], best[2]

def sp_id(name): return next(s['id'] for s in SP if s['name'] == name)

# ---------------- trades ----------------
def wild_in(mid):
    out = []
    for z in M[mid].get('grass', []): out += z.get('species', [])
    return out
evo_from = {s['evolvesTo']: s['id'] for s in SP if s['evolvesTo'] >= 0}
trades = [('town2', 'route2', 'Trader Opal', 'Pebbles', 10), ('town4', 'route5', 'Trader Bram', 'Sizzle', 22),
          ('town6', 'route7', 'Trader Wren', 'Captain', 30), ('town8', 'route9', 'Trader Juno', 'Frosty', 38)]
rng = random.Random(7)
base = [s for s in SP if s['id'] not in evo_from and not s['legendary'] and s['id'] > 20]
for town, route, name, nick, lvl in trades:
    want = rng.choice(wild_in(route) or [3])
    give = rng.choice([s for s in base if s['type'] != SP[want]['type']])
    x, r = spot(M[town])
    npc(M[town], 'trade', x, r, name, count=want, item=nick, team=[{'id': give['id'], 'level': lvl}],
        shirt=rng.choice(['#C0504D', '#4F81BD', '#9BBB59', '#8064A2']),
        lines=["I'm looking for a " + SP[want]['name'] + ". Do you have one?",
               "I'll trade you my " + give['name'] + " for it!"],
        after="My " + SP[want]['name'] + " and I are getting along great. Thanks again!")

# ---------------- berry patches ----------------
mb = M['town2']
gx, gr = spot(mb)
npc(mb, 'gift', gx, gr, 'Gardener Fern', item='bluebud_berry', count=5, shirt='#6A9A3A', cap='#E8D28A', hair='#7A4A2A',
    lines=["Hello! I look after the soft soil patches here.", "Plant a berry in one, come back in about an hour, and you'll pick more than you planted!",
           "Here, take these to get started."],
    after="Any berry will grow in soft soil. Try the ones you find, too!")
placed = []
for i in range(4):
    x, r = spot(mb, near=(gx + 2 + i, gr), avoid=placed, gap=0)
    placed.append((x, r))
    npc(mb, 'soil', x, r, 'Soft Soil')

# ---------------- Safari Zone ----------------
# Like the Great Marsh in Gen 4: a big gate building in town. Pay at the counter inside, then walk out
# through the doorway at the back into the park. The park's exit mat brings you back into the gate.
d['maps'] = [m for m in d['maps'] if m['id'] != 'safari_gate']
mv = M['town9']
mv['warps'] = [w for w in mv['warps'] if w['to'] != 'safari_gate']
mv['signs'] = [s for s in mv['signs'] if not s.get('safari')]
BW = 7      # building: 7 wide, roof 2 rows, wall row; open ground all round it
def fits(bx, br):
    occ = occupied(mv)
    for r in range(br - 1, br + 5):
        for c in range(bx - 1, bx + BW + 1):
            if not (0 <= r < H(mv) and 0 <= c < W(mv)) or mv['rows'][r][c] not in '.F' or (c, r) in occ: return False
    return True
R0 = reach(mv)
spots_ = [(bx, br) for br in range(3, H(mv) - 6) for bx in range(3, W(mv) - BW - 3) if fits(bx, br) and (bx + BW // 2, br + 3) in R0]
assert spots_, 'no room for the Safari Zone Gate in town9'
BX, BR = max(spots_, key=lambda p: (p[1], -abs(p[0] - W(mv) // 2)))     # as far south as it goes, near the middle
door = BX + BW // 2
def setc(m, x, r, ch):
    row = m['rows'][r]; m['rows'][r] = row[:x] + ch + row[x + 1:]
for r in (BR, BR + 1):
    for c in range(BX, BX + BW): setc(mv, c, r, 'L')
for c in range(BX, BX + BW): setc(mv, c, BR + 2, 'J' if c == door else 'l')
setc(mv, BX - 1, BR + 3, 's')
mv['signs'].append({'x': BX - 1, 'y': H(mv) - 1 - (BR + 3), 'safari': True,
                    'text': "SAFARI ZONE GATE: Catch rare MonCubs in the Mistvale marsh park! Pay at the counter inside."})
GW, GH = 11, 9
gate_rows = ["wwwwwwwwwww",
             "wwwwwEwwwww",     # the doorway out to the park
             "wUoooooooUw",
             "wooooooooow",
             "wvvvoooooow",     # the counter, Warden Moss behind it
             "wooooooooow",
             "weeoooooooU",
             "wUoooEoooUw",
             "wwwwwwwwwww"]
gate_rows[6] = "weeooooooUw"
SW, SH = 40, 30
gate = {'id': 'safari_gate', 'name': 'Safari Zone Gate', 'theme': 'lab', 'kind': 'interior', 'rows': gate_rows,
        'warps': [{'x': 5, 'y': 1, 'to': 'town9', 'tx': door, 'ty': H(mv) - 1 - (BR + 3), 'face': 0},
                  {'x': 5, 'y': 7, 'to': 'safari', 'tx': SW // 2, 'ty': 2, 'face': 1}],
        'npcs': [], 'signs': [], 'grass': [], 'hidden': [], 'pads': []}
d['maps'].append(gate); M['safari_gate'] = gate
mv['warps'].append({'x': door, 'y': H(mv) - 1 - (BR + 2), 'to': 'safari_gate', 'tx': 5, 'ty': 2, 'face': 1})
npc(gate, 'safari', 2, 3, 'Warden Moss', shirt='#6E8B3D', cap='#C9A14A', hair='#4A3020',
    lines=["Welcome to the Safari Zone! Rare MonCubs roam our marsh park.", "For 500 Coins you get 30 Safari Orbs and 500 steps."])
npc(gate, 'talker', 8, 5, 'Ranger Tess', shirt='#6E8B3D', cap='#C9A14A', hair='#C07040',
    lines=["Bait makes a MonCub calm, so it stays longer. Mud makes it easier to catch, but it might run!",
           "Watch your steps, too. When they run out, the game is over."])
srng = random.Random(11)
g = [['T'] * SW for _ in range(SH)]
for r in range(2, SH - 2):
    for c in range(2, SW - 2): g[r][c] = '.'
def blob(ch, cx, cr, rx, ry):
    for r in range(SH):
        for c in range(SW):
            if 2 <= r < SH - 2 and 2 <= c < SW - 2 and ((c - cx) / rx) ** 2 + ((r - cr) / ry) ** 2 <= 1: g[r][c] = ch
for _ in range(9): blob(',', srng.randint(5, SW - 6), srng.randint(4, SH - 6), srng.randint(3, 6), srng.randint(2, 4))
blob('~', 12, 9, 4, 2.5); blob('~', 29, 19, 5, 2.5)
for _ in range(25):
    c, r = srng.randint(3, SW - 4), srng.randint(3, SH - 6)
    if g[r][c] == '.': g[r][c] = 'T'
for r in range(SH - 6, SH - 2):
    for c in range(SW // 2 - 2, SW // 2 + 3): g[r][c] = '='      # the path in from the gate
g[SH - 2][SW // 2] = 'E'
rows = [''.join(r) for r in g]
safari_sp = [s['id'] for s in SP if s['stage'] == 1 and not s['legendary'] and s['rarity'] >= 2 and s['id'] not in evo_from]
srng.shuffle(safari_sp)
safari = {'id': 'safari', 'name': 'Safari Zone', 'theme': 'marsh', 'kind': 'outdoor', 'rows': rows,
          'warps': [{'x': SW // 2, 'y': 1, 'to': 'safari_gate', 'tx': 5, 'ty': 6, 'face': 0}],
          'npcs': [], 'signs': [], 'hidden': [], 'pads': [],
          'grass': [{'tile': ',', 'method': 'grass', 'types': [], 'species': safari_sp[:12], 'min': 24, 'max': 34}]}
d['maps'].append(safari); M['safari'] = safari
npc(safari, 'safari_exit', SW // 2 + 1, SH - 4, 'Ranger Pip', shirt='#6E8B3D', cap='#C9A14A',
    lines=["Want to leave the Safari Zone now?"])
safari['signs'].append({'x': SW // 2 - 2, 'y': H(safari) - 1 - (SH - 4), 'text': "SAFARI ZONE: Tall grass is home to rare MonCubs. Toss Bait to calm them, or Mud to make them easier to catch!"})

# ---------------- Battle Tower ----------------
sc = M['town11']
x, r = spot(sc)
npc(sc, 'tower', x, r, 'Tower Host Vale', needFlag='champion', shirt='#2E3A59', cap='#D4AF37', hair='#1A1A1A',
    lines=["Welcome to the Battle Tower, Champion!", "Win battle after battle against the toughest trainers. Every 7 wins earns a prize."])

# ---------------- MonCub Showcase ----------------
hb = M['town6']
x, r = spot(hb)
npc(hb, 'contest', x, r, 'Showcase Host Lyra', shirt='#E06CA0', hair='#F2C14E',
    lines=["Welcome to the MonCub Showcase! Show off your MonCub's moves to the judges!"])

json.dump(d, open(MAPS, 'w'), indent=0)
print('trades', len(trades), 'soil', len(placed), 'safari species', len(safari_sp[:12]), 'npcs up to', nid[0] - 1)
