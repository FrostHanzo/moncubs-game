"""Field moves, hidden items, fossils, the Bike and Gym puzzles, like the Gen 3-5 games.
Run after gen_league.py, then sync_web_data.py.

- Small trees ("cut"), cracked rocks ("rock") and boulders ("boulder") guard side pockets with an item in them.
  They never block the main way, so nobody gets stuck. Clearing them needs a badge and a MonCub that can do it.
- Hidden items ("hidden" on a map): nothing to see. Press A facing the spot; the Seek Lens points the way.
- Gifts: the Bike (Meadowbrook), the Seek Lens (Route 3). Dr. Flint revives fossils in the Stonereach Museum.
- Gym puzzles: ice sliding (Frostpeak), warp pads (Mistvale), switch gates (Sparkton).
NPC ids 8000-8499 belong to this script and are removed on a rerun; "hidden" and "pads" are rewritten.
"""
import json, os, random
from collections import deque
HERE = os.path.dirname(os.path.abspath(__file__))
MAPS = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources', 'maps.json')
WALK = set('.,;:"=SBFHmGoEJDux%^_$&+')
d = json.load(open(MAPS))
M = {m['id']: m for m in d['maps']}
for m in d['maps']:
    m['npcs'] = [n for n in m['npcs'] if not (8000 <= n['id'] < 8500)]
    m['hidden'] = []
    m['pads'] = []
nid = [8000]

def H(m): return len(m['rows'])
def W(m): return len(m['rows'][0])
def npc(m, kind, x, r, name='', **kw):
    n = {'id': nid[0], 'name': name or kind.title(), 'kind': kind, 'x': x, 'y': H(m) - 1 - r, 'facing': 0, 'sight': 0,
         'cap': '', 'shirt': '', 'hair': '', 'lines': [], 'defeat': '', 'after': '', 'team': [], 'reward': 0, 'badge': -1,
         'needBadges': 0, 'item': '', 'count': 0}
    n.update(kw); nid[0] += 1; m['npcs'].append(n); return n
def occupied(m):
    return {(n['x'], H(m) - 1 - n['y']) for n in m['npcs']} | {(s['x'], H(m) - 1 - s['y']) for s in m['signs']}
def warps_rc(m): return [(w['x'], H(m) - 1 - w['y']) for w in m['warps']]
def reach(m):
    g = m['rows']; occ = occupied(m); st = warps_rc(m)
    seen = set(st); q = deque(st)
    while q:
        x, r = q.popleft()
        for dx, dr in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, nr = x + dx, r + dr
            if 0 <= nx < W(m) and 0 <= nr < H(m) and (nx, nr) not in seen and g[nr][nx] in WALK and (nx, nr) not in occ:
                seen.add((nx, nr)); q.append((nx, nr))
    return seen
def setc(m, x, r, c):
    row = m['rows'][r]; m['rows'][r] = row[:x] + c + row[x + 1:]
def solid(m, x, r):
    return 1 <= x < W(m) - 1 and 1 <= r < H(m) - 1 and m['rows'][r][x] == 'T'

DIRS = ((1, 0), (-1, 0), (0, 1), (0, -1))
def pocket(m, kind, item, rng, strength=False):
    """carve a hidden pocket out of solid trees/rock next to the reachable area, guarded by an obstacle"""
    R = reach(m); occ = occupied(m); ws = set(warps_rc(m))
    spots = sorted(R); rng.shuffle(spots)
    for (x, r) in spots:
        if m['rows'][r][x] not in '.%,' or (x, r) in occ: continue
        if any(abs(x - wx) + abs(r - wr) < 4 for wx, wr in ws): continue
        for dx, dr in DIRS:
            if strength:
                # A B(boulder) C D in a line, E beside C: push the boulder to D, then step to C and reach E
                B, C, D = (x + dx, r + dr), (x + 2 * dx, r + 2 * dr), (x + 3 * dx, r + 3 * dr)
                px, pr = dr, dx   # perpendicular
                E = (C[0] + px, C[1] + pr)
                cells = [B, C, D, E]
            else:
                B, C = (x + dx, r + dr), (x + 2 * dx, r + 2 * dr)
                cells = [B, C]
            if not all(solid(m, cx, cr) for cx, cr in cells): continue
            # every other neighbour of the pocket must be solid, so the obstacle is the only way in
            ok = True
            for cx, cr in cells:
                for ex, er in DIRS:
                    q = (cx + ex, cr + er)
                    if q in cells or q == (x, r): continue
                    if not (0 <= q[0] < W(m) and 0 <= q[1] < H(m)) or m['rows'][q[1]][q[0]] != 'T': ok = False
            if not ok: continue
            for cx, cr in cells: setc(m, cx, cr, '.')
            obst = {'cut': 'Small Tree', 'rock': 'Cracked Rock', 'boulder': 'Boulder'}[kind]
            npc(m, kind, B[0], B[1], obst)
            prize = E if strength else C
            npc(m, 'pickup', prize[0], prize[1], 'Item', item=item, count=1, ground=True)
            return True
    return False

rng = random.Random(42)
TREASURE = ['level_treat', 'super_potion', 'hyper_potion', 'revive', 'elixir', 'super_orb', 'ultra_orb', 'gold_nugget',
            'star_chip', 'sea_pearl', 'ruby_shard', 'sapphire_shard', 'max_repel', 'max_potion', 'dusk_orb']
ITEMS = {i['id'] for i in json.load(open(os.path.join(HERE, '..', 'Assets', 'Game', 'Resources', 'items.json')))['items']}
ITEMS |= {'elixir', 'level_treat', 'super_potion', 'hyper_potion', 'revive', 'super_orb', 'ultra_orb', 'max_repel',
          'max_potion', 'dusk_orb', 'potion', 'repel'}
TREASURE = [t for t in TREASURE if t in ITEMS]
FOSSILS = sorted(i for i in ITEMS if i.endswith('_fossil'))
placed = {'cut': 0, 'rock': 0, 'boulder': 0}
plan = [('route2', 'cut'), ('route3', 'cut'), ('route3', 'cut'), ('route7', 'cut'), ('route10', 'cut'), ('route13', 'cut'),
        ('route1', 'cut'), ('town1', 'cut'),
        ('cave_glimmer', 'rock'), ('cave_glimmer', 'rock'), ('cave_ember', 'rock'), ('route8', 'rock'), ('route6', 'rock'),
        ('route12', 'rock'), ('town7', 'rock'),
        ('cave_glimmer', 'boulder'), ('cave_ember', 'boulder'), ('route8', 'boulder'), ('route11', 'boulder'), ('route12', 'boulder')]
fi = 0
for mid, kind in plan:
    if mid not in M: continue
    item = rng.choice(TREASURE)
    if kind != 'cut' and fi < len(FOSSILS) and rng.random() < 0.5: item = FOSSILS[fi]; fi += 1
    if pocket(M[mid], kind, item, rng, strength=(kind == 'boulder')): placed[kind] += 1

# ---- hidden items: two or three on every outdoor map and cave ----
hcount = 0
for m in d['maps']:
    if m['kind'] != 'outdoor' and not m['id'].startswith('cave'): continue
    R = sorted(reach(m)); occ = occupied(m); ws = set(warps_rc(m))
    cand = [(x, r) for x, r in R if m['rows'][r][x] in '.%' and (x, r) not in occ and all(abs(x - a) + abs(r - b) > 3 for a, b in ws)]
    # prefer quiet corners: few walkable neighbours
    cand.sort(key=lambda p: (sum(m['rows'][p[1] + dr][p[0] + dx] in WALK for dx, dr in DIRS), rng.random()))
    k = 0
    for x, r in cand:
        if k >= (3 if m['id'].startswith('cave') else 2): break
        if any(abs(x - h['x']) + abs(H(m) - 1 - r - h['y']) < 6 for h in m['hidden']): continue
        it = rng.choice(TREASURE + ['potion', 'repel'])
        if m['id'].startswith('cave') and fi < len(FOSSILS) and rng.random() < 0.4: it = FOSSILS[fi]; fi += 1
        m['hidden'].append({'x': x, 'y': H(m) - 1 - r, 'item': it, 'count': 1}); k += 1; hcount += 1

# ---- gifts and the fossil lab ----
def free_near(m, tx, tr, rad=8):
    R = reach(m); occ = occupied(m); ws = set(warps_rc(m))
    best = None
    for x, r in R:
        if m['rows'][r][x] not in '.o' or (x, r) in occ or (x, r) in ws: continue
        dd = abs(x - tx) + abs(r - tr)
        if dd < 2 or dd > rad: continue
        if any(abs(x - a) + abs(r - b) < 4 for a, b in occ): continue      # don't crowd other people
        # keep a walkable ring so nobody gets boxed in
        if sum(m['rows'][r + dr][x + dx] in WALK for dx, dr in DIRS) < 3: continue
        if best is None or dd < best[0]: best = (dd, x, r)
    return best
def place_gift(mid, name, item, lines, after, look, need=0):
    m = M[mid]; w = warps_rc(m)
    cx, cr = W(m) // 2, H(m) // 2
    b = free_near(m, cx, cr, 30)
    if b is None: print('no room for', name, 'in', mid); return
    npc(m, 'gift', b[1], b[2], name, item=item, count=1, lines=lines, after=after, needBadges=need, **look)
place_gift('town2', 'Cyclist Bea', 'bike',
           ["Hi there! I run the bike shop that never opened.", "You look like you walk a lot. Take this Bike, it's yours!",
            "Press R to hop on and off. Bikes go fast, but not indoors!"],
           "Zoom zoom! Press R to ride your Bike outdoors.", {'cap': '#E2504A', 'shirt': '#F2C14E', 'hair': '#5A3A22'})
place_gift('route3', 'Treasure Hunter Gale', 'seek_lens',
           ["Psst! Not every treasure sits in a shiny ball.", "Lots of items lie hidden on the ground where you can't see them.",
            "This Seek Lens glints when one is close. Use it from your Satchel, then search where it points!"],
           "Found anything good with the Seek Lens? Press A on the spot it points to!",
           {'cap': '#7A5A2E', 'shirt': '#3F7E5A', 'hair': '#222222'})
mus = M.get('museum_town7')
if mus:
    b = free_near(mus, W(mus) // 2, 3, 30)
    npc(mus, 'fossil', b[1], b[2], 'Dr. Flint', shirt='#FFFFFF', hair='#9A9A9A',
        lines=["I'm Dr. Flint. I bring ancient MonCubs back from their fossils!"], after="")

# ---- Gym puzzles (rooms are 15 wide, 17 tall; the door is at y=1, the Leader at (7,13)) ----
def room_rows(m):
    return [list(r) for r in m['rows']]
def put_rows(m, g): m['rows'] = [''.join(r) for r in g]
def trainers(m): return [n for n in m['npcs'] if n['kind'] == 'trainer']
def rc(m, y): return H(m) - 1 - y

def slide_ok(m, g):
    """BFS over ice slides from the door to the Leader's row"""
    occ = occupied(m)
    def stand(x, r): return 0 <= x < W(m) and 0 <= r < H(m) and g[r][x] in WALK and (x, r) not in occ
    start = (7, rc(m, 2)); goal_r = rc(m, 12)
    seen = {start: 0}; q = deque([start])
    while q:
        x, r = q.popleft()
        for dx, dr in DIRS:
            nx, nr = x + dx, r + dr
            if not stand(nx, nr): continue
            while g[nr][nx] == '$' and stand(nx + dx, nr + dr): nx += dx; nr += dr
            if (nx, nr) not in seen: seen[(nx, nr)] = seen[(x, r)] + 1; q.append((nx, nr))
    return seen.get((7, goal_r))

ice = M.get('gym8')
if ice:
    best = None
    t = trainers(ice)
    if len(t) >= 2: t[0]['x'], t[0]['y'] = 2, 7; t[1]['x'], t[1]['y'] = 12, 10
    for seed in range(400):
        rr = random.Random(seed); g = room_rows(ice)
        for y in range(3, 12):
            for x in range(1, 14):
                g[rc(ice, y)][x] = '$'
        for _ in range(9):
            x, y = rr.randint(1, 13), rr.randint(3, 11)
            if (x, y) in ((7, 3),): continue
            g[rc(ice, y)][x] = 'k'
        steps = slide_ok(ice, g)
        if steps and steps >= 7 and (best is None or steps > best[0]): best = (steps, g)
        if best and best[0] >= 10: break
    put_rows(ice, best[1]); print('ice gym: %d moves' % best[0])

psy = M.get('gym9')
if psy:
    g = room_rows(psy)
    for x in range(1, 14):
        g[rc(psy, 5)][x] = 'k'; g[rc(psy, 9)][x] = 'k'
    pads = {  # (x,y) -> arrival (x,y)
        'a': ((2, 3), (12, 7)), 'b': ((7, 4), (2, 3)), 'c': ((12, 3), (2, 7)),     # c is right, a and b fool you
        'd': ((2, 7), (12, 3)), 'e': ((12, 7), (2, 3)), 'f': ((7, 8), (7, 11)),
        'g': ((7, 11), (7, 8)),
    }
    for k, ((x, y), (tx, ty)) in pads.items():
        g[rc(psy, y)][x] = '&'
        psy['pads'].append({'x': x, 'y': y, 'tx': tx, 'ty': ty})
    put_rows(psy, g)
    t = trainers(psy)
    if len(t) >= 2: t[0]['x'], t[0]['y'] = 4, 7; t[1]['x'], t[1]['y'] = 10, 12

ele = M.get('gym5')
if ele:
    g = room_rows(ele)
    for x in range(1, 14):
        g[rc(ele, 6)][x] = 'k'; g[rc(ele, 10)][x] = 'k'
    g[rc(ele, 6)][7] = 'o'; g[rc(ele, 10)][3] = 'o'
    g[rc(ele, 3)][11] = '+'; g[rc(ele, 8)][2] = '+'; g[rc(ele, 8)][12] = '+'
    put_rows(ele, g)
    npc(ele, 'gateA', 7, rc(ele, 6), 'Red Gate')
    npc(ele, 'gateB', 3, rc(ele, 10), 'Blue Gate')
    t = trainers(ele)
    if len(t) >= 2: t[0]['x'], t[0]['y'] = 4, 4; t[1]['x'], t[1]['y'] = 10, 8

json.dump(d, open(MAPS, 'w'), indent=0)
print('pockets', placed, 'hidden', hcount, 'fossils placed', fi)
