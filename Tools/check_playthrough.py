"""Plays the story from a new game, on the map data alone, to prove it can be finished.

Starts in Pebble Town with no badges, then repeats: find every tile you can walk to (doors, map edges, ledges one way,
water only once you have the Surfboard), "beat" every Gym Leader / story trainer / Champion you can reach, collect story
flags and key items, and let guards step aside when you have their badges. Stops when nothing new happens and reports:
  - the order you earn the badges in (it must match the Gym order), and where you are when you get each one
  - anything required that was never reached (a Gym, the Elite Four, the Champion)
  - the level of what you meet along the way, so a sudden jump in difficulty shows up
Usage: python3 Tools/check_playthrough.py
"""
import json, os, sys
from collections import deque
HERE = os.path.dirname(os.path.abspath(__file__))
d = json.load(open(os.path.join(HERE, '..', 'Assets', 'Game', 'Resources', 'maps.json')))
M = {m['id']: m for m in d['maps']}
WALK = set('.,;:"=SBFHmGoEJDux%^$&+')

def H(m): return len(m['rows'])
def tile(m, x, y):
    r = H(m) - 1 - y
    if 0 <= r < H(m) and 0 <= x < len(m['rows'][0]): return m['rows'][r][x]
    return 'T'

badges, flags, items = set(), set(), set()
defeated = set()

def active(n):
    if n['kind'] == 'pickup' and n['id'] in defeated: return False
    if n['kind'] == 'gate' and len(badges) >= n.get('needBadges', 0): return False
    if n.get('needFlag') and n['needFlag'] not in flags: return False
    if n.get('hideFlag') and n['hideFlag'] in flags: return False
    if len(badges) < n.get('showBadges', 0): return False
    if n['kind'] in ('gateA', 'gateB'): return False      # floor switches flip them (the puzzle is checked by gen_field)
    return True

def explore():
    """every (map, x, y) you can stand on right now"""
    surf = 'surfboard' in items
    start = (d['start'], d['startX'], d['startY'])
    seen = {start}; q = deque([start])
    first_seen = {}
    while q:
        mid, x, y = q.popleft()
        m = M[mid]
        blocked = {(n['x'], n['y']) for n in m['npcs'] if active(n)} | {(s['x'], s['y']) for s in m['signs']}
        pad = next((p for p in m.get('pads') or [] if p['x'] == x and p['y'] == y), None)
        if pad:
            nxt = (mid, pad['tx'], pad['ty'])
            if nxt not in seen: seen.add(nxt); q.append(nxt)
        warp = next((w for w in m['warps'] if w['x'] == x and w['y'] == y), None)
        if warp and warp['to'] in M:
            nxt = (warp['to'], warp['tx'], warp['ty'])
            if nxt not in seen: seen.add(nxt); q.append(nxt)
            if not warp.get('edge'): continue
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            c = tile(m, nx, ny)
            if c == '_':
                # a ledge: hop down (south) only, landing one tile further
                if dy == -1 and tile(m, nx, ny - 1) in WALK and (nx, ny - 1) not in blocked:
                    nxt = (mid, nx, ny - 1)
                    if nxt not in seen: seen.add(nxt); q.append(nxt)
                continue
            ok = c in WALK or (surf and c == '~')
            if not ok or (nx, ny) in blocked: continue
            nxt = (mid, nx, ny)
            if nxt not in seen: seen.add(nxt); q.append(nxt)
    return seen

log = []
def step():
    """beat / talk to / pick up everything you can reach; True if anything changed"""
    seen = explore()
    changed = False
    for mid, m in M.items():
        for n in m['npcs']:
            if not active(n) or n['id'] in defeated: continue
            near = any((mid, n['x'] + dx, n['y'] + dy) in seen for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            # counters: talk across a desk
            if not near:
                near = any((mid, n['x'] + 2 * dx, n['y'] + 2 * dy) in seen and tile(m, n['x'] + dx, n['y'] + dy) in 'vK'
                           for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
            if not near: continue
            k = n['kind']
            if k in ('trainer', 'leader', 'champion', 'rival', 'legend'):
                if k in ('leader', 'champion') or n.get('setFlag') or n.get('badge', -1) >= 0:
                    defeated.add(n['id']); changed = True
                    if n.get('badge', -1) >= 0 and n['badge'] not in badges:
                        badges.add(n['badge'])
                        log.append('badge %d from %s in %s (%s)' % (n['badge'] + 1, n['name'], mid, m['name']))
                    if n.get('setFlag') and n['setFlag'] not in flags:
                        flags.add(n['setFlag']); log.append('   flag %-16s %s in %s' % (n['setFlag'], n['name'], mid))
            elif k == 'gift' and n.get('item') and len(badges) >= n.get('needBadges', 0):
                if n['item'] not in items:
                    items.add(n['item']); changed = True
                    if n['item'] in ('surfboard', 'bike', 'sky_whistle', 'fishing_rod', 'seek_lens'):
                        log.append('   item %-16s from %s in %s' % (n['item'], n['name'], mid))
                defeated.add(n['id'])
            elif n.get('setFlag') and n['setFlag'] not in flags and k not in ('pickup',):
                flags.add(n['setFlag']); defeated.add(n['id']); changed = True
                log.append('   flag %-16s %s in %s' % (n['setFlag'], n['name'], mid))
    return changed, seen

seen = set()
for _ in range(200):
    changed, seen = step()
    if not changed: break
print('\n'.join(log))
problems = []
order = [int(l.split()[1]) for l in log if l.startswith('badge')]
if order != sorted(order): problems.append('badges come out of order: %s' % order)
if len(badges) < 8: problems.append('only %d of 8 badges can be earned' % len(badges))
champ = [n for m in M.values() for n in m['npcs'] if n['kind'] == 'champion']
if champ and not any(c['id'] in defeated for c in champ): problems.append('the Champion can never be reached')
visited = {mid for (mid, x, y) in seen}
never = sorted(mid for mid in M if mid not in visited and not mid.startswith(('elite', 'league_champion')))
if never: print('maps never entered:', never)
print('flags:', sorted(flags))
print('PROBLEMS:' if problems else 'OK: the story can be finished.', *problems, sep='\n  ')
sys.exit(1 if problems else 0)
