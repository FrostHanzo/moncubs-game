"""Gives every MonCub a unique design (the "design" field in moncubs.json), drawn by SpriteFactory.Design (.js and .cs).
Run after gen_dexorder.py, then sync_web_data.py.

Every evolution FAMILY gets its own body plan, chosen from its types:
  - 18 body plans (fox, lizard, biped, ball, perch, flyer, serpent, fish, insect, jelly, golem, bulb, slime, crab, shell,
    bat, hopper, ghost), kept balanced so no plan is overused
  - each family differs from every other family with the same body plan in at least 3 of: head, crown, back piece,
    tail and pattern, so no two families look alike
Within a family the design carries on and grows: later stages are bigger, get upgraded horns or ears, a back piece
on the final form, sharper eyes and fangs. Colours stay as they were.
"""
import json, os, random, hashlib
HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources')
mon = json.load(open(os.path.join(RES, 'moncubs.json')))
S = mon['species']; SP = {s['id']: s for s in S}

ARCH = {
    'Fire': ['fox', 'lizard', 'biped', 'hopper', 'bat'], 'Water': ['fish', 'serpent', 'jelly', 'crab', 'shell', 'slime'],
    'Grass': ['bulb', 'lizard', 'fox', 'hopper', 'shell'], 'Electric': ['fox', 'insect', 'ball', 'hopper', 'flyer'],
    'Ice': ['fox', 'golem', 'perch', 'slime', 'crab'], 'Fighting': ['biped', 'hopper', 'golem'],
    'Poison': ['slime', 'serpent', 'insect', 'jelly', 'lizard'], 'Ground': ['lizard', 'golem', 'fox', 'shell', 'crab'],
    'Flying': ['perch', 'flyer', 'bat'], 'Psychic': ['biped', 'ghost', 'ball', 'jelly', 'hopper'],
    'Bug': ['insect', 'crab', 'shell', 'flyer'], 'Rock': ['golem', 'shell', 'crab', 'lizard', 'ball'],
    'Ghost': ['ghost', 'jelly', 'bat', 'slime'], 'Dragon': ['serpent', 'lizard', 'flyer', 'biped'],
    'Dark': ['fox', 'bat', 'biped', 'perch', 'ghost'], 'Steel': ['golem', 'crab', 'insect', 'biped'],
    'Fairy': ['hopper', 'ball', 'perch', 'ghost', 'bulb'], 'Normal': ['fox', 'hopper', 'ball', 'perch', 'biped', 'slime'],
}
CROWN = {
    'Fire': ['flame', 'ears_pointy', 'horns_small', 'crest'], 'Water': ['fin', 'crest', 'ears_round', 'horn_one'],
    'Grass': ['sprout', 'ears_long', 'tuft', 'horns_small'], 'Electric': ['bolt', 'ears_pointy', 'antennae', 'spikes'],
    'Ice': ['crystal', 'spikes', 'ears_round', 'horn_one'], 'Fighting': ['tuft', 'horns_small', 'crest', 'spikes'],
    'Poison': ['antennae', 'spikes', 'tuft', 'horn_one'], 'Ground': ['horns_big', 'horns_small', 'ears_round', 'spikes'],
    'Flying': ['crest', 'tuft', ''], 'Psychic': ['halo', 'ears_long', 'crystal', 'antennae'], 'Bug': ['antennae', 'horn_one', 'horns_small'],
    'Rock': ['horns_big', 'spikes', 'crystal', 'horn_one'], 'Ghost': ['halo', 'tuft', 'ears_big', ''],
    'Dragon': ['horns_big', 'crest', 'spikes', 'horn_one'], 'Dark': ['ears_pointy', 'ears_big', 'horns_small', 'tuft'],
    'Steel': ['horn_one', 'spikes', 'antennae', 'crest'], 'Fairy': ['ears_long', 'halo', 'sprout', 'ears_round'],
    'Normal': ['ears_round', 'ears_pointy', 'ears_long', 'tuft', ''],
}
BACK = {
    'Fire': ['flames', 'spikes', ''], 'Water': ['fins', 'shell', ''], 'Grass': ['leaves', '', 'shell'], 'Electric': ['spikes', '', 'bug'],
    'Ice': ['crystal', 'spikes', ''], 'Fighting': ['', 'plates'], 'Poison': ['spikes', 'bug', ''], 'Ground': ['plates', 'shell', 'spikes'],
    'Flying': ['feather', 'spread'], 'Psychic': ['cloud', '', 'bug'], 'Bug': ['bug', 'shell', ''], 'Rock': ['crystal', 'plates', 'shell'],
    'Ghost': ['', 'cloud', 'bat'], 'Dragon': ['spread', 'plates', 'spikes'], 'Dark': ['bat', 'spikes', ''], 'Steel': ['plates', 'spikes', 'shell'],
    'Fairy': ['cloud', 'bug', ''], 'Normal': ['', 'cloud'],
}
TAIL = {'Fire': [3, 2], 'Water': [5, 1], 'Grass': [4, 2], 'Electric': [7, 1], 'Ice': [9, 1], 'Fighting': [6, 0], 'Poison': [9, 8],
        'Ground': [6, 9], 'Flying': [2, 5], 'Psychic': [1, 2], 'Bug': [9, 8], 'Rock': [6, 0], 'Ghost': [1, 0], 'Dragon': [8, 6],
        'Dark': [8, 1], 'Steel': [6, 9], 'Fairy': [2, 1], 'Normal': [1, 2, 0]}
VARIANTS = {'shell', 'insect', 'jelly', 'golem', 'ball', 'serpent', 'ghost', 'lizard', 'biped', 'perch', 'slime', 'bulb', 'bat', 'fox', 'crab', 'hopper'}
for t in ARCH: ARCH[t] = ARCH[t] + [a + '/1' for a in ARCH[t] if a in VARIANTS]
PATS = ['none', 'belly', 'spots', 'stripes', 'bands', 'split', 'chevrons', 'rings', 'socks']
NO_TAIL = {'ball', 'jelly', 'slime', 'ghost', 'flyer', 'bulb', 'crab'}
WINGED = {'perch', 'flyer', 'bat'}
# the first eight MonCubs keep the spirit of their hand-made looks
FIXED = {0: dict(arch='fox', crown='ears_pointy', tail=3, back='', head=3, pat='belly'),            # Cindercub
         1: dict(arch='slime', crown='fin', tail=0, back='', head=0, pat='belly'),                  # Driplet
         2: dict(arch='bulb', crown='sprout', tail=0, back='', head=0, pat='spots'),               # Thornling
         3: dict(arch='insect', crown='antennae', tail=7, back='bug', head=0, pat='stripes'),       # Sparkbeetle
         4: dict(arch='golem', crown='spikes', tail=0, back='', head=4, pat='spots'),               # Pebblit
         5: dict(arch='hopper', crown='ears_long', tail=2, back='', head=0, pat='belly'),           # Puffbun
         6: dict(arch='shell', crown='antennae', tail=0, back='', head=0, pat='none'),              # Mossnail
         7: dict(arch='fish', crown='fin', tail=5, back='fins', head=0, pat='bands')}               # Ripplefin

prev = {s['evolvesTo']: s['id'] for s in S if s['evolvesTo'] >= 0}
def root(i):
    while i in prev: i = prev[i]
    return i
def family(r):
    out = [r]
    while SP[out[-1]]['evolvesTo'] >= 0: out.append(SP[out[-1]]['evolvesTo'])
    return out
fams = [family(r) for r in sorted({root(s['id']) for s in S}, key=lambda r: SP[r]['dexNo'])]

use = {a: 0 for a in sum(ARCH.values(), [])}
def plain(a): return a.split('/')[0]
taken = []   # (arch, head, crown, back, tail, pat) of every family so far
def differs(a, b): return sum(x != y for x, y in zip(a[1:], b[1:]))
def opts(table, types): return list(dict.fromkeys(sum((table.get(t, []) for t in types), [])))
for fam in fams:
    last = SP[fam[-1]]
    types = [last['type']] + ([last['type2']] if last.get('type2') else [])
    base_types = [SP[fam[0]]['type']] + ([SP[fam[0]]['type2']] if SP[fam[0]].get('type2') else [])
    rng = random.Random(int(hashlib.md5(last['name'].encode()).hexdigest()[:8], 16))
    legend = any(SP[x].get('legendary') for x in fam)
    if fam[0] in FIXED:
        f = FIXED[fam[0]]; sig = (f['arch'], f['head'], f['crown'], f['back'], f['tail'], f['pat'])
    else:
        archs = opts(ARCH, types); rng.shuffle(archs)
        archs.sort(key=lambda a: use[a])
        best = None
        for arch in archs:
            for _ in range(400):
                crowns = opts(CROWN, types) + ['', 'tuft', 'ears_round']
                pa = plain(arch)
                backs = (['', 'feather'] if pa in ('perch',) else [''] if pa in ('flyer', 'bat', 'shell') else opts(BACK, types) + [''])
                tails = [0] if pa in NO_TAIL else opts(TAIL, types) + [0, 1]
                heads = [2, 3, 0, 1] if pa in ('fox', 'lizard') else [4, 0, 1] if pa == 'golem' else [0, 1, 2, 3, 4]
                sig = (arch, rng.choice(heads), rng.choice(crowns), rng.choice(backs), rng.choice(tails), rng.choice(PATS))
                score = min([differs(sig, t) for t in taken if t[0] == arch] or [9])
                if score >= 3: best = sig; break
                if not best or score > min([differs(best, t) for t in taken if t[0] == best[0]] or [9]): best = sig
            if best and min([differs(best, t) for t in taken if t[0] == best[0]] or [9]) >= 3: break
        sig = best
    use[sig[0]] = use.get(sig[0], 0) + 1
    taken.append(sig)
    arch, headk, crown, back, tail, pat = sig
    shell_kind = sum(1 for t in taken[:-1] if t[0] == arch) % 3
    eyes0 = rng.choice(['visor', 'big'] if 'Steel' in types or 'Electric' in types else ['dot', 'big'] if 'Bug' in types else ['big', 'normal', 'sleepy'] if 'Psychic' in types or 'Normal' in types else ['big', 'normal'])
    n = len(fam)
    stages = [3] if n == 1 else [1, 3] if n == 2 else [1, 2, 3]
    for i, sid in enumerate(fam):
        st = 3 if legend else stages[i]
        cr = crown
        if st == 3 and cr == 'horns_small': cr = 'horns_big'
        if st == 3 and cr == 'ears_round' and plain(arch) not in ('ball',): cr = 'ears_pointy'
        if st == 3 and cr == '' and i > 0: cr = (CROWN.get(types[0]) or ['crest'])[0]
        bk = back
        if st == 3 and bk == '' and i > 0 and plain(arch) not in WINGED | {'shell', 'fish', 'jelly'}: bk = (BACK.get(types[-1]) or [''])[0]
        pt = pat if (pat != 'none' or st == 1) else 'belly'
        eyes = eyes0 if st == 1 else ('fierce' if eyes0 in ('normal', 'big') and st == 3 else eyes0)
        if legend: eyes = 'glow'
        mouth = 1 if (st == 3 and any(t in ('Dark', 'Dragon', 'Fire', 'Fighting', 'Poison') for t in types)) else 2 if eyes == 'big' and rng.random() < 0.3 else 0
        SP[sid]['design'] = {'arch': plain(arch), 'v': 1 if arch.endswith('/1') else 0, 'sk': shell_kind, 'head': headk, 'crown': cr, 'back': bk, 'tail': tail, 'pat': pt, 'eyes': eyes, 'mouth': mouth, 'stage': st, 'legend': legend}
# the eight legends: hand-drawn in SpriteFactory.Design (LEGEND_ART), with their own colours and MonDex entries
LEGEND_LOOK = {
    'Lumivale': ('#8F5BD6', '#E4E0F7', "A sky serpent of amethyst and moonlight. It circles high above the clouds, and its crystal horns are said to call the dawn."),
    'Nocturnis': ('#3B2A55', '#B04FD9', "The shadow of the Long Night. Legends say its black ring once swallowed the sun for a hundred days."),
    'Solarmane': ('#D9743A', '#FFD54F', "A lion of the sunrise. Its blazing mane is said to be the sun's first light, kept alive since the Long Night ended."),
    'Stormcrown': ('#F2D33A', '#3C3FB8', "A thunderbird that rides the storm front. Every beat of its jagged wings throws down a bolt of lightning."),
    'Glaciel': ('#7FD6E6', '#2F4FD8', "An ancient titan of ice and steel. The lights in its body have glowed, unblinking, since before the mountains rose."),
    'Terragon': ('#8C5A3C', '#E0B33A', "An armoured earth dragon. Molten rock runs through the seams of its plates, and it sleeps beneath Ember Cavern."),
    'Verdantus': ('#6FC24A', '#F7A8D0', "A forest stag whose antlers bloom in every season. Wherever it rests, a meadow grows overnight."),
    'Abyssora': ('#1D3E78', '#3FD3C8', "A leviathan of the midnight sea. The glowing lures on its chin lead lost sailors safely home."),
}
for sid, sp in SP.items():
    if sp['name'] in LEGEND_LOOK:
        sp['main'], sp['accent'], sp['blurb'] = LEGEND_LOOK[sp['name']]
json.dump(mon, open(os.path.join(RES, 'moncubs.json'), 'w'), indent=0)
worst = min(min([differs(a, b) for b in taken if b is not a and b[0] == a[0]] or [9]) for a in taken)
print('designs for', len(fams), 'families /', len(S), 'MonCubs; body plans used:', dict(sorted(use.items(), key=lambda x: -x[1])))
print('closest two families of the same body plan differ in', worst, 'features')
