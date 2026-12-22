"""The MonCub League, like Gen 3-5: the hall (League Ace Corvin), four Elite Four rooms, then Champion Aurora's room.
Each room's stairs are sealed (an invisible "seal" person) until you beat the one who guards it.
Run after gen_legends.py (it can be rerun), then sync_web_data.py.
"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources')
MAPS = os.path.join(RES, 'maps.json')
d = json.load(open(MAPS))
dex = json.load(open(os.path.join(RES, 'moncubs.json')))['species']
ROOM_IDS = ['elite1', 'elite2', 'elite3', 'elite4', 'league_champion']
# find Champion Aurora, wherever an earlier run left her, then rebuild the rooms from scratch
aurora = next(n for m in d['maps'] if m['id'] in ['league'] + ROOM_IDS for n in m['npcs'] if n['kind'] == 'champion')
d['maps'] = [m for m in d['maps'] if m['id'] not in ROOM_IDS]
M = {m['id']: m for m in d['maps']}
hall = M['league']
hall['npcs'] = [n for n in hall['npcs'] if n['kind'] != 'champion' and n['kind'] != 'seal']
corvin = next(n for n in hall['npcs'] if n['name'].startswith('League Ace'))
corvin['setFlag'] = 'corvin_done'

W, H = 15, 13
def room_rows():
    rows = ["wwwwwwwwwwwwwww", "wwwwwwwxwwwwwww"]
    for r in range(2, H - 1):
        rows.append("woookoooookooow" if r in (4, 8) else "wooooooooooooow")
    rows.append("wwwwwwwwwwwwwww")
    return rows
def y(r, h=H): return h - 1 - r
next_id = [9900]
def seal(m, h, flag, who):
    m['npcs'].append({'id': next_id[0], 'name': 'Sealed stairs', 'kind': 'seal', 'x': 7, 'y': y(2, h), 'facing': 0, 'sight': 0, 'cap': '', 'shirt': '#000000',
                      'hair': '#000000', 'lines': ["A strange force seals the stairs.", "Beat " + who + " to open the way!"], 'defeat': '', 'after': '', 'team': [],
                      'reward': 0, 'badge': -1, 'needBadges': 0, 'item': '', 'count': 0, 'needFlag': '', 'hideFlag': flag, 'setFlag': '', 'showBadges': 0, 'time': ''})
    next_id[0] += 1

def best_of(type_, n, avoid):
    pool = [s for s in dex if not s.get('legendary') and s.get('evolvesTo', -1) == -1 and (s['type'] == type_ or s.get('type2') == type_) and s['id'] not in avoid]
    pool.sort(key=lambda s: -(s['hp'] + s['atk'] + s['def'] + s['spd']))
    return [s['id'] for s in pool[:n]]
avoid = {t['id'] for t in aurora['team']} | {t['id'] for t in corvin['team']}
ELITE = [
    ('Elite Brigid', 'Fighting', 'gym_fire', ('', '#C62828', '#3E2723'), ["Welcome to the MonCub League. I am Brigid of the Elite Four.", "My MonCubs train until they can't stand, then they train some more. Ready?"],
     "Hmph! Your bond is stronger than my training.", [50, 50, 51, 52]),
    ('Elite Sable', 'Dark', 'gym_psychic', ('#212121', '#311B92', '#ECEFF1'), ["Sable of the Elite Four. The night has taught me patience.", "Let's see if your team can see in the dark."],
     "The dawn always comes, doesn't it...", [51, 51, 52, 53]),
    ('Elite Ferro', 'Steel', 'gym_electric', ('#607D8B', '#78909C', '#263238'), ["I am Ferro. My MonCubs are forged like iron.", "Nothing breaks them. Try your best!"],
     "Even iron bends... to a stronger will.", [52, 52, 53, 54]),
    ('Elite Wyvern', 'Dragon', 'gym_dragon', ('', '#4527A0', '#B71C1C'), ["I am Wyvern, last of the Elite Four. Dragons answer only to the worthy.", "Show me you deserve to face the Champion!"],
     "You are worthy. The Champion awaits beyond these stairs.", [53, 54, 54, 55, 56]),
]
rooms = ['league'] + ROOM_IDS
# the hall's stairs lead up to the first room, sealed until you beat Corvin
hall['rows'][1] = hall['rows'][1][:7] + 'x' + hall['rows'][1][8:]
HH = len(hall['rows'])
hall['warps'] = [w for w in hall['warps'] if w['to'] != 'elite1'] + [{'x': 7, 'y': y(1, HH), 'to': 'elite1', 'tx': 7, 'ty': y(H - 2), 'face': 1}]
seal(hall, HH, 'corvin_done', 'League Ace Corvin')

for i, (name, typ, theme, cols, lines, defeat, levels) in enumerate(ELITE):
    mid = ROOM_IDS[i]
    team_ids = best_of(typ, len(levels), avoid)
    avoid |= set(team_ids)
    flag = 'elite%d_done' % (i + 1)
    m = {'id': mid, 'name': 'MonCub League: ' + name.split()[1], 'theme': theme, 'kind': 'indoor', 'rows': room_rows(), 'grass': [], 'signs': [],
         'warps': [{'x': 7, 'y': y(1), 'to': ROOM_IDS[i + 1], 'tx': 7, 'ty': y(H - 2), 'face': 1}], 'npcs': []}
    m['npcs'].append({'id': 9910 + i, 'name': name, 'kind': 'leader', 'x': 7, 'y': y(5), 'facing': 0, 'sight': 0, 'cap': cols[0], 'shirt': cols[1], 'hair': cols[2],
                      'lines': lines, 'defeat': defeat, 'after': defeat, 'team': [{'id': t, 'level': l} for t, l in zip(team_ids, levels)], 'reward': 5000,
                      'badge': -1, 'needBadges': 0, 'item': '', 'count': 0, 'needFlag': '', 'hideFlag': '', 'setFlag': flag, 'showBadges': 0, 'time': ''})
    seal(m, H, flag, name)
    d['maps'].append(m)

# the Champion's room: no stairs, just Aurora (stronger than before: the final battle)
champ = {'id': 'league_champion', 'name': "MonCub League: Champion's Room", 'theme': 'gym_ice', 'kind': 'indoor', 'grass': [], 'signs': [], 'warps': [], 'npcs': []}
rows = room_rows(); rows[1] = "wwwwwwwwwwwwwww"; champ['rows'] = rows
aurora.update({'x': 7, 'y': y(4), 'facing': 0})
base = [56, 56, 57, 57, 58, 60]
aurora['team'] = [{'id': t['id'], 'level': base[k] if k < len(base) else 58} for k, t in enumerate(aurora['team'])]
aurora['lines'] = ["So you defeated the Elite Four. I've been waiting for you.", "I'm Aurora, the MonCub Champion. Let's make this a battle to remember!"]
champ['npcs'].append(aurora)
d['maps'].append(champ)

json.dump(d, open(MAPS, 'w'), indent=0)
print('built the hall, 4 Elite Four rooms and the Champion\'s room:', [(e[0], e[1]) for e in ELITE])
