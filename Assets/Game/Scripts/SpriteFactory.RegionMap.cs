using System.Collections.Generic;
using UnityEngine;

namespace MonsterGame
{
    // The Town Map: a pixel-art picture of the whole region, drawn by code. The land follows the
    // road from Pebble Town to Summit City, and each area is coloured by its landscape.
    public static partial class SpriteFactory
    {
        public const int RegionW = 300, RegionH = 150;   // map pixels (shown 3x bigger)

        public class RegionSpot
        {
            public string Id;               // map id (town or route)
            public bool IsTown;
            public Vector2[] Path;          // routes: the road, in map pixels (y down); towns: one point
            public Vector2 Label;           // where it sits for the cursor
        }

        // The journey in order, from maps.json (Tools/gen_overworld.py). Coordinates are map pixels from the top-left.
        static List<RegionSpot> spots;
        public static List<RegionSpot> RegionSpots { get { if (spots == null || spots.Count == 0) BuildSpots(); return spots; } }
        static Vector2 leaguePos;
        public static Vector2 LeaguePos { get { if (spots == null || spots.Count == 0) BuildSpots(); return leaguePos; } }
        static Dictionary<string, Vector2> landmarks;
        public static Dictionary<string, Vector2> RegionLandmarks { get { if (spots == null || spots.Count == 0) BuildSpots(); return landmarks; } }
        static readonly HashSet<string> waterSpots = new HashSet<string>();

        static void BuildSpots()
        {
            spots = new List<RegionSpot>();
            landmarks = new Dictionary<string, Vector2>();
            var reg = World.Region;
            if (reg == null || reg.spots == null) return;
            foreach (var d in reg.spots)
            {
                var p = new Vector2[d.path.Length / 2];
                for (int i = 0; i < p.Length; i++) p[i] = new Vector2(d.path[i * 2], d.path[i * 2 + 1]);
                if (d.water) waterSpots.Add(d.id);
                if (p.Length == 1) { spots.Add(new RegionSpot { Id = d.id, IsTown = d.town, Path = p, Label = p[0] }); continue; }
                // the cursor sits halfway along the road
                float total = 0; for (int i = 1; i < p.Length; i++) total += Vector2.Distance(p[i - 1], p[i]);
                float half = total / 2f; Vector2 mid = p[0];
                for (int i = 1; i < p.Length; i++)
                {
                    float dd = Vector2.Distance(p[i - 1], p[i]);
                    if (half <= dd) { mid = Vector2.Lerp(p[i - 1], p[i], half / dd); break; }
                    half -= dd;
                }
                spots.Add(new RegionSpot { Id = d.id, IsTown = false, Path = p, Label = mid });
            }
            leaguePos = reg.league != null && reg.league.Length == 2 ? new Vector2(reg.league[0], reg.league[1]) : new Vector2(150, 10);
            if (reg.landmarks != null) foreach (var l in reg.landmarks) landmarks[l.id] = new Vector2(l.x, l.y);
        }

        static float Hash2(int x, int y) { unchecked { int h = x * 374761393 + y * 668265263; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) & 0xFFFF) / 65535f; } }
        static float Noise(float x, float y)
        {
            int xi = Mathf.FloorToInt(x), yi = Mathf.FloorToInt(y);
            float fx = x - xi, fy = y - yi;
            fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
            float a = Hash2(xi, yi), b = Hash2(xi + 1, yi), c = Hash2(xi, yi + 1), d = Hash2(xi + 1, yi + 1);
            return Mathf.Lerp(Mathf.Lerp(a, b, fx), Mathf.Lerp(c, d, fx), fy);
        }

        static void LandColours(string theme, out Color32 a, out Color32 b)
        {
            switch (theme)
            {
                case "forest": a = H("#3E8E44"); b = H("#2E6E34"); break;
                case "beach": a = H("#E8D9A0"); b = H("#D8C688"); break;
                case "marsh": a = H("#5E9A7A"); b = H("#4A8066"); break;
                case "volcanic": a = H("#9A7A62"); b = H("#7E5E4A"); break;
                case "mountain": a = H("#93A86A"); b = H("#7A8E58"); break;
                case "snow": a = H("#E8F2F8"); b = H("#C8DCEA"); break;
                case "city": a = H("#9CC88A"); b = H("#B8C4BC"); break;
                default: a = H("#7CC466"); b = H("#64AE52"); break;
            }
        }

        // themes: map id -> landscape (from maps.json)
        public static Texture2D RegionMap(Dictionary<string, string> themes)
        {
            var cv = new Canvas(RegionW, RegionH);
            // sample points along every road and town, each with its landscape
            var pts = new List<KeyValuePair<Vector2, string>>();
            foreach (var s in RegionSpots)
            {
                string th; themes.TryGetValue(s.Id, out th); th = th ?? "meadow";
                if (waterSpots.Contains(s.Id)) continue;    // sea routes cross open water
                if (s.IsTown)
                {
                    // a small ring around each town so its own landscape shows around it
                    pts.Add(new KeyValuePair<Vector2, string>(s.Path[0], th));
                    for (int k = 0; k < 8; k++)
                        pts.Add(new KeyValuePair<Vector2, string>(s.Path[0] + new Vector2(Mathf.Cos(k * 0.785f), Mathf.Sin(k * 0.785f)) * 7f, th));
                    continue;
                }
                for (int i = 1; i < s.Path.Length; i++)
                    for (float t = 0; t <= 1f; t += 0.1f) pts.Add(new KeyValuePair<Vector2, string>(Vector2.Lerp(s.Path[i - 1], s.Path[i], t), th));
            }
            pts.Add(new KeyValuePair<Vector2, string>(LeaguePos, "mountain"));

            Color32 sea = H("#3F86C8"), seaDeep = H("#336FB0"), wave = H("#7FB8E8"), coast = H("#F2E6B0"), ink = H("#2A3440");
            var land = new bool[RegionW, RegionH];
            for (int y = 0; y < RegionH; y++)
                for (int x = 0; x < RegionW; x++)
                {
                    float best = 1e9f; string th = "meadow";
                    foreach (var p in pts)
                    {
                        float d = (p.Key - new Vector2(x, y)).sqrMagnitude;
                        if (d < best) { best = d; th = p.Value; }
                    }
                    float dist = Mathf.Sqrt(best);
                    float edge = 17f + (Noise(x * 0.09f, y * 0.09f) - 0.5f) * 14f + (Noise(x * 0.3f, y * 0.3f) - 0.5f) * 4f;
                    int cy = RegionH - 1 - y;   // canvas y runs up
                    if (dist < edge)
                    {
                        land[x, y] = true;
                        Color32 a, b; LandColours(th, out a, out b);
                        float n = Noise(x * 0.25f + 40, y * 0.25f);
                        var c = n > 0.62f ? b : a;
                        if (th == "forest" && Hash2(x, y) > 0.86f) c = H("#235A2A");                       // trees
                        if (th == "mountain" && Noise(x * 0.5f, y * 0.5f) > 0.72f) c = H("#A8A49A");      // rocky ridges
                        if (th == "volcanic" && Hash2(x * 3, y) > 0.97f) c = H("#E8613A");               // lava glints
                        if (th == "snow" && Hash2(x, y * 5) > 0.93f) c = H("#FFFFFF");
                        if (dist > edge - 1.6f) c = coast;                                                // beaches along the coast
                        cv.Set(x, cy, c);
                    }
                    else
                    {
                        float deep = dist - edge;
                        var c = deep > 14f ? seaDeep : sea;
                        if (Hash2(x, y) > 0.992f || (Noise(x * 0.4f, y * 1.6f) > 0.86f && deep > 5f)) c = wave;
                        cv.Set(x, cy, c);
                    }
                }
            // a dark outline around the land
            for (int y = 1; y < RegionH - 1; y++)
                for (int x = 1; x < RegionW - 1; x++)
                    if (!land[x, y] && (land[x - 1, y] || land[x + 1, y] || land[x, y - 1] || land[x, y + 1]))
                        cv.Set(x, RegionH - 1 - y, H("#2C5E8E"));

            // roads
            Color32 road = H("#F4E2B0"), roadEdge = H("#9A7A4A");
            foreach (var s in RegionSpots)
                if (!s.IsTown && waterSpots.Contains(s.Id))
                {
                    // a sea lane: white dots over the water; the Skyline Bridge: a grey span
                    bool bridge = s.Id == "route18";
                    for (int i = 1; i < s.Path.Length; i++)
                    {
                        var a = s.Path[i - 1]; var b = s.Path[i];
                        int steps = Mathf.CeilToInt(Vector2.Distance(a, b) * 2);
                        for (int k = 0; k <= steps; k++)
                        {
                            var p = Vector2.Lerp(a, b, k / (float)steps);
                            int px = Mathf.RoundToInt(p.x), py = RegionH - 1 - Mathf.RoundToInt(p.y);
                            if (bridge) { cv.Rect(px - 1, py - 1, px + 1, py + 1, H("#5E6670")); cv.Set(px, py, H("#C8CED6")); }
                            else if (k % 4 < 2) cv.Rect(px, py, px + 1, py + 1, H("#E8F4FF"));
                        }
                    }
                }
            foreach (var s in RegionSpots)
                if (!s.IsTown && !waterSpots.Contains(s.Id))
                    for (int pass = 0; pass < 2; pass++)
                        for (int i = 1; i < s.Path.Length; i++)
                        {
                            var a = s.Path[i - 1]; var b = s.Path[i];
                            int steps = Mathf.CeilToInt(Vector2.Distance(a, b) * 2);
                            for (int k = 0; k <= steps; k++)
                            {
                                var p = Vector2.Lerp(a, b, k / (float)steps);
                                int px = Mathf.RoundToInt(p.x), py = Mathf.RoundToInt(p.y);
                                int r = pass == 0 ? 2 : 1;
                                for (int dy = -r; dy <= r; dy++)
                                    for (int dx = -r; dx <= r; dx++)
                                        cv.Set(px + dx, RegionH - 1 - (py + dy), pass == 0 ? roadEdge : road);
                            }
                        }
            // the path up to the League
            for (int k = 0; k <= 40; k++)
            {
                var summit = RegionSpots.Find(z => z.Id == "town11");
                var p = Vector2.Lerp(summit != null ? summit.Path[0] : LeaguePos, LeaguePos, k / 40f);
                cv.Rect(Mathf.RoundToInt(p.x) - 1, RegionH - 1 - Mathf.RoundToInt(p.y) - 1, Mathf.RoundToInt(p.x) + 1, RegionH - 1 - Mathf.RoundToInt(p.y) + 1, road);
            }
            // towns: little blocks with a red roof; the League is a big tower
            foreach (var s in RegionSpots)
                if (s.IsTown)
                {
                    int x = Mathf.RoundToInt(s.Path[0].x), y = RegionH - 1 - Mathf.RoundToInt(s.Path[0].y);
                    cv.Rect(x - 4, y - 4, x + 4, y + 4, ink);
                    cv.Rect(x - 3, y - 3, x + 3, y + 3, H("#F7F2E6"));
                    cv.Rect(x - 3, y + 1, x + 3, y + 3, H("#E2504A"));
                    cv.Rect(x - 1, y - 3, x, y - 1, H("#8A5E3E"));
                }
            {
                int x = Mathf.RoundToInt(LeaguePos.x), y = RegionH - 1 - Mathf.RoundToInt(LeaguePos.y);
                cv.Rect(x - 5, y - 5, x + 5, y + 6, ink);
                cv.Rect(x - 4, y - 4, x + 4, y + 5, H("#ECEFF1"));
                cv.Rect(x - 4, y + 2, x + 4, y + 5, H("#FDD835"));
                cv.Rect(x - 1, y - 4, x + 1, y - 1, H("#5C6BC0"));
            }
            // caves (dark arches) and the lake (a blue pool)
            foreach (var s in RegionSpots)
            {
                if (!s.Id.StartsWith("cave_") && !s.Id.StartsWith("lake_")) continue;
                int x = Mathf.RoundToInt(s.Label.x), y = RegionH - 1 - Mathf.RoundToInt(s.Label.y);
                if (s.Id.StartsWith("lake_")) { cv.Ellipse(x, y, 7f, 4.5f, H("#2C5E8E")); cv.Ellipse(x, y, 6f, 3.6f, H("#5AA0E0")); }
                else { cv.Rect(x - 3, y - 3, x + 3, y + 2, ink); cv.Rect(x - 2, y - 2, x + 2, y + 1, H("#8D7B68")); cv.Rect(x - 1, y - 2, x + 1, y, H("#1A1410")); }
            }
            // Team Eventide's places: small violet marks
            foreach (var kv in RegionLandmarks)
            {
                int x = Mathf.RoundToInt(kv.Value.x), y = RegionH - 1 - Mathf.RoundToInt(kv.Value.y);
                cv.Rect(x - 2, y - 2, x + 2, y + 3, ink);
                cv.Rect(x - 1, y - 1, x + 1, y + 2, H("#7E57C2"));
            }
            var tex = cv.ToTexture();
            return tex;
        }
    }
}
