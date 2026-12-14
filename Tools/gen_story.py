"""Team Eventide: the villains and the story of the MonCubs region.

Run from the project folder AFTER the other generators (gen_region -> gen_houses -> gen_content -> gen_story):
    python Tools/gen_story.py
Safe to run again: it removes everything it added before (NPC ids 9000+, its own maps) and rebuilds.

Story flags (saved in the save file) drive everything:
    met_eventide      beat the first grunt on Route 2
    coral_done        drove off the grunts in Coralport
    hideout_done      beat Admin Hemlock in the Eventide Hideout (Emberfall)
    tower_done        beat Admin Morrow at the Sparkton Broadcast Tower
    met_vesper        heard Master Vesper's speech at the tower
    frost_done        stopped the grunts on Route 9
    hemlock2_done     beat Admin Hemlock again in Mistvale
    spire_1f_done     beat Admin Morrow at the Umbral Spire
    vesper_beaten     beat Master Vesper at the summit
    spire_done        calmed Nocturnis (caught or defeated) - Eventide is finished

NPC fields this adds (the game reads them): needFlag (only shown once the flag is set), hideFlag (hidden once set),
setFlag (set when beaten / talked to), showBadges (only shown with at least this many badges).
Kinds: "talker" with setFlag == hideFlag leaves right after talking; "legend" is a legendary MonCub you can battle.
"""
import json, os, random
from collections import deque

HERE = os.path.dirname(os.path.abspath(__file__))
MAPS = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources', 'maps.json')

# --- Team Eventide's signature MonCubs (like Team Rocket's Zubat, Koffing and Ekans) ---
DUSKKIN, DUSKWING, DUSKMAW = 253, 254, 255          # Dark
VENOMBUD, VENOMSNOUT, VENOMGUARD = 130, 131, 132    # Poison/Dark
WISPPIP, WISPTAIL, WISPHEART = 234, 235, 236        # Ghost
UMBRAPIP, UMBRAHORN, UMBRAMAW = 262, 263, 264       # Dark/Flying
TOXITITAN = 134                                     # Admin Hemlock's ace (Poison)
MIREHEART = 137                                     # Poison/Water
HAUNTCLAW, HAUNTHEART = 225, 226                    # Admin Morrow's ace (Ghost/Dark)
HOLLOWCREST = 229                                   # Ghost/Dark
MURKFURY = 270                                      # Master Vesper's ace (Dark)
NOCTURNIS = 311                                     # the legendary of the Long Night (Ghost/Dark)

GRUNT = {"cap": "#1B1530", "shirt": "#3D2E6B", "hair": "#2B2B2B"}
HEMLOCK = {"cap": "", "shirt": "#5A2D82", "hair": "#7CB342"}
MORROW = {"cap": "", "shirt": "#2E2347", "hair": "#B0BEC5"}
VESPER = {"cap": "", "shirt": "#140C26", "hair": "#E0E0E0"}
CASS = {"cap": "#1565C0", "shirt": "#E8EEF5", "hair": "#8D6E63"}
HAZEL = {"cap": "", "shirt": "#FFFFFF", "hair": "#6D4C41"}

nid = 9000


def team(*pairs):
    return [{"id": s, "level": l} for s, l in pairs]


def npc(name, kind, x, y, look, lines, facing=0, sight=0, defeat="", after="", tm=None, reward=0, need="", hide="", setf="",
        show=0, item="", count=0):
    global nid
    nid += 1
    return {"id": nid, "name": name, "kind": kind, "x": x, "y": y, "facing": facing, "sight": sight,
            "cap": look.get("cap", ""), "shirt": look.get("shirt", ""), "hair": look.get("hair", ""),
            "lines": lines, "defeat": defeat, "after": after, "team": tm or [], "reward": reward, "badge": -1,
            "needBadges": 0, "item": item, "count": count, "needFlag": need, "hideFlag": hide, "setFlag": setf,
            "showBadges": show, "story": True}


def grunt(x, y, tm, lines, defeat, after, facing=0, sight=3, need="", hide="", setf="", show=0, name="Eventide Grunt"):
    lv = max(t["level"] for t in tm)
    return npc(name, "trainer", x, y, GRUNT, lines, facing, sight, defeat, after, tm, lv * 35, need, hide, setf, show)


# ------------------------------------------------------------------ the story's own maps
def check_rows(rows):
    w = len(rows[0])
    for r in rows:
        assert len(r) == w, (r, len(r), w)
    return rows


# Interior tiles: w wall, z machine, b shelf, k statue/altar, n cage, g crate, A table, U plant, O window, o floor, E exit mat, x stairs
HIDEOUT = check_rows([
    "wwwwwwwwwwwwwwwwwwwww",
    "wzzbbzzwnnnnnwzzkzzzw",
    "woooooowooooowoooooow",
    "wogoooooooooooooooogw",
    "woooooowooooowoooooow",
    "wwwowwwwwwowwwwwwowww",
    "wooooooooooooooooooow",
    "wogogooooooooooooogow",
    "woooooooooEooooooooow",
    "wwwwwwwwwwwwwwwwwwwww",
])
TOWER_1F = check_rows([
    "wwwwwwwwwwwwwww",
    "wzzbbwzzzwbbzzw",
    "woooooooooooxow",
    "woooAAAooooooow",
    "wooooooooooooow",
    "wUoooooooooooUw",
    "wooooooEoooooow",
    "wwwwwwwwwwwwwww",
])
TOWER_2F = check_rows([
    "wwwwwwwwwwwwwww",
    "wzzzzzOzzzzzzzw",
    "wooooooooooooxw",
    "woogoooooooogow",
    "wooooooooooooow",
    "wwwwwwwwwwwwwww",
])
SPIRE_1F = check_rows([
    "wwwwwwwwwwwwwwwww",
    "wzzzwwwwxwwwwzzzw",
    "wooowooooooowooow",
    "wooooooooooooooow",
    "wogoowooooowoogow",
    "wooooooooooooooow",
    "wooooooooooooooow",
    "woooooooEooooooow",
    "wwwwwwwwwwwwwwwww",
])
SUMMIT = check_rows([
    "wwwwwwwwwwwwwww",
    "wwwwwwkkkwwwwww",
    "wooooooooooooow",
    "wooooooooooooow",
    "wooooooooooooow",
    "wooooooooooooxw",
    "wwwwwwwwwwwwwww",
])


def fixlen(rows, w):
    out = []
    for r in rows:
        r = r[:w]
        if len(r) < w:
            r = r[:-1] + "o" * (w - len(r)) + "w"
        out.append(r)
    return out


def cell(rows, x, y):
    H = len(rows)
    return rows[H - 1 - y][x]


def find_tile(rows, ch):
    H = len(rows)
    for r, row in enumerate(rows):
        for c, t in enumerate(row):
            if t == ch:
                return c, H - 1 - r
    raise ValueError(ch)


WALK = set('.,;:"=SBFEoux')


def reachable(m, start, goal, extra_block=()):
    rows = m["rows"]
    H, W = len(rows), len(rows[0])
    # people who step aside later (badge guards, story blockers) don't count as walls
    blocked = {(n["x"], n["y"]) for n in m["npcs"] if n["kind"] not in ("pickup", "gate") and not n.get("showBadges") and not n.get("hideFlag")} | set(extra_block)
    seen = {start}
    q = deque([start])
    while q:
        x, y = q.popleft()
        if (x, y) == goal:
            return True
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < W and 0 <= ny < H and (nx, ny) not in seen and (cell(rows, nx, ny) in WALK or (nx, ny) == goal):
                if (nx, ny) in blocked and (nx, ny) != goal:
                    continue
                seen.add((nx, ny))
                q.append((nx, ny))
    return False


def free_spot(m, near, avoid=()):
    """The closest walkable, empty tile to `near` that doesn't cut any path."""
    rows = m["rows"]
    H, W = len(rows), len(rows[0])
    taken = {(n["x"], n["y"]) for n in m["npcs"]} | {(w["x"], w["y"]) for w in m.get("warps", [])} | {(s["x"], s["y"]) for s in m.get("signs", [])} | set(avoid)
    cands = sorted(((abs(x - near[0]) + abs(y - near[1]), x, y) for y in range(1, H - 1) for x in range(1, W - 1)
                    if cell(rows, x, y) in ".oSF" and (x, y) not in taken))
    warps = [(w["x"], w["y"]) for w in m.get("warps", [])]
    for _, x, y in cands:
        ok = all(reachable(m, warps[0], w, extra_block=[(x, y)]) for w in warps[1:]) if len(warps) > 1 else True
        if ok:
            return x, y
    raise RuntimeError("no free spot in " + m["id"])


def interior(mid, name, theme, rows):
    return {"id": mid, "name": name, "theme": theme, "kind": "indoor", "rows": rows, "warps": [], "npcs": [], "signs": [], "grass": [], "story": True}


def take_house(maps, d, town, k_pick="last"):
    """Turn one of a town's houses into a story building. Returns (door x, door y)."""
    houses = sorted([m for m in d["maps"] if m["id"].startswith("house_%s_" % town)], key=lambda m: int(m["id"].rsplit("_", 1)[1]))
    h = houses[-1] if k_pick == "last" else houses[0]
    t = maps[town]
    w = next(w for w in t["warps"] if w["to"] == h["id"])
    t["warps"].remove(w)
    d["maps"].remove(h)
    return w["x"], w["y"]


def link(outside, door, inside, mat_face_up=True):
    """Door on the outside map <-> the E mat inside."""
    mx, my = find_tile(inside["rows"], "E")
    outside["warps"].append({"x": door[0], "y": door[1], "to": inside["id"], "tx": mx, "ty": my + 1, "face": 1})
    inside["warps"].append({"x": mx, "y": my, "to": outside["id"], "tx": door[0], "ty": door[1] - 1, "face": 0})


def stairs(a, b):
    ax, ay = find_tile(a["rows"], "x")
    bx, by = find_tile(b["rows"], "x")
    a["warps"].append({"x": ax, "y": ay, "to": b["id"], "tx": bx - 1, "ty": by, "face": 3})
    b["warps"].append({"x": bx, "y": by, "to": a["id"], "tx": ax - 1 if cell(a["rows"], ax - 1, ay) in WALK else ax, "ty": ay - 1 if cell(a["rows"], ax - 1, ay) not in WALK else ay, "face": 0})


def route_spot(m, frac, side=1):
    """A tile just beside the route's path, about `frac` of the way along, facing the path."""
    rows = m["rows"]
    H, W = len(rows), len(rows[0])
    target = int(W * frac)
    best = None
    for y in range(1, H - 1):
        for x in range(max(1, target - 6), min(W - 1, target + 6)):
            if cell(rows, x, y) == "=" and cell(rows, x, y + side) in ".":
                d_ = abs(x - target)
                if best is None or d_ < best[0]:
                    best = (d_, x, y + side)
    if best is None:
        return free_spot(m, (target, H // 2)), 0
    return (best[1], best[2]), (0 if side == 1 else 1)


def main():
    global nid
    d = json.load(open(MAPS))
    # ---- undo a previous run ----
    d["maps"] = [m for m in d["maps"] if not m.get("story")]
    for m in d["maps"]:
        m["npcs"] = [n for n in m["npcs"] if not n.get("story")]
        m["warps"] = [w for w in m["warps"] if w["to"] not in ("eventide_hideout", "tower_1f", "spire_1f")]
    # gen_story takes over three houses; if they're missing, gen_houses needs to run first
    maps = {m["id"]: m for m in d["maps"]}

    # ================= ACT 1: Route 2 - first meeting =================
    r2 = maps["route2"]
    (gx, gy), gf = route_spot(r2, 0.55, 1)
    r2["npcs"].append(grunt(gx, gy, team((DUSKKIN, 7), (VENOMBUD, 7)),
        ["Hey, you! This route is closed for Team Eventide business.", "We're... collecting wild MonCubs. For their own good!",
         "And that MonCub of yours looks like it needs 'collecting' too!"],
        "What?! Beaten by a kid who just got a MonCub?", "Laugh while you can. When night falls, it falls for everyone.",
        facing=gf, sight=4, setf="met_eventide"))
    kid = free_spot(r2, (gx - 2, gy))
    r2["npcs"].append(npc("Scared Kid", "talker", kid[0], kid[1], {"cap": "", "shirt": "#FFB74D", "hair": "#5D4037"},
        ["Th-those people in the dark coats tried to grab my Wisppip!", "They said their 'Master' needs every MonCub in the region..."],
        hide="met_eventide"))
    r2["npcs"].append(npc("Scared Kid", "talker", kid[0], kid[1], {"cap": "", "shirt": "#FFB74D", "hair": "#5D4037"},
        ["You chased them off! Thank you!", "They called themselves Team Eventide. I've never been so scared..."],
        need="met_eventide"))
    cass = free_spot(r2, (gx + 3, gy))
    r2["npcs"].append(npc("Ranger Cass", "talker", cass[0], cass[1], CASS,
        ["Nice battling back there! I'm Cass, a MonCub Ranger.", "I've been tailing Team Eventide for weeks. They steal MonCubs and dig up old ruins.",
         "Something big is going on. If you run into them again... be careful. I'll be around."],
        need="met_eventide", hide="met_cass", setf="met_cass"))

    # ================= Willowmere: rumours =================
    t1 = maps["town1"]
    p = free_spot(t1, (12, 10))
    t1["npcs"].append(npc("Worried Mom", "talker", p[0], p[1], {"cap": "", "shirt": "#F06292", "hair": "#4E342E"},
        ["Have you seen the people in dark violet coats? They were in the woods last night with lanterns.",
         "They kept talking about 'the Long Night'. It gave me the shivers."]))

    # ================= ACT 2: Coralport - the first Dusk Shard =================
    t3 = maps["town3"]
    a = free_spot(t3, (14, 4))
    t3["npcs"].append(grunt(a[0], a[1], team((VENOMBUD, 15), (DUSKKIN, 16)),
        ["Keep away from the shrine! The Dusk Shard belongs to Team Eventide now!"],
        "No way! Admin Hemlock is going to be furious...", "We already sent the shard to Emberfall. Go cry about it.",
        facing=1, sight=3, show=1, setf="coral_grunt1"))
    b = free_spot(t3, (a[0] + 3, a[1]))
    t3["npcs"].append(grunt(b[0], b[1], team((UMBRAPIP, 16), (WISPPIP, 16)),
        ["You beat my partner? Then you'll have to deal with me!"],
        "Retreat! Retreat to the hideout!", "Our hideout in Emberfall is a secret! ...Oops.",
        facing=1, sight=3, show=1, setf="coral_done"))
    s = free_spot(t3, (8, 3))
    t3["npcs"].append(npc("Old Sailor", "talker", s[0], s[1], {"cap": "#263238", "shirt": "#90A4AE", "hair": "#ECEFF1"},
        ["Ever heard of the Long Night, youngster? My grandpa told me the tale.",
         "Long ago, a MonCub called Nocturnis swallowed the sun. The region was dark for a hundred years.",
         "Then Solarmane rose from the mountains, and the day came back.",
         "The shrine here kept a shard of that old darkness. A Dusk Shard. Or it did, until last night..."]))
    c = free_spot(t3, (20, 6))
    t3["npcs"].append(npc("Ranger Cass", "talker", c[0], c[1], CASS,
        ["You drove them off! But they got away with the Dusk Shard.", "There are four Dusk Shards hidden around the region. Together they can wake Nocturnis.",
         "Team Eventide's leader wants the Long Night back. I don't know why yet.",
         "One of those grunts let slip a hideout in Emberfall. I'll scout ahead. Win your next badge and meet me there!"],
        need="coral_done"))

    # ================= ACT 3: Emberfall - the Eventide Hideout =================
    t4 = maps["town4"]
    door = take_house(maps, d, "town4")
    hide = interior("eventide_hideout", "Eventide Hideout", "hideout", HIDEOUT)
    d["maps"].append(hide)
    link(t4, door, hide)
    hide["npcs"] += [
        grunt(3, 5, team((DUSKWING, 20), (VENOMSNOUT, 20)), ["Intruder! How did you find our hideout?!"], "Gah! Somebody stop this kid!",
              "The caged MonCubs? They're 'volunteers'. Ha!", facing=0, sight=3),
        grunt(9, 6, team((WISPTAIL, 21)), ["Not one step further! This is a restricted area!"], "Restricted... from me, apparently.",
              "Admin Hemlock is in the back room. She's really scary.", facing=3, sight=4),
        grunt(6, 3, team((UMBRAHORN, 21), (DUSKWING, 21)), ["You'll never reach the Admin!"], "...You reached me, at least.",
              "Every MonCub we catch is for Master Vesper's great plan.", facing=2, sight=3),
        grunt(16, 3, team((VENOMSNOUT, 22)), ["The Admin's busy! Get lost!"], "Ugh! She's gonna blame me for this.",
              "Our Master says darkness will make every MonCub calm and obedient.", facing=3, sight=3),
        npc("Admin Hemlock", "trainer", 17, 7, HEMLOCK,
            ["Well, well. The little hero from Coralport.", "I am Hemlock, Admin of Team Eventide. Do you know what poison teaches, child?",
             "Patience. The Long Night has waited a thousand years. It can wait for me to crush you."],
            facing=0, sight=0, defeat="...You're stronger than you look. Fine. I'll remember your face.",
            after="Keep your little victory. The Ember Shard is already on its way to Master Vesper.",
            tm=team((VENOMSNOUT, 23), (UMBRAHORN, 23), (TOXITITAN, 25)), reward=2500, setf="hideout_done"),
        npc("Caged Duskkin", "talker", 9, 7, {"cap": "", "shirt": "#3949AB", "hair": "#000000"},
            ["The cages are open now. A little Duskkin peeks out and scampers away to freedom!"], need="hideout_done", hide="freed", setf="freed"),
        npc("Ranger Cass", "gift", 11, 6, CASS,
            ["You beat an Admin! Every MonCub in those cages is free now.", "The Rangers want you to have this. You've earned it."],
            after="Eventide's next target is Sparkton. Something about a broadcast... Let's not let them get on the air!",
            need="hideout_done", item="full_restore", count=2),
    ]
    p = free_spot(t4, (door[0] - 3, door[1] - 1))
    t4["npcs"].append(npc("Miner", "talker", p[0], p[1], {"cap": "#FFB300", "shirt": "#795548", "hair": "#3E2723"},
        ["See that house with the dark windows? Folks in violet coats go in, but they never come out the front.", "Must be a tunnel down to the old mines."],
        hide="hideout_done"))
    t4["npcs"].append(grunt(30, 10, team((DUSKWING, 22), (VENOMSNOUT, 22)),
        ["Road's closed. Team Eventide is 'inspecting' it.", "Want to pass? Ha! Go bother the Admin in our hideout first. If you can find it."],
        "Fine, fine! But you still can't pass until the Admin says so!", "Road's closed till the Admin says otherwise.",
        facing=3, sight=0, show=3, hide="hideout_done", name="Eventide Grunt"))

    # ================= ACT 4: Sparkton - the Broadcast Tower =================
    t5 = maps["town5"]
    door = take_house(maps, d, "town5")
    f1 = interior("tower_1f", "Sparkton Broadcast Tower", "lab", TOWER_1F)
    f2 = interior("tower_2f", "Broadcast Tower 2F", "lab", TOWER_2F)
    d["maps"] += [f1, f2]
    link(t5, door, f1)
    stairs(f1, f2)
    f1["npcs"] += [
        npc("Receptionist", "talker", 3, 4, {"cap": "", "shirt": "#26A69A", "hair": "#212121"},
            ["Help! Team Eventide burst in and took over the studio upstairs!", "They want to broadcast some kind of message to the whole region!"], hide="tower_done"),
        npc("Receptionist", "talker", 3, 4, {"cap": "", "shirt": "#26A69A", "hair": "#212121"},
            ["Thank you so much! We're back on the air, playing music instead of threats."], need="tower_done"),
        grunt(7, 3, team((DUSKWING, 26), (WISPTAIL, 26)), ["Visitors aren't welcome during our broadcast!"], "Our broadcast... interrupted!",
              "Master Vesper will speak to the whole region today.", facing=0, sight=3, show=3, hide="tower_done"),
        grunt(11, 4, team((UMBRAHORN, 27), (VENOMSNOUT, 27)), ["The studio is upstairs, and you're not going!"], "Upstairs is... that way. Ugh.",
              "Admin Morrow is guarding the microphone.", facing=3, sight=3, show=3, hide="tower_done"),
    ]
    f2["npcs"] += [
        grunt(4, 2, team((DUSKWING, 28)), ["You again?! Hemlock warned us about you!"], "Morrow, help!",
              "We're just following orders...", facing=0, sight=2, show=3, hide="tower_done"),
        npc("Admin Morrow", "trainer", 7, 3, MORROW,
            ["Shh. Can you hear it? The hum of a whole region listening.", "I am Morrow. I don't care for poison like Hemlock. I prefer ghosts. They never argue.",
             "When the Long Night comes, every MonCub will be as quiet as mine. Let me show you."],
            facing=0, sight=0, defeat="The signal... is lost. How very loud you are.",
            after="It doesn't matter. Master Vesper already said what he needed to say.",
            tm=team((WISPTAIL, 29), (DUSKWING, 29), (HAUNTCLAW, 31)), reward=3000, show=3, setf="tower_done"),
        npc("Master Vesper", "talker", 7, 2, VESPER,
            ["So you are the child who keeps interrupting my work.", "I am Vesper, Master of Team Eventide.",
             "Look around you. Trainers chase badges. MonCubs fight until they faint. Everyone wants more, more, more.",
             "In the Long Night, it was quiet. MonCubs slept in peace, and they listened to the one who held the night.",
             "I will wake Nocturnis and bring that peace back. Every MonCub will obey... me.",
             "Hazel never understood. Tell her I said hello, if you see her. Until then, child."],
            need="tower_done", hide="met_vesper", setf="met_vesper"),
    ]
    t5["npcs"].append(grunt(30, 10, team((UMBRAHORN, 27), (DUSKWING, 27)),
        ["Nobody leaves Sparkton during the broadcast!"], "Okay, okay! But the road stays shut until the broadcast is over!",
        "Shut. Until. The broadcast. Is. Over.", facing=3, sight=0, show=4, hide="tower_done"))
    p = free_spot(t5, (door[0] - 2, door[1] - 1))
    t5["npcs"].append(npc("Reporter", "talker", p[0], p[1], {"cap": "#E53935", "shirt": "#FAFAFA", "hair": "#FFCC80"},
        ["I was about to go on air when Team Eventide stormed the Broadcast Tower!", "Somebody needs to get them out of there!"], hide="tower_done", show=3))

    # ================= Stonereach & Frostpeak: Dr. Hazel's story =================
    t7 = maps["town7"]
    p = free_spot(t7, (12, 6))
    t7["npcs"].append(npc("Historian", "talker", p[0], p[1], {"cap": "", "shirt": "#8D6E63", "hair": "#BDBDBD"},
        ["The carvings in these mountains show two great MonCubs: one that swallows the sun, and one that brings it back.",
         "Nocturnis and Solarmane. Night and day. One can't exist without the other, they say."]))
    t8 = maps["town8"]
    p = free_spot(t8, (16, 6))
    t8["npcs"].append(npc("Dr. Hazel", "talker", p[0], p[1], HAZEL,
        ["There you are! I came all the way up here when I heard about the broadcast.", "Vesper... I knew that voice the moment I heard it.",
         "Years ago we studied the Long Night legend together, in my lab in Pebble Town.",
         "He became obsessed with the idea that darkness could make MonCubs obey. I told him a bond can't be forced. He never forgave me.",
         "If he gets all four Dusk Shards, he'll try to wake Nocturnis at the Umbral Spire. Please, stop him."],
        need="met_vesper"))
    r9 = maps["route9"]
    (gx, gy), gf = route_spot(r9, 0.4, 1)
    r9["npcs"].append(grunt(gx, gy, team((DUSKMAW, 32), (VENOMGUARD, 32)), ["The Frost Shard is ours! Out of the way!"],
                            "My hands are too cold to throw orbs properly!", "Brr... the Master better appreciate this.",
                            facing=gf, sight=4, need="met_vesper"))
    (gx2, gy2), gf2 = route_spot(r9, 0.7, 1)
    r9["npcs"].append(grunt(gx2, gy2, team((WISPHEART, 34), (UMBRAHORN, 33)), ["That's the last shard we need! You can't stop us now!"],
                            "No... we were so close!", "Doesn't matter. The shard's already gone to the Spire.",
                            facing=gf2, sight=4, need="met_vesper", setf="frost_done"))

    # ================= Mistvale: Hemlock's rematch =================
    t9 = maps["town9"]
    p = free_spot(t9, (16, 5))
    t9["npcs"].append(npc("Admin Hemlock", "trainer", p[0], p[1], HEMLOCK,
        ["We meet again. I've been brewing something special for you.", "The fog here hides everything. Even your defeat."],
        facing=0, sight=0, defeat="...Again? How?!", after="Go on to Drakespire, then. The Spire has already risen. You're too late.",
        tm=team((VENOMGUARD, 38), (UMBRAMAW, 38), (MIREHEART, 39), (TOXITITAN, 40)), reward=4000, show=6, setf="hemlock2_done"))
    q = free_spot(t9, (p[0] + 3, p[1]))
    t9["npcs"].append(npc("Ranger Cass", "talker", q[0], q[1], CASS,
        ["You beat Hemlock again! She won't be poisoning anything for a while.", "Bad news, though: a black tower rose out of the ground near Drakespire overnight.",
         "The Umbral Spire. Vesper is up there with all four Dusk Shards. Earn your last badge and let's end this."],
        need="hemlock2_done"))
    r = free_spot(t9, (8, 8))
    t9["npcs"].append(npc("Fortune Teller", "talker", r[0], r[1], {"cap": "#6A1B9A", "shirt": "#AB47BC", "hair": "#212121"},
        ["I see... a long shadow over the mountains. And a small light walking straight into it.", "That light is you, I think."]))

    # ================= FINALE: Drakespire - the Umbral Spire =================
    t10 = maps["town10"]
    door = take_house(maps, d, "town10")
    s1 = interior("spire_1f", "Umbral Spire", "spire", SPIRE_1F)
    s2 = interior("spire_summit", "Umbral Spire Summit", "spire", SUMMIT)
    d["maps"] += [s1, s2]
    link(t10, door, s1)
    stairs(s1, s2)
    sx, sy = find_tile(s1["rows"], "x")
    s1["npcs"] += [
        grunt(2, 5, team((DUSKMAW, 42), (VENOMGUARD, 42)), ["The Spire belongs to Team Eventide!"], "The shadows... they didn't protect me!",
              "The Master is waiting at the summit.", facing=0, sight=3),
        grunt(14, 5, team((WISPHEART, 43), (UMBRAMAW, 43)), ["You're too late! The ritual has begun!"], "But... the ritual...",
              "Can you feel it? The air is getting colder.", facing=0, sight=3),
        grunt(4, 2, team((DUSKMAW, 43), (WISPHEART, 44)), ["Turn back while the sun still shines!"], "Maybe I'm on the wrong side...",
              "I joined because I wanted my MonCubs to be safe. Is this really safe?", facing=2, sight=4),
        npc("Admin Morrow", "trainer", sx - 1, sy - 1, MORROW,
            ["Quiet now. The Master is about to wake an old friend.", "My ghosts and I will not let you disturb him."],
            facing=2, sight=1, defeat="...How loud. How very, very loud.",
            after="Go up, then. See what your noise can do against the Long Night.",
            tm=team((WISPHEART, 44), (DUSKMAW, 44), (HOLLOWCREST, 45), (HAUNTHEART, 46)), reward=4500, setf="spire_1f_done"),
    ]
    s2["npcs"] += [
        npc("Master Vesper", "trainer", 7, 4, VESPER,
            ["So. Hazel's little champion climbs the Spire.", "Behind me, Nocturnis is stirring. Four shards, one heartbeat, and the sun goes out.",
             "You fight beside your MonCubs because they like you. How fragile. Mine fight because they must.",
             "Let me show you the strength of the Long Night!"],
            facing=0, sight=0, defeat="Impossible... a child, and MonCubs that fight because they want to...",
            after="",
            tm=team((UMBRAMAW, 46), (VENOMGUARD, 47), (WISPHEART, 47), (DUSKMAW, 48), (HOLLOWCREST, 49), (MURKFURY, 50)),
            reward=8000, setf="vesper_beaten", hide="vesper_beaten"),
        npc("Master Vesper", "talker", 4, 3, VESPER,
            ["No... the shards are cracking! Nocturnis isn't listening to me!", "It won't obey... It was never going to obey, was it?",
             "Child... please. Calm it down before the night swallows everything."],
            need="vesper_beaten", hide="spire_done"),
        npc("Nocturnis", "legend", 7, 4, {"cap": "", "shirt": "", "hair": ""},
            ["The air goes cold. A shape made of night opens its eyes.", "Nocturnis, the MonCub of the Long Night, is awake... and furious!"],
            tm=team((NOCTURNIS, 50)), need="vesper_beaten", hide="spire_done", setf="spire_done"),
        npc("Ranger Cass", "talker", 10, 3, CASS,
            ["You did it! Nocturnis is calm, and the sky over Drakespire is blue again.", "The Rangers are taking Vesper and his Admins in. Team Eventide is finished.",
             "Vesper kept saying, 'they were never going to obey.' I think he finally understood what Hazel meant.",
             "The road to Summit City is open. Go show the League what a real bond looks like!"],
            need="spire_done"),
    ]
    t10["npcs"].append(grunt(30, 10, team((DUSKMAW, 44), (UMBRAMAW, 44)),
        ["The road to Summit City is sealed by order of Master Vesper!", "Nobody reaches the League while the Long Night is coming."],
        "You can beat me, but the road stays sealed!", "Only the Master can open this road.",
        facing=3, sight=0, show=8, hide="spire_done"))
    p = free_spot(t10, (door[0] - 2, door[1] - 1))
    t10["npcs"].append(npc("Drakespire Elder", "talker", p[0], p[1], {"cap": "", "shirt": "#5D4037", "hair": "#FAFAFA"},
        ["That black tower appeared overnight, right where the old shrine used to be.", "The legend says Nocturnis sleeps beneath it. Whoever wakes it had better be ready."],
        hide="spire_done"))

    # ================= Epilogue =================
    t11 = maps["town11"]
    p = free_spot(t11, (10, 6))
    t11["npcs"].append(npc("Cheering Fan", "talker", p[0], p[1], {"cap": "#FDD835", "shirt": "#42A5F5", "hair": "#6D4C41"},
        ["Did you hear? A young trainer stopped Team Eventide at the Umbral Spire!", "Wait... was that YOU?! Can I have your autograph?"], need="spire_done"))
    pb = maps["pebble"]
    p = free_spot(pb, (10, 8))
    pb["npcs"].append(npc("Neighbor", "talker", p[0], p[1], {"cap": "", "shirt": "#AED581", "hair": "#FFE082"},
        ["Dr. Hazel has been worried sick ever since that broadcast. She says she knew the man in charge...", "I hope everything turns out alright."],
        need="met_vesper", hide="spire_done"))

    # ---- checks: every story NPC stands on a walkable tile and nothing blocks a warp ----
    maps = {m["id"]: m for m in d["maps"]}
    for m in d["maps"]:
        for n in m["npcs"]:
            if n.get("story"):
                c_ = cell(m["rows"], n["x"], n["y"])
                assert c_ in WALK or c_ in ".", (m["id"], n["name"], c_, n["x"], n["y"])
        for w in m["warps"]:
            assert w["to"] in maps, (m["id"], w)
            dest = maps[w["to"]]
            assert cell(dest["rows"], w["tx"], w["ty"]) in WALK, (m["id"], "->", w["to"], w["tx"], w["ty"], cell(dest["rows"], w["tx"], w["ty"]))
    json.dump(d, open(MAPS, "w"), indent=0)
    story_npcs = sum(1 for m in d["maps"] for n in m["npcs"] if n.get("story"))
    print("story NPCs: %d   story maps: %d" % (story_npcs, sum(1 for m in d["maps"] if m.get("story"))))


if __name__ == "__main__":
    main()
