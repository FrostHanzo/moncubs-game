using UnityEngine;

namespace MonsterGame
{
    // Gen 4/5-style battle scenes: a painted backdrop for each kind of place, and the oval platforms the MonCubs stand on.
    // Kinds: meadow, forest, beach, sea, marsh, volcanic, mountain, cave, snow, city, indoor, gym
    public static partial class SpriteFactory
    {
        public const int BackW = 240, BackH = 100;

        // sky top, sky bottom, far layer, near layer, ground, ground stripe
        static string[] BackPalette(string k)
        {
            switch (k)
            {
                case "forest":   return new[] { "#7FB8C9", "#CFE8C8", "#3F7A4A", "#2E5E3A", "#6FA858", "#64994F" };
                case "beach":    return new[] { "#5DB2F0", "#CDEBFF", "#5A9BD8", "#3F7FC4", "#EED9A0", "#E3CB8C" };
                case "sea":      return new[] { "#5DB2F0", "#CDEBFF", "#4D8FD0", "#3A78BD", "#4A8ED6", "#3F80C8" };
                case "marsh":    return new[] { "#7C9A94", "#C2D2C2", "#56735A", "#3F5A45", "#7E9A63", "#728D58" };
                case "volcanic": return new[] { "#5A1E18", "#E0783A", "#3A2622", "#2A1A18", "#7A5040", "#6C4436" };
                case "mountain": return new[] { "#86BDE8", "#E2F0FA", "#8A8F9A", "#6E727C", "#B29A78", "#A48C6A" };
                case "cave":     return new[] { "#2A2026", "#4A3A3A", "#3A2E2E", "#2A2222", "#6E5A48", "#62503F" };
                case "snow":     return new[] { "#9CC6E8", "#EEF6FC", "#B8C8DA", "#94A8BE", "#F2F6FA", "#E2EAF2" };
                case "city":     return new[] { "#88C4F0", "#E4F2FC", "#9AA4B8", "#7A8498", "#B8B8B8", "#AAAAAA" };
                case "indoor":   return new[] { "#E8D6B0", "#E0CCA2", "#C9A878", "#B08C5E", "#B98C5A", "#A97E4E" };
                case "gym":      return new[] { "#3A3F5A", "#585E80", "#2C3048", "#22263A", "#8A8FA8", "#7C8198" };
                default:         return new[] { "#79C0F2", "#DDF1FF", "#7DBE63", "#5FA34C", "#9ED16E", "#92C463" };   // meadow
            }
        }

        public static Texture2D BattleBack(string kind)
        {
            var p = BackPalette(kind);
            Color skyT = H(p[0]), skyB = H(p[1]), far = H(p[2]), near = H(p[3]), gr = H(p[4]), grS = H(p[5]);
            int W = BackW, Hh = BackH, hz = 52;   // horizon (rows from the top)
            var cv = new Canvas(W, Hh);
            System.Action<int, int, int, Color32> row = (y, x0, x1, c) => { if (y >= 0 && y < Hh) cv.Rect(Mathf.Max(0, x0), Hh - 1 - y, Mathf.Min(W - 1, x1), Hh - 1 - y, c); };
            bool inside = kind == "indoor" || kind == "gym" || kind == "cave";

            // sky (or the back wall indoors)
            for (int y = 0; y < hz; y++) row(y, 0, W - 1, Color.Lerp(skyT, skyB, y / (float)hz));
            if (kind == "indoor" || kind == "gym")
            {
                for (int x = 0; x < W; x += 12) for (int y = 0; y < hz - 6; y++) row(y, x, x + 1, Mix(skyT, Color.black, 0.06f));   // wallpaper stripes
                row(hz - 6, 0, W - 1, near); row(hz - 5, 0, W - 1, near); row(hz - 4, 0, W - 1, far);
                if (kind == "gym") for (int x = 20; x < W; x += 50) { cv.Rect(x, Hh - hz + 8, x + 2, Hh - 8, Mix(far, Color.white, 0.25f)); }   // pillars
            }
            else if (kind == "cave")
            {
                for (int x = 0; x < W; x += 9)   // stalactites
                {
                    int len = 6 + (x * 7 % 13);
                    for (int y = 0; y < len; y++) row(y, x + y / 3, x + 6 - y / 3, near);
                }
                for (int x = 0; x < W; x++) { int h = 10 + (int)(6 * Mathf.Sin(x * 0.07f) + 4 * Mathf.Sin(x * 0.19f + 2)); for (int y = hz - h; y < hz; y++) row(y, x, x, far); }
            }
            else
            {
                // clouds
                if (kind != "volcanic")
                    for (int i = 0; i < 6; i++)
                    {
                        float cx = 18 + i * 41 + (i % 2) * 9, cy = Hh - 1 - (8 + (i * 7) % 18);
                        cv.Ellipse(cx, cy, 11, 3.2f, new Color32(255, 255, 255, 200)); cv.Ellipse(cx + 6, cy + 2, 7, 3, new Color32(255, 255, 255, 220));
                    }
                // far layer: hills, trees, mountains, buildings or the sea's horizon
                for (int x = 0; x < W; x++)
                {
                    int h;
                    switch (kind)
                    {
                        case "forest": h = 16 + (int)(5 * Mathf.Abs(Mathf.Sin(x * 0.21f)) + 3 * Mathf.Sin(x * 0.05f)); break;
                        case "mountain": case "snow": case "volcanic": h = 12 + (int)(14 * Mathf.Abs(Mathf.Sin(x * 0.035f + 0.6f)) + 4 * Mathf.Sin(x * 0.11f)); break;
                        case "city": h = 10 + ((x / 14) * 37 % 17); break;
                        case "sea": case "beach": h = 2; break;
                        case "marsh": h = 7 + (int)(3 * Mathf.Sin(x * 0.09f)); break;
                        default: h = 7 + (int)(4 * Mathf.Sin(x * 0.045f) + 2 * Mathf.Sin(x * 0.13f + 1)); break;
                    }
                    for (int y = hz - h; y < hz; y++) row(y, x, x, far);
                    if ((kind == "snow" || kind == "mountain") && h > 20) for (int y = hz - h; y < hz - h + 3; y++) row(y, x, x, H("#FFFFFF"));   // snowy peaks
                    if (kind == "volcanic" && h > 22) row(hz - h, x, x, H("#FF8A3D"));
                    if (kind == "city" && x % 14 > 3 && x % 14 < 11 && x % 3 == 0) for (int y = hz - h + 3; y < hz - 2; y += 4) row(y, x, x, H("#F5E9A8"));   // windows
                    int nh = kind == "forest" ? 8 + (int)(3 * Mathf.Abs(Mathf.Sin(x * 0.3f + 1))) : kind == "city" || kind == "sea" || kind == "beach" ? 0 : 3 + (int)(2 * Mathf.Sin(x * 0.08f + 3));
                    for (int y = hz - nh; y < hz; y++) row(y, x, x, near);
                }
            }

            // ground, with soft stripes like the DS games
            for (int y = hz; y < Hh; y++)
            {
                bool stripe = ((y - hz) / 5) % 2 == 1;
                row(y, 0, W - 1, stripe ? grS : gr);
            }
            if (kind == "sea" || kind == "beach")
            {
                int top = kind == "beach" ? hz : hz;
                int seaTo = kind == "beach" ? hz + 14 : Hh;
                for (int y = top; y < seaTo; y++) row(y, 0, W - 1, ((y - top) / 4) % 2 == 0 ? near : far);
                for (int i = 0; i < 40; i++) { int y = top + 2 + (i * 7) % Mathf.Max(1, seaTo - top - 3); int x = (i * 53) % W; row(y, x, x + 5, Mix(far, Color.white, 0.55f)); }
            }
            if (kind == "marsh") for (int x = 3; x < W; x += 11) for (int y = hz - 6; y < hz + 2; y++) row(y, x, x, H("#5E7A3E"));   // reeds
            if (inside && kind != "cave") for (int x = 0; x < W; x += 20) for (int y = hz; y < Hh; y++) row(y, x, x, Mix(gr, Color.black, 0.12f));   // floorboards
            return cv.ToTexture();
        }

        // the oval a MonCub stands on
        public static Texture2D BattlePlatform(string kind)
        {
            var cv = new Canvas(80, 22);
            string top, rim;
            switch (kind)
            {
                case "sea": top = "#6FAEEA"; rim = "#3A78BD"; break;
                case "beach": top = "#F6E4B0"; rim = "#C9A86A"; break;
                case "snow": top = "#FFFFFF"; rim = "#A9BDD2"; break;
                case "volcanic": top = "#9A6A50"; rim = "#4A2A20"; break;
                case "mountain": case "cave": top = "#A89074"; rim = "#5E4C3A"; break;
                case "city": top = "#CFCFCF"; rim = "#7E7E7E"; break;
                case "indoor": top = "#D4AA74"; rim = "#8A6236"; break;
                case "gym": top = "#B4B9D2"; rim = "#5A5F7E"; break;
                case "marsh": top = "#93AE70"; rim = "#4E6A3C"; break;
                case "forest": top = "#86C062"; rim = "#3F7A3A"; break;
                default: top = "#B6E07E"; rim = "#5E9A44"; break;
            }
            cv.Ellipse(40, 10, 39, 10, H(rim));
            cv.Ellipse(40, 11.5f, 37, 8.5f, H(top));
            cv.Ellipse(34, 13.5f, 22, 4.5f, Mix(H(top), Color.white, 0.25f));
            if (kind == "sea") { cv.Ellipse(40, 11.5f, 28, 6, H(rim)); cv.Ellipse(40, 12, 26, 5, H(top)); }
            return cv.ToTexture();
        }
    }
}
