"""
gen_levels.py - sets the level curve for wild MonCubs and route trainers, the way the
Pokemon games ramp up from route to route between Gyms.

Run it LAST (after gen_story.py). It only changes levels in maps.json (and swaps an
evolved MonCub for its earlier form if its new level is too low to have evolved).
Running it again gives the same result.

The curve (wild levels; route trainers sit about 1 level above the wild ones):

  Route 1   2-7   (meadow 2-4, lake reeds 3-5, forest 3-6, highlands 5-7)  trainers 3-8
  Route 2   4-7      -> Gym 1 Willowmere: Leader 12-14
  Route 3   7-11
  Route 4   10-14    -> Gym 2 Coralport: Leader 16-18
  Route 5   13-17    -> Gym 3 Emberfall: Leader 20-22 (Eventide Hideout 20-25)
  Route 6   17-21    -> Gym 4 Sparkton: Leader 24-27 (Broadcast Tower 26-31)
  Route 7   21-25
  Route 8   24-28    -> Gym 5 Stonereach: Leader 29-32
  Route 9   28-32    -> Gym 6 Frostpeak: Leader 34-37
  Route 10  32-36    -> Gym 7 Mistvale: Leader 39-42
  Route 11  36-40    -> Gym 8 Drakespire: Leader 44-48 (Umbral Spire 42-50)
  Route 12  42-48    (the road to the League)  -> MonCub League 50-56

Water: the Fishing Rod follows the route's level. The Better Rod and the Surfboard
(both from Coralport) and the Expert Rod (Harborlight) catch stronger MonCubs, like the
Good Rod, Surf and Super Rod do in the old games, so early lakes are worth revisiting.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources')

ROUTE_LV = {
    'route2': (4, 7), 'route3': (7, 11), 'route4': (10, 14), 'route5': (13, 17), 'route6': (17, 21),
    'route7': (21, 25), 'route8': (24, 28), 'route9': (28, 32), 'route10': (32, 36), 'route11': (36, 40),
    'route12': (42, 48),
}
ROUTE1_ZONES = {',': (2, 4), '"': (3, 5), ';': (3, 6), ':': (5, 7)}
ROUTE1_TRAINERS = (3, 8)
# towns fish like the route that leads into them
TOWN_WATER = {'pebble': 'route1', 'town1': 'route2', 'town2': 'route3', 'town3': 'route4', 'town4': 'route5',
              'town5': 'route6', 'town6': 'route7', 'town7': 'route8', 'town8': 'route9', 'town9': 'route10',
              'town10': 'route11', 'town11': 'route12'}


def water_levels(lo, hi):
    return {
        'rod1': (max(2, lo - 2), lo + 1),
        'rod2': (max(lo, 13), max(hi, 17)),          # Better Rod: from Coralport (around Lv 16)
        'surf': (max(lo + 1, 15), max(hi + 2, 20)),   # Surfboard: from Coralport
        'rod3': (max(hi, 25), max(hi + 5, 30)),        # Expert Rod: from Harborlight (around Lv 27)
    }


def main():
    maps_path = os.path.join(RES, 'maps.json')
    data = json.load(open(maps_path))
    mons = json.load(open(os.path.join(RES, 'moncubs.json')))['species']
    prevo = {}
    for s in mons:
        if s['evolvesTo'] >= 0: prevo[s['evolvesTo']] = s

    def fit_species(sid, lv):
        # an evolved MonCub below the level it evolves at goes back to its earlier form
        while sid in prevo and lv < prevo[sid]['evolveLevel']:
            sid = prevo[sid]['id']
        return sid

    maps = {m['id']: m for m in data['maps']}
    report = []

    def lv_of(mid):
        return (2, 7) if mid == 'route1' else ROUTE_LV[mid]

    for m in data['maps']:
        mid = m['id']
        zones = m.get('grass') or []
        # ---- grass ----
        for z in zones:
            if z['method'] != 'grass': continue
            if mid == 'route1' and z['tile'] in ROUTE1_ZONES: z['min'], z['max'] = ROUTE1_ZONES[z['tile']]
            elif mid in ROUTE_LV: z['min'], z['max'] = ROUTE_LV[mid]
        # ---- water ----
        src = mid if mid in ROUTE_LV or mid == 'route1' else TOWN_WATER.get(mid)
        if src:
            lo, hi = lv_of(src)
            wl = water_levels(lo, hi)
            for z in zones:
                if z['method'] in wl: z['min'], z['max'] = wl[z['method']]
        # ---- route trainers ----
        if mid == 'route1' or mid in ROUTE_LV:
            tlo, thi = ROUTE1_TRAINERS if mid == 'route1' else (ROUTE_LV[mid][0] + 1, ROUTE_LV[mid][1] + 1)
            trainers = [n for n in (m.get('npcs') or []) if n.get('team') and n['kind'] == 'trainer']
            levels = [t['level'] for n in trainers for t in n['team']]
            if levels:
                a, b = min(levels), max(levels)
                for n in trainers:
                    for t in n['team']:
                        new = (tlo + thi) // 2 if a == b else round(tlo + (t['level'] - a) * (thi - tlo) / (b - a))
                        t['level'] = int(new)
                        t['id'] = fit_species(t['id'], t['level'])
        g = [(z['tile'] if z['method'] == 'grass' else z['method'], z['min'], z['max']) for z in zones]
        tr = sorted({t['level'] for n in (m.get('npcs') or []) if n.get('team') for t in n['team']})
        if g or tr: report.append((mid, g, (tr[0], tr[-1]) if tr else None))

    with open(maps_path, 'w') as f:
        json.dump(data, f, indent=0)
    for mid, g, tr in report:
        print(f"{mid:18s} wild {g}   trainers {tr}")


if __name__ == '__main__':
    main()
