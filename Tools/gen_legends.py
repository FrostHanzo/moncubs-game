"""The rival and the legendary MonCubs, like the Gen 3-5 games. Run LAST (after gen_marts.py), then sync_web_data.py.

- Rival Rook: your neighbour, who picks the first partner strong against yours. Battles on Route 1, in Coralport,
  in Sparkton, on Route 12 before the League, and again in Pebble Town after you become Champion.
  His starter is written as 9000/9001/9002 (first/second/final form); the game swaps in the right family.
- The legendaries, each with its own place, condition and an inscription beside it (time: "day" 6-19 / "night" 19-6):
  Stormcrown (sky, Route 8, by day), Terragon (earth, deep in Ember Cavern), Abyssora (sea: roams while you surf,
  handled in the game code), Glaciel (Route 9, at night), Verdantus (Whisperwood glade on Route 1),
  Solarmane (sunrise shrine on Route 12, by day, after Nocturnis) and Lumivale (Mirror Lake at night, after the League).
- Legend Hunter Iris in the Stonereach Museum passes on the rumours.
"""
import json, os
from collections import deque
HERE = os.path.dirname(os.path.abspath(__file__))
MAPS = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources', 'maps.json')
WALK = set('.,;:"=SBFHmGoEJDux%^_')
STAND = set('.%,o')         # tiles a person may stand on (o: indoor floor)
d = json.load(open(MAPS))
M = {m['id']: m for m in d['maps']}
next_id = [max(n['id'] for m in d['maps'] for n in m['npcs']) + 1]
if next_id[0] < 9500: next_id[0] = 9500

# remove anything this script made before, so it can be rerun
for m in d['maps']:
    m['npcs'] = [n for n in m['npcs'] if not (9500 <= n['id'] < 9900)]
    m['signs'] = [s for s in m['signs'] if not s.get('legend')]

def grid(m):
    return [list(r) for r in m['rows']]
def H(m): return len(m['rows'])
def W(m): return len(m['rows'][0])
def occupied(m):
    return {(n['x'], H(m) - 1 - n['y']) for n in m['npcs']} | {(s['x'], H(m) - 1 - s['y']) for s in m['signs']}
def warps_rc(m):
    return [(w['x'], H(m) - 1 - w['y']) for w in m['warps']]
def bfs(m, block=frozenset()):
    g = m['rows']; occ = occupied(m) | set(block)
    starts = [p for p in warps_rc(m)]
    dist = {p: 0 for p in starts}; q = deque(starts)
    while q:
        x, r = q.popleft()
        for dx, dr in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, nr = x + dx, r + dr
            if 0 <= nx < W(m) and 0 <= nr < H(m) and (nx, nr) not in dist and g[nr][nx] in WALK and (nx, nr) not in occ:
                dist[(nx, nr)] = dist[(x, r)] + 1; q.append((nx, nr))
    return dist
def still_ok(m, block):
    """everything reachable before (warps, people's neighbours) is still reachable with these tiles blocked"""
    before = bfs(m); after = bfs(m, block)
    need = set(warps_rc(m))
    for n in m['npcs']:
        x, r = n['x'], H(m) - 1 - n['y']
        nb = [(x + dx, r + dr) for dx, dr in ((1, 0), (-1, 0), (0, 1), (0, -1))]
        if any(p in before for p in nb):
            if not any(p in after for p in nb if p not in block): return False
    return all(p in after for p in need if p in before)
def candidates(m, score, avoid_warps=3):
    dist = bfs(m); g = m['rows']; occ = occupied(m); ws = warps_rc(m)
    out = []
    for (x, r), dd in dist.items():
        if g[r][x] not in STAND or (x, r) in occ: continue
        if any(abs(x - wx) + abs(r - wr) < avoid_warps for wx, wr in ws): continue
        open_n = sum(1 for dx, dr in ((1, 0), (-1, 0), (0, 1), (0, -1)) if 0 <= x + dx < W(m) and 0 <= r + dr < H(m) and g[r + dr][x + dx] in WALK)
        if open_n < 3: continue
        out.append((score(x, r, dd), x, r))
    out.sort(reverse=True)
    return out
def person(name, kind, x, r, m, **kw):
    n = {'id': next_id[0], 'name': name, 'kind': kind, 'x': x, 'y': H(m) - 1 - r, 'facing': kw.get('facing', 0), 'sight': kw.get('sight', 0),
         'cap': kw.get('cap', ''), 'shirt': kw.get('shirt', '#90A4AE'), 'hair': kw.get('hair', '#5D4037'), 'lines': kw.get('lines', []),
         'defeat': kw.get('defeat', ''), 'after': kw.get('after', ''), 'team': kw.get('team', []), 'reward': kw.get('reward', 0),
         'badge': -1, 'needBadges': 0, 'item': kw.get('item', ''), 'count': 0, 'needFlag': kw.get('needFlag', ''), 'hideFlag': kw.get('hideFlag', ''),
         'setFlag': kw.get('setFlag', ''), 'showBadges': kw.get('showBadges', 0), 'time': kw.get('time', '')}
    next_id[0] += 1
    m['npcs'].append(n)
    return n
def sign_beside(m, x, r, text):
    g = m['rows']
    for dx, dr in ((-2, 0), (2, 0), (0, 2), (-1, 1), (1, 1), (0, -2), (-2, 1), (2, 1)):
        sx, sr = x + dx, r + dr
        if 0 < sx < W(m) - 1 and 0 < sr < H(m) - 1 and g[sr][sx] in STAND and (sx, sr) not in occupied(m) and still_ok(m, {(sx, sr)}):
            m['signs'].append({'x': sx, 'y': H(m) - 1 - sr, 'text': text, 'legend': True})
            return True
    return False
def place(m, score, **kw):
    for _, x, r in candidates(m, score):
        if still_ok(m, {(x, r)}):
            return x, r
    raise SystemExit('nowhere to place in ' + m['id'])

# ---------------------------------------------------------------- rival Rook
ROOK = dict(cap='#2E7D32', shirt='#FB8C00', hair='#3E2723')
DIRS = {0: (0, 1), 1: (0, -1), 2: (1, 0), 3: (-1, 0)}   # facing -> step in rows (top-down)
OPPOSITE = {0: 1, 1: 0, 2: 3, 3: 2}
def arrival(mid, from_id):
    """where you appear in mid when you come from from_id, and which way you're walking"""
    m = M[mid]
    for w in M[from_id]['warps']:
        if w['to'] == mid:
            return w['tx'], H(m) - 1 - w['ty'], w['face']
    raise SystemExit('no way from %s to %s' % (from_id, mid))
def rival(mid, from_id, step, **kw):
    """Rook stands a few steps ahead of where you arrive, looking back at you, so he spots you as you come in"""
    m = M[mid]
    ax, ar, face = arrival(mid, from_id)
    dx, dr = DIRS[face]
    g = m['rows']
    for k in range(step, step + 6):
        x, r = ax + dx * k, ar + dr * k
        if 0 <= x < W(m) and 0 <= r < H(m) and g[r][x] in STAND | set('=') and (x, r) not in occupied(m):
            clear = all(g[ar + dr * j][ax + dx * j] in WALK for j in range(1, k))
            if clear:
                return person('Rival Rook', 'trainer', x, r, m, facing=OPPOSITE[face], sight=k, **ROOK, **kw)
    raise SystemExit('no spot for the rival in ' + mid)

rival('route1', 'pebble', 4, needFlag='', hideFlag='rival1_done', setFlag='rival1_done',
      lines=["Hey, wait up! It's me, Rook, from next door!", "Dr. Hazel gave me a MonCub too. And I picked the one that's strong against yours. Ha!",
             "First battle of our journey. Let's go!"],
      defeat="Aww, you got lucky! Next time I'll be ready.", reward=300, team=[{'id': 9000, 'level': 5}])
rival('town3', 'route4', 3, needFlag='rival1_done', hideFlag='rival2_done', setFlag='rival2_done', showBadges=1,
      lines=["There you are! I already caught a bunch of MonCubs on Route 4.", "Let's see whose team got stronger!"],
      defeat="Whoa... you really are good. I'm going to train like crazy.", reward=900,
      team=[{'id': 5, 'level': 13}, {'id': 4, 'level': 13}, {'id': 9000, 'level': 15}])
rival('town5', 'route6', 3, needFlag='rival2_done', hideFlag='rival3_done', setFlag='rival3_done', showBadges=3,
      lines=["Did you hear? Team Eventide is up to something at the Broadcast Tower.", "Before we go stop them, one battle. To warm up!"],
      defeat="Okay, okay! You win. Let's go show Eventide what we've got.", reward=2000,
      team=[{'id': 17, 'level': 22}, {'id': 14, 'level': 22}, {'id': 15, 'level': 23}, {'id': 9001, 'level': 25}])
rival('route12', 'town11', 4, needFlag='rival3_done', hideFlag='rival4_done', setFlag='rival4_done', showBadges=8,
      lines=["So you made it here too. The MonCub League is right past here.", "Ever since Route 1, I've wanted to beat you once. Just once!",
             "This is it. Give me everything you've got!"],
      defeat="...Ha. I can't even be mad. Go on, Champion-to-be. Win it for both of us.", reward=5000,
      team=[{'id': 17, 'level': 44}, {'id': 14, 'level': 45}, {'id': 16, 'level': 45}, {'id': 18, 'level': 45}, {'id': 19, 'level': 46}, {'id': 9002, 'level': 48}])
# after the League: Rook waits by the Lab for a rematch
m = M['pebble']; x, r = place(m, lambda x, r, dd: -abs(x - 6) - abs(r - 9))
person('Rival Rook', 'trainer', x, r, m, facing=0, needFlag='champion', hideFlag='rival5_done', setFlag='rival5_done', **ROOK,
       lines=["Champion! You did it! Everybody in Pebble Town is talking about you.", "But I've been training the whole time. Rematch?"],
       defeat="Still the Champion. One day, though... one day!", reward=8000,
       team=[{'id': 17, 'level': 58}, {'id': 14, 'level': 58}, {'id': 16, 'level': 59}, {'id': 18, 'level': 59}, {'id': 19, 'level': 60}, {'id': 9002, 'level': 62}])

# ---------------------------------------------------------------- legendaries
def far_from_warps(x, r, dd): return dd
def legend(mid, species, level, flag, lines, inscription, score=far_from_warps, **kw):
    m = M[mid]
    x, r = place(m, score)
    person(SPECIES[species], 'legend', x, r, m, team=[{'id': species, 'level': level}], setFlag=flag, hideFlag=flag, lines=lines, **kw)
    sign_beside(m, x, r, inscription)
SPECIES = {s['id']: s['name'] for s in json.load(open(os.path.join(HERE, '..', 'Assets', 'Game', 'Resources', 'moncubs.json')))['species']}
def top_of(m):  return lambda x, r, dd: -r * 3 + dd * 0.2
def trees_around(m):
    g = m['rows']
    return lambda x, r, dd: sum(1 for ddx in range(-3, 4) for ddr in range(-3, 4) if 0 <= x + ddx < W(m) and 0 <= r + ddr < H(m) and g[r + ddr][x + ddx] == 'T') + dd * 0.05
def by_water(m):
    g = m['rows']
    return lambda x, r, dd: sum(1 for ddx in (-1, 0, 1) for ddr in (-1, 0, 1) if 0 <= x + ddx < W(m) and 0 <= r + ddr < H(m) and g[r + ddr][x + ddx] == '~') * 5 + dd * 0.1

legend('route8', 307, 45, 'stormcrown_done', ["The sky darkens. Thunder rolls across the peak...", "Stormcrown descends from the clouds!"],
       "ANCIENT STONE: \"The crown of storms rests on the highest peak while the sun is up.\"", score=top_of(M['route8']),
       time='day', needFlag='tower_done', showBadges=5)
legend('cave_ember', 309, 50, 'terragon_done', ["The cavern floor trembles. Rocks clatter down from above...", "Terragon rises from the earth!"],
       "ANCIENT STONE: \"Deepest of all, where the fire sleeps, the earth keeps its guardian.\"", showBadges=7)
legend('route9', 308, 45, 'glaciel_done', ["The air turns bitterly cold. Snowflakes freeze in mid-air...", "Glaciel appears under the night sky!"],
       "ANCIENT STONE: \"When the stars come out over the snow, the frozen one wanders here.\"", time='night', needFlag='frost_done')
legend('route1', 306, 50, 'verdantus_done', ["The leaves rustle, though there's no wind. Flowers bloom all around...", "Verdantus steps out of the forest!"],
       "MOSSY STONE: \"The spirit of Whisperwood shows itself only to a trainer who has earned eight badges.\"",
       score=trees_around(M['route1']), showBadges=8)
legend('route12', 304, 60, 'solarmane_done', ["A golden light spills over the mountains, warm as morning...", "Solarmane, who brought back the day, appears!"],
       "SUNRISE SHRINE: \"When the night has been calmed, the sun's own MonCub returns to greet the day.\"",
       time='day', needFlag='spire_done')
legend('lake_mirror', 310, 60, 'lumivale_done', ["The lake begins to glow a deep violet. A shape rises from the reflection...", "Lumivale, the Amethyst MonCub, appears!"],
       "LAKESIDE STONE: \"On clear nights the lake shines like amethyst, and the one who dreams beneath it wakes for the Champion.\"",
       score=by_water(M['lake_mirror']), time='night', needFlag='champion')

# ---------------------------------------------------------------- Legend Hunter Iris (Stonereach Museum)
m = M['museum_town7']; x, r = place(m, lambda x, r, dd: -abs(x - 11) - abs(r - 7))
person('Legend Hunter Iris', 'talker', x, r, m, facing=2, cap='#6A1B9A', shirt='#4527A0', hair='#212121',
       lines=["I travel the region chasing legends. Want to hear the rumours?",
              "The three guardians of the exhibit are real! Stormcrown rests on Route 8's highest peak, but only by day.",
              "Terragon sleeps in the deepest part of Ember Cavern. They say only strong trainers, with seven badges, can reach it.",
              "And the sea guardian, Abyssora, never stays still. After the League, look for it while you're surfing. It runs fast!",
              "On Route 9, people swear they've seen an icy MonCub, Glaciel, but only at night.",
              "The forest spirit Verdantus hides in Whisperwood on Route 1, deep among the trees.",
              "Once Nocturnis is calmed, Solarmane might return to the sunrise shrine on Route 12.",
              "And the Amethyst MonCub, Lumivale... they say it dreams beneath Mirror Lake and wakes at night for the Champion."])

json.dump(d, open(MAPS, 'w'), indent=0)
print('placed the rival, 6 legendaries (+ roaming Abyssora) and Legend Hunter Iris')
