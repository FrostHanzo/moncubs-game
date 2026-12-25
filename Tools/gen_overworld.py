"""Rebuilds the overworld in maps.json so it plays like the Gen 3-5 games.

Run from the project folder:   python Tools/gen_overworld.py
then:                          python Tools/gen_centers.py && python Tools/gen_marts.py && python Tools/sync_web_data.py

What it does
  * Routes 2-12 get their own shapes: winding paths, forks that loop back, dead-end corners with items,
    one-way ledges ("_"), ponds with bridges, cliffs and rocks.
  * Towns 1-11 come in three sizes (village, town, city) with more houses and special buildings:
    a Trainer School (Meadowbrook), a Museum (Stonereach), and two-floor Department Stores (Sparkton, Summit City).
  * Side areas off the main road: Route 13 (a loop above Meadowbrook), Glimmer Cave (two entrances on Route 3),
    Mirror Lake (north of Route 7, needs the Surfboard) and Ember Cavern (off Route 11).
  * Towns and routes join at their edges: walk off one into the next (warps with "edge": 1).
  * Everything that already existed keeps its id: trainers, items, gifts, story scenes, houses, Gyms and the
    story buildings are moved onto the new maps, so saves keep their progress (mapVersion goes up; old saves
    wake up at their last Rest Center).

Pebble Town and Route 1 are hand-made and are kept as they are (their connections become edges).
This replaces gen_region.py and gen_houses.py for the towns: don't run those again after this.
Interior maps are left alone, except that their exits are pointed at the new doors.
"""
import json, os, random, copy
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources')
MAPS = os.path.join(RES, 'maps.json')
DEX = os.path.join(RES, 'moncubs.json')
BASE = os.path.join(HERE, 'data', 'maps_base_v4.json')

import sys
sys.path.insert(0, HERE)
from gen_houses import TEMPLATES, SPOTS, NAMES, TIPS, FLAVOUR   # noqa: E402

WALK = set('.,;:"=SBFHmGoEJDux%^$&+')
GRASSY = set(',;:"')
MAP_VERSION = 8

# ---------------------------------------------------------------- grid helpers
class Grid:
    def __init__(self, w, h, fill='T'):
        self.w, self.h = w, h
        self.g = [[fill] * w for _ in range(h)]
    def ok(self, x, r): return 0 <= x < self.w and 0 <= r < self.h
    def get(self, x, r): return self.g[r][x] if self.ok(x, r) else 'T'
    def put(self, x, r, c):
        if self.ok(x, r): self.g[r][x] = c
    def rect(self, x0, r0, x1, r1, c, only=None):
        for r in range(min(r0, r1), max(r0, r1) + 1):
            for x in range(min(x0, x1), max(x0, x1) + 1):
                if self.ok(x, r) and (only is None or self.g[r][x] in only): self.g[r][x] = c
    def ellipse(self, cx, cr, rx, ry, c, only='.'):
        for r in range(max(0, int(cr - ry - 1)), min(self.h, int(cr + ry + 2))):
            for x in range(max(0, int(cx - rx - 1)), min(self.w, int(cx + rx + 2))):
                if ((x - cx) / rx) ** 2 + ((r - cr) / ry) ** 2 <= 1 and self.g[r][x] in only: self.g[r][x] = c
    def rows(self): return [''.join(r) for r in self.g]
    def count(self, c): return sum(row.count(c) for row in self.g)


def neighbors4(x, r):
    return ((x + 1, r), (x - 1, r), (x, r + 1), (x, r - 1))


def reach(grid, starts, blocked=(), surf=False):
    """Tiles reachable on foot (ledges hop down only)."""
    ok = WALK | ({'~'} if surf else set())
    seen = set(s for s in starts)
    q = deque(seen)
    blocked = set(blocked)
    while q:
        x, r = q.popleft()
        for nx, nr in neighbors4(x, r):
            c = grid.get(nx, nr)
            if c == '_' and nr == r + 1:          # hop down a ledge
                land = (nx, nr + 1)
                if grid.get(*land) in ok and land not in seen and land not in blocked:
                    seen.add(land); q.append(land)
                continue
            if (nx, nr) in seen or (nx, nr) in blocked or c not in ok: continue
            seen.add((nx, nr)); q.append((nx, nr))
    return seen


# ---------------------------------------------------------------- routes
def carve(G, x0, r0, x1, r1, width, path=True, rng=None, horiz_first=True):
    """An L-shaped corridor of open ground with a dirt path down the middle."""
    half = width // 2
    def band(xa, ra, xb, rb):
        for r in range(min(ra, rb) - half, max(ra, rb) + half + 1):
            for x in range(min(xa, xb) - half, max(xa, xb) + half + 1):
                if 1 <= x < G.w - 1 and 1 <= r < G.h - 1 and G.g[r][x] == 'T': G.g[r][x] = '.'
    def line(xa, ra, xb, rb):
        for r in range(min(ra, rb), max(ra, rb) + 1):
            for x in range(min(xa, xb), max(xa, xb) + 1):
                if G.ok(x, r) and path: G.g[r][x] = '='
    if horiz_first:
        band(x0, r0, x1, r0); band(x1, r0, x1, r1); line(x0, r0, x1, r0); line(x1, r0, x1, r1)
    else:
        band(x0, r0, x0, r1); band(x0, r1, x1, r1); line(x0, r0, x0, r1); line(x0, r1, x1, r1)


class RouteBuild:
    def __init__(self, mid, name, theme, w, h, seed):
        self.id, self.name, self.theme = mid, name, theme
        self.G = Grid(w, h)
        self.rng = random.Random(seed)
        self.openings = {}        # key -> (x, r) of the edge tile
        self.pockets = []         # dead-end corners (good for items)
        self.islands = []
        self.cave_mouths = {}     # key -> (x, r)
        self.main_path = []

    def opening(self, key, side, pos):
        G = self.G
        x, r = {'W': (0, pos), 'E': (G.w - 1, pos), 'N': (pos, 0), 'S': (pos, G.h - 1)}[side]
        inner = {'W': (1, pos), 'E': (G.w - 2, pos), 'N': (pos, 1), 'S': (pos, G.h - 2)}[side]
        G.put(x, r, '='); G.put(*inner, '=')
        self.openings[key] = (x, r, side)
        return inner


def build_route(mid, name, theme, w, h, seed, west_row, east_row, extra=None):
    """A winding route from the west edge to the east edge, with a fork, pockets, ledges and water."""
    for attempt in range(60):
        R = RouteBuild(mid, name, theme, w, h, seed * 101 + attempt)
        G, rng = R.G, R.rng
        a = R.opening('W', 'W', west_row)
        b = R.opening('E', 'E', east_row)
        # waypoints: a meander that uses the full height of the map
        n = rng.randint(3, 4)
        xs = sorted(rng.sample(range(8, w - 8), n))
        pts = [a]
        for i, x in enumerate(xs):
            r = rng.randint(4, h - 5) if i % 2 == 0 else (rng.randint(4, h // 2 - 1) if pts[-1][1] > h // 2 else rng.randint(h // 2 + 1, h - 5))
            pts.append((x, r))
        pts.append(b)
        widths = [rng.choice([5, 5, 7]) for _ in pts]
        for i in range(len(pts) - 1):
            carve(G, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], widths[i], True, rng, horiz_first=(i % 2 == 0))
        R.main_path = pts
        # clearings along the way, so it opens up like a Gen 3-5 route instead of a tunnel
        for (px, pr) in pts[1:-1]:
            G.ellipse(px, pr, rng.uniform(5, 8), rng.uniform(3, 5), '.', only='T')
        for _ in range(3):
            px, pr = rng.choice([(x, r) for r in range(h) for x in range(6, w - 6) if G.g[r][x] == '='])
            G.ellipse(px, pr, rng.uniform(4, 7), rng.uniform(2.5, 4), '.', only='T')
        G.rect(0, 0, w - 1, 0, 'T'); G.rect(0, h - 1, w - 1, h - 1, 'T'); G.rect(0, 0, 0, h - 1, 'T'); G.rect(w - 1, 0, w - 1, h - 1, 'T')
        # a fork that loops back: a wilder trail between two waypoints, far from the main one
        i = rng.randint(0, len(pts) - 3)
        p, q = pts[i], pts[i + 2]
        far = 3 if (p[1] + q[1]) / 2 > h / 2 else h - 4
        carve(G, p[0], p[1], p[0], far, 5, False)
        carve(G, p[0], far, q[0], far, 5, False)
        carve(G, q[0], far, q[0], q[1], 5, False)
        # dead-end pockets for items
        for _ in range(3):
            px, pr = rng.choice([(x, r) for r in range(h) for x in range(6, w - 6) if G.g[r][x] == '='])
            dirn = rng.choice([(0, -1), (0, 1)])
            L = rng.randint(4, 7)
            ex, er = px, max(3, min(h - 4, pr + dirn[1] * L))
            if abs(er - pr) < 3: continue
            carve(G, px, pr, ex, er, 1, False)
            G.rect(ex - 1, er - 1, ex + 1, er + 1, '.', only='T')
            R.pockets.append((ex, er))
        # grass: big fields, and one or two right across the path
        for _ in range(rng.randint(5, 7)):
            cx, cr = rng.randint(5, w - 6), rng.randint(3, h - 4)
            G.ellipse(cx, cr, rng.uniform(3, 6.5), rng.uniform(2, 3.5), ',', only='.')
        for _ in range(2):
            px, pr = rng.choice(pts[1:-1])
            G.ellipse(px, pr, 2.5, 2, ',', only='.=')
        # ledges: in wide open ground, hop down a little drop (the path goes round)
        for _ in range(rng.randint(2, 3)):
            for _try in range(30):
                x0, r0 = rng.randint(4, w - 12), rng.randint(5, h - 6)
                L = rng.randint(4, 7)
                if all(G.get(x, r0) in '.,' and G.get(x, r0 - 1) in '.,=' and G.get(x, r0 + 1) in '.,=' for x in range(x0, x0 + L)) \
                        and G.get(x0 - 1, r0) in '.,=T' and G.get(x0 + L, r0) in '.,=T':
                    for x in range(x0, x0 + L): G.put(x, r0, '_')
                    break
        # water by theme
        if theme == 'beach':
            top = h - 6
            for r in range(top, h - 1):
                for x in range(1, w - 1):
                    if G.g[r][x] in '.,T' and not (r == top and rng.random() < 0.4): G.g[r][x] = '~'
            ix = rng.randint(12, w - 12)
            G.ellipse(ix, h - 3.5, 3, 1.2, 'S', only='~')
            if G.get(ix, h - 4) == 'S': R.islands.append((ix, h - 4))
            elif G.get(ix, h - 3) == 'S': R.islands.append((ix, h - 3))
        elif theme != 'volcanic':
            # a stream across the route, with a bridge where the path crosses it
            sx = rng.randint(w // 3, 2 * w // 3)
            col_has_path = [r for r in range(h) if G.g[r][sx] == '=']
            if col_has_path:
                for r in range(1, h - 1):
                    for x in (sx, sx + 1):
                        if G.g[r][x] == '=': G.g[r][x] = 'B'
                        elif G.g[r][x] in '.,T_': G.g[r][x] = '~'
                # stepping stones aren't a thing: the open corridor that isn't the path keeps a ford of sand
            # and a pond with an island somewhere open
            for _try in range(20):
                cx, cr = rng.randint(8, w - 9), rng.randint(4, h - 5)
                if G.get(cx, cr) in '.,':
                    G.ellipse(cx, cr, rng.uniform(3, 5), rng.uniform(1.8, 2.6), '~', only='.,T')
                    if theme in ('snow', 'marsh', 'forest', 'meadow', 'mountain'):
                        G.ellipse(cx, cr, 1.4, 0.8, 'S', only='~')
                        if G.get(cx, cr) == 'S': R.islands.append((cx, cr))
                    break
        else:
            for _try in range(20):
                cx, cr = rng.randint(8, w - 9), rng.randint(3, h - 4)
                if G.get(cx, cr) == '.':
                    G.ellipse(cx, cr, rng.uniform(3, 4.5), 1.8, '~', only='.T'); break
        if theme in ('mountain', 'volcanic'):
            for _ in range(24):
                x, r = rng.randint(1, w - 2), rng.randint(1, h - 2)
                if G.g[r][x] == '.' and '=' not in [G.get(*p) for p in neighbors4(x, r)]: G.g[r][x] = 'r'
            # cliffs along the edges of the open ground
            for r in range(1, h - 1):
                for x in range(1, w - 1):
                    if G.g[r][x] == 'T' and G.get(x, r + 1) in '.,' and rng.random() < 0.35: G.g[r][x] = '#'
        # decoration: lone trees and flowers in open ground, never next to the path
        for _ in range((w * h) // 60):
            x, r = rng.randint(2, w - 3), rng.randint(2, h - 3)
            if G.g[r][x] == '.' and all(G.get(*p) not in '=B_' for p in neighbors4(x, r)):
                G.g[r][x] = 'T' if rng.random() < 0.6 else 'F'
        # side-area hooks
        if extra: extra(R)
        # keep the openings clear
        for key, (x, r, side) in R.openings.items():
            G.put(x, r, '=')
            ix, ir = {'W': (1, r), 'E': (w - 2, r), 'N': (x, 1), 'S': (x, h - 2)}[side]
            G.put(ix, ir, '=')
        # must be possible to walk every way between all openings and cave mouths
        ends = [(x, r) for (x, r, s) in R.openings.values()] + list(R.cave_mouths.values())
        good = all(e2 in reach(G, [e1]) for e1 in ends for e2 in ends)
        if good and all(p in reach(G, [ends[0]]) for p in R.pockets):
            return R
    raise SystemExit("couldn't build " + mid)



OPP = {'W': 'E', 'E': 'W', 'N': 'S', 'S': 'N'}
def side_xy(w, h, side, pos):
    return {'W': (0, pos), 'E': (w - 1, pos), 'N': (pos, 0), 'S': (pos, h - 1)}[side]
def side_inner(w, h, side, pos):
    return {'W': (1, pos), 'E': (w - 2, pos), 'N': (pos, 1), 'S': (pos, h - 2)}[side]


def build_route_any(mid, name, theme, w, h, seed, opens, extra=None, kind='land'):
    """A route between openings on any sides (opens: [(key, side, pos)]; the first two are the main ends).
    kind: 'land' (paths, grass, ledges, ponds), 'water' (a river or sea you surf across, with docks at the ends)
    or 'bridge' (a long bridge over the sea)."""
    for attempt in range(80):
        R = RouteBuild(mid, name, theme, w, h, seed * 101 + attempt)
        G, rng = R.G, R.rng
        inners = []
        for key, side, pos in opens:
            inners.append(R.opening(key, side, pos))
        a, b = inners[0], inners[1]
        horiz = abs(b[0] - a[0]) >= abs(b[1] - a[1])
        # waypoints: a meander between the two ends that wanders across the map
        n = rng.randint(3, 4)
        pts = [a]
        for i in range(1, n + 1):
            t = i / (n + 1)
            bx, by = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            if horiz: by += rng.uniform(-1, 1) * (h / 2 - 5)
            else: bx += rng.uniform(-1, 1) * (w / 2 - 5)
            pts.append((int(min(w - 5, max(4, bx))), int(min(h - 5, max(4, by)))))
        pts.append(b)
        R.main_path = pts
        if kind == 'land':
            widths = [rng.choice([5, 5, 7]) for _ in pts]
            for i in range(len(pts) - 1):
                carve(G, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], widths[i], True, rng, horiz_first=((i % 2 == 0) == horiz))
            # the other openings join the nearest waypoint
            for p in inners[2:]:
                q = min(pts[1:-1], key=lambda z: abs(z[0] - p[0]) + abs(z[1] - p[1]))
                carve(G, p[0], p[1], q[0], q[1], 3, True, rng, horiz_first=False)
            for (px, pr) in pts[1:-1]:
                G.ellipse(px, pr, rng.uniform(5, 8), rng.uniform(3, 5), '.', only='T')
            for _ in range(3):
                px, pr = rng.choice([(x, r) for r in range(h) for x in range(6, w - 6) if G.g[r][x] == '='] or [pts[1]])
                G.ellipse(px, pr, rng.uniform(4, 7), rng.uniform(2.5, 4), '.', only='T')
            G.rect(0, 0, w - 1, 0, 'T'); G.rect(0, h - 1, w - 1, h - 1, 'T'); G.rect(0, 0, 0, h - 1, 'T'); G.rect(w - 1, 0, w - 1, h - 1, 'T')
            # a wilder trail that loops back between two waypoints
            i = rng.randint(1, len(pts) - 3)
            p, q = pts[i], pts[i + 2]
            if horiz:
                far = 3 if (p[1] + q[1]) / 2 > h / 2 else h - 4
                carve(G, p[0], p[1], p[0], far, 5, False); carve(G, p[0], far, q[0], far, 5, False); carve(G, q[0], far, q[0], q[1], 5, False)
            else:
                far = 3 if (p[0] + q[0]) / 2 > w / 2 else w - 4
                carve(G, p[0], p[1], far, p[1], 5, False); carve(G, far, p[1], far, q[1], 5, False); carve(G, far, q[1], q[0], q[1], 5, False)
            # dead-end pockets for items
            for _ in range(3):
                path = [(x, r) for r in range(4, h - 4) for x in range(4, w - 4) if G.g[r][x] == '=']
                if not path: break
                px, pr = rng.choice(path)
                L = rng.randint(4, 7) * rng.choice([-1, 1])
                if horiz: ex, er = px, max(3, min(h - 4, pr + L))
                else: ex, er = max(3, min(w - 4, px + L)), pr
                if abs(er - pr) + abs(ex - px) < 3: continue
                carve(G, px, pr, ex, er, 1, False)
                G.rect(ex - 1, er - 1, ex + 1, er + 1, '.', only='T')
                R.pockets.append((ex, er))
            # grass
            for _ in range(rng.randint(5, 7) * (w * h) // 1800 + 2):
                cx, cr = rng.randint(5, w - 6), rng.randint(3, h - 4)
                G.ellipse(cx, cr, rng.uniform(3, 6.5), rng.uniform(2, 3.5), ',', only='.')
            for _ in range(2):
                px, pr = rng.choice(pts[1:-1])
                G.ellipse(px, pr, 2.5, 2, ',', only='.=')
            # ledges in open ground
            for _ in range(rng.randint(2, 3)):
                for _try in range(30):
                    x0, r0 = rng.randint(4, max(5, w - 12)), rng.randint(5, h - 6)
                    L = rng.randint(4, 7)
                    if all(G.get(x, r0) in '.,' and G.get(x, r0 - 1) in '.,=' and G.get(x, r0 + 1) in '.,=' for x in range(x0, x0 + L)) \
                            and G.get(x0 - 1, r0) in '.,=T' and G.get(x0 + L, r0) in '.,=T':
                        for x in range(x0, x0 + L): G.put(x, r0, '_')
                        break
            # water by theme
            sides_used = {sd for (_, sd, _) in opens}
            if theme == 'beach':
                coast = next((sd for sd in ('S', 'E', 'N', 'W') if sd not in sides_used), None)
                if coast:
                    for r in range(h):
                        for x in range(w):
                            deep = {'S': r - (h - 7), 'N': 6 - r, 'E': x - (w - 7), 'W': 6 - x}[coast]
                            if deep >= 0 and 0 < x < w - 1 and 0 < r < h - 1 and G.g[r][x] in '.,T_' and not (deep == 0 and rng.random() < 0.4):
                                G.g[r][x] = '~'
                    for _try in range(20):
                        ix, ir = rng.randint(4, w - 5), rng.randint(3, h - 4)
                        if G.get(ix, ir) == '~' and all(G.get(ix + dx, ir + dy) == '~' for dx in (-3, 3) for dy in (-1, 1)):
                            G.ellipse(ix, ir, 2.5, 1.2, 'S', only='~'); R.islands.append((ix, ir)); break
            elif theme != 'volcanic':
                # a stream across the route, with a bridge where the path crosses it
                if horiz:
                    sx = rng.randint(w // 3, 2 * w // 3)
                    if any(G.g[r][sx] == '=' for r in range(h)):
                        for r in range(1, h - 1):
                            for x in (sx, sx + 1):
                                if G.g[r][x] == '=': G.g[r][x] = 'B'
                                elif G.g[r][x] in '.,T_': G.g[r][x] = '~'
                else:
                    sr = rng.randint(h // 3, 2 * h // 3)
                    if any(G.g[sr][x] == '=' for x in range(w)):
                        for x in range(1, w - 1):
                            for r in (sr, sr + 1):
                                if G.g[r][x] == '=': G.g[r][x] = 'B'
                                elif G.g[r][x] in '.,T_': G.g[r][x] = '~'
                for _try in range(20):
                    cx, cr = rng.randint(8, w - 9), rng.randint(4, h - 5)
                    if G.get(cx, cr) in '.,':
                        G.ellipse(cx, cr, rng.uniform(3, 5), rng.uniform(1.8, 2.6), '~', only='.,T')
                        if theme in ('snow', 'marsh', 'forest', 'meadow', 'mountain'):
                            G.ellipse(cx, cr, 1.4, 0.8, 'S', only='~')
                            if G.get(cx, cr) == 'S': R.islands.append((cx, cr))
                        break
            else:
                for _try in range(20):
                    cx, cr = rng.randint(8, w - 9), rng.randint(3, h - 4)
                    if G.get(cx, cr) == '.':
                        G.ellipse(cx, cr, rng.uniform(3, 4.5), 1.8, '~', only='.T'); break
            if theme in ('mountain', 'volcanic'):
                for _ in range(w * h // 70):
                    x, r = rng.randint(1, w - 2), rng.randint(1, h - 2)
                    if G.g[r][x] == '.' and '=' not in [G.get(*p) for p in neighbors4(x, r)]: G.g[r][x] = 'r'
                for r in range(1, h - 1):
                    for x in range(1, w - 1):
                        if G.g[r][x] == 'T' and G.get(x, r + 1) in '.,' and rng.random() < 0.35: G.g[r][x] = '#'
            for _ in range((w * h) // 60):
                x, r = rng.randint(2, w - 3), rng.randint(2, h - 3)
                if G.g[r][x] == '.' and all(G.get(*p) not in '=B_' for p in neighbors4(x, r)):
                    G.g[r][x] = 'T' if rng.random() < 0.6 else 'F'
        else:
            # open water (a river through the marsh, or the open sea) with sandy shores and islets
            G.rect(1, 1, w - 2, h - 2, '~')
            # wavy shores where no opening is
            sides_used = {sd for (_, sd, _) in opens}
            for r in range(1, h - 1):
                for x in range(1, w - 1):
                    for sd in 'NSWE':
                        if sd in sides_used and kind == 'water': continue
                        dd = {'N': r, 'S': h - 1 - r, 'W': x, 'E': w - 1 - x}[sd]
                        lim = 2 + int(2 * Noise1(x * 0.3 + r * 0.3 + ord(sd)))
                        if dd <= lim: G.g[r][x] = 'T' if dd <= lim - 2 else ('S' if theme == 'beach' else '.')
            # docks at each opening: a strip of land you start surfing from
            for (key, side, pos), (ix, ir) in zip(opens, inners):
                for k in range(0, 5):
                    x, r = {'W': (1 + k, pos), 'E': (w - 2 - k, pos), 'N': (pos, 1 + k), 'S': (pos, h - 2 - k)}[side]
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            if G.get(x + dx, r + dy) in '~T' and 0 < x + dx < w - 1 and 0 < r + dy < h - 1:
                                G.put(x + dx, r + dy, 'S' if theme == 'beach' else '.')
                    G.put(x, r, '=')
            # islets with sand (and grass in the marsh), some for treasure
            for _ in range(rng.randint(4, 6)):
                cx, cr = rng.randint(6, w - 7), rng.randint(5, h - 6)
                if G.get(cx, cr) != '~': continue
                G.ellipse(cx, cr, rng.uniform(1.8, 3.2), rng.uniform(1.2, 2.2), 'S' if theme == 'beach' else '.', only='~')
                if theme == 'marsh': G.ellipse(cx, cr, 1.2, 0.8, ',', only='.')
                R.islands.append((cx, cr))
            if kind == 'bridge':
                # a long bridge between the docks, with two rest platforms
                for i in range(len(pts) - 1):
                    (x0, r0), (x1, r1) = pts[i], pts[i + 1]
                    xm = x1 if (i % 2 == 0) == horiz else x0
                    rm = r0 if (i % 2 == 0) == horiz else r1
                    for (xa, ra, xb, rb) in ((x0, r0, xm, rm), (xm, rm, x1, r1)):
                        for r in range(min(ra, rb), max(ra, rb) + 1):
                            for x in range(min(xa, xb), max(xa, xb) + 1):
                                for d in (0, 1):
                                    xx, rr = (x, r + d) if xa != xb else (x + d, r)
                                    if G.get(xx, rr) in '~S.,T': G.put(xx, rr, 'B')
                for (px, pr) in pts[1:-1:2]:
                    G.rect(px - 2, pr - 2, px + 3, pr + 3, 'S', only='~B')
                    G.rect(px - 1, pr - 1, px + 2, pr + 2, '.', only='S')
                    R.pockets.append((px, pr))
        if kind == 'land':
            # every entrance runs straight in for a few steps, like the Gen 3-5 route mouths
            for (key, side, pos), (ix, ir) in zip(opens, inners):
                dx, dr = {'W': (1, 0), 'E': (-1, 0), 'N': (0, 1), 'S': (0, -1)}[side]
                carve(G, ix, ir, ix + dx * 7, ir + dr * 7, 3, True)
        if extra: extra(R)
        for key, (x, r, side) in R.openings.items():
            G.put(x, r, '=')
            ix, ir = {'W': (1, r), 'E': (w - 2, r), 'N': (x, 1), 'S': (x, h - 2)}[side]
            G.put(ix, ir, '=')
        ends = [(x, r) for (x, r, s) in R.openings.values()] + list(R.cave_mouths.values())
        surf = kind == 'water'
        good = all(e2 in reach(G, [e1], surf=surf) for e1 in ends for e2 in ends)
        if good and all(p in reach(G, [ends[0]], surf=True) for p in R.pockets):
            R.kind = kind
            return R
    raise SystemExit("couldn't build " + mid)


def Noise1(t):
    import math
    return (math.sin(t * 1.7) + math.sin(t * 0.63 + 1.3)) * 0.25 + 0.5


# ---------------------------------------------------------------- towns
BUILD = {   # roof, wall, door, width, height
    'center': ('C', 'Q', 'H', 5, 3), 'mart': ('M', 'N', 'm', 5, 3), 'gym': ('Y', 'y', 'G', 7, 5),
    'house': ('R', 'W', 'D', 5, 3), 'bighouse': ('R', 'W', 'D', 6, 4), 'story': ('R', 'W', 'D', 5, 3),
    'dept': ('L', 'l', 'J', 7, 5), 'museum': ('R', 'W', 'D', 7, 4), 'school': ('R', 'W', 'D', 7, 4),
    'daycare': ('R', 'W', 'D', 6, 4), 'tutor': ('R', 'W', 'D', 6, 4),
}


def place_building(G, x, bottom, kind):
    roof, wall, door, bw, bh = BUILD[kind]
    top = bottom - bh + 1
    G.rect(x, top, x + bw - 1, bottom - 1, roof)
    G.rect(x, bottom, x + bw - 1, bottom, wall)
    dx = x + bw // 2
    G.put(dx, bottom, door)
    if kind == 'center': G.put(x + bw // 2, top, 'X')
    return (dx, bottom)


def build_town(tid, name, theme, size, buildings, seed, side_exits=(), we=('W', 'E'), island=False):
    """buildings: list of kinds in the order they should appear. Returns (grid, doors list [(kind, x, r)], exits)."""
    rng = random.Random(seed)
    W, H = {'village': (40, 27), 'town': (44, 30), 'city': (52, 36)}[size]
    G = Grid(W, H, '.')
    G.rect(0, 0, W - 1, 1, 'T'); G.rect(0, H - 2, W - 1, H - 1, 'T')
    G.rect(0, 0, 1, H - 1, 'T'); G.rect(W - 2, 0, W - 1, H - 1, 'T')
    # bands of buildings, each sitting on a road; roads joined by streets at both ends
    band_h = 6
    roads = []
    r = 2
    while r + band_h + 1 < H - 3:
        roads.append(r + band_h)
        r += band_h + 2
    main = roads[len(roads) // 2] if len(roads) > 1 else roads[0]
    doors = []
    queue = list(buildings)
    # fill the bands left to right, top band first; big buildings first in their band
    for bi, rr in enumerate(roads):
        x = 5
        while queue:
            kind = queue[0]
            bw = BUILD[kind][3]
            if size == 'city' and x <= W // 2 <= x + bw: x = W // 2 + 2
            for side_, pos_ in side_exits:
                if bi == 0 and side_ == 'N' and x - 1 <= pos_ <= x + bw: x = pos_ + 2
                if bi == len(roads) - 1 and side_ == 'S' and x - 1 <= pos_ <= x + bw: x = pos_ + 2
            if x + bw > W - 5: break
            queue.pop(0)
            dx, dr = place_building(G, x, rr - 1, kind)
            doors.append((kind, dx, dr))
            x += bw + rng.choice([2, 2, 3])
        # leftover space in a band: trees, flowers, a fence or a little pond
        if not queue or x < W - 5:
            pass
    if queue: raise SystemExit("%s: %d buildings didn't fit" % (tid, len(queue)))
    used = sorted(set([rr for rr in roads if any(dr == rr - 1 for (_, _, dr) in doors)] + [main]))
    for rr in used: G.rect(3, rr, W - 4, rr, '=')
    for sx in (3, W - 4): G.rect(sx, used[0], sx, used[-1], '=')
    if size == 'city': G.rect(W // 2, used[0], W // 2, used[-1], '=')
    if 'W' in we: G.rect(0, main, 3, main, '=')
    if 'E' in we: G.rect(W - 4, main, W - 1, main, '=')
    # empty bands become a park: a pond, a fenced flower garden and trees
    for rr in roads:
        if rr in used: continue
        top, bot = rr - band_h + 1, rr
        G.ellipse(W * 0.3, (top + bot) / 2, max(3, W // 9), 1.8, '~')
        gx0, gx1 = int(W * 0.55), int(W * 0.55) + 8
        G.rect(gx0, top + 1, gx1, top + 1, 'f'); G.rect(gx0, bot - 1, gx1, bot - 1, 'f')
        G.rect(gx0, top + 1, gx0, bot - 1, 'f'); G.rect(gx1, top + 1, gx1, bot - 1, 'f')
        G.put(gx0 + 4, bot - 1, '.')
        G.rect(gx0 + 1, top + 2, gx1 - 1, bot - 2, 'F', only='.')
        for k in range(6):
            x = rng.randint(4, W - 5)
            if G.get(x, top) == '.': G.put(x, top, 'T')
    # parks: a pond, flowers and trees in the empty corners
    below = used[-1] + 2
    if below < H - 3:
        G.ellipse(W // 2, (below + H - 3) / 2, max(3, W // 8), max(1.2, (H - 3 - below) / 2.2), '~')
    for _ in range(W * H // 40):
        x, rr = rng.randint(2, W - 3), rng.randint(2, H - 3)
        if G.g[rr][x] == '.' and all(G.get(*p) not in '=HmGDJB' for p in neighbors4(x, rr)) and G.get(x, rr + 1) not in 'HmGDJ':
            G.g[rr][x] = rng.choice('FFFTT')
    # exits: through the tree border
    exits = {sd: {'W': (0, main), 'E': (W - 1, main)}[sd] for sd in we}
    for side, pos in side_exits:
        if side == 'N':
            sx = pos if pos else W // 2
            G.rect(sx, 0, sx, roads[0], '=')
            exits['N'] = (sx, 0)
        if side == 'S':
            sx = pos if pos else W // 2
            G.rect(sx, roads[-1], sx, H - 1, '=')
            exits['S'] = (sx, H - 1)
    # the town sign by the west entrance
    G.put(4, main - 1, 's') if G.get(4, main - 1) == '.' else None
    if island:
        # an island: the sea all round instead of trees, with a sandy shore
        for r in range(H):
            for x in range(W):
                if (x, r) in [exits[k] for k in exits]: continue
                edge = min(x, r, W - 1 - x, H - 1 - r)
                if edge <= 1 and G.g[r][x] == 'T': G.g[r][x] = '~'
                elif edge == 2 and G.g[r][x] in '.T': G.g[r][x] = 'S'
        for sd, (x, r) in exits.items():
            for k in range(3):
                xx, rr = {'W': (x + k, r), 'E': (x - k, r), 'N': (x, r + k), 'S': (x, r - k)}[sd]
                G.put(xx, rr, '=')
    return G, doors, exits, main


# ---------------------------------------------------------------- side areas
def build_cave(mid, name, w, h, seed, entrances):
    """Rock corridors with rough floor (wild MonCubs anywhere on it), a dark pool and treasure corners.
    entrances: list of (key, side, pos)."""
    for attempt in range(60):
        rng = random.Random(seed * 37 + attempt)
        G = Grid(w, h, 'T')
        ends = []
        for key, side, pos in entrances:
            x, r = {'W': (0, pos), 'E': (w - 1, pos), 'N': (pos, 0), 'S': (pos, h - 1)}[side]
            ends.append((key, x, r, side))
        # chambers joined by tunnels
        rooms = []
        for _ in range(rng.randint(5, 7)):
            cx, cr = rng.randint(5, w - 6), rng.randint(4, h - 5)
            rx, ry = rng.uniform(2.5, 5), rng.uniform(2, 3.5)
            G.ellipse(cx, cr, rx, ry, '%', only='T')
            rooms.append((cx, cr))
        pts = [(x if side in 'NS' else (1 if side == 'W' else w - 2), r if side in 'WE' else (1 if side == 'N' else h - 2)) for (_, x, r, side) in ends]
        allp = pts + rooms
        order = sorted(allp, key=lambda p: (p[0], p[1]))
        for i in range(len(order) - 1):
            (x0, r0), (x1, r1) = order[i], order[i + 1]
            for x in range(min(x0, x1), max(x0, x1) + 1): G.put(x, r0, '%') if G.get(x, r0) == 'T' else None
            for r in range(min(r0, r1), max(r0, r1) + 1): G.put(x1, r, '%') if G.get(x1, r) == 'T' else None
        # smooth floor near the entrances (no wild MonCubs right at the door)
        for (key, x, r, side) in ends:
            G.put(x, r, '=')
            G.ellipse(x, r, 2.2, 2.2, '.', only='%T')
            G.put(x, r, '=')
        # a dark pool, boulders
        cx, cr = rng.choice(rooms)
        G.ellipse(cx, cr, 2.2, 1.4, '~', only='%')
        for _ in range(8):
            x, r = rng.randint(1, w - 2), rng.randint(1, h - 2)
            if G.g[r][x] == '%' and sum(G.get(*p) in '%.' for p in neighbors4(x, r)) == 4: G.g[r][x] = 'r'
        starts = [(x, r) for (_, x, r, _) in ends]
        seen = reach(G, starts[:1])
        if all(s in seen for s in starts):
            pockets = [p for p in rooms if p in seen and G.get(*p) == '%']
            return G, {k: (x, r, s) for (k, x, r, s) in ends}, pockets
    raise SystemExit("couldn't build " + mid)


def build_lake(mid, name, w, h, seed, south_pos):
    """A big lake with a shore path, a fishing pier and islands (Surfboard needed for the treasure)."""
    rng = random.Random(seed)
    G = Grid(w, h, 'T')
    G.ellipse(w / 2, h / 2, w / 2 - 2, h / 2 - 2, '.', only='T')
    G.ellipse(w / 2, h / 2 - 1, w / 2 - 6, h / 2 - 5, '~', only='.')
    islands = []
    for cx, cr in ((w * 0.3, h * 0.42), (w * 0.68, h * 0.38), (w * 0.5, h * 0.62)):
        G.ellipse(cx, cr, 2.2, 1.2, 'S', only='~')
        if G.get(int(cx), int(cr)) == 'S': islands.append((int(cx), int(cr)))
    # a path in from the south, around the west shore; a pier
    G.rect(south_pos, h - 1, south_pos, h - 6, '=')
    for _ in range(9):
        cx, cr = rng.randint(3, w - 4), rng.randint(3, h - 4)
        G.ellipse(cx, cr, rng.uniform(2, 3.5), rng.uniform(1.2, 2), ',', only='.')
    for _ in range(w * h // 50):
        x, r = rng.randint(2, w - 3), rng.randint(2, h - 3)
        if G.g[r][x] == '.' and G.get(x + 1, r) != '=' and G.get(x - 1, r) != '=': G.g[r][x] = rng.choice('FTF')
    G.put(south_pos, h - 1, '=')
    return G, islands


# ---------------------------------------------------------------- the plan
def main():
    d = json.load(open(BASE))   # always start from the pre-overworld map set, so this can be rerun
    dex = json.load(open(DEX))
    SP = dex['species']
    M = {m['id']: m for m in d['maps']}
    old = copy.deepcopy(M)

    # ================= THE REGION =================
    # A 2D region like Hoenn, Sinnoh or Unova. The story runs in a big loop round the region:
    #   Pebble -> Route 1 -> Route 2 (bends north) -> Willowmere -> Route 3 -> Meadowbrook (a crossroads)
    #   -> Route 4 south -> Coralport -> Route 5 east along the coast -> Emberfall -> Route 6 north -> Sparkton
    #   -> Route 7 north -> Harborlight -> Route 8 -> Stonereach -> Route 9 west -> Frostpeak -> Route 10 south
    #   -> Thistle Hollow -> Route 16 west -> Mistvale -> Route 11 north -> Drakespire -> Route 12 east -> Summit City
    # Loops and shortcuts (opened by badges, so the story order holds):
    #   Route 13 (a trail loop above Meadowbrook), Route 14 (Meadowbrook <-> Sparkton, 4 badges),
    #   Route 15 (a marsh river, Willowmere <-> Mistvale, Surfboard + 7 badges),
    #   Route 17 (open sea, Harborlight <-> Driftwood Isle), Route 18 (Skyline Bridge, Thistle Hollow <-> Harborlight, 6 badges)
    TOWNS = {   # size, buildings (in order), exits (side -> x for N/S; W/E use the main street)
        'town1': ('village', ['center', 'mart', 'gym', 'house', 'house', 'house'], {'S': 20, 'E': 0, 'N': 12}),
        'town2': ('town', ['center', 'mart', 'school', 'daycare', 'house', 'house', 'bighouse', 'house'], {'W': 0, 'E': 0, 'N': 22, 'S': 22}),
        'town3': ('town', ['center', 'mart', 'gym', 'house', 'house', 'house', 'bighouse', 'house'], {'W': 0, 'E': 0}),
        'town4': ('village', ['center', 'mart', 'gym', 'story', 'house', 'house', 'house'], {'W': 0, 'N': 20}),
        'town5': ('city', ['center', 'mart', 'gym', 'dept', 'story', 'house', 'house', 'house', 'bighouse', 'house', 'house'], {'S': 26, 'W': 0, 'N': 26}),
        'town6': ('town', ['center', 'mart', 'tutor', 'house', 'bighouse', 'house', 'house', 'house'], {'S': 22, 'N': 22, 'E': 0, 'W': 0}),
        'town7': ('town', ['center', 'mart', 'gym', 'museum', 'house', 'house', 'house', 'house'], {'E': 0, 'W': 0}),
        'town8': ('village', ['center', 'mart', 'gym', 'house', 'house', 'house'], {'E': 0, 'S': 20}),
        'town9': ('village', ['center', 'mart', 'gym', 'house', 'house', 'house', 'house'], {'E': 0, 'N': 20, 'S': 12}),
        'town10': ('town', ['center', 'mart', 'gym', 'story', 'house', 'house', 'bighouse', 'house'], {'S': 22, 'E': 0}),
        'town11': ('city', ['center', 'mart', 'gym', 'dept', 'house', 'house', 'bighouse', 'house', 'house', 'house'], {'W': 0}),
        'town12': ('village', ['center', 'mart', 'house', 'house', 'house', 'bighouse'], {'N': 20, 'W': 0, 'E': 0}),
        'town13': ('village', ['center', 'mart', 'house', 'house', 'house'], {'W': 0}),
    }
    TOWN_IDS = ['town%d' % i for i in range(1, 14)]
    NEW_TOWNS = {'town12': ('Thistle Hollow', 'meadow'), 'town13': ('Driftwood Isle', 'beach')}
    # routes: id -> (name, theme, w, h, kind, [(key, side)], {key: (map, that map's side)})
    ROUTES = {
        'route2':  ('Route 2', 'meadow', 50, 40, 'land', [('W', 'W'), ('N', 'N')]),
        'route3':  ('Route 3', 'forest', 62, 30, 'land', [('W', 'W'), ('E', 'E')]),
        'route4':  ('Route 4', 'beach', 50, 44, 'land', [('N', 'N'), ('E', 'E')]),
        'route5':  ('Route 5', 'marsh', 64, 30, 'land', [('W', 'W'), ('E', 'E')]),
        'route6':  ('Route 6', 'volcanic', 34, 58, 'land', [('S', 'S'), ('N', 'N')]),
        'route7':  ('Route 7', 'meadow', 36, 60, 'land', [('S', 'S'), ('N', 'N'), ('Wlake', 'W')]),
        'route8':  ('Route 8', 'mountain', 52, 48, 'land', [('S', 'S'), ('W', 'W')]),
        'route9':  ('Route 9', 'snow', 64, 32, 'land', [('E', 'E'), ('W', 'W')]),
        'route10': ('Route 10', 'forest', 36, 60, 'land', [('N', 'N'), ('S', 'S')]),
        'route11': ('Route 11', 'volcanic', 36, 60, 'land', [('S', 'S'), ('N', 'N')]),
        'route12': ('Route 12', 'mountain', 66, 34, 'land', [('W', 'W'), ('E', 'E')]),
        'route13': ('Route 13', 'meadow', 52, 26, 'land', [('A', 'S'), ('B', 'S')]),
        'route14': ('Route 14', 'meadow', 66, 30, 'land', [('W', 'W'), ('E', 'E'), ('N13', 'N')]),
        'route15': ('Route 15', 'marsh', 34, 56, 'water', [('S', 'S'), ('N', 'N')]),
        'route16': ('Route 16', 'marsh', 62, 30, 'land', [('E', 'E'), ('W', 'W')]),
        'route17': ('Route 17', 'beach', 60, 34, 'water', [('W', 'W'), ('E', 'E')]),
        'route18': ('Skyline Bridge', 'beach', 70, 30, 'bridge', [('W', 'W'), ('E', 'E')]),
    }
    # (map a, a's exit, map b, b's exit): walk off a's exit, arrive inside b's exit
    LINKS = [
        ('route2', 'N', 'town1', 'S'), ('town1', 'E', 'route3', 'W'), ('route3', 'E', 'town2', 'W'),
        ('town2', 'S', 'route4', 'N'), ('route4', 'E', 'town3', 'W'), ('town3', 'E', 'route5', 'W'), ('route5', 'E', 'town4', 'W'),
        ('town4', 'N', 'route6', 'S'), ('route6', 'N', 'town5', 'S'), ('town5', 'N', 'route7', 'S'), ('route7', 'N', 'town6', 'S'),
        ('town6', 'N', 'route8', 'S'), ('route8', 'W', 'town7', 'E'), ('town7', 'W', 'route9', 'E'), ('route9', 'W', 'town8', 'E'),
        ('town8', 'S', 'route10', 'N'), ('route10', 'S', 'town12', 'N'), ('town12', 'W', 'route16', 'E'), ('route16', 'W', 'town9', 'E'),
        ('town9', 'N', 'route11', 'S'), ('route11', 'N', 'town10', 'S'), ('town10', 'E', 'route12', 'W'), ('route12', 'E', 'town11', 'W'),
        ('town2', 'N', 'route13', 'A'), ('route13', 'B', 'route14', 'N13'), ('town2', 'E', 'route14', 'W'), ('route14', 'E', 'town5', 'W'),
        ('town1', 'N', 'route15', 'S'), ('route15', 'N', 'town9', 'S'), ('town6', 'E', 'route17', 'W'), ('route17', 'E', 'town13', 'W'),
        ('town12', 'E', 'route18', 'W'), ('route18', 'E', 'town6', 'W'),
    ]
    # the exit you take to go on with the story: the old guards stand here until you have the badge
    FORWARD = {'town1': 'E', 'town3': 'E', 'town4': 'N', 'town5': 'N', 'town7': 'W', 'town8': 'S', 'town9': 'N', 'town10': 'E'}
    # new guards on the shortcuts: (town, exit, badges)
    SHORTCUT_GATES = [('town2', 'E', 4, "Route 14 is closed while the bridge to Sparkton is repaired. Come back with 4 badges!"),
                      ('town6', 'W', 6, "The Skyline Bridge is only open to trainers with 6 badges. The sea winds are fierce up there!"),
                      ('town1', 'N', 7, "The marsh river to the north is wild and fast. Only trainers with 7 badges may surf it.")]
    chain = ['pebble', 'route1', 'route2', 'town1', 'route3', 'town2', 'route13', 'route4', 'town3', 'route5', 'town4', 'route6', 'town5', 'route14',
             'route7', 'town6', 'route17', 'town13', 'route8', 'town7', 'route9', 'town8', 'route10', 'town12', 'route18', 'route16', 'town9', 'route15',
             'route11', 'town10', 'route12', 'town11']
    # stand-ins for the brand-new places (no old map to carry over)
    for mid, (nm_, th) in list(NEW_TOWNS.items()) + [(k, (v[0], v[1])) for k, v in ROUTES.items() if k not in old]:
        if mid not in old:
            old[mid] = {'id': mid, 'name': nm_, 'theme': th, 'kind': 'outdoor', 'rows': ['T' * 40] * 27, 'warps': [], 'npcs': [], 'signs': [], 'grass': []}
            M[mid] = old[mid]
            d['maps'].append(old[mid])

    new = {}         # id -> dict(grid, warps, npcs, signs, grass, name, theme)
    door_of = {}     # interior id -> (outdoor id, x, r)  new door positions
    story_door = {'town4': 'eventide_hideout', 'town5': 'tower_1f', 'town10': 'spire_1f'}
    next_id = [6000]

    def nid():
        next_id[0] += 1
        return next_id[0]

    # ---------- towns ----------
    town_main_row = {}
    town_exits = {}
    for i, tid in enumerate(TOWN_IDS, 1):
        o = old[tid]
        size, blds, sides = TOWNS[tid]
        side_exits = [(sd, sides[sd]) for sd in ('N', 'S') if sd in sides]
        we = tuple(sd for sd in ('W', 'E') if sd in sides)
        G, doors, exits, main_row = build_town(tid, o['name'], o['theme'], size, blds, 500 + i, side_exits, we, island=(tid == 'town13'))
        town_main_row[tid] = main_row
        town_exits[tid] = exits
        warps = []
        old_houses = sorted([w['to'] for w in o['warps'] if w['to'].startswith('house_')], key=lambda s: int(s.rsplit('_', 1)[1]))
        hk = 0
        extra_houses = []
        for kind, x, r in doors:
            if kind == 'gym':
                target = 'league' if tid == 'town11' else 'gym%d' % i
            elif kind == 'story':
                target = story_door[tid]
            elif kind in ('house', 'bighouse'):
                if hk < len(old_houses): target = old_houses[hk]
                else:
                    target = 'house_%s_%d' % (tid, hk); extra_houses.append((target, x, r))
                hk += 1
            elif kind == 'dept': target = 'dept_%s_1f' % tid
            elif kind == 'museum': target = 'museum_%s' % tid
            elif kind == 'school': target = 'school_%s' % tid
            elif kind == 'daycare': target = 'daycare_%s' % tid
            elif kind == 'tutor': target = 'tutor_%s' % tid
            else: continue
            door_of[target] = (tid, x, r)
            warps.append({'target': target, 'x': x, 'r': r})
        new[tid] = {'G': G, 'warps': warps, 'npcs': [], 'signs': [], 'grass': copy.deepcopy(o['grass']), 'name': o['name'],
                    'theme': o['theme'], 'extra_houses': extra_houses, 'doors': doors}

    # ---------- routes ----------
    def route_extra(rid):
        def f(R):
            G = R.G
            if rid == 'route3':      # two ways into Glimmer Cave, on the north side
                for key, x in (('cave_a', 14), ('cave_b', G.w - 16)):
                    carve(G, x, 3, x, G.h // 2, 3, True)
                    G.put(x, 2, '^'); G.rect(x - 1, 1, x + 1, 1, 'T'); G.put(x - 1, 2, '#'); G.put(x + 1, 2, '#')
                    R.cave_mouths[key] = (x, 2)
            if rid == 'route11':     # Ember Cavern, off to the west
                r = G.h // 2 + 6
                carve(G, 4, r, G.w // 2, r, 3, True)
                G.put(2, r, '^'); G.rect(1, r - 1, 1, r + 1, 'T'); G.put(2, r - 1, '#'); G.put(2, r + 1, '#')
                R.cave_mouths['ember'] = (2, r)
        return f

    routes = {}
    for k, rid in enumerate(sorted(ROUTES, key=lambda z: int(z[5:]))):
        name, theme, w, h, kind, opens = ROUTES[rid]
        rr = random.Random(k * 7 + 3)
        spec = []
        for key, side in opens:
            span = (w if side in 'NS' else h)
            pos = rr.randint(6, span - 7)
            if rid == 'route13': pos = 8 if key == 'A' else w - 9
            spec.append((key, side, pos))
        R = build_route_any(rid, name, theme, w, h, 900 + int(rid[5:]), spec, extra=route_extra(rid), kind=kind)
        routes[rid] = R
        o = old[rid]
        new[rid] = {'G': R.G, 'warps': [], 'npcs': [], 'signs': [], 'grass': copy.deepcopy(o['grass']), 'name': name, 'theme': theme, 'R': R}

    # ---------- side areas ----------
    gc, gc_ends, gc_pockets = build_cave('cave_glimmer', 'Glimmer Cave', 44, 26, 77, [('a', 'S', 10), ('b', 'S', 33)])
    new['cave_glimmer'] = {'G': gc, 'warps': [], 'npcs': [], 'signs': [], 'grass': [], 'name': 'Glimmer Cave', 'theme': 'cave', 'pockets': gc_pockets}
    ec, ec_ends, ec_pockets = build_cave('cave_ember', 'Ember Cavern', 40, 28, 99, [('a', 'E', 14)])
    new['cave_ember'] = {'G': ec, 'warps': [], 'npcs': [], 'signs': [], 'grass': [], 'name': 'Ember Cavern', 'theme': 'cave', 'pockets': ec_pockets}
    lk, lk_islands = build_lake('lake_mirror', 'Mirror Lake', 44, 30, 55, 22)
    # Mirror Lake is entered from the east now (it sits west of Route 7)
    lk.g[lk.h - 1][22] = 'T'; lk.rect(22, lk.h - 6, 22, lk.h - 2, '.', only='=')
    lr = lk.h // 2
    for x in range(lk.w - 1, lk.w - 9, -1):
        if lk.g[lr][x] in 'T,F~': lk.g[lr][x] = '='
        elif lk.g[lr][x] == '.': lk.g[lr][x] = '='; break
    new['lake_mirror'] = {'G': lk, 'warps': [], 'npcs': [], 'signs': [], 'grass': [], 'name': 'Mirror Lake', 'theme': 'meadow', 'islands': lk_islands}

    # ---------- connections (edges) ----------
    def edge(a, ax, ar, b, bx, br, face):
        """A step onto (ax, ar) in map a lands on (bx, br) in map b."""
        hb = (new[b]['G'].h if b in new else len(old[b]['rows']))
        new[a]['warps'].append({'x': ax, 'r': ar, 'to': b, 'tx': bx, 'ty': hb - 1 - br, 'face': face, 'edge': 1})
    def inner(G, x, r, side):
        return {'W': (x + 1, r), 'E': (x - 1, r), 'N': (x, r + 1), 'S': (x, r - 1)}[side]
    FACE_INTO = {'W': 2, 'E': 3, 'N': 0, 'S': 1}    # arriving through this side of a map, you face into it
    def exit_of(mid, key):
        if mid in routes:
            x, r, side = routes[mid].openings[key]
            return x, r, side
        x, r = town_exits[mid][key]
        return x, r, key
    for a, ka, b, kb in LINKS:
        ax, ar, asd = exit_of(a, ka); bx, br, bsd = exit_of(b, kb)
        edge(a, ax, ar, b, *inner(new[b]['G'], bx, br, bsd), FACE_INTO[bsd])
        edge(b, bx, br, a, *inner(new[a]['G'], ax, ar, asd), FACE_INTO[asd])

    # route 1 (kept as it is) -> route 2's west end
    r2 = routes['route2']; wx, wr, _ = r2.openings['W']
    r1 = M['route1']
    for wp in r1['warps']:
        if wp['to'] == 'route2':
            wp.update({'tx': 1, 'ty': r2.G.h - 1 - wr, 'face': 2, 'edge': 1})
            r1_exit = (wp['x'] - 1, wp['y'])
        if wp['to'] == 'pebble': wp['edge'] = 1
    for wp in M['pebble']['warps']:
        if wp['to'] == 'route1': wp['edge'] = 1
    new['route2']['warps'].append({'x': wx, 'r': wr, 'to': 'route1', 'tx': r1_exit[0], 'ty': r1_exit[1], 'face': 3, 'edge': 1})
    # Glimmer Cave <-> Route 3 (two cave mouths)
    R3 = routes['route3']
    for key, ck in (('cave_a', 'a'), ('cave_b', 'b')):
        mx, mr = R3.cave_mouths[key]
        cx, cr, cs = gc_ends[ck]
        new['route3']['warps'].append({'x': mx, 'r': mr, 'to': 'cave_glimmer', 'tx': cx, 'ty': gc.h - 1 - (cr - 1), 'face': 1})
        new['cave_glimmer']['warps'].append({'x': cx, 'r': cr, 'to': 'route3', 'tx': mx, 'ty': R3.G.h - 1 - (mr + 1), 'face': 0})
    # Ember Cavern <-> Route 11 (the mouth is on the route's west side; the cave's door is on its east side)
    R11 = routes['route11']; mx, mr = R11.cave_mouths['ember']; cx, cr, cs = ec_ends['a']
    new['route11']['warps'].append({'x': mx, 'r': mr, 'to': 'cave_ember', 'tx': cx - 1, 'ty': ec.h - 1 - cr, 'face': 3})
    new['cave_ember']['warps'].append({'x': cx, 'r': cr, 'to': 'route11', 'tx': mx + 1, 'ty': R11.G.h - 1 - mr, 'face': 2})
    # Mirror Lake <-> Route 7's west opening
    R7 = routes['route7']; qx, qr, _ = R7.openings['Wlake']
    edge('route7', qx, qr, 'lake_mirror', lk.w - 2, lr, 3)
    edge('lake_mirror', lk.w - 1, lr, 'route7', *inner(R7.G, qx, qr, 'W'), 2)

    # ---------- people, items and signs ----------
    def free_tiles(nm, allow='.F', avoid=True):
        G = nm['G']
        taken = {(n['x'], n['r']) for n in nm['npcs']} | {(w['x'], w['r']) for w in nm['warps']}
        out = []
        for r in range(2, G.h - 2):
            for x in range(2, G.w - 2):
                if G.g[r][x] not in allow or (x, r) in taken: continue
                if avoid and any(G.get(x + dx, r + dy) in 'HmGDJ^' for dx in (-1, 0, 1) for dy in (-1, 0, 1)): continue
                out.append((x, r))
        return out

    def reach_of(nm):
        G = nm['G']
        st = [(w['x'], w['r']) for w in nm['warps'] if w.get('edge')] or [(w['x'], w['r']) for w in nm['warps']]
        return reach(G, st[:1]) if st else None

    def nearest_free(nm, x, r, allow='.F', min_gap=3, avoid=True):
        can = reach_of(nm)
        cands = [p for p in free_tiles(nm, allow, avoid) if can is None or p in can]
        others = [(n['x'], n['r']) for n in nm['npcs'] if n['kind'] not in ('gate', 'pickup')]
        best, bd = None, 1e9
        for (cx, cr) in cands:
            if any(abs(cx - ox) + abs(cr - orr) < min_gap for ox, orr in others): continue
            dd = abs(cx - x) + abs(cr - r)
            if dd < bd: best, bd = (cx, cr), dd
        if best is None and min_gap > 1: return nearest_free(nm, x, r, allow, min_gap - 1, avoid)
        return best

    def put_npc(nm, n, x, r, facing=None):
        n = dict(n); n['x'], n['r'] = x, r
        if facing is not None: n['facing'] = facing
        nm['npcs'].append(n)
        return n

    pending_signs = []
    for mid in list(new.keys()):
        if mid not in old: continue
        o, nm = old[mid], new[mid]
        oh, ow = len(o['rows']), len(o['rows'][0])
        G = nm['G']
        is_town = mid.startswith('town')
        oexit_r = oh - 1 - 10 if is_town else None
        npcs = [dict(n, r=oh - 1 - n['y']) for n in o['npcs']]
        # 1) blockers at the east exit (badge gates, and story grunts standing in the way)
        if is_town and mid in FORWARD:
            fs = FORWARD[mid]
            ex, er = town_exits[mid][fs]
            gx, gr = inner(G, ex, er, fs)
            for n in npcs:
                if n['x'] == ow - 2 and n['r'] == 10 and n['kind'] in ('gate', 'trainer'):
                    put_npc(nm, n, gx, gr, FACE_INTO[fs]); n['done'] = True
        # 2) next to a special door (the League guard): same spot relative to the new door
        for n in npcs:
            if n.get('done'): continue
            for w in o['warps']:
                if w['to'] in ('league',) or w['to'].startswith('gym') or w['to'] in story_door.values():
                    wr_ = oh - 1 - w['y']
                    if abs(n['x'] - w['x']) <= 1 and 0 < n['r'] - wr_ <= 2 and w['to'] in door_of:
                        _, dx, dr = door_of[w['to']]
                        put_npc(nm, n, dx + (n['x'] - w['x']), dr + (n['r'] - wr_)); n['done'] = True; break
        # 3) route trainers: next to the path, facing it
        if not is_town:
            R = nm['R']
            cands = []
            for r in range(3, G.h - 3):
                for x in range(6, G.w - 6):
                    if G.g[r][x] != '=': continue
                    for dx, dr, face in ((0, -2, 0), (0, 2, 1), (-2, 0, 2), (2, 0, 3)):
                        tx, tr = x + dx, r + dr
                        mid_ = (x + dx // 2, r + dr // 2)
                        if G.get(tx, tr) in '.,F' and G.get(*mid_) in '.,F=' :
                            cands.append((tx, tr, face))
            random.Random(mid).shuffle(cands)
            placed = []
            story_tr = [n for n in npcs if n['kind'] == 'trainer' and (n.get('setFlag') or n.get('needFlag') or n.get('hideFlag'))]
            plain_tr = [n for n in npcs if n['kind'] == 'trainer' and n not in story_tr]
            for n in plain_tr:
                for (x, r, face) in cands:
                    if any(abs(x - px) + abs(r - pr) < 7 for px, pr in placed): continue
                    if (x, r) in [(m_['x'], m_['r']) for m_ in nm['npcs']]: continue
                    put_npc(nm, n, x, r, face); placed.append((x, r)); n['done'] = True; break
            # story scenes keep their shape: anchor the group on the path, at the same distance along the route
            groups = [n for n in npcs if not n.get('done') and (n.get('setFlag') or n.get('needFlag') or n.get('hideFlag') or n.get('story'))]
            if groups:
                ax = min(n['x'] for n in groups); ar = min(n['r'] for n in groups)
                target_x = int(ax / ow * G.w)
                path = sorted([(x, r) for r in range(G.h) for x in range(G.w) if G.g[r][x] == '='], key=lambda p: abs(p[0] - target_x))
                px, pr = path[0]
                for n in groups:
                    x, r = px + (n['x'] - ax), pr + (n['r'] - ar)
                    if G.get(x, r) not in WALK - set('HmGDJ^') or any((m_['x'], m_['r']) == (x, r) and m_['name'] != n['name'] for m_ in nm['npcs']):
                        x, r = nearest_free(nm, x, r, allow='.F=,', min_gap=1, avoid=False)
                    put_npc(nm, n, x, r); n['done'] = True
        # 4) items: dead-end corners first, islands for the surf-only ones
        pockets = list(nm['R'].pockets) if 'R' in nm else []
        islands = list(nm['R'].islands) if 'R' in nm else []
        for n in npcs:
            if n.get('done') or n['kind'] != 'pickup': continue
            if n.get('surfOnly') and islands:
                x, r = islands.pop(0); put_npc(nm, n, x, r); n['done'] = True; continue
            n.pop('surfOnly', None)
            if pockets:
                x, r = pockets.pop(0)
            else:
                x, r = int(n['x'] / ow * G.w), int(n['r'] / oh * G.h)
            sp = nearest_free(nm, x, r, allow='.F,', min_gap=1, avoid=True)
            put_npc(nm, n, sp[0], sp[1]); n['done'] = True
        # 5) everyone else: about the same place on the bigger map, off the roads
        for n in npcs:
            if n.get('done'): continue
            x, r = int(n['x'] / ow * G.w), int(n['r'] / oh * G.h)
            sp = nearest_free(nm, x, r, allow='.F', min_gap=4)
            if sp is None: sp = nearest_free(nm, x, r, allow='.F,=', min_gap=1, avoid=False)
            put_npc(nm, n, sp[0], sp[1])
        # signs: the town sign, the route sign
        for s in o['signs']:
            sr = oh - 1 - s['y']
            if is_town:
                tx, tr = 4, town_main_row[mid] - 1
            else:
                R = nm['R']; wx, wr, wsd = list(R.openings.values())[0]
                tx, tr = {'W': (2, wr - 1), 'E': (G.w - 3, wr - 1), 'N': (wx + 1, 2), 'S': (wx + 1, G.h - 3)}[wsd]
            text = s['text']
            if not is_town and 'West:' in text:
                text = text.split('.')[0] + '.  ' + text.split('.', 1)[1].strip()
            pending_signs.append((nm, tx, tr, text))
            break

    def place_sign(nm, x, r, txt):
        """Put a sign near (x, r) on a spot that doesn't block anything."""
        G = nm['G']
        before = reach_of(nm)
        need = [(w['x'], w['r']) for w in nm['warps']] + [(n['x'], n['r']) for n in nm['npcs']]
        cands = sorted([p for p in free_tiles(nm, '.F', avoid=False) if p in before], key=lambda p: abs(p[0] - x) + abs(p[1] - r))
        for (cx, cr) in cands[:60]:
            old_c = G.g[cr][cx]; G.g[cr][cx] = 's'
            after = reach_of(nm)
            if all(p in after or any(q in after for q in neighbors4(*p)) for p in need) and len(after) >= len(before) - 1:
                nm['signs'].append({'x': cx, 'r': cr, 'text': txt}); return
            G.g[cr][cx] = old_c

    for (nm_, x_, r_, t_) in pending_signs: place_sign(nm_, x_, r_, t_)

    # ---------- new things to find in the side areas ----------
    def pickup(nm, x, r, item, count=1, surf=False):
        n = {'id': nid(), 'name': 'item', 'kind': 'pickup', 'x': x, 'r': r, 'facing': 0, 'sight': 0, 'cap': '', 'shirt': '#FFFFFF', 'hair': '#FFFFFF',
             'lines': [], 'defeat': '', 'after': '', 'team': [], 'reward': 0, 'badge': -1, 'needBadges': 0, 'item': item, 'count': count}
        if surf: n['surfOnly'] = True
        nm['npcs'].append(n)

    def person(nm, name, x, r, lines, kind='talker', facing=0, cols=('', '#90A4AE', '#5D4037'), **kw):
        n = {'id': nid(), 'name': name, 'kind': kind, 'x': x, 'r': r, 'facing': facing, 'sight': kw.get('sight', 0), 'cap': cols[0], 'shirt': cols[1],
             'hair': cols[2], 'lines': lines, 'defeat': kw.get('defeat', ''), 'after': kw.get('after', ''), 'team': kw.get('team', []),
             'reward': kw.get('reward', 0), 'badge': -1, 'needBadges': 0, 'item': kw.get('item', ''), 'count': kw.get('count', 0)}
        nm['npcs'].append(n)
        return n

    def stage_ok(s, level):
        if s['legendary'] or s['id'] <= 2: return False
        if level < 16: return s['stage'] == 1
        if level < 32: return s['stage'] == 2 or (s['stage'] == 1 and s['evolvesTo'] == -1)
        return s['evolvesTo'] == -1

    found_count = {}
    for m in d['maps']:
        for g in m.get('grass') or []:
            for sid in g['species']: found_count[sid] = found_count.get(sid, 0) + 1
    def pick_species(types, level, n, rng):
        c = [s for s in SP if (s['type'] in types or s['type2'] in types) and stage_ok(s, level)]
        c.sort(key=lambda s: (found_count.get(s['id'], 0), rng.random()))   # rarer ones first
        out = [s['id'] for s in c[:n]]
        for sid in out: found_count[sid] = found_count.get(sid, 0) + 1
        return out
    def team(types, levels, rng):
        out = []
        for lv in levels:
            c = [s for s in SP if (s['type'] in types or s['type2'] in types) and stage_ok(s, lv)]
            out.append({'id': rng.choice(c)['id'], 'level': lv})
        return out

    rng = random.Random(4242)
    def zone(mid, tile, method, types, lo, hi, n=7):
        new[mid]['grass'].append({'tile': tile, 'method': method, 'types': types, 'species': pick_species(types, lo, n, rng), 'min': lo, 'max': hi})
    def water(mid, lo, hi, extra_types):
        zone(mid, '~', 'rod1', ['Water'], max(2, lo - 3), lo, 2)
        zone(mid, '~', 'rod2', ['Water'], lo, hi, 3)
        zone(mid, '~', 'rod3', ['Water'] + extra_types, hi, hi + 5, 4)
        zone(mid, '~', 'surf', ['Water'] + extra_types, lo + 1, hi + 2, 4)

    zone('route13', ',', 'grass', ['Normal', 'Fairy', 'Bug', 'Flying'], 13, 17)
    water('route13', 13, 17, ['Flying'])
    zone('cave_glimmer', '%', 'grass', ['Rock', 'Ground', 'Bug', 'Dark', 'Steel'], 10, 14)
    water('cave_glimmer', 10, 14, ['Rock'])
    zone('lake_mirror', ',', 'grass', ['Water', 'Flying', 'Grass', 'Fairy'], 23, 27)
    water('lake_mirror', 25, 30, ['Flying', 'Ice'])
    zone('cave_ember', '%', 'grass', ['Fire', 'Rock', 'Dragon', 'Dark'], 40, 45)
    water('cave_ember', 40, 45, ['Dragon'])

    PEOPLE = [('#E65100', '#FFCC80', '#4E342E'), ('', '#F48FB1', '#6D4C41'), ('#455A64', '#90A4AE', '#212121'), ('#33691E', '#689F38', '#3E2723'),
              ('', '#26A69A', '#FFB300'), ('#1565C0', '#64B5F6', '#3E2723'), ('', '#EF5350', '#212121'), ('#F9A825', '#FFF176', '#5D4037')]
    def side_trainers(mid, count, types, lo, hi, titles):
        nm = new[mid]; G = nm['G']
        starts = [(w['x'], w['r']) for w in nm['warps']]
        can = reach(G, starts[:1])
        spots = [p for p in free_tiles(nm, '.%', avoid=True) if p in can]
        rng.shuffle(spots)
        placed = []
        for (x, r) in spots:
            if len(placed) >= count: break
            if any(abs(x - a) + abs(r - b) < 8 for a, b in placed): continue
            lv = rng.randint(lo, hi)
            person(nm, rng.choice(titles) + ' ' + rng.choice(NAMES)[0], x, r, [rng.choice(["Our eyes met! Let's battle!", "You came all the way out here? Then battle me!",
                   "I've been training in this spot for days!"])], kind='trainer', facing=rng.choice([0, 1, 2, 3]), cols=rng.choice(PEOPLE), sight=3,
                   team=team(types, [lv - 1, lv], rng), defeat=rng.choice(["You're tough!", "What a battle!", "I'll train harder."]),
                   after="There are rare MonCubs around here, you know.", reward=lv * 35)
            placed.append((x, r))

    side_trainers('route13', 3, ['Normal', 'Fairy', 'Flying', 'Bug'], 14, 18, ['Picnicker', 'Camper', 'Birdkeeper'])

    # ---------- the new routes and villages ----------
    zone('route14', ',', 'grass', ['Normal', 'Electric', 'Grass', 'Flying'], 20, 24)
    water('route14', 20, 24, ['Flying'])
    side_trainers('route14', 4, ['Normal', 'Electric', 'Grass', 'Flying'], 21, 25, ['Cyclist', 'Camper', 'Picnicker', 'Birdkeeper'])
    zone('route15', ',', 'grass', ['Poison', 'Water', 'Dragon', 'Grass'], 38, 42)
    water('route15', 38, 42, ['Poison', 'Dragon'])
    side_trainers('route15', 2, ['Water', 'Poison'], 39, 42, ['Swimmer', 'Fisher'])
    zone('route16', ',', 'grass', ['Poison', 'Water', 'Ghost', 'Grass'], 34, 38)
    water('route16', 34, 38, ['Ghost'])
    side_trainers('route16', 4, ['Poison', 'Ghost', 'Water', 'Grass'], 35, 38, ['Hex Maniac', 'Fisher', 'Ranger', 'Camper'])
    water('route17', 26, 31, ['Flying'])
    side_trainers('route17', 3, ['Water', 'Flying'], 27, 30, ['Swimmer', 'Sailor', 'Birdkeeper'])
    water('route18', 33, 37, ['Flying', 'Ice'])
    side_trainers('route18', 3, ['Water', 'Flying', 'Electric'], 34, 37, ['Sailor', 'Ace Trainer', 'Birdkeeper'])
    for mid in ('route14', 'route15', 'route16', 'route17', 'route18'):
        R = routes[mid]
        for (x, r) in (R.pockets[:2] + R.islands[:2]):
            on_water = new[mid]['G'].get(x, r) not in WALK
            sp = (x, r) if not on_water else None
            if sp is None or any((n['x'], n['r']) == sp for n in new[mid]['npcs']):
                sp = nearest_free(new[mid], x, r, allow='.F,S', min_gap=1, avoid=False)
            if sp: pickup(new[mid], sp[0], sp[1], rng.choice(['super_potion', 'ultra_orb', 'level_treat', 'max_repel', 'revive', 'hyper_potion']),
                          surf=R.kind != 'land')
    for mid, txt in (('route14', 'ROUTE 14.  West: Meadowbrook.  East: Sparkton.'), ('route15', 'ROUTE 15.  The Mistvale marsh river. Surfers only!'),
                     ('route16', 'ROUTE 16.  West: Mistvale.  East: Thistle Hollow.'), ('route17', 'ROUTE 17.  East across the sea: Driftwood Isle.'),
                     ('route18', 'SKYLINE BRIDGE.  West: Thistle Hollow.  East: Harborlight.')):
        nm = new[mid]; G = nm['G']
        w0 = nm['warps'][0]
        sp = nearest_free(nm, w0['x'] + (2 if w0['x'] < G.w // 2 else -2), w0['r'] + (2 if w0['r'] < G.h // 2 else -2), allow='.S', min_gap=1, avoid=False)
        if sp: place_sign(nm, sp[0], sp[1], txt)
    # people in the new villages
    def villagers(tid, folks):
        nm = new[tid]; G = nm['G']
        for name, lines, kw in folks:
            sp = nearest_free(nm, rng.randint(6, G.w - 7), rng.randint(5, G.h - 6), allow='.F', min_gap=4)
            if sp: person(nm, name, sp[0], sp[1], lines, facing=rng.choice([0, 1, 2, 3]), cols=rng.choice(PEOPLE), **kw)
    villagers('town12', [
        ('Old Miller', ["Welcome to Thistle Hollow! We grind flour here, and we've done it the same way for 200 years."], {}),
        ('Bridge Keeper', ["The Skyline Bridge runs east from here over the sea, all the way to Harborlight.",
                           "On a clear day you can see Driftwood Isle from the top!"], {}),
        ('Hiker', ["Frostpeak is up the hill to the north. Mistvale is west, through the marsh."], {}),
        ('Herbalist Maple', ["You look tired. Take these, they're good for your MonCubs."], {'kind': 'gift', 'item': 'full_heal', 'count': 3,
                            'after': "Herbs from the hollow. Use them well!"}),
    ])
    villagers('town13', [
        ('Island Elder', ["Driftwood Isle... Long ago, a great MonCub of the sea rested on this beach.",
                          "They say it still roams the waters of the region, never staying in one place."], {}),
        ('Beachcomber', ["The tide brings all kinds of treasure. I found this today, but you can have it!"], {'kind': 'gift', 'item': 'ultra_orb', 'count': 3,
                         'after': "Come back after the next tide!"}),
        ('Surfer Kai Jr.', ["My dad's the Surf Coach in Coralport. I surfed here all by myself!"], {}),
    ])
    for tid in ('town12', 'town13'):
        for g in (new['route16'] if tid == 'town12' else new['route17'])['grass']:
            if g['tile'] == '~': new[tid]['grass'].append(copy.deepcopy(g))
    # guards on the shortcuts
    for tid, sd, badges, line in SHORTCUT_GATES:
        nm = new[tid]; G = nm['G']
        ex, er = town_exits[tid][sd]
        gx, gr = inner(G, ex, er, sd)
        n = person(nm, 'Guard', gx, gr, ["Sorry, you can't go this way yet.", line], kind='gate', facing=FACE_INTO[sd],
                   cols=('#37474F', '#546E7A', '#212121'))
        n['needBadges'] = badges
    side_trainers('cave_glimmer', 2, ['Rock', 'Ground', 'Steel'], 12, 15, ['Hiker', 'Explorer'])
    side_trainers('lake_mirror', 2, ['Water', 'Flying'], 25, 28, ['Fisher', 'Swimmer'])
    side_trainers('cave_ember', 3, ['Fire', 'Dragon', 'Rock'], 42, 46, ['Ace Trainer', 'Explorer', 'Hiker'])
    for mid, items in (('cave_glimmer', ['super_orb', 'level_treat', 'revive']), ('cave_ember', ['max_revive', 'level_treat', 'full_restore'])):
        nm = new[mid]
        for it, (x, r) in zip(items, nm['pockets'] + [(5, 5)] * 3):
            sp = nearest_free(nm, x, r, allow='%.', min_gap=1)
            pickup(nm, sp[0], sp[1], it)
    for it, (x, r) in zip(['level_treat', 'ultra_orb', 'max_revive'], new['lake_mirror']['islands']):
        pickup(new['lake_mirror'], x, r, it, surf=True)
    for (x, r) in routes['route13'].pockets[:2]:
        sp = nearest_free(new['route13'], x, r, allow='.F,', min_gap=1)
        pickup(new['route13'], sp[0], sp[1], rng.choice(['super_potion', 'super_orb', 'level_treat']))
    for mid, txt in (('route13', 'ROUTE 13.  A quiet trail above Meadowbrook.'), ('lake_mirror', 'MIRROR LAKE.  Surfers welcome! Treasure on the islands, they say.'),
                     ('cave_glimmer', 'GLIMMER CAVE.  Watch your step, trainer.'), ('cave_ember', 'EMBER CAVERN.  Only strong trainers should go deeper.')):
        nm = new[mid]; G = nm['G']
        w0 = nm['warps'][0]
        sp = nearest_free(nm, w0['x'] + 2, w0['r'] - 1 if w0['r'] > G.h // 2 else w0['r'] + 1, allow='.', min_gap=1, avoid=False)
        place_sign(nm, sp[0], sp[1], txt)

    # ---------- special buildings ----------
    interiors = []
    def interior(mid, name, theme, rows, exit_to, npcs, signs=(), extra_warps=()):
        ih = len(rows)
        mat = next((c, ih - 1 - r) for r, row in enumerate(rows) for c, ch in enumerate(row) if ch == 'E')
        town, dx, dr = door_of[exit_to] if exit_to in door_of else (None, 0, 0)
        tH = new[town]['G'].h
        warps = [{'x': mat[0], 'y': mat[1], 'to': town, 'tx': dx, 'ty': tH - 1 - (dr + 1), 'face': 0}] + list(extra_warps)
        m = {'id': mid, 'name': name, 'theme': theme, 'kind': 'indoor', 'rows': rows, 'warps': warps,
             'npcs': [dict(n, y=ih - 1 - n.pop('r')) for n in npcs], 'signs': [{'x': s[0], 'y': ih - 1 - s[1], 'text': s[2]} for s in signs], 'grass': []}
        interiors.append(m)
        new[town]['warps'] = [w for w in new[town]['warps']]
        return m, mat

    def ppl(name, x, r, lines, kind='talker', facing=0, cols=('', '#90A4AE', '#5D4037'), **kw):
        return {'id': nid(), 'name': name, 'kind': kind, 'x': x, 'r': r, 'facing': facing, 'sight': kw.get('sight', 0), 'cap': cols[0], 'shirt': cols[1],
                'hair': cols[2], 'lines': lines, 'defeat': kw.get('defeat', ''), 'after': kw.get('after', ''), 'team': kw.get('team', []),
                'reward': kw.get('reward', 0), 'badge': -1, 'needBadges': 0, 'item': kw.get('item', ''), 'count': kw.get('count', 0)}

    # Trainer School (Meadowbrook)
    school = ["wwwwwwwwwwwww",
              "wbbOwbbbwObbw",
              "wooooooooooow",
              "woAAoAAoAAoow",
              "wocooocooocow",
              "woAAoAAoAAoow",
              "wocooocooocow",
              "wUoooooooooUw",
              "woooooEooooow",
              "wwwwwwwwwwwww"]
    interior('school_town2', 'Meadowbrook Trainer School', 'house', school, 'school_town2', [
        ppl('Teacher Elm', 6, 2, ["Welcome to the Trainer School! Here we learn the basics of MonCub battles.",
                                  "Remember: a move that matches its user's type is 50% stronger. That's called a type bonus!",
                                  "Status moves don't do damage, but a sleeping or paralyzed foe is much easier to beat. And to catch!"],
            cols=('', '#6D4C41', '#212121')),
        ppl('Student Pip', 1, 4, ["Let's see what you've learned!"], kind='trainer', facing=2, cols=('', '#64B5F6', '#3E2723'), sight=0,
            team=team(['Normal', 'Grass'], [9, 10], rng), defeat="I'll study harder!", after="Water beats Fire, Fire beats Grass... I've got it now.", reward=300),
        ppl('Student Rue', 11, 4, ["My MonCub and I got top marks this week. Battle?"], kind='trainer', facing=3, cols=('', '#F48FB1', '#6D4C41'), sight=0,
            team=team(['Water', 'Fairy'], [10, 11], rng), defeat="You'd ace the exam!", after="Ghost moves can't hit Normal MonCubs. Neat, right?", reward=320),
        ppl('Kid', 5, 6, ["The blackboard says: catch a MonCub when its HP is low, and it'll be easier!"], facing=1, cols=('#F9A825', '#FFF176', '#5D4037')),
    ], signs=[(4, 1, "BLACKBOARD: Strong against: Water > Fire > Grass > Water. Electric > Water. Ice > Dragon."),
              (8, 1, "BLACKBOARD: Held items! Give one to a MonCub from the Satchel and it works by itself in battle.")])

    # Day Care (Meadowbrook): a cosy room with a fenced play pen at the back
    daycare = ["wwwwwwwwwwwww",
               "wbbOwwwwwObbw",
               "wooooooooooow",
               "woooAAoooUUow",
               "wooooooooooow",
               "wkoooooooookw",
               "wooooooooooow",
               "wUooooooooocw",
               "woooooEooooow",
               "wwwwwwwwwwwww"]
    interior('daycare_town2', 'MonCub Day Care', 'house', daycare, 'daycare_town2', [
        ppl('Day Care Lady', 4, 2, ["Hello, dear! Welcome to the MonCub Day Care.",
                                    "We can look after up to two of your MonCubs. They'll grow a little with every step you take!"],
            kind='daycare', cols=('', '#F48FB1', '#BDBDBD')),
        ppl('Day Care Man', 8, 2, ["I'm the Day Care Man. I keep an eye on the MonCubs out back.",
                                   "If two MonCubs get along, sometimes we find an Egg. Funny how that happens!"],
            kind='daycareman', cols=('#8D6E63', '#7CB342', '#BDBDBD')),
        ppl('Breeder', 10, 6, ["A male and a female MonCub that share a type get along best.",
                               "Their Egg hatches into the first form of the mother's family. Keep walking and it'll hatch!"], facing=2, cols=('', '#FFB74D', '#5D4037')),
    ], signs=[(1, 5, "DAY CARE RULES: Two MonCubs at most. 100 Coins to collect, plus 100 for every level gained."),
              (11, 5, "NOTICE: Eggs hatch faster the more you walk. Carry up to six at once!")])

    # Move Tutor House (Harborlight): three tutors, each teaching a set of strong moves
    tutor = ["wwwwwwwwwwwww",
             "wbbOwbbbwObbw",
             "wooooooooooow",
             "wooooooooooow",
             "woAAooAAooAAw",
             "wooooooooooow",
             "wkoooooooookw",
             "wUoooooooooUw",
             "woooooEooooow",
             "wwwwwwwwwwwww"]
    tut = lambda name, x, moves, line, cols: ppl(name, x, 3, [line, "Each lesson costs 2500 Coins. Your MonCub must share the move's type."],
                                                kind='tutor', cols=cols, item=','.join(moves), count=2500)
    interior('tutor_town6', 'Move Tutor House', 'house', tutor, 'tutor_town6', [
        tut('Tutor Blaze', 2, ['Firestream', 'Riptide', 'Bramble Whip', 'Arc Strike', 'Glacial Beam', 'Mudslide'],
            "I teach the power of the elements! Fire, water, grass, lightning, ice and earth.", ('#E53935', '#FF7043', '#3E2723')),
        tut('Tutor Grit', 6, ['Vital Drain', 'Rockfall', 'Iron Smash', 'Swarm Charge', 'Toxic Wave', 'Belly Flop'],
            "Tough moves for tough MonCubs. Fighting, rock, steel, bug, poison and more!", ('', '#8D6E63', '#212121')),
        tut('Tutor Mystic', 10, ['Psyburst', 'Phantom Orb', 'Dread Pulse', 'Wyrm Wave', 'Prism Lance', 'Sky Dive'],
            "Mysterious moves... psychic, ghost, dark, dragon, fairy and flying.", ('#7E57C2', '#9575CD', '#ECEFF1')),
        ppl('Student', 9, 6, ["The tutors only teach a MonCub moves of its own type. Normal moves, anyone can learn!"], facing=1, cols=('', '#4DB6AC', '#6D4C41')),
    ], signs=[(1, 6, "LESSON BOARD: 2500 Coins per move. A MonCub knows 4 moves at most, so it may have to forget one.")])

    # Museum (Stonereach)
    museum = ["wwwwwwwwwwwwwww",
              "wbbbbwOwOwbbbbw",
              "wooooooooooooow",
              "wokoookoookooow",
              "wooooooooooooow",
              "wokoookoookooow",
              "wooooooooooooow",
              "wUooooooooooooUw"[:15],
              "wooooooEooooooow"[:15],
              "wwwwwwwwwwwwwww"]
    museum[7] = "wUoooooooooooUw"; museum[8] = "woooooooEoooooow"[:15]
    museum[8] = "wooooooEoooooow"
    exhibits = [(2, 3, "EXHIBIT: The first MonCub ever recorded was a tiny Pebblit, found sleeping under a rock near Stonereach."),
                (6, 3, "EXHIBIT: Long ago, three great MonCubs were said to guard the sky, the sea and the deep earth."),
                (10, 3, "EXHIBIT: An ancient Catch Orb, made of hollowed stone. It still works... probably."),
                (2, 5, "EXHIBIT: Evolution stones form deep underground where volcanic heat meets cold water."),
                (6, 5, "EXHIBIT: A map of the region, drawn 300 years ago. Summit City was just a mountain path then."),
                (10, 5, "EXHIBIT: Feathers shed by a MonCub that flew over Frostpeak. They never melt.")]
    interior('museum_town7', 'Stonereach Museum', 'lab', museum, 'museum_town7', [
        ppl('Curator Flint', 7, 2, ["Welcome to the Stonereach Museum! Every exhibit tells a story about MonCubs and our region.",
                                    "Look closely at each one. Some say the old legends are true..."], cols=('', '#5D4037', '#BDBDBD')),
        ppl('Visitor', 12, 4, ["Three great MonCubs guarding the sky, the sea and the earth... I wonder if they're still out there."], facing=1, cols=('', '#26A69A', '#FFB300')),
        ppl('Old Professor', 4, 6, ["I've studied fossils for forty years. Here, take this. I found it on a dig and I have plenty."],
            kind='gift', facing=0, cols=('', '#795548', '#EEEEEE'), item='level_treat', count=2, after="Train well, young one. The past is full of surprises."),
    ], signs=[(x, r, t) for (x, r, t) in exhibits])
    # the exhibits are statues ('k') with a sign on each: put the sign on the statue tile's front
    # (signs are read by facing the tile, so the statue itself carries the text)

    # Department Stores (Sparkton, Summit City): 2 floors joined by stairs
    for town in ('town5', 'town11'):
        tname = new[town]['name']
        f1 = ["wwwwwwwwwwwwwww",
              "wbbbbOwwwObbbbw",
              "wooooooooooooxw",
              "wvvvvvoZZoZZoow",
              "wooooooooooooow",
              "wUooooZZoZZooow",
              "wooooooooooooow",
              "wUoooooooooooUw",
              "wooooooEoooooow",
              "wwwwwwwwwwwwwww"]
        f2 = ["wwwwwwwwwwwwwww",
              "wbbbbOwwwObbbbw",
              "wooooooooooooxw",
              "wvvvvvoZZoZZoow",
              "wooooooooooooow",
              "wUooooZZoZZooow",
              "wooooooooooooow",
              "wUoooooooooooUw",
              "wooooooooooooow",
              "wwwwwwwwwwwwwww"]
        clerk = lambda name, x, r, counter, line: ppl(name, x, r, [line, "What would you like?"], kind='clerk', item=counter, cols=('#43A047', '#43A047', '#5D4037'))
        id1, id2 = 'dept_%s_1f' % town, 'dept_%s_2f' % town
        stairs1 = (13, len(f1) - 1 - 2); stairs2 = (13, len(f2) - 1 - 2)
        m1, mat1 = interior(id1, '%s Department Store 1F' % tname, 'mart', f1, id1, [
            clerk('Orb Clerk', 1, 2, 'dept:orbs', "Welcome to 1F! Every kind of orb we stock is here."),
            clerk('Medicine Clerk', 3, 2, 'dept:medicine', "Potions, cures and revives, right here!"),
            clerk('Field Clerk', 5, 2, 'dept:battle', "Battle tonics, repels and escape ropes!"),
            ppl('Shopper', 9, 6, ["This place has everything! The second floor sells stones and Learning Machines."], facing=1, cols=('', '#F48FB1', '#6D4C41')),
        ], signs=[(6, 1, "1F: Orbs, Medicine, Battle & field items.   2F: Stones, Learning Machines, Held items.")],
            extra_warps=[{'x': stairs1[0], 'y': stairs1[1], 'to': id2, 'tx': stairs2[0] - 1, 'ty': stairs2[1], 'face': 3}])
        h2 = len(f2)
        m2 = {'id': id2, 'name': '%s Department Store 2F' % tname, 'theme': 'mart', 'kind': 'indoor', 'rows': f2,
              'warps': [{'x': stairs2[0], 'y': stairs2[1], 'to': id1, 'tx': stairs1[0] - 1, 'ty': stairs1[1], 'face': 3}],
              'npcs': [dict(n, y=h2 - 1 - n.pop('r')) for n in [
                  clerk('Stone Clerk', 1, 2, 'dept:stones', "Evolution stones and vitamins, the best in the region!"),
                  clerk('LM Clerk', 3, 2, 'dept:lms', "Learning Machines teach your MonCubs new moves."),
                  clerk('Held Item Clerk', 5, 2, 'dept:held', "Held items and berries! Give them to your MonCubs."),
                  ppl('Ace Trainer', 9, 6, ["I come here before every Gym battle. Held items make a huge difference!"], facing=1, cols=('#1565C0', '#64B5F6', '#3E2723'))]],
              'signs': [], 'grass': []}
        interiors.append(m2)

    # brand-new houses behind the new doors
    def new_house(hid, town, dx, dr, k):
        hr = random.Random(hid)
        t = hr.randrange(len(TEMPLATES))
        tpl = TEMPLATES[t]
        ih = len(tpl)
        mat = next((c, ih - 1 - r) for r, row in enumerate(tpl) for c, ch in enumerate(row) if ch == 'E')
        spots = SPOTS[t][:]; hr.shuffle(spots)
        npcs = []
        for i in range(hr.choice([1, 2, 2])):
            x, y = spots[i]
            nm_, _ = hr.choice(NAMES)
            lines = [hr.choice(TIPS)] if hr.random() < 0.5 else [hr.choice(FLAVOUR)]
            npcs.append({'id': nid(), 'name': nm_, 'kind': 'talker', 'x': x, 'y': ih - 1 - y, 'facing': hr.choice([0, 0, 2, 3]), 'sight': 0,
                         'cap': '', 'shirt': hr.choice(['#E57373', '#64B5F6', '#81C784', '#FFD54F', '#BA68C8', '#4DB6AC']),
                         'hair': hr.choice(['#3E2723', '#5D4037', '#212121', '#FFB300', '#8D6E63', '#EEEEEE']),
                         'lines': lines, 'defeat': '', 'after': '', 'team': [], 'reward': 0, 'badge': -1, 'needBadges': 0, 'item': '', 'count': 0})
        tH = new[town]['G'].h
        interiors.append({'id': hid, 'name': '%s House' % new[town]['name'], 'theme': 'house', 'kind': 'indoor', 'rows': tpl,
                          'warps': [{'x': mat[0], 'y': mat[1], 'to': town, 'tx': dx, 'ty': tH - 1 - (dr + 1), 'face': 0}],
                          'npcs': npcs, 'signs': [], 'grass': []})
        return mat

    # door warps (outdoor side) for every building with an inside, and fix the insides' exits
    by_id = {m['id']: m for m in d['maps']}
    for tid in TOWN_IDS:
        nm = new[tid]
        tH = nm['G'].h
        door_warps = []
        for w in nm['warps']:
            if 'target' not in w: continue
            target, x, r = w['target'], w['x'], w['r']
            inside = by_id.get(target) or next((m for m in interiors if m['id'] == target), None)
            if inside is None:
                mat = new_house(target, tid, x, r, 0)
                inside = interiors[-1]
            # the inside's way out comes back to just below this door
            for iw in inside['warps']:
                if iw['to'] == tid:
                    iw['tx'], iw['ty'] = x, tH - 1 - (r + 1)
            mat = next(((iw['x'], iw['y']) for iw in inside['warps'] if iw['to'] == tid), (6, 1))
            door_warps.append({'x': x, 'r': r, 'to': target, 'tx': mat[0], 'ty': mat[1] + 1, 'face': 1})
        nm['warps'] = [w for w in nm['warps'] if 'target' not in w] + door_warps
        # building signs
        for kind, x, r in nm['doors']:
            txt = {'daycare': 'MONCUB DAY CARE - We raise your MonCubs for you!', 'tutor': 'MOVE TUTOR HOUSE - Teach your MonCubs powerful moves!',
                   'school': 'TRAINER SCHOOL - Learn the basics of battle!', 'museum': 'STONEREACH MUSEUM - The history of MonCubs.',
                   'dept': nm['name'].upper() + ' DEPARTMENT STORE - Two floors of shopping!', 'gym': None}.get(kind)
            if txt:
                sx = x - 3 if nm['G'].get(x - 3, r + 1) == '.' else x + 3
                place_sign(nm, sx, r + 1, txt)

    # ---------- write ----------
    def to_json(mid, nm, kind='outdoor'):
        G = nm['G']
        return {'id': mid, 'name': nm['name'], 'theme': nm['theme'], 'kind': kind, 'rows': G.rows(),
                'warps': [{k: v for k, v in dict(w, y=G.h - 1 - w['r']).items() if k not in ('r', 'target')} for w in nm['warps']],
                'npcs': [{k: v for k, v in dict(n, y=G.h - 1 - n['r']).items() if k not in ('r', 'done')} for n in nm['npcs']],
                'signs': [{'x': s['x'], 'y': G.h - 1 - s['r'], 'text': s['text']} for s in nm['signs']],
                'grass': nm['grass']}

    # water zones for routes and towns that now have water but didn't before (copy the nearest route's)
    for mid, nm in new.items():
        if not any('~' in row for row in nm['G'].g) or any(g['tile'] == '~' for g in nm['grass']): continue
        if mid in old and old[mid]['theme'] == 'volcanic' or nm['theme'] == 'volcanic': continue
        idx = chain.index(mid) if mid in chain else 0
        for j in list(range(idx, -1, -1)) + list(range(idx, len(chain))):
            src = new.get(chain[j]) or M.get(chain[j])
            wz = [g for g in (src['grass'] if src else []) if g['tile'] == '~']
            if wz: nm['grass'] += copy.deepcopy(wz); break

    out_maps = []
    for m in d['maps']:
        if m['id'] in new: out_maps.append(to_json(m['id'], new[m['id']]))
        else: out_maps.append(m)
    for mid in ('cave_glimmer', 'lake_mirror', 'cave_ember'):
        out_maps.append(to_json(mid, new[mid]))
    out_maps += interiors
    d['maps'] = out_maps
    d['mapVersion'] = MAP_VERSION
    # the Town Map: where every place sits (map pixels, y down), in the order the cursor visits them
    TP = {'pebble': (22, 132), 'town1': (64, 108), 'town2': (112, 108), 'town3': (146, 132), 'town4': (200, 132), 'town5': (200, 102),
          'town6': (244, 70), 'town7': (210, 40), 'town8': (160, 32), 'town12': (160, 68), 'town9': (80, 66), 'town10': (80, 30),
          'town11': (128, 16), 'town13': (286, 128)}
    RP = {'route1': [TP['pebble'], (46, 132)], 'route2': [(46, 132), (64, 132), TP['town1']], 'route3': [TP['town1'], TP['town2']],
          'route4': [TP['town2'], (112, 132), TP['town3']], 'route5': [TP['town3'], TP['town4']], 'route6': [TP['town4'], TP['town5']],
          'route7': [TP['town5'], (200, 86), (244, 86), TP['town6']], 'route8': [TP['town6'], (244, 40), TP['town7']],
          'route9': [TP['town7'], (186, 40), (186, 32), TP['town8']], 'route10': [TP['town8'], TP['town12']],
          'route16': [TP['town12'], (104, 68), TP['town9']], 'route11': [TP['town9'], TP['town10']], 'route12': [TP['town10'], (80, 16), TP['town11']],
          'route13': [TP['town2'], (112, 90), (152, 90), (152, 106)], 'route14': [TP['town2'], (152, 106), TP['town5']],
          'route15': [TP['town1'], (64, 88), TP['town9']], 'route17': [TP['town6'], (274, 76), (286, 120), TP['town13']],
          'route18': [TP['town12'], (204, 68), TP['town6']]}
    PL = {'cave_glimmer': (90, 96), 'lake_mirror': (180, 86), 'cave_ember': (62, 48), 'safari': (64, 58)}
    spots = []
    for mid in chain[:6] + ['cave_glimmer'] + chain[6:15] + ['lake_mirror'] + chain[15:] :
        if mid in TP: spots.append({'id': mid, 'town': True, 'water': False, 'path': list(TP[mid])})
        elif mid in RP: spots.append({'id': mid, 'town': False, 'water': mid in ('route17', 'route18'), 'path': [c for pt in RP[mid] for c in pt]})
        else: spots.append({'id': mid, 'town': False, 'water': False, 'path': list(PL[mid])})
        if mid == 'town9': spots.append({'id': 'safari', 'town': False, 'water': False, 'path': list(PL['safari'])})
        if mid == 'route11': spots.append({'id': 'cave_ember', 'town': False, 'water': False, 'path': list(PL['cave_ember'])})
    d['region'] = {'spots': spots, 'league': [154, 8],
                   'landmarks': [{'id': 'eventide_hideout', 'x': 208, 'y': 126}, {'id': 'tower_1f', 'x': 208, 'y': 96}, {'id': 'spire_1f', 'x': 90, 'y': 26}]}

    # ---------- checks ----------
    problems = []
    ids = {m['id']: m for m in out_maps}
    for m in out_maps:
        rows = m['rows']; H = len(rows)
        G = Grid(len(rows[0]), H); G.g = [list(r) for r in rows]
        for w in m['warps']:
            t = ids.get(w['to'])
            if not t: problems.append(('missing map', m['id'], w['to'])); continue
            tr = len(t['rows']) - 1 - w['ty']
            if not (0 <= tr < len(t['rows']) and 0 <= w['tx'] < len(t['rows'][0])) or t['rows'][tr][w['tx']] not in WALK:
                problems.append(('bad warp target', m['id'], w['to'], w['tx'], w['ty']))
        if m['kind'] == 'outdoor' and m['id'] in new:
            starts = [(w['x'], H - 1 - w['y']) for w in m['warps'] if w.get('edge') or m['id'].startswith('cave')]
            seen = reach(G, starts[:1], surf=m['id'] in ('route15', 'route17')) if starts else set()
            seen_s = reach(G, starts[:1], surf=True) if starts else set()
            for w in m['warps']:
                if (w['x'], H - 1 - w['y']) not in seen: problems.append(('unreachable warp', m['id'], w['to']))
            for n in m['npcs']:
                x, r = n['x'], H - 1 - n['y']
                S = seen_s if n.get('surfOnly') else seen
                if G.get(x, r) not in WALK and G.get(x, r) != '~':
                    problems.append(('npc on wall', m['id'], n['name'], x, r, G.get(x, r)))
                if not any(p in S for p in neighbors4(x, r)) and (x, r) not in S:
                    problems.append(('npc unreachable', m['id'], n['name'], x, r))
    for p in problems[:40]: print("PROBLEM", p)
    json.dump(d, open(MAPS, 'w'), indent=0)
    print("rebuilt %d maps, added %d, %d problems" % (len(new) - 4, 4 + len(interiors), len(problems)))
    for mid in ('town2', 'route3', 'cave_glimmer'):
        print(mid); print('\n'.join(ids[mid]['rows']))


if __name__ == '__main__':
    main()
