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
        public readonly int Power;
        public readonly int Accuracy;

        public MoveData(string name, ElementType type, int power, int accuracy)
        {
            Name = name; Type = type; Power = power; Accuracy = accuracy;
        }
    }

    public class SpeciesData
    {
        public int Id;
        public string Name;
        public ElementType Type;
        public bool HasType2;
        public ElementType Type2;
        public int Stage;
        public int EvolvesTo = -1;
        public int EvolveLevel;
        public int BaseHp, BaseAtk, BaseDef, BaseSpd;
        public Color Main, Accent;
        public string Feature;     // original-8 art style ("" = part-based art)
        public string Body;
        public string[] Parts;
        public string Pattern;
        public string Eyes;
        public float Size = 1f;
        public string[] Moves;
        public int[] LearnAt;
        public float CatchRate;
        public int Rarity;         // 0 = never in tall grass, 1 rare .. 3 common
        public bool Legendary;
        public string Blurb;

        public string TypeText { get { return HasType2 ? Type + " / " + Type2 : Type.ToString(); } }
    }

    // ---- JSON file layout (must match moncubs.json) ----
    [Serializable] class MoveJson { public string name; public string type; public int power; public int accuracy; }

    [Serializable]
    class SpeciesJson
    {
        public int id; public string name; public string type; public string type2;
        public int stage; public int evolvesTo; public int evolveLevel;
        public int hp; public int atk; public int def; public int spd;
        public string main; public string accent; public string feature; public string body;
        public string[] parts; public string pattern; public string eyes; public float size;
        public string[] moves; public int[] learnAt;
        public float catchRate; public int rarity; public bool legendary; public string blurb;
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
                Moves[m.name] = new MoveData(m.name, ParseType(m.type), m.power, m.accuracy);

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
                    Moves = j.moves, LearnAt = j.learnAt, CatchRate = j.catchRate,
                    Rarity = j.rarity, Legendary = j.legendary, Blurb = j.blurb
                };
                if (s.HasType2) s.Type2 = ParseType(j.type2);
                Species.Add(s);
                if (s.Stage == 1 && !s.Legendary)
                    for (int r = 0; r < s.Rarity; r++) WildPool.Add(s.Id);
            }
        }

        public static int Count { get { return Species.Count; } }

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

        public SpeciesData Species { get { return Dex.Species[speciesId]; } }
        public string Name { get { return Species.Name; } }
        public int MaxHp { get { return Species.BaseHp * 2 * level / 50 + level + 10; } }
        public int Atk { get { return Species.BaseAtk * 2 * level / 50 + 5; } }
        public int Def { get { return Species.BaseDef * 2 * level / 50 + 5; } }
        public int Spd { get { return Species.BaseSpd * 2 * level / 50 + 5; } }
        public bool Fainted { get { return hp <= 0; } }
        public int XpToNext { get { return level * 20; } }
        public bool CanEvolve { get { return Species.EvolvesTo >= 0 && level >= Species.EvolveLevel && !Fainted; } }

        public static Creature Create(int id, int lvl)
        {
            var c = new Creature { speciesId = id, level = lvl, xp = 0 };
            c.hp = c.MaxHp;
            return c;
        }

        public void Heal() { hp = MaxHp; }

        public void Evolve()
        {
            int oldMax = MaxHp;
            speciesId = Species.EvolvesTo;
            hp = Mathf.Max(1, hp + MaxHp - oldMax);
        }

        // The (up to 4) newest moves it knows at its level.
        public List<string> KnownMoves()
        {
            var list = new List<string>();
            for (int i = 0; i < Species.Moves.Length; i++)
                if (Species.LearnAt[i] <= level && Dex.Moves.ContainsKey(Species.Moves[i])) list.Add(Species.Moves[i]);
            if (list.Count == 0) list.Add("Tackle");
            while (list.Count > 4) list.RemoveAt(0);
            return list;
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
                for (int i = 0; i < Species.Moves.Length; i++)
                    if (Species.LearnAt[i] == level) msgs.Add(Name + " learned " + Species.Moves[i] + "!");
            }
            return msgs;
        }
    }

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
        public string mapId = "";
        public int x;
        public int y;
        public int facing;
        public int orbs;                                // old saves only (moved into the Satchel)
        public int caught;
        public int coins;
        public List<int> badges = new List<int>();
        public bool champion;
        public List<BagItem> bag = new List<BagItem>();
        public string healMap = "";
        public int healX, healY;
        public int repelSteps;
        public bool surfing;
        public List<Creature> party = new List<Creature>();
        public List<Creature> box = new List<Creature>();
        public List<int> seenIds = new List<int>();
        public List<int> caughtIds = new List<int>();
        public List<int> defeated = new List<int>();   // beaten trainers, claimed gifts and picked-up items
        public int mapVersion;

        public void FixUp()
        {
            if (party == null) party = new List<Creature>();
            if (box == null) box = new List<Creature>();
            if (seenIds == null) seenIds = new List<int>();
            if (caughtIds == null) caughtIds = new List<int>();
            if (defeated == null) defeated = new List<int>();
            if (badges == null) badges = new List<int>();
            if (bag == null) bag = new List<BagItem>();
            if (string.IsNullOrEmpty(playerName)) playerName = "Trainer";
            if (trainerId == 0) trainerId = UnityEngine.Random.Range(10000, 99999);
            foreach (var c in party) MarkCaught(c.speciesId);
            foreach (var c in box) MarkCaught(c.speciesId);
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
                // the world layout changed: start again from Pebble Town (team, items and badges are kept)
                mapId = World.StartMap; x = World.StartX; y = World.StartY;
                healMap = World.StartMap; healX = World.StartX; healY = World.StartY;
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
