using System;
using System.Collections.Generic;
using UnityEngine;

namespace MonsterGame
{
    // ---------------------------------------------------------------
    // Every item that can go in the Satchel, plus what each Mart sells.
    // Modelled on the classic item set (up to Gen 5) with original names.
    // ---------------------------------------------------------------
    public enum ItemKind { Orb, Medicine, Revive, Battle, Field, Treat, Key, Vitamin, Berry, Held, Evolution, Valuable, LM }

    public class ItemData
    {
        public string Id, Name, Desc;
        public ItemKind Kind;
        public int Price;        // Mart price in Coins (0 = not sold)
        public int Heal;         // HP restored (9999 = full)
        public float OrbBonus;   // catch multiplier for plain orbs
        public int Steps;        // repel steps
        public string Stat;      // tonics: "atk", "def", "spd", "crit"
        public int MinBadges;    // badges needed before Marts stock it
        public string Main, Light, Style;   // orb colours and look
        // added with the big item update (most come from Resources/items.json)
        public int Sell;         // what a Mart pays you (0 = can't be sold)
        public string Cure = ""; // status it cures: psn par slp brn frz, or "all"
        public int Amount;       // vitamins: boost points; held/berries: misc
        public string Boost = "", Gem = "", Resist = "", Effect = "", Trigger = "";   // held items and berries
        public string[] Types = new string[0];   // evolution stones: the types they work on
        public string Move = "";  // LMs: the move it teaches
        public int LMNumber;
        public bool Reusable, AllParty;
        public int Whistle;
        public string Mart = "";  // "all", or a list of town ids that sell it
    }

    [Serializable] class ItemJson
    {
        public string id, name, desc, kind, mart, cure, stat, boost, gem, resist, effect, trigger, move, type, main, light, style;
        public int price, sell, minBadges, heal, amount, reusable, allParty, whistle;
        public float orb;
        public string[] types;
    }
    [Serializable] class LMJson { public string id, move, type; public int num, power; }
    [Serializable] class ItemFile { public ItemJson[] items; public LMJson[] lms; }

    [Serializable]
    public class BagItem { public string id; public int count; }

    public static class Items
    {
        public static readonly List<ItemData> All = new List<ItemData>();
        static readonly Dictionary<string, ItemData> byId = new Dictionary<string, ItemData>();

        static Items()
        {
            // ---- orbs ----
            // colour shows strength: blue (basic) -> green -> purple -> gold (never fails)
            Orb("catch_orb", "Catch Orb", "A basic blue orb for catching wild MonCubs.", 200, 1f, 0, "#3D8BFF", "#BFE0FF", "");
            Orb("super_orb", "Super Orb", "A green orb. Better at catching than a Catch Orb.", 600, 1.5f, 1, "#2FBF71", "#C8F5DC", "");
            Orb("ultra_orb", "Ultra Orb", "A purple orb that catches very well.", 1200, 2f, 4, "#8E44D9", "#E3C8FF", "");
            Orb("prime_orb", "Prime Orb", "A shining gold orb. It never fails.", 0, 255f, 99, "#F5B921", "#FFF3C4", "sparkle");
            Orb("swift_orb", "Swift Orb", "Works best when thrown on the very first turn.", 1000, 1f, 3, "#22C7E6", "#E0FBFF", "streak");
            Orb("dusk_orb", "Dusk Orb", "Works best in dark forests, marshes and caves.", 1000, 1f, 3, "#2C3E8C", "#8FA3FF", "stars");
            Orb("net_orb", "Net Orb", "Works best on Water- and Bug-type MonCubs.", 1000, 1f, 2, "#14A39A", "#BDF5EF", "net");
            Orb("nest_orb", "Nest Orb", "Works best on low-level MonCubs.", 1000, 1f, 2, "#7CB342", "#F0E2B6", "leaf");
            Orb("timer_orb", "Timer Orb", "Gets better the longer the battle lasts.", 1000, 1f, 5, "#FF8F1F", "#FFE0BF", "ticks");
            Orb("repeat_orb", "Repeat Orb", "Works best on MonCubs you've caught before.", 1000, 1f, 5, "#E0408A", "#FFD0E6", "ring2");
            Orb("safari_orb", "Safari Orb", "A special orb for the Safari Zone. It only works in there.", 0, 1.5f, 99, "#6E8B3D", "#D8E8A0", "");
            Orb("heal_orb", "Heal Orb", "A gentle pink orb that fully heals the MonCub it catches.", 300, 1f, 0, "#FF8FB8", "#FFFFFF", "cross");

            // ---- medicine ----
            Med("potion", "Potion", "Restores 20 HP.", 300, 20, 0);
            Med("super_potion", "Super Potion", "Restores 50 HP.", 700, 50, 1);
            Med("hyper_potion", "Hyper Potion", "Restores 200 HP.", 1200, 200, 3);
            Med("max_potion", "Max Potion", "Fully restores HP.", 2500, 9999, 5);
            Med("full_restore", "Full Restore", "Fully restores HP and cures everything.", 3000, 9999, 7);
            byId["full_restore"].Cure = "all";
            Med("elixir", "Elixir", "Restores the PP of all of a MonCub's moves.", 1500, 0, 4);
            Med("spring_water", "Spring Water", "Fresh water. Restores 50 HP.", 200, 50, 99);
            Med("fizzy_pop", "Fizzy Pop", "A bubbly drink. Restores 60 HP.", 300, 60, 99);
            Med("sunny_lemonade", "Sunny Lemonade", "A sweet drink. Restores 80 HP.", 350, 80, 99);
            Med("meadow_milk", "Meadow Milk", "Rich, creamy milk. Restores 100 HP.", 500, 100, 99);
            Add(new ItemData { Id = "revive", Name = "Revive", Desc = "Revives a fainted MonCub with half its HP.", Kind = ItemKind.Revive, Price = 1500, Heal = 50, MinBadges = 2 });
            Add(new ItemData { Id = "max_revive", Name = "Max Revive", Desc = "Revives a fainted MonCub with full HP.", Kind = ItemKind.Revive, Price = 0, Heal = 100, MinBadges = 99 });

            // ---- battle tonics (raise a stat for the rest of the battle) ----
            Tonic("power_tonic", "Power Tonic", "Sharply raises Attack in battle.", 500, "atk", 1);
            Tonic("guard_tonic", "Guard Tonic", "Sharply raises Defense in battle.", 550, "def", 1);
            Tonic("speed_tonic", "Speed Tonic", "Sharply raises Speed in battle.", 350, "spd", 1);
            Tonic("focus_tonic", "Focus Tonic", "Makes critical hits more likely in battle.", 650, "crit", 2);

            // ---- field items ----
            Add(new ItemData { Id = "repel", Name = "Repel Spray", Desc = "Keeps weaker wild MonCubs away for 100 steps.", Kind = ItemKind.Field, Price = 350, Steps = 100, MinBadges = 0 });
            Add(new ItemData { Id = "super_repel", Name = "Super Repel Spray", Desc = "Keeps weaker wild MonCubs away for 200 steps.", Kind = ItemKind.Field, Price = 500, Steps = 200, MinBadges = 3 });
            Add(new ItemData { Id = "max_repel", Name = "Max Repel Spray", Desc = "Keeps weaker wild MonCubs away for 250 steps.", Kind = ItemKind.Field, Price = 700, Steps = 250, MinBadges = 5 });
            Add(new ItemData { Id = "escape_rope", Name = "Escape Rope", Desc = "Takes you back to the last Rest Center you visited.", Kind = ItemKind.Field, Price = 550, MinBadges = 0 });

            // ---- key items (never used up) ----
            Add(new ItemData { Id = "sky_whistle", Name = "Sky Whistle", Desc = "Calls a big bird MonCub to fly you to any town you've visited. Use it outdoors, or pick a town on the Town Map.", Kind = ItemKind.Key, MinBadges = 99 });
            Add(new ItemData { Id = "bike", Name = "Bike", Desc = "A folding Bike. Press R (or use it here) to ride outdoors and in caves. Much faster than running!", Kind = ItemKind.Key, MinBadges = 99 });
            Add(new ItemData { Id = "seek_lens", Name = "Seek Lens", Desc = "A lens that glints when an item is hidden nearby. Use it, then press A on the spot it points to.", Kind = ItemKind.Key, MinBadges = 99 });
            Add(new ItemData { Id = "fishing_rod", Name = "Fishing Rod", Desc = "An old rod. Face water and press F to fish for MonCubs.", Kind = ItemKind.Key, MinBadges = 99 });
            Add(new ItemData { Id = "better_rod", Name = "Better Rod", Desc = "A sturdier rod that hooks more kinds of MonCubs.", Kind = ItemKind.Key, MinBadges = 99 });
            Add(new ItemData { Id = "expert_rod", Name = "Expert Rod", Desc = "The best rod there is. Hooks strong, rare MonCubs.", Kind = ItemKind.Key, MinBadges = 99 });
            Add(new ItemData { Id = "surfboard", Name = "Surfboard", Desc = "Walk into water to ride across it. MonCubs live out on the water too!", Kind = ItemKind.Key, MinBadges = 99 });

            // ---- treats ----
            Add(new ItemData { Id = "level_treat", Name = "Level Treat", Desc = "A rare treat that raises a MonCub's level by one.", Kind = ItemKind.Treat, Price = 0, MinBadges = 99 });
            byId["level_treat"].Sell = 2400;

            foreach (var d in All) builtIn.Add(d.Id);
            LoadFile();
        }

        static void Add(ItemData d)
        {
            if (byId.ContainsKey(d.Id)) return;
            if (d.Sell == 0 && d.Price > 0 && d.Kind != ItemKind.Key && d.Kind != ItemKind.LM) d.Sell = d.Price / 2;
            All.Add(d); byId[d.Id] = d;
        }

        // The ~340 items made by Tools/gen_content.py
        static void LoadFile()
        {
            var ta = Resources.Load<TextAsset>("items");
            if (ta == null) { Debug.LogWarning("items.json is missing from Assets/Game/Resources"); return; }
            var f = JsonUtility.FromJson<ItemFile>(ta.text);
            if (f == null || f.items == null) return;
            var lmNum = new Dictionary<string, int>();
            if (f.lms != null) foreach (var l in f.lms) lmNum[l.id] = l.num;
            foreach (var j in f.items)
            {
                ItemKind k;
                try { k = (ItemKind)Enum.Parse(typeof(ItemKind), j.kind); } catch { continue; }
                int num;
                lmNum.TryGetValue(j.id, out num);
                Add(new ItemData
                {
                    Id = j.id, Name = j.name, Desc = j.desc, Kind = k, Price = j.price, Sell = j.sell, MinBadges = j.minBadges,
                    Mart = j.mart ?? "", Heal = j.heal, Cure = j.cure ?? "", Stat = j.stat ?? "", Amount = j.amount,
                    Boost = j.boost ?? "", Gem = j.gem ?? "", Resist = j.resist ?? "", Effect = j.effect ?? "", Trigger = j.trigger ?? "",
                    Types = j.types ?? new string[0], Move = j.move ?? "", LMNumber = num, Reusable = j.reusable != 0, AllParty = j.allParty != 0,
                    Whistle = j.whistle, OrbBonus = j.orb > 0 ? j.orb : 1f, Main = j.main, Light = j.light, Style = j.style
                });
            }
        }
        static void Orb(string id, string name, string desc, int price, float bonus, int badges, string main, string light, string style)
        { Add(new ItemData { Id = id, Name = name, Desc = desc, Kind = ItemKind.Orb, Price = price, OrbBonus = bonus, MinBadges = badges, Main = main, Light = light, Style = style }); }
        static void Med(string id, string name, string desc, int price, int heal, int badges)
        { Add(new ItemData { Id = id, Name = name, Desc = desc, Kind = ItemKind.Medicine, Price = price, Heal = heal, MinBadges = badges }); }
        static void Tonic(string id, string name, string desc, int price, string stat, int badges)
        { Add(new ItemData { Id = id, Name = name, Desc = desc, Kind = ItemKind.Battle, Price = price, Stat = stat, MinBadges = badges }); }

        public static ItemData Get(string id)
        {
            ItemData d;
            return id != null && byId.TryGetValue(id, out d) ? d : null;
        }

        // What a town's Mart sells: the basics (unlocked by badges) plus a few specials per town.
        // Like the Poke Marts of Black/White: the main counter sells the same standard supplies in every
        // town, and its stock grows with your badges. The second counter sells things special to that town.
        public static readonly Dictionary<string, int> StandardStock = new Dictionary<string, int>
        {
            { "catch_orb", 0 }, { "potion", 0 },
            { "super_orb", 1 }, { "super_potion", 1 }, { "venom_rinse", 1 }, { "zap_ease", 1 }, { "wake_mist", 1 },
            { "burn_salve", 1 }, { "thaw_wrap", 1 }, { "repel", 1 },
            { "escape_rope", 2 },
            { "hyper_potion", 3 }, { "revive", 3 }, { "super_repel", 3 }, { "elixir", 4 },
            { "ultra_orb", 5 }, { "cure_spray", 5 }, { "max_repel", 5 },
            { "max_potion", 7 },
            { "full_restore", 8 },
        };

        public static List<ItemData> MartStock(string mapId, int badges, string counter)
        {
            var list = new List<ItemData>();
            // Department Store floors: one kind of goods per counter, whatever's unlocked by your badges
            if (counter.StartsWith("dept:"))
            {
                string what = counter.Substring(5);
                foreach (var d in All)
                {
                    if (d.Price <= 0 || d.MinBadges >= 99) continue;
                    int need; int gate = StandardStock.TryGetValue(d.Id, out need) ? need : d.MinBadges;
                    if (gate > badges) continue;
                    bool ok = what == "orbs" ? d.Kind == ItemKind.Orb
                        : what == "medicine" ? d.Kind == ItemKind.Medicine || d.Kind == ItemKind.Revive
                        : what == "battle" ? d.Kind == ItemKind.Battle || d.Kind == ItemKind.Field
                        : what == "stones" ? d.Kind == ItemKind.Evolution || d.Kind == ItemKind.Vitamin
                        : what == "lms" ? d.Kind == ItemKind.LM
                        : what == "held" ? d.Kind == ItemKind.Held || d.Kind == ItemKind.Berry : false;
                    if (ok) list.Add(d);
                }
                return list;
            }
            if (counter != "special")
            {
                foreach (var d in All) { int need; if (StandardStock.TryGetValue(d.Id, out need) && need <= badges) list.Add(d); }
                return list;
            }
            foreach (var d in All)
            {
                if (d.Price <= 0 || d.MinBadges > badges || d.MinBadges >= 99 || IsSpecialOrb(d.Id) || StandardStock.ContainsKey(d.Id)) continue;
                if (string.IsNullOrEmpty(d.Mart)) { if (!IsFromFile(d)) list.Add(d); continue; }   // battle tonics and other extras
                if (d.Mart == "all" || Array.IndexOf(d.Mart.Split(','), mapId) >= 0) list.Add(d);
            }
            string[] extra = null;
            switch (mapId)
            {
                case "town1": extra = new[] { "heal_orb" }; break;
                case "town3": extra = new[] { "net_orb", "nest_orb" }; break;
                case "town5": extra = new[] { "swift_orb" }; break;
                case "town6": extra = new[] { "timer_orb", "repeat_orb" }; break;
                case "town9": extra = new[] { "dusk_orb" }; break;
                case "town11": extra = new[] { "swift_orb", "dusk_orb", "net_orb", "nest_orb", "timer_orb", "repeat_orb" }; break;
                case "town2": extra = new[] { "spring_water", "fizzy_pop", "sunny_lemonade" }; break;
                case "town7": extra = new[] { "meadow_milk" }; break;
            }
            if (extra != null) foreach (var e in extra) { var d = Get(e); if (d != null && !list.Contains(d)) list.Add(d); }
            return list;
        }

        static readonly HashSet<string> builtIn = new HashSet<string>();
        static bool IsFromFile(ItemData d) { return !builtIn.Contains(d.Id); }

        public static bool CanSell(ItemData d) { return d != null && d.Sell > 0 && d.Kind != ItemKind.Key && d.Kind != ItemKind.LM; }

        static bool IsSpecialOrb(string id)
        {
            return id == "swift_orb" || id == "dusk_orb" || id == "net_orb" || id == "nest_orb" || id == "timer_orb" || id == "repeat_orb" || id == "heal_orb";
        }

        public static Color KindColor(ItemKind k)
        {
            switch (k)
            {
                case ItemKind.Orb: return new Color(0.9f, 0.3f, 0.25f);
                case ItemKind.Medicine: return new Color(0.4f, 0.75f, 0.95f);
                case ItemKind.Revive: return new Color(1f, 0.85f, 0.3f);
                case ItemKind.Battle: return new Color(0.95f, 0.55f, 0.2f);
                case ItemKind.Treat: return new Color(0.9f, 0.5f, 0.85f);
                case ItemKind.Key: return new Color(0.75f, 0.75f, 0.8f);
                case ItemKind.Berry: return new Color(0.95f, 0.35f, 0.55f);
                case ItemKind.Held: return new Color(0.55f, 0.6f, 0.95f);
                case ItemKind.Evolution: return new Color(0.6f, 0.95f, 0.9f);
                case ItemKind.Valuable: return new Color(1f, 0.8f, 0.2f);
                case ItemKind.LM: return new Color(0.75f, 0.55f, 0.95f);
                case ItemKind.Vitamin: return new Color(0.95f, 0.7f, 0.4f);
                default: return new Color(0.55f, 0.85f, 0.5f);
            }
        }
    }
}
