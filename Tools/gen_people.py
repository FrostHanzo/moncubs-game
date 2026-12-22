"""Gen 3-5 style overworld people, as hand-placed pixel templates (16x24, rows from the top).

Writes Assets/Game/Resources/people.json, which both the Unity and the web version read (SpriteFactory.Person),
so they draw exactly the same pixels. Letters:
  O outline   S skin   s skin shade   E eye
  H hair      h hair shade   i hair light
  C cap       c cap shade    k cap light
  T shirt     t shirt shade  u shirt light
  P trousers  p trousers shade   F shoes   . nothing
Layers: body_<facing>_<frame> (frames 0 stand, 1-2 walk, 3-4 run), head_<facing>_<hair|cap>, long_<facing> (long hair). Facing 0 front, 1 back, 2 side (looking right).
"""
import json, os
E = "................"
def pad(rows, top):   # place rows at a given top row in a 24-row layer
    out = [E] * 24
    for i, r in enumerate(rows):
        assert len(r) == 16, (r, len(r))
        out[top + i] = r
    return out

HEADS = {
 "head_0_hair": ["................",
                 ".....OOOOOO.....",
                 "...OOHHiiHHOO...",
                 "..OHHiiHHHHHhO..",
                 "..OHHHHHHHHHhO..",
                 "..OHHhHHHHhHhO..",
                 "..OHSSSSSSSSHO..",
                 "..OHSSESSESSHO..",
                 "..OHSSESSESSHO..",
                 "..OsSSSSSSSSsO..",
                 "...OSSSSSSSSO...",
                 "....OOOOOOOO...."],
 "head_0_cap":  ["................",
                 ".....OOOOOO.....",
                 "...OOCCkkCCOO...",
                 "..OCCCkkCCCCcO..",
                 "..OCCCCCCCCCcO..",
                 ".OccccccccccccO.",
                 "..OHHSSSSSSHHO..",
                 "..OHSSESSESSHO..",
                 "..OHSSESSESSHO..",
                 "..OsSSSSSSSSsO..",
                 "...OSSSSSSSSO...",
                 "....OOOOOOOO...."],
 "head_1_hair": ["................",
                 ".....OOOOOO.....",
                 "...OOHHiiHHOO...",
                 "..OHHiiHHHHHhO..",
                 "..OHHHHHHHHHhO..",
                 "..OHHHHHHHHHhO..",
                 "..OHHHHHHHHHhO..",
                 "..OHHHHHHHHhhO..",
                 "..OhHHHHHHHHhO..",
                 "..OhHHHHHHHhhO..",
                 "...OhhHHHHhhO...",
                 "....OOOOOOOO...."],
 "head_1_cap":  ["................",
                 ".....OOOOOO.....",
                 "...OOCCkkCCOO...",
                 "..OCCCkkCCCCcO..",
                 "..OCCCCCCCCCcO..",
                 "..OccccccccccO..",
                 "..OHHHHHHHHHhO..",
                 "..OHHHHHHHHhhO..",
                 "..OhHHHHHHHHhO..",
                 "..OhHHHHHHHhhO..",
                 "...OhhHHHHhhO...",
                 "....OOOOOOOO...."],
 "head_2_hair": ["................",
                 "....OOOOOO......",
                 "..OOHHiiHHOO....",
                 ".OHHiiHHHHHHO...",
                 ".OHHHHHHHHHHhO..",
                 ".OHHHHHHHHhhhO..",
                 ".OHHHHHHHSSSSO..",
                 ".OHHHHHHSSSESO..",
                 ".OhHHHHsSSSESO..",
                 "..OhHHHsSSSSSSO.",
                 "...OhhOSSSSSO...",
                 "....OOOOOOOO...."],
 "head_2_cap":  ["................",
                 "....OOOOOO......",
                 "..OOCCkkCCOO....",
                 ".OCCCkkCCCCCO...",
                 ".OCCCCCCCCCCcO..",
                 ".OcccccccccccccO",
                 ".OHHHHHHHSSSSO..",
                 ".OHHHHHHSSSESO..",
                 ".OhHHHHsSSSESO..",
                 "..OhHHHsSSSSSSO.",
                 "...OhhOSSSSSO...",
                 "....OOOOOOOO...."],
}
LEGS_FRONT = [
 ["....OPPOOPPO....", "....OPPOOPPO....", "....OFFOOFFO....", ".....OO..OO....."],
 ["....OPPOOPPO....", "....OFFOOPPO....", ".....OO.OFFO....", ".........OO....."],
 ["....OPPOOPPO....", "....OPPOOFFO....", "....OFFO.OO.....", ".....OO........."],
]
TORSO_FRONT = ["....OOTTTTOO....",
               "...OTTuTTTTtO...",
               "..OTTTuTTTTttO..",
               "..OTtOTTTTTOtO..",
               "..OSOTTTTTTOSO..",
               "...OOPPPPPPOO...",
               "....OPPPpPPO...."]
# arms swing a little on step frames: the hand on the side of the raised foot goes forward (up a row)
TORSO_FRONT_SWING = [None,
              ["....OOTTTTOO....", "...OTTuTTTTtO...", "..OTTTuTTTTttO..", "..OSOTTTTTTOtO..", "...OOTTTTTTOSO..", "...OOPPPPPPOO...", "....OPPPpPPO...."],
              ["....OOTTTTOO....", "...OTTuTTTTtO...", "..OTTTuTTTTttO..", "..OTtOTTTTTOSO..", "..OSOTTTTTTOO...", "...OOPPPPPPOO...", "....OPPPpPPO...."]]
TORSO_BACK = ["....OOTTTTOO....",
              "...OTTTTTTTtO...",
              "..OTTTTTTTTttO..",
              "..OTtOTTTTTOtO..",
              "..OSOTTTTTTOSO..",
              "...OOPPPPPPOO...",
              "....OPPPpPPO...."]
SIDE = [
 [".....OOTTOO.....",
  "....OTTTTTTO....",
  "....OTTOTTtO....",
  "....OTTOTTtO....",
  "....OTTOSTtO....",
  "....OOPPPPOO....",
  ".....OPPPPO.....",
  ".....OPPPPO.....",
  ".....OPPPPO.....",
  ".....OFFFFFO....",
  "......OOOOO....."],
 [".....OOTTOO.....",
  "....OTTTTTTO....",
  "....OTTTOTtO....",
  "....OTTTOTtO....",
  "....OTTTOSOO....",
  "....OOPPPPOO....",
  ".....OPPPPO.....",
  "....OppOOPPO....",
  "...OppO..OPPO...",
  "..OFFFO..OFFFO..",
  "...OOO....OOO..."],
 [".....OOTTOO.....",
  "....OTTTTTTO....",
  "....OTOTTTtO....",
  "....OTOTTTtO....",
  "....OSOTTTtO....",
  "....OOPPPPOO....",
  ".....OPPPPO.....",
  "....OPPOOppO....",
  "...OPPO..OppO...",
  "..OFFFO..OFFFO..",
  "...OOO....OOO..."],
]
# running (frames 3 and 4): wider strides, a knee up, arms pumping. In side view the head leans forward a pixel (SpriteFactory.Person)
RUN_FRONT = [
 ["....OOTTTTOO....",
  "...OTTuTTTTtO...",
  "..OSTTuTTTTttO..",
  "..OOOTTTTTTOtO..",
  "...OTTTTTTTOSO..",
  "...OOPPPPPPOO...",
  "....OPPPpPPO....",
  "....OFFOOPPO....",
  ".....OO.OPPO....",
  "........OFFO....",
  ".........OO....."],
 ["....OOTTTTOO....",
  "...OTTuTTTTtO...",
  "..OTTTuTTTTTSO..",
  "..OtOTTTTTTOOO..",
  "..OSOTTTTTTTO...",
  "...OOPPPPPPOO...",
  "....OPPPpPPO....",
  "....OPPOOFFO....",
  "....OPPO.OO.....",
  "....OFFO........",
  ".....OO........."],
]
RUN_BACK = [
 ["....OOTTTTOO....",
  "...OTTTTTTTtO...",
  "..OSTTTTTTTttO..",
  "..OOOTTTTTTOtO..",
  "...OTTTTTTTOSO..",
  "...OOPPPPPPOO...",
  "....OPPPpPPO....",
  "....OFFOOPPO....",
  ".....OO.OPPO....",
  "........OFFO....",
  ".........OO....."],
 ["....OOTTTTOO....",
  "...OTTTTTTTtO...",
  "..OTTTTTTTTTSO..",
  "..OtOTTTTTTOOO..",
  "..OSOTTTTTTTO...",
  "...OOPPPPPPOO...",
  "....OPPPpPPO....",
  "....OPPOOFFO....",
  "....OPPO.OO.....",
  "....OFFO........",
  ".....OO........."],
]
RUN_SIDE = [
 ["......OOTTOO....",
  ".....OTTTTTTO...",
  ".....OTTTTOTO...",
  "....OSOTTTOSO...",
  ".....OOTTTtO....",
  ".....OOPPPPOO...",
  "......OPPPPO....",
  "....OPPPOOPPPO..",
  "...OPPO....OPPO.",
  "..OFFFO....OFFO.",
  "...OOO......OO.."],
 ["......OOTTOO....",
  ".....OTTTTTTO...",
  ".....OTOTTTTO...",
  ".....OSOTTTtO...",
  ".....OOTTTtSO...",
  ".....OOPPPPOO...",
  "......OPPPPO....",
  "....OpppOOPPPO..",
  "...OppO....OPPO.",
  "..OFFFO....OFFO.",
  "...OOO......OO.."],
]
LONG = {
 "long_0": pad(["..OH........HO..", "..OH........HO..", "..OH........HO..", "..OHO......OHO..", "..OhO......OhO..", "...O........O..."], 9),
 "long_1": pad(["...OHHHHHHHHO...", "...OHHHHHHHHO...", "...OHHHHHHHHO...", "...OHHHHHHHHO...", "...OhHHHHHHhO...", "....OOOOOOOO...."], 10),
 "long_2": pad([".OhHO...........", ".OHHO...........", ".OHHHO..........", "..OHHO..........", "...OO..........."], 10),
}
layers = []
for name, rows in HEADS.items(): layers.append({"name": name, "rows": pad(rows, 0)})
for f in range(3):
    torso = TORSO_FRONT_SWING[f] or TORSO_FRONT
    layers.append({"name": "body_0_%d" % f, "rows": pad(torso + LEGS_FRONT[f], 12)})
    back = TORSO_BACK if f == 0 else [r.replace("u", "T") for r in TORSO_FRONT_SWING[f]]
    layers.append({"name": "body_1_%d" % f, "rows": pad(back + LEGS_FRONT[f], 12)})
    layers.append({"name": "body_2_%d" % f, "rows": pad(SIDE[f], 12)})
for i in range(2):
    layers.append({"name": "body_0_%d" % (3 + i), "rows": pad(RUN_FRONT[i], 12)})
    layers.append({"name": "body_1_%d" % (3 + i), "rows": pad(RUN_BACK[i], 12)})
    layers.append({"name": "body_2_%d" % (3 + i), "rows": pad(RUN_SIDE[i], 12)})
for name, rows in LONG.items(): layers.append({"name": name, "rows": rows})
for l in layers:
    assert len(l["rows"]) == 24 and all(len(r) == 16 for r in l["rows"]), l["name"]
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "Assets", "Game", "Resources", "people.json")
json.dump({"width": 16, "height": 24, "layers": layers}, open(out, "w"), indent=1)
print("wrote", len(layers), "layers")
