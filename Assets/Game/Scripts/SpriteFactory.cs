using UnityEngine;

namespace MonsterGame
{
    // ---------------------------------------------------------------
    // Draws all the game's pixel art in code: animated map tiles, people,
    // every MonCub, the Catch Orb and small effects. No image files needed.
    // When real art is ready, it can replace these one at a time.
    // ---------------------------------------------------------------
    public static class SpriteFactory
    {
        public const int Tile = 16;
        public const int MapFrames = 4;

        class Canvas
        {
            public readonly int W, Ht;
            public Color32[] Px;

            public Canvas(int w, int h) { W = w; Ht = h; Px = new Color32[w * h]; }

            public void Set(int x, int y, Color32 c)
            {
                if (x < 0 || y < 0 || x >= W || y >= Ht) return;
                if (c.a == 255 || Px[y * W + x].a == 0) { Px[y * W + x] = c; return; }
                Px[y * W + x] = Color32.Lerp(Px[y * W + x], new Color32(c.r, c.g, c.b, 255), c.a / 255f);
            }

            public Color32 Get(int x, int y)
            {
                if (x < 0 || y < 0 || x >= W || y >= Ht) return new Color32(0, 0, 0, 0);
                return Px[y * W + x];
            }

            public void SetIf(int x, int y, Color32 c, Color32 match)
            {
                var p = Get(x, y);
                if (p.a > 0 && p.r == match.r && p.g == match.g && p.b == match.b) Set(x, y, c);
            }

            public void Rect(int x0, int y0, int x1, int y1, Color32 c)
            {
                for (int y = y0; y <= y1; y++)
                    for (int x = x0; x <= x1; x++) Set(x, y, c);
            }

            public void Ellipse(float cx, float cy, float rx, float ry, Color32 c)
            {
                for (int y = Mathf.FloorToInt(cy - ry); y <= Mathf.CeilToInt(cy + ry); y++)
                    for (int x = Mathf.FloorToInt(cx - rx); x <= Mathf.CeilToInt(cx + rx); x++)
                    {
                        float dx = (x + 0.5f - cx) / rx, dy = (y + 0.5f - cy) / ry;
                        if (dx * dx + dy * dy <= 1f) Set(x, y, c);
                    }
            }

            public void EllipseIf(float cx, float cy, float rx, float ry, Color32 c, Color32 match)
            {
                for (int y = Mathf.FloorToInt(cy - ry); y <= Mathf.CeilToInt(cy + ry); y++)
                    for (int x = Mathf.FloorToInt(cx - rx); x <= Mathf.CeilToInt(cx + rx); x++)
                    {
                        float dx = (x + 0.5f - cx) / rx, dy = (y + 0.5f - cy) / ry;
                        if (dx * dx + dy * dy <= 1f) SetIf(x, y, c, match);
                    }
            }

            public void Ring(float cx, float cy, float rx, float ry, Color32 c)
            {
                for (int i = 0; i < 64; i++)
                {
                    float a = i / 64f * Mathf.PI * 2f;
                    Set(Mathf.RoundToInt(cx + Mathf.Cos(a) * rx), Mathf.RoundToInt(cy + Mathf.Sin(a) * ry), c);
                }
            }

            public void Tri(Vector2 a, Vector2 b, Vector2 c, Color32 col)
            {
                int minX = Mathf.FloorToInt(Mathf.Min(a.x, Mathf.Min(b.x, c.x)));
                int maxX = Mathf.CeilToInt(Mathf.Max(a.x, Mathf.Max(b.x, c.x)));
                int minY = Mathf.FloorToInt(Mathf.Min(a.y, Mathf.Min(b.y, c.y)));
                int maxY = Mathf.CeilToInt(Mathf.Max(a.y, Mathf.Max(b.y, c.y)));
                for (int y = minY; y <= maxY; y++)
                    for (int x = minX; x <= maxX; x++)
                    {
                        var p = new Vector2(x + 0.5f, y + 0.5f);
                        float d1 = Side(p, a, b), d2 = Side(p, b, c), d3 = Side(p, c, a);
                        bool neg = d1 < 0 || d2 < 0 || d3 < 0, pos = d1 > 0 || d2 > 0 || d3 > 0;
                        if (!(neg && pos)) Set(x, y, col);
                    }
            }

            public void Tri(float ax, float ay, float bx, float by, float cx, float cy, Color32 col)
            {
                Tri(new Vector2(ax, ay), new Vector2(bx, by), new Vector2(cx, cy), col);
            }

            static float Side(Vector2 p, Vector2 a, Vector2 b)
            {
                return (p.x - b.x) * (a.y - b.y) - (a.x - b.x) * (p.y - b.y);
            }

            public void Line(int x0, int y0, int x1, int y1, Color32 c)
            {
                int dx = Mathf.Abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
                int dy = -Mathf.Abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
                int err = dx + dy;
                while (true)
                {
                    Set(x0, y0, c);
                    if (x0 == x1 && y0 == y1) break;
                    int e2 = 2 * err;
                    if (e2 >= dy) { err += dy; x0 += sx; }
                    if (e2 <= dx) { err += dx; y0 += sy; }
                }
            }

            public void Outline(Color32 c)
            {
                var src = (Color32[])Px.Clone();
                for (int y = 0; y < Ht; y++)
                    for (int x = 0; x < W; x++)
                    {
                        if (src[y * W + x].a > 0) continue;
                        if (A(src, x - 1, y) || A(src, x + 1, y) || A(src, x, y - 1) || A(src, x, y + 1))
                            Px[y * W + x] = c;
                    }
            }

            bool A(Color32[] src, int x, int y)
            {
                if (x < 0 || y < 0 || x >= W || y >= Ht) return false;
                return src[y * W + x].a > 100;
            }

            public void MirrorX()
            {
                var src = (Color32[])Px.Clone();
                for (int y = 0; y < Ht; y++)
                    for (int x = 0; x < W; x++) Px[y * W + x] = src[y * W + (W - 1 - x)];
            }

            public Texture2D ToTexture()
            {
                var t = new Texture2D(W, Ht, TextureFormat.RGBA32, false);
                t.filterMode = FilterMode.Point;
                t.wrapMode = TextureWrapMode.Clamp;
                t.SetPixels32(Px);
                t.Apply();
                return t;
            }
        }

        static Color32 H(string hex) { return Dex.Hex(hex); }
        static Color32 Mix(Color a, Color b, float t) { return Color.Lerp(a, b, t); }
        static Color32 Alpha(Color32 c, byte a) { return new Color32(c.r, c.g, c.b, a); }

        public static Texture2D Solid(Color c)
        {
            var t = new Texture2D(1, 1);
            t.SetPixel(0, 0, c);
            t.Apply();
            return t;
        }

        public static Sprite ToSprite(Texture2D tex, Vector2 pivot)
        {
            return Sprite.Create(tex, new Rect(0, 0, tex.width, tex.height), pivot, Tile);
        }

        // =============================== MAP ===============================
        // . grass  , meadow grass  ; forest grass  : highland grass  " lakeside reeds
        // T tree  P pine  ~ water  = path  S sand  B bridge  F flowers  C/X/Q Rest Center, H its door (heals)
        // r boulder  # cliff  f fence  R roof  W wall  D door  s sign
        public static bool IsTallGrass(char c) { return c == ',' || c == ';' || c == ':' || c == '"'; }

        // ---- per-map look (ground, grass, trees, water) ----
        class Theme
        {
            public Color32 Ground, TallBase, Blade, Tip, Water, Wave, PathC, PathDot, Floor, FloorLine, WallC;
            public string Tree = "round";   // round, pine, palm, dead, snowpine
            public bool SandGround, Lava, Reeds, Paved;
        }
        static Theme th;

        static Theme MakeTheme(string name)
        {
            var t = new Theme
            {
                Ground = H("#5AA83C"), TallBase = H("#3F8A2E"), Blade = H("#2C6B20"), Tip = H("#7CCF55"),
                Water = H("#3A7BD5"), Wave = H("#79B0F2"), PathC = H("#D9C38C"), PathDot = H("#B59A63"),
                Floor = H("#D8D2C4"), FloorLine = H("#BDB5A3"), WallC = H("#5D5A66")
            };
            switch (name)
            {
                case "forest": t.Ground = H("#4E8F3A"); t.TallBase = H("#2E5E2A"); t.Blade = H("#1E4420"); t.Tip = H("#5E9E4A"); t.Tree = "pine"; break;
                case "beach": t.SandGround = true; t.TallBase = H("#C9C27A"); t.Blade = H("#8F9A3A"); t.Tip = H("#E3E39A"); t.Tree = "palm"; t.Water = H("#2F9FD9"); t.Wave = H("#8AD7FF"); break;
                case "marsh": t.Ground = H("#5E8A55"); t.Reeds = true; t.Water = H("#3F6E6A"); t.Wave = H("#6E9E96"); t.Tree = "round"; break;
                case "volcanic": t.Ground = H("#6E5E55"); t.TallBase = H("#7A5E40"); t.Blade = H("#4E3A26"); t.Tip = H("#C99A5A"); t.Tree = "dead";
                    t.Lava = true; t.Water = H("#E8561C"); t.Wave = H("#FFC23D"); t.PathC = H("#9E8C7C"); t.PathDot = H("#7E6E60"); break;
                case "snow": t.Ground = H("#E8F0F5"); t.TallBase = H("#CFE3EA"); t.Blade = H("#8FB3C4"); t.Tip = H("#FFFFFF"); t.Tree = "snowpine";
                    t.Water = H("#8FC9E8"); t.Wave = H("#D8F0FF"); t.PathC = H("#C9D6DE"); t.PathDot = H("#AFC0CC"); break;
                case "mountain": t.Ground = H("#8FA84A"); t.TallBase = H("#7C9238"); t.Blade = H("#5D6E26"); t.Tip = H("#C9D27A"); t.Tree = "pine"; break;
                case "city": t.Ground = H("#6FAF52"); t.Paved = true; t.PathC = H("#B9B9B9"); t.PathDot = H("#9E9E9E"); break;
            }
            if (name == "lab") { t.Floor = H("#E8F1F5"); t.FloorLine = H("#CFDDE5"); t.WallC = H("#5F6B78"); }
            if (name.StartsWith("gym_"))
            {
                string ty = name.Substring(4);
                Color c = Dex.TypeColor((ElementType)System.Enum.Parse(typeof(ElementType), char.ToUpper(ty[0]) + ty.Substring(1)));
                t.Floor = Mix(c, Color.white, 0.6f); t.FloorLine = Mix(c, Color.white, 0.35f); t.WallC = Mix(c, Color.black, 0.55f);
            }
            return t;
        }

        public static Texture2D BuildMap(string[] rows, int frame, string theme)
        {
            th = MakeTheme(theme ?? "meadow");
            int h = rows.Length, w = rows[0].Length;
            var cv = new Canvas(w * Tile, h * Tile);
            for (int r = 0; r < h; r++)
                for (int col = 0; col < w; col++)
                {
                    var rng = new System.Random(col * 7919 + r * 104729 + 17);
                    DrawTile(cv, rows, col, r, col * Tile, (h - 1 - r) * Tile, rows[r][col], rng, frame);
                }
            return cv.ToTexture();
        }

        static char At(string[] rows, int col, int r)
        {
            if (r < 0 || r >= rows.Length || col < 0 || col >= rows[0].Length) return 'T';
            return rows[r][col];
        }

        static void Ground(Canvas cv, int ox, int oy, System.Random rng)
        {
            if (th.SandGround) Sand(cv, ox, oy, rng); else Grass(cv, ox, oy, rng, th.Ground);
        }

        static void DrawTile(Canvas cv, string[] rows, int col, int r, int ox, int oy, char ch, System.Random rng, int f)
        {
            switch (ch)
            {
                case '~': Water(cv, rows, col, r, ox, oy, f); break;
                case '=': Path(cv, ox, oy, rng); break;
                case 'S': Sand(cv, ox, oy, rng); break;
                case 'B': Water(cv, rows, col, r, ox, oy, f); Bridge(cv, ox, oy); break;
                case 'C': CenterRoof(cv, ox, oy, At(rows, col, r - 1) != 'C' && At(rows, col, r - 1) != 'X', false); break;
                case 'X': CenterRoof(cv, ox, oy, true, true); break;
                case 'Q': CenterWall(cv, ox, oy); break;
                case 'H': CenterWall(cv, ox, oy); CenterDoor(cv, ox, oy, f); break;
                case 'M': MartRoof(cv, ox, oy, At(rows, col, r - 1) != 'M', At(rows, col - 2, r) == 'M' && At(rows, col + 2, r) == 'M' && At(rows, col - 3, r) != 'M' && At(rows, col + 3, r) != 'M' && At(rows, col, r + 1) != 'M'); break;
                case 'N': MartWall(cv, ox, oy); break;
                case 'm': MartWall(cv, ox, oy); MartDoor(cv, ox, oy, f); break;
                case 'Y': GymRoof(cv, ox, oy, At(rows, col, r - 1) != 'Y', col, rows, r); break;
                case 'y': GymWall(cv, ox, oy); break;
                case 'G': GymWall(cv, ox, oy); GymDoor(cv, ox, oy); break;
                case 'L': LabRoof(cv, ox, oy, At(rows, col, r - 1) != 'L', At(rows, col - 2, r) == 'L' && At(rows, col + 2, r) == 'L' && At(rows, col - 3, r) != 'L' && At(rows, col + 3, r) != 'L' && At(rows, col, r + 1) != 'L'); break;
                case 'l': LabWall(cv, ox, oy); break;
                case 'J': LabWall(cv, ox, oy); MartDoor(cv, ox, oy, f); break;
                case 'b': InWall(cv, ox, oy); Bookshelf(cv, ox, oy, col); break;
                case 'z': InWall(cv, ox, oy); Machine(cv, ox, oy, f, col); break;
                case 'q': Floor(cv, ox, oy, col, r); StarterTable(cv, ox, oy, At(rows, col - 1, r) != 'q' ? 0 : At(rows, col + 1, r) != 'q' ? 2 : 1); break;
                case 'o': Floor(cv, ox, oy, col, r); break;
                case 'w': InWall(cv, ox, oy); break;
                case 'k': Floor(cv, ox, oy, col, r); Statue(cv, ox, oy); break;
                case 'E': Floor(cv, ox, oy, col, r); Mat(cv, ox, oy); break;
                case '#': Cliff(cv, ox, oy, rng); break;
                case 'R': Roof(cv, ox, oy, At(rows, col, r - 1) != 'R'); break;
                case 'W': Wall(cv, ox, oy, true); break;
                case 'D': Wall(cv, ox, oy, false); Door(cv, ox, oy); break;
                case 'P': ForestFloor(cv, ox, oy, rng); Pine(cv, ox, oy); break;
                case ';': ForestFloor(cv, ox, oy, rng); TallGrass(cv, ox, oy, rng, f, H("#2E5E2A"), H("#1E4420"), H("#5E9E4A")); break;
                case ':': Grass(cv, ox, oy, rng, H("#8FA84A")); TallGrass(cv, ox, oy, rng, f, H("#7C9238"), H("#5D6E26"), H("#C9D27A")); break;
                case '"': Reeds(cv, ox, oy, rng, f); break;
                case ',':
                    if (th.Reeds) Reeds(cv, ox, oy, rng, f);
                    else { Ground(cv, ox, oy, rng); TallGrass(cv, ox, oy, rng, f, th.TallBase, th.Blade, th.Tip); }
                    break;
                default:
                    bool sandy = At(rows, col, r - 1) == 'S' || At(rows, col, r + 1) == 'S';
                    if (ch == 'r' && sandy) Sand(cv, ox, oy, rng); else Ground(cv, ox, oy, rng);
                    if (ch == 'T') ThemeTree(cv, ox, oy);
                    else if (ch == 'F') Flowers(cv, ox, oy, rng, f);
                    else if (ch == 'r') Boulder(cv, ox, oy);
                    else if (ch == 'f') Fence(cv, ox, oy);
                    else if (ch == 's') Sign(cv, ox, oy);
                    break;
            }
        }

        static void ThemeTree(Canvas cv, int ox, int oy)
        {
            switch (th.Tree)
            {
                case "pine": Pine(cv, ox, oy); break;
                case "snowpine":
                    Pine(cv, ox, oy);
                    cv.Tri(ox + 4, oy + 12, ox + 12, oy + 12, ox + 8, oy + 16, H("#F5FAFF"));
                    cv.Rect(ox + 2, oy + 7, ox + 4, oy + 7, H("#F5FAFF")); cv.Rect(ox + 11, oy + 7, ox + 13, oy + 7, H("#F5FAFF")); break;
                case "palm":
                    cv.Line(ox + 8, oy, ox + 9, oy + 10, H("#8D6E43")); cv.Line(ox + 7, oy, ox + 8, oy + 10, H("#8D6E43"));
                    cv.Ellipse(ox + 4, oy + 12, 4, 1.6f, H("#2E8B3A")); cv.Ellipse(ox + 12, oy + 12, 4, 1.6f, H("#2E8B3A"));
                    cv.Ellipse(ox + 8, oy + 14, 3, 1.8f, H("#3FA34D")); cv.Ellipse(ox + 8, oy + 11, 1.5f, 1.5f, H("#6D4C2F")); break;
                case "dead":
                    cv.Rect(ox + 7, oy, ox + 8, oy + 11, H("#4E3B2E"));
                    cv.Line(ox + 8, oy + 7, ox + 12, oy + 12, H("#4E3B2E")); cv.Line(ox + 7, oy + 5, ox + 3, oy + 10, H("#4E3B2E"));
                    cv.Line(ox + 8, oy + 10, ox + 10, oy + 14, H("#4E3B2E")); break;
                default: Tree(cv, ox, oy); break;
            }
        }

        // ---- Mart: blue roof, orb sign, sliding door (opens the shop) ----
        static void MartRoof(Canvas cv, int ox, int oy, bool topRow, bool sign)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#2F6FD0"));
            for (int y = 3; y < 16; y += 4) cv.Rect(ox, oy + y, ox + 15, oy + y, H("#2559A8"));
            if (topRow) cv.Rect(ox, oy + 13, ox + 15, oy + 15, H("#5A97F0"));
            if (sign)
            {
                cv.Rect(ox + 1, oy + 2, ox + 14, oy + 11, H("#FFFFFF"));
                cv.Tri(ox + 8, oy + 3, ox + 3, oy + 7, ox + 13, oy + 7, H("#2F6FD0"));      // blue gem sign
                cv.Tri(ox + 3, oy + 7, ox + 13, oy + 7, ox + 8, oy + 11, H("#5A97F0"));
                cv.Rect(ox + 6, oy + 7, ox + 7, oy + 8, H("#FFFFFF"));
            }
        }

        static void MartWall(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#EEF3FA"));
            cv.Rect(ox, oy + 12, ox + 15, oy + 13, H("#2F6FD0"));
            cv.Rect(ox, oy, ox + 15, oy + 1, H("#C9B48A"));
            cv.Rect(ox + 3, oy + 4, ox + 12, oy + 9, H("#6B4423"));
            cv.Rect(ox + 4, oy + 5, ox + 11, oy + 8, H("#9ED4F5"));
        }

        static void MartDoor(Canvas cv, int ox, int oy, int f)
        {
            cv.Rect(ox + 2, oy, ox + 13, oy + 11, H("#5A6B78"));
            int open = f == 1 || f == 2 ? 1 : 0;
            cv.Rect(ox + 3, oy, ox + 7 - open, oy + 10, H("#BFE6FF"));
            cv.Rect(ox + 8 + open, oy, ox + 12, oy + 10, H("#BFE6FF"));
        }

        // ---- MonCub Lab: green roof with a beaker sign, white walls ----
        static void LabRoof(Canvas cv, int ox, int oy, bool topRow, bool sign)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#2E9E7A"));
            for (int y = 3; y < 16; y += 4) cv.Rect(ox, oy + y, ox + 15, oy + y, H("#23806A"));
            if (topRow) cv.Rect(ox, oy + 13, ox + 15, oy + 15, H("#4FC3A0"));
            if (sign)
            {
                cv.Rect(ox + 1, oy + 2, ox + 14, oy + 12, H("#FFFFFF"));
                cv.Rect(ox + 7, oy + 8, ox + 9, oy + 11, H("#90A4AE"));            // beaker neck
                cv.Tri(ox + 4, oy + 3, ox + 12, oy + 3, ox + 8, oy + 9, H("#90A4AE")); // beaker body
                cv.Tri(ox + 5, oy + 4, ox + 11, oy + 4, ox + 8, oy + 7, H("#66BB6A")); // green liquid
                cv.Set(ox + 10, oy + 11, H("#66BB6A")); cv.Set(ox + 11, oy + 12, H("#A5D6A7"));
            }
        }

        static void LabWall(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#F5F7F8"));
            cv.Rect(ox, oy + 12, ox + 15, oy + 13, H("#2E9E7A"));
            cv.Rect(ox, oy, ox + 15, oy + 1, H("#B0BEC5"));
            cv.Rect(ox + 2, oy + 4, ox + 13, oy + 9, H("#546E7A"));
            cv.Rect(ox + 3, oy + 5, ox + 12, oy + 8, H("#B2EBF2"));
        }

        static void Bookshelf(Canvas cv, int ox, int oy, int col)
        {
            cv.Rect(ox + 1, oy + 1, ox + 14, oy + 15, H("#6B4423"));
            Color32[] books = { H("#E53935"), H("#1E88E5"), H("#43A047"), H("#FDD835"), H("#8E24AA"), H("#FB8C00") };
            for (int shelf = 0; shelf < 3; shelf++)
            {
                int y = oy + 2 + shelf * 5;
                cv.Rect(ox + 2, y, ox + 13, y + 3, H("#3E2A18"));
                for (int x = 0; x < 6; x++) cv.Rect(ox + 2 + x * 2, y, ox + 3 + x * 2, y + 3 - ((x + col + shelf) % 2), books[(x + col + shelf) % books.Length]);
            }
        }

        static void Machine(Canvas cv, int ox, int oy, int f, int col)
        {
            cv.Rect(ox + 1, oy + 1, ox + 14, oy + 14, H("#B0BEC5"));
            cv.Rect(ox + 3, oy + 7, ox + 12, oy + 12, H("#263238"));
            Color32 screen = (f + col) % 2 == 0 ? H("#4DD0E1") : H("#80DEEA");
            cv.Rect(ox + 4, oy + 8, ox + 11, oy + 11, screen);
            cv.Set(ox + 4, oy + 3, H("#E53935")); cv.Set(ox + 7, oy + 3, (f % 2 == 0) ? H("#66BB6A") : H("#1B5E20")); cv.Set(ox + 10, oy + 3, H("#FDD835"));
        }

        // part 0/1/2 = left/middle/right of the table; each holds one starter's orb
        static void StarterTable(Canvas cv, int ox, int oy, int part)
        {
            cv.Rect(ox, oy + 4, ox + 15, oy + 12, H("#A0703C"));
            cv.Rect(ox, oy + 11, ox + 15, oy + 12, H("#7A5128"));
            if (part == 0) cv.Rect(ox + 1, oy + 1, ox + 2, oy + 4, H("#6B4423"));
            if (part == 2) cv.Rect(ox + 13, oy + 1, ox + 14, oy + 4, H("#6B4423"));
            Color32 c = part == 0 ? H("#F07A2A") : part == 1 ? H("#3D8BFF") : H("#4CAF50");
            cv.Ellipse(ox + 8, oy + 8, 3.5f, 3.5f, c);
            cv.Ellipse(ox + 7, oy + 9, 1.2f, 1, H("#FFFFFF"));
            cv.Rect(ox + 4, oy + 7, ox + 12, oy + 7, H("#D9DEE6"));
        }

        // ---- Gym: slate roof with a big emblem ----
        static void GymRoof(Canvas cv, int ox, int oy, bool topRow, int col, string[] rows, int r)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#6A5A8E"));
            for (int y = 3; y < 16; y += 4) cv.Rect(ox, oy + y, ox + 15, oy + y, H("#54467A"));
            if (topRow) cv.Rect(ox, oy + 13, ox + 15, oy + 15, H("#8D7DB8"));
            // emblem on the middle column, second row
            if (At(rows, col - 3, r) == 'Y' && At(rows, col + 3, r) == 'Y' && At(rows, col - 4, r) != 'Y' && At(rows, col + 4, r) != 'Y' && At(rows, col, r - 1) == 'Y' && At(rows, col, r - 2) != 'Y')
            {
                cv.Ellipse(ox + 8, oy + 8, 7, 7, H("#FFD54F"));
                cv.Ellipse(ox + 8, oy + 8, 5, 5, H("#E53935"));
                cv.Tri(ox + 8, oy + 13, ox + 4, oy + 5, ox + 12, oy + 5, H("#FFD54F"));
            }
        }

        static void GymWall(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#D9D4E6"));
            cv.Rect(ox, oy + 12, ox + 15, oy + 13, H("#6A5A8E"));
            cv.Rect(ox, oy, ox + 15, oy + 1, H("#A79FBD"));
            cv.Rect(ox + 6, oy + 4, ox + 9, oy + 9, H("#6A5A8E"));
        }

        static void GymDoor(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 3, oy, ox + 12, oy + 11, H("#3E3458"));
            cv.Rect(ox + 4, oy, ox + 11, oy + 10, H("#7E70A8"));
            cv.Rect(ox + 7, oy, ox + 8, oy + 10, H("#3E3458"));
        }

        // ---- indoor (gyms, League) ----
        static void Floor(Canvas cv, int ox, int oy, int col, int r)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, th.Floor);
            cv.Rect(ox, oy, ox + 15, oy, th.FloorLine);
            cv.Rect(ox, oy, ox, oy + 15, th.FloorLine);
            if ((col + r) % 2 == 0) cv.Rect(ox + 6, oy + 6, ox + 9, oy + 9, th.FloorLine);
        }

        static void InWall(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, th.WallC);
            cv.Rect(ox, oy + 14, ox + 15, oy + 15, Mix((Color)th.WallC, Color.white, 0.25f));
        }

        static void Statue(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 3, oy + 1, ox + 12, oy + 4, H("#8A8A8A"));
            cv.Ellipse(ox + 8, oy + 9, 4, 5, H("#B0B0B0"));
            cv.Ellipse(ox + 8, oy + 14, 3, 2, H("#B0B0B0"));
            cv.Set(ox + 7, oy + 10, H("#555555")); cv.Set(ox + 9, oy + 10, H("#555555"));
        }

        static void Mat(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 1, oy + 2, ox + 14, oy + 10, H("#B23434"));
            cv.Rect(ox + 3, oy + 4, ox + 12, oy + 8, H("#D64545"));
        }

        static void Grass(Canvas cv, int ox, int oy, System.Random rng, Color32 baseC)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, baseC);
            Color32 d = Mix((Color)baseC, Color.black, 0.15f), l = Mix((Color)baseC, Color.white, 0.15f);
            for (int i = 0; i < 12; i++) cv.Set(ox + rng.Next(16), oy + rng.Next(16), i % 2 == 0 ? d : l);
        }

        static void ForestFloor(Canvas cv, int ox, int oy, System.Random rng)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#3D6B35"));
            for (int i = 0; i < 10; i++) cv.Set(ox + rng.Next(16), oy + rng.Next(16), i % 2 == 0 ? H("#335C2C") : H("#4E7D3F"));
        }

        static readonly int[] Sway = { 0, 1, 0, -1 };

        static void TallGrass(Canvas cv, int ox, int oy, System.Random rng, int f, Color32 baseC, Color32 blade, Color32 tip)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, baseC);
            for (int row = 0; row < 2; row++)
            {
                int by = oy + 1 + row * 8;
                for (int x = row; x < 16; x += 2)
                {
                    int hgt = 4 + rng.Next(3);
                    int s = Sway[(f + x / 4 + row) % 4];
                    cv.Line(ox + x, by, ox + x + s, by + hgt, blade);
                    cv.Set(ox + x + s, by + hgt, tip);
                }
            }
        }

        static void Reeds(Canvas cv, int ox, int oy, System.Random rng, int f)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#4F8F5A"));
            for (int x = 1; x < 16; x += 3)
            {
                int hgt = 8 + rng.Next(6);
                int s = Sway[(f + x / 3) % 4];
                cv.Line(ox + x, oy, ox + x + s, oy + hgt, H("#2F6B3A"));
                if (x % 2 == 1) cv.Rect(ox + x + s, oy + hgt - 2, ox + x + s, oy + hgt, H("#7A4E2A"));
            }
        }

        static void Tree(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 6, oy, ox + 9, oy + 4, H("#6B4423"));
            cv.Ellipse(ox + 8, oy + 10, 8, 7, H("#1B4D1E"));
            cv.Ellipse(ox + 8, oy + 10, 7, 6, H("#2E7D32"));
            cv.Ellipse(ox + 6, oy + 12, 3, 2, H("#43A047"));
        }

        static void Pine(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 7, oy, ox + 8, oy + 3, H("#5D3A1A"));
            cv.Tri(ox, oy + 3, ox + 16, oy + 3, ox + 8, oy + 11, H("#14401C"));
            cv.Tri(ox + 1, oy + 7, ox + 15, oy + 7, ox + 8, oy + 15, H("#1D5626"));
            cv.Tri(ox + 3, oy + 10, ox + 13, oy + 10, ox + 8, oy + 16, H("#286B31"));
        }

        static void Water(Canvas cv, string[] rows, int col, int r, int ox, int oy, int f)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, th.Water);
            for (int band = 0; band < 2; band++)
            {
                int y = oy + 3 + band * 8, shift = band * 4 + f * 2;
                for (int x = 0; x < 16; x++)
                {
                    int k = (x + shift) % 8;
                    if (k < 4) cv.Set(ox + x, y + (k < 2 ? 0 : 1), th.Wave);
                }
            }
            Color32 foam = th.Lava ? H("#4A3A30") : H("#CFE6FF");
            char up = At(rows, col, r - 1), dn = At(rows, col, r + 1), lf = At(rows, col - 1, r), rt = At(rows, col + 1, r);
            if (up != '~' && up != 'B') cv.Rect(ox, oy + 15, ox + 15, oy + 15, foam);
            if (dn != '~' && dn != 'B') cv.Rect(ox, oy, ox + 15, oy, foam);
            if (lf != '~' && lf != 'B') cv.Rect(ox, oy, ox, oy + 15, foam);
            if (rt != '~' && rt != 'B') cv.Rect(ox + 15, oy, ox + 15, oy + 15, foam);
        }

        static void Path(Canvas cv, int ox, int oy, System.Random rng)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, th.PathC);
            if (th.Paved) { cv.Rect(ox, oy + 7, ox + 15, oy + 7, th.PathDot); cv.Rect(ox + 7, oy, ox + 7, oy + 7, th.PathDot); cv.Rect(ox + 15, oy + 8, ox + 15, oy + 15, th.PathDot); }
            else for (int i = 0; i < 6; i++) cv.Set(ox + rng.Next(16), oy + rng.Next(16), th.PathDot);
        }

        static void Sand(Canvas cv, int ox, int oy, System.Random rng)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#EBD9A3"));
            for (int i = 0; i < 8; i++) cv.Set(ox + rng.Next(16), oy + rng.Next(16), i % 2 == 0 ? H("#D6C084") : H("#F7EBC4"));
        }

        static void Bridge(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox, oy + 2, ox + 15, oy + 13, H("#A0703C"));
            for (int x = 3; x < 16; x += 4) cv.Rect(ox + x, oy + 2, ox + x, oy + 13, H("#7A5128"));
            cv.Rect(ox, oy + 13, ox + 15, oy + 14, H("#6B4423"));
            cv.Rect(ox, oy + 1, ox + 15, oy + 2, H("#6B4423"));
        }

        // ---- Rest Center (5 wide x 3 tall: C/X roof, Q wall, H door that heals) ----
        static void CenterRoof(Canvas cv, int ox, int oy, bool topRow, bool cross)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#D64545"));
            for (int y = 3; y < 16; y += 4) cv.Rect(ox, oy + y, ox + 15, oy + y, H("#B23434"));
            if (topRow) cv.Rect(ox, oy + 13, ox + 15, oy + 15, H("#EF6A6A"));
            if (cross)
            {
                cv.Ellipse(ox + 8, oy + 7, 7, 7, H("#FFFFFF"));
                cv.Rect(ox + 6, oy + 2, ox + 9, oy + 12, H("#D64545"));
                cv.Rect(ox + 3, oy + 5, ox + 12, oy + 8, H("#D64545"));
            }
        }

        static void CenterWall(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#F7F3EA"));
            cv.Rect(ox, oy + 12, ox + 15, oy + 13, H("#D64545"));        // red stripe under the roof
            cv.Rect(ox, oy, ox + 15, oy + 1, H("#C9B48A"));
            cv.Rect(ox + 3, oy + 4, ox + 12, oy + 9, H("#6B4423"));
            cv.Rect(ox + 4, oy + 5, ox + 11, oy + 8, H("#9ED4F5"));
            cv.Rect(ox + 7, oy + 5, ox + 8, oy + 8, H("#6B4423"));
        }

        static void CenterDoor(Canvas cv, int ox, int oy, int f)
        {
            cv.Rect(ox + 2, oy, ox + 13, oy + 11, H("#5A6B78"));
            int open = f == 1 || f == 2 ? 1 : 0;                           // glass doors breathe open a little
            cv.Rect(ox + 3, oy, ox + 7 - open, oy + 10, H("#BFE6FF"));
            cv.Rect(ox + 8 + open, oy, ox + 12, oy + 10, H("#BFE6FF"));
            cv.Rect(ox + 4, oy + 7, ox + 5, oy + 9, H("#FFFFFF"));
            cv.Rect(ox + 6, oy + 13, ox + 9, oy + 15, H("#FFFFFF"));
            cv.Rect(ox + 7, oy + 12, ox + 8, oy + 15, H("#D64545"));
            cv.Rect(ox + 6, oy + 13, ox + 9, oy + 14, H("#D64545"));
            cv.Rect(ox + 7, oy + 12, ox + 8, oy + 15, H("#D64545"));
        }

        static void Flowers(Canvas cv, int ox, int oy, System.Random rng, int f)
        {
            Color32[] petals = { H("#E53935"), H("#FFEB3B"), H("#FFFFFF"), H("#BA68C8") };
            for (int i = 0; i < 3; i++)
            {
                int x = ox + 2 + rng.Next(12), y = oy + 2 + rng.Next(11);
                var c = petals[rng.Next(petals.Length)];
                int s = Sway[(f + i) % 4];
                cv.Line(x, y - 2, x, y - 1, H("#2E7D32"));
                x += s;
                cv.Set(x - 1, y, c); cv.Set(x + 1, y, c); cv.Set(x, y - 1, c); cv.Set(x, y + 1, c);
                cv.Set(x, y, H("#FFC107"));
            }
        }

        static void Boulder(Canvas cv, int ox, int oy)
        {
            cv.Ellipse(ox + 8, oy + 6, 7, 6, H("#5E5E5E"));
            cv.Ellipse(ox + 8, oy + 7, 6, 5, H("#8D8D8D"));
            cv.Ellipse(ox + 6, oy + 9, 2.5f, 1.5f, H("#B5B5B5"));
            cv.Line(ox + 9, oy + 3, ox + 11, oy + 6, H("#5E5E5E"));
        }

        static void Cliff(Canvas cv, int ox, int oy, System.Random rng)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#8A7560"));
            for (int y = 2; y < 16; y += 5) cv.Rect(ox, oy + y, ox + 15, oy + y, H("#6E5A47"));
            for (int i = 0; i < 6; i++) cv.Set(ox + rng.Next(16), oy + rng.Next(16), H("#A38D76"));
        }

        static void Fence(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox, oy + 5, ox + 15, oy + 6, H("#C89B62"));
            cv.Rect(ox, oy + 10, ox + 15, oy + 11, H("#C89B62"));
            cv.Rect(ox + 2, oy + 2, ox + 4, oy + 13, H("#A87A44"));
            cv.Rect(ox + 11, oy + 2, ox + 13, oy + 13, H("#A87A44"));
        }

        static void Roof(Canvas cv, int ox, int oy, bool topRow)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#3F6FB5"));
            for (int y = 3; y < 16; y += 4) cv.Rect(ox, oy + y, ox + 15, oy + y, H("#2F5690"));
            if (topRow) cv.Rect(ox, oy + 13, ox + 15, oy + 15, H("#5A8AD0"));
        }

        static void Wall(Canvas cv, int ox, int oy, bool window)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#F0E4C8"));
            cv.Rect(ox, oy + 14, ox + 15, oy + 15, H("#C9B48A"));
            if (window)
            {
                cv.Rect(ox + 4, oy + 5, ox + 11, oy + 11, H("#6B4423"));
                cv.Rect(ox + 5, oy + 6, ox + 10, oy + 10, H("#8EC9F0"));
                cv.Rect(ox + 7, oy + 6, ox + 8, oy + 10, H("#6B4423"));
            }
        }

        static void Door(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 4, oy, ox + 11, oy + 11, H("#7A4A2A"));
            cv.Rect(ox + 5, oy, ox + 10, oy + 10, H("#9A6234"));
            cv.Set(ox + 9, oy + 5, H("#FFD54F"));
        }

        static void Sign(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 7, oy, ox + 8, oy + 7, H("#6B4423"));
            cv.Rect(ox + 2, oy + 6, ox + 13, oy + 13, H("#6B4423"));
            cv.Rect(ox + 3, oy + 7, ox + 12, oy + 12, H("#C89B62"));
            cv.Rect(ox + 5, oy + 10, ox + 10, oy + 10, H("#6B4423"));
            cv.Rect(ox + 5, oy + 8, ox + 9, oy + 8, H("#6B4423"));
        }

        // =============================== PEOPLE ===============================
        // facing: 0 down, 1 up, 2 side (flip for left). frame: 0 stand, 1 & 2 walking steps.
        public static Texture2D Person(int facing, int frame, Color cap, Color shirt, Color hair, bool hasCap)
        {
            var cv = new Canvas(16, 16);
            Color32 skin = H("#F2C79A"), pants = H("#2A3A6A");
            Color32 capC = cap, capD = Mix(cap, Color.black, 0.25f), shirtC = shirt, hairC = hair;

            int lA = frame == 1 ? 2 : 1, lB = frame == 2 ? 2 : 1;      // raised leg
            cv.Rect(5, lA, 6, 3, pants); cv.Rect(9, lB, 10, 3, pants);
            cv.Rect(4, 4, 11, 9, shirtC);
            int aA = frame == 1 ? 6 : 5, aB = frame == 2 ? 6 : 5;      // swinging arms
            cv.Rect(3, aA, 3, aA + 3, skin); cv.Rect(12, aB, 12, aB + 3, skin);
            cv.Rect(5, 10, 10, 13, skin);

            if (hasCap) cv.Rect(4, 13, 11, 15, capC);
            else { cv.Rect(4, 13, 11, 15, hairC); cv.Rect(4, 11, 4, 13, hairC); cv.Rect(11, 11, 11, 13, hairC); }

            if (facing == 0)
            {
                if (hasCap) cv.Rect(5, 12, 10, 12, capD);
                cv.Set(6, 11, H("#202020")); cv.Set(9, 11, H("#202020"));
            }
            else if (facing == 1)
            {
                cv.Rect(5, 10, 10, 12, hairC);
            }
            else
            {
                if (hasCap) cv.Rect(10, 13, 13, 13, capD);
                cv.Set(9, 11, H("#202020"));
                cv.Rect(4, 10, 5, 12, hairC);
            }

            cv.Outline(H("#1E1A1E"));
            for (int x = 4; x <= 11; x++)
                if (cv.Get(x, 0).a == 0) cv.Set(x, 0, new Color32(0, 0, 0, 70));
            return cv.ToTexture();
        }

        // =============================== EFFECTS ===============================
        public static Texture2D Exclaim()
        {
            var cv = new Canvas(10, 12);
            cv.Rect(1, 2, 8, 11, H("#FFFFFF"));
            cv.Tri(3, 2, 6, 2, 3, 0, H("#FFFFFF"));
            cv.Rect(4, 6, 5, 10, H("#E53935"));
            cv.Rect(4, 3, 5, 4, H("#E53935"));
            cv.Outline(H("#222222"));
            return cv.ToTexture();
        }

        public static Texture2D Leaf(Color c)
        {
            var cv = new Canvas(3, 3);
            cv.Set(1, 0, c); cv.Set(0, 1, c); cv.Set(1, 1, c); cv.Set(2, 2, c);
            return cv.ToTexture();
        }

        public static Texture2D Butterfly(Color c, int frame)
        {
            var cv = new Canvas(7, 5);
            cv.Rect(3, 0, 3, 4, H("#222222"));
            if (frame == 0) { cv.Rect(0, 1, 2, 4, c); cv.Rect(4, 1, 6, 4, c); }
            else { cv.Rect(1, 1, 2, 3, c); cv.Rect(4, 1, 5, 3, c); }
            return cv.ToTexture();
        }

        // Item lying on the ground: a little cloth pouch with a glint (not an orb).
        public static Texture2D ItemBall()
        {
            var cv = new Canvas(16, 16);
            cv.Ellipse(8, 5, 5, 4.5f, H("#B07A45"));
            cv.Ellipse(8, 5, 3.5f, 3, H("#C99560"));
            cv.Tri(5, 8, 11, 8, 8, 11, H("#B07A45"));
            cv.Rect(6, 8, 10, 9, H("#6B4423"));
            cv.Tri(8, 11, 5, 13, 7, 10, H("#C99560")); cv.Tri(8, 11, 11, 13, 9, 10, H("#C99560"));
            cv.Outline(H("#3E2A18"));
            cv.Set(12, 12, H("#FFFFFF")); cv.Set(13, 13, H("#FFF59D")); cv.Set(11, 13, H("#FFF59D")); cv.Set(12, 14, H("#FFF59D"));
            for (int x = 4; x <= 11; x++) if (cv.Get(x, 0).a == 0) cv.Set(x, 0, new Color32(0, 0, 0, 60));
            return cv.ToTexture();
        }

        public static Texture2D Surfboard()
        {
            var cv = new Canvas(16, 16);
            cv.Ellipse(8, 5, 7.5f, 3.2f, H("#FFB300"));
            cv.Ellipse(8, 5, 6, 2, H("#FFD54F"));
            cv.Rect(2, 5, 13, 5, H("#E65100"));
            cv.Outline(H("#3E2A18"));
            return cv.ToTexture();
        }

        public static Texture2D Bobber()
        {
            var cv = new Canvas(8, 8);
            cv.Ellipse(4, 3, 2.5f, 2.5f, H("#FFEB3B"));
            cv.Rect(2, 3, 6, 5, H("#E53935"));
            cv.Rect(4, 6, 4, 7, H("#333333"));
            cv.Outline(H("#222222"));
            return cv.ToTexture();
        }

        public static Texture2D Dot(Color c, int size)
        {
            var cv = new Canvas(size, size);
            cv.Rect(0, 0, size - 1, size - 1, c);
            return cv.ToTexture();
        }

        // A glassy orb with a silver ring around it, like a tiny planet. Colour = how well it catches.
        public static Texture2D Orb(Color main, Color light, string style)
        {
            var cv = new Canvas(16, 16);
            Color32 m = main, dark = Mix(main, Color.black, 0.35f), lt = light, ring = H("#D9DEE6"), ringD = H("#9AA3B0");
            // back half of the ring (behind the orb)
            for (int i = 0; i < 64; i++)
            {
                float t = i / 64f * Mathf.PI * 2f;
                if (Mathf.Sin(t) > 0) cv.Set(Mathf.RoundToInt(8 + Mathf.Cos(t) * 7.5f), Mathf.RoundToInt(7 + Mathf.Sin(t) * 2.2f), ringD);
            }
            cv.Ellipse(8, 8, 6.5f, 6.5f, dark);
            cv.Ellipse(7.3f, 8.7f, 5.4f, 5.4f, m);
            switch (style)
            {
                case "net":
                    for (int k = 3; k <= 13; k += 3) { for (int y = 0; y < 16; y++) cv.SetIf(k, y, lt, m); for (int x = 0; x < 16; x++) cv.SetIf(x, k, lt, m); }
                    break;
                case "stars": cv.Set(9, 10, lt); cv.Set(6, 6, lt); cv.Set(10, 6, H("#FFFFFF")); cv.Set(5, 9, lt); break;
                case "ticks": cv.Set(8, 13, lt); cv.Set(8, 3, lt); cv.Set(3, 8, lt); cv.Set(13, 8, lt); cv.Line(8, 8, 8, 11, lt); cv.Line(8, 8, 10, 8, lt); break;
                case "streak": cv.Line(3, 6, 7, 6, lt); cv.Line(4, 9, 9, 9, lt); break;
                case "leaf": cv.Ellipse(9, 7, 2.5f, 1.5f, lt); cv.Line(7, 6, 11, 8, Mix(light, Color.black, 0.3f)); break;
                case "ring2": cv.Ring(8, 8, 3, 3, lt); break;
                case "cross": cv.Rect(7, 5, 8, 10, H("#FFFFFF")); cv.Rect(5, 7, 10, 8, H("#FFFFFF")); break;
            }
            cv.Ellipse(5.5f, 10.5f, 1.8f, 1.3f, lt);
            cv.Set(5, 11, H("#FFFFFF"));
            // front half of the ring
            for (int i = 0; i < 64; i++)
            {
                float t = i / 64f * Mathf.PI * 2f;
                if (Mathf.Sin(t) <= 0) cv.Set(Mathf.RoundToInt(8 + Mathf.Cos(t) * 7.5f), Mathf.RoundToInt(7 + Mathf.Sin(t) * 2.2f), ring);
            }
            cv.Outline(H("#1E1A24"));
            if (style == "sparkle")
            {
                cv.Set(14, 14, H("#FFFFFF")); cv.Set(13, 15, H("#FFF59D")); cv.Set(15, 13, H("#FFF59D"));
                cv.Set(1, 2, H("#FFFFFF")); cv.Set(2, 1, H("#FFF59D"));
            }
            return cv.ToTexture();
        }

        public static Texture2D Orb() { return Orb(Dex.Hex("#3D8BFF"), Dex.Hex("#BFE0FF"), ""); }

        // =============================== MONCUBS ===============================
        public static Texture2D Creature(SpeciesData s, bool back)
        {
            var cv = new Canvas(48, 48);
            if (!string.IsNullOrEmpty(s.Feature)) LegacyCreature(cv, s, back);
            else PartsCreature(cv, s, back);
            cv.Outline(H("#1E181E"));
            if (back) cv.MirrorX();
            return cv.ToTexture();
        }

        // ---------- the original 8 keep their hand-made look ----------
        static void LegacyCreature(Canvas cv, SpeciesData s, bool back)
        {
            Color main = s.Main, acc = s.Accent;
            Color32 mainC = main, accC = acc;
            Color32 dark = Mix(main, Color.black, 0.35f), light = Mix(main, Color.white, 0.45f);
            Color32 white = H("#FFFFFF"), black = H("#1A1A1A");
            string f = s.Feature;

            if (f == "flame")
            {
                cv.Ellipse(39, 22, 5, 8, H("#E53935"));
                cv.Tri(new Vector2(35, 26), new Vector2(43, 26), new Vector2(41, 37), H("#E53935"));
                cv.Ellipse(39, 21, 3, 5, accC);
                cv.Tri(new Vector2(13, 24), new Vector2(20, 29), new Vector2(13, 35), mainC);
                cv.Tri(new Vector2(35, 24), new Vector2(28, 29), new Vector2(35, 35), mainC);
            }
            else if (f == "ears")
            {
                cv.Ellipse(18, 36, 3, 9, mainC); cv.Ellipse(30, 36, 3, 9, mainC);
                cv.Ellipse(18, 37, 1.5f, 6, accC); cv.Ellipse(30, 37, 1.5f, 6, accC);
                cv.Ellipse(38, 12, 4, 4, light);
            }
            else if (f == "fin")
            {
                cv.Tri(new Vector2(11, 18), new Vector2(2, 27), new Vector2(2, 9), accC);
                cv.Tri(new Vector2(18, 27), new Vector2(30, 27), new Vector2(26, 40), accC);
            }
            else if (f == "antenna")
            {
                cv.Line(20, 28, 15, 38, dark); cv.Line(28, 28, 33, 38, dark);
                cv.Ellipse(15, 38, 2, 2, accC); cv.Ellipse(33, 38, 2, 2, accC);
            }

            bool snail = f == "shell";
            float bx = 24, by = snail ? 12 : 18, rx = snail ? 17 : 14, ry = snail ? 8 : 12;
            cv.Ellipse(bx, by, rx, ry, mainC);
            cv.Ellipse(16, 5, 4, 2.5f, dark); cv.Ellipse(32, 5, 4, 2.5f, dark);

            if (f == "drop")
            {
                cv.Tri(new Vector2(14, 24), new Vector2(34, 24), new Vector2(24, 42), mainC);
                cv.Ellipse(19, 31, 1.5f, 3, white);
            }
            else if (f == "leaf")
            {
                cv.Line(24, 29, 24, 35, H("#2E7D32"));
                cv.Ellipse(29, 37, 6, 3, accC); cv.Ellipse(19, 35, 4, 2, accC);
                cv.Line(24, 36, 33, 38, H("#2E7D32"));
            }
            else if (f == "rock")
            {
                cv.Tri(new Vector2(18, 28), new Vector2(31, 28), new Vector2(25, 36), accC);
                cv.Line(13, 14, 17, 20, dark); cv.Line(31, 24, 35, 18, dark);
                cv.Ellipse(33, 11, 2, 1.5f, accC);
            }
            else if (f == "antenna")
            {
                cv.Ellipse(15, 15, 2, 2, black); cv.Ellipse(33, 15, 2, 2, black); cv.Ellipse(24, 9, 2, 1.5f, black);
            }
            else if (f == "fin")
            {
                cv.Tri(new Vector2(26, 13), new Vector2(35, 9), new Vector2(33, 16), accC);
            }
            else if (snail)
            {
                cv.Ellipse(31, 22, 11, 11, accC);
                cv.Ellipse(31, 22, 7, 7, Mix(acc, Color.black, 0.3f));
                cv.Ellipse(31, 22, 5, 5, accC);
                cv.Ellipse(32, 22, 2, 2, Mix(acc, Color.black, 0.3f));
                cv.Ellipse(11, 16, 7, 7, mainC);
            }

            if (!back)
            {
                if (snail)
                {
                    cv.Line(9, 21, 8, 29, dark); cv.Line(14, 21, 15, 29, dark);
                    Eye(cv, 8, 30, "normal"); Eye(cv, 15, 30, "normal");
                    cv.Set(10, 13, dark); cv.Set(11, 12, dark); cv.Set(12, 13, dark);
                }
                else
                {
                    cv.Ellipse(24, 12, 8, 5, light);
                    Eye(cv, 18, 22, "normal"); Eye(cv, 30, 22, "normal");
                    Smile(cv, 24, 15, dark);
                }
            }
            else if (!snail)
            {
                cv.Ellipse(24, 24, 6, 2, Mix(main, Color.black, 0.15f));
            }
            cv.Ellipse(snail ? 14 : 19, snail ? 19 : 26, 3, 1.5f, light);
        }

        // ---------- part-based MonCubs ----------
        struct Plan
        {
            public float bcx, bcy, brx, bry;   // body
            public float hx, hy, hr;           // head center + radius
            public bool headSeparate;
            public float eyeL, eyeR, eyeY, mouthX, mouthY, top;
            public float tx, ty;               // tail anchor
            public float wlx, wrx, wy;         // wing anchors
        }

        static Plan MakePlan(string body)
        {
            var p = new Plan();
            switch (body)
            {
                case "tall":
                    p.bcx = 24; p.bcy = 15; p.brx = 10; p.bry = 12; p.headSeparate = true; p.hx = 24; p.hy = 30; p.hr = 9;
                    p.eyeL = 20; p.eyeR = 28; p.eyeY = 31; p.mouthX = 24; p.mouthY = 26; p.top = 38;
                    p.tx = 32; p.ty = 9; p.wlx = 14; p.wrx = 34; p.wy = 20; break;
                case "wide":
                    p.bcx = 24; p.bcy = 13; p.brx = 18; p.bry = 9; p.hx = 24; p.hy = 13; p.hr = 9;
                    p.eyeL = 16; p.eyeR = 32; p.eyeY = 16; p.mouthX = 24; p.mouthY = 10; p.top = 21;
                    p.tx = 41; p.ty = 10; p.wlx = 9; p.wrx = 39; p.wy = 17; break;
                case "pear":
                    p.bcx = 24; p.bcy = 12; p.brx = 14; p.bry = 10; p.headSeparate = true; p.hx = 24; p.hy = 26; p.hr = 9;
                    p.eyeL = 20; p.eyeR = 28; p.eyeY = 27; p.mouthX = 24; p.mouthY = 22; p.top = 34;
                    p.tx = 37; p.ty = 9; p.wlx = 12; p.wrx = 36; p.wy = 16; break;
                case "quad":
                    p.bcx = 28; p.bcy = 15; p.brx = 14; p.bry = 7; p.headSeparate = true; p.hx = 13; p.hy = 23; p.hr = 8;
                    p.eyeL = 10; p.eyeR = 16; p.eyeY = 24; p.mouthX = 12; p.mouthY = 19; p.top = 30;
                    p.tx = 40; p.ty = 17; p.wlx = 24; p.wrx = 33; p.wy = 20; break;
                case "bird":
                    p.bcx = 24; p.bcy = 15; p.brx = 12; p.bry = 10; p.headSeparate = true; p.hx = 24; p.hy = 27; p.hr = 8;
                    p.eyeL = 21; p.eyeR = 27; p.eyeY = 28; p.mouthX = 24; p.mouthY = 24; p.top = 34;
                    p.tx = 34; p.ty = 8; p.wlx = 11; p.wrx = 37; p.wy = 17; break;
                case "serpent":
                    p.bcx = 22; p.bcy = 13; p.brx = 7; p.bry = 6; p.headSeparate = true; p.hx = 33; p.hy = 28; p.hr = 8;
                    p.eyeL = 30; p.eyeR = 37; p.eyeY = 29; p.mouthX = 34; p.mouthY = 24; p.top = 35;
                    p.tx = 6; p.ty = 6; p.wlx = 22; p.wrx = 40; p.wy = 22; break;
                case "blob":
                    p.bcx = 24; p.bcy = 13; p.brx = 17; p.bry = 11; p.hx = 24; p.hy = 15; p.hr = 11;
                    p.eyeL = 18; p.eyeR = 30; p.eyeY = 18; p.mouthX = 24; p.mouthY = 12; p.top = 29;
                    p.tx = 40; p.ty = 9; p.wlx = 8; p.wrx = 40; p.wy = 18; break;
                default: // round
                    p.bcx = 24; p.bcy = 17; p.brx = 14; p.bry = 12; p.hx = 24; p.hy = 18; p.hr = 12;
                    p.eyeL = 18; p.eyeR = 30; p.eyeY = 21; p.mouthX = 24; p.mouthY = 14; p.top = 29;
                    p.tx = 37; p.ty = 13; p.wlx = 10; p.wrx = 38; p.wy = 21; break;
            }
            return p;
        }

        static bool Has(SpeciesData s, string part)
        {
            foreach (var x in s.Parts) if (x == part) return true;
            return false;
        }

        static void PartsCreature(Canvas cv, SpeciesData s, bool back)
        {
            var p = MakePlan(s.Body);
            Color main = s.Main, acc = s.Accent;
            Color32 mainC = main, accC = acc;
            Color32 dark = Mix(main, Color.black, 0.35f), light = Mix(main, Color.white, 0.45f);
            Color32 bone = H("#F2E8C9");

            // ---- behind the body ----
            foreach (var part in s.Parts) BackPart(cv, part, p, mainC, accC, dark, light, bone);
            if (s.Body == "bird" && !Has(s, "wings_feather") && !Has(s, "wings_bat")) BackPart(cv, "wings_feather", p, mainC, accC, dark, light, bone);

            // ---- legs / feet ----
            if (s.Body == "quad")
            {
                foreach (float lx in new[] { 18f, 23f, 33f, 38f }) cv.Rect((int)lx - 1, 2, (int)lx + 1, 10, dark);
            }
            else if (s.Body == "bird")
            {
                cv.Line(21, 2, 21, 7, H("#E08A2E")); cv.Line(27, 2, 27, 7, H("#E08A2E"));
                cv.Rect(19, 2, 23, 2, H("#E08A2E")); cv.Rect(25, 2, 29, 2, H("#E08A2E"));
            }
            else if (s.Body != "serpent")
            {
                float fy = p.bcy - p.bry + 1;
                cv.Ellipse(p.bcx - 8, fy, 4, 2.5f, dark); cv.Ellipse(p.bcx + 8, fy, 4, 2.5f, dark);
            }

            // ---- body + head ----
            if (s.Body == "serpent")
            {
                cv.Ellipse(8, 6, 5, 4, mainC); cv.Ellipse(14, 9, 6, 5, mainC); cv.Ellipse(22, 13, 7, 6, mainC);
                cv.Ellipse(28, 18, 7, 6, mainC); cv.Ellipse(31, 22, 6, 6, mainC);
            }
            else cv.Ellipse(p.bcx, p.bcy, p.brx, p.bry, mainC);
            if (s.Body == "blob") { cv.Ellipse(16, 20, 7, 6, mainC); cv.Ellipse(31, 21, 8, 7, mainC); }
            if (p.headSeparate) cv.Ellipse(p.hx, p.hy, p.hr, p.hr * 0.9f, mainC);

            // ---- pattern (only over body colour) ----
            if (!back)
            {
                switch (s.Pattern)
                {
                    case "belly": cv.EllipseIf(p.bcx, p.bcy - p.bry * 0.35f, p.brx * 0.55f, p.bry * 0.45f, light, mainC); break;
                    case "spots":
                        cv.EllipseIf(p.bcx - p.brx * 0.5f, p.bcy, 2.5f, 2, accC, mainC);
                        cv.EllipseIf(p.bcx + p.brx * 0.45f, p.bcy + 2, 2, 2, accC, mainC);
                        cv.EllipseIf(p.bcx, p.bcy - p.bry * 0.5f, 2, 1.5f, accC, mainC); break;
                    case "stripes":
                        for (int i = -1; i <= 1; i++)
                            for (int y = 0; y < 48; y++) cv.SetIf((int)(p.bcx + i * p.brx * 0.45f), y, dark, mainC); break;
                    case "mask_band":
                        for (int x = 0; x < 48; x++)
                            for (int y = (int)p.eyeY - 2; y <= (int)p.eyeY + 2; y++) cv.SetIf(x, y, dark, mainC); break;
                }
            }
            else
            {
                if (s.Pattern == "stripes")
                    for (int i = -1; i <= 1; i++)
                        for (int y = 0; y < 48; y++) cv.SetIf((int)(p.bcx + i * p.brx * 0.45f), y, dark, mainC);
                else cv.EllipseIf(p.hx, p.hy + 2, p.hr * 0.5f, 2, Mix(main, Color.black, 0.15f), mainC);
            }

            // ---- on top of the body ----
            foreach (var part in s.Parts) FrontPart(cv, part, p, mainC, accC, dark, light, bone, back);

            // ---- face ----
            if (!back)
            {
                Eye(cv, (int)p.eyeL, (int)p.eyeY, s.Eyes);
                Eye(cv, (int)p.eyeR, (int)p.eyeY, s.Eyes);
                if (!Has(s, "beak")) Smile(cv, (int)p.mouthX, (int)p.mouthY, dark);
            }
            cv.Ellipse(p.hx - p.hr * 0.45f, p.hy + p.hr * 0.55f, 2.5f, 1.2f, light);
        }

        static void BackPart(Canvas cv, string part, Plan p, Color32 main, Color32 acc, Color32 dark, Color32 light, Color32 bone)
        {
            float tx = p.tx, ty = p.ty, hx = p.hx, top = p.top;
            switch (part)
            {
                case "flame_tail":
                    cv.Ellipse(tx + 3, ty + 5, 4, 7, H("#E53935"));
                    cv.Tri(tx - 1, ty + 9, tx + 7, ty + 9, tx + 5, ty + 18, H("#E53935"));
                    cv.Ellipse(tx + 3, ty + 4, 2.5f, 4.5f, H("#FFD34D")); break;
                case "leaf_tail":
                    cv.Line((int)tx, (int)ty, (int)tx + 5, (int)ty + 6, H("#2E7D32"));
                    cv.Ellipse(tx + 7, ty + 9, 4, 6, acc); cv.Line((int)tx + 7, (int)ty + 4, (int)tx + 7, (int)ty + 14, H("#2E7D32")); break;
                case "fluffy_tail":
                    cv.Ellipse(tx + 3, ty + 3, 5, 5, light); cv.Ellipse(tx + 6, ty + 6, 3, 3, light); break;
                case "fish_tail":
                    cv.Tri(tx, ty + 2, tx + 9, ty + 10, tx + 9, ty - 5, acc); break;
                case "zig_tail":
                    for (int d = 0; d < 2; d++)
                    {
                        cv.Line((int)tx + d, (int)ty, (int)tx + 4 + d, (int)ty + 5, acc);
                        cv.Line((int)tx + 4 + d, (int)ty + 5, (int)tx + 1 + d, (int)ty + 8, acc);
                        cv.Line((int)tx + 1 + d, (int)ty + 8, (int)tx + 6 + d, (int)ty + 14, acc);
                    }
                    break;
                case "wisp_tail":
                    cv.Ellipse(tx, ty - 1, 5, 4, light); cv.Ellipse(tx + 5, ty - 4, 3.5f, 3, light); cv.Ellipse(tx + 8, ty - 6, 2, 2, light); break;
                case "tail_curl":
                    cv.Ellipse(tx + 5, ty + 5, 5, 5, main); cv.Ellipse(tx + 5, ty + 5, 2.5f, 2.5f, light); break;
                case "tail_feathers":
                    cv.Tri(tx, ty, tx + 10, ty + 2, tx + 8, ty - 4, acc);
                    cv.Tri(tx, ty, tx + 10, ty + 7, tx + 11, ty + 2, acc);
                    cv.Tri(tx, ty, tx + 6, ty + 10, tx + 9, ty + 7, acc); break;
                case "wings_feather":
                    foreach (var w in new[] { -1f, 1f })
                    {
                        float wx = w < 0 ? p.wlx : p.wrx;
                        cv.Ellipse(wx + w * 2, p.wy + 3, 5, 9, acc);
                        cv.Line((int)(wx + w * 2), (int)p.wy - 4, (int)(wx + w * 2), (int)p.wy + 9, Mix((Color)acc, Color.black, 0.25f));
                    }
                    break;
                case "wings_bat":
                    foreach (var w in new[] { -1f, 1f })
                    {
                        float wx = w < 0 ? p.wlx : p.wrx;
                        cv.Tri(wx, p.wy - 4, wx + w * 13, p.wy + 11, wx + w * 4, p.wy + 8, dark);
                        cv.Tri(wx, p.wy - 4, wx + w * 13, p.wy + 11, wx + w * 12, p.wy - 2, dark);
                    }
                    break;
                case "wings_insect":
                    foreach (var w in new[] { -1f, 1f })
                    {
                        float wx = w < 0 ? p.wlx : p.wrx;
                        cv.Ellipse(wx + w * 4, p.wy + 7, 4, 8, Alpha(H("#E3F6FF"), 200));
                        cv.Ellipse(wx + w * 5, p.wy - 1, 3, 5, Alpha(H("#E3F6FF"), 200));
                    }
                    break;
                case "wings_fairy":
                    foreach (var w in new[] { -1f, 1f })
                    {
                        float wx = w < 0 ? p.wlx : p.wrx;
                        cv.Ellipse(wx + w * 5, p.wy + 6, 5, 7, Alpha(acc, 220));
                        cv.Ellipse(wx + w * 4, p.wy - 2, 3, 3.5f, Alpha(acc, 220));
                    }
                    break;
                case "ears_long":
                    cv.Ellipse(hx - 5, top + 5, 3, 8, main); cv.Ellipse(hx + 5, top + 5, 3, 8, main);
                    cv.Ellipse(hx - 5, top + 6, 1.5f, 5, acc); cv.Ellipse(hx + 5, top + 6, 1.5f, 5, acc); break;
                case "ears_pointy":
                    cv.Tri(hx - 9, top - 5, hx - 2, top - 3, hx - 7, top + 6, main);
                    cv.Tri(hx + 9, top - 5, hx + 2, top - 3, hx + 7, top + 6, main);
                    cv.Tri(hx - 7, top - 3, hx - 4, top - 3, hx - 6.5f, top + 3, acc);
                    cv.Tri(hx + 7, top - 3, hx + 4, top - 3, hx + 6.5f, top + 3, acc); break;
                case "ears_round":
                    cv.Ellipse(hx - 7, top - 1, 4, 4, main); cv.Ellipse(hx + 7, top - 1, 4, 4, main);
                    cv.Ellipse(hx - 7, top - 1, 2, 2, acc); cv.Ellipse(hx + 7, top - 1, 2, 2, acc); break;
                case "horns_small":
                    cv.Tri(hx - 6, top - 2, hx - 2, top - 2, hx - 5, top + 4, bone);
                    cv.Tri(hx + 6, top - 2, hx + 2, top - 2, hx + 5, top + 4, bone); break;
                case "horns_big":
                    cv.Tri(hx - 6, top - 3, hx - 1, top - 3, hx - 10, top + 9, bone);
                    cv.Tri(hx + 6, top - 3, hx + 1, top - 3, hx + 10, top + 9, bone); break;
                case "antenna":
                    cv.Line((int)hx - 3, (int)top - 2, (int)hx - 7, (int)top + 8, dark);
                    cv.Line((int)hx + 3, (int)top - 2, (int)hx + 7, (int)top + 8, dark);
                    cv.Ellipse(hx - 7, top + 8, 2, 2, acc); cv.Ellipse(hx + 7, top + 8, 2, 2, acc); break;
                case "spikes":
                    for (int i = 0; i < 5; i++)
                    {
                        float a = Mathf.Lerp(40f, 140f, i / 4f) * Mathf.Deg2Rad;
                        float sx = p.bcx + Mathf.Cos(a) * p.brx, sy = p.bcy + Mathf.Sin(a) * p.bry;
                        float ox = Mathf.Cos(a) * 6, oy = Mathf.Sin(a) * 6;
                        cv.Tri(sx - 2.5f, sy - 1, sx + 2.5f, sy - 1, sx + ox, sy + oy, acc);
                    }
                    break;
                case "fin_back":
                    cv.Tri(p.bcx - 6, p.bcy + p.bry - 3, p.bcx + 6, p.bcy + p.bry - 3, p.bcx + 3, p.bcy + p.bry + 9, acc); break;
                case "crest":
                    cv.Tri(hx - 3, top - 3, hx + 1, top - 3, hx - 4, top + 6, acc);
                    cv.Tri(hx - 1, top - 3, hx + 3, top - 3, hx + 1, top + 8, acc);
                    cv.Tri(hx + 1, top - 3, hx + 5, top - 3, hx + 5, top + 5, acc); break;
                case "halo_ring":
                    cv.Ring(hx, top + 5, 7, 2, H("#FFE082")); cv.Ring(hx, top + 5, 6, 1.5f, H("#FFE082")); break;
                case "plates":
                    cv.Tri(p.bcx - 4, p.bcy + p.bry - 2, p.bcx + 2, p.bcy + p.bry - 2, p.bcx - 1, p.bcy + p.bry + 5, H("#B0BEC5"));
                    cv.Tri(p.bcx + 4, p.bcy + p.bry - 3, p.bcx + 10, p.bcy + p.bry - 3, p.bcx + 7, p.bcy + p.bry + 4, H("#B0BEC5")); break;
            }
        }

        static void FrontPart(Canvas cv, string part, Plan p, Color32 main, Color32 acc, Color32 dark, Color32 light, Color32 bone, bool back)
        {
            float hx = p.hx, top = p.top;
            switch (part)
            {
                case "drop_top": cv.Tri(hx - 8, top - 6, hx + 8, top - 6, hx, top + 11, main); break;
                case "leaf_top":
                    cv.Line((int)hx, (int)top - 2, (int)hx, (int)top + 4, H("#2E7D32"));
                    cv.Ellipse(hx + 5, top + 5, 5, 2.5f, acc); cv.Ellipse(hx - 4, top + 3, 3.5f, 2, acc); break;
                case "flower_top":
                    for (int i = 0; i < 5; i++)
                    {
                        float a = i / 5f * Mathf.PI * 2f;
                        cv.Ellipse(hx + Mathf.Cos(a) * 3.5f, top + 3 + Mathf.Sin(a) * 3.5f, 2.5f, 2.5f, acc);
                    }
                    cv.Ellipse(hx, top + 3, 2, 2, H("#FFD54F")); break;
                case "crystal_top":
                    cv.Tri(hx - 5, top - 2, hx - 1, top - 2, hx - 4, top + 7, H("#BDEFFF"));
                    cv.Tri(hx - 2, top - 2, hx + 2, top - 2, hx, top + 10, H("#DDF7FF"));
                    cv.Tri(hx + 1, top - 2, hx + 5, top - 2, hx + 4, top + 7, H("#BDEFFF")); break;
                case "rock_top": cv.Tri(hx - 6, top - 2, hx + 7, top - 2, hx + 1, top + 7, acc); break;
                case "gear_top":
                    cv.Ellipse(hx, top + 2, 4.5f, 4.5f, H("#9EA7B3"));
                    for (int i = 0; i < 6; i++)
                    {
                        float a = i / 6f * Mathf.PI * 2f;
                        int gx = Mathf.RoundToInt(hx + Mathf.Cos(a) * 5.5f), gy = Mathf.RoundToInt(top + 2 + Mathf.Sin(a) * 5.5f);
                        cv.Rect(gx - 1, gy - 1, gx, gy, H("#9EA7B3"));
                    }
                    cv.Ellipse(hx, top + 2, 1.5f, 1.5f, H("#5F6873")); break;
                case "shell":
                    cv.Ellipse(p.bcx + p.brx * 0.35f, p.bcy + 2, p.brx * 0.6f, p.bry * 0.8f, acc);
                    cv.Ring(p.bcx + p.brx * 0.35f, p.bcy + 2, p.brx * 0.35f, p.bry * 0.45f, Mix((Color)acc, Color.black, 0.3f)); break;
                case "vines":
                    for (int x = (int)(p.bcx - p.brx); x <= (int)(p.bcx + p.brx); x++)
                        cv.SetIf(x, (int)(p.bcy + Mathf.Sin(x * 0.6f) * 2), H("#2E7D32"), main);
                    break;
                case "plates":
                    for (int y = (int)(p.bcy - p.bry * 0.6f); y <= (int)(p.bcy + p.bry * 0.2f); y += 4)
                        for (int x = 0; x < 48; x++) cv.SetIf(x, y, light, main);
                    break;
                case "spots_toxic":
                    cv.EllipseIf(p.bcx - 5, p.bcy + 1, 2.5f, 2, acc, main);
                    cv.EllipseIf(p.bcx + 6, p.bcy - 2, 2, 2, acc, main);
                    cv.EllipseIf(p.bcx + 1, p.bcy + 5, 1.5f, 1.5f, acc, main); break;
            }
            if (back) return;
            switch (part)
            {
                case "gem_forehead":
                    cv.Tri(hx - 2, p.eyeY + 5, hx + 2, p.eyeY + 5, hx, p.eyeY + 9, acc);
                    cv.Tri(hx - 2, p.eyeY + 5, hx + 2, p.eyeY + 5, hx, p.eyeY + 2, acc); break;
                case "headband":
                    for (int x = 0; x < 48; x++) { cv.SetIf(x, (int)p.eyeY + 4, H("#D32F2F"), main); cv.SetIf(x, (int)p.eyeY + 5, H("#D32F2F"), main); }
                    cv.Line((int)(hx + p.hr - 1), (int)p.eyeY + 4, (int)(hx + p.hr + 4), (int)p.eyeY + 1, H("#D32F2F")); break;
                case "mask":
                    for (int x = 0; x < 48; x++)
                        for (int y = (int)p.eyeY - 3; y <= (int)p.eyeY + 2; y++) cv.SetIf(x, y, dark, main);
                    break;
                case "whiskers":
                    cv.Line((int)p.mouthX - 4, (int)p.mouthY + 2, (int)p.mouthX - 10, (int)p.mouthY + 3, dark);
                    cv.Line((int)p.mouthX - 4, (int)p.mouthY + 1, (int)p.mouthX - 10, (int)p.mouthY, dark);
                    cv.Line((int)p.mouthX + 4, (int)p.mouthY + 2, (int)p.mouthX + 10, (int)p.mouthY + 3, dark);
                    cv.Line((int)p.mouthX + 4, (int)p.mouthY + 1, (int)p.mouthX + 10, (int)p.mouthY, dark); break;
                case "beak":
                    cv.Tri(p.mouthX - 3, p.mouthY + 2, p.mouthX + 3, p.mouthY + 2, p.mouthX, p.mouthY - 3, H("#FFA726")); break;
                case "mandibles":
                    cv.Line((int)p.mouthX - 3, (int)p.mouthY, (int)p.mouthX - 1, (int)p.mouthY - 3, bone);
                    cv.Line((int)p.mouthX + 3, (int)p.mouthY, (int)p.mouthX + 1, (int)p.mouthY - 3, bone); break;
                case "fists":
                    cv.Ellipse(p.bcx - p.brx - 1, p.bcy, 4, 4, light); cv.Ellipse(p.bcx + p.brx + 1, p.bcy, 4, 4, light); break;
                case "claws":
                    {
                        float fy = Mathf.Max(1, p.bcy - p.bry);
                        for (int i = -1; i <= 1; i++)
                        {
                            cv.Set((int)(p.bcx - 8 + i * 2), (int)fy - 1, bone);
                            cv.Set((int)(p.bcx + 8 + i * 2), (int)fy - 1, bone);
                        }
                    }
                    break;
                case "brow":
                    cv.Line((int)p.eyeL - 3, (int)p.eyeY + 6, (int)p.eyeL + 2, (int)p.eyeY + 4, dark);
                    cv.Line((int)p.eyeR + 3, (int)p.eyeY + 6, (int)p.eyeR - 2, (int)p.eyeY + 4, dark); break;
                case "drip":
                    cv.Ellipse(p.mouthX - 3, p.mouthY - 3, 1, 1.5f, acc); cv.Ellipse(p.mouthX + 4, p.mouthY - 4, 1, 1.5f, acc); break;
            }
        }

        static void Eye(Canvas cv, int cx, int cy, string style)
        {
            Color32 white = H("#FFFFFF"), black = H("#1A1A1A");
            switch (style)
            {
                case "big":
                    cv.Ellipse(cx, cy, 4, 4.5f, white);
                    cv.Rect(cx - 1, cy - 3, cx + 1, cy, black);
                    cv.Set(cx - 1, cy, white); cv.Set(cx, cy, white); break;
                case "sleepy":
                    cv.Rect(cx - 2, cy, cx + 2, cy, black);
                    cv.Set(cx - 3, cy + 1, black); cv.Set(cx + 3, cy + 1, black); break;
                case "fierce":
                    cv.Ellipse(cx, cy, 3, 3, white);
                    cv.Rect(cx - 1, cy - 2, cx, cy, black);
                    cv.Line(cx - 3, cy + 4, cx + 3, cy + 2, black); break;
                default:
                    cv.Ellipse(cx, cy, 3, 3.5f, white);
                    cv.Rect(cx - 1, cy - 2, cx, cy, black);
                    cv.Set(cx - 1, cy, white); break;
            }
        }

        static void Smile(Canvas cv, int x, int y, Color32 c)
        {
            cv.Set(x - 2, y + 1, c); cv.Set(x - 1, y, c); cv.Set(x, y, c); cv.Set(x + 1, y, c); cv.Set(x + 2, y + 1, c);
        }
    }
}
