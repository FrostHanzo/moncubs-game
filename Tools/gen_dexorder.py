"""Gives every MonCub a regional MonDex number, the way the Pokédex is ordered.
Run after gen_multi.py (it reads where MonCubs live in maps.json), then sync_web_data.py.

- each evolution family stays together: the first stage, then what it evolves into, then the final form
- the three starters come first (Grass, Fire, Water, like the Pokédex), each with its evolutions
- the other families follow in the order you first meet them along the journey
  (grass first, then fishing and surfing on the same map, then trades, fossils and the Safari Zone)
- legends come last, in the order the story reaches them
The species "id" never changes (saves use it); only "dexNo" is added.
"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources')
mon = json.load(open(os.path.join(RES, 'moncubs.json')))
S = mon['species']; SP = {s['id']: s for s in S}
D = json.load(open(os.path.join(RES, 'maps.json'))); M = {m['id']: m for m in D['maps']}

JOURNEY = ['pebble', 'route1', 'route2', 'town1', 'route3', 'cave_glimmer', 'town2', 'route13', 'route4', 'town3', 'route5', 'town4',
           'route6', 'town5', 'route14', 'route7', 'lake_mirror', 'town6', 'route17', 'town13', 'route8', 'town7', 'route9', 'town8',
           'route10', 'town12', 'route18', 'route16', 'town9', 'safari', 'route15', 'route11', 'cave_ember', 'town10', 'route12', 'town11']
STEP = {m: i for i, m in enumerate(JOURNEY)}
METHOD = {'grass': 0, 'rod1': 1, 'surf': 2, 'rod2': 3, 'rod3': 4}

first = {}   # species -> (journey step, method rank)
def seen(sid, key):
    if sid not in first or key < first[sid]: first[sid] = key
for m in D['maps']:
    step = STEP.get(m['id'])
    if step is None: continue
    for g in m.get('grass') or []:
        for sid in g['species']: seen(sid, (step, METHOD.get(g['method'], 5)))
    for n in m['npcs']:
        if n['kind'] == 'trade' and n.get('team'): seen(n['team'][0]['id'], (step, 6))
for sid in (211, 214, 222, 220, 208, 217, 144, 157): seen(sid, (STEP['town7'], 7))   # fossils at the Stonereach Museum

prev = {s['evolvesTo']: s['id'] for s in S if s['evolvesTo'] >= 0}
def root(sid):
    while sid in prev: sid = prev[sid]
    return sid
def family(r):
    out = [r]
    while SP[out[-1]]['evolvesTo'] >= 0: out.append(SP[out[-1]]['evolvesTo'])
    return out

STARTERS = [2, 0, 1]   # Thornling, Cindercub, Driplet
LEGENDS = ['Stormcrown', 'Glaciel', 'Nocturnis', 'Terragon', 'Verdantus', 'Solarmane', 'Lumivale', 'Abyssora']
roots = sorted({root(s['id']) for s in S})
def key(r):
    fam = family(r)
    if r in STARTERS: return (0, STARTERS.index(r), 0)
    if any(SP[x].get('legendary') for x in fam):
        names = [SP[x]['name'] for x in fam]
        return (3, min(LEGENDS.index(n) if n in LEGENDS else 99 for n in names), r)
    met = min((first[x] for x in fam if x in first), default=(99, 9))
    return (1 if met[0] < 99 else 2, met, r)
order = []
for r in sorted(roots, key=key): order += family(r)
assert sorted(order) == sorted(s['id'] for s in S), 'every MonCub exactly once'
for n, sid in enumerate(order, 1): SP[sid]['dexNo'] = n
json.dump(mon, open(os.path.join(RES, 'moncubs.json'), 'w'), indent=0)
print('MonDex numbers set for', len(order), 'MonCubs. First 12:', [SP[i]['name'] for i in order[:12]])
print('Last 8:', [SP[i]['name'] for i in order[-8:]])
