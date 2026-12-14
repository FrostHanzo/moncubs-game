"""Moves, learnsets, LMs (Learn Moves), items and items on the ground.

Run from the project folder AFTER gen_moncubs.py / gen_region.py / gen_houses.py:
    python Tools/gen_content.py

Safe to run again: it rebuilds everything it adds.
  - moncubs.json: adds ~130 new moves (with effects), bigger level-up learnsets, and which LMs each MonCub can learn
  - items.json:   ~370 extra items (orbs, medicine, berries, held items, stones, treasures, LMs...)
  - maps.json:    items lying on the ground on routes and in towns

Move effects ("effect", with "chance" % and "amount" stages):
  brn psn par slp frz        give the target a status condition
  flinch                     target loses its turn if it hasn't moved yet
  atk+ def+ spd+ crit+       raise your own stat by `amount`; bulk = atk+def, dance = atk+spd
  foeatk- foedef- foespd-    lower the target's stat by `amount`
  heal                       restore half your HP
  drain                      heal half the damage dealt
  recoil                     take `chance`% of the damage dealt
  priority                   always goes first
  highcrit                   critical hits more likely
  twice                      hits twice
Power 0 = a status move.
"""
import json, os, random

HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, '..', 'Assets', 'Game', 'Resources')
DEX = os.path.join(RES, 'moncubs.json')
MAPS = os.path.join(RES, 'maps.json')
ITEMS = os.path.join(RES, 'items.json')

# ------------------------------------------------------------------ moves
# (name, power, accuracy, effect, chance, amount)
NEW_MOVES = {
    "Normal": [("Pounce", 50, 100, "", 0, 0), ("Rally Cry", 0, 100, "atk+", 100, 1), ("Stiffen", 0, 100, "def+", 100, 2),
               ("Lullaby Hum", 0, 60, "slp", 100, 0), ("Blinding Grin", 0, 100, "foeatk-", 100, 1), ("Rapid Rush", 40, 100, "priority", 0, 0),
               ("Belly Flop", 85, 100, "par", 30, 0), ("Full Charge", 110, 90, "recoil", 25, 0), ("Catnap", 0, 100, "heal", 100, 0)],
    "Fire": [("Cinder Spit", 55, 100, "brn", 10, 0), ("Coal Chomp", 65, 95, "brn", 10, 0), ("Rolling Blaze", 75, 100, "brn", 10, 0),
             ("Firestream", 90, 100, "brn", 10, 0), ("Smolder Gaze", 0, 85, "brn", 100, 0), ("Stoke Up", 0, 100, "atk+", 100, 2),
             ("Blazing Crash", 120, 90, "recoil", 33, 0)],
    "Water": [("Ripple Shot", 40, 100, "priority", 0, 0), ("Bubble Burst", 65, 100, "foespd-", 20, 1), ("Undertow", 75, 100, "flinch", 20, 0),
              ("Riptide", 90, 100, "", 0, 0), ("Tide Pool", 0, 100, "heal", 100, 0), ("Shell Up", 0, 100, "def+", 100, 2),
              ("Tsunami Slam", 110, 80, "", 0, 0)],
    "Grass": [("Sap Sip", 40, 100, "drain", 0, 0), ("Root Drain", 75, 100, "drain", 0, 0), ("Spore Cloud", 0, 75, "slp", 100, 0),
              ("Itch Powder", 0, 75, "par", 100, 0), ("Pod Blast", 80, 100, "", 0, 0), ("Bramble Whip", 90, 100, "highcrit", 0, 0),
              ("Petal Gale", 110, 90, "", 0, 0), ("Photo Bloom", 0, 100, "heal", 100, 0)],
    "Electric": [("Zip Zap", 40, 100, "priority", 0, 0), ("Charge Bolt", 65, 100, "par", 30, 0), ("Static Field", 0, 90, "par", 100, 0),
                 ("Coil Charge", 0, 100, "spd+", 100, 2), ("Volt Snap", 75, 100, "flinch", 20, 0), ("Arc Strike", 90, 100, "par", 10, 0),
                 ("Storm Lance", 120, 70, "par", 30, 0)],
    "Ice": [("Sleet Dart", 40, 100, "priority", 0, 0), ("Chill Breath", 45, 100, "frz", 10, 0), ("Snowball", 55, 100, "foespd-", 30, 1),
            ("Rime Chomp", 65, 95, "frz", 10, 0), ("Glacial Beam", 90, 100, "frz", 10, 0), ("Ice Armor", 0, 100, "def+", 100, 2),
            ("Blizzard Howl", 110, 70, "frz", 10, 0)],
    "Fighting": [("Counter Jab", 40, 100, "priority", 0, 0), ("Palm Strike", 60, 100, "flinch", 20, 0), ("Rising Uppercut", 75, 100, "highcrit", 0, 0),
                 ("Vital Drain", 75, 100, "drain", 0, 0), ("Focus Breath", 0, 100, "crit+", 100, 2), ("Iron Stance", 0, 100, "bulk", 100, 1),
                 ("Knee Smash", 100, 90, "recoil", 25, 0)],
    "Poison": [("Smog Puff", 30, 70, "psn", 40, 0), ("Barb Shot", 25, 100, "twice", 0, 0), ("Corrode", 70, 100, "foedef-", 30, 1),
               ("Venom Spray", 0, 90, "psn", 100, 0), ("Toxic Wave", 90, 100, "psn", 30, 0), ("Ooze Bomb", 110, 80, "psn", 30, 0),
               ("Acid Armor Up", 0, 100, "def+", 100, 2)],
    "Ground": [("Dust Kick", 40, 100, "foespd-", 100, 1), ("Quake Stomp", 60, 100, "flinch", 30, 0), ("Femur Smash", 65, 85, "flinch", 10, 0),
               ("Rock Burrow", 80, 100, "", 0, 0), ("Sand Veil", 0, 100, "def+", 100, 2), ("Seismic Roar", 100, 100, "", 0, 0),
               ("Mudslide", 90, 85, "foespd-", 30, 1)],
    "Flying": [("Wing Flap", 35, 100, "priority", 0, 0), ("Gale Slice", 60, 95, "highcrit", 0, 0), ("Updraft", 0, 100, "spd+", 100, 2),
               ("Fluff Down", 0, 100, "foeatk-", 100, 2), ("Sky Lance", 90, 100, "", 0, 0), ("Perch Rest", 0, 100, "heal", 100, 0),
               ("Dive Bomb", 110, 100, "recoil", 33, 0), ("Hurricane Spin", 110, 70, "flinch", 30, 0)],
    "Psychic": [("Mind Jab", 50, 100, "", 0, 0), ("Hypno Wave", 0, 60, "slp", 100, 0), ("Mind Shield", 0, 100, "def+", 100, 2),
                ("Dream Drain", 70, 100, "drain", 0, 0), ("Psyburst", 90, 100, "foedef-", 10, 1), ("Inner Calm", 0, 100, "heal", 100, 0),
                ("Telekinetic Crush", 100, 90, "", 0, 0)],
    "Bug": [("Sting Swarm", 25, 100, "twice", 0, 0), ("Silk Bind", 0, 95, "foespd-", 100, 2), ("Buzz Bite", 60, 100, "flinch", 10, 0),
            ("Sap Bite", 70, 100, "drain", 0, 0), ("Hard Shell", 0, 100, "def+", 100, 2), ("Swarm Charge", 90, 100, "", 0, 0),
            ("Megapincer", 110, 85, "highcrit", 0, 0)],
    "Rock": [("Grit Toss", 45, 100, "foespd-", 30, 1), ("Rock Fist", 60, 100, "", 0, 0), ("Crystal Shard", 75, 100, "highcrit", 0, 0),
             ("Stone Wall", 0, 100, "def+", 100, 2), ("Rockfall", 90, 90, "flinch", 20, 0), ("Sandstone Lance", 85, 100, "", 0, 0),
             ("Boulder Crash", 120, 80, "recoil", 33, 0)],
    "Ghost": [("Ghost Step", 40, 100, "priority", 0, 0), ("Eerie Wail", 0, 100, "foedef-", 100, 2), ("Haunted Lull", 0, 60, "slp", 100, 0),
              ("Wisp Flame", 0, 85, "brn", 100, 0), ("Spirit Drain", 75, 100, "drain", 0, 0), ("Phantom Orb", 90, 100, "foedef-", 20, 1),
              ("Grave Strike", 110, 85, "", 0, 0)],
    "Dragon": [("Drake Breath", 60, 100, "par", 30, 0), ("Scale Dance", 0, 100, "dance", 100, 1), ("Tail Lash", 70, 100, "flinch", 20, 0),
               ("Drake Claw", 80, 100, "highcrit", 0, 0), ("Wyrm Wave", 85, 100, "", 0, 0), ("Fury Torrent", 120, 90, "recoil", 25, 0)],
    "Dark": [("Cheap Shot", 40, 100, "priority", 0, 0), ("Menacing Snarl", 0, 100, "foeatk-", 100, 2), ("Wicked Plot", 0, 100, "atk+", 100, 2),
             ("Night Rake", 70, 100, "highcrit", 0, 0), ("Gloom Drain", 75, 100, "drain", 0, 0), ("Dread Pulse", 85, 100, "flinch", 20, 0),
             ("Ruthless Strike", 110, 85, "", 0, 0)],
    "Steel": [("Steel Jab", 40, 100, "priority", 0, 0), ("Alloy Guard", 0, 100, "def+", 100, 2), ("Gear Up", 0, 100, "spd+", 100, 2),
              ("Chrome Claw", 60, 95, "atk+", 10, 1), ("Magnet Bomb", 70, 100, "", 0, 0), ("Iron Smash", 90, 100, "flinch", 20, 0),
              ("Titan Hammer", 120, 85, "recoil", 25, 0)],
    "Fairy": [("Glimmer", 40, 100, "", 0, 0), ("Charming Wink", 0, 100, "foeatk-", 100, 2), ("Dreamdust", 0, 75, "slp", 100, 0),
              ("Heart Pulse", 70, 100, "drain", 0, 0), ("Prism Lance", 80, 100, "", 0, 0), ("Fairy Ring", 0, 100, "heal", 100, 0),
              ("Lunar Glow", 95, 100, "foedef-", 30, 1)],
}
# a few effects for the original 72 moves so they're not all plain
OLD_MOVE_EFFECTS = {
    "Quick Bite": ("flinch", 10, 0), "Ember": ("brn", 10, 0), "Inferno Burst": ("brn", 30, 0), "Heat Puff": ("brn", 10, 0),
    "Flare Dash": ("recoil", 25, 0), "Bubble Jet": ("foespd-", 10, 1), "Seed Pelt": ("twice", 0, 0), "Spark": ("par", 30, 0),
    "Static Zap": ("par", 10, 0), "Volt Charge": ("recoil", 33, 0), "Thunder Crash": ("par", 30, 0), "Frost Nip": ("frz", 10, 0),
    "Ice Shard": ("priority", 0, 0), "Hail Storm": ("frz", 10, 0), "Jab": ("priority", 0, 0), "Toxic Sting": ("psn", 30, 0),
    "Sludge Toss": ("psn", 30, 0), "Venom Fang": ("psn", 50, 0), "Miasma": ("psn", 40, 0), "Mud Slap": ("foespd-", 100, 1),
    "Earth Rumble": ("", 0, 0), "Wing Slash": ("highcrit", 0, 0), "Sky Dive": ("", 0, 0), "Psi Wave": ("foedef-", 10, 1),
    "Mind Blast": ("foedef-", 20, 1), "Bug Bite": ("drain", 0, 0), "Silk Shot": ("foespd-", 100, 1), "Pebble Burst": ("twice", 0, 0),
    "Landslide": ("flinch", 30, 0), "Spook": ("flinch", 30, 0), "Night Terror": ("foedef-", 20, 1), "Phantom Claw": ("highcrit", 0, 0),
    "Scale Slash": ("highcrit", 0, 0), "Comet Fury": ("recoil", 25, 0), "Sneak Bite": ("priority", 0, 0), "Dusk Ambush": ("flinch", 30, 0),
    "Iron Tap": ("priority", 0, 0), "Steel Slam": ("flinch", 20, 0), "Twinkle": ("foeatk-", 10, 1), "Charm Beam": ("foeatk-", 30, 1),
    "Starlight Burst": ("foedef-", 30, 1), "Crash Charge": ("recoil", 25, 0), "Glacier Crush": ("flinch", 20, 0), "Wyrm Rush": ("flinch", 20, 0),
    "Mega Strike": ("highcrit", 0, 0), "Bloom Beam": ("", 0, 0), "Fluff Slam": ("par", 30, 0), "Hive Crash": ("", 0, 0),
}


def make_moves(dex):
    base = [m for m in dex["moves"] if not m.get("added")]
    for m in base:
        e = OLD_MOVE_EFFECTS.get(m["name"])
        m["effect"], m["chance"], m["amount"] = e if e else (m.get("effect", ""), m.get("chance", 0), m.get("amount", 0))
    names = {m["name"] for m in base}
    added = []
    for ty, lst in NEW_MOVES.items():
        for (n, p, a, e, c, amt) in lst:
            assert n not in names, n
            names.add(n)
            added.append({"name": n, "type": ty, "power": p, "accuracy": a, "effect": e, "chance": c, "amount": amt, "added": True})
    dex["moves"] = base + added
    return {m["name"]: m for m in dex["moves"]}


# ------------------------------------------------------------------ learnsets
def lines(dex):
    sp = {s["id"]: s for s in dex["species"]}
    prev = {}
    for s in dex["species"]:
        if s.get("evolvesTo", -1) >= 0:
            prev[s["evolvesTo"]] = s["id"]
    root = {}
    for s in dex["species"]:
        r = s["id"]
        while r in prev:
            r = prev[r]
        root[s["id"]] = r
    return sp, root


def make_learnsets(dex, moves):
    sp, root = lines(dex)
    by_type = {}
    for m in moves.values():
        by_type.setdefault(m["type"], []).append(m)
    for s in dex["species"]:
        if "baseMoves" not in s:
            s["baseMoves"], s["baseLearnAt"] = s["moves"], s["learnAt"]
        rng = random.Random(root[s["id"]] * 7919 + 3)
        types = [s["type"]] + ([s["type2"]] if s.get("type2") else [])
        learn = list(zip(s["baseLearnAt"], s["baseMoves"]))
        have = {m for _, m in learn}
        # new moves for this family: same-type attacks of rising power, one or two status moves, a Normal move
        pool = []
        for t in types:
            new_t = [m for m in by_type[t] if m.get("added")]
            attacks = sorted([m for m in new_t if m["power"] > 0], key=lambda m: m["power"])
            status = [m for m in new_t if m["power"] == 0]
            pool += attacks[:4 if t == types[0] else 2]
            if status:
                pool.append(rng.choice(status))
        normals = [m for m in by_type["Normal"] if m.get("added")]
        pool.append(rng.choice([m for m in normals if m["power"] == 0]))
        pool.append(rng.choice([m for m in normals if 0 < m["power"] <= 60]))
        # spread over levels by strength: status/weak early, strong late
        pool = [m for m in pool if m["name"] not in have]
        seen = set()
        pool = [m for m in pool if not (m["name"] in seen or seen.add(m["name"]))]
        pool.sort(key=lambda m: (m["power"] if m["power"] else 45) + rng.random() * 20)
        lv = 4
        for i, m in enumerate(pool):
            lv = min(62, 4 + int(i * (58 / max(1, len(pool)))) + rng.randrange(0, 4))
            learn.append((lv, m["name"]))
        learn.sort(key=lambda x: x[0])
        s["moves"] = [m for _, m in learn]
        s["learnAt"] = [l for l, _ in learn]


# ------------------------------------------------------------------ LMs (Learn Moves) - like Gen 5's 95 TMs
def make_lms(dex, moves):
    by_type = {}
    for m in moves.values():
        by_type.setdefault(m["type"], []).append(m)
    lms = []
    for t in dex["types"]:
        ms = by_type.get(t, [])
        atk = sorted([m for m in ms if m["power"] >= 60], key=lambda m: -m["power"])
        st = [m for m in ms if m["power"] == 0]
        pick = atk[:4] + st[:1]
        lms += pick
    extra = [m for m in sorted(moves.values(), key=lambda m: -m["power"]) if m not in lms and m["power"] >= 70]
    lms += extra[: max(0, 95 - len(lms))]
    lms = lms[:95]
    lm_list = []
    for i, m in enumerate(lms):
        lm_list.append({"id": "lm%02d" % (i + 1), "num": i + 1, "move": m["name"], "type": m["type"], "power": m["power"]})
    # who can learn what: own types always, Normal moves for most, plus some coverage picked per family
    sp, root = lines(dex)
    for s in dex["species"]:
        rng = random.Random(root[s["id"]] * 104729 + 11)
        types = {s["type"]} | ({s["type2"]} if s.get("type2") else set())
        can = []
        for lm in lm_list:
            if lm["type"] in types or (lm["type"] == "Normal" and rng.random() < 0.75) or rng.random() < 0.12:
                can.append(lm["num"])
        s["lms"] = can
    return lm_list


# ------------------------------------------------------------------ items
TYPES = ["Normal", "Fire", "Water", "Grass", "Electric", "Ice", "Fighting", "Poison", "Ground", "Flying", "Psychic", "Bug", "Rock", "Ghost", "Dragon", "Dark", "Steel", "Fairy"]


def it(id, name, desc, kind, price=0, sell=0, badges=0, mart="", **kw):
    d = {"id": id, "name": name, "desc": desc, "kind": kind, "price": price, "sell": sell or price // 2, "minBadges": badges, "mart": mart}
    d.update(kw)
    return d


def make_items(lm_list):
    items = []
    A = items.append
    # ---- orbs (25 in all with the 11 already in the game) ----
    for (i, n, d, p, b, mart, main, light, style) in [
        ("deep_orb", "Deep Orb", "Works much better on MonCubs found while surfing or fishing.", 1000, 3, "town3,town6,town11", "#1565C0", "#90CAF9", "ring2"),
        ("lure_orb", "Lure Orb", "Made for fishing. Works great on hooked MonCubs.", 0, 0, "", "#00897B", "#B2DFDB", "streak"),
        ("rank_orb", "Rank Orb", "Works better the higher your MonCub's level is above the wild one's.", 0, 0, "", "#E53935", "#FFCDD2", "ring2"),
        ("dash_orb", "Dash Orb", "Works great on very fast MonCubs.", 0, 0, "", "#FB8C00", "#FFE0B2", "streak"),
        ("weight_orb", "Weight Orb", "Works better on big, heavy MonCubs.", 0, 0, "", "#546E7A", "#CFD8DC", "ticks"),
        ("charm_orb", "Charm Orb", "Works great on a MonCub that shares a type with yours.", 0, 0, "", "#EC407A", "#F8BBD0", "sparkle"),
        ("pal_orb", "Pal Orb", "A friendly orb. MonCubs caught in it trust you right away.", 0, 0, "", "#9CCC65", "#F1F8E9", "cross"),
        ("lunar_orb", "Lunar Orb", "Works great on Fairy and Psychic MonCubs.", 0, 0, "", "#3949AB", "#FFF59D", "stars"),
        ("field_orb", "Field Orb", "Works better on Bug MonCubs.", 0, 0, "", "#F57F17", "#FFF9C4", "net"),
        ("wild_orb", "Wild Orb", "A rugged orb used in wild parks.", 0, 0, "", "#6D4C41", "#D7CCC8", "leaf"),
        ("dream_orb", "Dream Orb", "Works amazingly on sleeping MonCubs.", 0, 0, "", "#AB47BC", "#F3E5F5", "stars"),
        ("lavish_orb", "Lavish Orb", "A fancy black orb. Just for style.", 3000, 5, "town5,town11", "#212121", "#FFD54F", "ring2"),
        ("honor_orb", "Honor Orb", "A white commemorative orb.", 0, 0, "", "#FAFAFA", "#E53935", "ring2"),
        ("keepsake_orb", "Keepsake Orb", "A rare orb kept for special occasions.", 0, 0, "", "#C2185B", "#FCE4EC", "sparkle"),
    ]:
        A(it(i, n, d, "Orb", p, max(100, p // 2), b, mart, orb=1.0, main=main, light=light, style=style))

    # ---- medicine and status cures ----
    for (i, n, d, p, heal, cure, b, mart) in [
        ("venom_rinse", "Venom Rinse", "Cures a poisoned MonCub.", 100, 0, "psn", 0, "all"),
        ("zap_ease", "Zap Ease", "Cures a paralyzed MonCub.", 200, 0, "par", 0, "all"),
        ("wake_mist", "Wake Mist", "Wakes up a sleeping MonCub.", 250, 0, "slp", 0, "all"),
        ("burn_salve", "Burn Salve", "Heals a burned MonCub.", 250, 0, "brn", 0, "all"),
        ("thaw_wrap", "Thaw Wrap", "Thaws out a frozen MonCub.", 250, 0, "frz", 0, "all"),
        ("cure_spray", "Cure Spray", "Cures any status problem.", 600, 0, "all", 3, "all"),
        ("pebble_cookie", "Pebble Cookie", "A crunchy local snack from Pebble Town. Cures any status problem.", 200, 0, "all", 0, "pebble"),
        ("harbor_tart", "Harbor Tart", "A sweet tart from the coast. Cures any status problem.", 200, 0, "all", 0, "town3"),
        ("frost_cone", "Frost Cone", "A cold treat from the snowy north. Cures any status problem.", 200, 0, "all", 0, "town8"),
        ("volcano_candy", "Volcano Candy", "A spicy candy from the volcano town. Cures any status problem.", 300, 0, "all", 0, "town4"),
        ("bitter_powder", "Bitter Powder", "A very bitter herbal powder. Cures any status problem.", 450, 0, "all", 2, "town1,town9"),
        ("grit_powder", "Grit Powder", "A bitter herbal powder. Restores 60 HP.", 500, 60, "", 2, "town1,town9"),
        ("strong_root", "Strong Root", "A very bitter root. Restores 200 HP.", 1200, 200, "", 5, "town1,town9"),
        ("berry_juice", "Berry Juice", "Fresh juice. Restores 20 HP.", 0, 20, "", 0, ""),
        ("honey_drop", "Honey Drop", "A drop of golden honey. Restores 40 HP.", 300, 40, "", 1, "town2,town7"),
        ("sweet_cocoa", "Sweet Cocoa", "Warm cocoa. Restores 80 HP.", 450, 80, "", 4, "town8"),
        ("trail_mix", "Trail Mix", "A hiker's snack. Restores 50 HP.", 350, 50, "", 2, "town6"),
        ("fruit_smoothie", "Fruit Smoothie", "Restores 120 HP and cures any status problem.", 1500, 120, "all", 6, "town5,town11"),
    ]:
        A(it(i, n, d, "Medicine", p, 0, b, mart, heal=heal, cure=cure))
    for (i, n, d, p, heal, b, mart, allp) in [
        ("phoenix_herb", "Phoenix Herb", "A very bitter herb. Revives a fainted MonCub with full HP.", 2800, 100, 5, "town1,town9", 0),
        ("ember_ash", "Ember Ash", "Glowing ash that revives every fainted MonCub on your team.", 0, 100, 99, "", 1),
    ]:
        A(it(i, n, d, "Revive", p, 0, b, mart, heal=heal, allParty=allp))
    A(it("blue_whistle", "Blue Whistle", "Its gentle tune wakes a sleeping MonCub. Never used up.", "Medicine", 0, 50, 0, "", cure="slp", reusable=1, heal=0))

    # ---- vitamins and feathers (permanent stat boosts) ----
    for (i, n, d, p, stat, amt, b, mart) in [
        ("life_drop", "Life Drop", "Permanently raises a MonCub's HP.", 9800, "hp", 10, 4, "town5,town11"),
        ("might_drop", "Might Drop", "Permanently raises a MonCub's Attack.", 9800, "atk", 10, 4, "town5,town11"),
        ("shell_drop", "Shell Drop", "Permanently raises a MonCub's Defense.", 9800, "def", 10, 4, "town5,town11"),
        ("dash_drop", "Dash Drop", "Permanently raises a MonCub's Speed.", 9800, "spd", 10, 4, "town5,town11"),
        ("vigor_feather", "Vigor Feather", "A feather that slightly raises HP for good.", 0, "hp", 1, 0, ""),
        ("might_feather", "Might Feather", "A feather that slightly raises Attack for good.", 0, "atk", 1, 0, ""),
        ("shell_feather", "Shell Feather", "A feather that slightly raises Defense for good.", 0, "def", 1, 0, ""),
        ("dash_feather", "Dash Feather", "A feather that slightly raises Speed for good.", 0, "spd", 1, 0, ""),
    ]:
        A(it(i, n, d, "Vitamin", p, max(150, p // 2), b, mart, stat=stat, amount=amt))

    # ---- battle items ----
    for (i, n, d, p, stat, b) in [
        ("aim_tonic", "Aim Tonic", "Your MonCub's moves won't miss for the rest of the battle.", 950, "aim", 2),
        ("mist_spray", "Mist Spray", "Stops the foe from lowering your MonCub's stats this battle.", 700, "guard", 2),
        ("smoke_doll", "Smoke Doll", "Lets you escape from any wild MonCub.", 1000, "escape", 1),
        ("fluff_tail", "Fluff Tail", "A fluffy decoy. Lets you escape from any wild MonCub.", 1000, "escape", 3),
    ]:
        A(it(i, n, d, "Battle", p, 0, b, "all", stat=stat))

    # ---- berries (64) ----
    B = lambda i, n, d, **kw: A(it(i, n, d, "Berry", 0, 20, 0, "", **kw))
    B("bluebud_berry", "Bluebud Berry", "Restores 10 HP. Held: eaten at half HP.", heal=10, trigger="half")
    B("goldrind_berry", "Goldrind Berry", "Restores a quarter of max HP. Held: eaten at half HP.", heal=-25, trigger="half")
    for (i, n, c, w) in [("zapfree_berry", "Zapfree Berry", "par", "paralysis"), ("wakeleaf_berry", "Wakeleaf Berry", "slp", "sleep"),
                         ("purge_berry", "Purge Berry", "psn", "poison"), ("coolmint_berry", "Coolmint Berry", "brn", "a burn"),
                         ("thawbloom_berry", "Thawbloom Berry", "frz", "freezing"), ("panacea_berry", "Panacea Berry", "all", "any status problem")]:
        B(i, n, "Cures " + w + ". Held: eaten as soon as it's needed.", cure=c, trigger="status")
    for (i, n, st, w) in [("mightfig_berry", "Mightfig Berry", "atk", "Attack"), ("shellnut_berry", "Shellnut Berry", "def", "Defense"),
                          ("zoomplum_berry", "Zoomplum Berry", "spd", "Speed"), ("keenkiwi_berry", "Keenkiwi Berry", "crit", "critical-hit chance"),
                          ("lucky_star_berry", "Lucky Star Berry", "random", "a random stat sharply")]:
        B(i, n, "Held: raises " + w + " when HP gets low.", stat=st, trigger="pinch")
    for (i, n) in [("sweetfig_berry", "Sweetfig Berry"), ("dryplum_berry", "Dryplum Berry"), ("tartmelon_berry", "Tartmelon Berry"),
                   ("spicepod_berry", "Spicepod Berry"), ("sourgrape_berry", "Sourgrape Berry")]:
        B(i, n, "Held: restores an eighth of max HP when HP gets low.", heal=-12, trigger="pinch")
    resist_names = ["Hushpod", "Cinderguard", "Dripshield", "Leafward", "Groundzap", "Frostguard", "Fistward", "Toxinward", "Mudguard",
                    "Windward", "Mindward", "Bugward", "Stoneward", "Spookward", "Drakeward", "Duskward", "Ironward", "Charmward"]
    for t, n in zip(TYPES, resist_names):
        B(n.lower() + "_berry", n + " Berry", "Held: weakens one super-effective " + t + " hit." if t != "Normal" else "Held: weakens one Normal hit.", resist=t, trigger="hit")
    snack = ["Apricot", "Blush", "Cloud", "Dewdrop", "Emberplum", "Fern", "Glowmelon", "Hazel", "Icicle", "Jam",
             "Kelp", "Lilac", "Moss", "Nectar", "Oak", "Pebble", "Quill", "Reed", "Sunpeach",
             "Thistle", "Umbra", "Vine", "Whirl", "Yuzu", "Zest", "Acorn", "Breeze", "Coral"]
    for n in snack:
        B(n.lower() + "_berry", n + " Berry", "A tasty berry. Restores 10 HP. Held: eaten at half HP.", heal=10, trigger="half")

    # ---- held items ----
    H = lambda i, n, d, p=0, mart="", **kw: A(it(i, n, d, "Held", p, max(100, p // 2) if p else 300, 0, mart, **kw))
    booster = ["Silk Scarf", "Coal Chunk", "Sea Shell", "Sprout Seed", "Copper Coil", "Ice Crystal", "Fight Belt", "Venom Barb", "Soft Clay",
               "Sharp Feather", "Odd Spoon", "Bug Wing", "Hard Pebble", "Spirit Tag", "Drake Tooth", "Shadow Glass", "Iron Bolt", "Pixie Bow"]
    for t, n in zip(TYPES, booster):
        H(n.lower().replace(" ", "_"), n, "Held: powers up " + t + "-type moves.", 0, "", boost=t)
    slate = ["Blank", "Flame", "Splash", "Meadow", "Zap", "Icicle", "Fist", "Toxic", "Earth", "Sky", "Mind", "Insect", "Stone", "Spooky", "Draco", "Dread", "Iron", "Pixie"]
    for t, n in zip(TYPES, slate):
        H(n.lower() + "_slate", n + " Slate", "Held: an old stone tablet that powers up " + t + "-type moves.", 0, "", boost=t)
    for t in TYPES:
        H(t.lower() + "_gem", t + " Gem", "Held: used up to power up one " + t + "-type move a lot.", 0, "", gem=t)
    for (i, n, d, p, mart, eff) in [
        ("snack_pouch", "Snack Pouch", "Held: the MonCub nibbles from it and regains a little HP every turn.", 0, "", "leftovers"),
        ("echo_shell", "Echo Shell", "Held: heals a bit whenever the holder deals damage.", 0, "", "shellbell"),
        ("power_charm", "Power Charm", "Held: boosts moves a lot, but the holder loses a little HP each hit.", 0, "", "lifeorb"),
        ("brawn_band", "Brawn Band", "Held: boosts the power of moves.", 0, "", "power"),
        ("dash_scarf", "Dash Scarf", "Held: boosts Speed.", 0, "", "speed"),
        ("expert_sash", "Expert Sash", "Held: boosts super-effective moves.", 0, "", "expert"),
        ("grit_ribbon", "Grit Ribbon", "Held: at full HP, survives a knockout hit with 1 HP. Used up.", 0, "", "sash"),
        ("tough_headband", "Tough Headband", "Held: sometimes survives a knockout hit with 1 HP.", 0, "", "band"),
        ("swift_charm", "Swift Charm", "Held: sometimes lets the holder move first.", 0, "", "quick"),
        ("keen_lens", "Keen Lens", "Held: critical hits are more likely.", 0, "", "crit"),
        ("daunt_crown", "Daunt Crown", "Held: attacks may make the target flinch.", 0, "", "flinch"),
        ("haze_dust", "Haze Dust", "Held: the foe's moves miss more often.", 0, "", "evasion"),
        ("wide_lens", "Wide Lens", "Held: the holder's moves are more accurate.", 0, "", "accuracy"),
        ("spike_helmet", "Spike Helmet", "Held: foes that hit the holder get hurt too.", 0, "", "helmet"),
        ("growth_vest", "Growth Vest", "Held: raises Defense if the holder can still evolve.", 0, "", "eviolite"),
        ("float_balloon", "Float Balloon", "Held: the holder floats over Ground moves until hit.", 0, "", "balloon"),
        ("calming_herb", "Calming Herb", "Held: restores lowered stats once. Used up.", 0, "", "whiteherb"),
        ("lucky_charm", "Lucky Charm", "Held: the holder earns 50% more XP.", 0, "", "luckyegg"),
        ("coin_charm", "Coin Charm", "Held: doubles the Coins you win from trainers.", 0, "", "amulet"),
        ("share_ribbon", "Share Ribbon", "Held: earns half XP from battles even without fighting.", 0, "", "expshare"),
        ("still_stone", "Still Stone", "Held: the holder won't evolve.", 0, "", "everstone"),
        ("smoke_bell", "Smoke Bell", "Held: always lets you run from wild MonCubs.", 0, "", "smoke"),
    ]:
        H(i, n, d, p, mart, effect=eff)

    # ---- evolution stones ----
    for (i, n, types) in [("blaze_stone", "Blaze Stone", ["Fire"]), ("tide_stone", "Tide Stone", ["Water"]), ("spark_stone", "Spark Stone", ["Electric"]),
                          ("verdant_stone", "Verdant Stone", ["Grass", "Bug"]), ("frost_stone", "Frost Stone", ["Ice"]), ("lunar_stone", "Lunar Stone", ["Fairy", "Psychic"]),
                          ("umbral_stone", "Umbral Stone", ["Dark", "Ghost"]), ("solar_stone", "Solar Stone", ["Fighting", "Ground", "Rock"]),
                          ("gleam_stone", "Gleam Stone", ["Steel", "Dragon"]), ("aurora_stone", "Aurora Stone", ["Normal", "Flying", "Poison"])]:
        A(it(i, n, "Makes " + ", ".join(types[:-1]) + (" or " if len(types) > 1 else "") + types[-1] + "-type MonCubs that can evolve do it right away.",
             "Evolution", 3000, 1500, 4, "town5,town11", types=types))
    A(it("evo_crystal", "Evo Crystal", "A mysterious crystal. Makes any MonCub that can evolve do it right away.", "Evolution", 0, 3000, 0, "", types=[]))

    # ---- treasures (sell them at any Mart) ----
    V = lambda i, n, d, sell: A(it(i, n, d, "Valuable", 0, sell, 0, ""))
    for (i, n, d, s) in [("gold_nugget", "Gold Nugget", "A nugget of pure gold. Sells for a lot.", 5000), ("gold_boulder", "Gold Boulder", "A huge lump of gold. Sells for a fortune.", 10000),
                         ("sea_pearl", "Sea Pearl", "A pretty pearl.", 700), ("giant_pearl", "Giant Pearl", "A big, shiny pearl.", 3750), ("pearl_strand", "Pearl Strand", "A string of perfect pearls.", 7500),
                         ("star_sand", "Star Sand", "Lovely red sand that sparkles.", 1000), ("star_chip", "Star Chip", "A shard of a pretty gem.", 4900), ("comet_splinter", "Comet Splinter", "A piece of a comet.", 6000),
                         ("ancient_bone", "Ancient Bone", "A very old bone.", 5000), ("button_mushroom", "Button Mushroom", "A small, rare mushroom.", 250),
                         ("puffcap_mushroom", "Puffcap Mushroom", "A big, rare mushroom.", 2500), ("royal_truffle", "Royal Truffle", "A rare, fragrant mushroom.", 6250),
                         ("wild_honey", "Wild Honey", "Sweet honey. Sells well.", 50), ("heart_shell", "Heart Shell", "A pretty heart-shaped shell.", 50),
                         ("ruby_shard", "Ruby Shard", "A small red shard.", 1000), ("sapphire_shard", "Sapphire Shard", "A small blue shard.", 1000),
                         ("topaz_shard", "Topaz Shard", "A small yellow shard.", 1000), ("emerald_shard", "Emerald Shard", "A small green shard.", 1000),
                         ("old_copper_coin", "Old Copper Coin", "An ancient copper coin.", 500), ("old_silver_coin", "Old Silver Coin", "An ancient silver coin.", 2500),
                         ("old_gold_coin", "Old Gold Coin", "An ancient gold coin.", 5000), ("ancient_vase", "Ancient Vase", "A vase from long ago.", 25000),
                         ("ancient_bracelet", "Ancient Bracelet", "A bracelet from long ago.", 50000), ("ancient_statue", "Ancient Statue", "A statue from long ago.", 100000),
                         ("ancient_crown", "Ancient Crown", "A crown from long ago.", 150000), ("pretty_plume", "Pretty Plume", "A beautiful feather. Worth a little.", 100)]:
        V(i, n, d, s)
    for n in ["Spiral", "Dome Shell", "Root", "Claw", "Skull", "Shield", "Cover", "Wing", "Jaw", "Sail"]:
        V(n.lower().replace(" ", "_") + "_fossil", n + " Fossil", "The fossil of an ancient MonCub. Collectors pay well for it.", 1500)
    V("amber_lump", "Amber Lump", "A lump of old amber with something inside.", 1500)
    for n in ["Grass", "Flame", "Bubble", "Bloom", "Tunnel", "Steel", "Heart", "Snow", "Space", "Air", "Mosaic", "Brick"]:
        V(n.lower() + "_letter", n + " Letter", "Pretty writing paper with a " + n.lower() + " design.", 25)

    # ---- field items ----
    A(it("black_whistle", "Black Whistle", "Play it to meet fewer wild MonCubs. Play again to stop. Never used up.", "Field", 0, 0, 0, "", whistle=1))
    A(it("white_whistle", "White Whistle", "Play it to meet more wild MonCubs. Play again to stop. Never used up.", "Field", 0, 0, 0, "", whistle=2))

    # ---- LMs ----
    # like Gen 5, only a handful of LMs are sold in shops (the big department-store towns)
    for_sale = [lm["id"] for lm in lm_list if 0 < lm["power"] <= 90][::4][:8] + [lm["id"] for lm in lm_list if lm["power"] == 0][:4]
    for lm in lm_list:
        price = 0
        mart = ""
        if lm["id"] in for_sale:
            price, mart = 3000 if lm["power"] <= 75 else 5000, "town5,town11"
        A(it(lm["id"], "LM%02d %s" % (lm["num"], lm["move"]), "Teaches the move " + lm["move"] + " (" + lm["type"] + ") to a MonCub that can learn it. Never used up.",
             "LM", price, 0, 3 if price else 0, mart, move=lm["move"], type=lm["type"]))
    return items


# ------------------------------------------------------------------ items on the ground
TIERS = [
    ["potion", "catch_orb", "venom_rinse", "zap_ease", "bluebud_berry", "repel", "berry_juice", "wild_honey", "sweetfig_berry", "heart_shell"],
    ["super_potion", "super_orb", "burn_salve", "wake_mist", "goldrind_berry", "escape_rope", "sea_pearl", "star_sand", "panacea_berry", "vigor_feather", "might_feather"],
    ["hyper_potion", "ultra_orb", "cure_spray", "revive", "star_chip", "gold_nugget", "dash_feather", "shell_feather", "button_mushroom", "ruby_shard", "sapphire_shard"],
    ["max_potion", "full_restore", "max_revive", "life_drop", "might_drop", "shell_drop", "dash_drop", "giant_pearl", "comet_splinter", "level_treat", "evo_crystal"],
]
HELD_FINDS = ["snack_pouch", "echo_shell", "power_charm", "brawn_band", "dash_scarf", "expert_sash", "grit_ribbon", "tough_headband", "swift_charm",
              "keen_lens", "daunt_crown", "haze_dust", "wide_lens", "spike_helmet", "growth_vest", "float_balloon", "calming_herb", "lucky_charm",
              "coin_charm", "share_ribbon", "still_stone", "smoke_bell", "black_whistle", "white_whistle", "blue_whistle", "amber_lump",
              "spiral_fossil", "claw_fossil", "dome_shell_fossil", "root_fossil"]


def place_ground_items(maps_doc, items, lm_list):
    maps = {m["id"]: m for m in maps_doc["maps"]}
    for m in maps_doc["maps"]:
        m["npcs"] = [n for n in m["npcs"] if not (n["kind"] == "pickup" and n.get("ground"))]
    WALK = set('.,;:"=SBFE')
    order = ["pebble", "route1", "town1", "route2", "town2", "route3", "town3", "route4", "town4", "route5", "town5", "route6", "town6",
             "route7", "town7", "route8", "town8", "route9", "town9", "route10", "town10", "route11", "town11", "route12"]
    ids = {i["id"] for i in items}
    stones = [i["id"] for i in items if i["kind"] == "Evolution" and i["id"] != "evo_crystal"]
    gems = [i["id"] for i in items if i["id"].endswith("_gem")]
    boosters = [i["id"] for i in items if i["kind"] == "Held" and i.get("boost")]
    berries = [i["id"] for i in items if i["kind"] == "Berry"]
    lms_free = [lm["id"] for lm in lm_list]
    nid = 5000
    used = set()
    placed = 0
    for k, mid in enumerate(order):
        if mid not in maps:
            continue
        m = maps[mid]
        rows = m["rows"]
        H, W = len(rows), len(rows[0])
        rng = random.Random(k * 977 + 5)
        is_route = mid.startswith("route")
        count = 6 if is_route else 2
        tier = min(3, k * 4 // len(order))
        occupied = {(n["x"], n["y"]) for n in m["npcs"]} | {(w["x"], w["y"]) for w in m.get("warps", [])} | {(s["x"], s["y"]) for s in m.get("signs", [])}

        def walk(x, y):
            return 0 <= x < W and 0 <= y < H and rows[H - 1 - y][x] in WALK and (x, y) not in occupied

        def connected():
            # every warp must still be reachable from the first warp
            starts = [(w["x"], w["y"]) for w in m.get("warps", [])]
            if not starts:
                return True
            seen = {starts[0]}
            q = [starts[0]]
            while q:
                x, y = q.pop()
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    p = (x + dx, y + dy)
                    if p not in seen and (walk(*p) or p in starts):
                        seen.add(p)
                        q.append(p)
            return all(s in seen for s in starts)

        cands = [(x, y) for y in range(1, H - 1) for x in range(1, W - 1) if rows[H - 1 - y][x] in ".,;:" and walk(x, y)
                 and sum(walk(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))) >= 2]
        rng.shuffle(cands)
        got = 0
        for (x, y) in cands:
            if got >= count:
                break
            if any(abs(x - a) + abs(y - b) < 6 for (a, b) in occupied if (a, b) in used):
                continue
            occupied.add((x, y))
            if not connected():
                occupied.discard((x, y))
                continue
            used.add((x, y))
            roll = rng.random()
            if is_route and got == 0 and lms_free:
                item, n = lms_free.pop(rng.randrange(len(lms_free))), 1
            elif roll < 0.12 and stones and k >= 4:
                item, n = stones.pop(rng.randrange(len(stones))), 1
            elif roll < 0.22:
                item, n = rng.choice(HELD_FINDS + gems + boosters), 1
            elif roll < 0.38:
                item, n = rng.choice(berries), rng.choice([1, 2, 3])
            else:
                item, n = rng.choice(TIERS[tier]), rng.choice([1, 1, 2, 3])
            if item not in ids and item not in ("potion", "catch_orb", "super_potion", "super_orb", "hyper_potion", "ultra_orb", "max_potion",
                                                 "full_restore", "revive", "max_revive", "escape_rope", "repel", "level_treat"):
                continue
            nid += 1
            m["npcs"].append({"id": nid, "name": "Item", "kind": "pickup", "x": x, "y": y, "facing": 0, "sight": 0, "cap": "", "shirt": "", "hair": "",
                              "lines": [], "defeat": "", "after": "", "team": [], "reward": 0, "badge": -1, "needBadges": 0, "item": item, "count": n, "ground": True})
            got += 1
            placed += 1
    return placed


def main():
    dex = json.load(open(DEX))
    moves = make_moves(dex)
    make_learnsets(dex, moves)
    lm_list = make_lms(dex, moves)
    items = make_items(lm_list)
    assert len({i["id"] for i in items}) == len(items), "duplicate item id"
    json.dump(dex, open(DEX, "w"), indent=0)
    json.dump({"items": items, "lms": lm_list}, open(ITEMS, "w"), indent=0)
    maps_doc = json.load(open(MAPS))
    placed = place_ground_items(maps_doc, items, lm_list)
    json.dump(maps_doc, open(MAPS, "w"), indent=0)
    print("moves: %d   LMs: %d   new items: %d   items on the ground: %d" % (len(dex["moves"]), len(lm_list), len(items), placed))


if __name__ == "__main__":
    main()
