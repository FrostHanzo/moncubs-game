using UnityEngine;

namespace MonsterGame
{
    // The overworld look, styled after the Gen 4 games (HeartGold / SoulSilver):
    // clean light grass with little tufts, outlined round trees that overlap the row above,
    // sandy paths with grassy edges, shingled roofs with eaves, timber-framed walls,
    // glinting windows, wood-plank interiors, and chunkier big-headed people.
    public static partial class SpriteFactory
    {
        // . grass  , meadow grass  ; forest grass  : highland grass  " lakeside reeds
        // T tree  P pine  ~ water  = path  S sand  B bridge  F flowers  C/X/Q Rest Center, H its door (heals)
        // r boulder  # cliff  f fence  R roof  W wall  D door (into a house)  s sign
        // Interiors: w wall  O wall window  b bookshelf  K kitchen counter  z machine  o floor  u rug  E exit mat
        //            A table  c chair  V TV  U potted plant  I bed (head)  i bed (foot)  k statue  q starter table
        public static bool IsTallGrass(char c) { return c == ',' || c == ';' || c == ':' || c == '"'; }

        static readonly Color32 Ink = new Color32(40, 36, 44, 255);          // the dark outline colour

        // ---- per-map look (ground, grass, trees, water) ----
        class Theme
        {
            public Color32 Ground, TallBase, Blade, Tip, Water, Wave, PathC, PathDot, Floor, FloorLine, WallC;
            public string Tree = "round";   // round, pine, palm, dead, snowpine
            public bool SandGround, Lava, Reeds, Paved, Wood, Mart, Cave;
        }
        static Theme th;

        static Theme MakeTheme(string name)
        {
            var t = new Theme
            {
                Ground = H("#8CCF6A"), TallBase = H("#58A84C"), Blade = H("#2F6E33"), Tip = H("#9EE07E"),
                Water = H("#5A9AF0"), Wave = H("#B8DCFF"), PathC = H("#E6D19C"), PathDot = H("#C9AE74"),
                Floor = H("#D8D2C4"), FloorLine = H("#BDB5A3"), WallC = H("#5D5A66")
            };
            switch (name)
            {
                case "forest": t.Ground = H("#73B85C"); t.TallBase = H("#3F7E3A"); t.Blade = H("#1F4E25"); t.Tip = H("#7CC466"); t.Tree = "pine"; break;
                case "beach": t.SandGround = true; t.TallBase = H("#B9C46E"); t.Blade = H("#6F8A34"); t.Tip = H("#E3EBA0"); t.Tree = "palm"; t.Water = H("#3FAAE8"); t.Wave = H("#C2EEFF"); break;
                case "marsh": t.Ground = H("#78AE68"); t.Reeds = true; t.Water = H("#4E8A86"); t.Wave = H("#9CC8C0"); t.Tree = "round"; break;
                case "volcanic": t.Ground = H("#8A786C"); t.TallBase = H("#8A6E4C"); t.Blade = H("#4E3A26"); t.Tip = H("#D8AE6E"); t.Tree = "dead";
                    t.Lava = true; t.Water = H("#E8561C"); t.Wave = H("#FFC23D"); t.PathC = H("#B4A292"); t.PathDot = H("#8E7E70"); break;
                case "snow": t.Ground = H("#EEF5FA"); t.TallBase = H("#C8DEE8"); t.Blade = H("#7FA6BA"); t.Tip = H("#FFFFFF"); t.Tree = "snowpine";
                    t.Water = H("#8CC6EA"); t.Wave = H("#E2F4FF"); t.PathC = H("#D4DEE6"); t.PathDot = H("#B4C4D0"); break;
                case "mountain": t.Ground = H("#A4C467"); t.TallBase = H("#7E9A3E"); t.Blade = H("#4E6224"); t.Tip = H("#D2DE8A"); t.Tree = "pine"; break;
                case "city": t.Ground = H("#84C66A"); t.Paved = true; t.PathC = H("#C8C8C4"); t.PathDot = H("#A8A8A4"); break;
                case "cave": t.Cave = true; t.Ground = H("#7A6656"); t.Tree = "rock"; t.PathC = H("#9A8470"); t.PathDot = H("#806C5A");
                    t.Water = H("#2E5E8E"); t.Wave = H("#7FA8D8"); t.TallBase = H("#5E4E42"); t.Blade = H("#3E322A"); t.Tip = H("#8E7A68"); break;
            }
            if (name == "lab") { t.Floor = H("#E8F1F5"); t.FloorLine = H("#CFDDE5"); t.WallC = H("#5F6B78"); }
            if (name == "mart") { t.Floor = H("#EEF3F8"); t.FloorLine = H("#D3DEEA"); t.WallC = H("#D6E4F4"); t.Mart = true; }   // Mart: pale tiles, light blue walls
            if (name == "center") { t.Floor = H("#F4EFE8"); t.FloorLine = H("#E4D6D0"); t.WallC = H("#F2D4D2"); }   // Rest Center: cream tiles, soft pink walls
            if (name == "house") { t.Wood = true; t.Floor = H("#DDAA6C"); t.FloorLine = H("#B27E48"); t.WallC = H("#F3E3C0"); }
            if (name == "hideout") { t.Floor = H("#4E4A5E"); t.FloorLine = H("#3C384A"); t.WallC = H("#2A2338"); }      // Team Eventide's dark metal base
            if (name == "spire") { t.Floor = H("#2C2142"); t.FloorLine = H("#4A3570"); t.WallC = H("#150D26"); }        // the Umbral Spire
            if (name.StartsWith("gym_"))
            {
                string ty = name.Substring(4);
                Color c = Dex.TypeColor((ElementType)System.Enum.Parse(typeof(ElementType), char.ToUpper(ty[0]) + ty.Substring(1)));
                t.Floor = Mix(c, Color.white, 0.6f); t.FloorLine = Mix(c, Color.white, 0.35f); t.WallC = Mix(c, Color.black, 0.55f);
            }
            return t;
        }

        static Color32 Dk(Color32 c, float k) { return Mix((Color)c, Color.black, k); }
        static Color32 Lt(Color32 c, float k) { return Mix((Color)c, Color.white, k); }

        public static Texture2D BuildMap(string[] rows, int frame, string theme)
        {
            th = MakeTheme(theme ?? "meadow");
            int h = rows.Length, w = rows[0].Length;
            var cv = new Canvas(w * Tile, h * Tile);
            // top row first, so things lower on the screen (trees, roofs) can overlap the row above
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

        static bool In(char c, string set) { return set.IndexOf(c) >= 0; }

        const string WallChars = "WDQHNmyGlJ";
        const string PathLike = "=BHmGJDE";

        static void Ground(Canvas cv, int ox, int oy, System.Random rng, int col, int r)
        {
            if (th.Cave) CaveFloor(cv, ox, oy, rng, false); else if (th.SandGround) Sand(cv, ox, oy, rng); else Grass(cv, ox, oy, th.Ground, col, r);
        }

        static void DrawTile(Canvas cv, string[] rows, int col, int r, int ox, int oy, char ch, System.Random rng, int f)
        {
            char up = At(rows, col, r - 1), dn = At(rows, col, r + 1), lf = At(rows, col - 1, r), rt = At(rows, col + 1, r);
            switch (ch)
            {
                case '~': Water(cv, rows, col, r, ox, oy, f); break;
                case '=': Path(cv, rows, col, r, ox, oy, rng); break;
                case 'S': Sand(cv, ox, oy, rng); break;
                case 'B': Water(cv, rows, col, r, ox, oy, f); Bridge(cv, ox, oy); break;

                // buildings: a shingled roof, then a wall row with windows and a door
                case 'C': case 'X': BigRoof(cv, rows, col, r, ox, oy, "CX", H("#E2504A")); if (ch == 'X') CenterCross(cv, ox, oy); break;
                case 'Q': BuildingWall(cv, rows, col, r, ox, oy, "QH", H("#FAF5EC"), H("#E2504A")); WallWindow(cv, ox, oy, false); break;
                case 'H': BuildingWall(cv, rows, col, r, ox, oy, "QH", H("#FAF5EC"), H("#E2504A")); CenterDoor(cv, ox, oy, f); break;
                case 'M':
                    BigRoof(cv, rows, col, r, ox, oy, "M", H("#3F7EDC"));
                    if (At(rows, col - 2, r) == 'M' && At(rows, col + 2, r) == 'M' && At(rows, col - 3, r) != 'M' && At(rows, col + 3, r) != 'M' && dn != 'M') MartSign(cv, ox, oy);
                    break;
                case 'N': BuildingWall(cv, rows, col, r, ox, oy, "Nm", H("#EEF3FA"), H("#3F7EDC")); WallWindow(cv, ox, oy, false); break;
                case 'm': BuildingWall(cv, rows, col, r, ox, oy, "Nm", H("#EEF3FA"), H("#3F7EDC")); MartDoor(cv, ox, oy, f); break;
                case 'Y': BigRoof(cv, rows, col, r, ox, oy, "Y", H("#7A68A6")); GymEmblem(cv, rows, col, r, ox, oy); break;
                case 'y': BuildingWall(cv, rows, col, r, ox, oy, "yG", H("#E2DCEE"), H("#7A68A6")); GymPanel(cv, ox, oy); break;
                case 'G': BuildingWall(cv, rows, col, r, ox, oy, "yG", H("#E2DCEE"), H("#7A68A6")); GymDoor(cv, ox, oy); break;
                case 'L':
                    BigRoof(cv, rows, col, r, ox, oy, "L", H("#38A884"));
                    if (At(rows, col - 2, r) == 'L' && At(rows, col + 2, r) == 'L' && At(rows, col - 3, r) != 'L' && At(rows, col + 3, r) != 'L' && dn != 'L') LabSign(cv, ox, oy);
                    break;
                case 'l': BuildingWall(cv, rows, col, r, ox, oy, "lJ", H("#F7F9FA"), H("#38A884")); WallWindow(cv, ox, oy, true); break;
                case 'J': BuildingWall(cv, rows, col, r, ox, oy, "lJ", H("#F7F9FA"), H("#38A884")); MartDoor(cv, ox, oy, f); break;
                case 'R': BigRoof(cv, rows, col, r, ox, oy, "R", HouseRoofColour(rows, col, r)); break;
                case 'W': BuildingWall(cv, rows, col, r, ox, oy, "WD", H("#F6EDD6"), new Color32(0, 0, 0, 0)); TimberPosts(cv, rows, col, r, ox, oy); WallWindow(cv, ox, oy, false); break;
                case 'D': BuildingWall(cv, rows, col, r, ox, oy, "WD", H("#F6EDD6"), new Color32(0, 0, 0, 0)); TimberPosts(cv, rows, col, r, ox, oy); HouseDoor(cv, ox, oy); break;

                // interiors
                case 'w': InWall(cv, rows, col, r, ox, oy); break;
                case 'O': InWall(cv, rows, col, r, ox, oy); InWindow(cv, ox, oy); break;
                case 'b': InWall(cv, rows, col, r, ox, oy); Bookshelf(cv, ox, oy, col); break;
                case 'K': InWall(cv, rows, col, r, ox, oy); Counter(cv, ox, oy, col, lf != 'K', rt != 'K'); break;
                case 'z': InWall(cv, rows, col, r, ox, oy); Machine(cv, ox, oy, f, col); break;
                case 'h': InWall(cv, rows, col, r, ox, oy); HealMachine(cv, ox, oy, f); break;
                case 'v': Floor(cv, ox, oy, col, r); FrontDesk(cv, ox, oy, At(rows, col - 1, r) != 'v', At(rows, col + 1, r) != 'v'); break;
                case 'Z': Floor(cv, ox, oy, col, r); Shelf(cv, ox, oy, col, r); break;
                case 'p': Floor(cv, ox, oy, col, r); PCTerminal(cv, ox, oy, f); break;
                case 'e': Floor(cv, ox, oy, col, r); Bench(cv, ox, oy, At(rows, col - 1, r) != 'e', At(rows, col + 1, r) != 'e'); break;
                case 'q': Floor(cv, ox, oy, col, r); StarterTable(cv, ox, oy, lf != 'q' ? 0 : rt != 'q' ? 2 : 1); break;
                case 'o': Floor(cv, ox, oy, col, r); break;
                case 'u': Floor(cv, ox, oy, col, r); Rug(cv, ox, oy, up != 'u' && up != 'E', dn != 'u' && dn != 'E', lf != 'u' && lf != 'E', rt != 'u' && rt != 'E'); break;
                case 'A': Floor(cv, ox, oy, col, r); Table(cv, ox, oy, lf != 'A', rt != 'A'); break;
                case 'c': Floor(cv, ox, oy, col, r); Chair(cv, ox, oy, up == 'A'); break;
                case 'V': Floor(cv, ox, oy, col, r); TV(cv, ox, oy, f); break;
                case 'U': Floor(cv, ox, oy, col, r); Plant(cv, ox, oy); break;
                case 'I': Floor(cv, ox, oy, col, r); Bed(cv, ox, oy, true, col); break;
                case 'i': Floor(cv, ox, oy, col, r); Bed(cv, ox, oy, false, At(rows, col, r - 1) == 'I' ? col : col + 3); break;
                case 'k': Floor(cv, ox, oy, col, r); Statue(cv, ox, oy); break;
                case 'E': Floor(cv, ox, oy, col, r); Mat(cv, ox, oy); break;
                case 'x': Floor(cv, ox, oy, col, r); Stairs(cv, ox, oy); break;
                case 'g': Floor(cv, ox, oy, col, r); Crate(cv, ox, oy); break;
                case 'n': InWall(cv, rows, col, r, ox, oy); Cage(cv, ox, oy, col, f); break;

                case '#': Cliff(cv, rows, col, r, ox, oy, rng); break;
                case 'P': ForestFloor(cv, ox, oy, rng); Pine(cv, ox, oy, false); break;
                case ';': ForestFloor(cv, ox, oy, rng); TallGrass(cv, ox, oy, f, H("#2F6A30"), H("#4E9446"), H("#1A3E1E"), H("#7CC466")); break;
                case ':': Grass(cv, ox, oy, H("#A4C467"), col, r); TallGrass(cv, ox, oy, f, H("#6E8A34"), H("#8EAE4A"), H("#45581E"), H("#D2DE8A")); break;
                case '"': Reeds(cv, ox, oy, rng, f); break;
                case '%': CaveFloor(cv, ox, oy, rng, true); break;                        // cave floor where wild MonCubs live
                case '_': Ground(cv, ox, oy, rng, col, r); Ledge(cv, ox, oy, At(rows, col - 1, r) != '_', At(rows, col + 1, r) != '_'); break;   // hop down only
                case '^': CaveMouth(cv, ox, oy, rng); break;
                case ',':
                    if (th.Reeds) Reeds(cv, ox, oy, rng, f);
                    else { Ground(cv, ox, oy, rng, col, r); TallGrass(cv, ox, oy, f, th.TallBase, Lt(th.TallBase, 0.1f), th.Blade, th.Tip); }
                    break;
                default:
                    bool sandy = up == 'S' || dn == 'S';
                    if (ch == 'r' && sandy) Sand(cv, ox, oy, rng); else Ground(cv, ox, oy, rng, col, r);
                    // a soft shadow under walls and the bottom of tree rows
                    if (In(up, WallChars)) ShadeTop(cv, ox, oy, 3, 70);
                    if (ch == 'T') ThemeTree(cv, ox, oy);
                    else if (ch == 'F') Flowers(cv, ox, oy, col, r, f);
                    else if (ch == 'r') Boulder(cv, ox, oy);
                    else if (ch == 'f') Fence(cv, ox, oy, lf == 'f', rt == 'f', up == 'f', dn == 'f');
                    else if (ch == 's') Sign(cv, ox, oy);
                    break;
            }
        }

        static void ShadeTop(Canvas cv, int ox, int oy, int rowsDown, byte alpha)
        {
            for (int i = 0; i < rowsDown; i++)
                cv.Rect(ox, oy + 15 - i, ox + 15, oy + 15 - i, new Color32(20, 30, 20, (byte)(alpha * (rowsDown - i) / rowsDown)));
        }

        // =============================== GROUND ===============================
        // HGSS grass: a clean light green with a regular pattern of small darker tufts.
        static void Grass(Canvas cv, int ox, int oy, Color32 baseC, int col, int r)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, baseC);
            Color32 d = Dk(baseC, 0.2f), l = Lt(baseC, 0.25f);
            int s = ((col + r) & 1) * 2;
            Tuft(cv, ox + 2 + s, oy + 3, d, l);
            Tuft(cv, ox + 9 - s, oy + 10, d, l);
            if (((col * 3 + r) % 5) == 0) cv.Set(ox + 12, oy + 5, l);
        }

        static void Tuft(Canvas cv, int x, int y, Color32 d, Color32 l)
        {
            cv.Set(x, y + 1, d); cv.Set(x + 1, y, d); cv.Set(x + 2, y + 1, d); cv.Set(x + 3, y, d); cv.Set(x + 4, y + 1, d);
            cv.Set(x + 1, y + 1, l); cv.Set(x + 3, y + 1, l);
        }

        static void ForestFloor(Canvas cv, int ox, int oy, System.Random rng)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#4E8A44"));
            for (int i = 0; i < 8; i++) cv.Set(ox + rng.Next(16), oy + rng.Next(16), i % 2 == 0 ? H("#3F7638") : H("#64A055"));
        }

        static readonly int[] Sway = { 0, 1, 0, -1 };

        // HGSS tall grass: each tile holds two rows of leafy bushes, four pointed leaves across,
        // with dark outlines and a dark gap between the rows. Drawn from a hand-made pixel pattern.
        static readonly string[] GrassRow =
        {
            // top of the row first; o outline, l light, m mid, b body, . gap (8 tall x 16 wide)
            ".o...o...o...o..",
            "olo.olo.olo.olo.",
            "olmoolmoolmoolmo",
            "olmmolmmolmmolmm",
            "obmmbbmmbbmmbbmm",
            "bbbbbbbbbbbbbbbb",
            "bbbbbbbbbbbbbbbb",
            "oooooooooooooooo",
        };

        static void TallGrass(Canvas cv, int ox, int oy, int f, Color32 baseC, Color32 mid, Color32 dark, Color32 tip)
        {
            Color32 light = Lt(mid, 0.35f), body = Dk(baseC, 0.05f);
            for (int row = 0; row < 2; row++)
            {
                int shift = (row == 1 ? 2 : 0) + Sway[(f + row) % 4];   // rows are staggered and sway a little
                for (int y = 0; y < 8; y++)
                {
                    string line = GrassRow[y];
                    for (int x = 0; x < 16; x++)
                    {
                        // only the leaf tips sway; the body stays put
                        int sx = y <= 1 ? shift : (row == 1 ? 2 : 0);
                        char c = line[((x - sx) % 16 + 16) % 16];
                        Color32 col = c == 'o' ? dark : c == 'l' ? light : c == 'm' ? mid : c == 'b' ? body : dark;
                        if (c == '.') col = Dk(baseC, 0.35f);
                        cv.Set(ox + x, oy + row * 8 + (7 - y), col);
                    }
                }
            }
            cv.Set(ox + 2, oy + 14, tip); cv.Set(ox + 10, oy + 14, tip); cv.Set(ox + 4, oy + 6, tip); cv.Set(ox + 12, oy + 6, tip);
        }

        // The front row of a tall-grass tile on its own (gaps see-through), drawn over the player's legs.
        public static Texture2D GrassOverlay(char tile, string theme)
        {
            th = MakeTheme(theme ?? "meadow");
            Color32 baseC = th.TallBase, mid = Lt(th.TallBase, 0.1f), dark = th.Blade;
            if (tile == ';') { baseC = H("#2F6A30"); mid = H("#4E9446"); dark = H("#1A3E1E"); }
            else if (tile == ':') { baseC = H("#6E8A34"); mid = H("#8EAE4A"); dark = H("#45581E"); }
            else if (tile == '"' || th.Reeds) { baseC = H("#3E7E48"); mid = H("#5E9E68"); dark = H("#2C5A33"); }
            Color32 light = Lt(mid, 0.35f), body = Dk(baseC, 0.05f);
            var cv = new Canvas(16, 8);
            for (int y = 0; y < 7; y++)
                for (int x = 0; x < 16; x++)
                {
                    char c = GrassRow[y][x];
                    if (c == '.') continue;
                    cv.Set(x, 7 - y, c == 'o' ? dark : c == 'l' ? light : c == 'm' ? mid : body);
                }
            return cv.ToTexture();
        }

        static void Reeds(Canvas cv, int ox, int oy, System.Random rng, int f)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#5E9E68"));
            for (int x = 1; x < 16; x += 3)
            {
                int hgt = 8 + rng.Next(6);
                int s = Sway[(f + x / 3) % 4];
                cv.Line(ox + x + 1, oy, ox + x + s + 1, oy + hgt, H("#2C5A33"));
                cv.Line(ox + x, oy, ox + x + s, oy + hgt, H("#3E7E48"));
                if (x % 2 == 1) { cv.Rect(ox + x + s, oy + hgt - 3, ox + x + s + 1, oy + hgt, H("#7A4E2A")); cv.Set(ox + x + s, oy + hgt, H("#9C6A3E")); }
            }
        }

        static void Sand(Canvas cv, int ox, int oy, System.Random rng)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#F0DFA8"));
            for (int i = 0; i < 7; i++) cv.Set(ox + rng.Next(16), oy + rng.Next(16), i % 2 == 0 ? H("#D9C384") : H("#FBF0CC"));
        }

        // Sandy path with grassy rims wherever it meets grass.
        static void Path(Canvas cv, string[] rows, int col, int r, int ox, int oy, System.Random rng)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, th.PathC);
            if (th.Paved)
            {
                Color32 line = th.PathDot;
                cv.Rect(ox, oy + 7, ox + 15, oy + 7, line); cv.Rect(ox, oy + 15, ox + 15, oy + 15, line);
                cv.Rect(ox + ((col + r) % 2 == 0 ? 7 : 15), oy + 8, ox + ((col + r) % 2 == 0 ? 7 : 15), oy + 14, line);
                cv.Rect(ox + ((col + r) % 2 == 0 ? 15 : 7), oy, ox + ((col + r) % 2 == 0 ? 15 : 7), oy + 6, line);
                cv.Set(ox + 3, oy + 11, Lt(th.PathC, 0.3f));
                return;
            }
            for (int i = 0; i < 5; i++) cv.Set(ox + 1 + rng.Next(14), oy + 1 + rng.Next(14), th.PathDot);
            for (int i = 0; i < 3; i++) cv.Set(ox + 1 + rng.Next(14), oy + 1 + rng.Next(14), Lt(th.PathC, 0.35f));
            if (th.SandGround) return;
            // a clean darker rim, with a little lip of grass poking over every few pixels
            Color32 rim = Dk(th.PathC, 0.2f), g = th.Ground;
            bool U = !IsPathy(At(rows, col, r - 1)), Dn = !IsPathy(At(rows, col, r + 1)), Lf = !IsPathy(At(rows, col - 1, r)), Rt = !IsPathy(At(rows, col + 1, r));
            if (U) { cv.Rect(ox, oy + 15, ox + 15, oy + 15, g); cv.Rect(ox, oy + 14, ox + 15, oy + 14, rim); }
            if (Dn) { cv.Rect(ox, oy, ox + 15, oy, g); cv.Rect(ox, oy + 1, ox + 15, oy + 1, rim); }
            if (Lf) { cv.Rect(ox, oy, ox, oy + 15, g); cv.Rect(ox + 1, oy, ox + 1, oy + 15, rim); }
            if (Rt) { cv.Rect(ox + 15, oy, ox + 15, oy + 15, g); cv.Rect(ox + 14, oy, ox + 14, oy + 15, rim); }
            int k0 = (col * 5 + r * 3) % 8;
            for (int i = k0; i < 16; i += 8)
            {
                if (U) { cv.Rect(ox + i, oy + 14, ox + Mathf.Min(15, i + 2), oy + 14, g); cv.Rect(ox + i, oy + 13, ox + Mathf.Min(15, i + 2), oy + 13, rim); }
                if (Dn) { cv.Rect(ox + i, oy + 1, ox + Mathf.Min(15, i + 2), oy + 1, g); cv.Rect(ox + i, oy + 2, ox + Mathf.Min(15, i + 2), oy + 2, rim); }
                if (Lf) { cv.Rect(ox + 1, oy + i, ox + 1, oy + Mathf.Min(15, i + 2), g); cv.Rect(ox + 2, oy + i, ox + 2, oy + Mathf.Min(15, i + 2), rim); }
                if (Rt) { cv.Rect(ox + 14, oy + i, ox + 14, oy + Mathf.Min(15, i + 2), g); cv.Rect(ox + 13, oy + i, ox + 13, oy + Mathf.Min(15, i + 2), rim); }
            }
        }

        static bool IsPathy(char c) { return In(c, PathLike) || c == 'S' || c == '~' || In(c, WallChars); }

        // HGSS water: mid blue with drifting light ripples and a pale shoreline.
        static void Water(Canvas cv, string[] rows, int col, int r, int ox, int oy, int f)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, th.Water);
            Color32 deep = Dk(th.Water, 0.12f);
            for (int y = 0; y < 16; y += 4) cv.Rect(ox, oy + y, ox + 15, oy + y, deep);   // subtle banding
            for (int k = 0; k < 2; k++)
            {
                int x = ox + ((col * 5 + k * 8 + f * 2) % 13), y = oy + 3 + k * 7 + ((r + k) % 2);
                cv.Set(x, y, th.Wave); cv.Set(x + 1, y + 1, th.Wave); cv.Set(x + 2, y + 1, th.Wave); cv.Set(x + 3, y, th.Wave);
            }
            Color32 foam = th.Lava ? H("#5A4436") : H("#EAF6FF"), rimC = th.Lava ? H("#8A3A12") : Dk(th.Water, 0.25f);
            char up = At(rows, col, r - 1), dn = At(rows, col, r + 1), lf = At(rows, col - 1, r), rt = At(rows, col + 1, r);
            bool U = up != '~' && up != 'B', Dn = dn != '~' && dn != 'B', L = lf != '~' && lf != 'B', R = rt != '~' && rt != 'B';
            int wob = f % 2;
            if (U) { cv.Rect(ox, oy + 15, ox + 15, oy + 15, foam); cv.Rect(ox, oy + 14, ox + 15, oy + 14, rimC); for (int i = wob; i < 16; i += 3) cv.Set(ox + i, oy + 13, Lt(th.Water, 0.4f)); }
            if (Dn) { cv.Rect(ox, oy, ox + 15, oy, foam); cv.Rect(ox, oy + 1, ox + 15, oy + 1, Lt(th.Water, 0.3f)); }
            if (L) { cv.Rect(ox, oy, ox, oy + 15, foam); cv.Rect(ox + 1, oy, ox + 1, oy + 15, rimC); }
            if (R) { cv.Rect(ox + 15, oy, ox + 15, oy + 15, foam); cv.Rect(ox + 14, oy, ox + 14, oy + 15, rimC); }
        }

        static void Bridge(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox, oy + 1, ox + 15, oy + 14, H("#B88450"));
            for (int x = 3; x < 16; x += 4) cv.Rect(ox + x, oy + 2, ox + x, oy + 13, H("#8A5E34"));
            for (int x = 1; x < 16; x += 4) cv.Rect(ox + x, oy + 3, ox + x, oy + 12, H("#D2A06A"));
            cv.Rect(ox, oy + 13, ox + 15, oy + 14, H("#6B4423")); cv.Rect(ox, oy + 15, ox + 15, oy + 15, Ink);
            cv.Rect(ox, oy + 1, ox + 15, oy + 2, H("#6B4423")); cv.Rect(ox, oy, ox + 15, oy, Ink);
        }

        static void Cliff(Canvas cv, string[] rows, int col, int r, int ox, int oy, System.Random rng)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#A88A68"));
            for (int y = 3; y < 16; y += 5) { cv.Rect(ox, oy + y, ox + 15, oy + y, H("#7E644A")); cv.Rect(ox, oy + y + 1, ox + 15, oy + y + 1, H("#C2A684")); }
            for (int i = 0; i < 4; i++) cv.Set(ox + rng.Next(16), oy + rng.Next(16), H("#8E7356"));
            if (At(rows, col, r - 1) != '#') { cv.Rect(ox, oy + 13, ox + 15, oy + 15, th.Ground); for (int x = 0; x < 16; x += 2) cv.Set(ox + x, oy + 12, th.Ground); cv.Rect(ox, oy + 11, ox + 15, oy + 11, H("#6A5038")); }
        }

        // =============================== NATURE ===============================
        static void ThemeTree(Canvas cv, int ox, int oy)
        {
            switch (th.Tree)
            {
                case "pine": Pine(cv, ox, oy, false); break;
                case "snowpine": Pine(cv, ox, oy, true); break;
                case "palm": Palm(cv, ox, oy); break;
                case "dead": DeadTree(cv, ox, oy); break;
                case "rock": RockWall(cv, ox, oy); break;
                default: Tree(cv, ox, oy); break;
            }
        }

        // HGSS round tree: outlined, layered canopy that rises into the tile above.
        static void Tree(Canvas cv, int ox, int oy)
        {
            Color32 o = H("#1C3A20"), d = H("#2F6B34"), m = H("#45934A"), l = H("#6DBA5C"), hl = H("#A2DE84");
            cv.Ellipse(ox + 8, oy + 1.5f, 6.5f, 1.8f, new Color32(20, 40, 20, 90));          // shadow
            cv.Rect(ox + 6, oy + 1, ox + 9, oy + 6, H("#7A4E2C")); cv.Rect(ox + 6, oy + 1, ox + 6, oy + 6, H("#5A3820"));
            cv.Rect(ox + 5, oy + 1, ox + 5, oy + 5, o); cv.Rect(ox + 10, oy + 1, ox + 10, oy + 5, o);
            cv.Ellipse(ox + 8, oy + 12, 8.4f, 8f, o);
            cv.Ellipse(ox + 8, oy + 12, 7.4f, 7f, d);
            cv.Ellipse(ox + 8, oy + 13.5f, 6.6f, 5.6f, m);
            cv.Ellipse(ox + 5.5f, oy + 15, 3.4f, 2.8f, l); cv.Ellipse(ox + 10.5f, oy + 16.5f, 3f, 2.4f, l); cv.Ellipse(ox + 8, oy + 11, 3f, 2f, l);
            cv.Ellipse(ox + 5, oy + 16, 1.4f, 1.1f, hl); cv.Ellipse(ox + 10, oy + 17.5f, 1.2f, 0.9f, hl); cv.Set(ox + 8, oy + 12, hl);
            cv.Line(ox + 3, oy + 9, ox + 6, oy + 7, d); cv.Line(ox + 10, oy + 7, ox + 13, oy + 9, d);   // scalloped underside
        }

        static void Pine(Canvas cv, int ox, int oy, bool snowy)
        {
            Color32 o = H("#123018"), d = H("#1F5228"), m = H("#2E7436"), l = H("#4C9C4A");
            cv.Ellipse(ox + 8, oy + 1.5f, 6f, 1.6f, new Color32(20, 40, 20, 90));
            cv.Rect(ox + 7, oy + 1, ox + 8, oy + 4, H("#5D3A1A"));
            for (int tier = 0; tier < 3; tier++)
            {
                float y = oy + 3 + tier * 5f, half = 8f - tier * 1.8f;
                cv.Tri(ox + 8 - half - 0.8f, y - 0.8f, ox + 8 + half + 0.8f, y - 0.8f, ox + 8, y + 8.5f, o);
                cv.Tri(ox + 8 - half, y, ox + 8 + half, y, ox + 8, y + 7.5f, d);
                cv.Tri(ox + 8 - half + 1.5f, y + 0.5f, ox + 8, y + 0.5f, ox + 8, y + 6.5f, m);
                cv.Line(ox + Mathf.RoundToInt(8 - half + 2), Mathf.RoundToInt(y + 1), ox + 7, Mathf.RoundToInt(y + 5), l);
                if (snowy) { cv.Line(ox + Mathf.RoundToInt(8 - half + 1), Mathf.RoundToInt(y + 1), ox + 8, Mathf.RoundToInt(y + 7), H("#F5FAFF")); cv.Rect(ox + Mathf.RoundToInt(8 - half), Mathf.RoundToInt(y), ox + Mathf.RoundToInt(8 + half), Mathf.RoundToInt(y), H("#E6F0F8")); }
            }
            if (snowy) cv.Tri(ox + 6, oy + 16, ox + 10, oy + 16, ox + 8, oy + 18, H("#FFFFFF"));
        }

        static void Palm(Canvas cv, int ox, int oy)
        {
            cv.Ellipse(ox + 8, oy + 1.5f, 5f, 1.4f, new Color32(60, 50, 20, 80));
            for (int y = 0; y < 12; y++) { int x = ox + 7 + y / 6; cv.Rect(x, oy + y, x + 1, oy + y, y % 3 == 0 ? H("#6E5030") : H("#9C7448")); cv.Set(x - 1, oy + y, Ink); cv.Set(x + 2, oy + y, Ink); }
            Color32 o = H("#1E4A22"), g = H("#3FA34D"), l = H("#7CCF64");
            cv.Ellipse(ox + 4, oy + 13, 4.6f, 2.2f, o); cv.Ellipse(ox + 12, oy + 13, 4.6f, 2.2f, o); cv.Ellipse(ox + 8, oy + 15.5f, 3.6f, 2.6f, o);
            cv.Ellipse(ox + 4, oy + 13, 3.8f, 1.5f, g); cv.Ellipse(ox + 12, oy + 13, 3.8f, 1.5f, g); cv.Ellipse(ox + 8, oy + 15.5f, 2.8f, 1.9f, g);
            cv.Line(ox + 2, oy + 13, ox + 6, oy + 14, l); cv.Line(ox + 10, oy + 14, ox + 14, oy + 13, l);
            cv.Ellipse(ox + 8, oy + 12, 1.5f, 1.5f, H("#6D4C2F"));
        }

        static void DeadTree(Canvas cv, int ox, int oy)
        {
            Color32 b = H("#5E4636"), o = Ink;
            cv.Ellipse(ox + 8, oy + 1.5f, 5f, 1.4f, new Color32(30, 20, 20, 80));
            cv.Rect(ox + 6, oy, ox + 9, oy + 11, o); cv.Rect(ox + 7, oy, ox + 8, oy + 11, b);
            cv.Line(ox + 8, oy + 7, ox + 12, oy + 12, b); cv.Line(ox + 7, oy + 5, ox + 3, oy + 10, b);
            cv.Line(ox + 8, oy + 10, ox + 10, oy + 15, b); cv.Line(ox + 12, oy + 12, ox + 13, oy + 14, b);
        }

        static void Flowers(Canvas cv, int ox, int oy, int col, int r, int f)
        {
            Grass(cv, ox, oy, th.SandGround ? H("#F0DFA8") : th.Ground, col, r);
            int pk = (col + r) % 3;
            Color32 petal = pk == 0 ? H("#F05050") : pk == 1 ? H("#FFFFFF") : H("#FFD84A");
            int s = f % 2;   // HGSS flowers bob between two frames
            for (int i = 0; i < 2; i++)
            {
                int x = ox + 4 + i * 8, y = oy + 4 + (i == 0 ? 6 : 0) + (i == 0 ? s : 1 - s);
                cv.Set(x, y - 2, H("#2E7D32")); cv.Set(x, y - 3, H("#2E7D32"));
                cv.Rect(x - 1, y, x + 1, y, petal); cv.Rect(x, y - 1, x, y + 1, petal);
                cv.Set(x - 1, y - 1, Dk(petal, 0.25f)); cv.Set(x + 1, y - 1, Dk(petal, 0.25f));
                cv.Set(x, y, H("#FFB300"));
                cv.Set(x - 2, y, Ink); cv.Set(x + 2, y, Ink); cv.Set(x, y + 2, Ink);
            }
        }

        // ---- caves and ledges ----
        static void CaveFloor(Canvas cv, int ox, int oy, System.Random rng, bool rough)
        {
            var baseC = rough ? H("#6A5848") : H("#7A6656");
            cv.Rect(ox, oy, ox + 15, oy + 15, baseC);
            for (int i = 0; i < (rough ? 12 : 6); i++)
                cv.Set(ox + rng.Next(16), oy + rng.Next(16), i % 3 == 0 ? H("#958070") : H("#54443A"));
            if (rough) { cv.Rect(ox + 3, oy + 4, ox + 5, oy + 4, H("#54443A")); cv.Rect(ox + 10, oy + 11, ox + 12, oy + 11, H("#54443A")); }
        }

        static void RockWall(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#4A3C32"));
            cv.Ellipse(ox + 5, oy + 10, 5.5f, 4.5f, H("#6E5A4A"));
            cv.Ellipse(ox + 11, oy + 5, 5f, 4.5f, H("#655244"));
            cv.Ellipse(ox + 4.5f, oy + 11.5f, 2.5f, 1.5f, H("#8A7462"));
            cv.Ellipse(ox + 10.5f, oy + 6.5f, 2.2f, 1.3f, H("#7E6A58"));
            cv.Rect(ox, oy, ox + 15, oy, H("#2E241E"));
        }

        static void Ledge(Canvas cv, int ox, int oy, bool leftEnd, bool rightEnd)
        {
            var face = Dk(th.Ground, 0.3f);
            cv.Rect(ox, oy, ox + 15, oy + 4, face);                       // the little drop
            cv.Rect(ox, oy + 5, ox + 15, oy + 5, Ink);
            cv.Rect(ox, oy + 6, ox + 15, oy + 6, Lt(th.Ground, 0.35f));    // the lip you hop off
            for (int x = 1; x < 16; x += 4) cv.Set(ox + x, oy + 2, Dk(th.Ground, 0.45f));
            if (leftEnd) { cv.Rect(ox, oy, ox + 1, oy + 6, Dk(th.Ground, 0.15f)); }
            if (rightEnd) { cv.Rect(ox + 14, oy, ox + 15, oy + 6, Dk(th.Ground, 0.15f)); }
        }

        static void CaveMouth(Canvas cv, int ox, int oy, System.Random rng)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, H("#8D7B68"));
            for (int y = 3; y < 16; y += 5) { cv.Rect(ox, oy + y, ox + 15, oy + y, H("#6E5C4A")); cv.Rect(ox, oy + y + 1, ox + 15, oy + y + 1, H("#A8947E")); }
            cv.Ellipse(ox + 8, oy + 4, 6.5f, 8.5f, Ink);
            cv.Ellipse(ox + 8, oy + 4, 5.5f, 7.5f, H("#1A1410"));
            cv.Rect(ox + 2, oy, ox + 13, oy + 1, H("#1A1410"));
        }

        static void Boulder(Canvas cv, int ox, int oy)
        {
            cv.Ellipse(ox + 8, oy + 2, 7f, 1.8f, new Color32(20, 30, 20, 90));
            cv.Ellipse(ox + 8, oy + 7, 7.4f, 6.4f, Ink);
            cv.Ellipse(ox + 8, oy + 7, 6.5f, 5.5f, H("#8E8A86"));
            cv.Ellipse(ox + 8, oy + 5.5f, 6f, 3.5f, H("#76726E"));
            cv.Ellipse(ox + 6, oy + 9.5f, 3f, 2f, H("#B8B4AE"));
            cv.Set(ox + 5, oy + 10, H("#E2DED8"));
            cv.Line(ox + 10, oy + 4, ox + 12, oy + 7, H("#5E5A56"));
        }

        static void Fence(Canvas cv, int ox, int oy, bool left, bool right, bool up, bool down)
        {
            Color32 wood = H("#E8D2A8"), shade = H("#B89868");
            bool horiz = left || right || !(up || down);
            if (horiz)
            {
                cv.Rect(ox, oy + 9, ox + 15, oy + 11, Ink); cv.Rect(ox, oy + 10, ox + 15, oy + 10, wood);
                cv.Rect(ox, oy + 5, ox + 15, oy + 7, Ink); cv.Rect(ox, oy + 6, ox + 15, oy + 6, shade);
            }
            if (up || down) { cv.Rect(ox + 6, oy, ox + 9, oy + 15, Ink); cv.Rect(ox + 7, oy, ox + 8, oy + 15, wood); }
            // posts
            int[] posts = horiz ? new[] { 2, 10 } : new[] { 6 };
            foreach (int px in posts)
            {
                cv.Rect(ox + px, oy + 2, ox + px + 3, oy + 13, Ink);
                cv.Rect(ox + px + 1, oy + 3, ox + px + 2, oy + 12, wood);
                cv.Set(ox + px + 2, oy + 3, shade); cv.Set(ox + px + 2, oy + 4, shade);
            }
            cv.Rect(ox + 1, oy + 1, ox + 14, oy + 1, new Color32(20, 40, 20, 60));
        }

        static void Sign(Canvas cv, int ox, int oy)
        {
            cv.Ellipse(ox + 8, oy + 1.5f, 5f, 1.3f, new Color32(20, 40, 20, 90));
            cv.Rect(ox + 6, oy + 1, ox + 9, oy + 7, Ink); cv.Rect(ox + 7, oy + 1, ox + 8, oy + 7, H("#7A4E2C"));
            cv.Rect(ox + 1, oy + 6, ox + 14, oy + 14, Ink);
            cv.Rect(ox + 2, oy + 7, ox + 13, oy + 13, H("#D6A86A"));
            cv.Rect(ox + 2, oy + 7, ox + 13, oy + 7, H("#A87A44"));
            cv.Rect(ox + 2, oy + 13, ox + 13, oy + 13, H("#ECC690"));
            cv.Rect(ox + 4, oy + 11, ox + 11, oy + 11, H("#7A4E2C")); cv.Rect(ox + 4, oy + 9, ox + 9, oy + 9, H("#7A4E2C"));
        }

        // =============================== BUILDINGS ===============================
        static readonly string[] RoofPalette = { "#4CA45A", "#A8683C", "#E08A3A", "#8E5CC0", "#5A8AA8", "#B8506E" };   // no red or blue: those are the Rest Center and Mart

        static Color32 HouseRoofColour(string[] rows, int col, int r)
        {
            int c0 = col, r0 = r;
            while (At(rows, c0 - 1, r) == 'R') c0--;
            while (At(rows, col, r0 - 1) == 'R') r0--;
            return H(RoofPalette[(c0 * 7 + r0 * 13) % RoofPalette.Length]);
        }

        // A shingled roof: overlapping rows of tiles, a bright ridge on top and a dark eave at the bottom.
        static void BigRoof(Canvas cv, string[] rows, int col, int r, int ox, int oy, string set, Color32 main)
        {
            bool top = !In(At(rows, col, r - 1), set), bottom = !In(At(rows, col, r + 1), set);
            bool left = !In(At(rows, col - 1, r), set), right = !In(At(rows, col + 1, r), set);
            Color32 dark = Dk(main, 0.3f), light = Lt(main, 0.25f), shine = Lt(main, 0.5f);
            cv.Rect(ox, oy, ox + 15, oy + 15, main);
            for (int band = 0; band < 4; band++)
            {
                int y = oy + band * 4;
                cv.Rect(ox, y, ox + 15, y, dark);                         // bottom edge of each shingle row
                cv.Rect(ox, y + 3, ox + 15, y + 3, light);                // sunlit top of the row below
                int off = ((band + r) % 2) * 2;
                for (int x = off; x < 16; x += 4) cv.Set(ox + x, y + 1, dark); // staggered shingle seams
            }
            if (top)
            {
                cv.Rect(ox, oy + 12, ox + 15, oy + 14, shine);
                cv.Rect(ox, oy + 13, ox + 15, oy + 13, Lt(main, 0.65f));
                cv.Rect(ox, oy + 15, ox + 15, oy + 15, Ink);
            }
            if (bottom)
            {
                cv.Rect(ox, oy, ox + 15, oy + 2, dark);
                cv.Rect(ox, oy, ox + 15, oy, Ink);
                cv.Rect(ox, oy + 3, ox + 15, oy + 3, main);
            }
            if (left) { cv.Rect(ox, oy, ox, oy + 15, Ink); cv.Rect(ox + 1, oy + 1, ox + 1, oy + 14, light); }
            if (right) { cv.Rect(ox + 15, oy, ox + 15, oy + 15, Ink); cv.Rect(ox + 14, oy + 1, ox + 14, oy + 14, dark); }
        }

        // A wall row: plaster, a shadow under the eaves, a stone footing, coloured trim on special buildings.
        static void BuildingWall(Canvas cv, string[] rows, int col, int r, int ox, int oy, string set, Color32 plaster, Color32 trim)
        {
            bool left = !In(At(rows, col - 1, r), set), right = !In(At(rows, col + 1, r), set);
            cv.Rect(ox, oy, ox + 15, oy + 15, plaster);
            cv.Rect(ox, oy + 13, ox + 15, oy + 15, Dk(plaster, 0.18f));              // shade under the eave
            if (trim.a > 0) cv.Rect(ox, oy + 11, ox + 15, oy + 12, trim);
            cv.Rect(ox, oy, ox + 15, oy + 2, H("#A89A86"));                         // stone footing
            cv.Rect(ox, oy + 2, ox + 15, oy + 2, H("#C8BCA8"));
            for (int x = (col % 2) * 3; x < 16; x += 6) cv.Set(ox + x, oy + 1, H("#7E7262"));
            cv.Rect(ox, oy, ox + 15, oy, Ink);
            if (left) cv.Rect(ox, oy, ox, oy + 15, Ink);
            if (right) { cv.Rect(ox + 15, oy, ox + 15, oy + 15, Ink); cv.Rect(ox + 14, oy + 3, ox + 14, oy + 12, Dk(plaster, 0.1f)); }
        }

        static void TimberPosts(Canvas cv, string[] rows, int col, int r, int ox, int oy)
        {
            Color32 beam = H("#8A5E3A");
            bool left = !In(At(rows, col - 1, r), "WD"), right = !In(At(rows, col + 1, r), "WD");
            if (left) cv.Rect(ox + 1, oy + 3, ox + 2, oy + 12, beam);
            if (right) cv.Rect(ox + 13, oy + 3, ox + 14, oy + 12, beam);
            cv.Rect(ox, oy + 12, ox + 15, oy + 12, beam);
        }

        static void WallWindow(Canvas cv, int ox, int oy, bool wide)
        {
            int x0 = wide ? 2 : 4, x1 = wide ? 13 : 11;
            cv.Rect(ox + x0 - 1, oy + 4, ox + x1 + 1, oy + 11, Ink);
            cv.Rect(ox + x0, oy + 5, ox + x1, oy + 10, H("#7EC0F2"));
            cv.Rect(ox + x0, oy + 5, ox + x1, oy + 6, H("#5A9AD8"));                 // darker lower glass
            cv.Line(ox + x0 + 1, oy + 8, ox + x0 + 3, oy + 10, H("#E8F6FF"));       // glint
            cv.Set(ox + x0 + 1, oy + 9, H("#FFFFFF"));
            cv.Rect(ox + (x0 + x1) / 2, oy + 5, ox + (x0 + x1) / 2, oy + 10, H("#F2F2F2"));
            cv.Rect(ox + x0 - 1, oy + 3, ox + x1 + 1, oy + 3, H("#B8AC96"));          // sill
        }

        static void HouseDoor(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 3, oy, ox + 12, oy + 12, Ink);
            cv.Rect(ox + 4, oy + 1, ox + 11, oy + 11, H("#9A6234"));
            cv.Rect(ox + 5, oy + 6, ox + 10, oy + 10, H("#B27844"));
            cv.Rect(ox + 5, oy + 2, ox + 10, oy + 4, H("#B27844"));
            cv.Rect(ox + 4, oy + 11, ox + 11, oy + 11, H("#6E4222"));
            cv.Set(ox + 10, oy + 6, H("#FFD54F"));
            cv.Rect(ox + 3, oy, ox + 12, oy, H("#8A8A8A"));                         // door step
        }

        static void CenterCross(Canvas cv, int ox, int oy)
        {
            cv.Ellipse(ox + 8, oy + 8, 6.6f, 6.6f, Ink);
            cv.Ellipse(ox + 8, oy + 8, 5.8f, 5.8f, H("#FFFFFF"));
            cv.Rect(ox + 7, oy + 4, ox + 9, oy + 12, H("#E2504A"));
            cv.Rect(ox + 4, oy + 7, ox + 12, oy + 9, H("#E2504A"));
        }

        static void CenterDoor(Canvas cv, int ox, int oy, int f)
        {
            cv.Rect(ox + 2, oy, ox + 13, oy + 11, Ink);
            int open = f == 1 || f == 2 ? 1 : 0;   // glass doors breathe open a little
            cv.Rect(ox + 3, oy + 1, ox + 7 - open, oy + 10, H("#BFE6FF"));
            cv.Rect(ox + 8 + open, oy + 1, ox + 12, oy + 10, H("#BFE6FF"));
            cv.Line(ox + 4, oy + 7, ox + 5, oy + 9, H("#FFFFFF"));
            cv.Rect(ox + 2, oy, ox + 13, oy, H("#8A8A8A"));
        }

        static void MartSign(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 1, oy + 3, ox + 14, oy + 12, Ink);
            cv.Rect(ox + 2, oy + 4, ox + 13, oy + 11, H("#FFFFFF"));
            cv.Tri(ox + 8, oy + 5, ox + 4, oy + 8, ox + 12, oy + 8, H("#3F7EDC"));
            cv.Tri(ox + 4, oy + 8, ox + 12, oy + 8, ox + 8, oy + 11, H("#7AB0F5"));
            cv.Set(ox + 7, oy + 8, H("#FFFFFF"));
        }

        static void MartDoor(Canvas cv, int ox, int oy, int f)
        {
            cv.Rect(ox + 2, oy, ox + 13, oy + 11, Ink);
            int open = f == 1 || f == 2 ? 1 : 0;
            cv.Rect(ox + 3, oy + 1, ox + 7 - open, oy + 10, H("#BFE6FF"));
            cv.Rect(ox + 8 + open, oy + 1, ox + 12, oy + 10, H("#BFE6FF"));
            cv.Line(ox + 4, oy + 7, ox + 5, oy + 9, H("#FFFFFF"));
            cv.Rect(ox + 2, oy, ox + 13, oy, H("#8A8A8A"));
        }

        static void LabSign(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 1, oy + 3, ox + 14, oy + 12, Ink);
            cv.Rect(ox + 2, oy + 4, ox + 13, oy + 11, H("#FFFFFF"));
            cv.Rect(ox + 7, oy + 8, ox + 9, oy + 10, H("#90A4AE"));
            cv.Tri(ox + 4, oy + 4, ox + 12, oy + 4, ox + 8, oy + 9, H("#90A4AE"));
            cv.Tri(ox + 5, oy + 5, ox + 11, oy + 5, ox + 8, oy + 7.5f, H("#66BB6A"));
            cv.Set(ox + 10, oy + 10, H("#66BB6A")); cv.Set(ox + 11, oy + 11, H("#A5D6A7"));
        }

        static void GymEmblem(Canvas cv, string[] rows, int col, int r, int ox, int oy)
        {
            if (!(At(rows, col - 3, r) == 'Y' && At(rows, col + 3, r) == 'Y' && At(rows, col - 4, r) != 'Y' && At(rows, col + 4, r) != 'Y' && At(rows, col, r - 1) == 'Y' && At(rows, col, r - 2) != 'Y')) return;
            cv.Ellipse(ox + 8, oy + 8, 7.4f, 7.4f, Ink);
            cv.Ellipse(ox + 8, oy + 8, 6.5f, 6.5f, H("#FFD54F"));
            cv.Ellipse(ox + 8, oy + 8, 4.6f, 4.6f, H("#E53935"));
            cv.Tri(ox + 8, oy + 13, ox + 4, oy + 5, ox + 12, oy + 5, H("#FFD54F"));
        }

        static void GymPanel(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 5, oy + 4, ox + 10, oy + 10, Ink);
            cv.Rect(ox + 6, oy + 5, ox + 9, oy + 9, H("#7A68A6"));
            cv.Set(ox + 6, oy + 9, H("#B4A6DA"));
        }

        static void GymDoor(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 2, oy, ox + 13, oy + 11, Ink);
            cv.Rect(ox + 3, oy + 1, ox + 12, oy + 10, H("#8E80B8"));
            cv.Rect(ox + 7, oy + 1, ox + 8, oy + 10, H("#4E4270"));
            cv.Rect(ox + 2, oy, ox + 13, oy, H("#8A8A8A"));
        }

        // =============================== INTERIORS ===============================
        static void Floor(Canvas cv, int ox, int oy, int col, int r)
        {
            if (th.Wood)
            {
                // HGSS wooden floorboards: horizontal planks with staggered joints
                cv.Rect(ox, oy, ox + 15, oy + 15, th.Floor);
                for (int p = 0; p < 4; p++)
                {
                    int y = oy + p * 4;
                    cv.Rect(ox, y, ox + 15, y, th.FloorLine);
                    cv.Rect(ox, y + 3, ox + 15, y + 3, Lt(th.Floor, 0.12f));
                    int j = ((col * 3 + p * 5 + r * 2) % 4) * 4 + 1;
                    cv.Rect(ox + j, y, ox + j, y + 3, th.FloorLine);
                }
                return;
            }
            cv.Rect(ox, oy, ox + 15, oy + 15, th.Floor);
            cv.Rect(ox, oy, ox + 15, oy, th.FloorLine);
            cv.Rect(ox, oy, ox, oy + 15, th.FloorLine);
            if ((col + r) % 2 == 0) cv.Rect(ox + 6, oy + 6, ox + 9, oy + 9, th.FloorLine);
        }

        static void InWall(Canvas cv, string[] rows, int col, int r, int ox, int oy)
        {
            // a wall you look straight at (floor below it) vs the dark trim along the room's edges
            bool face = r + 1 < rows.Length && !In(At(rows, col, r + 1), "wObKzh");
            if (th.Wood)
            {
                if (!face)
                {
                    // top / side walls seen from above: dark wood trim
                    cv.Rect(ox, oy, ox + 15, oy + 15, H("#6E4A30"));
                    cv.Rect(ox, oy + 1, ox + 15, oy + 14, H("#8A5E3E"));
                    for (int y = 3; y < 16; y += 5) cv.Rect(ox, oy + y, ox + 15, oy + y, H("#7A5236"));
                    return;
                }
                // the wall you face: striped wallpaper over a wooden skirting board
                cv.Rect(ox, oy, ox + 15, oy + 15, th.WallC);
                for (int x = (col % 2) * 2; x < 16; x += 4) cv.Rect(ox + x, oy + 3, ox + x, oy + 13, Dk(th.WallC, 0.07f));
                cv.Rect(ox, oy + 14, ox + 15, oy + 15, H("#8A5E3E"));
                cv.Rect(ox, oy, ox + 15, oy + 2, H("#A06E46"));
                cv.Rect(ox, oy + 2, ox + 15, oy + 2, H("#C89060"));
                return;
            }
            cv.Rect(ox, oy, ox + 15, oy + 15, th.WallC);
            cv.Rect(ox, oy + 14, ox + 15, oy + 15, Mix((Color)th.WallC, Color.white, 0.25f));
            if (face) cv.Rect(ox, oy, ox + 15, oy + 1, Dk(th.WallC, 0.25f));
            if (face && th.Mart) { cv.Rect(ox, oy + 2, ox + 15, oy + 8, H("#F4F8FC")); cv.Rect(ox, oy + 8, ox + 15, oy + 9, H("#3F7EDC")); }
            if (face && th.WallC.Equals(H("#F2D4D2")))
            {
                // Rest Center: cream lower wall with a red stripe under the pink
                cv.Rect(ox, oy + 2, ox + 15, oy + 8, H("#FBF4EE"));
                cv.Rect(ox, oy + 8, ox + 15, oy + 9, H("#E2504A"));
            }
            if (face && (th.WallC.Equals(H("#150D26")) || th.WallC.Equals(H("#2A2338"))))
            {
                // Team Eventide's crescent banners on their walls
                if (col % 4 == 1)
                {
                    // a hanging violet banner with a pale crescent moon
                    cv.Rect(ox + 3, oy + 2, ox + 12, oy + 13, Ink);
                    cv.Rect(ox + 4, oy + 3, ox + 11, oy + 13, H("#3D2E6B"));
                    cv.Tri(ox + 4, oy + 3, ox + 7.5f, oy + 3, ox + 4, oy + 1, H("#3D2E6B"));
                    cv.Tri(ox + 11, oy + 3, ox + 7.5f, oy + 3, ox + 11, oy + 1, H("#3D2E6B"));
                    cv.Ellipse(ox + 7.5f, oy + 8.5f, 3.4f, 3.4f, H("#E6DDF5"));
                    cv.Ellipse(ox + 9f, oy + 9.4f, 3f, 3f, H("#3D2E6B"));
                    cv.Rect(ox + 3, oy + 13, ox + 12, oy + 13, H("#B39DDB"));
                }
            }
        }

        static void InWindow(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 2, oy + 4, ox + 13, oy + 13, Ink);
            cv.Rect(ox + 3, oy + 5, ox + 12, oy + 12, H("#9AD4FA"));
            cv.Rect(ox + 3, oy + 5, ox + 12, oy + 7, H("#B8E6A0"));      // a glimpse of garden
            cv.Line(ox + 4, oy + 9, ox + 6, oy + 11, H("#FFFFFF"));
            cv.Rect(ox + 2, oy + 10, ox + 4, oy + 13, H("#E88A9A")); cv.Rect(ox + 11, oy + 10, ox + 13, oy + 13, H("#E88A9A"));   // curtains
            cv.Rect(ox + 1, oy + 3, ox + 14, oy + 3, H("#A06E46"));
        }

        static void Bookshelf(Canvas cv, int ox, int oy, int col)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, Ink);
            cv.Rect(ox + 1, oy + 1, ox + 14, oy + 15, H("#8A5A34"));
            Color32[] books = { H("#E53935"), H("#1E88E5"), H("#43A047"), H("#FDD835"), H("#8E24AA"), H("#FB8C00") };
            for (int shelf = 0; shelf < 3; shelf++)
            {
                int y = oy + 2 + shelf * 5;
                cv.Rect(ox + 2, y - 1, ox + 13, y - 1, H("#5E3C22"));
                for (int x = 0; x < 6; x++)
                {
                    var bc = books[(x + col + shelf) % books.Length];
                    int top = y + 3 - ((x + col + shelf) % 2);
                    cv.Rect(ox + 2 + x * 2, y, ox + 3 + x * 2, top, bc);
                    cv.Set(ox + 2 + x * 2, top, Lt(bc, 0.35f));
                }
            }
        }

        static void Counter(Canvas cv, int ox, int oy, int col, bool leftEnd, bool rightEnd)
        {
            cv.Rect(ox, oy, ox + 15, oy + 9, Ink);
            cv.Rect(ox, oy + 1, ox + 15, oy + 6, H("#F4F2EC"));                 // cupboard fronts
            cv.Rect(ox + 7, oy + 1, ox + 8, oy + 6, H("#C8C4BA"));
            cv.Set(ox + 6, oy + 4, H("#8A8A8A")); cv.Set(ox + 9, oy + 4, H("#8A8A8A"));
            cv.Rect(ox, oy + 7, ox + 15, oy + 9, H("#B8B4AC"));                 // worktop
            cv.Rect(ox, oy + 9, ox + 15, oy + 9, H("#D8D4CC"));
            if (col % 3 == 0) { cv.Ellipse(ox + 5, oy + 8, 2, 1, Ink); cv.Ellipse(ox + 11, oy + 8, 2, 1, Ink); }   // stove rings
            else if (col % 3 == 1) { cv.Rect(ox + 4, oy + 8, ox + 11, oy + 9, H("#7AA8C8")); cv.Rect(ox + 9, oy + 9, ox + 10, oy + 12, H("#A0A0A0")); }   // sink + tap
            if (leftEnd) cv.Rect(ox, oy, ox, oy + 9, Ink);
            if (rightEnd) cv.Rect(ox + 15, oy, ox + 15, oy + 9, Ink);
        }

        static void Machine(Canvas cv, int ox, int oy, int f, int col)
        {
            cv.Rect(ox, oy, ox + 15, oy + 15, Ink);
            cv.Rect(ox + 1, oy + 1, ox + 14, oy + 14, H("#B0BEC5"));
            cv.Rect(ox + 3, oy + 7, ox + 12, oy + 12, H("#263238"));
            Color32 screen = (f + col) % 2 == 0 ? H("#4DD0E1") : H("#80DEEA");
            cv.Rect(ox + 4, oy + 8, ox + 11, oy + 11, screen);
            cv.Set(ox + 4, oy + 3, H("#E53935")); cv.Set(ox + 7, oy + 3, (f % 2 == 0) ? H("#66BB6A") : H("#1B5E20")); cv.Set(ox + 10, oy + 3, H("#FDD835"));
        }

        // part 0/1/2 = left/middle/right of the table; each holds one starter's orb
        static void StarterTable(Canvas cv, int ox, int oy, int part)
        {
            cv.Rect(ox, oy + 3, ox + 15, oy + 13, Ink);
            cv.Rect(ox, oy + 4, ox + 15, oy + 12, H("#B07A44"));
            cv.Rect(ox, oy + 4, ox + 15, oy + 5, H("#7A5128"));
            if (part == 0) { cv.Rect(ox + 1, oy, ox + 3, oy + 4, Ink); cv.Rect(ox + 2, oy, ox + 2, oy + 3, H("#6B4423")); }
            if (part == 2) { cv.Rect(ox + 12, oy, ox + 14, oy + 4, Ink); cv.Rect(ox + 13, oy, ox + 13, oy + 3, H("#6B4423")); }
            Color32 c = part == 0 ? H("#F07A2A") : part == 1 ? H("#3D8BFF") : H("#4CAF50");
            cv.Ellipse(ox + 8, oy + 9, 4.2f, 4.2f, Ink);
            cv.Ellipse(ox + 8, oy + 9, 3.5f, 3.5f, c);
            cv.Ellipse(ox + 7, oy + 10, 1.2f, 1, H("#FFFFFF"));
            cv.Rect(ox + 5, oy + 8, ox + 11, oy + 8, H("#D9DEE6"));
        }

        static void Table(Canvas cv, int ox, int oy, bool leftEnd, bool rightEnd)
        {
            cv.Rect(ox, oy + 1, ox + 15, oy + 2, new Color32(30, 20, 10, 60));   // shadow
            cv.Rect(ox, oy + 4, ox + 15, oy + 14, Ink);
            cv.Rect(ox, oy + 6, ox + 15, oy + 13, H("#C28A50"));
            cv.Rect(ox, oy + 12, ox + 15, oy + 13, H("#DAA468"));
            cv.Rect(ox, oy + 5, ox + 15, oy + 5, H("#8A5A30"));
            if (leftEnd) { cv.Rect(ox, oy + 4, ox, oy + 14, Ink); cv.Rect(ox + 1, oy, ox + 3, oy + 4, Ink); cv.Rect(ox + 2, oy, ox + 2, oy + 3, H("#8A5A30")); }
            if (rightEnd) { cv.Rect(ox + 15, oy + 4, ox + 15, oy + 14, Ink); cv.Rect(ox + 12, oy, ox + 14, oy + 4, Ink); cv.Rect(ox + 13, oy, ox + 13, oy + 3, H("#8A5A30")); }
            if (leftEnd && !rightEnd) { cv.Ellipse(ox + 10, oy + 10, 2.5f, 1.6f, H("#FFFFFF")); cv.Ellipse(ox + 10, oy + 10, 1.5f, 0.9f, H("#E8C8A0")); }   // a plate
        }

        static void Chair(Canvas cv, int ox, int oy, bool facingTable)
        {
            cv.Rect(ox + 4, oy + 1, ox + 11, oy + 1, new Color32(30, 20, 10, 60));
            cv.Rect(ox + 4, oy + 2, ox + 11, oy + 9, Ink);
            cv.Rect(ox + 5, oy + 5, ox + 10, oy + 8, H("#B07A44"));
            cv.Rect(ox + 5, oy + 3, ox + 5, oy + 4, H("#7A5128")); cv.Rect(ox + 10, oy + 3, ox + 10, oy + 4, H("#7A5128"));
            if (!facingTable) { cv.Rect(ox + 4, oy + 8, ox + 11, oy + 13, Ink); cv.Rect(ox + 5, oy + 9, ox + 10, oy + 12, H("#C28A50")); }
        }

        static void TV(Canvas cv, int ox, int oy, int f)
        {
            cv.Rect(ox + 1, oy + 1, ox + 14, oy + 1, new Color32(30, 20, 10, 60));
            cv.Rect(ox + 1, oy + 2, ox + 14, oy + 5, Ink); cv.Rect(ox + 2, oy + 3, ox + 13, oy + 4, H("#8A5A30"));   // stand
            cv.Rect(ox + 2, oy + 5, ox + 13, oy + 14, Ink);
            cv.Rect(ox + 3, oy + 6, ox + 12, oy + 13, H("#505058"));
            cv.Rect(ox + 4, oy + 7, ox + 11, oy + 12, f % 2 == 0 ? H("#78C0F0") : H("#90D0F8"));
            cv.Line(ox + 5, oy + 10, ox + 6, oy + 11, H("#FFFFFF"));
        }

        // ---- Rest Center furniture ----
        // The healing machine on the back wall: a tray with six orb slots and a little screen.
        static void HealMachine(Canvas cv, int ox, int oy, int f)
        {
            cv.Rect(ox + 1, oy + 1, ox + 14, oy + 14, Ink);
            cv.Rect(ox + 2, oy + 2, ox + 13, oy + 13, H("#ECEFF1"));
            cv.Rect(ox + 2, oy + 2, ox + 13, oy + 3, H("#B0BEC5"));
            cv.Rect(ox + 4, oy + 10, ox + 11, oy + 12, H("#263238"));          // screen
            cv.Rect(ox + 5, oy + 11, ox + 10, oy + 11, f % 2 == 0 ? H("#69F0AE") : H("#B9F6CA"));
            cv.Rect(ox + 3, oy + 4, ox + 12, oy + 8, H("#90A4AE"));            // the orb tray
            for (int i = 0; i < 6; i++)
            {
                cv.Ellipse(ox + 4.5f + (i % 3) * 3.5f, oy + 5.2f + (i / 3) * 2.2f, 1.2f, 0.9f, H("#546E7A"));
            }
            cv.Set(ox + 12, oy + 12, H("#E53935"));
        }

        // The front desk: a white worktop over a red panel with a white stripe.
        static void FrontDesk(Canvas cv, int ox, int oy, bool leftEnd, bool rightEnd)
        {
            cv.Rect(ox, oy + 1, ox + 15, oy + 15, Ink);
            cv.Rect(ox, oy + 2, ox + 15, oy + 9, th.Mart ? H("#3F7EDC") : H("#E2504A"));               // front panel
            cv.Rect(ox, oy + 5, ox + 15, oy + 6, H("#FFFFFF"));
            cv.Rect(ox, oy + 2, ox + 15, oy + 2, th.Mart ? H("#2C5AA8") : H("#B23A35"));
            cv.Rect(ox, oy + 10, ox + 15, oy + 14, H("#FBF7F2"));             // worktop
            cv.Rect(ox, oy + 10, ox + 15, oy + 10, H("#D9CFC6"));
            cv.Ellipse(ox + 8, oy + 12, 3f, 1f, new Color32(0, 0, 0, 20));
            if (leftEnd) cv.Rect(ox, oy + 1, ox, oy + 15, Ink);
            if (rightEnd) cv.Rect(ox + 15, oy + 1, ox + 15, oy + 15, Ink);
        }

        // a standing Mart shelf, stocked with little boxes and bottles
        static readonly string[] ShelfGoods = { "#E53935", "#1E88E5", "#43A047", "#FDD835", "#8E24AA", "#FB8C00", "#00ACC1", "#F06292" };
        static void Shelf(Canvas cv, int ox, int oy, int col, int r)
        {
            cv.Rect(ox + 1, oy, ox + 14, oy + 1, new Color32(0, 0, 0, 60));
            cv.Rect(ox, oy + 1, ox + 15, oy + 15, Ink);
            cv.Rect(ox + 1, oy + 2, ox + 14, oy + 14, H("#B0BEC5"));
            for (int shelf = 0; shelf < 2; shelf++)
            {
                int y = oy + 3 + shelf * 6;
                cv.Rect(ox + 1, y, ox + 14, y, H("#78909C"));
                for (int k = 0; k < 4; k++)
                {
                    var c = H(ShelfGoods[(col * 3 + r * 5 + shelf * 2 + k) % ShelfGoods.Length]);
                    int x = ox + 2 + k * 3, top = y + 4 - ((col + k + shelf) % 2);
                    cv.Rect(x, y + 1, x + 1, top, c);
                    cv.Set(x, top, Mix(c, Color.white, 0.4f));
                }
            }
            cv.Rect(ox + 1, oy + 14, ox + 14, oy + 14, H("#CFD8DC"));
        }

        static void PCTerminal(Canvas cv, int ox, int oy, int f)
        {
            cv.Ellipse(ox + 8, oy + 1.5f, 5.5f, 1.3f, new Color32(30, 20, 10, 60));
            cv.Rect(ox + 2, oy + 1, ox + 13, oy + 14, Ink);
            cv.Rect(ox + 3, oy + 2, ox + 12, oy + 13, H("#CFD8DC"));
            cv.Rect(ox + 4, oy + 7, ox + 11, oy + 12, H("#1A237E"));             // screen
            cv.Rect(ox + 5, oy + 8, ox + 10, oy + 11, f % 2 == 0 ? H("#42A5F5") : H("#64B5F6"));
            cv.Rect(ox + 5, oy + 10, ox + 8, oy + 10, H("#E3F2FD"));
            cv.Rect(ox + 4, oy + 3, ox + 11, oy + 5, H("#90A4AE"));              // keyboard
            for (int x = 5; x < 11; x += 2) cv.Set(ox + x, oy + 4, H("#ECEFF1"));
        }

        static void Bench(Canvas cv, int ox, int oy, bool leftEnd, bool rightEnd)
        {
            cv.Ellipse(ox + 8, oy + 2, 8f, 1.4f, new Color32(30, 20, 10, 50));
            cv.Rect(ox, oy + 3, ox + 15, oy + 11, Ink);
            cv.Rect(ox, oy + 7, ox + 15, oy + 10, H("#E57373"));                // cushion
            cv.Rect(ox, oy + 10, ox + 15, oy + 10, H("#EF9A9A"));
            cv.Rect(ox, oy + 4, ox + 15, oy + 6, H("#A1663E"));                 // wooden frame
            if (leftEnd) { cv.Rect(ox, oy + 3, ox + 1, oy + 12, Ink); cv.Rect(ox + 2, oy + 1, ox + 3, oy + 3, Ink); }
            if (rightEnd) { cv.Rect(ox + 14, oy + 3, ox + 15, oy + 12, Ink); cv.Rect(ox + 12, oy + 1, ox + 13, oy + 3, Ink); }
        }

        static void Plant(Canvas cv, int ox, int oy)
        {
            cv.Ellipse(ox + 8, oy + 1.5f, 4.5f, 1.2f, new Color32(30, 20, 10, 70));
            cv.Rect(ox + 4, oy + 1, ox + 11, oy + 6, Ink);
            cv.Rect(ox + 5, oy + 2, ox + 10, oy + 5, H("#C8643A"));
            cv.Rect(ox + 5, oy + 5, ox + 10, oy + 5, H("#E08A5A"));
            cv.Ellipse(ox + 8, oy + 10, 6f, 5f, Ink);
            cv.Ellipse(ox + 8, oy + 10, 5f, 4.2f, H("#3E8E44"));
            cv.Ellipse(ox + 6, oy + 11.5f, 2.4f, 2f, H("#62B456")); cv.Ellipse(ox + 10.5f, oy + 10, 2f, 1.6f, H("#62B456"));
            cv.Set(ox + 6, oy + 12, H("#A2DE84"));
        }

        static void Bed(Canvas cv, int ox, int oy, bool head, int col)
        {
            int bk = ((col % 3) + 3) % 3;
            Color32 blanket = bk == 0 ? H("#E06A7A") : bk == 1 ? H("#6A9AE0") : H("#7AC46A");
            if (head)
            {
                cv.Rect(ox + 1, oy, ox + 14, oy + 15, Ink);
                cv.Rect(ox + 2, oy + 12, ox + 13, oy + 14, H("#9A6234"));              // headboard
                cv.Rect(ox + 2, oy, ox + 13, oy + 11, H("#FFFFFF"));
                cv.Rect(ox + 4, oy + 6, ox + 11, oy + 10, H("#F4F0E8")); cv.Rect(ox + 4, oy + 6, ox + 11, oy + 6, H("#D8D0C4"));   // pillow
                cv.Rect(ox + 2, oy, ox + 13, oy + 3, blanket);
                cv.Rect(ox + 2, oy + 3, ox + 13, oy + 3, Lt(blanket, 0.4f));
            }
            else
            {
                cv.Rect(ox + 1, oy + 1, ox + 14, oy + 15, Ink);
                cv.Rect(ox + 2, oy + 2, ox + 13, oy + 15, blanket);
                cv.Rect(ox + 2, oy + 2, ox + 13, oy + 3, Dk(blanket, 0.25f));
                cv.Line(ox + 4, oy + 12, ox + 7, oy + 9, Dk(blanket, 0.15f));
                cv.Rect(ox + 1, oy, ox + 14, oy, new Color32(30, 20, 10, 60));
            }
        }

        static void Rug(Canvas cv, int ox, int oy, bool up, bool down, bool left, bool right)
        {
            Color32 body = H("#C85050"), border = H("#F0C860"), dark = H("#A03C3C");
            cv.Rect(ox, oy, ox + 15, oy + 15, body);
            for (int y = 2; y < 16; y += 4) for (int x = (y / 4 % 2) * 2; x < 16; x += 4) cv.Set(ox + x, oy + y, dark);
            if (up) { cv.Rect(ox, oy + 13, ox + 15, oy + 14, border); cv.Rect(ox, oy + 15, ox + 15, oy + 15, dark); }
            if (down) { cv.Rect(ox, oy + 1, ox + 15, oy + 2, border); cv.Rect(ox, oy, ox + 15, oy, dark); }
            if (left) { cv.Rect(ox + 1, oy, ox + 2, oy + 15, border); cv.Rect(ox, oy, ox, oy + 15, dark); }
            if (right) { cv.Rect(ox + 13, oy, ox + 14, oy + 15, border); cv.Rect(ox + 15, oy, ox + 15, oy + 15, dark); }
        }

        static void Statue(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 2, oy, ox + 13, oy + 5, Ink);
            cv.Rect(ox + 3, oy + 1, ox + 12, oy + 4, H("#8A8A8A"));
            cv.Ellipse(ox + 8, oy + 9, 4.8f, 5.6f, Ink);
            cv.Ellipse(ox + 8, oy + 9, 4f, 4.8f, H("#B8B8B8"));
            cv.Ellipse(ox + 8, oy + 14, 3.4f, 2.4f, Ink);
            cv.Ellipse(ox + 8, oy + 14, 2.6f, 1.8f, H("#C8C8C8"));
            cv.Set(ox + 7, oy + 10, H("#555555")); cv.Set(ox + 9, oy + 10, H("#555555")); cv.Set(ox + 6, oy + 11, H("#E8E8E8"));
        }

        static void Stairs(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 1, oy, ox + 14, oy + 15, Ink);
            for (int st = 0; st < 5; st++)
            {
                int y = oy + 1 + st * 3;
                Color32 c = Lt(th.Floor, 0.08f * (4 - st));
                cv.Rect(ox + 2, y, ox + 13, y + 1, c);
                cv.Rect(ox + 2, y + 2, ox + 13, y + 2, Dk(th.Floor, 0.3f));
            }
            cv.Rect(ox + 1, oy, ox + 1, oy + 15, H("#8A8A9A")); cv.Rect(ox + 14, oy, ox + 14, oy + 15, H("#8A8A9A"));   // rails
        }

        static void Crate(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 1, oy + 1, ox + 14, oy + 1, new Color32(0, 0, 0, 70));
            cv.Rect(ox + 1, oy + 2, ox + 14, oy + 14, Ink);
            cv.Rect(ox + 2, oy + 3, ox + 13, oy + 13, H("#A87A48"));
            cv.Rect(ox + 2, oy + 3, ox + 13, oy + 4, H("#8A5E34")); cv.Rect(ox + 2, oy + 12, ox + 13, oy + 13, H("#C49460"));
            cv.Line(ox + 3, oy + 4, ox + 12, oy + 12, H("#7A5028")); cv.Line(ox + 3, oy + 12, ox + 12, oy + 4, H("#7A5028"));
            cv.Rect(ox + 6, oy + 7, ox + 9, oy + 9, H("#5E35B1"));   // Eventide's crescent stamp
            cv.Set(ox + 7, oy + 8, H("#D1C4E9"));
        }

        // a cage on the wall with a frightened little MonCub inside (until the cages are opened)
        static void Cage(Canvas cv, int ox, int oy, int col, int f)
        {
            cv.Rect(ox + 1, oy, ox + 14, oy + 13, Ink);
            cv.Rect(ox + 2, oy + 1, ox + 13, oy + 12, H("#1E1A2A"));
            int blink = (f + col) % 4 == 0 ? 0 : 1;
            cv.Ellipse(ox + 8, oy + 5, 3.5f, 3f, H("#3949AB"));
            if (blink == 1) { cv.Set(ox + 7, oy + 6, H("#FFFFFF")); cv.Set(ox + 9, oy + 6, H("#FFFFFF")); }
            for (int x = 3; x < 14; x += 3) cv.Rect(ox + x, oy + 1, ox + x, oy + 12, H("#9E9EAE"));
            cv.Rect(ox + 2, oy + 12, ox + 13, oy + 12, H("#9E9EAE")); cv.Rect(ox + 2, oy + 1, ox + 13, oy + 1, H("#9E9EAE"));
        }

        static void Mat(Canvas cv, int ox, int oy)
        {
            cv.Rect(ox + 1, oy + 1, ox + 14, oy + 11, Ink);
            cv.Rect(ox + 2, oy + 2, ox + 13, oy + 10, H("#B23434"));
            cv.Rect(ox + 4, oy + 4, ox + 11, oy + 8, H("#D64545"));
            for (int x = 3; x < 13; x += 2) cv.Set(ox + x, oy + 3, H("#E87070"));
        }

        // =============================== PEOPLE ===============================
        public const int PersonH = 22;   // people are 16 x 22: a big head on a small body, like the Gen 4 overworld

        // facing: 0 down, 1 up, 2 side (flip for left). frame: 0 stand, 1 & 2 walking steps.
        public static Texture2D Person(int facing, int frame, Color cap, Color shirt, Color hair, bool hasCap, bool longHair = false)
        {
            var cv = new Canvas(16, PersonH);
            Color32 skin = H("#F6CCA0"), skinD = H("#E0A878"), pants = H("#3A4A7A"), pantsD = H("#2A3458"), shoe = H("#4A3428");
            Color32 capC = cap, capD = Mix(cap, Color.black, 0.3f), capL = Mix(cap, Color.white, 0.3f);
            Color32 shirtC = shirt, shirtD = Mix(shirt, Color.black, 0.25f), shirtL = Mix(shirt, Color.white, 0.25f);
            Color32 hairC = hair, hairD = Mix(hair, Color.black, 0.3f);
            bool side = facing == 2;

            // legs and shoes. Side view: on a stride the front leg reaches forward and the back leg
            // pushes back, and the two strides swap which leg is in front (lighter = near leg).
            int lA = frame == 1 ? 1 : 0, lB = frame == 2 ? 1 : 0;
            if (side)
            {
                if (frame == 0)
                {
                    cv.Rect(6, 1, 9, 4, pants); cv.Rect(7, 1, 7, 4, pantsD); cv.Rect(6, 0, 10, 1, shoe);
                }
                else
                {
                    Color32 nearC = frame == 1 ? pants : pantsD, farC = frame == 1 ? pantsD : pants;
                    // back leg (angled back), then front leg (angled forward, foot lifted at the heel)
                    cv.Rect(4, 1, 5, 2, farC); cv.Rect(5, 3, 6, 4, farC); cv.Rect(3, 0, 5, 1, shoe);
                    cv.Rect(10, 1, 11, 2, nearC); cv.Rect(9, 3, 10, 4, nearC); cv.Rect(10, 0, 12, 1, shoe);
                    cv.Rect(7, 4, 8, 4, pantsD);
                }
            }
            else
            {
                // front/back stride: the stepping leg is lifted and tucked in (2px), the other leg plants wide
                if (frame == 0)
                {
                    cv.Rect(5, 1, 7, 4, pants); cv.Rect(5, 0, 7, 1, shoe);
                    cv.Rect(9, 1, 11, 4, pants); cv.Rect(9, 0, 11, 1, shoe);
                }
                else
                {
                    bool leftLifted = frame == 1;
                    int lx = leftLifted ? 5 : 9, px = leftLifted ? 9 : 5;
                    cv.Rect(px, 1, px + 2, 4, pants); cv.Rect(px + (leftLifted ? 0 : -1), 0, px + (leftLifted ? 3 : 2), 1, shoe);   // planted foot, splayed out
                    cv.Rect(lx + (leftLifted ? 1 : 0), 3, lx + (leftLifted ? 2 : 1), 4, pantsD); cv.Rect(lx + (leftLifted ? 1 : 0), 2, lx + (leftLifted ? 2 : 1), 2, shoe);  // lifted foot, tucked under
                }
                cv.Rect(7, 3, 9, 4, pantsD);
            }

            // everything above the legs is drawn on its own layer, then dropped 1px on stride frames
            // (the little bob every step that makes Gen 4/5 walking look bouncy)
            var leg = cv;
            cv = new Canvas(16, PersonH);
            // body
            cv.Rect(4, 5, 11, 10, shirtC);
            cv.Rect(4, 5, 11, 5, shirtD);
            cv.Rect(5, 9, 10, 10, shirtL);
            if (!side)
            {
                int aA = frame == 1 ? 2 : frame == 2 ? -2 : 0;   // arms swing opposite the legs
                cv.Rect(3, 6 + aA, 3, 9 + aA, shirtD); cv.Set(3, 5 + aA, skin);
                cv.Rect(12, 6 - aA, 12, 9 - aA, shirtD); cv.Set(12, 5 - aA, skin);
            }
            else
            {
                int aA = frame == 1 ? -1 : frame == 2 ? 1 : 0;
                cv.Rect(8 + aA, 6, 9 + aA, 9, shirtD); cv.Set(8 + aA, 5, skin);
            }

            // big round head (a touch narrower from the side, so the face stays a smooth oval)
            if (side) { cv.Ellipse(7.8f, 15.3f, 6.1f, 5.7f, skin); cv.Ellipse(11.6f, 13.6f, 2.6f, 2.2f, skin); }   // round cheek
            else cv.Ellipse(8, 15.5f, 6.4f, 5.6f, skin);
            if (!side) cv.EllipseIf(8f, 11.2f, 4.6f, 1.3f, skinD, skin);   // soft, curved chin shadow
            else cv.EllipseIf(9.6f, 10.9f, 2.6f, 0.9f, skinD, skin);

            if (facing == 1)
            {
                // back of the head: all hair (and cap)
                cv.Ellipse(8, 15.5f, 6.4f, 5.6f, hairC);
                cv.Ellipse(8, 13f, 5f, 2.2f, hairD);
                if (hasCap) { cv.Ellipse(8, 17.5f, 6.4f, 3.6f, capC); cv.Rect(3, 16, 12, 16, capD); cv.Ellipse(8, 19f, 2.4f, 1.2f, capL); }
            }
            else if (!side)
            {
                if (hasCap)
                {
                    cv.Ellipse(8, 18f, 6.6f, 3.8f, capC);
                    cv.Rect(2, 15, 13, 16, capD);                 // brim
                    cv.Rect(3, 16, 12, 16, capC);
                    cv.Ellipse(8, 19.5f, 2.2f, 1.1f, capL);
                    cv.Rect(2, 13, 3, 15, hairC); cv.Rect(12, 13, 13, 15, hairC);
                }
                else
                {
                    cv.Ellipse(8, 18f, 6.6f, 3.8f, hairC);
                    cv.Rect(2, 12, 3, 17, hairC); cv.Rect(12, 12, 13, 17, hairC);
                    cv.Rect(4, 15, 6, 16, hairC); cv.Rect(9, 15, 11, 16, hairC);   // fringe
                    cv.Ellipse(6, 19.5f, 2f, 0.9f, Mix(hair, Color.white, 0.35f));
                }
                // eyes
                cv.Rect(5, 12, 5, 14, Ink); cv.Rect(10, 12, 10, 14, Ink);
                cv.Set(5, 14, H("#FFFFFF")); cv.Set(10, 14, H("#FFFFFF"));
                cv.Set(4, 12, H("#F2A0A0")); cv.Set(11, 12, H("#F2A0A0"));   // rosy cheeks
            }
            else
            {
                // side view (facing right): a round face, hair curving round the back of the head, a small ear
                cv.EllipseIf(4.6f, 16.2f, 4.4f, 5.2f, hairC, skin);          // hair over the back half of the head
                cv.EllipseIf(3.6f, 14.2f, 2.6f, 2.6f, hairD, hairC);         // shading at the nape
                cv.Set(7, 13, skinD); cv.Set(7, 14, skinD); cv.Set(8, 14, skin);   // ear
                if (hasCap)
                {
                    cv.Ellipse(7.4f, 18.6f, 6.2f, 3.4f, capC);
                    cv.Ellipse(6.6f, 20f, 2f, 0.8f, capL);
                    cv.Ellipse(12.6f, 16.3f, 2.4f, 0.95f, capD);             // short, rounded bill
                    cv.Rect(3, 16, 9, 16, capD);                             // band where the cap meets the hair
                }
                else
                {
                    cv.Ellipse(7.4f, 18f, 6.2f, 3.8f, hairC);
                    cv.Ellipse(11.3f, 16.2f, 2f, 1.2f, hairC);                // a little fringe over the forehead
                    cv.Ellipse(6.4f, 19.5f, 2f, 0.9f, Mix(hair, Color.white, 0.35f));
                }
                cv.Rect(11, 13, 11, 14, Ink); cv.Set(11, 15, Ink); cv.Set(11, 14, H("#FFFFFF"));   // eye
                cv.Set(12, 12, H("#F2A0A0")); cv.Set(13, 12, H("#F2A0A0"));                    // rosy cheek
            }

            if (longHair)   // hair down to the shoulders
            {
                if (facing == 1) cv.Rect(3, 8, 12, 11, hairC);
                else if (!side) { cv.Rect(2, 8, 3, 14, hairC); cv.Rect(12, 8, 13, 14, hairC); }
                else cv.Rect(2, 8, 5, 14, hairC);
            }
            int bob = frame == 0 ? 0 : -1;
            for (int y = 0; y < PersonH; y++)
                for (int x = 0; x < 16; x++)
                {
                    var c = cv.Get(x, y);
                    if (c.a > 0 && y + bob >= 0) leg.Set(x, y + bob, c);
                }
            cv = leg;
            cv.Outline(Ink);
            // a soft shadow under the feet
            for (int x = 3; x <= 12; x++) if (cv.Get(x, 0).a == 0) cv.Set(x, 0, new Color32(0, 0, 0, 70));
            return cv.ToTexture();
        }
    }
}
