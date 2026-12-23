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

json.dump(d, open(MAPS, 'w'), indent=0)
print('formats', count)
