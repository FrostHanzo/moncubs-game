using System;
using System.Collections.Generic;
using UnityEngine;

namespace MonsterGame
{
    // ---------------------------------------------------------------
    // Loads every map from Assets/Game/Resources/maps.json (made by
    // Tools/gen_region.py). Each map has its picture (rows), exits
    // (warps), people, signs and which MonCubs live in its grass.
    // Positions count y UP from the bottom row.
    // ---------------------------------------------------------------

    [Serializable] public class TeamSlot { public int id; public int level; }

    [Serializable]
    public class NpcData
    {
        public int id;            // unique across the whole game
        public string name;
        public string kind;       // talker, trainer, leader, champion, gate, gift, pickup
        public int x, y;
        public int facing;        // 0 down, 1 up, 2 right, 3 left
        public int sight;
        public string cap, shirt, hair;
        public string[] lines;
        public string defeat, after;
        public TeamSlot[] team;
        public string format;     // trainers: "" single, "double", "triple" or "rotation"
        public int partner;       // twins and pairs: the id of the trainer they battle alongside (0: none)
        public int reward;        // Coins
        // story (Tools/gen_story.py): only shown once needFlag is set / hidden once hideFlag is set /
        // sets setFlag when beaten or talked to / only shown with at least showBadges badges
        public string needFlag, hideFlag, setFlag;
        public string time;       // "day" (6-19) or "night": only appears then (legendaries)
        public int showBadges;
        public int badge;         // leaders: badge index (0-7), champion: 8
        public int needBadges;    // gates
        public string item;       // gifts and pickups
        public int count;
    }

    [Serializable] public class SignData { public int x, y; public string text; }
    [Serializable] public class WarpData { public int x, y; public string to; public int tx, ty, face, edge; }   // edge: walk straight on into the next area (no fade)
    // A place MonCubs live: tall grass ("grass"), surfing ("surf") or fishing with a rod ("rod1", "rod2", "rod3").
    [Serializable] public class GrassData { public string tile; public string method; public string[] types; public int[] species; public int min, max; }

    [Serializable]
    public class MapData
    {
        public string id, name, theme, kind;
        public string[] rows;
        public WarpData[] warps;
        public NpcData[] npcs;
        public SignData[] signs;
        public GrassData[] grass;
        public HiddenData[] hidden;   // items buried out of sight
        public PadData[] pads;        // warp pads: step on one, appear at tx,ty
        public int[] fly;             // where Fly lands, for a town with no Rest Center (Pebble Town: in front of your house)

        [NonSerialized] public int W, H;
        [NonSerialized] public Dictionary<char, Zone> Zones;          // tall grass by tile
        [NonSerialized] public Dictionary<string, Zone> WaterZones;   // "surf", "rod1", "rod2", "rod3"
    }

    [Serializable]
    public class HiddenData { public int x, y, count; public string item; }

    [Serializable]
    public class PadData { public int x, y, tx, ty; }

    [Serializable]
    class MapsFile
    {
        public string start; public int startX; public int startY; public int mapVersion;
        public string[] badges;
        public MapData[] maps;
        public RegionData region;
    }

    // The Town Map's layout (made by Tools/gen_overworld.py): where each place sits, in map pixels (y down)
    [Serializable] public class RegionSpotData { public string id; public bool town, water; public float[] path; }
    [Serializable] public class RegionLandmarkData { public string id; public float x, y; }
    [Serializable] public class RegionData { public RegionSpotData[] spots; public float[] league; public RegionLandmarkData[] landmarks; }

    public class Zone
    {
        public string Method = "grass";
        public ElementType[] Types;
        public int MinLevel, MaxLevel;
        public List<int> Pool = new List<int>();
    }

    public static class World
    {
        public static readonly Dictionary<string, MapData> Maps = new Dictionary<string, MapData>();
        public static MapData Cur;
        public static string StartMap;
        public static int StartX, StartY;
        public static string[] BadgeNames;
        public static int MapVersion;
        // Where each MonCub can be found, e.g. "Route 3 (grass)" or "Route 4 (Better Rod)".
        public static readonly Dictionary<int, List<string>> FoundOn = new Dictionary<int, List<string>>();

        public static int W { get { return Cur.W; } }
        public static int H { get { return Cur.H; } }
        public static string[] Rows { get { return Cur.rows; } }
        public static NpcData[] Npcs { get { return Cur.npcs; } }

        public static RegionData Region;

        public static void Load()
        {
            Maps.Clear();
            var file = JsonUtility.FromJson<MapsFile>(Resources.Load<TextAsset>("maps").text);
            StartMap = file.start; StartX = file.startX; StartY = file.startY;
            MapVersion = file.mapVersion;
            Region = file.region;
            FoundOn.Clear();
            BadgeNames = file.badges;
            foreach (var m in file.maps)
            {
                m.H = m.rows.Length;
                m.W = m.rows[0].Length;
                if (m.warps == null) m.warps = new WarpData[0];
                if (m.npcs == null) m.npcs = new NpcData[0];
                if (m.signs == null) m.signs = new SignData[0];
                m.Zones = new Dictionary<char, Zone>();
                m.WaterZones = new Dictionary<string, Zone>();
                if (m.grass != null)
                    foreach (var g in m.grass)
                    {
                        var types = new List<ElementType>();
                        if (g.types != null) foreach (var t in g.types) types.Add((ElementType)Enum.Parse(typeof(ElementType), t));
                        var z = new Zone { Types = types.ToArray(), MinLevel = g.min, MaxLevel = g.max, Method = string.IsNullOrEmpty(g.method) ? "grass" : g.method };
                        if (g.species != null && g.species.Length > 0)
                        {
                            foreach (var id in g.species)
                            {
                                if (id < 0 || id >= Dex.Count) continue;
                                for (int r = 0; r < Mathf.Max(1, Dex.Species[id].Rarity); r++) z.Pool.Add(id);
                                if (!FoundOn.ContainsKey(id)) FoundOn[id] = new List<string>();
                                string where = m.name + " (" + MethodName(z.Method) + ")";
                                if (!FoundOn[id].Contains(where)) FoundOn[id].Add(where);
                            }
                        }
                        else
                            foreach (var id in Dex.WildPool)
                            {
                                var s = Dex.Species[id];
                                if (types.Contains(s.Type) || (s.HasType2 && types.Contains(s.Type2))) z.Pool.Add(id);
                            }
                        if (z.Pool.Count == 0) continue;
                        if (z.Method == "grass") m.Zones[g.tile[0]] = z; else m.WaterZones[z.Method] = z;
                    }
                Maps[m.id] = m;
            }
            Cur = Maps[StartMap];
        }

        public static string MethodName(string method)
        {
            switch (method)
            {
                case "surf": return "surfing";
                case "rod1": return "Fishing Rod";
                case "rod2": return "Better Rod";
                case "rod3": return "Expert Rod";
                default: return "tall grass";
            }
        }

        // Lava looks like water on volcanic maps, but you can't surf or fish in it.
        public static bool IsLava { get { return Cur.theme == "volcanic"; } }

        public static char TileAt(int x, int y)
        {
            if (x < 0 || y < 0 || x >= W || y >= H) return 'T';
            return Cur.rows[H - 1 - y][x];
        }

        public static bool Walkable(char c)
        {
            switch (c)
            {
                case '.': case ',': case ';': case ':': case '"': case '=': case 'S': case 'B': case 'F':
                case 'H': case 'm': case 'G': case 'o': case 'E': case 'J': case 'D': case 'u': case 'x': case '%': case '^': case '$': case '&': case '+': return true;
                default: return false;
            }
        }

        public static SignData SignAt(int x, int y)
        {
            foreach (var s in Cur.signs) if (s.x == x && s.y == y) return s;
            return null;
        }

        public static WarpData WarpAt(int x, int y)
        {
            foreach (var w in Cur.warps) if (w.x == x && w.y == y) return w;
            return null;
        }

        // Dark places make Dusk Orbs stronger.
        public static bool IsDark { get { return Cur.theme == "forest" || Cur.theme == "marsh" || Cur.theme == "volcanic" || Cur.theme == "hideout" || Cur.theme == "spire" || Cur.theme == "cave"; } }
    }
}
