"""Generates moncubs.json: ~300 original MonCubs in evolution lines, plus all moves.
Deterministic (fixed seed) so re-running gives the same MonCubs."""
import json, random, colorsys

random.seed(20261213)

TYPES = ["Normal","Fire","Water","Grass","Electric","Ice","Fighting","Poison","Ground",
         "Flying","Psychic","Bug","Rock","Ghost","Dragon","Dark","Steel","Fairy"]

# ---------- moves: 4 per type (weak, mid, strong, big) ----------
MOVES = {
 "Normal":  [("Tackle",40,95),("Quick Bite",50,95),("Fluff Slam",65,90),("Crash Charge",90,85)],
 "Fire":    [("Ember",40,100),("Heat Puff",55,100),("Flare Dash",70,90),("Inferno Burst",95,85)],
 "Water":   [("Bubble Jet",40,100),("Splash Shot",55,100),("Tide Crash",70,90),("Torrent Wave",95,85)],
 "Grass":   [("Vine Lash",40,100),("Seed Pelt",55,95),("Thorn Storm",70,90),("Bloom Beam",95,85)],
 "Electric":[("Spark",40,100),("Static Zap",60,95),("Volt Charge",75,90),("Thunder Crash",95,85)],
 "Ice":     [("Frost Nip",40,100),("Ice Shard",55,95),("Hail Storm",75,90),("Glacier Crush",95,85)],
 "Fighting":[("Jab",40,100),("Low Kick",55,95),("Power Punch",75,90),("Mega Strike",95,85)],
 "Poison":  [("Toxic Sting",40,100),("Sludge Toss",55,95),("Venom Fang",75,90),("Miasma",95,85)],
 "Ground":  [("Mud Slap",40,100),("Dig Strike",55,95),("Sand Burst",75,90),("Earth Rumble",95,85)],
 "Flying":  [("Peck",40,100),("Gust",55,95),("Wing Slash",75,90),("Sky Dive",95,85)],
 "Psychic": [("Mind Poke",40,100),("Psi Wave",55,95),("Dream Pulse",75,90),("Mind Blast",95,85)],
 "Bug":     [("Bug Bite",40,100),("Silk Shot",55,95),("Swarm Strike",75,90),("Hive Crash",95,85)],
 "Rock":    [("Rock Toss",45,90),("Pebble Burst",65,90),("Boulder Drop",80,90),("Landslide",95,85)],
 "Ghost":   [("Spook",40,100),("Haunt",55,95),("Phantom Claw",75,90),("Night Terror",95,85)],
 "Dragon":  [("Drake Bite",40,100),("Scale Slash",55,95),("Wyrm Rush",75,90),("Comet Fury",95,85)],
 "Dark":    [("Sneak Bite",40,100),("Dark Swipe",55,95),("Shadow Fang",75,90),("Dusk Ambush",95,85)],
 "Steel":   [("Iron Tap",40,100),("Gear Grind",55,95),("Steel Slam",75,90),("Alloy Cannon",95,85)],
 "Fairy":   [("Twinkle",40,100),("Charm Beam",55,95),("Fairy Gust",75,90),("Starlight Burst",95,85)],
}

# ---------- name parts ----------
ROOTS = {
 "Normal":  ["Fluff","Scamp","Nibble","Snuggle","Waddle","Chub","Doodle","Burble"],
 "Fire":    ["Ember","Scorch","Pyre","Kindle","Smolder","Ashen","Blaze","Sizzle"],
 "Water":   ["Tide","Brook","Puddle","Kelp","Surf","Coral","Splash","Wavel"],
 "Grass":   ["Fern","Bramble","Sprig","Clover","Petal","Briar","Acorn","Sapling"],
 "Electric":["Volt","Zap","Jolt","Fizz","Amp","Static","Crackle","Watt"],
 "Ice":     ["Frost","Sleet","Chill","Flurry","Rime","Glace","Snowy","Hailo"],
 "Fighting":["Brawl","Grapple","Rumble","Scrap","Dojo","Knuckle","Spar","Thump"],
 "Poison":  ["Venom","Blight","Sludge","Fume","Ooze","Nettle","Toxi","Mire"],
 "Ground":  ["Dune","Dusty","Mud","Clay","Quake","Gravel","Silt","Burrow"],
 "Flying":  ["Gust","Breeze","Feather","Soar","Zephyr","Swoop","Skye","Plume"],
 "Psychic": ["Muse","Dream","Aura","Omen","Riddle","Trance","Mystic","Visio"],
 "Bug":     ["Skitter","Hum","Crawl","Chitter","Weevil","Larvo","Mandi","Thrum"],
 "Rock":    ["Boulder","Crag","Flint","Shale","Quartz","Slate","Cobble","Geode"],
 "Ghost":   ["Shade","Haunt","Wisp","Spook","Phant","Murmur","Hollow","Eerie"],
 "Dragon":  ["Wyrm","Scale","Talon","Comet","Rune","Tempest","Draco","Saga"],
 "Dark":    ["Shadow","Night","Gloom","Murk","Dusk","Sly","Umbra","Hush"],
 "Steel":   ["Iron","Rivet","Cog","Chrome","Alloy","Anvil","Gear","Bolt"],
 "Fairy":   ["Twinkle","Glimmer","Charm","Wish","Sugar","Lumi","Dewdrop","Sparkle"],
}
SUF1 = ["kit","pup","let","ling","pip","cub","bit","tot","kin","bud"]
SUF2 = ["fang","claw","paw","wing","tail","horn","hide","back","snout","fin"]
SUF3 = ["maw","crest","titan","fury","guard","roar","drake","storm","throne","heart"]
SUF_SOLO = ["mon","beast","sage","wraith","colossus","seraph","golem","oracle"]

# Real names to never produce (hand-checked list of compound-style names). Extend if needed.
BLOCK = {n.lower() for n in """Charmander Charmeleon Charizard Squirtle Wartortle Blastoise Bulbasaur Ivysaur Venusaur
Pikachu Raichu Voltorb Electrode Flareon Jolteon Vaporeon Glaceon Leafeon Sylveon Umbreon Espeon
Dustox Rockruff Shelgon Bagon Salamence Gible Gabite Garchomp Snorunt Glalie Froslass Swablu Altaria
Pidgey Pidgeotto Pidgeot Spearow Fearow Weedle Kakuna Beedrill Caterpie Metapod Butterfree
Ekans Arbok Sandshrew Sandslash Vulpix Ninetales Zubat Golbat Oddish Gloom Vileplume Paras Parasect
Venonat Venomoth Diglett Dugtrio Meowth Persian Psyduck Golduck Mankey Primeape Growlithe Arcanine
Abra Kadabra Alakazam Machop Machoke Machamp Geodude Graveler Golem Ponyta Rapidash Slowpoke Slowbro
Magnemite Magneton Doduo Dodrio Seel Dewgong Grimer Muk Shellder Cloyster Gastly Haunter Gengar Onix
Drowzee Hypno Krabby Kingler Cubone Marowak Koffing Weezing Rhyhorn Rhydon Horsea Seadra Goldeen
Seaking Staryu Starmie Scyther Jynx Electabuzz Magmar Pinsir Tauros Magikarp Gyarados Lapras Ditto
Eevee Porygon Omanyte Kabuto Aerodactyl Snorlax Articuno Zapdos Moltres Dratini Dragonair Dragonite
Mewtwo Mew Chikorita Cyndaquil Totodile Sentret Hoothoot Ledyba Spinarak Chinchou Pichu Cleffa
Togepi Natu Mareep Marill Sudowoodo Hoppip Aipom Sunkern Yanma Wooper Murkrow Misdreavus Unown
Wobbuffet Girafarig Pineco Dunsparce Gligar Snubbull Qwilfish Shuckle Heracross Sneasel Teddiursa
Slugma Swinub Corsola Remoraid Delibird Mantine Skarmory Houndour Phanpy Stantler Smeargle Tyrogue
Smoochum Elekid Magby Miltank Larvitar Pupitar Tyranitar Lugia Celebi Treecko Torchic Mudkip
Poochyena Zigzagoon Wurmple Lotad Seedot Taillow Wingull Ralts Surskit Shroomish Slakoth Nincada
Whismur Makuhita Azurill Nosepass Skitty Sableye Mawile Aron Meditite Electrike Plusle Minun Volbeat
Roselia Gulpin Carvanha Wailmer Numel Torkoal Spoink Spinda Trapinch Cacnea Zangoose Seviper Lunatone
Solrock Barboach Corphish Baltoy Lileep Anorith Feebas Castform Kecleon Shuppet Duskull Tropius Chimecho
Absol Wynaut Spheal Clamperl Relicanth Luvdisc Beldum Latias Latios Kyogre Groudon Rayquaza Jirachi
Turtwig Chimchar Piplup Starly Bidoof Kricketot Shinx Budew Cranidos Shieldon Burmy Combee Pachirisu
Buizel Cherubi Shellos Drifloon Buneary Glameow Chingling Stunky Bronzor Bonsly Chatot Spiritomb
Riolu Hippopotas Skorupi Croagunk Carnivine Finneon Snover Rotom Snivy Tepig Oshawott Patrat Lillipup
Purrloin Pansage Munna Pidove Blitzle Roggenrola Woobat Drilbur Audino Timburr Tympole Sewaddle Venipede
Cottonee Petilil Basculin Sandile Darumaka Maractus Dwebble Scraggy Sigilyph Yamask Tirtouga Archen
Trubbish Zorua Minccino Gothita Solosis Ducklett Vanillite Deerling Emolga Karrablast Foongus Frillish
Alomomola Joltik Ferroseed Klink Tynamo Elgyem Litwick Axew Cubchoo Cryogonal Shelmet Stunfisk Mienfoo
Druddigon Golett Pawniard Bouffalant Rufflet Vullaby Heatmor Durant Deino Larvesta Fennekin Froakie
Chespin Bunnelby Fletchling Scatterbug Litleo Flabebe Skiddo Pancham Furfrou Espurr Honedge Spritzee
Swirlix Inkay Binacle Skrelp Clauncher Helioptile Tyrunt Amaura Hawlucha Dedenne Carbink Goomy Klefki
Phantump Pumpkaboo Bergmite Noibat Rowlet Litten Popplio Pikipek Yungoos Grubbin Crabrawler Oricorio
Cutiefly Rockruff Wishiwashi Mareanie Mudbray Dewpider Fomantis Morelull Salandit Stufful Bounsweet
Comfey Oranguru Passimian Wimpod Sandygast Pyukumuku Minior Komala Turtonator Togedemaru Mimikyu
Bruxish Drampa Dhelmise Jangmoo Grookey Scorbunny Sobble Skwovet Rookidee Blipbug Nickit Gossifleur
Wooloo Chewtle Yamper Rolycoly Applin Silicobra Cramorant Arrokuda Toxel Sizzlipede Clobbopus Sinistea
Hatenna Impidimp Milcery Falinks Pincurchin Snom Stonjourner Eiscue Indeedee Morpeko Cufant Dreepy
Sprigatito Fuecoco Quaxly Lechonk Tarountula Nymble Pawmi Tandemaus Fidough Smoliv Squawkabilly
Nacli Charcadet Tadbulb Wattrel Maschiff Shroodle Bramblin Toedscool Klawf Capsakid Rellor Flittle
Tinkatink Wiglett Bombirdier Finizen Varoom Cyclizar Orthworm Glimmet Greavard Flamigo Cetoddle
Veluza Dondozo Tatsugiri Frigibax Gimmighoul Bramblin Brambleghast Glimmora Snorlax Sparkit""".split()}

def make_name(root, suffix):
    return root + suffix

used_names = set()
def unique(name):
    base = name
    i = 0
    while name.lower() in used_names or name.lower() in BLOCK:
        i += 1
        name = base + "o" * i if i < 3 else base + str(i)
    used_names.add(name.lower())
    return name

# ---------- art options ----------
BODIES = ["round","tall","wide","pear","quad","bird","serpent","blob"]
TYPE_PARTS = {
 "Normal":["ears_round","ears_long","fluffy_tail","whiskers","horns_small"],
 "Fire":["flame_tail","flame_top","ears_pointy","horns_small","spikes"],
 "Water":["fin_back","fish_tail","drop_top","whiskers","shell"],
 "Grass":["leaf_top","leaf_tail","flower_top","vines","spikes"],
 "Electric":["antenna","ears_pointy","zig_tail","spikes","horns_small"],
 "Ice":["crystal_top","spikes","ears_round","fluffy_tail","horns_small"],
 "Fighting":["headband","fists","horns_small","ears_round","brow"],
 "Poison":["spots_toxic","spikes","antenna","drip","horns_small"],
 "Ground":["ears_long","horns_big","claws","shell","spikes"],
 "Flying":["wings_feather","crest","beak","fluffy_tail","tail_feathers"],
 "Psychic":["gem_forehead","ears_long","halo_ring","tail_curl","antenna"],
 "Bug":["antenna","wings_insect","mandibles","spikes","shell"],
 "Rock":["rock_top","spikes","horns_big","claws","shell"],
 "Ghost":["wisp_tail","ears_pointy","halo_ring","drip","horns_small"],
 "Dragon":["horns_big","wings_bat","spikes","crest","claws"],
 "Dark":["ears_pointy","mask","claws","wings_bat","fluffy_tail"],
 "Steel":["horns_big","plates","antenna","claws","gear_top"],
 "Fairy":["wings_fairy","flower_top","ears_long","gem_forehead","tail_curl"],
}
PATTERNS = ["none","belly","spots","stripes","belly","none","mask_band"]
EYES = ["normal","big","sleepy","fierce"]

BASE_HUE = {"Normal":0.10,"Fire":0.04,"Water":0.60,"Grass":0.30,"Electric":0.14,"Ice":0.53,"Fighting":0.02,
            "Poison":0.78,"Ground":0.09,"Flying":0.58,"Psychic":0.90,"Bug":0.22,"Rock":0.08,"Ghost":0.74,
            "Dragon":0.68,"Dark":0.70,"Steel":0.58,"Fairy":0.93}
SAT = {"Normal":0.25,"Steel":0.12,"Rock":0.25,"Ground":0.45,"Dark":0.35,"Ghost":0.4}
VAL = {"Dark":0.38,"Ghost":0.55,"Steel":0.72,"Rock":0.55}

def hexcol(h,s,v):
    r,g,b = colorsys.hsv_to_rgb(h%1.0, max(0,min(1,s)), max(0,min(1,v)))
    return "#%02X%02X%02X" % (int(r*255),int(g*255),int(b*255))

def palette(t, stage):
    h = BASE_HUE[t] + random.uniform(-0.05,0.05)
    s = SAT.get(t, random.uniform(0.55,0.8))
    v = VAL.get(t, random.uniform(0.78,0.95))
    s = min(1, s + 0.06*(stage-1)); v = max(0.25, v - 0.06*(stage-1))
    main = hexcol(h,s,v)
    acc = hexcol(h + random.choice([0.08,-0.08,0.5,0.15]), random.uniform(0.4,0.8), random.uniform(0.75,0.95))
    return main, acc

# ---------- stats ----------
ARCH = {"balanced":(1,1,1,1),"attacker":(0.9,1.3,0.8,1.1),"tank":(1.3,0.9,1.3,0.6),"speedy":(0.85,1.05,0.8,1.4),"wall":(1.1,0.75,1.45,0.75)}
def stats(total, arch):
    w = ARCH[arch]; s = sum(w)
    vals = [max(15, int(total*x/s + random.randint(-6,6))) for x in w]
    return vals

SECONDARY = {"Normal":["Flying","Fairy"],"Fire":["Fighting","Dragon","Ground"],"Water":["Ice","Ground","Dark"],
 "Grass":["Poison","Fairy","Bug"],"Electric":["Steel","Flying","Bug"],"Ice":["Water","Psychic","Flying"],
 "Fighting":["Steel","Dark","Ground"],"Poison":["Bug","Dark","Water"],"Ground":["Rock","Steel","Dragon"],
 "Flying":["Normal","Psychic","Dark"],"Psychic":["Fairy","Ghost","Steel"],"Bug":["Flying","Poison","Steel"],
 "Rock":["Ground","Fighting","Water"],"Ghost":["Dark","Fire","Poison"],"Dragon":["Flying","Ice","Water"],
 "Dark":["Ghost","Fighting","Flying"],"Steel":["Electric","Rock","Psychic"],"Fairy":["Psychic","Normal","Flying"]}

BLURB_OPEN = {
 "Normal":["It follows travelers around hoping for snacks.","It naps in sunny spots and snores softly.","It greets everyone it meets with a happy hop."],
 "Fire":["Its body stays warm even on snowy nights.","It sneezes little sparks when it's excited.","It loves sitting by campfires."],
 "Water":["It splashes in streams from dawn to dusk.","It can hold its breath for an hour.","Its skin always feels cool and damp."],
 "Grass":["It soaks up sunlight to grow stronger.","Flowers bloom wherever it naps.","It hides in tall grass and hums quietly."],
 "Electric":["Its fur crackles when you pet it.","It charges up during thunderstorms.","It glows faintly in the dark."],
 "Ice":["It builds little snow forts for fun.","Its breath turns into tiny snowflakes.","It slides across frozen ponds for fun."],
 "Fighting":["It trains every morning at sunrise.","It never backs down from a challenge.","It practices kicks on falling leaves."],
 "Poison":["Bright colors warn others to keep away.","It leaves a fizzy trail where it walks.","It is gentle but its sting is not."],
 "Ground":["It digs long tunnels under meadows.","It rolls in mud to keep cool.","It can feel footsteps through the ground."],
 "Flying":["It rides the wind for hours without flapping.","It sings at dawn from treetops.","It loves racing the clouds."],
 "Psychic":["It seems to know what you'll say next.","It floats a little when it's happy.","Its eyes shimmer when it concentrates."],
 "Bug":["It weaves shiny silk between branches.","It marches in tidy lines with friends.","It hums a tiny tune while it works."],
 "Rock":["It sits so still it's mistaken for a stone.","It polishes itself with sand.","It crunches pebbles as snacks."],
 "Ghost":["It giggles from inside dark closets.","It drifts through walls to play tricks.","It is only seen at twilight."],
 "Dragon":["It guards a hoard of shiny pebbles.","Its roar echoes across valleys.","It is said to bring good luck to brave trainers."],
 "Dark":["It sneaks around on moonless nights.","It loves to play hide-and-seek.","Its eyes glint in the shadows."],
 "Steel":["Its body clinks softly when it walks.","It never rusts, even in the rain.","It sharpens its claws on stones."],
 "Fairy":["It leaves sparkles in the air behind it.","It dances in moonlit meadows.","Its giggle sounds like tiny bells."],
}

species = []
def add(name, t1, t2, stage, evolves_to, evolve_level, st, art, catch, rarity, blurb, legendary=False, moves=None, learn=None):
    sid = len(species)
    mv, lv = moves, learn
    if mv is None:
        mv, lv = moveset(t1, t2)
    species.append({"id":sid,"name":name,"type":t1,"type2":t2 or "","stage":stage,"evolvesTo":evolves_to,
        "evolveLevel":evolve_level,"hp":st[0],"atk":st[1],"def":st[2],"spd":st[3],
        "main":art["main"],"accent":art["accent"],"feature":art.get("feature",""),
        "body":art.get("body",""),"parts":art.get("parts",[]),"pattern":art.get("pattern","none"),
        "eyes":art.get("eyes","normal"),"size":art.get("size",1.0),
        "moves":mv,"learnAt":lv,"catchRate":catch,"rarity":rarity,"legendary":legendary,"blurb":blurb})
    return sid

def moveset(t1, t2):
    m1 = MOVES[t1]; m2 = MOVES[t2] if t2 else MOVES["Normal"]
    mv = ["Tackle", m1[0][0], m2[0][0] if t2 else "Quick Bite", m1[1][0], m2[1][0], m1[2][0], m1[3][0]]
    lv = [1, 1, 7, 12, 20, 28, 40]
    # remove duplicates (e.g. Normal-types)
    out_m, out_l = [], []
    for a, b in zip(mv, lv):
        if a not in out_m: out_m.append(a); out_l.append(b)
    return out_m, out_l

# ---------- original 8 (ids 0-7 must stay the same for saves) + their evolutions ----------
legacy = [
 ("Cindercub","Fire",(45,55,40,60),"#F07A2A","#FFD34D","flame",0.45,"A fiery cub. Its tail flame burns brighter when it's happy.",
   ["Tackle","Ember","Quick Bite","Flare Dash","Inferno Burst"],[1,1,6,10,36]),
 ("Driplet","Water",(50,45,50,50),"#3D8BFF","#A8D8FF","drop",0.45,"A bouncy droplet that loves rainy days and splashing puddles.",
   ["Tackle","Bubble Jet","Quick Bite","Tide Crash","Torrent Wave"],[1,1,6,10,36]),
 ("Thornling","Grass",(50,50,50,45),"#4CAF50","#9CCC65","leaf",0.45,"A calm sprout. The leaf on its head turns toward the sun.",
   ["Tackle","Vine Lash","Seed Pelt","Thorn Storm","Bloom Beam"],[1,1,6,10,36]),
 ("Sparkbeetle","Electric",(40,50,40,65),"#F4D03F","#2B2B2B","antenna",0.5,"Its shell crackles with static. Touching it makes your hair stand up.",
   ["Tackle","Spark","Static Zap","Volt Charge","Thunder Crash"],[1,1,8,22,38]),
 ("Pebblit","Rock",(55,50,65,25),"#8D8D8D","#A1887F","rock",0.5,"It naps so still that hikers mistake it for an ordinary stone.",
   ["Tackle","Rock Toss","Pebble Burst","Boulder Drop","Landslide"],[1,1,8,24,38]),
 ("Puffbun","Normal",(55,45,45,55),"#F5E6CC","#F8A5C2","ears",0.6,"A fluffy hopper. Its long ears can hear a leaf fall.",
   ["Tackle","Quick Bite","Fluff Slam","Charm Beam","Crash Charge"],[1,1,8,18,34]),
 ("Mossnail","Grass",(50,40,60,30),"#C9A66B","#6FA35B","shell",0.55,"Moss grows on its shell. It is slow but very hard to knock over.",
   ["Tackle","Vine Lash","Seed Pelt","Mud Slap","Thorn Storm"],[1,1,7,15,26]),
 ("Ripplefin","Water",(45,50,45,60),"#2BB3A3","#E0F7F4","fin",0.5,"It hops between ponds on rainy nights, fins flapping.",
   ["Tackle","Bubble Jet","Tide Crash","Ice Shard","Torrent Wave"],[1,1,9,18,36]),
]
for (n,t,st,m,a,f,c,b,mv,lv) in legacy:
    used_names.add(n.lower())
    add(n,t,"",1,-1,0,st,{"main":m,"accent":a,"feature":f},c,3 if n not in("Cindercub","Driplet","Thornling") else 0,b,moves=mv,learn=lv)

# their evolutions (art params chosen to echo the base form)
legacy_evos = [
 # base id, [(name, type2, body, parts, levelToReachThis)]
 (0, [("Cinderfang","", "quad", ["flame_tail","ears_pointy","spikes"],16), ("Cindermaw","Fighting","tall",["flame_tail","flame_top","horns_big","claws"],34)]),
 (1, [("Dripfin","", "round", ["drop_top","fin_back","fish_tail"],16), ("Driptitan","Ice","wide",["drop_top","fin_back","crystal_top","shell"],34)]),
 (2, [("Thornback","", "quad", ["leaf_top","spikes","leaf_tail"],16), ("Thorncrest","Fairy","tall",["flower_top","vines","spikes","leaf_tail"],34)]),
 (3, [("Sparkscarab","Bug", "wide", ["antenna","wings_insect","spikes"],22)]),
 (4, [("Pebbleguard","Ground","round",["rock_top","spikes","claws"],22), ("Pebbletitan","Ground","wide",["rock_top","horns_big","spikes","claws"],38)]),
 (5, [("Puffhare","Fairy","tall",["ears_long","fluffy_tail","whiskers"],20)]),
 (6, [("Mossdome","Ground","wide",["shell","leaf_top","horns_small"],26)]),
 (7, [("Ripplefang","Dark","serpent",["fin_back","fish_tail","claws"],24)]),
]
for base_id, evos in legacy_evos:
    prev = base_id
    base = species[base_id]
    for i,(name,t2,body,parts,lvl) in enumerate(evos):
        stage = i + 2
        t1 = base["type"]
        total = 410 if stage == 2 else 530
        st = stats(total, random.choice(list(ARCH)))
        main, acc = base["main"], base["accent"]
        blurb = f"The evolved form of {species[prev]['name']}. " + random.choice(BLURB_OPEN[t1])
        mv, lv = moveset(t1, t2 or None)
        if base_id <= 2:  # starters keep their signature moves too
            mv, lv = base["moves"], base["learnAt"]
        nid = add(unique(name), t1, t2, stage, -1, 0, st,
                  {"main":main,"accent":acc,"body":body,"parts":parts,"pattern":"belly","eyes":"fierce" if stage==3 else "normal","size":1.0+0.12*(stage-1)},
                  max(0.1, base["catchRate"]-0.15*(stage-1)), 1, blurb, moves=mv, learn=lv)
        species[prev]["evolvesTo"] = nid
        species[prev]["evolveLevel"] = lvl
        prev = nid

# ---------- new lines: 6 per type ----------
line_count = 0
for t in TYPES:
    roots = ROOTS[t][:]
    random.shuffle(roots)
    for li in range(6):
        root = roots[li]
        n_stages = 3 if random.random() < 0.55 else 2
        t2 = random.choice(SECONDARY[t]) if random.random() < 0.4 else ""
        if t2 == t: t2 = ""
        arch = random.choice(list(ARCH))
        body = random.choice(BODIES)
        pool = TYPE_PARTS[t][:]
        if t2: pool += TYPE_PARTS[t2][:2]
        random.shuffle(pool)
        parts = pool[:1]
        pattern = random.choice(PATTERNS)
        eyes = random.choice(EYES[:3])
        suffixes = [random.choice(SUF1), random.choice(SUF2), random.choice(SUF3)]
        lvls = ([random.randint(14,18), random.randint(30,36)] if n_stages == 3 else [random.randint(18,26)])
        rarity = random.choice([3,3,2,2,1])
        catch = round(random.uniform(0.45,0.65),2)
        ids = []
        for s in range(n_stages):
            stage = s + 1
            total = {1:300, 2:410 if n_stages==3 else 470, 3:530}[stage] + random.randint(-20,20)
            st = stats(total, arch)
            main, acc = palette(t, stage)
            if s > 0 and len(pool) > s: parts = parts + [pool[s]]
            if stage == 3 and len(pool) > 3: parts = parts + [pool[3]]
            st_body = body if stage == 1 else (body if random.random() < 0.6 else random.choice(BODIES))
            name = unique(make_name(root, suffixes[s] if not (n_stages == 2 and s == 1) else random.choice(SUF2 + SUF3)))
            blurb = random.choice(BLURB_OPEN[t])
            if stage > 1: blurb = f"The evolved form of {species[ids[-1]]['name']}. " + blurb
            sid = add(name, t, t2 if (stage > 1 or random.random() < 0.7) else "", stage, -1, 0, st,
                      {"main":main,"accent":acc,"body":st_body,"parts":list(dict.fromkeys(parts)),"pattern":pattern,
                       "eyes":"fierce" if stage == 3 else eyes,"size":0.85+0.15*(stage-1)},
                      max(0.08, catch - 0.17*(stage-1)), rarity if stage == 1 else 0, blurb)
            if ids:
                species[ids[-1]]["evolvesTo"] = sid
                species[ids[-1]]["evolveLevel"] = lvls[s-1]
            ids.append(sid)
        line_count += 1

# ---------- legendaries: one-of-a-kind (not in tall grass yet) ----------
LEGENDS = [("Solarmane","Fire","Dragon"),("Abyssora","Water","Dark"),("Verdantus","Grass","Fairy"),
           ("Stormcrown","Electric","Flying"),("Glaciel","Ice","Steel"),("Terragon","Ground","Dragon"),
           ("Lumivale","Psychic","Fairy"),("Nocturnis","Ghost","Dark")]
for (n,t,t2) in LEGENDS:
    st = stats(600, "balanced")
    main, acc = palette(t, 3)
    pool = TYPE_PARTS[t][:3] + TYPE_PARTS[t2][:2]
    add(unique(n), t, t2, 1, -1, 0, st, {"main":main,"accent":acc,"body":random.choice(["tall","quad","bird","serpent"]),
        "parts":pool,"pattern":"stripes","eyes":"fierce","size":1.3}, 0.05, 0, "A legendary MonCub spoken of only in old stories.", legendary=True)

moves_out = [{"name":n,"type":t,"power":p,"accuracy":a} for t,lst in MOVES.items() for (n,p,a) in lst]
out = {"types":TYPES, "moves":moves_out, "species":species}
json.dump(out, open("/mnt/user-data/outputs/game/moncubs.json","w"), indent=1)

new = len(species) - 8
print("total species", len(species), "new", new, "lines", line_count)
from collections import Counter
print(Counter(s["type"] for s in species))
print("dual", sum(1 for s in species if s["type2"]))
print([s["name"] for s in species[:40]])
print([s["name"] for s in species[200:240]])
bad = [s["name"] for s in species if s["name"].lower() in BLOCK]
print("blocked hits", bad)
