using System;
using System.Collections.Generic;
using UnityEngine;

namespace MonsterGame
{
    // ---------------------------------------------------------------
    // Types, moves, MonCubs (species) and save data.
    // All MonCubs and moves are loaded from Assets/Game/Resources/moncubs.json
    // (made by Tools/gen_moncubs.py). Edit the JSON to tweak any MonCub.
    // ids 0-7 are the original 8 and must keep their numbers (saves use them).
    // ---------------------------------------------------------------

    public enum ElementType
    {
        Normal, Fire, Water, Grass, Electric, Ice, Fighting, Poison, Ground,
        Flying, Psychic, Bug, Rock, Ghost, Dragon, Dark, Steel, Fairy
    }

    public class MoveData
    {
        public readonly string Name;
        public readonly ElementType Type;
        public readonly int Power;      // 0 = a status move
        public readonly int Accuracy;
        public readonly string Effect;  // see Tools/gen_content.py: brn psn par slp frz flinch atk+ def+ ... heal drain recoil priority highcrit twice
        public readonly int Chance;     // % chance of the effect (recoil: % of damage)
        public readonly int Amount;     // stat stages

        public MoveData(string name, ElementType type, int power, int accuracy, string effect = "", int chance = 0, int amount = 0)
        {
            Name = name; Type = type; Power = power; Accuracy = accuracy; Effect = effect ?? ""; Chance = chance; Amount = amount;
            Special = power > 0 && CategoryOf(name, type);
        }

        public bool IsStatus { get { return Power <= 0; } }

        // Gen 4-5 physical/special split: punches, bites and charges hit with Attack against Defense;
        // beams, blasts, waves and breaths with Sp. Atk against Sp. Def. Names decide; the type decides the rest (like Gen 3).
        public readonly bool Special;
        static readonly string[] PhysicalWords = { "Tackle", "Bite", "Slam", "Charge", "Dash", "Crash", "Lash", "Pelt", "Spark", "Nip", "Shard", "Crush",
            "Jab", "Kick", "Punch", "Strike", "Sting", "Toss", "Fang", "Peck", "Slash", "Dive", "Poke", "Drop", "Landslide", "Claw", "Rush", "Swipe",
            "Ambush", "Tap", "Grind", "Pounce", "Flop", "Chomp", "Blaze", "Undertow", "Whip", "Snap", "Lance", "Dart", "Snowball", "Uppercut", "Smash",
            "Stomp", "Burrow", "Slice", "Spin", "Swarm", "Megapincer", "Fist", "Rockfall", "Step", "Rake", "Hammer", "Toss" };
        static readonly string[] SpecialWords = { "Ember", "Puff", "Burst", "Jet", "Shot", "Wave", "Storm", "Beam", "Zap", "Miasma", "Slap", "Rumble",
            "Gust", "Pulse", "Blast", "Spook", "Haunt", "Terror", "Fury", "Cannon", "Twinkle", "Spit", "Firestream", "Riptide", "Sip", "Drain", "Gale",
            "Bolt", "Breath", "Howl", "Corrode", "Bomb", "Roar", "Mudslide", "Flap", "Psyburst", "Orb", "Glow", "Glimmer", "Torrent", "Smog" };
        static bool IsSpecialType(ElementType t)
        {
            return t == ElementType.Fire || t == ElementType.Water || t == ElementType.Grass || t == ElementType.Electric || t == ElementType.Ice
                || t == ElementType.Psychic || t == ElementType.Dragon || t == ElementType.Dark || t == ElementType.Fairy;
        }
        static bool CategoryOf(string name, ElementType type)
        {
            var words = name.Split(' ');
            string last = words[words.Length - 1];
            if (Array.IndexOf(SpecialWords, last) >= 0) return true;
            if (Array.IndexOf(PhysicalWords, last) >= 0) return false;
            foreach (var w in words) { if (Array.IndexOf(SpecialWords, w) >= 0) return true; if (Array.IndexOf(PhysicalWords, w) >= 0) return false; }
            return IsSpecialType(type);
        }
        public string CategoryName { get { return IsStatus ? "Status" : Special ? "Special" : "Physical"; } }
        public bool TargetsSelf
        {
            get
            {
                return Effect == "atk+" || Effect == "def+" || Effect == "spd+" || Effect == "crit+" || Effect == "bulk" || Effect == "dance" || Effect == "heal";
            }
        }
        public int Priority { get { return Effect == "priority" ? 1 : 0; } }

        public string EffectText
        {
            get
            {
                switch (Effect)
                {
                    case "brn": return Chance >= 100 ? "Burns the target." : "May burn (" + Chance + "%).";
                    case "psn": return Chance >= 100 ? "Poisons the target." : "May poison (" + Chance + "%).";
                    case "par": return Chance >= 100 ? "Paralyzes the target." : "May paralyze (" + Chance + "%).";
                    case "slp": return "Puts the target to sleep.";
                    case "frz": return "May freeze (" + Chance + "%).";
                    case "flinch": return "May make the target flinch (" + Chance + "%).";
                    case "atk+": return Chance >= 100 ? "Raises your Attack." : "May raise your Attack.";
                    case "def+": return "Raises your Defense.";
                    case "spd+": return "Raises your Speed.";
                    case "crit+": return "Makes critical hits likelier.";
                    case "bulk": return "Raises your Attack and Defense.";
                    case "dance": return "Raises your Attack and Speed.";
                    case "foeatk-": return Chance >= 100 ? "Lowers the target's Attack." : "May lower the target's Attack.";
                    case "foedef-": return Chance >= 100 ? "Lowers the target's Defense." : "May lower the target's Defense.";
                    case "foespd-": return Chance >= 100 ? "Lowers the target's Speed." : "May lower the target's Speed.";
                    case "heal": return "Restores half your HP.";
                    case "drain": return "Heals you by half the damage dealt.";
                    case "recoil": return "You take some damage too.";
                    case "priority": return "Always goes first.";
                    case "highcrit": return "High critical-hit ratio.";
                    case "twice": return "Hits twice.";
                    default: return "";
                }
            }
        }
    }

    public class SpeciesData
    {
        public int Id;
        public int DexNo;                 // its number in the MonDex (families together)
        public DesignData Design;         // its body plan (SpriteFactory.Design.cs); null = the older drawing
        public string Name;
        public ElementType Type;
        public bool HasType2;
        public ElementType Type2;
        public int Stage;
        public int EvolvesTo = -1;
        public int EvolveLevel;
        public int BaseHp, BaseAtk, BaseDef, BaseSpd;
        public int BaseSAtk, BaseSDef;   // Sp. Atk and Sp. Def (Gen 3+), worked out from the type and the other stats
        public bool HasTypeOf(ElementType t) { return Type == t || (HasType2 && Type2 == t); }
        public Color Main, Accent;
        public string Feature;     // original-8 art style ("" = part-based art)
        public string Body;
        public string[] Parts;
        public string Pattern;
        public string Eyes;
        public float Size = 1f;
        public string[] Moves;
        public int[] LearnAt;
        public int[] LMs;          // LM numbers it can learn
        public float CatchRate;
        public int Rarity;         // 0 = never in tall grass, 1 rare .. 3 common
        public bool Legendary;
        public string Blurb;

        public string TypeText { get { return HasType2 ? Type + " / " + Type2 : Type.ToString(); } }
    }

    // ---- JSON file layout (must match moncubs.json) ----
    [Serializable] class MoveJson { public string name; public string type; public int power; public int accuracy; public string effect; public int chance; public int amount; }

    [Serializable]
    class SpeciesJson
    {
        public int id; public string name; public string type; public string type2; public int dexNo;
        public int stage; public int evolvesTo; public int evolveLevel;
        public int hp; public int atk; public int def; public int spd;
        public string main; public string accent; public string feature; public string body;
        public string[] parts; public string pattern; public string eyes; public float size;
        public string[] moves; public int[] learnAt; public int[] lms;
        public float catchRate; public int rarity; public bool legendary; public string blurb;
        public DesignData design;
    }

    [Serializable] class DexFile { public string[] types; public MoveJson[] moves; public SpeciesJson[] species; }

    public static class Dex
    {
        public static readonly Dictionary<string, MoveData> Moves = new Dictionary<string, MoveData>();
        public static readonly List<SpeciesData> Species = new List<SpeciesData>();
        public static readonly List<int> WildPool = new List<int>();   // ids repeated by rarity

        static readonly float[,] Chart = new float[18, 18];

        static Dex()
        {
            BuildChart();

            var ta = Resources.Load<TextAsset>("moncubs");
            if (ta == null) { Debug.LogError("moncubs.json is missing from Assets/Game/Resources"); return; }
            var file = JsonUtility.FromJson<DexFile>(ta.text);

            foreach (var m in file.moves)
                Moves[m.name] = new MoveData(m.name, ParseType(m.type), m.power, m.accuracy, m.effect, m.chance, m.amount);
            // used when a MonCub has no PP left in any move (hurts the user too)
            Moves["Struggle"] = new MoveData("Struggle", ElementType.Normal, 50, 100, "recoil", 25, 0);

            foreach (var j in file.species)
            {
                var s = new SpeciesData
                {
                    Id = j.id, Name = j.name, Type = ParseType(j.type),
                    HasType2 = !string.IsNullOrEmpty(j.type2),
                    Stage = j.stage, EvolvesTo = j.evolvesTo, EvolveLevel = j.evolveLevel,
                    BaseHp = j.hp, BaseAtk = j.atk, BaseDef = j.def, BaseSpd = j.spd,
                    Main = Hex(j.main), Accent = Hex(j.accent), Feature = j.feature ?? "",
                    Body = j.body ?? "", Parts = j.parts ?? new string[0], Pattern = j.pattern ?? "none",
                    Eyes = j.eyes ?? "normal", Size = j.size <= 0 ? 1f : j.size,
                    Moves = j.moves, LearnAt = j.learnAt, LMs = j.lms ?? new int[0], CatchRate = j.catchRate,
                    Rarity = j.rarity, Legendary = j.legendary, Blurb = j.blurb, Design = j.design != null && !string.IsNullOrEmpty(j.design.arch) ? j.design : null, DexNo = j.dexNo > 0 ? j.dexNo : j.id + 1
                };
                if (s.HasType2) s.Type2 = ParseType(j.type2);
                DeriveSpecialStats(s);
                Species.Add(s);
                if (s.Stage == 1 && !s.Legendary)
                    for (int r = 0; r < s.Rarity; r++) WildPool.Add(s.Id);
            }
        }

        public static int Count { get { return Species.Count; } }

        // MonDex order, like the Pokédex: families together, starters first, legends last (Tools/gen_dexorder.py)
        static List<int> order;
        public static List<int> Order
        {
            get
            {
                if (order == null || order.Count != Species.Count)
                {
                    order = new List<int>();
                    foreach (var s in Species) order.Add(s.Id);
                    order.Sort((a, b) => Species[a].DexNo != Species[b].DexNo ? Species[a].DexNo.CompareTo(Species[b].DexNo) : a.CompareTo(b));
                }
                return order;
            }
        }

        // Sp. Atk and Sp. Def for every species, from its types and its other stats (integer maths, so Unity and the web agree):
        // fire, water, grass, electric, ice, psychic, dragon, dark and fairy types lean special; fighting, rock, ground,
        // steel, bug and normal types lean physical; a little per-species wobble so no two families are the same.
        static int Lean(ElementType t)
        {
            switch (t)
            {
                case ElementType.Fire: case ElementType.Water: case ElementType.Grass: case ElementType.Electric: case ElementType.Ice:
                case ElementType.Psychic: case ElementType.Dragon: case ElementType.Fairy: case ElementType.Ghost: return 2;
                case ElementType.Fighting: case ElementType.Rock: case ElementType.Ground: case ElementType.Steel: case ElementType.Bug: return -2;
                default: return 0;
            }
        }
        public static void DeriveSpecialStats(SpeciesData s)
        {
            int lean = Lean(s.Type) * 2 + (s.HasType2 ? Lean(s.Type2) : 0);        // -6 .. 6
            int wob = (s.Id * 37 + 11) % 21 - 10;                                     // -10 .. 10
            int wob2 = (s.Id * 53 + 7) % 21 - 10;
            int mid = (s.BaseAtk + s.BaseDef) / 2;
            s.BaseSAtk = Math.Max(10, s.BaseAtk * (100 + lean * 3) / 100 + wob / 2);
            s.BaseSDef = Math.Max(10, (s.BaseDef * (100 + wob2) + mid * 10) / 110 + lean);
        }

        static ElementType ParseType(string t)
        {
            return (ElementType)Enum.Parse(typeof(ElementType), t);
        }

        public static Color Hex(string h)
        {
            Color c;
            return ColorUtility.TryParseHtmlString(h, out c) ? c : Color.magenta;
        }

        // ---------- 18-type chart ----------
        static void Set(ElementType atk, float mult, params ElementType[] defs)
        {
            foreach (var d in defs) Chart[(int)atk, (int)d] = mult;
        }

        static void BuildChart()
        {
            for (int a = 0; a < 18; a++)
                for (int d = 0; d < 18; d++) Chart[a, d] = 1f;

            var N = ElementType.Normal; var Fi = ElementType.Fire; var W = ElementType.Water; var G = ElementType.Grass;
            var E = ElementType.Electric; var I = ElementType.Ice; var Fg = ElementType.Fighting; var P = ElementType.Poison;
            var Gr = ElementType.Ground; var Fl = ElementType.Flying; var Ps = ElementType.Psychic; var B = ElementType.Bug;
            var R = ElementType.Rock; var Gh = ElementType.Ghost; var Dr = ElementType.Dragon; var Dk = ElementType.Dark;
            var S = ElementType.Steel; var Fa = ElementType.Fairy;

            Set(N, 0.5f, R, S); Set(N, 0f, Gh);
            Set(Fi, 2f, G, I, B, S); Set(Fi, 0.5f, Fi, W, R, Dr);
            Set(W, 2f, Fi, Gr, R); Set(W, 0.5f, W, G, Dr);
            Set(E, 2f, W, Fl); Set(E, 0.5f, E, G, Dr); Set(E, 0f, Gr);
            Set(G, 2f, W, Gr, R); Set(G, 0.5f, Fi, G, P, Fl, B, Dr, S);
            Set(I, 2f, G, Gr, Fl, Dr); Set(I, 0.5f, Fi, W, I, S);
            Set(Fg, 2f, N, I, R, Dk, S); Set(Fg, 0.5f, P, Fl, Ps, B, Fa); Set(Fg, 0f, Gh);
            Set(P, 2f, G, Fa); Set(P, 0.5f, P, Gr, R, Gh); Set(P, 0f, S);
            Set(Gr, 2f, Fi, E, P, R, S); Set(Gr, 0.5f, G, B); Set(Gr, 0f, Fl);
            Set(Fl, 2f, G, Fg, B); Set(Fl, 0.5f, E, R, S);
            Set(Ps, 2f, Fg, P); Set(Ps, 0.5f, Ps, S); Set(Ps, 0f, Dk);
            Set(B, 2f, G, Ps, Dk); Set(B, 0.5f, Fi, Fg, P, Fl, Gh, S, Fa);
            Set(R, 2f, Fi, I, Fl, B); Set(R, 0.5f, Fg, Gr, S);
            Set(Gh, 2f, Ps, Gh); Set(Gh, 0.5f, Dk); Set(Gh, 0f, N);
            Set(Dr, 2f, Dr); Set(Dr, 0.5f, S); Set(Dr, 0f, Fa);
            Set(Dk, 2f, Ps, Gh); Set(Dk, 0.5f, Fg, Dk, Fa);
            Set(S, 2f, I, R, Fa); Set(S, 0.5f, Fi, W, E, S);
            Set(Fa, 2f, Fg, Dr, Dk); Set(Fa, 0.5f, Fi, P, S);
        }

        public static float TypeMultiplier(ElementType atk, ElementType def)
        {
            return Chart[(int)atk, (int)def];
        }

        public static float Effectiveness(ElementType atk, SpeciesData def)
        {
            float m = TypeMultiplier(atk, def.Type);
            if (def.HasType2) m *= TypeMultiplier(atk, def.Type2);
            return m;
        }

        public static Color TypeColor(ElementType t)
        {
            switch (t)
            {
                case ElementType.Fire: return Hex("#EE8130");
                case ElementType.Water: return Hex("#6390F0");
                case ElementType.Grass: return Hex("#7AC74C");
                case ElementType.Electric: return Hex("#E0B81C");
                case ElementType.Ice: return Hex("#5FBDB8");
                case ElementType.Fighting: return Hex("#C22E28");
                case ElementType.Poison: return Hex("#A33EA1");
                case ElementType.Ground: return Hex("#C9A23F");
                case ElementType.Flying: return Hex("#8E74E0");
                case ElementType.Psychic: return Hex("#F95587");
                case ElementType.Bug: return Hex("#8FA316");
                case ElementType.Rock: return Hex("#B6A136");
                case ElementType.Ghost: return Hex("#735797");
                case ElementType.Dragon: return Hex("#6F35FC");
                case ElementType.Dark: return Hex("#705746");
                case ElementType.Steel: return Hex("#8E8EAA");
                case ElementType.Fairy: return Hex("#D685AD");
                default: return Hex("#A8A77A");
            }
        }
    }

    [Serializable]
    public class Creature
    {
        public int speciesId;
        public int level;
        public int xp;
        public int hp;
        public bool following;   // walks behind you in the overworld
        public List<string> moves = new List<string>();   // the (up to 4) moves it knows
        public string status = "";                         // "", brn, psn, par, slp, frz
        public int sleepTurns;
        public string held = "";                           // held item id
        public int evHp, evAtk, evDef, evSpd;              // permanent boosts from Drops and Feathers (0-100 each)
        public bool shiny;                                 // a rare different-coloured MonCub (1 in ShinyOdds wild encounters)
        public const int ShinyOdds = 4096;
        public int gender;                                 // 1 male, 2 female, 3 neither (legendaries); 0 = not decided yet (old saves)

        // Like Pokemon: legendaries have no gender, first partners are usually male (7 in 8), everyone else is 50/50.
        public static float FemaleChance(int id)
        {
            var s = Dex.Species[id];
            if (s.Legendary) return -1f;
            for (int start = 0; start <= 2; start++)
                for (int k = start, guard = 0; k >= 0 && guard < 4; k = Dex.Species[k].EvolvesTo, guard++)
                    if (k == id) return 0.125f;
            return 0.5f;
        }
        public static int RollGender(int id)
        {
            float f = FemaleChance(id);
            return f < 0 ? 3 : (UnityEngine.Random.value < f ? 2 : 1);
        }
        // The first form of a MonCub's family (what hatches from its Egg).
        public static int BaseForm(int id)
        {
            for (int guard = 0; guard < 4; guard++)
            {
                int prev = -1;
                foreach (var s in Dex.Species) if (s.EvolvesTo == id) { prev = s.Id; break; }
                if (prev < 0) break;
                id = prev;
            }
            return id;
        }
        public string GenderTag { get { return gender == 1 ? " <color=#64B5F6>♂</color>" : gender == 2 ? " <color=#F48FB1>♀</color>" : ""; } }

        public SpeciesData Species { get { return Dex.Species[speciesId]; } }
        public List<string> ribbons = new List<string>();   // won at MonCub Showcases
        public string nickname;                            // given after a catch (null: none)
        public string Name { get { return string.IsNullOrEmpty(nickname) ? Species.Name : nickname; } }
        int Bonus(int ev) { return ev * level / 400; }
        public int MaxHp { get { return Species.BaseHp * 2 * level / 50 + level + 10 + Bonus(evHp); } }
        public int Atk { get { return Nat(Species.BaseAtk * 2 * level / 50 + 5 + Bonus(evAtk), 0); } }
        public int Def { get { return Nat(Species.BaseDef * 2 * level / 50 + 5 + Bonus(evDef), 1); } }
        public int Spd { get { return Nat(Species.BaseSpd * 2 * level / 50 + 5 + Bonus(evSpd), 2); } }
        public int SAtk { get { return Nat(Species.BaseSAtk * 2 * level / 50 + 5 + Bonus(evAtk), 3); } }
        public int SDef { get { return Nat(Species.BaseSDef * 2 * level / 50 + 5 + Bonus(evDef), 4); } }

        // ---- natures (Gen 3+): one stat +10%, another -10% (integer maths, so Unity and the web agree) ----
        public int nature = -1;
        // 25 natures like Gen 3-5: every stat pair, plus five that change nothing. The first nine are the old ones, so saves keep theirs.
        public static readonly string[] NatureNames = { "Easygoing", "Reckless", "Stubborn", "Gentle", "Curious", "Steady", "Timid", "Hasty", "Cheerful",
            "Fierce", "Brash", "Guarded", "Rugged", "Brisk", "Zippy", "Clever", "Dreamy", "Thoughtful", "Witty",
            "Serene", "Polite", "Patient", "Wary", "Mellow", "Plain" };
        static readonly int[] NatUp =   { -1, 0, 0, 1, -1, 1, 2, 2, -1,  0, 0, 1, 1, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, -1, -1 };
        static readonly int[] NatDown = { -1, 1, 2, 0, -1, 2, 0, 1, -1,  3, 4, 3, 4, 3, 4, 0, 1, 2, 4, 0, 1, 2, 3, -1, -1 };   // 0 Atk, 1 Def, 2 Speed, 3 Sp. Atk, 4 Sp. Def
        int Nat(int v, int stat)
        {
            if (nature < 0 || nature >= NatUp.Length) return v;
            if (NatUp[nature] == stat) return v * 11 / 10;
            if (NatDown[nature] == stat) return v * 9 / 10;
            return v;
        }
        public string NatureName { get { return nature >= 0 && nature < NatureNames.Length ? NatureNames[nature] : "Easygoing"; } }
        public string NatureText
        {
            get
            {
                if (nature < 0 || NatUp[nature] < 0) return "No stat changes";
                string[] st = { "Attack", "Defense", "Speed", "Sp. Atk", "Sp. Def" };
                return st[NatUp[nature]] + " up, " + st[NatDown[nature]] + " down";
            }
        }

        // ---- abilities (Gen 3+): every family has one, picked by its type ----
        public static readonly Dictionary<string, string[]> Abilities = new Dictionary<string, string[]>
        {
            { "blaze_heart", new[] { "Blaze Heart", "Fire moves are 50% stronger when HP is low." } },
            { "tide_heart", new[] { "Tide Heart", "Water moves are 50% stronger when HP is low." } },
            { "leaf_heart", new[] { "Leaf Heart", "Grass moves are 50% stronger when HP is low." } },
            { "glare", new[] { "Glare", "Lowers the foe's Attack when it comes out." } },
            { "eerie_aura", new[] { "Eerie Aura", "Lowers the foe's Speed when it comes out." } },
            { "awe", new[] { "Awe", "Its presence lowers the foe's Attack and Speed." } },
            { "static", new[] { "Static", "May paralyze a foe that hits it." } },
            { "flame_body", new[] { "Flame Body", "May burn a foe that hits it." } },
            { "frost_body", new[] { "Frost Body", "Sometimes freezes a foe that hits it." } },
            { "poison_touch", new[] { "Poison Touch", "May poison the foe when it hits." } },
            { "levitate", new[] { "Levitate", "Floats, so Ground moves miss it." } },
            { "thick_fur", new[] { "Thick Fur", "Takes half damage from Fire and Ice moves." } },
            { "sturdy", new[] { "Sturdy", "Survives a knockout hit with 1 HP when at full HP." } },
            { "solid_rock", new[] { "Solid Rock", "Takes less damage from super effective moves." } },
            { "scales", new[] { "Scales", "Takes half damage when at full HP." } },
            { "swift", new[] { "Swift", "Its Speed is 50% higher." } },
            { "sharp_eye", new[] { "Sharp Eye", "Lands critical hits more often." } },
            { "iron_fist", new[] { "Iron Fist", "Its attacks are 20% stronger." } },
            { "adaptable", new[] { "Adaptable", "Moves of its own type get a bigger bonus." } },
            { "regrow", new[] { "Regrow", "Restores a little HP every turn." } },
            { "mind_guard", new[] { "Mind Guard", "Can't fall asleep or be paralyzed." } },
        };
        static readonly Dictionary<ElementType, string[]> TypeAbilities = new Dictionary<ElementType, string[]>
        {
            { ElementType.Normal, new[] { "adaptable", "thick_fur" } }, { ElementType.Fire, new[] { "blaze_heart", "flame_body" } },
            { ElementType.Water, new[] { "tide_heart", "adaptable" } }, { ElementType.Grass, new[] { "leaf_heart", "regrow" } },
            { ElementType.Electric, new[] { "static", "swift" } }, { ElementType.Ice, new[] { "thick_fur", "frost_body" } },
            { ElementType.Fighting, new[] { "iron_fist", "glare" } }, { ElementType.Poison, new[] { "poison_touch", "regrow" } },
            { ElementType.Ground, new[] { "solid_rock", "sturdy" } }, { ElementType.Flying, new[] { "swift", "sharp_eye" } },
            { ElementType.Psychic, new[] { "mind_guard", "levitate" } }, { ElementType.Bug, new[] { "swift", "regrow" } },
            { ElementType.Rock, new[] { "sturdy", "solid_rock" } }, { ElementType.Ghost, new[] { "levitate", "eerie_aura" } },
            { ElementType.Dragon, new[] { "scales", "glare" } }, { ElementType.Dark, new[] { "glare", "sharp_eye" } },
            { ElementType.Steel, new[] { "sturdy", "solid_rock" } }, { ElementType.Fairy, new[] { "regrow", "mind_guard" } },
        };
        public static string AbilityOf(int id)
        {
            var s = Dex.Species[id];
            if (s.Legendary) return "awe";
            int b = BaseForm(id);
            var opts = TypeAbilities[Dex.Species[b].Type];
            return opts[b <= 2 ? 0 : b % 2];   // the first partners get the "heart" abilities, like Blaze / Torrent / Overgrow
        }
        public string Ability { get { return AbilityOf(speciesId); } }
        public string AbilityName { get { return Abilities[Ability][0]; } }
        public string AbilityDesc { get { return Abilities[Ability][1]; } }
        public bool Fainted { get { return hp <= 0; } }
        public int XpToNext { get { return level * 20; } }
        public bool CanEvolveAtAll { get { return Species.EvolvesTo >= 0; } }
        public bool CanEvolve { get { return Species.EvolvesTo >= 0 && level >= Species.EvolveLevel && !Fainted && held != "still_stone"; } }

        public static Creature Create(int id, int lvl)
        {
            var c = new Creature { speciesId = id, level = lvl, xp = 0 };
            c.gender = RollGender(id);
            c.nature = UnityEngine.Random.Range(0, NatureNames.Length);
            c.hp = c.MaxHp;
            c.moves = c.LevelMoves();
            return c;
        }

        public void Heal() { hp = MaxHp; status = ""; sleepTurns = 0; RestorePP(); }

        // ---- PP: each move can be used a set number of times until the MonCub rests ----
        public List<string> ppFor = new List<string>();
        public List<int> ppLeft = new List<int>();
        public static int MaxPP(string move)
        {
            MoveData m;
            if (!Dex.Moves.TryGetValue(move, out m)) return 10;
            if (m.IsStatus) return 20;
            return m.Power >= 110 ? 5 : m.Power >= 90 ? 10 : m.Power >= 70 ? 15 : m.Power >= 50 ? 25 : 35;
        }
        public int PP(string move) { if (ppFor == null) return MaxPP(move); int i = ppFor.IndexOf(move); return i < 0 ? MaxPP(move) : ppLeft[i]; }
        public void UsePP(string move)
        {
            if (ppFor == null) { ppFor = new List<string>(); ppLeft = new List<int>(); }
            int i = ppFor.IndexOf(move);
            if (i < 0) { ppFor.Add(move); ppLeft.Add(MaxPP(move)); i = ppFor.Count - 1; }
            ppLeft[i] = Mathf.Max(0, ppLeft[i] - 1);
        }
        public void RestorePP() { if (ppFor != null) { ppFor.Clear(); ppLeft.Clear(); } }
        public bool AllPPFull() { foreach (var m in KnownMoves()) if (PP(m) < MaxPP(m)) return false; return true; }
        public bool NoPPLeft() { foreach (var m in KnownMoves()) if (PP(m) > 0) return false; return true; }

        // ---- friendship (Gen 2+): grows as you walk and level up together ----
        public int friendship = 70;
        public int Hearts { get { return friendship >= 220 ? 5 : friendship >= 170 ? 4 : friendship >= 120 ? 3 : friendship >= 70 ? 2 : friendship >= 30 ? 1 : 0; } }
        public void AddFriendship(int n) { friendship = Mathf.Clamp(friendship + n, 0, 255); }

        public void Evolve()
        {
            int oldMax = MaxHp;
            speciesId = Species.EvolvesTo;
            hp = Mathf.Max(1, hp + MaxHp - oldMax);
        }

        // The 4 newest moves it would know from levelling up alone.
        public List<string> LevelMoves()
        {
            var list = new List<string>();
            for (int i = 0; i < Species.Moves.Length; i++)
                if (Species.LearnAt[i] <= level && Dex.Moves.ContainsKey(Species.Moves[i]) && !list.Contains(Species.Moves[i])) list.Add(Species.Moves[i]);
            if (list.Count == 0) list.Add("Tackle");
            while (list.Count > 4) list.RemoveAt(0);
            return list;
        }

        // Older saves didn't store moves: work them out once.
        public void EnsureMoves()
        {
            if (moves == null) moves = new List<string>();
            moves.RemoveAll(m => !Dex.Moves.ContainsKey(m));
            if (moves.Count == 0) moves = LevelMoves();
            if (status == null) status = "";
            if (held == null) held = "";
        }

        public List<string> KnownMoves()
        {
            EnsureMoves();
            return moves;
        }

        public bool CanLearnLM(int lmNumber)
        {
            return Species.LMs != null && System.Array.IndexOf(Species.LMs, lmNumber) >= 0;
        }

        // Learns a move; with 4 already, forgets the weakest one (used when levelling up).
        public string LearnAuto(string move)
        {
            EnsureMoves();
            if (moves.Contains(move)) return "";
            if (moves.Count < 4) { moves.Add(move); return Name + " learned " + move + "!"; }
            int worst = 0;
            for (int i = 1; i < moves.Count; i++)
                if (Strength(moves[i]) < Strength(moves[worst])) worst = i;
            string old = moves[worst];
            moves[worst] = move;
            return Name + " forgot " + old + " and learned " + move + "!";
        }

        static int Strength(string m)
        {
            MoveData d;
            if (!Dex.Moves.TryGetValue(m, out d)) return -1;
            return d.IsStatus ? 50 : d.Power;
        }

        public List<string> GainXp(int amount)
        {
            var msgs = new List<string>();
            xp += amount;
            while (xp >= XpToNext && level < 100)
            {
                xp -= XpToNext;
                int oldMax = MaxHp;
                level++;
                hp += MaxHp - oldMax;
                msgs.Add(Name + " grew to level " + level + "!");
                msgs.AddRange(LearnLevelMoves());
            }
            return msgs;
        }

        public List<string> LearnLevelMoves()
        {
            var msgs = new List<string>();
            for (int i = 0; i < Species.Moves.Length; i++)
                if (Species.LearnAt[i] == level && Dex.Moves.ContainsKey(Species.Moves[i]))
                {
                    string m = LearnAuto(Species.Moves[i]);
                    if (m != "") msgs.Add(m);
                }
            return msgs;
        }

        public static string StatusName(string s)
        {
            switch (s)
            {
                case "brn": return "burned";
                case "psn": return "poisoned";
                case "par": return "paralyzed";
                case "slp": return "asleep";
                case "frz": return "frozen";
                default: return "";
            }
        }
    }

    [Serializable] public class Egg { public int speciesId; public int steps; }

    [Serializable]
    public class SaveData
    {
        public int version;
        public string playerName = "";
        public int trainerId;
        public float playSeconds;
        public int textSpeed = 1;                       // 0 slow, 1 normal, 2 fast
        public int boxColor;                            // Options: text box background
        public int boxBorder;                           // Options: box border style
        public int textStyle;                           // Options: 0 normal, 1 bold, 2 large
        public int battleAnims;                         // Options: 0 on, 1 off
        public int volumeDown;                          // Options: music & sound volume, 0 = 100% ... 4 = off
        public string mapId = "";
        public int x;
        public int y;
        public int facing;
        public int orbs;                                // old saves only (moved into the Satchel)
        public int caught;
        public int coins;
        public List<int> badges = new List<int>();
        public List<string> visited = new List<string>();   // towns and routes you've been to (for the Town Map)
        public bool champion;
        public List<BagItem> bag = new List<BagItem>();
        public string healMap = "";
        public int healX, healY;
        public int repelSteps;
        public bool surfing, biking;
        public int rematchDay;
        public List<int> rematched = new List<int>();   // trainers already rematched today
        public int safariSteps, safariX, safariY, towerBest;
        public string safariMap = "";
        public List<string> berryPlots = new List<string>();     // "soilId|berryId|unix time planted"
        public List<string> contestRanks = new List<string>();   // "Cool:2" = Normal and Super won
        public int whistle;                             // 1 Black Whistle (fewer wild MonCubs), 2 White Whistle (more)
        public List<Creature> party = new List<Creature>();
        public List<Creature> box = new List<Creature>();
        public List<int> seenIds = new List<int>();
        public List<int> caughtIds = new List<int>();
        public List<int> defeated = new List<int>();
        public List<string> flags = new List<string>();   // story progress (see Tools/gen_story.py)
        public bool HasFlag(string f) { return string.IsNullOrEmpty(f) || (flags != null && flags.Contains(f)); }   // beaten trainers, claimed gifts and picked-up items
        public int mapVersion;
        public int playerGender;                        // 0 boy, 1 girl
        public int starter = -1;                        // 0 Cindercub, 1 Driplet, 2 Thornling (-1: not known yet)
        public int roamHp;                              // the roaming legendary keeps its damage between meetings
        public int friendSteps;                         // every 128 steps, your team grows a little fonder of you
        public List<string> hallOfFame = new List<string>();   // "date|Name LvN;..." for each time you became Champion
        public List<Creature> daycare = new List<Creature>();   // up to 2 MonCubs left at the Day Care
        public List<int> daycareFrom = new List<int>();         // the level each one was when you left it
        public int daycareSteps;
        public bool daycareEgg;                                   // the Day Care Man is holding an Egg for you
        public List<Egg> eggs = new List<Egg>();                  // Eggs you're carrying (they hatch as you walk)

        public void FixUp()
        {
            if (daycare == null) daycare = new List<Creature>();
            if (hallOfFame == null) hallOfFame = new List<string>();
            if (rematched == null) rematched = new List<int>();
            if (berryPlots == null) berryPlots = new List<string>();
            if (contestRanks == null) contestRanks = new List<string>();
            foreach (var c in party) if (c.ribbons == null) c.ribbons = new List<string>();
            foreach (var c in box) if (c.ribbons == null) c.ribbons = new List<string>();
            if (badges != null && badges.Count >= 5 && Count("sky_whistle") == 0) AddItem("sky_whistle", 1);   // Fly came with the 5th badge
            if (champion && !flags.Contains("champion")) flags.Add("champion");
            if (daycareFrom == null) daycareFrom = new List<int>();
            while (daycareFrom.Count < daycare.Count) daycareFrom.Add(daycare[daycareFrom.Count].level);
            if (eggs == null) eggs = new List<Egg>();
            foreach (var list in new[] { party, box, daycare })
                if (list != null) foreach (var c in list)
                {
                    if (c.gender == 0) c.gender = Creature.RollGender(c.speciesId);
                    if (c.nature < 0) c.nature = UnityEngine.Random.Range(0, Creature.NatureNames.Length);
                }
            if (party == null) party = new List<Creature>();
            if (box == null) box = new List<Creature>();
            if (seenIds == null) seenIds = new List<int>();
            if (caughtIds == null) caughtIds = new List<int>();
            if (defeated == null) defeated = new List<int>();
            if (badges == null) badges = new List<int>();
            if (visited == null) visited = new List<string>();
            if (bag == null) bag = new List<BagItem>();
            if (flags == null) flags = new List<string>();
            if (string.IsNullOrEmpty(playerName)) playerName = "Trainer";
            if (trainerId == 0) trainerId = UnityEngine.Random.Range(10000, 99999);
            foreach (var c in party) { MarkCaught(c.speciesId); c.EnsureMoves(); }
            foreach (var c in box) { MarkCaught(c.speciesId); c.EnsureMoves(); }
            if (version < 3)
            {
                // upgrade from the single-map version
                if (orbs > 0) AddItem("catch_orb", orbs);
                orbs = 0;
                if (coins < 3000) coins = 3000;
                AddItem("potion", 3);
                mapId = World.StartMap; x = World.StartX; y = World.StartY;
                healMap = World.StartMap; healX = World.StartX; healY = World.StartY;
                version = 3;
            }
            if (mapVersion < World.MapVersion)
            {
                // the world layout changed: wake up at the last Rest Center you used (their insides don't change);
                // with no Rest Center yet, start again from Pebble Town. Team, items and badges are kept.
                if (!string.IsNullOrEmpty(healMap) && healMap.StartsWith("center_") && World.Maps.ContainsKey(healMap)) { mapId = healMap; x = healX; y = healY; }
                else { mapId = World.StartMap; x = World.StartX; y = World.StartY; healMap = World.StartMap; healX = World.StartX; healY = World.StartY; }
                surfing = false;
                mapVersion = World.MapVersion;
            }
            if (string.IsNullOrEmpty(mapId) || !World.Maps.ContainsKey(mapId)) { mapId = World.StartMap; x = World.StartX; y = World.StartY; }
            if (string.IsNullOrEmpty(healMap) || !World.Maps.ContainsKey(healMap)) { healMap = World.StartMap; healX = World.StartX; healY = World.StartY; }
        }

        public string PlayTimeText()
        {
            int t = Mathf.FloorToInt(playSeconds);
            return (t / 3600) + ":" + ((t / 60) % 60).ToString("00");
        }

        public void MarkSeen(int id) { if (seenIds == null) seenIds = new List<int>(); if (!seenIds.Contains(id)) seenIds.Add(id); }
        public void MarkCaught(int id) { MarkSeen(id); if (caughtIds == null) caughtIds = new List<int>(); if (!caughtIds.Contains(id)) caughtIds.Add(id); }
        public bool Seen(int id) { return seenIds != null && seenIds.Contains(id); }
        public bool Caught(int id) { return caughtIds != null && caughtIds.Contains(id); }

        // ---- Satchel ----
        public int Count(string id)
        {
            foreach (var b in bag) if (b.id == id) return b.count;
            return 0;
        }

        public void AddItem(string id, int n)
        {
            if (bag == null) bag = new List<BagItem>();
            foreach (var b in bag) if (b.id == id) { b.count += n; return; }
            bag.Add(new BagItem { id = id, count = n });
        }

        public bool TakeItem(string id)
        {
            for (int i = 0; i < bag.Count; i++)
                if (bag[i].id == id && bag[i].count > 0)
                {
                    bag[i].count--;
                    if (bag[i].count == 0) bag.RemoveAt(i);
                    return true;
                }
            return false;
        }
    }
}
