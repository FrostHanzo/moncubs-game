import json, sys
sys.path.insert(0,'/home/claude/pokemon-remake/Tools')
from gen_overworld import Grid, reach, neighbors4, WALK
d=json.load(open('/home/claude/pokemon-remake/Assets/Game/Resources/maps.json'))
ids={m['id']:m for m in d['maps']}
bad=0
for m in d['maps']:
    for w in m['warps']:
        t=ids.get(w['to'])
        if not t: print('missing',m['id'],w['to']); bad+=1; continue
        tr=len(t['rows'])-1-w['ty']
        if not (0<=tr<len(t['rows']) and 0<=w['tx']<len(t['rows'][0])) or t['rows'][tr][w['tx']] not in WALK: print('bad target',m['id'],'->',w['to'],w['tx'],w['ty']); bad+=1
for m in d['maps']:
    H=len(m['rows']); G=Grid(len(m['rows'][0]),H); G.g=[list(r) for r in m['rows']]
    st=[(w['x'],H-1-w['y']) for w in m['warps'] if w.get('edge')] or [(w['x'],H-1-w['y']) for w in m['warps']]
    seen=reach(G,st[:1],surf=m['id'] in ('route15','route17')); seen_s=reach(G,st[:1],surf=True)
    for w in m['warps']:
        if (w['x'],H-1-w['y']) not in seen: print('unreachable warp',m['id'],w['to']); bad+=1
    if m['kind']!='outdoor': continue
    for n in m['npcs']:
        x,r=n['x'],H-1-n['y']; S=seen_s if n.get('surfOnly') else seen
        if (x,r) not in S and not any(p in S for p in neighbors4(x,r)): print('unreachable npc',m['id'],n['name'],x,r); bad+=1
# every map you can get to from Pebble Town (through warps, on foot + surf)
from collections import deque
q=deque(['pebble']); got={'pebble'}
while q:
    a=q.popleft()
    for w in ids[a]['warps']:
        if w['to'] not in got: got.add(w['to']); q.append(w['to'])
print('unreachable maps:', sorted(set(ids)-got))
print('problems:',bad,'maps:',len(d['maps']), 'mapVersion', d['mapVersion'])
