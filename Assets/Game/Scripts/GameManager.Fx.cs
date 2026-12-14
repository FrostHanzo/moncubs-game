using System.Collections;
using System.Collections.Generic;
using UnityEngine;

namespace MonsterGame
{
    // Battle animations, modelled on how Gen 1-5 games animate moves:
    // contact moves lunge and leave an impact star, projectiles fly across,
    // beams charge then fire, weather-style moves rain onto the target,
    // Earthquake-style moves shake the screen, and fainted MonCubs sink out of sight.
    public partial class GameManager
    {
        enum Fx
        {
            Tackle, Slam, Charge, Bite, Claw, Punch, Kick, Peck, Whip, Sting,
            Projectile, Spray, Beam, Bolt, Rain, Burst, Wave, Quake, Rocks,
            Gust, Cloud, Psychic, Shadow, Sparkle, Dig, Dive, Ambush, Spin, Buff
        }

        class FxSpec
        {
            public Fx Kind;
            public Color A, B;     // main and accent colour
            public int Count;      // particles, where it matters
            public float Size;     // 1 = normal
            public bool Big;       // screen flash / extra shake
        }

        // Each move's animation. Anything not listed falls back to one based on its type.
        static readonly Dictionary<string, FxSpec> MoveFx = new Dictionary<string, FxSpec>();

        static void AddFx(string move, Fx kind, string a, string b, int count = 6, float size = 1f, bool big = false)
        {
            MoveFx[move] = new FxSpec { Kind = kind, A = Dex.Hex(a), B = Dex.Hex(b), Count = count, Size = size, Big = big };
        }

        static void BuildMoveFx()
        {
            if (MoveFx.Count > 0) return;
            // Normal
            AddFx("Tackle", Fx.Tackle, "#FFFFFF", "#FFE082");
            AddFx("Quick Bite", Fx.Bite, "#FFFFFF", "#E0E0E0");
            AddFx("Fluff Slam", Fx.Slam, "#FFFFFF", "#FFE082", size: 1.2f);
            AddFx("Crash Charge", Fx.Charge, "#FFFFFF", "#FFD54F", big: true);
            // Fire
            AddFx("Ember", Fx.Projectile, "#FF7A1A", "#FFD54F", 3);
            AddFx("Heat Puff", Fx.Spray, "#FF5722", "#FFC107", 18);
            AddFx("Flare Dash", Fx.Charge, "#FF5722", "#FFC107");
            AddFx("Inferno Burst", Fx.Burst, "#FF3D00", "#FFD54F", 16, 1.4f, true);
            // Water
            AddFx("Bubble Jet", Fx.Projectile, "#8FD3FF", "#FFFFFF", 6, 0.9f);
            AddFx("Splash Shot", Fx.Spray, "#3D8BFF", "#BBDEFB", 20);
            AddFx("Tide Crash", Fx.Charge, "#2979FF", "#B3E5FC");
            AddFx("Torrent Wave", Fx.Wave, "#1E88E5", "#E3F2FD", big: true);
            // Grass
            AddFx("Vine Lash", Fx.Whip, "#43A047", "#A5D6A7");
            AddFx("Seed Pelt", Fx.Projectile, "#8D6E63", "#C5E1A5", 8, 0.6f);
            AddFx("Thorn Storm", Fx.Gust, "#66BB6A", "#C5E1A5", 14);
            AddFx("Bloom Beam", Fx.Beam, "#76FF03", "#FFFDE7", size: 1.3f, big: true);
            // Electric
            AddFx("Spark", Fx.Charge, "#FFEB3B", "#FFFFFF");
            AddFx("Static Zap", Fx.Bolt, "#FFEB3B", "#FFFFFF", size: 0.7f);
            AddFx("Volt Charge", Fx.Charge, "#FFD600", "#FFFFFF", big: true);
            AddFx("Thunder Crash", Fx.Bolt, "#FFEB3B", "#FFFFFF", size: 1.4f, big: true);
            // Ice
            AddFx("Frost Nip", Fx.Bite, "#B3E5FC", "#FFFFFF");
            AddFx("Ice Shard", Fx.Projectile, "#81D4FA", "#FFFFFF", 4, 0.8f);
            AddFx("Hail Storm", Fx.Rain, "#E1F5FE", "#81D4FA", 22, 0.8f);
            AddFx("Glacier Crush", Fx.Rocks, "#B3E5FC", "#FFFFFF", 5, 1.3f, true);
            // Fighting
            AddFx("Jab", Fx.Punch, "#FFCC80", "#FFFFFF", size: 0.8f);
            AddFx("Low Kick", Fx.Kick, "#FFCC80", "#FFFFFF");
            AddFx("Power Punch", Fx.Punch, "#FF8A65", "#FFFFFF", size: 1.2f);
            AddFx("Mega Strike", Fx.Punch, "#FF5722", "#FFFFFF", size: 1.5f, big: true);
            // Poison
            AddFx("Toxic Sting", Fx.Sting, "#AB47BC", "#E1BEE7", 3);
            AddFx("Sludge Toss", Fx.Projectile, "#8E24AA", "#CE93D8", 2, 1.4f);
            AddFx("Venom Fang", Fx.Bite, "#BA68C8", "#FFFFFF");
            AddFx("Miasma", Fx.Cloud, "#7B1FA2", "#CE93D8", 12, 1.3f, true);
            // Ground
            AddFx("Mud Slap", Fx.Spray, "#795548", "#BCAAA4", 14);
            AddFx("Dig Strike", Fx.Dig, "#8D6E63", "#D7CCC8", 10);
            AddFx("Sand Burst", Fx.Gust, "#D7B56D", "#F5E6C4", 18);
            AddFx("Earth Rumble", Fx.Quake, "#8D6E63", "#D7CCC8", 14, 1f, true);
            // Flying
            AddFx("Peck", Fx.Peck, "#FFFFFF", "#FFE082");
            AddFx("Gust", Fx.Gust, "#FFFFFF", "#E3F2FD", 12);
            AddFx("Wing Slash", Fx.Claw, "#E3F2FD", "#FFFFFF");
            AddFx("Sky Dive", Fx.Dive, "#FFFFFF", "#B3E5FC", big: true);
            // Psychic
            AddFx("Mind Poke", Fx.Psychic, "#F06292", "#F8BBD0", 3, 0.7f);
            AddFx("Psi Wave", Fx.Psychic, "#EC407A", "#F8BBD0", 5);
            AddFx("Dream Pulse", Fx.Psychic, "#BA68C8", "#F8BBD0", 6, 1.2f);
            AddFx("Mind Blast", Fx.Psychic, "#E91E63", "#FFFFFF", 8, 1.4f, true);
            // Bug
            AddFx("Bug Bite", Fx.Bite, "#9CCC65", "#FFFFFF");
            AddFx("Silk Shot", Fx.Spray, "#FFFFFF", "#E0E0E0", 16, 0.8f);
            AddFx("Swarm Strike", Fx.Projectile, "#9CCC65", "#DCEDC8", 10, 0.6f);
            AddFx("Hive Crash", Fx.Charge, "#8BC34A", "#FFEB3B", big: true);
            // Rock
            AddFx("Rock Toss", Fx.Rocks, "#8D7B68", "#BCAAA4", 2, 0.9f);
            AddFx("Pebble Burst", Fx.Projectile, "#8D7B68", "#BCAAA4", 5, 0.8f);
            AddFx("Boulder Drop", Fx.Rocks, "#795548", "#A1887F", 1, 2f, true);
            AddFx("Landslide", Fx.Rocks, "#6D5D4B", "#A1887F", 7, 1.1f, true);
            // Ghost
            AddFx("Spook", Fx.Shadow, "#7E57C2", "#D1C4E9", 1, 0.8f);
            AddFx("Haunt", Fx.Shadow, "#5E35B1", "#B39DDB", 2);
            AddFx("Phantom Claw", Fx.Claw, "#7E57C2", "#D1C4E9");
            AddFx("Night Terror", Fx.Shadow, "#311B92", "#B388FF", 3, 1.4f, true);
            // Dragon
            AddFx("Drake Bite", Fx.Bite, "#7C4DFF", "#FFFFFF");
            AddFx("Scale Slash", Fx.Claw, "#651FFF", "#B388FF");
            AddFx("Wyrm Rush", Fx.Charge, "#651FFF", "#B388FF", big: true);
            AddFx("Comet Fury", Fx.Rain, "#FF6E40", "#FFD180", 6, 1.5f, true);
            // Dark
            AddFx("Sneak Bite", Fx.Bite, "#424242", "#BDBDBD");
            AddFx("Dark Swipe", Fx.Claw, "#212121", "#9E9E9E");
            AddFx("Shadow Fang", Fx.Bite, "#311B92", "#FFFFFF", size: 1.2f);
            AddFx("Dusk Ambush", Fx.Ambush, "#212121", "#9E9E9E", big: true);
            // Steel
            AddFx("Iron Tap", Fx.Punch, "#B0BEC5", "#FFFFFF", size: 0.8f);
            AddFx("Gear Grind", Fx.Spin, "#90A4AE", "#ECEFF1");
            AddFx("Steel Slam", Fx.Slam, "#B0BEC5", "#FFFFFF", size: 1.3f);
            AddFx("Alloy Cannon", Fx.Beam, "#CFD8DC", "#FFFFFF", size: 1.2f, big: true);
            // Fairy
            AddFx("Twinkle", Fx.Sparkle, "#F48FB1", "#FFFFFF", 6);
            AddFx("Charm Beam", Fx.Beam, "#F48FB1", "#FFFFFF", size: 0.9f);
            AddFx("Fairy Gust", Fx.Gust, "#F8BBD0", "#FFFFFF", 14);
            AddFx("Starlight Burst", Fx.Sparkle, "#FF80AB", "#FFFFFF", 16, 1.4f, true);
        }

        static FxSpec FxFor(MoveData mv)
        {
            BuildMoveFx();
            FxSpec s;
            if (MoveFx.TryGetValue(mv.Name, out s)) return s;
            var c = Dex.TypeColor(mv.Type);
            var spec = new FxSpec { Kind = DefaultFx(mv), A = c, B = Color.Lerp(c, Color.white, 0.6f), Count = 8, Size = mv.Power >= 100 ? 1.3f : mv.Power > 0 && mv.Power < 50 ? 0.8f : 1f, Big = mv.Power >= 100 };
            if (spec.Kind == Fx.Projectile || spec.Kind == Fx.Sting) spec.Count = mv.Effect == "twice" ? 2 : mv.Power >= 80 ? 5 : 3;
            if (spec.Kind == Fx.Rain || spec.Kind == Fx.Spray || spec.Kind == Fx.Gust || spec.Kind == Fx.Cloud) spec.Count = 14;
            if (spec.Kind == Fx.Rocks) spec.Count = mv.Power >= 100 ? 5 : 3;
            MoveFx[mv.Name] = spec;
            return spec;
        }

        // Animations for moves without a hand-picked one, chosen by type, power and effect (Gen 1-5 style).
        static Fx DefaultFx(MoveData mv)
        {
            if (mv.IsStatus)
            {
                if (mv.TargetsSelf) return Fx.Buff;
                switch (mv.Effect)
                {
                    case "par": return Fx.Bolt;
                    case "slp": return Fx.Sparkle;
                    case "psn": return Fx.Cloud;
                    case "brn": return Fx.Projectile;
                    default: return Fx.Psychic;
                }
            }
            if (mv.Effect == "priority") return mv.Type == ElementType.Fighting || mv.Type == ElementType.Steel ? Fx.Punch : Fx.Charge;
            if (mv.Effect == "drain") return mv.Type == ElementType.Fighting ? Fx.Punch : Fx.Psychic;
            bool big = mv.Power >= 90;
            switch (mv.Type)
            {
                case ElementType.Fire: return big ? Fx.Burst : mv.Effect == "recoil" ? Fx.Charge : Fx.Projectile;
                case ElementType.Water: return big ? Fx.Wave : Fx.Spray;
                case ElementType.Grass: return big ? Fx.Beam : Fx.Whip;
                case ElementType.Electric: return mv.Effect == "flinch" ? Fx.Charge : Fx.Bolt;
                case ElementType.Ice: return big ? Fx.Rain : Fx.Projectile;
                case ElementType.Fighting: return mv.Effect == "flinch" ? Fx.Kick : Fx.Punch;
                case ElementType.Poison: return big ? Fx.Cloud : mv.Effect == "twice" ? Fx.Sting : Fx.Projectile;
                case ElementType.Ground: return big ? Fx.Quake : mv.Power >= 75 ? Fx.Dig : Fx.Rocks;
                case ElementType.Flying: return big ? Fx.Gust : mv.Effect == "highcrit" ? Fx.Claw : Fx.Peck;
                case ElementType.Psychic: return Fx.Psychic;
                case ElementType.Bug: return mv.Effect == "twice" ? Fx.Sting : big ? Fx.Charge : Fx.Bite;
                case ElementType.Rock: return Fx.Rocks;
                case ElementType.Ghost: return Fx.Shadow;
                case ElementType.Dragon: return big ? Fx.Beam : mv.Effect == "highcrit" ? Fx.Claw : Fx.Tackle;
                case ElementType.Dark: return mv.Effect == "highcrit" ? Fx.Claw : Fx.Ambush;
                case ElementType.Steel: return big ? Fx.Slam : Fx.Spin;
                case ElementType.Fairy: return big ? Fx.Burst : Fx.Sparkle;
                default: return big ? Fx.Slam : Fx.Tackle;
            }
        }

        static float FxDuration(Fx k)
        {
            switch (k)
            {
                case Fx.Tackle: case Fx.Bite: case Fx.Claw: case Fx.Peck: case Fx.Whip: return 0.6f;
                case Fx.Punch: case Fx.Kick: case Fx.Sting: return 0.55f;
                case Fx.Beam: case Fx.Wave: case Fx.Dig: case Fx.Dive: return 1.05f;
                case Fx.Rain: case Fx.Quake: case Fx.Psychic: case Fx.Shadow: case Fx.Cloud: return 0.95f;
                default: return 0.8f;
            }
        }

        // ---------------- state ----------------
        FxSpec fx;              // the animation playing now (null = none)
        float fxT, fxDur;       // time into it, and its length
        bool fxFromPlayer;      // true when your MonCub is attacking
        float faintE, faintP;   // 0..1 sinking into the ground
        Vector2 cE, cP;         // centres of the two MonCubs on screen (set while drawing)
        float sizeEDraw = 200f, sizePDraw = 220f;
        Texture2D softDotTex, ringTex;

        bool BattleAnimsOn { get { return save == null || save.battleAnims == 0; } }

        IEnumerator PlayFx(MoveData mv, bool fromPlayer)
        {
            if (!BattleAnimsOn) yield break;
            fx = FxFor(mv);
            fxFromPlayer = fromPlayer;
            fxDur = FxDuration(fx.Kind) * (save.textSpeed == 2 ? 0.8f : 1f);
            fxT = 0f;
            while (fxT < fxDur) { fxT += Time.deltaTime; yield return null; }
            fx = null;
        }

        IEnumerator Faint(bool enemy)
        {
            float t = 0f;
            while (t < 0.55f)
            {
                t += Time.deltaTime;
                if (enemy) faintE = Mathf.Clamp01(t / 0.55f); else faintP = Mathf.Clamp01(t / 0.55f);
                yield return null;
            }
        }

        // ---------------- how the MonCubs themselves move ----------------
        float FxP { get { return fx == null ? 0f : Mathf.Clamp01(fxT / fxDur); } }

        static float Bump(float p, float a, float b)   // 0 -> 1 -> 0 between a and b
        {
            if (p <= a || p >= b) return 0f;
            return Mathf.Sin((p - a) / (b - a) * Mathf.PI);
        }

        Vector2 FxDir(bool fromPlayer)
        {
            Vector2 a = fromPlayer ? cP : cE, b = fromPlayer ? cE : cP;
            return (b - a).normalized;
        }

        Vector2 MonOffset(bool enemy)
        {
            Vector2 off = ScreenShake();
            if (fx == null) return off;
            bool attacking = enemy != fxFromPlayer;
            float p = FxP;
            Vector2 d = FxDir(fxFromPlayer);
            if (attacking)
            {
                switch (fx.Kind)
                {
                    case Fx.Tackle: case Fx.Bite: case Fx.Peck: return off + d * 55f * Bump(p, 0.1f, 0.6f);
                    case Fx.Punch: case Fx.Kick: return off + d * 35f * Bump(p, 0.05f, 0.5f);
                    case Fx.Slam:
                        return off + d * 70f * Bump(p, 0.05f, 0.65f) + new Vector2(0, -60f * Bump(p, 0.05f, 0.45f));
                    case Fx.Charge:
                        if (p < 0.3f) return off - d * 25f * Mathf.Sin(p / 0.3f * Mathf.PI * 0.5f);
                        return off + d * (-25f + 140f * Bump(p, 0.3f, 0.85f) + 25f * Mathf.Clamp01((p - 0.3f) * 6f));
                    case Fx.Dive:
                        if (p < 0.35f) return off + new Vector2(0, -500f * (p / 0.35f));
                        if (p < 0.55f) return off + new Vector2(0, -500f);
                        return off + new Vector2(0, -500f * Mathf.Clamp01(1f - (p - 0.55f) / 0.35f));
                    case Fx.Dig:
                        return off + new Vector2(0, 160f * Bump(p, 0f, 1f));
                }
            }
            else
            {
                // the target recoils when hit
                float hitAt = FxHitTime(fx.Kind);
                return off + d * 10f * Bump(p, hitAt, Mathf.Min(1f, hitAt + 0.25f))
                    + (fx.Kind == Fx.Psychic ? new Vector2(Mathf.Sin(fxT * 30f) * 5f * Bump(p, 0.3f, 1f), 0) : Vector2.zero);
            }
            return off;
        }

        float MonAlpha(bool enemy)
        {
            if (fx == null || enemy == fxFromPlayer) return 1f;
            float p = FxP;
            if (fx.Kind == Fx.Ambush) return 1f - Bump(p, 0f, 0.9f) * 0.95f;
            if (fx.Kind == Fx.Dig) return 1f - Bump(p, 0.05f, 0.95f);
            return 1f;
        }

        static float FxHitTime(Fx k)
        {
            switch (k)
            {
                case Fx.Projectile: case Fx.Spray: case Fx.Sting: return 0.55f;
                case Fx.Beam: return 0.45f;
                case Fx.Charge: case Fx.Dive: return 0.6f;
                case Fx.Rain: case Fx.Rocks: return 0.5f;
                default: return 0.35f;
            }
        }

        Vector2 ScreenShake()
        {
            if (fx == null) return Vector2.zero;
            float p = FxP, amt = 0f;
            if (fx.Kind == Fx.Quake) amt = 9f * Bump(p, 0.05f, 1f);
            else if (fx.Big && (fx.Kind == Fx.Charge || fx.Kind == Fx.Rocks || fx.Kind == Fx.Dive || fx.Kind == Fx.Slam))
                amt = 6f * Bump(p, FxHitTime(fx.Kind), Mathf.Min(1f, FxHitTime(fx.Kind) + 0.3f));
            return amt > 0f ? new Vector2(Mathf.Sin(fxT * 80f) * amt, Mathf.Cos(fxT * 63f) * amt * 0.5f) : Vector2.zero;
        }

        // Draws a battle MonCub with a gentle breathing idle, sinking into the ground when it faints.
        void DrawMon(Rect r, Texture2D tex, bool enemy, float groundY, float vw)
        {
            float faint = enemy ? faintE : faintP;
            if (faint >= 1f) return;
            Vector2 off = MonOffset(enemy);
            float br = Mathf.Sin(Time.time * 2.6f + (enemy ? 0f : 1.7f));
            float sy = 1f + br * 0.03f, sx = 1f - br * 0.02f;
            var rr = new Rect(r.x + off.x + r.width * (1f - sx) / 2f, r.y + off.y + r.height * (1f - sy) + faint * r.height,
                              r.width * sx, r.height * sy);
            var old = GUI.color;
            GUI.color = new Color(1f, 1f, 1f, MonAlpha(enemy) * (1f - faint * 0.4f));
            bool clip = faint > 0f || (fx != null && fx.Kind == Fx.Dig && enemy != fxFromPlayer);   // sinking into the ground
            if (clip) GUI.BeginGroup(new Rect(0, 0, vw + 400, groundY));
            GUI.DrawTexture(rr, tex);
            if (clip) GUI.EndGroup();
            GUI.color = old;
        }

        // ---------------- drawing helpers ----------------
        void EnsureFxTextures()
        {
            if (softDotTex != null) return;
            softDotTex = new Texture2D(32, 32, TextureFormat.RGBA32, false) { filterMode = FilterMode.Bilinear, wrapMode = TextureWrapMode.Clamp };
            ringTex = new Texture2D(64, 64, TextureFormat.RGBA32, false) { filterMode = FilterMode.Bilinear, wrapMode = TextureWrapMode.Clamp };
            for (int y = 0; y < 32; y++)
                for (int x = 0; x < 32; x++)
                {
                    float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(16, 16)) / 16f;
                    softDotTex.SetPixel(x, y, new Color(1, 1, 1, Mathf.Clamp01(1.4f - d * 1.4f)));
                }
            for (int y = 0; y < 64; y++)
                for (int x = 0; x < 64; x++)
                {
                    float d = Vector2.Distance(new Vector2(x + 0.5f, y + 0.5f), new Vector2(32, 32));
                    ringTex.SetPixel(x, y, new Color(1, 1, 1, Mathf.Clamp01(1f - Mathf.Abs(d - 28f) / 3f)));
                }
            softDotTex.Apply();
            ringTex.Apply();
        }

        void Dot(Vector2 c, float r, Color col)
        {
            var old = GUI.color; GUI.color = col;
            GUI.DrawTexture(new Rect(c.x - r, c.y - r, r * 2, r * 2), softDotTex);
            GUI.color = old;
        }

        void Ring(Vector2 c, float r, Color col)
        {
            var old = GUI.color; GUI.color = col;
            GUI.DrawTexture(new Rect(c.x - r, c.y - r, r * 2, r * 2), ringTex);
            GUI.color = old;
        }

        void Line(Vector2 a, Vector2 b, float w, Color col)
        {
            Vector2 d = b - a;
            float len = d.magnitude;
            if (len < 0.5f) return;
            var m = GUI.matrix;   // rotate in the game's own 960x540 space (works with the UI scaling)
            GUI.matrix = m * Matrix4x4.TRS(new Vector3(a.x, a.y, 0f), Quaternion.Euler(0f, 0f, Mathf.Atan2(d.y, d.x) * Mathf.Rad2Deg), Vector3.one);
            Fill(new Rect(0f, -w / 2f, len, w), col);
            GUI.matrix = m;
        }

        void Star(Vector2 c, float r, Color col)   // the classic "hit" star
        {
            for (int i = 0; i < 4; i++)
            {
                float ang = i * Mathf.PI / 4f;
                var v = new Vector2(Mathf.Cos(ang), Mathf.Sin(ang)) * r * (i % 2 == 0 ? 1f : 0.65f);
                Line(c - v, c + v, Mathf.Max(3f, r * 0.18f), col);
            }
            Dot(c, r * 0.45f, col);
        }

        static Color A(Color c, float a) { c.a *= Mathf.Clamp01(a); return c; }
        static float Hash(int i) { return Mathf.Repeat(Mathf.Sin(i * 127.1f + 311.7f) * 43758.55f, 1f); }

        // ---------------- the move effects ----------------
        void DrawFx(float vw)
        {
            if (fx == null) return;
            EnsureFxTextures();
            float p = FxP;
            bool fp = fxFromPlayer;
            Vector2 a = (fp ? cP : cE) + MonOffset(!fp), b = cE;
            b = (fp ? cE : cP) + MonOffset(fp);
            Vector2 d = (b - a).normalized;
            float s = fx.Size * (fp ? 1f : 0.85f);   // effects on the far MonCub look a bit smaller
            float hit = FxHitTime(fx.Kind);
            float hitA = Bump(p, hit, Mathf.Min(1f, hit + 0.35f));
            Color ca = fx.A, cb = fx.B;
            int n = Mathf.Max(1, fx.Count);

            switch (fx.Kind)
            {
                case Fx.Tackle:
                case Fx.Slam:
                case Fx.Charge:
                    if (fx.Kind == Fx.Charge && p > 0.3f && p < 0.65f)   // speed lines / afterimage behind the attacker
                        for (int i = 0; i < 5; i++) Dot(a - d * (20f + i * 18f), 14f * s * (1f - i * 0.15f), A(ca, 0.5f - i * 0.08f));
                    if (fx.Kind == Fx.Charge && fx.A != Color.white && p < 0.35f)   // powering up glow
                        Dot(a, 70f * s * Bump(p, 0f, 0.4f), A(ca, 0.45f));
                    Star(b, 38f * s * (fx.Kind == Fx.Tackle ? 1f : 1.3f) * hitA, A(cb, hitA * 1.3f));
                    if (fx.Kind != Fx.Tackle) Ring(b, 30f + 70f * s * Mathf.Clamp01((p - hit) * 3f), A(ca, hitA));
                    break;

                case Fx.Bite:
                {
                    float close = Mathf.Clamp01((p - 0.1f) / 0.3f);
                    float gap = 55f * s * (1f - close);
                    float al = Bump(p, 0.05f, 0.85f) * 1.4f;
                    for (int jaw = -1; jaw <= 1; jaw += 2)
                    {
                        float y = b.y + jaw * (gap + 8f);
                        Line(new Vector2(b.x - 45f * s, y), new Vector2(b.x + 45f * s, y), 6f, A(ca, al));
                        for (int t = 0; t < 5; t++)
                        {
                            float x = b.x - 36f * s + t * 18f * s;
                            Line(new Vector2(x, y), new Vector2(x + 4f * s, y - jaw * 16f * s), 7f, A(cb, al));
                        }
                    }
                    if (close >= 1f) Star(b, 26f * s * hitA, A(Color.white, hitA));
                    break;
                }

                case Fx.Claw:
                    for (int i = 0; i < 3; i++)
                    {
                        float st = 0.1f + i * 0.08f;
                        float q = Mathf.Clamp01((p - st) / 0.2f);
                        float al = Bump(p, st, Mathf.Min(1f, st + 0.55f)) * 1.3f;
                        Vector2 off = new Vector2(-28f + i * 28f, 0) * s;
                        Vector2 from = b + off + new Vector2(30f, -45f) * s, to = b + off + new Vector2(-30f, 45f) * s;
                        Line(from, Vector2.Lerp(from, to, q), 7f * s, A(ca, al));
                        Line(from, Vector2.Lerp(from, to, q), 3f * s, A(cb, al));
                    }
                    break;

                case Fx.Punch:
                case Fx.Kick:
                {
                    Vector2 at = fx.Kind == Fx.Kick ? b + new Vector2(0, 30f * s) : b;
                    float grow = Bump(p, 0.05f, 0.55f);
                    if (fx.Kind == Fx.Kick) Line(at + new Vector2(-60f * s, 10f), at + new Vector2(60f * s * (grow * 2f - 1f), -10f), 10f * s, A(ca, grow));
                    else Dot(at, 36f * s * grow, A(ca, grow));
                    Star(at, 42f * s * hitA, A(cb, hitA * 1.3f));
                    if (fx.Big) Fill(new Rect(0, 0, vw, 400), A(Color.white, hitA * 0.45f));
                    break;
                }

                case Fx.Peck:
                    for (int i = 0; i < 3; i++)
                    {
                        float st = 0.15f + i * 0.17f, al = Bump(p, st, st + 0.22f);
                        Star(b + new Vector2((Hash(i) - 0.5f) * 60f, (Hash(i + 9) - 0.5f) * 50f) * s, 22f * s * al, A(cb, al * 1.3f));
                    }
                    break;

                case Fx.Whip:
                    for (int k = 0; k < 2; k++)
                    {
                        float st = k * 0.2f, q = Mathf.Clamp01((p - st) / 0.35f), al = Bump(p, st, Mathf.Min(1f, st + 0.7f)) * 1.3f;
                        Vector2 prev = a;
                        for (int i = 1; i <= 10; i++)
                        {
                            float u = i / 10f * q;
                            Vector2 pt = Vector2.Lerp(a, b, u) + new Vector2(0, (k == 0 ? -1 : 1) * Mathf.Sin(u * Mathf.PI) * 70f);
                            Line(prev, pt, 6f * s, A(ca, al));
                            prev = pt;
                        }
                        if (q >= 1f) Star(b, 22f * s * al, A(cb, al));
                    }
                    break;

                case Fx.Sting:
                case Fx.Projectile:
                    for (int i = 0; i < n; i++)
                    {
                        float st = i * (0.45f / n), q = Mathf.Clamp01((p - st) / 0.45f);
                        if (q <= 0f) continue;
                        Vector2 jitter = new Vector2(0, (Hash(i) - 0.5f) * 40f);
                        Vector2 pt = Vector2.Lerp(a, b + jitter, q) + new Vector2(0, -Mathf.Sin(q * Mathf.PI) * 40f);
                        if (q < 1f)
                        {
                            if (fx.Kind == Fx.Sting) Line(pt - d * 22f, pt, 4f, A(ca, 1f));
                            else { Dot(pt, 14f * s, ca); Dot(pt, 6f * s, A(cb, 0.9f)); }
                        }
                        else
                        {
                            float fade = Mathf.Clamp01(1f - (p - st - 0.45f) * 5f);
                            Dot(b + jitter, 28f * s * fade, A(ca, fade * 0.8f));
                        }
                    }
                    break;

                case Fx.Spray:
                    for (int i = 0; i < n; i++)
                    {
                        float st = i * (0.5f / n), q = Mathf.Clamp01((p - st) / 0.35f);
                        if (q <= 0f || q >= 1f) continue;
                        Vector2 side = new Vector2(-d.y, d.x) * (Hash(i) - 0.5f) * 40f * q;
                        Vector2 pt = Vector2.Lerp(a, b, q) + side;
                        Dot(pt, (8f + 10f * q) * s, A(i % 2 == 0 ? ca : cb, 0.9f));
                    }
                    Dot(b, 50f * s * hitA, A(ca, hitA * 0.5f));
                    break;

                case Fx.Beam:
                {
                    float charge = Mathf.Clamp01(p / 0.4f);
                    if (p < 0.45f) { Dot(a, 50f * s * charge, A(ca, 0.7f)); Dot(a, 22f * s * charge, A(cb, 0.9f)); }
                    float fire = Bump(p, 0.4f, 1f);
                    if (fire > 0f)
                    {
                        float flick = 0.8f + 0.2f * Mathf.Sin(fxT * 60f);
                        Line(a, b, 34f * s * fire * flick, A(ca, 0.85f));
                        Line(a, b, 12f * s * fire, A(cb, 1f));
                        Dot(b, 60f * s * fire, A(ca, 0.6f));
                        if (fx.Big) Fill(new Rect(0, 0, vw, 400), A(ca, fire * 0.2f));
                    }
                    break;
                }

                case Fx.Bolt:
                {
                    float on = Bump(p, 0.1f, 0.9f);
                    if (on > 0.05f && Mathf.Repeat(fxT * 14f, 1f) < 0.7f)
                    {
                        int seed = Mathf.FloorToInt(fxT * 14f);
                        Vector2 prev = new Vector2(b.x + (Hash(seed) - 0.5f) * 60f, fx.Size > 1f ? 0f : b.y - 120f);
                        int segs = 7;
                        for (int i = 1; i <= segs; i++)
                        {
                            Vector2 pt = Vector2.Lerp(prev, b, 1f / (segs - i + 1)) + new Vector2((Hash(seed * 13 + i) - 0.5f) * 50f * s, 0);
                            if (i == segs) pt = b;
                            Line(prev, pt, 9f * s, A(ca, on));
                            Line(prev, pt, 3f * s, A(cb, on));
                            prev = pt;
                        }
                        Star(b, 30f * s, A(cb, on));
                    }
                    if (fx.Big) Fill(new Rect(0, 0, vw, 400), A(cb, Bump(p, 0.2f, 0.5f) * 0.5f));
                    break;
                }

                case Fx.Rain:
                case Fx.Rocks:
                    for (int i = 0; i < n; i++)
                    {
                        float st = i * (0.5f / n), q = Mathf.Clamp01((p - st) / 0.35f);
                        if (q <= 0f || q >= 1f) continue;
                        float spread = fx.Kind == Fx.Rain ? 140f : 70f;
                        float x = b.x + (Hash(i) - 0.5f) * spread * s - (fx.Kind == Fx.Rain ? (1f - q) * 60f : 0f);
                        float y = Mathf.Lerp(b.y - 260f, b.y + (Hash(i + 3) - 0.5f) * 40f, q);
                        float r = (fx.Kind == Fx.Rocks ? 18f : 7f) * s * (0.7f + Hash(i + 7) * 0.6f);
                        if (fx.Kind == Fx.Rocks) { Fill(new Rect(x - r, y - r, r * 2, r * 2), ca); Fill(new Rect(x - r * 0.5f, y - r, r, r * 0.6f), cb); }
                        else { Dot(new Vector2(x, y), r * 1.6f, A(ca, 0.9f)); if (fx.Size > 1f) Line(new Vector2(x, y), new Vector2(x + 25f, y - 45f), r, A(cb, 0.5f)); }
                    }
                    if (fx.Kind == Fx.Rain) Fill(new Rect(0, 0, vw, 400), A(ca, Bump(p, 0f, 1f) * 0.18f));
                    Star(b, 30f * s * hitA, A(Color.white, hitA));
                    break;

                case Fx.Burst:
                {
                    float q = Mathf.Clamp01((p - 0.15f) / 0.6f);
                    float al = Bump(p, 0.1f, 1f);
                    Ring(b, 20f + 90f * s * q, A(ca, al));
                    Ring(b, 10f + 60f * s * q, A(cb, al));
                    for (int i = 0; i < n; i++)
                    {
                        float ang = i * Mathf.PI * 2f / n;
                        Dot(b + new Vector2(Mathf.Cos(ang), Mathf.Sin(ang)) * 95f * s * q, 14f * s * (1f - q * 0.5f), A(i % 2 == 0 ? ca : cb, al));
                    }
                    Dot(b, 45f * s * al, A(cb, al * 0.8f));
                    if (fx.Big) Fill(new Rect(0, 0, vw, 400), A(ca, al * 0.25f));
                    break;
                }

                case Fx.Wave:
                {
                    // a wall of water sweeping across from the attacker's side
                    float x = Mathf.Lerp(fp ? -200f : vw + 200f, fp ? vw + 200f : -200f, p);
                    float w = 260f;
                    var band = new Rect(fp ? x - w : x, 120f, w, 280f);
                    Fill(band, A(ca, 0.6f));
                    for (int i = 0; i < 12; i++)
                        Dot(new Vector2((fp ? band.xMax : band.x) + (Hash(i) - 0.5f) * 30f, 120f + i * 24f), 14f, A(cb, 0.9f));
                    Fill(new Rect(0, 0, vw, 400), A(ca, Bump(p, 0f, 1f) * 0.15f));
                    break;
                }

                case Fx.Quake:
                    for (int i = 0; i < n; i++)
                    {
                        float st = i * (0.6f / n), q = Mathf.Clamp01((p - st) / 0.35f);
                        if (q <= 0f || q >= 1f) continue;
                        Vector2 g = new Vector2(b.x + (Hash(i) - 0.5f) * 220f, b.y + sizeEDraw * 0.35f);
                        Dot(g + new Vector2(0, -Mathf.Sin(q * Mathf.PI) * 60f), 18f * (1f - q * 0.4f), A(i % 2 == 0 ? ca : cb, 0.9f));
                    }
                    Fill(new Rect(0, 0, vw, 400), A(ca, Bump(p, 0f, 1f) * 0.15f));
                    break;

                case Fx.Gust:
                case Fx.Spin:
                    for (int i = 0; i < n; i++)
                    {
                        float ang = i * Mathf.PI * 2f / n + fxT * (fx.Kind == Fx.Spin ? 9f : 7f);
                        float rad = (fx.Kind == Fx.Spin ? 45f : 25f + 55f * p) * s;
                        Vector2 pt = b + new Vector2(Mathf.Cos(ang), Mathf.Sin(ang) * 0.6f) * rad + new Vector2(0, (fx.Kind == Fx.Gust ? -30f * p : 0f));
                        float al = Bump(p, 0f, 1f) * 1.3f;
                        if (fx.Kind == Fx.Spin)
                        {
                            var v = new Vector2(Mathf.Cos(ang * 2f), Mathf.Sin(ang * 2f)) * 14f * s;
                            Line(pt - v, pt + v, 6f, A(ca, al));
                            Line(pt - new Vector2(-v.y, v.x), pt + new Vector2(-v.y, v.x), 6f, A(ca, al));
                            Dot(pt, 6f, A(cb, al));
                        }
                        else Dot(pt, 9f * s, A(i % 2 == 0 ? ca : cb, al));
                    }
                    break;

                case Fx.Cloud:
                    for (int i = 0; i < n; i++)
                    {
                        float st = i * (0.4f / n), q = Mathf.Clamp01((p - st) / 0.6f);
                        if (q <= 0f) continue;
                        Vector2 pt = b + new Vector2((Hash(i) - 0.5f) * 120f, (Hash(i + 5) - 0.5f) * 90f) * s;
                        Dot(pt, (20f + 25f * q) * s, A(i % 2 == 0 ? ca : cb, Bump(q, 0f, 1f) * 0.75f));
                    }
                    if (fx.Big) Fill(new Rect(0, 0, vw, 400), A(ca, Bump(p, 0f, 1f) * 0.2f));
                    break;

                case Fx.Psychic:
                    for (int i = 0; i < n; i++)
                    {
                        float st = i * (0.5f / n), q = Mathf.Clamp01((p - st) / 0.45f);
                        if (q <= 0f || q >= 1f) continue;
                        Vector2 pt = Vector2.Lerp(a, b, q);
                        Ring(pt, (14f + 26f * q) * s, A(i % 2 == 0 ? ca : cb, 1f - q * 0.3f));
                    }
                    Ring(b, 40f * s + 20f * Mathf.Sin(fxT * 20f), A(ca, Bump(p, 0.4f, 1f)));
                    if (fx.Big) Fill(new Rect(0, 0, vw, 400), A(ca, Bump(p, 0.2f, 1f) * 0.25f));
                    break;

                case Fx.Shadow:
                {
                    Fill(new Rect(0, 0, vw, 400), new Color(0.05f, 0f, 0.12f, Bump(p, 0f, 1f) * 0.55f));
                    for (int i = 0; i < n; i++)
                    {
                        float st = i * 0.15f, q = Mathf.Clamp01((p - st) / 0.55f);
                        if (q <= 0f || q >= 1f) continue;
                        Vector2 pt = Vector2.Lerp(a, b, q) + new Vector2(0, Mathf.Sin(q * 12f) * 12f);
                        Dot(pt, 34f * s, A(ca, 0.9f));
                        Dot(pt, 16f * s, A(cb, 0.9f));
                    }
                    Dot(b, 55f * s * hitA, A(cb, hitA * 0.6f));
                    break;
                }

                case Fx.Sparkle:
                    for (int i = 0; i < n; i++)
                    {
                        float st = i * (0.5f / n), al = Bump(p, st, Mathf.Min(1f, st + 0.4f));
                        Vector2 pt = b + new Vector2((Hash(i) - 0.5f) * 150f, (Hash(i + 4) - 0.5f) * 120f) * s;
                        Star(pt, 16f * s * al, A(i % 2 == 0 ? ca : cb, al * 1.3f));
                    }
                    if (fx.Big) Fill(new Rect(0, 0, vw, 400), A(ca, Bump(p, 0.3f, 0.8f) * 0.25f));
                    break;

                case Fx.Dig:
                {
                    float up = Bump(p, 0.45f, 0.9f);
                    for (int i = 0; i < n; i++)
                    {
                        float ang = Mathf.PI * (1f + Hash(i));
                        Vector2 g = b + new Vector2(0, 45f * s);
                        Dot(g + new Vector2(Mathf.Cos(ang), Mathf.Sin(ang)) * 80f * up * s, 14f * s, A(i % 2 == 0 ? ca : cb, up));
                    }
                    Star(b, 34f * s * up, A(Color.white, up));
                    break;
                }

                case Fx.Dive:
                {
                    float al = Bump(p, 0.5f, 0.9f);
                    if (p > 0.45f && p < 0.62f) Line(b + new Vector2(0, -300f), b, 20f * s, A(cb, 0.7f));
                    Star(b, 44f * s * al, A(Color.white, al * 1.3f));
                    break;
                }

                case Fx.Buff:
                {
                    float al = Bump(p, 0f, 1f);
                    Dot(a, 70f * s * al, A(ca, 0.35f * al));
                    for (int i = 0; i < 10; i++)
                    {
                        float q = Mathf.Repeat(p * 1.6f + Hash(i), 1f);
                        Vector2 pt = a + new Vector2((Hash(i + 3) - 0.5f) * 110f * s, 50f - q * 130f);
                        Star(pt, 9f * s * (1f - q), A(i % 2 == 0 ? ca : cb, al * 1.2f));
                    }
                    break;
                }

                case Fx.Ambush:
                {
                    Fill(new Rect(0, 0, vw, 400), new Color(0f, 0f, 0f, Bump(p, 0.1f, 0.9f) * 0.45f));
                    float q = Mathf.Clamp01((p - 0.35f) / 0.2f), al = Bump(p, 0.35f, 0.95f) * 1.3f;
                    Vector2 from = b + new Vector2(55f, -55f) * s, to = b + new Vector2(-55f, 55f) * s;
                    Line(from, Vector2.Lerp(from, to, q), 9f, A(cb, al));
                    Star(b, 30f * s * al, A(Color.white, al));
                    break;
                }
            }
        }
    }
}
