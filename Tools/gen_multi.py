"""Double, Triple and Rotation Battles for trainers along the routes, like Gen 5's Unova.
Run after gen_extras.py, then sync_web_data.py.

Picks ordinary route trainers (no story flags, no rival) and gives them a battle format, topping their team up from
that route's wild MonCubs so they have enough to fill the field (2 for Doubles, 3 for Triples and Rotations).
Doubles start early (Route 3); Triples and Rotations come in the second half of the journey, like Unova.
Rerunning is safe: trainers that already have a format are left alone.
"""
import json, os, random
HERE = os.path.dirname(os.path.abspath(__file__))
MAPS = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources', 'maps.json')
SP = json.load(open(os.path.join(HERE, '..', 'Assets', 'Game', 'Resources', 'moncubs.json')))['species']
d = json.load(open(MAPS))
M = {m['id']: m for m in d['maps']}
rng = random.Random(55)

PLAN = {   # map: [formats for its trainers, in order]
    'route3': ['double'], 'route4': ['double'], 'route13': ['double'], 'route5': ['double'], 'route6': ['double'],
    'route14': ['double', 'double'], 'route7': ['double'], 'route8': ['double', 'triple'], 'route17': ['rotation'],
    'route9': ['triple', 'double'], 'route10': ['triple', 'rotation'], 'route18': ['double', 'triple'],
    'route16': ['rotation', 'double'], 'route15': ['rotation'], 'route11': ['triple', 'rotation'],
    'route12': ['double', 'triple', 'rotation'],
}
NEED = {'double': 2, 'triple': 3, 'rotation': 3}
SAY = {'double': "Two against two! Let's have a Double Battle!",
       'triple': "Three at once! Ready for a Triple Battle?",
       'rotation': "My team spins like a wheel! Let's have a Rotation Battle!"}
evolved_from = {s['evolvesTo'] for s in SP if s['evolvesTo'] >= 0}

def wild_pool(m):
    out = []
    for g in m.get('grass', []):
        out += [i for i in g.get('species', []) if 0 <= i < len(SP) and not SP[i]['legendary']]
    return out or [s['id'] for s in SP if s['stage'] == 1 and not s['legendary']]

def grown(sid, lvl):
    """the form a MonCub would have by this level"""
    for _ in range(3):
        s = SP[sid]
        if s['evolvesTo'] >= 0 and lvl >= s['evolveLevel']: sid = s['evolvesTo']
        else: break
    return sid

count = {'double': 0, 'triple': 0, 'rotation': 0}
for mid, fmts in PLAN.items():
    m = M.get(mid)
    if not m: continue
    cands = [n for n in m['npcs'] if n['kind'] == 'trainer' and n.get('team') and not n.get('setFlag') and not n['name'].startswith('Rival')]
    cands.sort(key=lambda n: n['id'])
    pool = wild_pool(m)
    k = 0
    for n in cands:
        if k >= len(fmts): break
        if n.get('format'): k += 1; continue
        f = fmts[k]; k += 1
        n['format'] = f
        lvl = max(t['level'] for t in n['team'])
        while len(n['team']) < NEED[f]:
            sid = grown(rng.choice(pool), lvl)
            n['team'].append({'id': sid, 'level': max(2, lvl - rng.randint(0, 2))})
        # a few more for the longer formats, so there's someone to send in
        if f != 'double' and len(n['team']) < 4 and rng.random() < 0.5:
            n['team'].append({'id': grown(rng.choice(pool), lvl), 'level': lvl - 1})
        n['lines'] = [SAY[f]] + [l for l in n['lines'] if l not in SAY.values()]
        n['reward'] = int(n.get('reward', 0) * 1.5)
        count[f] += 1


# ---------------- twins: two trainers side by side who battle as a team ----------------
from collections import deque
WALK = set('.,;:"=SBFHmGoEJDux%^_$&+')
def H(m): return len(m['rows'])
def occupied(m):
    return {(n['x'], H(m) - 1 - n['y']) for n in m['npcs']} | {(s_['x'], H(m) - 1 - s_['y']) for s_ in m['signs']}
def reach(m, extra=()):
    g = m['rows']; occ = occupied(m) | set(extra)
    st = [(w['x'], H(m) - 1 - w['y']) for w in m['warps']]
    seen = set(st); q = deque(st)
    while q:
        x, r = q.popleft()
        for dx, dr in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, nr = x + dx, r + dr
            if 0 <= nx < len(g[0]) and 0 <= nr < len(g) and (nx, nr) not in seen and g[nr][nx] in WALK and g[nr][nx] != '_' and (nx, nr) not in occ:
                seen.add((nx, nr)); q.append((nx, nr))
    return seen
def free(m, x, r):
    return 0 < x < len(m['rows'][0]) - 1 and 0 < r < H(m) - 1 and m['rows'][r][x] in '.,=' and (x, r) not in occupied(m)
def blocks(m, cells):
    R0 = reach(m); R1 = reach(m, cells)
    return len(R1) < len(R0) - len(cells)
def next_id():
    return max(n['id'] for mm in d['maps'] for n in mm['npcs']) + 1
def make_trainer(m, name, x, r, facing, sight, lvl, pool, lines, defeat, kind_cols):
    team = [{'id': grown(rng.choice(pool), lvl), 'level': lvl - rng.randint(0, 1)} for _ in range(2)]
    n = {'id': next_id(), 'name': name, 'kind': 'trainer', 'x': x, 'y': H(m) - 1 - r, 'facing': facing, 'sight': sight,
         'cap': kind_cols[0], 'shirt': kind_cols[1], 'hair': kind_cols[2], 'lines': lines, 'defeat': defeat, 'after': "That was fun!",
         'team': team, 'reward': lvl * 30, 'badge': -1, 'needBadges': 0, 'item': '', 'count': 0}
    m['npcs'].append(n); return n
FACE_D = {0: (0, 1), 1: (0, -1), 2: (1, 0), 3: (-1, 0)}     # facing -> (dx, drow)
TWIN_NAMES = [('Ada', 'Bo'), ('Kit', 'Kat'), ('Lea', 'Lou'), ('Mo', 'Max'), ('Pip', 'Pia')]
twins = 0
for (mid, (n1, n2)) in zip(['route2', 'route5', 'route7', 'route14', 'route16'], TWIN_NAMES):
    m = M.get(mid)
    if not m: continue
    if any(n.get('partner') for n in m['npcs']): continue
    cands = [n for n in m['npcs'] if n['kind'] == 'trainer' and n.get('team') and not n.get('format') and not n.get('setFlag') and not n['name'].startswith('Rival')]
    pool = wild_pool(m)
    for n in cands:
        x, r = n['x'], H(m) - 1 - n['y']
        fdx, fdr = FACE_D[n.get('facing', 0)]
        # the twin stands beside, looking the same way
        for sx, sr in ((x + fdr, r + fdx), (x - fdr, r - fdx)):
            if free(m, sx, sr) and not blocks(m, [(sx, sr)]):
                lvl = max(t['level'] for t in n['team'])
                cols = (n.get('cap', ''), n.get('shirt', '#F48FB1'), n.get('hair', '#5A3A22'))
                n['name'] = 'Twins ' + n1
                n['lines'] = ["We're twins! We battle together!"]
                n['defeat'] = "Aww, even together we lost!"
                n['team'] = [{'id': grown(rng.choice(pool), lvl), 'level': lvl} for _ in range(2)]
                b = make_trainer(m, 'Twins ' + n2, sx, sr, n.get('facing', 0), n.get('sight', 3), lvl, pool,
                                 ["Two against two! Ready?"], "We'll train harder... together!", cols)
                n['partner'] = b['id']; b['partner'] = n['id']
                n['format'] = b['format'] = 'double'
                twins += 1
                break
        else:
            continue
        break

# ---------------- two trainers whose lines of sight cross: walk into both and they team up ----------------
crossings = 0
PAIRS = {'route9': (('Hiker Rocco', ('#795548', '#8D6E63', '#3E2723')), ('Skier Lin', ('#29B6F6', '#E1F5FE', '#212121'))),
         'route12': (('Ace Trainer Vera', ('', '#1A237E', '#6D4C41')), ('Ace Trainer Joss', ('', '#B71C1C', '#212121'))),
         'route4': (('Swimmer Tia', ('', '#26C6DA', '#F9A825')), ('Fisher Ned', ('#FBC02D', '#4E342E', '#212121')))}
for mid, ((na, ca), (nb, cb)) in PAIRS.items():
    m = M.get(mid)
    if not m or any(n['name'] == na for n in m['npcs']): continue
    g = m['rows']; pool = wild_pool(m)
    lvl = max([t['level'] for n in m['npcs'] if n['kind'] == 'trainer' and n.get('team') for t in n['team']] or [20])
    R = reach(m)
    spots = sorted(p for p in R if g[p[1]][p[0]] == '=')
    rng.shuffle(spots)
    for (tx, tr) in spots:
        # A to the west looking east, B to the south looking north, both 3 tiles from the crossing
        ax, ar, bx, br = tx - 3, tr, tx, tr + 3
        line_a = [(tx - 2, tr), (tx - 1, tr)]; line_b = [(tx, tr + 2), (tx, tr + 1)]
        if not all(free(m, x, r) or (x, r) in R and g[r][x] in '.,=' for x, r in line_a + line_b): continue
        if not (free(m, ax, ar) and free(m, bx, br)): continue
        if blocks(m, [(ax, ar), (bx, br)]): continue
        make_trainer(m, na, ax, ar, 2, 3, lvl, pool, ["Hey! You walked right into my view!"], "Nice moves!", ca)
        make_trainer(m, nb, bx, br, 1, 3, lvl, pool, ["Me too! Let's take you on together!"], "You're tough!", cb)
        crossings += 1
        break
print('twins', twins, 'crossings', crossings)
json.dump(d, open(MAPS, 'w'), indent=0)
print('formats', count)
