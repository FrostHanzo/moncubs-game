# MonCubs — Project Log

Unity project: `C:\Users\Matth\Pokemon remake` · Unity 6.7 LTS (6000.7.0f1) · Windows
This file records every change, decision and setup step so nothing falls through the gaps.
Newest entries go at the top of the **Change log**.

---

## How to play right now
1. Open the project in Unity and make sure **SampleScene** is open.
2. Press **Play**. The game builds itself — no setup in the editor needed.
3. Controls: **WASD / Arrows** move · **Shift** run · **Space** talk / read signs / pick up items · **F** fish (face water) · **Esc** menu & save · **P → Follow** walking partner · **B** Satchel · **P** team · **M** MonDex · **Space / Enter / click** skip text.
4. Walk through the doors of a **Rest Center** (red roof, white cross) to heal. Walk into a **Mart** (blue roof) to shop. Walk into a **Gym** (purple roof) to challenge it.

## Where things live
| What | File |
|---|---|
| Start-up, world, people, dialogue, saving | `Assets/Game/Scripts/GameManager.cs` |
| Battles, catching, trainers, evolution | `Assets/Game/Scripts/GameManager.Battle.cs` |
| All menus and on-screen boxes (title, battle, team, MonDex) | `Assets/Game/Scripts/GameManager.UI.cs` |
| Types, 18-type chart, MonCub loading, save format | `Assets/Game/Scripts/GameData.cs` |
| World loading: every map, exits, people, grass zones | `Assets/Game/Scripts/WorldData.cs` |
| Satchel items, prices, what each Mart sells | `Assets/Game/Scripts/Items.cs` |
| **All 32 maps** (towns, routes, Gyms, League) with people, exits, signs | `Assets/Game/Resources/maps.json` |
| All pixel art drawn in code (animated tiles, people, every MonCub) | `Assets/Game/Scripts/SpriteFactory.cs` |
| **All 312 MonCubs + all moves** (data) | `Assets/Game/Resources/moncubs.json` |
| Pebble Town region source (used by the generator, not loaded by the game) | `Assets/Game/Resources/world_map.txt`, `npcs.json` |
| Generators (Python) | `Tools/gen_moncubs.py` (MonCubs), `Tools/gen_world.py` (Pebble region), `Tools/gen_region.py` (all 32 maps → maps.json) |
| This log | `PROJECT_LOG.md` (project root) |

**Game save file:** `%USERPROFILE%\AppData\LocalLow\DefaultCompany\Pokemon remake\critter_save.json`
(Delete it to start completely fresh, or use **New Game** on the title screen.)

## Quick edits
- **Change the world:** edit `world_map.txt`. Legend: `.` grass · `,` meadow grass · `;` forest grass · `:` highland grass · `"` lake reeds ·
  `T` tree · `P` pine · `~` water · `=` path · `S` sand · `B` bridge · `F` flowers · `H` rest tent · `r` boulder · `#` cliff · `f` fence ·
  `R` roof · `W` wall · `D` door · `s` sign. Every row must be the same length (64). Bump `MapVersion` in GameManager.cs after big changes.
- **People/trainers:** edit `npcs.json` (positions count y **up from the bottom** row; facing 0 down, 1 up, 2 right, 3 left).
- **Which MonCubs live in which grass, and their levels:** `World.Load()` in `WorldData.cs`.
- **Encounter rate:** `EncounterChance` in `GameManager.cs` (0.12 = 12% per step in tall grass).
- **Tweak a MonCub:** edit its entry in `moncubs.json` (name, stats, colours, body, parts, moves, evolution level).
- Re-running the Python generators would overwrite hand edits — edit the JSON directly instead, or change the generator and re-run.
- **Generator run order (current):** from `Tools/`: gen_overworld → gen_starter → gen_centers → gen_marts → gen_legends → gen_league → gen_field → gen_extras → gen_multi → gen_dexorder → gen_designs → sync_web_data → export_sprites, then `check_world.py` and `check_playthrough.py`.

## MonCubs (all original)
**312 MonCubs**: the original 8 (ids 0–7, keep these ids — saves use them) + their evolutions (12) + 108 new evolution lines
(6 per type, 2–3 stages each) + 8 legendaries (not in the wild yet).
- **18 types** with the full matchup chart, including immunities (e.g. Ghost can't hit Normal, Ground can't hit Flying). Many MonCubs have two types.
- Starters: Cindercub → Cinderfang (Lv 16) → Cindermaw (Lv 34); Driplet → Dripfin → Driptitan; Thornling → Thornback → Thorncrest.
- Each type has 4 moves (40 / ~55 / ~75 / 95 power). MonCubs learn new moves at levels 1, 7, 12, 20, 28, 40.
- Art: the original 8 keep their hand-made look; all others are built from a body shape + parts (ears, horns, wings, tails, flames, crystals…)
  + pattern + eye style, coloured by type. Evolutions get more parts and deeper colours.
- Names were checked against a hand-made list of real Pokémon names. (Downloading the full official list was blocked by auto mode,
  so a full check against every name is still a to-do.)

## The region: 12 towns, 11 routes, 8 Gyms, the League
Travel is a chain going east: Pebble Town → Route 2 → Willowmere → Route 3 → … → Summit City.
Every town has a **Rest Center** and a **Mart**. A Guard blocks each Gym town's east exit until you beat that Gym.

| # | Town | Look | Gym (Leader – type – badge – levels) |
|---|---|---|---|
| 1 | Pebble Town (Route 1 around it: Sunny Meadow, Breezy Lake, Whisperwood, Cragtop) | meadow | — (start; Dr. Hazel's Lab = starter choice; Fishing Rod gift) |
| 2 | Willowmere | forest | Willa – Grass – Leaf Badge – 12, 14 |
| 3 | Meadowbrook | meadow | — (Kind Grandpa gives 3 Level Treats) |
| 4 | Coralport | beach | Marin – Water – Tide Badge – 16–18 (Better Rod; Surfboard after 2 badges) |
| 5 | Emberfall | volcanic | Pyra – Fire – Ember Badge – 20–22 |
| 6 | Sparkton | city | Volta – Electric – Volt Badge – 24–27 |
| 7 | Harborlight | beach | — (Dock Worker: 5 Ultra Orbs; Old Captain: Expert Rod) |
| 8 | Stonereach | mountain | Petra – Rock/Ground – Boulder Badge – 29–32 |
| 9 | Frostpeak | snow | Nix – Ice – Frost Badge – 34–37 |
| 10 | Mistvale | marsh | Sable – Psychic/Ghost – Mind Badge – 39–42 |
| 11 | Drakespire | mountain | Rhydian – Dragon – Wyrm Badge – 44–48 |
| 12 | Summit City | city | **MonCub League**: League Ace Corvin (50–52) → **Champion Aurora** (6 MonCubs, 53–56). Needs all 8 badges. |

Routes 2–12: wild levels climb from 4–8 (Route 2) to 42–48 (Route 12), each with its own types and look
(meadow, forest, beach, marsh, volcanic, snow, mountain). 4 trainers per route (6 on Route 12) + 3 items to pick up.
Totals: 32 maps, 164 people, 80 trainers. Wild MonCubs at high levels appear already evolved.

## Satchel items (modelled on the classic set up to Gen 5, original names)
- **Orbs:** Catch (×1), Super (×1.5), Ultra (×2), Prime (never fails – Champion prize), Swift (×4 on turn 1), Dusk (×3 in forest/marsh/volcanic),
  Net (×3 vs Water/Bug), Nest (better on low levels), Timer (better each turn), Repeat (×3 if already caught), Heal (heals what it catches).
- **Medicine:** Potion 20, Super Potion 50, Hyper Potion 200, Max Potion full, Full Restore full, Spring Water 50, Fizzy Pop 60, Sunny Lemonade 80, Meadow Milk 100, Revive (half), Max Revive (full).
- **Battle tonics:** Power (Attack), Guard (Defense), Speed (Speed), Focus (critical hits) – last until you switch or the battle ends.
- **Other:** Repel / Super Repel / Max Repel Spray (100/200/250 steps), Escape Rope (back to last Rest Center), Level Treat (+1 level, can trigger evolution).
- **Coins:** start with 3000; trainers pay level × 30, Gym Leaders level × 120; losing all MonCubs drops 10% and sends you to your last Rest Center.
- **Marts** stock more as you earn badges (Super Orb at 1, Revive at 2, Hyper Potion at 3, Ultra Orb at 4, Max Potion at 5, Full Restore at 7)
  plus town specials (e.g. Net/Nest Orbs in Coralport, Dusk Orb in Mistvale, every special orb in Summit City). Buy 10 Catch Orbs → free Super Orb.

## Decisions
- Original creatures, names and art only — no Pokémon characters, names or art (copyright).
- Everything (world, art, UI) is built in code for now so it can be changed quickly; real art can replace it piece by piece later.
- Uses Unity's new Input System (the project is set to "Input System Package (New)").
- The game only starts itself in **SampleScene**, so other scenes you make won't be affected.
- Building through the project folder + screen control, because the MCP for Unity connection didn't reach Claude's cloud chats (see setup notes).

## Setup notes (2026-12-13)
- **MCP for Unity** v10.3.0 installed via Package Manager (git URL `https://github.com/CoplayDev/unity-mcp.git?path=/MCPForUnity#main`).
- **Git for Windows** installed (Unity needs it for git-URL packages).
- **uv** installed with `winget install --id=astral-sh.uv -e`. Path:
  `C:\Users\Matth\AppData\Local\Microsoft\WinGet\Packages\astral-sh.uv_Microsoft.Winget.Source_8wekyb3d8bbwe\uvx.exe`
  — set in MCP for Unity → Advanced → UVX Path (Unity couldn't find it on PATH).
- MCP for Unity transport set to **Stdio**; Claude Desktop shows **Configured**.
- Claude is the Microsoft Store version, so its real settings file is
  `%LOCALAPPDATA%\Packages\Claude_pzs8sxrjxfjjc\LocalCache\Roaming\Claude\claude_desktop_config.json`
  (the plugin wrote to `%APPDATA%\Claude\` instead). The `unityMCP` entry was added there by hand and the file was fixed so it's valid.
- Even so, the Claude app reported no local tools, so the direct connection isn't usable from cloud chats yet.
- A Claude Code helper skill was installed at `C:\Users\Matth\.claude\skills\unity-mcp-skill` by a mis-click. Harmless; only Claude Code uses it.

## Backups
A Unity `.gitignore` is in the project root. To back up with **GitHub Desktop**:
File → Add local repository → choose `C:\Users\Matth\Pokemon remake` → "create a repository" if asked → Commit → Publish.
Commit after each working session so every version can be restored.

---

## Change log

### 2026-12-24 — New opening built around the redesigned MonCubs (Unity + web)
- Opening timeline (~25 s): FrostHanzo presents → 3 world shots, each with one MonCub on the ground and a flier crossing the other way (Chillling + Soarbit, Acornbit + Gustbud, Dojoling + a big Tempestclaw) → NEW parade scene: three rows of 24 evolved MonCubs streaming across the amethyst sky, "A WHOLE NEW WORLD OF MONCUBS" → starter cut-ins with each final form looming behind as a glowing outline ("grows into ...") → NEW face-off: the three final starters rise into a storm with lightning flashes, "CHOOSE YOUR PARTNER" → Lumivale outline reveal → title.
- engine.js: GUI.DrawTexture now mirrors on a negative width/height, like Unity.
- `videoMode` flag hides the skip hint for recordings. A 1080p60 video of the opening with the theme is in the chat (MonCubs_Amethyst_Opening.mp4).

### 2026-12-24 — Hand-designed families, batch 7: every MonCub done (Unity + web)
- Last 16 families (MonDex 262–304): yeti, winged psychic sphinx, gargoyle on its perch, will-o-wisp → grand wisp jellyfish, heart-spotted fawn → blossom-antlered fairy stag, haunted stump → great haunted tree, shadow froglet → scarfed ninja frog → twin-blade ninja toad, scorpion, champion-belt wrestling badger, mantis shrimp boxer, crane chick → one-legged crane master, kung-fu panda, crayfish → steel-clawed lobster, tarsier → floating oracle, nautilus → grand hypnotic nautilus, anvil pup → lightning-hammer forge golem.
- Every one of the 312 MonCubs now uses hand-designed art (starters, all families, legends) plus the shading pass. The generic designer is only a fallback now. Sprites baked for Unity.

### 2026-12-24 — Hand-designed families, batch 6 (Unity + web)
- 17 more families (MonDex 217–261): battery mouse → plug-tailed robot mouse, beaver → log-hauling beaver, elver → coiled thunder eel, tapir → floating dream tapir, glitter bunny → moon rabbit, walrus pup → tusked walrus on an ice floe, ice-drake hatchling → frost dragon, mud croc → rock-armoured croc, iron calf → forge-horned iron bull, dino hatchling → tyrant dragon, pterosaur → frost pterosaur, ice plesiosaur → loch serpent, snowflake sprite → hail crystal spirit, polar bear cub → ice-armoured bear, boxing joey → steel-gauntlet kangaroo titan, bell spirit → third-eye bell totem, iron bulldog → spiked steel mastiff. Sprites baked for Unity.

### 2026-12-24 — Hand-designed families, batch 5 (Unity + web)
- 17 more families (MonDex 174–216): swift → crowned swallow king, hippo calf with a bubble shield, spark bat → storm bat, meerkat lookout → armoured sentinel, shadow manta → great sky manta, plump pigeon → storm pigeon, sheet ghost with a lantern, haunted pumpkin → jack-o-lantern with vine arms, candle spirit → candelabra spirit, fire newt → magma salamander, fire chick → blazing rooster, coal tortoise → volcano tortoise, fire monkey → boxing ape → flaming gorilla, flame weasel, black kitten → winged shadow panther, jackal pup → standing jackal guardian, static spiderling → thunder tarantula on a glowing web. All get the new shading pass. Sprites baked for Unity.

### 2026-12-24 — Shading and shadows on every MonCub (Unity + web)
- New detail pass in SpriteFactory.Design.js runs on every sprite after the big gradient: light from the top-left, a two-step cool purple core shadow on each part's bottom-right (inner step dithered), a warm highlight along top-left rims, and a contact shadow under overlapping parts (head over body, belly edges, shells, wings). Thin 1-pixel bits keep their colour. Eyes are drawn after, so they stay crisp. Unity sprites re-baked.

### 2026-12-24 — Hand-designed families, batch 4 (Unity + web)
- 16 more families (MonDex 131–173): sludge blob → smokestack hermit snail, stag beetle, crystal fox with gem tails, clockwork scarab, pebble hedgehog → crystal-spined boulderhog, trilobite, bandit raccoon with a stolen coin, gear sprite → gear golem, boulder armadillo, geode → crystal king crab, clay pup → ancient clay guardian lion, flint spear-beak bird, duckling → bow-tied fairy goose, crow → storm crow, lantern puppy with a tail lamp, shooting-star sprite → haloed wish star. Sprites baked for Unity.

### 2026-12-24 — Hand-designed families, batch 3 (Unity + web)
- 16 more families (MonDex 88–130): shadow pup → smoky-maned hellhound, pangolin → steel pangolin, magnet nut → winged satellite → ringed psychic orb, dewdrop sprite → butterfly fairy, sea-dragon pup → comet dragon, cloud-wool lamb → woolly cloud dragon, petal foal → golden-horned blossom stallion, sparrow → hawk → great eagle, flying squirrel → colugo glider, owl chick → horned owl, peacock chick → storm peacock with an eyed fan, weevil → rhinoceros beetle, firefly → crowned firefly queen, fern chameleon → leafy dragon, cicada → horned thunder cicada, spiny caterpillar → spiked cocoon → eyespot poison moth. Sprites baked for Unity.

### 2026-12-24 — Hand-designed families, batch 2 (Unity + web)
- 16 more families (MonDex 46–96): acorn-cap squirrel, radish sprout → root giant, flytrap bud → great jawed plant, penguin chick → icicle-horned penguin → emperor with an ice crest, snow-leopard cub with a mind gem → mystic leopard, skunk kit → toxic-cloud skunk, bog slug → glowing sea-slug, mole pup → drill-nosed mole, sand gecko → frilled desert lizard, rhino calf → boulder-horned rhino, aura elephant → floating elephant sage, dragonfly nymph → four-winged storm dragonfly, grub → bumblebee → steel hornet knight, cricket → mantis, goat kid → slate-armoured ram, baby dragon → wyvern → storm dragon (Champion Aurora's lead). Sprites baked for Unity.

### 2026-12-24 — Hand-designed families, batch 1 + Unity uses the web sprites (Unity + web)
- 15 more families hand-designed (FAMILY_ART in SpriteFactory.Design.js), MonDex 10–45 incl. Rook's team: koi → shark-fish, seal pup → narwhal-seal, seahorse → kelp knight, tadpole → horned frog → lily-pad bullfrog, duckling → swan-duck, coral polyp → coral hippo, axolotl → salamander → mud crocodile, jellyfish → jelly sea-dragon, ladybug → lightning stag beetle, pebble → rock armadillo → boulder titan, bunny → ribbon hare, mossy snail → hill-carrying tortoise, chick → rooster, ash ferret → fire weasel, leaf-eared bear cub → treant bear. Not every family changes posture.
- **Unity now shows exactly the web art**: `Tools/export_sprites.py` bakes every MonCub's front and back sprite into `Assets/Game/Resources/moncub_sprites.txt`, and `SpriteFactory.Creature` loads from it (the C# drawing code is the fallback). Run it after any sprite change.

### 2026-12-24 — Starter lines hand-designed, Pokémon style (Unity + web)
- The three starter lines are now hand-designed (STARTER_ART in SpriteFactory.Design.js/.cs), each one animal + one element with evolutions that change shape:
  - Grass: Thornling (leaf-spined hedgehog pup with a sprout) → Thornback (leafy-backed quadruped, vine tail) → Thorncrest (big beast with a rose bush on its back).
  - Fire: Cindercub (fox kit, ember tail) → Cinderfang (running fox, flaming paws and tail) → Cindermaw (upright fox martial artist, flame mane and burning fists).
  - Water: Driplet (otter pup with a droplet crest) → Dripfin (sleek swimming otter) → Driptitan (upright otter knight with ice armour, tusks and a shell shield).

### 2026-12-24 — Every MonCub redesigned, hand-made legends (Unity + web)
- **New MonCub designs** (`SpriteFactory.Design.js/.cs`, data from `Tools/gen_designs.py`): every one of the 124 evolution families has its own body plan, from 34 kinds (foxes, deer, lizards, frogs, slim fighters, bears, balls, eggs, perching and chubby birds, birds in flight, coil serpents, cobras, fish, bees, ladybird beetles, jellyfish, octopuses, block and boulder golems, bulbs, cacti, blob and cone slimes, crabs, scorpions, snails with three shell shapes, turtles, bats, moths, bunnies, monkeys, sheet ghosts and flame wisps). Any two families with the same body plan differ in at least 3 of head, crown, back piece, tail and pattern.
- Evolutions keep the family look and grow, like Pokémon: bigger, upgraded horns or ears, a back piece on the final form, sharper eyes and fangs. Pokémon-style faces: eyes with a coloured iris and a shine, cheek marks on cute first stages. Shading and patterns on every body.
- **The eight legends are hand-designed** and fill the frame: Lumivale (the cover legend: an amethyst sky serpent with crystal horns and crescent-moon fins), Nocturnis (shadow of the Long Night), Solarmane (sunrise lion), Stormcrown (thunderbird), Glaciel (ice-and-steel titan), Terragon (armoured earth dragon), Verdantus (flowering forest stag), Abyssora (midnight-sea leviathan). New colours and MonDex entries for each.
- The opening intro and title screen use the new art (the title outline is now Lumivale).
- Run order: ... gen_multi → gen_dexorder → gen_designs → sync_web_data → export_sprites.

### 2026-12-24 — First rival battle can be lost, like Gen 3-5 (Unity + web)
- Losing the very first battle with Rook on Route 1 no longer sends you home or costs Coins: he gloats, your team is healed, and the story carries on, as in the Gen 3-5 games.

### 2026-12-24 — MonDex numbered like the Pokédex (Unity + web)
- Every MonCub now has a regional MonDex number (`dexNo` in moncubs.json): each evolution family sits together, the three starter families come first (Grass, Fire, Water), the rest follow in the order you meet them on the journey, and the 8 legends close the MonDex. Species ids are unchanged, so saves are safe.
- The in-game MonDex lists MonCubs in this order and shows these numbers (also on the summary screen).
- New `Tools/gen_dexorder.py`, run after gen_multi.py. The walkthrough guide's MonDex tab uses the same order.

### 2026-12-24 — Credits file and Windows app
- **`Web/CREDITS.txt`**: who made the game, where the art, music and lettering come from, what inspired it, and the software it uses. It ships with the website and the Windows app. Add to it whenever something made by someone else goes in the game.
- **Windows app** (`desktop/`, `.github/workflows/windows-app.yml`): each change to `Web/` makes GitHub build `MonCubs-Amethyst-Setup.exe`. Installed copies update themselves.

### 2026-12-24 — Gen 3-5 style Pebble Town, faint coins HUD, controller support (Unity + web)
- **Pebble Town rebuilt like Littleroot / Twinleaf / Nuvema**: your house and Rook's house side by side with mailboxes, Dr. Hazel's bigger lab with the road curving to its door, fenced flower gardens, a fishing pond, signs, and trees all round. No Rest Center or Mart (Mom heals you at home); the old Mart helper now says so.
- **New game starts in your bedroom** upstairs (bed, PC, TV, GameBox), with stairs down to Mom. New map Rook's House (his mom and little brother). Fly to Pebble Town lands in front of your house. Blacking out before your first Rest Center sends you home to Mom.
- **HUD**: the top-left box (team, coins, MonDex, badges) is gone; just a faint coin count is left (plus Repel steps while one is active).
- **Controllers**: any gamepad works (Xbox, PlayStation, Switch Pro, 8BitDo and most USB/Bluetooth pads; Unity Input System and the browser Gamepad API). D-pad or stick move, A talk/confirm, B back or hold to run, X/Start menu, Y bike, Select map, L/R rotate. The hint bar switches to controller buttons when one is connected. Unity: new `GameKeys.cs` stands in for `Keyboard.current`.
- Tools: new `Tools/gen_starter.py` (run right after gen_overworld.py); mapVersion 8 (old saves outside a Rest Center wake up in your room).

### 2026-12-23 — Tag battles: twins and two trainers at once (Unity + web)
- **Twins**: five pairs (Routes 2, 5, 7, 14, 16) stand side by side and battle as a team. Each sends one MonCub; when one faints, only that twin sends a replacement. Beating them marks both as defeated. With just one able MonCub they tell you to come back with two, like Gen 5.
- **Two trainers spot you at once**: if you step where two trainers can both see you, both get the "!", walk over, say their lines, and fight you together in a Double Battle (Gen 4-5 style). Three set-ups where two sight lines cross: Routes 4, 9 and 12. With only one able MonCub, you fight just the first trainer.
- Data: new `partner` field on trainers; `Tools/gen_multi.py` now places the twins and the crossing pairs without blocking paths.

### 2026-12-23 — Double, Triple and Rotation Battles, like Gen 5 (Unity + web)
- **Double Battles**: two MonCubs a side. Each of yours picks its own command, and a target when there's a choice. Moves whose names end in wave, storm, rumble, landslide, howl, gale, torrent, miasma, rockfall, roar or mudslide hit every foe for 75% ("hits all" on the button).
- **Triple Battles**: three a side in a row. The MonCubs on the ends can only reach the foes in front of them and the middle; **Shift** moves an end MonCub to the middle.
- **Rotation Battles**: three a side on a turning wheel. Only the one at the front fights. Rotate the wheel left or right (Q / E or the buttons) once a turn for free before you choose a move; trainers sometimes rotate too. The back two stand smaller and dimmer behind the front one.
- Everyone acts in one turn order (priority, then Speed). Each MonCub keeps its own stat changes. Fainted foes are replaced straight away from the trainer's bench; you choose your replacements after the turn. Glare-type abilities hit every foe. Items from the Satchel count as that MonCub's action. Every MonCub on the field shares the XP.
- Gen 5 layout: foes' info boxes top left, yours on the right, a ▼ over the MonCub choosing.
- **24 route trainers** now battle this way (13 Double from Route 3 on; 6 Triple and 5 Rotation in the second half of the journey), with teams topped up from that route's wild MonCubs. Like Gen 5, they fall back to a single battle if you have only one MonCub that can fight.
- New files: `GameManager.Multi.cs/.js`, `Tools/gen_multi.py` (run after gen_extras.py). The battle code now has `GiveXp`, `BattleWon` and `EndOfTurnSide`, so all formats share the same rules.

### 2026-12-23 — Gen 3-5 review: playthrough check, special split, smarter trainers, battle transitions, doors and footprints (Unity + web)
- **Playthrough check** (`Tools/check_playthrough.py`): plays the story on the map data from a new game: walks everywhere it can, beats every Gym, story trainer, the Elite Four and the Champion it reaches, picks up key items, and opens badge gates. Result: all 8 badges in order, then the League and the Champion. The level curve along the new route order rises steadily (Route 1 Lv 2–8 → Champion Lv 60).
- **Physical/special split (Gen 4–5)**: every MonCub now has **Sp. Atk** and **Sp. Def** (worked out from its types and stats, so fire, water, psychic and dragon types lean special; rock, fighting and steel types lean physical). Every damaging move is Physical or Special (punches, bites, charges vs beams, blasts, waves, breaths). A burn only halves physical moves. The Summary screen and the level-up stat box show all six stats; moves show their category.
- **25 natures** like Gen 3–5 (every stat pair plus five neutral ones). Existing MonCubs keep their nature.
- **Smarter trainers**: trainers usually pick the move that hurts most (type matchup, STAB, their stronger attacking stat vs your defence); wild MonCubs still pick at random. Gym Leaders, the rival, the Elite Four and the Champion use a Hyper Potion once when they drop to a quarter HP.
- **XP for everyone who fought** (Gen 5 style): every MonCub that battled a foe gets its XP, not just the one on the field at the end.
- **Battle transitions**: the screen flashes twice, then wipes: sliding bars for wild MonCubs, falling blinds with a rolling orb for trainers, closing shutters with a gold streak for Gym Leaders, the rival, the Elite Four, the Champion and legendaries. The battle opens from the middle.
- **Doors open**: stepping into a building shows the door swinging open (with a sound) before the fade; coming out, the door behind you is open for a moment.
- **Footprints** in sand and snow that fade behind you.
- People placed by the side-content generators no longer bunch up next to each other.
- Still not done: **double battles**.

### 2026-12-22 — The whole region redesigned in 2D, like Hoenn, Sinnoh and Unova (Unity + web)
- The world is no longer one long west-to-east line. Towns are spread across the region and routes run north, south, east and west, with bends, loops and shortcuts. The story and gym order are the same.
- **Main journey (a big loop round the region):** Pebble Town → Route 1 → Route 2 (bends north) → Willowmere → Route 3 → Meadowbrook (a crossroads with four exits) → Route 4 south → Coralport → Route 5 along the south coast → Emberfall → Route 6 north → Sparkton → Route 7 north → Harborlight → Route 8 → Stonereach → Route 9 west → Frostpeak → Route 10 south → **Thistle Hollow** → Route 16 west → Mistvale → Route 11 north → Drakespire → Route 12 east → Summit City.
- **New places:** two villages, **Thistle Hollow** (between Frostpeak and Mistvale) and **Driftwood Isle** (an island village across the sea). Five new routes:
  - **Route 14** (Meadowbrook to Sparkton, opens at 4 badges); Route 13 now loops from Meadowbrook onto it.
  - **Route 15** (a marsh river you surf, Willowmere to Mistvale, opens at 7 badges).
  - **Route 16** (marsh, Thistle Hollow to Mistvale).
  - **Route 17** (open sea from Harborlight to Driftwood Isle; needs the Surfboard).
  - **Skyline Bridge** (Route 18), a long bridge over the sea from Thistle Hollow to Harborlight (opens at 6 badges).
- Shortcut guards keep the story order; each shortcut becomes a fast way home once you pass it.
- Routes now come in more shapes: wide east-west routes, tall north-south ones, L-shaped bends, water routes and a bridge. Every route entrance runs straight in for a few steps.
- Mirror Lake is now reached from Route 7's west side; Ember Cavern from Route 11's west side.
- The **Town Map** is now drawn from the layout stored in `maps.json` (`region`), so the map and the world always match. Sea routes show as lanes over the water and the bridge as a grey span.
- 148 maps, mapVersion 7 (old saves wake up at their last Rest Center). New world checker: `Tools/check_world.py`.
- Generator run order: gen_overworld → gen_centers → gen_marts → gen_legends → gen_league → gen_field → gen_extras → sync_web_data, then check_world.

### 2026-12-21 — Safari Zone gate building, like Gen 4's Great Marsh (Unity + web)
- Mistvale now has a big green-roofed **Safari Zone Gate** in the south of town, with a sign by the door.
- Inside: Warden Moss at the counter takes the 500 Coins, then you walk out through the doorway at the back into the park. Without paying, the Warden stops you at the doorway. Ranger Tess gives tips.
- The park's exit mat brings you back into the gate and asks first: "Leave the Safari Zone? Your Safari Game will end."
- When time or orbs run out, you're sent back to the gate's counter. 130 maps; every map is reachable on foot now.

### 2026-12-21 — Gap batch 3: trades, berries, Safari Zone, Battle Tower, Showcases (Unity + web)
- **In-game trades**: four traders (Meadowbrook, Emberfall, Harborlight, Frostpeak) swap a nicknamed MonCub for one you can catch nearby. (Stands in for online trading.)
- **Berry planting**: Gardener Fern in Meadowbrook gives you 5 Bluebud Berries. Plant any berry in her 4 soft soil patches; it sprouts, grows, blooms and is ripe in about an hour (real time). Pick 2–4 berries.
- **Safari Zone**: Warden Moss in Mistvale. 500 Coins buys 30 Safari Orbs and 500 steps in a big marsh park with 12 rarer MonCubs (Lv 24–34). No fighting: throw Safari Orbs, Bait (calms it, harder to catch) or Mud (easier to catch, more likely to run). Ranger Pip inside takes you back.
- **Battle Tower** (after the League): Tower Host Vale in Summit City. Battle after battle against random teams of three at Lv 50+ (they keep up with your strongest), healed in between. Every 7 wins pays Coins (and a Prime Orb the first time). Losing costs nothing; your best streak is saved.
- **MonCub Showcases** (contests): Showcase Host Lyra in Harborlight. Five categories (Cool, Beauty, Cute, Clever, Tough), four ranks each. Pick a move for each of 3 rounds; moves that suit the category, strong moves and a close friendship score best. Repeating a move bores the judges. Winners get ribbons (on the Summary screen).
- New files: `GameManager.Activities.cs/.js`, `Tools/gen_extras.py` (run after gen_field.py). New map: `safari` (129 maps).

### 2026-12-21 — Gap batch 2: PP, weather, friendship, field moves, hidden items, Bike, fossils, rematches, Gym puzzles (Unity + web)
- **PP**: every move has PP (5–35 by power). Move buttons show it; at 0 the move is greyed out. With nothing left, Fight uses **Struggle** (hurts you too). Resting at a Rest Center refills PP; the new **Elixir** (Marts, 4+ badges) refills one MonCub.
- **Battle weather**: rain in the marsh, harsh sun in volcanic areas, hail in the snow. Rain boosts Water and weakens Fire, sun the opposite, hail hurts everyone but Ice types each turn.
- **Friendship**: hearts on the Summary screen. Walking together and levelling up raise it; fainting lowers it. Very close MonCubs sometimes hang on with 1 HP.
- **Field moves**: small trees (Cut, 2 badges), cracked rocks (Rock Smash, 3) and boulders (Strength, 4) guard 18 side pockets with treasure and fossils. You need a MonCub of a fitting type. They grow back when you leave, like the games. (`Tools/gen_field.py`)
- **Hidden items**: 58 items buried out of sight on routes and in caves. Press A on the spot. The **Seek Lens** (from Treasure Hunter Gale on Route 3) points the way.
- **Bike**: Cyclist Bea in Meadowbrook gives you one. Press R (or use it from the Satchel) to ride outdoors and in caves, with its own music.
- **Fossils**: Dr. Flint in the Stonereach Museum brings fossils back to life as ancient Rock MonCubs (Lv 20).
- **Rematches**: with 3+ badges, trainers you've beaten offer a rematch once a day, with teams that keep up with yours.
- **Gym puzzles**: Frostpeak Gym is an ice floor you slide across; Mistvale Gym has warp pads; Sparkton Gym has floor switches that flip red and blue gates.
- New files: `GameManager.Field.cs/.js`, `SpriteFactory.Field.cs/.js`, `Tools/gen_field.py` (run after gen_league.py).
- Not done yet: **double battles** (a big change to the battle screen; left for its own update).

### 2026-12-21 — Gap batch 1: PC Storage, Natures, Abilities, Summary screen, Elite Four, Fly (Unity + web)
- **PC Storage System**: face the PC in any Rest Center and press A. Deposit, Withdraw, Swap and Summary between your team and the boxes (24 per page).
- **Natures** (9, original names: Reckless, Stubborn, Gentle, Steady, Timid, Hasty, Easygoing, Curious, Cheerful): one stat +10%, another -10%, integer maths so both versions agree. Every MonCub gets one; old saves too.
- **Abilities** (21): each family gets one by type (first partners get Blaze/Tide/Leaf Heart, legendaries Awe). Working in battle: Glare / Eerie Aura / Awe on entry (once both are out), Static / Flame Body / Frost Body / Poison Touch on hits, Levitate, Thick Fur, Sturdy, Solid Rock, Scales, Swift, Sharp Eye, Iron Fist, Adaptable, Regrow, Mind Guard.
- **Summary screen**: "Summary" on each team card (and in the PC): nature, ability, stats with nature colours and base-stat bars, XP, held item, moves with type, power, accuracy and effect. ←/→ to flip through.
- **Elite Four** (`Tools/gen_league.py`, run after gen_legends): League Ace Corvin in the hall, then Elite Brigid (Fighting), Sable (Dark), Ferro (Steel), Wyvern (Dragon), then Champion Aurora's room (her team now Lv 56–60). Each room's stairs are sealed by an invisible "seal" until you win.
- **Fly**: the **Sky Whistle** comes with the 5th badge (old saves with 5+ badges get it). Outdoors, open the Town Map (or use the whistle) and pick any visited town: "Fly here" lands you outside its Rest Center.
- Checked: C# compiles; world check 0 problems (128 maps); Chrome: natures/abilities on the team, Summary, PC deposit/withdraw, the seal and the climb to Elite Brigid, flying to Coralport, a wild Glare.

### 2026-12-21 — Story, legendaries and the little Gen 3–5 details (Unity + web)
- Compared with Gen 3–5 (story beats, legendaries, the small things players take for granted). Full details in **STORY.md**.
- **Rival Rook**: picks the partner strong against yours (team ids 9000–9002 are swapped for his partner's family at battle start; `save.starter`). Battles on Route 1, at the Coralport and Sparkton entrances, on Route 12 before the League, and a post-League rematch in Pebble Town. He spots you as you arrive. Own battle theme ("battle:rival").
- **All 8 legendaries can now be found**: Stormcrown (Route 8 peak, by day), Terragon (Ember Cavern depths), **Abyssora roaming** while you surf after the League (flees after a round, keeps its damage in `save.roamHp`), Glaciel (Route 9 at night), Verdantus (Whisperwood glade), Solarmane (sunrise shrine, Route 12, by day, after Nocturnis), Lumivale (Mirror Lake at night, after the League). Each has an inscription stone; Legend Hunter Iris in the Museum shares the rumours. New NpcData field `time` ("day" 6–19 / "night").
- **Small details**: nickname a MonCub after catching it (`Creature.nickname`); "X's data was added to the MonDex!" for new catches; the low-HP warning beep; a level-up stat box (+HP/Atk/Def/Spd); **B stops an evolution** (and a MonCub only tries to evolve on level-up); "Use another Repel Spray?" when one wears off; **Dr. Hazel rates your MonDex** like Professor Oak; the **Hall of Fame** (saved entries) and **credits** after becoming Champion, then you wake up at home.
- New generator `Tools/gen_legends.py` (run last, rerunnable). New files `GameManager.Details.cs/.js`. New music: rival theme, credits theme, low-HP beep.
- Checked: C# compiles; world check 0 problems; in Chrome: Rook spotted me on Route 1 with Driplet against my Cindercub; Stormcrown by day, gone at night; Abyssora appeared, fled and kept its HP; nickname "Fluffy"; Dr. Hazel's rating; Hall of Fame → credits → home with Mom; stat box; B stopped an evolution.

### 2026-12-21 — Touch buttons no longer overlap
- On phones held upright, MAP and MENU were on top of the D-pad and B. Now, held upright, MAP and MENU sit just under the game screen, and the D-pad and A / B sit lower down in the empty space. On narrow screens all the buttons shrink a little (`--s` in index.html, set in fit()).
- Checked on 12 screen sizes (phones from 320×568 to 932×430 both ways, iPad both ways): no buttons overlap.

### 2026-12-21 — MENU and MAP buttons on phones (web)
- Touch screens now have **☰ MENU** (opens the menu, which pauses the game: MonDex, team, Satchel, Map, Trainer Card, Save, Options; tap again to close) and **MAP** (the Town Map; tap again to close), at the bottom centre like Start and Select on a DS, so they never cover the menu or dialogue.
- The controls hint now sits above the D-pad and only shows while walking, for the first minute and a half.

### 2026-12-21 — Gen 5 walking rhythm, running frames, and sound on phones (Unity + web)
- **Walking like Gen 5**: each tile is now half a step (the body dips a pixel) and half standing tall, feet alternating every tile, so characters bob along instead of sliding (before, the stride pose was held for 76–90% of every tile).
- **Running frames** (new templates, frames 3–4 in `people.json`): wider strides with a knee up and pumping arms from the front and back, and in side view a long stride with the head leaning forward a pixel. Running shows the stride for 60% of each tile, then rolls through the walking step. The back view's arms now swing when walking too.
- Player sprites are now 5 per facing (`playerSprites[facing * 5 + frame]`).
- **Sound on phones and tablets** (web): browsers only start audio from a finished tap, but the game was trying on the first touch, so it stayed silent on touch screens. It now resumes audio on touchend / click / pointerup / keys, plays a silent sample once (iOS unlock), and asks for "playback" audio so an iPhone's mute switch doesn't silence it.

### 2026-12-21 — Music for the opening (Unity + web)
- The Gen 4-style opening now has its own theme, "opening": heroic League-style chiptune in D major at 146 BPM, starting with a fanfare (new `Spec.Fanfare` flag). It hands over to the title theme at the title screen.
- It's composed as soon as the game starts, so it's ready when the opening begins. In a browser, the first click turns the sound on and restarts the opening and its music from the top, so they stay together.

### 2026-12-21 — Phone controls, phone keyboard, and Gen 3–5 style characters (web + Unity)
- **Playing on a phone** (web): on touch screens a D-pad and A / B buttons appear. A = talk / OK (Space). B = back and menu (Esc) on a tap, and run (Shift) while held as you walk, like the Pokémon games. Slide your thumb around the D-pad to change direction. Held upright, the game sits at the top with the controls underneath. Pinch-zoom and page scrolling are switched off so taps go to the game. The keyboard-help line is hidden on touch screens.
- **Typing on a phone**: tapping a text box (your name) now opens the phone keyboard, through a hidden real text box over the game's field (`engine.js`). Enter / Done confirms and closes the keyboard.
- **Characters redrawn in a Gen 3–5 style** (both versions): 16×24 (was 16×22), a clear head with bangs and 2-pixel eyes, a torso with arms and hands that swing a little, trousers and shoes that step, a cap brim that juts forward in profile, long hair down past the shoulders (a ponytail from the side), and a soft shadow under the feet. Drawn from hand-placed templates in `Resources/people.json`, made by `Tools/gen_people.py` (also copied to `Web/data`), so Unity and the web draw the same pixels.
- Checked: C# compiles; in Chrome on a simulated phone (touch, landscape and portrait): D-pad picks Girl, A confirms, tapping the name box opens the keyboard and typing works, Enter confirms, holding the D-pad walks; battles and the world still work.

### 2026-12-21 — Gen 4/5 presentation pass: battle scenes, send-outs, day/night, rain, cries (Unity + web)
- Compared MonCubs with Pokémon Gen 1–5. The full list of what's built and what's missing (with priorities) is in the **MonCubs Amethyst feature tracker** Sheet in Claude.
- **Battle backdrops and platforms** (`SpriteFactory.Battle.cs/.js`): a painted scene for meadow, forest, beach, sea (surfing/fishing), marsh, volcanic, mountain, cave, snow, city, indoors and gyms/villain bases, with an oval platform under each MonCub.
- **Send-outs**: the opposing trainer stands on their platform, then slides away as their orb flies in; you're seen from behind until "Go, …!", then your orb arcs onto the platform and bursts open and the MonCub grows out. Switching in uses the orb too. Wild MonCubs still slide in.
- **Cries**: every MonCub has its own short chiptune cry (from its number; bigger forms sound lower and growl), played when it comes out.
- **Day and night** from the real clock: warm at dawn (5–7) and dusk (17–19), deep blue at night (19–5), on outdoor maps and battle backdrops. **F6** cycles morning/day/evening/night/real clock for testing.
- **Rain** on marsh areas.
- Code: `GameManager.Scene.cs/.js`; changes in the battle intro (`playerHeld`, trainers start at enemyIntro −1.2).

### 2026-12-21 — Gen 4-style opening and the "MonCubs Amethyst" title (Unity + web)
- The game is now **MonCubs Amethyst** (like Pokémon Diamond / Pearl). Page title and installed-app name updated.
- Opening (about 19 s, any key or click skips): "FrostHanzo presents" → three slow cinematic pans over real places (Pebble Town, Route 2, Harborlight's shore) with letterbox bars and a MonCub hopping past → fast Gen 4 cut-ins of Cindercub, Driplet and Thornling (type-coloured band, speed lines, name) → the legendary **Lumivale** revealed as a glowing amethyst outline → white flash to the title.
- Title: starry amethyst sky with rising sparkles, Lumivale's glowing silhouette (its eyes and lines show faintly), the MONCUBS logo with "AMETHYST VERSION" and gems, and a blinking PRESS START before the Continue / New Game menu.
- In a browser the first click only turns the sound on and restarts the opening, so it plays with music.
- Code: `GameManager.Opening.cs` / `Web/js/GameManager.Opening.js`, `Mode.Opening`, `SpriteFactory.Silhouette()` and `Gem()`.

### 2026-12-21 — Pokémon-style intro (Unity + web)
- New Game now opens with Dr. Hazel on a starry backdrop: she welcomes you, throws a Catch Orb that pops open into a Puffbun, and explains the world (Esc skips her speech).
- Then "Are you a boy or a girl?" (two sprites to pick from), "What's your name?" and "So your name is …? Yes / No", then "Your very own MonCub story is about to begin!" and you shrink down into Pebble Town, which fades in.
- Typewriter text (follows the Text Speed option), its own gentle "intro" music, Space / Enter / click to go on, and a short pause before each choice so mashing Space can't skip it.
- Code: `GameManager.Intro.cs` / `Web/js/GameManager.Intro.js`, `Mode.Intro`, `SpriteFactory.Spotlight()`. The old name screen is still there but no longer used by New Game.

### 2026-12-21 — Day Care, Move Tutors and genders (Unity + web)
- **Genders:** every MonCub is now male ♂, female ♀ or (legendaries) genderless. First-partner families are 7 in 8 male, everyone else 50/50. Shown in battle and on the team screen. Old saves get genders rolled on load.
- **Boy or Girl:** the name screen has Boy / Girl buttons. The girl wears a white hat, a red top and long hair (`Person(..., longHair)` in both SpriteFactories). Saved as `playerGender`.
- **Day Care** (new building in Meadowbrook, `daycare_town2`): the Day Care Lady looks after up to 2 MonCubs, which gain 1 XP per step you walk. Getting one back costs 100 Coins + 100 per level gained. A male and a female that share a type (no legendaries) can leave an Egg with the Day Care Man (checked every 256 steps). Eggs (up to 6) show on the team screen and hatch after 800 steps into the mother's first form at Lv 1, with a shiny roll.
- **Move Tutor House** (new building in Harborlight, `tutor_town6`): three tutors, 6 moves each (all 18 types), 2500 Coins per lesson. A MonCub can learn a move that matches one of its types (Normal moves: anyone); with 4 moves it picks one to forget.
- Code: `GameManager.DayCare.cs` / `Web/js/GameManager.DayCare.js`; new save fields `daycare`, `daycareFrom`, `daycareSteps`, `daycareEgg`, `eggs`, `playerGender`; NPC kinds `daycare`, `daycareman`, `tutor` (tutor moves in `item`, price in `count`).
- Generator: `gen_overworld.py` now always starts from `Tools/data/maps_base_v4.json`, so it can be rerun safely. Order: gen_overworld → gen_centers → gen_marts → sync_web_data. Map version 6 (old saves wake at their last Rest Center). Two extra houses (`house_town2_4`, `house_town6_5`) made way for the new buildings.
- Checked: C# compiles; world check 0 problems over 123 maps; Chrome test of the Girl choice, leaving/collecting, Egg found and hatched, tutoring and reload; Unity vs web pixels match.

### 2026-12-15 — Started the web version (like Pip's Treehouse)
- Decision: rebuild MonCubs as a plain JavaScript web game (installable app, offline, auto-updates on every push) and keep the Unity version alongside. Both share the same JSON data and generators.
- Done: `Web/js/engine.js`, a mini-Unity in JavaScript (sprites, camera, input, coroutines, IMGUI menus, saves, Web Audio). Tested in real Chrome.
- Progress, translation rules and the to-do checklist: **Web/PORTING.md**.
- Waiting on: the owner creating the public **moncubs-game** repo.

### 2026-12-15 — Installable web app on GitHub Pages (like Pip's Treehouse)
- Public repo **FrostHanzo/moncubs-game** holds only the built web game, served at **frosthanzo.github.io/moncubs-game**. The source stays private in Pokemon-remake.
- **MonCubs web page** (`Assets/WebGLTemplates/MonCubs`), used for every web build:
  - Loading screen with the MonCubs logo and a progress bar. The game fills the window at 16:9.
  - **Install app** button (Chrome/Edge) and a **Full screen** button.
  - `manifest.webmanifest` + icons, so it installs like an app with the MonCubs icon.
  - `sw.js`: online it always checks for the newest version, so updates reach everyone; offline it plays the last copy.
  - Inside itch.io's frame the install/offline parts switch themselves off.
- **Publish window**: new "Publish to" choices (itch.io and/or GitHub Pages) and the moncubs-game folder.
  - For GitHub Pages it copies the web build into your local moncubs-game clone (keeping .git and the README). Then you Commit and Push in GitHub Desktop.

### 2026-12-14 — Cover image, logo and game icon
- `Marketing/MonCubs_cover.png`: itch.io cover (630×500). Route 1's lake as the background, the "MonCubs" title, and Thornling, Cindercub and Driplet in front.
- `Marketing/MonCubs_logo.png`: the title lettering with a Catch Orb, transparent background.
- `Assets/Game/Art/MonCubs_icon.png`: the game icon (Cindercub on a blue badge with an orb). It's set automatically as the default icon (window, taskbar, Windows .exe, itch app), and again before each publish. Menu: MonCubs → Use the MonCubs icon.
- All made from the game's own pixel art by `Tools/make_art.py`.

### 2026-12-14 — One-click Publish button (replaces cloud builds)
- Unity's free Personal license can only be activated by signing in to Unity Hub, so GitHub's build machines can't use it. Cloud builds (`.github/workflows/publish.yml`) now only run by hand and are optional.
- New **MonCubs → Publish to itch.io...** window (`Assets/Editor/MonCubsPublisher.cs`):
  - Fields: itch.io username, page name, and which versions to make (web and Windows).
  - **Build and publish** builds both versions into `Builds/` (ignored by git) and uploads them with butler to the `html5` and `windows` channels, versioned by date.
  - The first time, it downloads butler from itch.io and opens a window to sign in to itch.io once.
- PUBLISHING.md rewritten for the new flow.

### 2026-12-14 — Online with automatic updates (itch.io) + browser support
- **Automatic builds** (`.github/workflows/publish.yml`): every push to GitHub builds the game with Unity (GameCI) and uploads it to itch.io with butler.
  - Web version: channel `html5`, played in the browser. Windows version: channel `windows`, kept updated by the itch app.
  - Builds are also kept for 7 days as GitHub Actions artifacts.
  - One-time setup steps are in **PUBLISHING.md**: itch.io page, API key, Unity license secrets.
- **Works in a web browser**:
  - Music is composed without background threads on the web.
  - Battle intros hand over to the loop without PlayScheduled.
  - Saves go to the browser's storage (PlayerPrefs) on the web.
- **Renamed to MonCubs** (Product Name), Company "FrostHanzo". An existing save from the old "Pokemon remake" folder is moved across automatically on first launch.
- Web build: Gzip compression with decompression fallback (what itch.io needs); default size 960×540.

### 2026-12-14 — Town Map
- **Town Map**: press **N** or choose **Map** in the menu (`GameManager.Map.cs`, `SpriteFactory.RegionMap.cs`).
  - A pixel-art picture of the whole region, drawn by code. The land follows the road from Pebble Town to Summit City and the League, and each area is coloured by its landscape (meadow, forest, beach, marsh, volcanic, mountain, snow, city).
  - Towns show as little red-roofed blocks and the League as a gold tower. Team Eventide's hideout, Broadcast Tower and Umbral Spire are violet marks.
  - A blinking red marker shows where you are, including inside buildings.
  - Move the cursor with ←/→ (or A/D, W/S) or point with the mouse to see a place's name and details:
    - Towns: Rest Center, Mart, Gym type and badge (✓ once you have it), special places.
    - Routes: wild MonCub levels, trainers beaten / total, whether you can fish and surf.
  - Places you haven't been to yet are greyed out and show "???". The game remembers places you visit (`save.visited`); older saves count everything up to where you are and your last Gym town.

### 2026-12-14 — Level curve like the Pokémon games, and Rest Centers with a nurse inside
- **Level curve** (`Tools/gen_levels.py`, runs last): wild and route-trainer levels now ramp up between Gyms the way the Pokémon games do.
  - Route 1 was up to Lv 15 in its back areas. It's now Lv 2–7 (meadow 2–4, lake reeds 3–5, forest 3–6, highlands 5–7), with trainers Lv 3–8.
  - Wild levels by route: Route 2 4–7 → Gym 1 (Leader 12–14) → Route 3 7–11 → Route 4 10–14 → Gym 2 (16–18) → Route 5 13–17 → Gym 3 (20–22) → Route 6 17–21 → Gym 4 (24–27) → Route 7 21–25 → Route 8 24–28 → Gym 5 (29–32) → Route 9 28–32 → Gym 6 (34–37) → Route 10 32–36 → Gym 7 (39–42) → Route 11 36–40 → Gym 8 (44–48) → Route 12 42–48 → League 50–56.
  - Route trainers sit about 1 level above the wild MonCubs.
  - Trainers whose level went down use their MonCub's earlier form if it's too low a level to have evolved.
  - Water: the Fishing Rod follows the route. The Better Rod (Lv 13–17+), Surfboard (Lv 15–20+) and Expert Rod (Lv 25–30+) catch stronger MonCubs, like the Good Rod, Surf and Super Rod.
  - Gym, League and Team Eventide levels are unchanged; they already matched the curve.
- **Rest Centers have an inside** (`Tools/gen_centers.py`, all 12 towns), with their own calm music:
  - **Nurse Maple** stands behind the front desk. Talk to her across the counter: "Would you like to rest your MonCubs?" Yes / No.
  - On Yes she turns to the healing machine, places an orb for each MonCub, a healing jingle plays while the music dips, and your team is fully healed (status cured too).
  - If your team faints, you wake up at the last Rest Center you healed at.
  - The lobby has a PC (Storage System sign), benches, plants and trainers to chat with.
- New: a **Yes / No** box for questions (arrow keys or W/S, Space/Enter to pick, Esc/X for No, or click). You can also talk to people across counters.
- Generator run order is now: gen_region → gen_houses → gen_centers → gen_content → gen_story → gen_levels.

### 2026-12-14 — 8-bit music, Gen 5 catching animation, shiny MonCubs
- **Music** (`ChipMusic.cs`, `GameManager.Audio.cs`): original chiptune music composed by the game itself with 4 channels (2 pulse waves, triangle bass, noise drums). All melodies are generated, so none are copied from any game.
  - Every town has its own theme (12 towns + Pebble Town); houses keep their town's tune.
  - Routes share a theme by landscape (meadow, forest, beach, marsh, volcanic, mountain, snow).
  - Gym, MonCub League, Lab, surfing, Team Eventide places (hideout, Broadcast Tower, Umbral Spire), title screen.
  - Battles: wild, trainer, Gym Leader/Champion, Team Eventide and legendary, each with a "battle!" intro sting that then loops.
  - Victory tune after winning or catching.
  - Tunes are composed on a background thread the first time they're needed, then kept. Fades between places; cuts straight to battle music.
- **Options → Music & sound volume**: 100 / 75 / 50 / 25 % / Off.
- **Catching animation** (`GameManager.Catch.cs`), like Gen 5:
  - The orb flies in a spinning arc and pops open over the MonCub, pulling it in as red light.
  - It drops and bounces, then wobbles 0–3 times.
  - On a catch it clicks shut, stars burst out and the orb dims. On a miss it bursts open in a flash and the MonCub grows back out.
  - Gen 5 near-miss lines: "Aww! It appeared to be caught!", "Aargh! Almost had it!", "Shoot! It was so close, too!".
  - Sound effects for throw, pop, drop, wobble, click and break.
- **Shiny MonCubs**: every wild MonCub has a 1 in 4096 chance (`Creature.ShinyOdds`) to be shiny.
  - Shinies use a different colour scheme per species (hue swap; outlines, eyes and shine stay the same).
  - They sparkle with a chime when they come out in battle and show a gold ★ by their name in battle and on the Team screen.
  - They stay shiny when they evolve and when they follow you.
  - **F4** (testing): the next wild MonCub will be shiny.

### 2026-12-14 — Team Eventide and the story of the Long Night
- **The full story is in `STORY.md`**: the legend of Nocturnis and Solarmane, Team Eventide (Master Vesper, Admins Hemlock and Morrow, the grunts), allies Ranger Cass and Dr. Hazel, and the story step by step.
- Like Pokémon's villain teams, Eventide uses **signature MonCubs**: Duskkin, Venombud, Wisppip and Umbrapip families (basic for grunts, evolved for Admins, final forms for Vesper).
- **3 new places** (5 maps): the **Eventide Hideout** in Emberfall (cages of stolen MonCubs, crates, an Admin), the **Sparkton Broadcast Tower** (2 floors, takeover and Vesper's speech), the **Umbral Spire** in Drakespire (2 floors, final battles). Each is reached through a house in its town.
- **Nocturnis** (Lv 50) is a real legendary encounter at the top of the Spire, and you can catch it.
- **Story roadblocks**: Eventide grunts close the roads out of Emberfall, Sparkton and Drakespire until you deal with them (after you've earned that town's badge).
- **46 story characters**, plus lore characters (Old Sailor, Historian, Fortune Teller, Elder...) and an epilogue.
- **New story system**: flags in the save; characters can need a flag, hide after a flag, set a flag when beaten or talked to, or need a number of badges; a talker can leave right after speaking; kind `legend` battles a legendary MonCub. New tiles: `x` stairs, `g` crate, `n` cage. New themes: `hideout` (dark metal) and `spire` (night violet) with crescent banners.
- Made by `Tools/gen_story.py` (run order: gen_region → gen_houses → gen_centers → gen_content → gen_story → gen_levels).
- Checked: compiles; the whole story played through in the simulation (every flag set in order, blockers and characters appearing and disappearing correctly, Nocturnis battle, epilogue); the new maps rendered. **Not yet played in Unity.**

### 2026-12-14 — Rounder faces from the side
- Side view of every person redrawn: the face is a smooth oval with a puffed-out cheek and a curved jaw (no more flat front, pointy nose pixel or square chin); hair curves round the back of the head with a small ear; caps sit a little higher with a short rounded bill; the eye and rosy cheek moved to fit.
- Front view: the flat chin-shadow line is now a soft curve.

### 2026-12-14 — 379 items, 201 moves, 95 LMs, status conditions, held items, items on the ground
For reference, Gen 5 (Black 2/White 2) has about 620 items (incl. ~100 TMs/HMs, 12 Mail and many story-only key items), 559 moves and 95 TMs.
- **Moves: 72 -> 201.** 129 new original moves, 7-9 per type, and effects on many old ones: burn/poison/paralysis/sleep/freeze, flinch, raise your stats, lower the foe's, heal, drain, recoil, priority (always first), high crit, hits twice. Every family learns ~14 moves by level now (was 5). Made by `Tools/gen_content.py`.
- **Status conditions** in battle: burn (halves Attack, hurts each turn), poison (hurts each turn), paralysis (half Speed, 25% can't move), sleep (1-3 turns), freeze (20% thaw a turn). They stay after battle until healed (Rest Center, Mom, status items, berries). Fire can't be burned, Poison/Steel can't be poisoned, Electric can't be paralyzed, Ice can't freeze.
- **Stat changes for both sides** (the foe can raise/lower stats too), shown under each HP box. Turn order now uses priority moves, paralysis and the Dash Scarf.
- **LMs (Learn Moves) = TMs.** 95 LMs, reusable like Gen 5. Satchel → LMs → Teach; each MonCub can learn ~21 (its own types, most Normal ones, plus some coverage). With 4 moves you pick one to forget. Every Gym Leader gives a strong LM of their type; 12 are sold in the Marts of town5 and town11; 12 more are lying on routes.
- **Each MonCub now remembers its own 4 moves** (old saves fill them in automatically from level-up moves), and level-up moves replace the weakest move when it already knows 4.
- **Items: 35 -> 379**, all with working effects (data in `Resources/items.json`):
  - 25 orbs (new: Deep, Lure, Rank, Dash, Weight, Charm, Pal, Lunar, Field, Wild, Dream, Lavish, Honor, Keepsake). Asleep/frozen MonCubs are 2x easier to catch, other statuses 1.5x.
  - Medicine: status cures (Venom Rinse, Zap Ease, Wake Mist, Burn Salve, Thaw Wrap, Cure Spray), town snacks, herbal medicines, Phoenix Herb, Ember Ash, Blue Whistle (reusable), more drinks. Full Restore now cures status too.
  - Vitamins (Life/Might/Shell/Dash Drop) and Feathers: permanent stat boosts.
  - 64 berries: HP berries, cure berries, pinch stat berries, 18 type-resist berries, snack berries. Usable from the Satchel or **held** (eaten automatically when needed).
  - Held items (Give from the Satchel; Take on the team screen): 18 type boosters, 18 Slates, 18 Gems, Snack Pouch, Echo Shell, Power Charm, Brawn Band, Dash Scarf, Expert Sash, Grit Ribbon, Tough Headband, Swift Charm, Keen Lens, Daunt Crown, Haze Dust, Wide Lens, Spike Helmet, Growth Vest, Float Balloon, Calming Herb, Lucky Charm (+50% XP), Coin Charm (2x Coins), Share Ribbon (XP without battling), Still Stone (no evolving), Smoke Bell.
  - 10 evolution stones by type + Evo Crystal (any type): evolve right away.
  - Battle items: Aim Tonic (never miss), Mist Spray (no stat drops), Smoke Doll / Fluff Tail (escape).
  - Treasures, fossils and letters to **sell**: Marts now have a **Sell** tab.
  - Black/White Whistle: fewer/more wild encounters.
  - Not added: PP items (there's no PP), Mail writing, contest/breeding items.
- **Satchel** now has 8 pockets: Orbs, Medicine, Berries, Battle, Items, LMs, Treasure, Key.
- **78 more items on the ground** (6 per route, 2 per town, better items further along; an LM on every route), placed so they never block a path.
- New moves get animations picked by type/power/effect; self-boosting moves show rising sparkles.
- Checked: compiles; simulated real battles (burn + end-of-turn damage, recoil, berry eaten at half HP, stat raises/drops, priority, paralysis, sleep, poison, two-hit moves, heal), LM teaching with the forget picker, a stone evolution, selling, Mart stock, Gym Leader LM rewards, all 119 pickups valid. **UI not yet seen in Play mode.**

### 2026-12-14 — Newest input always wins, even mid-step
- Pressing the opposite direction mid-step turns you around on the next frame and walks you straight back from where you are (no waiting for the tile to finish). Your follower backs up with you.
- A direction tapped mid-step is now your next step (it used to only turn you).
- Checked in the frame-by-frame simulation: right then left mid-step reverses immediately; rapid left/right every 0.1s reverses on every press with no lost inputs and no jumps, then stops cleanly on a tile.

### 2026-12-14 — Walking feel closer to Gen 5 (measured with a frame-by-frame simulation)
- Ran the real movement code outside Unity with simulated key presses and logged every frame (position, sprite frame, camera). Findings: key handling was correct (stops at the next tile after release, left/right switching and quick taps work); the problems were the turn delay plus a full committed tile, and a walk cycle that showed legs-together for half of every step (the "sliding").
- The stride pose is now held for most of each step (76% walking, 90% running), passing through the standing pose only briefly as one step rolls into the next; feet alternate every tile.
- Bigger front/back strides: the stepping foot lifts and tucks in 2px while the other plants wide; arms swing 2px.
- Turn delay cut from 0.1s to ~4 frames (0.066s), like Gen 5, so a short press turns and steps sooner.
- **F3** shows a small movement overlay: which direction keys the game thinks are held (oldest to newest), whether you're mid-step, window focus and FPS. If the character ever keeps walking after you let go, this shows why.
- Note: as in the real games, letting go mid-step finishes the current tile (at most 1/4 second).

### 2026-12-14 — Fix: walking on after you let go of a key
- If the game window lost focus while a direction was held (Windows' Sticky/Filter Keys pop-up from holding Shift, alt-tab, or clicking out of Unity's Game view), it never heard the key being released, so you kept walking. Now held directions are dropped whenever the window loses focus, and every held direction is re-checked against the keyboard each frame.
- Either Shift key runs now.
- Note: like the real games, letting go mid-step still finishes the tile you're on (at most 1/4 second walking).

### 2026-12-14 — Movement fix: newest key wins, taps aren't lost, clearer side walk
- **Direction keys now work like the real games: the one you pressed most recently wins.** Before, the game always preferred up > down > left > right when two keys were down, so holding Left and pressing Right was ignored.
- A direction tapped in the middle of a step is no longer lost: you stop and turn to face it. Holding it keeps you walking that way, including straight reversals (left then right).
- Smoother scrolling: the camera and characters now snap to your screen's pixels instead of the art's 16px grid, so there's no 1px/2px judder while walking.
- New side-walk frames: on each stride the front leg reaches forward and the back leg pushes back (the near leg alternates), and the body bobs down 1px every step, like Gen 4/5. Shorter cap brim in side view.
- Checked: compiles; walk frames rendered and checked. **Not yet tested in Play mode.**

### 2026-12-14 — House interiors, Gen 5-style movement, HeartGold-style overworld
- **Every house can be entered (36 interiors).** Made by `Tools/gen_houses.py` (run it again any time; it rebuilds them). Four room layouts (family room, bedroom, study, kitchen) with furniture: bookshelves, windows with curtains, kitchen counters, tables and chairs, TVs, beds, plants and rugs.
  - **94 people to talk to.** They give tips, tell you which type the local Gym uses and what beats it, and mention MonCubs they've spotted on nearby routes. The first house in each town has someone who gives you a free item (once).
  - **Your House** in Pebble Town has **Mom**, who heals your team, and your Little Sister.
  - New map tiles: `O` wall window, `K` kitchen counter, `A` table, `c` chair, `V` TV, `U` plant, `I`/`i` bed, `u` rug (walkable). House doors (`D`) are now walkable and lead inside. The map version stays at 4, so your save position is kept.
- **Movement now feels like Black/White (Gen 5):** steps chain together with no stop while you hold a direction (you can turn corners without stopping); tapping a direction just turns you on the spot; walking into a wall or person plays a walk-in-place bump; walk 4 tiles/sec, run (Shift) 8, surf 5.5; the camera and characters snap to the pixel grid so nothing shimmers.
- **Overworld repainted in a HeartGold/SoulSilver (Gen 4) style** (`Scripts/SpriteFactory.Overworld.cs`):
  - Light grass with neat little tufts; tall grass as rows of outlined leaf tips; round outlined trees whose canopies overlap the row above (dense forests look like the Johto routes); pines with layered tiers.
  - Sandy paths with a darker rim and grassy edges; water with drifting ripples and a pale shoreline; outlined fences, signs, boulders and flowers that bob.
  - Buildings: shingled roofs with a bright ridge and dark eaves, plaster walls with a stone footing and timber posts, glinting windows, panelled doors, a soft shadow under each wall. Houses get their own roof colours (never Rest Center red or Mart blue).
  - Interiors: wooden floorboards, striped wallpaper with a skirting board, dark wood trim around the room.
  - **People are now 16x22 with a big head and small body** (like the Gen 4 overworld), drawn in front of or behind each other by where they stand.
- Tall grass over your legs now matches the new grass art.
- Checked: all scripts compile (outside Unity, against stand-ins for Unity's classes), and all 70 maps were drawn with the game's own art code with no errors (`/tmp`-style preview tool, not part of the project). **Not yet tested in Play mode.**

### 2026-12-14 — Battle animations + a MonCub that follows you
- **Every move has its own animation**, modelled on how Gen 1–5 games animate moves (`Scripts/GameManager.Fx.cs`). All 72 moves are listed by name in `BuildMoveFx()`; change a move's look there.
  - Contact moves lunge and leave a "hit" star (Tackle, Fluff Slam, Crash Charge…); bites close a pair of jaws; claws and wings leave three slash marks; punches and kicks land with a flash.
  - Ember, Bubble Jet, Ice Shard and similar fly across; Heat Puff, Splash Shot and Mud Slap spray a stream; Bloom Beam, Alloy Cannon and Charm Beam charge up, then fire a beam.
  - Thunder Crash drops a lightning bolt with a flash; Hail Storm and Comet Fury rain down; Boulder Drop and Landslide drop rocks; Earth Rumble shakes the screen; Torrent Wave sweeps a wave across.
  - Gusts swirl, Miasma leaves a poison cloud, Psychic moves send rings (Mind Blast tints the screen), Ghost moves darken the screen, Fairy moves sparkle.
  - Dig Strike sinks under the ground and pops up; Sky Dive flies off the top of the screen and drops down; Dusk Ambush vanishes and strikes from the dark.
- **The MonCubs themselves**: a gentle breathing idle, the target recoils when hit, and a fainted MonCub sinks out of sight (like the classic games).
- **Options → Battle animations On/Off** (Off plays battles the old, faster way).
- **Following MonCub** (`Scripts/GameManager.Follow.cs`): on the team screen (P, or Esc → MonCubs) press **Follow** on any MonCub. It walks one step behind you, hops along, faces where it walks, follows you through doors and between maps, and goes back in its orb while you surf or if it faints. Face it and press **Space** to see how it's doing (it reacts to snow, heat, the beach, tall grass, low HP…). Press **Following** again to put it away. It's saved with your team.
- New save fields: `battleAnims` (save), `following` (each MonCub). Old saves load fine.
- Checked: all scripts compile (checked outside Unity against stand-ins for Unity's classes). **Not yet tested in Play mode.**

### 2026-12-13 — Menu (Esc), saving, Trainer Card, text box styles
- **Esc (or Tab)** in the world opens a menu on the right: MonDex, MonCubs, Satchel, Trainer Card, Save, Options, Close. Use the arrows + Space, or click. Closing MonDex/team/Satchel returns to the menu.
- **Save** shows a summary (player, location, badges, MonDex, play time), then saves on "Yes" (Y). It won't save before you have a MonCub.
- **Trainer Card**: name, ID No., Coins, MonDex, play time, badges, team.
- **New Game** now asks for your name (up to 12 letters). Older saves show as "Trainer".
- **Title screen**: Continue now shows name · place · badges · MonDex · play time.
- **Options**: battle text speed (Slow/Normal/Fast), text style (Normal/Bold/Large), box color (Midnight/Charcoal/Forest/Plum/Ocean), border (White/Gold/Silver Double/Wood/Thin), with a live preview. These apply to every box in the game and are kept when you Save.
- New save fields: playerName, trainerId, playSeconds, textSpeed, boxColor, boxBorder, textStyle (old saves fill in defaults).
- Tested: compiles with 0 errors; Continue info, menu, Options (all choices), Trainer Card and Save all worked. Your save was put back to the default look.

### 2026-12-13 — Dr. Hazel's MonCub Lab (pick your starter there)
- Pebble Town's top-left house is now **Dr. Hazel's MonCub Lab** (green roof, beaker sign). Walk in through the glass door.
- Inside (new map `lab`): Dr. Hazel (scientist), a Lab Assistant, bookshelves, blinking lab machines, and a **table with three orbs**
  (orange/blue/green). Face the table and press Space to choose Cindercub, Driplet or Thornling ("Not yet" closes it).
- **New games now start outside Your House** in Pebble Town with no MonCub; Dr. Hazel gives you 10 Catch Orbs after you choose
  (you still start with 5 Potions and 3000 Coins).
- You can't leave Pebble Town until you have a MonCub — Grandma Rose stops you and sends you to the Lab.
- Signs added: "DR. HAZEL'S MONCUB LAB" and "YOUR HOUSE". 34 maps total.
- **Tested in Unity:** 0 errors; New Game → outside Your House → walked into the Lab → table opened the starter choice → "Not yet" →
  tried to leave town → blocked by Grandma Rose. (I didn't pick a starter, so no save was overwritten.)
- Fixed afterwards: starter screen heading overlapped the "Not yet" button on narrow screens (button moved to the bottom).

### 2026-12-13 — Routes-only wild MonCubs, fishing, surfing, spread-out NPCs
- **Pebble Town is now its own town map** (no wild MonCubs). The meadow, lake, Whisperwood Forest and Cragtop Highlands around it are **Route 1**.
  Town exits: east gate → Route 1 road, south gate → Route 1 forest road. 33 maps total.
- **Wild MonCubs live only on routes** — in tall grass and in water. Towns never have encounters.
- **Every catchable MonCub (113) has a home**: each route's grass has its own list of MonCubs (15 grass areas), and every non-lava water has
  4 lists: surfing + Fishing Rod / Better Rod / Expert Rod (better rods = different, stronger MonCubs). 0 MonCubs left out.
  The original wild 5 stay on Route 1 (Sparkbeetle, Puffbun, Mossnail in the meadow; Pebblit in the highlands; Ripplefin in the lake).
- **MonDex** shows where each MonCub is found (e.g. "Found: Route 4 (Better Rod)").
- **Fishing**: press **F** facing water (uses your best rod). A bobber goes out; 70–80% chance of a bite → battle.
  Rods: **Fishing Rod** (Old Fisher Ray, Pebble Town), **Better Rod** (Fisher Dale, Coralport), **Expert Rod** (Old Captain, Harborlight).
- **Surfing**: **Surfboard** from Surf Coach Kai in Coralport (needs 2 badges). With it, just walk into water to ride on a board;
  8% encounter chance per step on water. You can't surf or fish in lava (volcanic maps).
- More water on routes: beach routes have an open sea with a **treasure island** (surf to reach it); snow/marsh/forest routes have lakes with islets.
- **NPCs spread out**: townspeople are placed in different corners of each town, never on roads or next to doors/exits, at least
  5–6 tiles apart; route trainers at least 8 tiles apart; items at least 5 tiles from people. The generator now checks for crowding.
- New **Key** pocket in the Satchel (rods, Surfboard); using a rod there starts fishing.
- Old saves move to Pebble Town once (team, items, badges kept) because the world layout changed (map version 4).
- **Tested in Unity:** 0 errors; Continue → new Pebble Town; got the Fishing Rod from Old Fisher Ray; walked to Route 1 (banner showed);
  fished from the lake bridge → bobber → "Something's biting!" → hooked a wild Surfpip; MonDex "Found:" lines show.
- **Not tested in play:** surfing (needs 2 badges for the Surfboard), Better/Expert Rods, treasure islands.

### 2026-12-13 — New orb look (no more Pokéball look-alikes)
- Orbs are now glassy spheres with a silver ring (like a tiny planet), coloured by catching power:
  **Catch = blue, Super = green, Ultra = purple, Prime = gold with sparkles**. Special orbs have their own colour + detail
  (Swift cyan streaks, Dusk navy stars, Net teal net, Nest leaf, Timer orange clock ticks, Repeat pink ring, Heal pink cross).
- The thrown orb in battle shows the orb you actually used; orbs show as icons in the Satchel and Mart.
- Items lying on the ground are now little cloth pouches with a glint (were red/white balls).
- The Mart roof sign is now a blue gem (was a red/white ball).
- Tested: compiled with 0 errors; saw the pouch on Route 2, the new orb in a trainer's team counter and in the Satchel.

### 2026-12-13 — Big build: 12 towns, 8 Gyms, League, Satchel, Marts, Coins
- **Multi-map world**: 32 maps in `maps.json`, exits with a fade, map name banners, per-map looks (meadow, forest, beach, marsh,
  volcanic with lava, snow with falling snow, mountain, city with paved roads, coloured Gym interiors). Embers drift on volcanic maps.
- **Rest Center + Mart in every town**; Pebble Town's middle house became its Mart. Rest Center is now a big 5×3 building (was a small tent).
- **8 Gyms** with Gym trainers + Leaders → badges (shown on the HUD and team screen); Guards block exits until you have the badge.
- **MonCub League** in Summit City: League Ace + Champion Aurora; beating her makes you Champion (+ Prime Orb).
- **Satchel** (B, and replaces "Catch" in battle): 11 orbs, medicine, revives, tonics, repels, Escape Rope, Level Treats.
- **Marts** with badge-based stock, **Coins**, item balls on routes, gift NPCs.
- Fisher Sam moved off the Breezy Lake bridge (the bridge is now the way to Route 2).
- Old saves upgrade automatically: Catch Orbs moved into the Satchel, 3000 Coins + 3 Potions added, start in Pebble Town.
- **Tested in Unity:** compiled with 0 errors; Continue (old save upgraded) → Satchel → Pebble Mart (bought 5 Potions) → ran over the bridge to Route 2
  (exit worked) → Camper Sage spotted me → used a Potion from the Satchel in battle → switched → won 180 Coins. 0 errors in Console.
- **Not tested in play yet:** walking into a Gym / beating a Leader / badge gates, other towns' looks, Escape Rope, Repel, Level Treat, evolution, the League.

### 2026-12-13 — MonCubs update: 312 MonCubs, 18 types, bigger animated world, trainers
- Creatures are now called **MonCubs**; title screen now says MONCUBS.
- **18 types** with full chart + immunities + dual types; move buttons show "strong!/weak/no effect" hints.
- **312 MonCubs** loaded from `moncubs.json`; **evolution** by level with a flashing animation.
- **MonDex** (M): 10 pages, seen/caught tracking, details, evolution info, base stats.
- **New 64×44 world**: Pebble Town (3 houses, rest tent, fences, signs), Route 1, Breezy Lake with bridge and beach,
  Whisperwood Forest, Cragtop Highlands. Each kind of grass has its own MonCubs and level range.
- **Animation**: water waves + shoreline foam, swaying tall grass/reeds/flowers, walk cycle, grass covers your feet and rustles
  leaves, butterflies, townspeople turn around, battle slide-ins and idle bobbing.
- **NPCs**: 4 townspeople + 8 trainers. Trainers spot you (!), walk over and battle; can't catch/run in trainer battles;
  multi-MonCub teams; Catch Orb rewards; beaten trainers are remembered.
- Save file upgraded automatically (old saves keep their team; position moves to Pebble Town once).
- **Tested:** compiled with 0 errors; Continue from old save → town; MonDex; walked to Route 1; Camper Leo spotted me, walked over,
  dialogue → trainer battle → forced switch when a MonCub fainted → lost → returned to the tent healed. 0 errors in Console.
- Not tested yet in play: evolution animation (needs Lv 16), Orb Keeper refill, signs, far areas.

### 2026-12-13 — First test playthrough (passed)
- Compiled with 0 errors (only Unity 6.7 "AutoStaticsCleanup" advisory warnings — safe to ignore).
- Tested: title → New Game → picked Cindercub → walked into tall grass → wild Sparkbeetle (Lv 5) → Ember ×2 → caught it with a Catch Orb → Team 2/6, Orbs 9 → team screen. 0 errors in Console.
- Fix: widened the type badge in the battle info box so "ELECTRIC" isn't cut off.
- Note: a test save exists from this run. Choose **New Game** on the title screen to start your own.

### 2026-12-13 — First playable version
- Added `GameData.cs`, `SpriteFactory.cs`, `GameManager.cs` under `Assets/Game/Scripts/`.
- Title screen (Continue / New Game with confirm), starter pick (Cindercub, Driplet, Thornling).
- 30×20 overworld: trees, pond, paths, flowers, 4 tall-grass areas, rest tent that heals.
- Grid movement with running, camera follow.
- Wild encounters in tall grass (12% per step).
- Turn-based battles: Fight (type effectiveness, same-type bonus, critical hits, misses), Catch (10 Catch Orbs to start; easier at low HP), Team (switch), Run.
- XP and level-ups; new moves learned at set levels.
- Team of up to 6; extras go to the Storage Box. Team screen (P) with "Make leader".
- If the whole team faints you return to the rest tent healed.
- Auto-save after battles, healing, every 20 steps, and on quit.
- Added `PROJECT_LOG.md` and `.gitignore`.

## Ideas / next up
- [x] ~~12 towns and 8 Gyms~~ (done — see above)
- [ ] **Status conditions** (poison, burn, paralysis, sleep, freeze) + their cure items (Antidote, Burn Heal, Awakening, etc.)
- [ ] Selling items at Marts; held items; PP for moves
- [ ] A Storage Box screen to swap MonCubs between the team and the box
- [ ] Play-test the whole journey and tune levels/difficulty
- [ ] Full name check of all MonCubs against the official Pokémon name list
- [ ] Legendaries: special places/events to find them
- [ ] NPCs and a rival battle
- [ ] Shop to buy more Catch Orbs
- [x] ~~Sound effects and music~~ (done)
- [ ] Evolution
- [ ] Real pixel art to replace the code-drawn art
- [ ] Pick a final game name

## 2026-12-15 — Web version: first playable build

- The JavaScript version in `Web/` now runs in a browser: title screen, New Game / Continue, name entry,
  every town, route and building drawn exactly like the Unity game, Gen 5-style walking and running,
  talking to people, signs, doors, choosing a starter at Dr. Hazel's Lab, the team screen, the Esc menu
  (trainer card, save, options), Nurse Maple's heal, fishing bites, and saving in the browser.
- Not ported yet (shows "coming soon"): battles and catching, Satchel, Mart, MonDex, Town Map, music, follower.
- New: `Web/js/SpriteFactory.Overworld.js`, `GameManager.js`, `GameManager.UI.js`, `Web/index.html`,
  `Web/data/` (copies of the game data) and `Tools/sync_web_data.py` to refresh those copies.
- Unity project unchanged — both versions read the same data.

## 2026-12-15 — Web version: music, and fits any window

- All the 8-bit music and sound effects now play in the web version (`Web/js/ChipMusic.js`,
  `GameManager.Audio.js`). Checked against Unity: identical audio. Music starts after the first click or key
  press (browsers require that); the title screen says so.
- The game now stays 16:9 and as large as fits, centred with black bars, in any window or side panel.
- Republished the MonCubs page on claude.ai.

## 2026-12-15 — Web version put in its own public repo

- New public repo **FrostHanzo/moncubs-game** holds a copy of `Web/` (the built web game) and will be served at
  https://frosthanzo.github.io/moncubs-game/ once GitHub Pages is turned on (Settings → Pages → main, / root).

## 2026-12-15 — The whole project is now the public repo **moncubs-game**

- Renamed from Pokemon-remake and made public. The separate site-only repo was removed.
- New `.github/workflows/pages.yml` publishes the `Web` folder to https://frosthanzo.github.io/moncubs-game/
  automatically whenever `Web/` changes (needs Settings → Pages → Source: GitHub Actions, once).

## 2026-12-15 — Web version: battles and catching

- Ported battles to the web version: wild MonCubs in tall grass and water, trainers spotting you, Gym Leaders,
  every move's animation, status effects, held items and berries, XP, level-ups and evolving, switching, running,
  fainting back to the Rest Center, and the Gen 5-style catch with wobbles. Shiny MonCubs sparkle (F4 still forces one).
- The Satchel now works too (in battle and from the map with B): orbs, medicine, giving held items, teaching LMs.
- Fixed clicks on buttons inside scrolling lists in the web engine.
- Tested in Chrome: wild battle, catch, a full trainer battle won (with an evolution), no errors.

## 2026-12-15 — Website fixed

- The site showed "404" because Pages was set to publish the top of the repo, where there was no game page.
  Pages now uses GitHub Actions (`pages.yml`), which publishes the `Web` folder; removed the duplicate
  `static.yml`; added a top-level `index.html` that forwards to `Web/` as a fallback. Live and checked:
  https://frosthanzo.github.io/moncubs-game/

## 2026-12-15 — Web version is installable (like Pip's Treehouse)

- Added `Web/manifest.webmanifest`, `Web/sw.js` and app icons: Chrome/Edge offer **Install app**, which gives MonCubs
  its own window and icon. The whole game is saved for offline play on the first visit, and it always checks the
  website first so updates still arrive. Title screen shows "⬇ Install app" and "⛶ Full screen" buttons (title only).

## 2026-12-21 — Web version: Town Map, Mart, MonDex, walking partner

- Ported the rest of the Unity game's features to the web version (`Web/js/GameManager.Extras.js`,
  `SpriteFactory.RegionMap.js`): the Town Map (N), the Mart (buy and sell), the MonDex (M), and a MonCub that
  follows you (pick it with "Follow" on the team screen, P). Team screen also gets "Take" for held items.
- Fixed in both versions: the Mart's coin count was hidden under the Sell button; the Town Map's info line was cut off.
- The web version now has every feature the Unity version has.

## 2026-12-21 — Marts work like Pokémon's (Gen 4–5)

- Every town's Mart now has an **inside** (`Tools/gen_marts.py`, 12 Marts): a blue counter with two clerks,
  stocked shelves, shoppers with tips, and its own bouncy shop music. Walk in through the door; talk to a clerk
  across the counter for **Buy / Sell / See ya!** (new general choice box, which the Yes/No box now uses too).
- **Main clerk** — the same standard supplies in every Mart, unlocked by badges like Black/White
  (`Items.StandardStock`): 0 Catch Orb, Potion · 1 Super Orb, Super Potion, status cures, Repel · 2 Escape Rope ·
  3 Hyper Potion, Revive, Super Repel · 5 Ultra Orb, Cure Spray, Max Repel · 7 Max Potion · 8 Full Restore.
- **Specialty clerk** — what only that town sells (local snacks, special orbs, drinks, stones, LMs, battle tonics).
- New art: "mart" theme (light blue walls, blue counter) and standing shelves (`Z` tile). Both versions.
- Generator run order: gen_region → gen_houses → gen_centers → **gen_marts** → gen_content → gen_story → gen_levels.

## 2026-12-21 — New overworld, like Gen 3–5 (map version 5)

- `Tools/gen_overworld.py` rebuilds Routes 2–12 and Towns 1–11, then `gen_centers.py` and `gen_marts.py` remake
  the Rest Center and Mart insides. **Run order from now on:** gen_overworld → gen_centers → gen_marts → sync_web_data.
  Don't run gen_region / gen_houses again (they'd undo this).
- **Routes**: each has its own shape: wide winding paths with clearings, a fork that loops back, dead-end corners
  with items, one-way **ledges** to hop down, rivers with bridges, ponds with treasure islands, cliffs and rocks.
- **Towns** come in three sizes (villages, towns, cities) with **more houses** (31 new house interiors), parks with
  ponds and flower gardens, and **special buildings**: Meadowbrook **Trainer School** (teacher, two students to
  battle, blackboards), Stonereach **Museum** (six exhibits, a gift), and two-floor **Department Stores** in Sparkton
  and Summit City (six counters: orbs, medicine, battle/field items, stones/vitamins, LMs, held items/berries).
- **Side areas**: Route 13 (a loop from Meadowbrook's north exit to Route 4), Glimmer Cave (two entrances on Route 3),
  Mirror Lake (north of Route 7; Surfboard for the island treasure) and Ember Cavern (off Route 11, strong MonCubs).
  Each has its own wild MonCubs (rarer ones first), trainers and items, and shows on the Town Map.
- **Walk off the edge** of a town or route straight into the next (no fade), like Gen 3–5.
- New tiles in both versions: `_` ledge, `%` cave floor (wild MonCubs anywhere on it), `^` cave mouth; "cave" theme
  and music. Every trainer, item, gift, story scene, house and Gym kept its id, so progress carries over; old saves
  wake up at their last Rest Center.
- Checked: every warp, person and item is reachable on foot (or by surfing for island items), every map connects
  back to Pebble Town, and Unity and the web version draw the new maps the same.
