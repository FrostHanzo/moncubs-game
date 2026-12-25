using UnityEngine;
using UnityEngine.InputSystem;

namespace MonsterGame
{
    // The opening and title, like Gen 4 (Diamond / Pearl):
    //   "presents" -> slow pans over real places in the world with MonCubs passing by -> fast MonCub cut-ins
    //   -> the legendary Lumivale revealed as a glowing outline -> "MonCubs Amethyst" title, PRESS START.
    // Any key or click skips straight to the title.
    public partial class GameManager
    {
        float openT;
        bool titlePressed;
        Texture2D[] shotTex;
        Texture2D legendSil, gemTex;
        const int TitleLegend = 310;   // Lumivale, the Psychic legendary: the mascot of Amethyst

        // where each world shot looks (map, focus as a fraction of the map from the top-left), and who passes by
        static readonly string[] ShotMap = { "town1", "route2", "town6" };
        static readonly float[,] ShotFocus = { { 0.5f, 0.45f }, { 0.5f, 0.5f }, { 0.5f, 0.78f } };
        static readonly int[] ShotMon = { 5, 0, 1 };
        const float TPresents = 2.6f, TShot = 3.8f, TCutStart = TPresents + 3 * TShot, TCut = 1.2f, TReveal = TCutStart + 3 * TCut, TEnd = TReveal + 2.0f;

        static readonly Color AmethystDeep = new Color(0.20f, 0.08f, 0.36f), Amethyst = new Color(0.62f, 0.40f, 0.95f), AmethystLight = new Color(0.86f, 0.74f, 1f);

        void StartOpening()
        {
            openT = 0; titlePressed = false;
            EnsureTitleArt();
            shotTex = new Texture2D[ShotMap.Length];
            mode = Mode.Opening;
        }

        void EnsureTitleArt()
        {
            if (spotTex == null) spotTex = SpriteFactory.Spotlight();
            if (legendSil == null) legendSil = SpriteFactory.Silhouette(Front(TitleLegend), new Color(0.06f, 0.03f, 0.12f), AmethystLight);
            if (gemTex == null) gemTex = SpriteFactory.Gem();
        }

        static bool AnyPress(GameKeys kb)
        {
            var m = Mouse.current;
            return (m != null && m.leftButton.wasPressedThisFrame) ||
                   (kb != null && (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame || kb.escapeKey.wasPressedThisFrame || kb.zKey.wasPressedThisFrame));
        }

        void UpdateOpening(GameKeys kb)
        {
            openT += Time.deltaTime;
            // build the world shots one per frame while "presents" is on screen
            for (int i = 0; i < shotTex.Length; i++)
                if (shotTex[i] == null && World.Maps.ContainsKey(ShotMap[i])) { var m = World.Maps[ShotMap[i]]; shotTex[i] = SpriteFactory.BuildMap(m.rows, 0, m.theme); break; }
            if (openT > 0.2f && AnyPress(kb)) { EndOpening(); return; }
            if (openT >= TEnd) EndOpening();
        }

        void EndOpening()
        {
            mode = Mode.Title; titlePressed = false;
            if (shotTex != null) foreach (var t in shotTex) if (t != null) Destroy(t);
            shotTex = null;
        }

        void UpdateTitle(GameKeys kb)
        {
            if (!titlePressed && AnyPress(kb)) { titlePressed = true; Sfx("click"); }
        }

        // ---------------- drawing ----------------
        static float Flash(float t, float at, float len) { return Mathf.Clamp01(1f - Mathf.Abs(t - at) / len); }

        void DrawOpening(float vw)
        {
            float t = openT;
            Fill(new Rect(0, 0, vw, 540), Color.black);
            if (t < TPresents)
            {
                float a = Mathf.Clamp01(t / 0.6f) * Mathf.Clamp01((TPresents - 0.3f - t) / 0.6f);
                var old = GUI.color; GUI.color = new Color(1, 1, 1, a);
                GUI.Label(new Rect(0, 230, vw, 40), "<size=26><b>FrostHanzo</b></size>", labelCenter);
                GUI.Label(new Rect(0, 270, vw, 30), "<size=16><color=#D0C4FF>presents</color></size>", labelCenter);
                GUI.color = old;
            }
            else if (t < TCutStart) DrawShot(vw, Mathf.Min(2, (int)((t - TPresents) / TShot)), (t - TPresents) % TShot);
            else if (t < TReveal) DrawCutIn(vw, Mathf.Min(2, (int)((t - TCutStart) / TCut)), (t - TCutStart) % TCut);
            else DrawReveal(vw, t - TReveal);

            // white flashes between scenes
            float f = 0;
            for (int i = 1; i <= 3; i++) f = Mathf.Max(f, Flash(t, TPresents + i * TShot, 0.18f));
            for (int i = 1; i <= 3; i++) f = Mathf.Max(f, Flash(t, TCutStart + i * TCut, 0.12f));
            if (f > 0) Fill(new Rect(0, 0, vw, 540), new Color(1, 1, 1, f));
            GUI.Label(new Rect(0, 518, vw - 12, 20), "<size=12><color=#FFFFFF88>Press any key to skip</color></size>", new GUIStyle(small) { alignment = TextAnchor.MiddleRight });
        }

        // a slow cinematic pan over a real place in the world, with a MonCub hopping past
        void DrawShot(float vw, int i, float u)
        {
            var tex = shotTex != null ? shotTex[i] : null;
            if (tex != null)
            {
                const float S = 3f;
                float k = u / TShot;
                float fx = ShotFocus[i, 0] * tex.width + Mathf.Lerp(-90, 90, k) * (i == 1 ? -1 : 1);
                float fy = ShotFocus[i, 1] * tex.height + Mathf.Lerp(12, -12, k);
                fx = Mathf.Clamp(fx, vw / 2 / S, tex.width - vw / 2 / S); fy = Mathf.Clamp(fy, 270 / S, tex.height - 270 / S);
                GUI.DrawTexture(new Rect(vw / 2 - fx * S, 270 - fy * S, tex.width * S, tex.height * S), tex);
            }
            // a MonCub runs right to left
            float mx = Mathf.Lerp(vw + 80, -80, Mathf.Clamp01((u - 0.4f) / 3.0f));
            float hop = Mathf.Abs(Mathf.Sin(u * 9f)) * 26f;
            GUI.DrawTexture(new Rect(mx - 60, 330 - hop - 120 + 60, 120, 120), Front(ShotMon[i]));
            // letterbox bars
            Fill(new Rect(0, 0, vw, 62), Color.black); Fill(new Rect(0, 478, vw, 62), Color.black);
            float fadeIn = 1f - Mathf.Clamp01(u / 0.4f);
            if (i == 0 && fadeIn > 0) Fill(new Rect(0, 0, vw, 540), new Color(0, 0, 0, fadeIn));
        }

        // Gen 4-style cut-in: a coloured band with speed lines, the MonCub slams in from the right
        void DrawCutIn(float vw, int i, float u)
        {
            Fill(new Rect(0, 0, vw, 540), new Color(0.04f, 0.03f, 0.08f));
            var col = Dex.TypeColor(Dex.Species[i].Type);
            float bandH = 220 * Mathf.SmoothStep(0, 1, Mathf.Clamp01(u / 0.12f));
            var band = new Rect(0, 270 - bandH / 2, vw, bandH);
            Fill(band, Color.Lerp(col, Color.black, 0.35f));
            Fill(new Rect(0, band.y, vw, 4), Color.Lerp(col, Color.white, 0.5f)); Fill(new Rect(0, band.yMax - 4, vw, 4), Color.Lerp(col, Color.white, 0.5f));
            for (int s = 0; s < 16; s++)
            {
                float sy = band.y + 10 + (s * 53 % Mathf.Max(1, (int)bandH - 20));
                float len = 80 + (s * 37) % 160;
                float sx = vw - ((u * 2200 + s * 311) % (vw + len + 100));
                Fill(new Rect(sx, sy, len, 3), new Color(1, 1, 1, 0.55f));
            }
            float k = Mathf.Clamp01(u / 0.25f);
            float x = Mathf.Lerp(vw + 200, vw / 2 + 60, 1 - (1 - k) * (1 - k)) - (u - 0.25f) * 30f;
            GUI.DrawTexture(new Rect(x - 125, 270 - 140, 250, 250), Front(i));
            GUI.Label(new Rect(60, band.yMax - 58, 400, 50), "<size=34><b><i>" + Dex.Species[i].Name.ToUpper() + "</i></b></size>", label);
        }

        // the legendary appears as a glowing outline in the dark
        void DrawReveal(float vw, float u)
        {
            DrawAmethystSky(vw, Mathf.Clamp01(u / 1.2f));
            float a = Mathf.Clamp01(u / 1.0f);
            float sc = Mathf.Lerp(1.12f, 1f, Mathf.SmoothStep(0, 1, Mathf.Clamp01(u / 1.4f)));
            DrawLegend(vw, a, sc);
            if (u > 1.5f) Fill(new Rect(0, 0, vw, 540), new Color(1, 1, 1, Mathf.Clamp01((u - 1.5f) / 0.5f)));
        }

        void DrawAmethystSky(float vw, float a)
        {
            for (int i = 0; i < 18; i++)
                Fill(new Rect(0, i * 30, vw, 31), Color.Lerp(new Color(0.02f, 0.01f, 0.06f, a), new Color(AmethystDeep.r, AmethystDeep.g, AmethystDeep.b, a), i / 17f));
            for (int i = 0; i < 34; i++)   // sparkles rising slowly
            {
                float x = (i * 97.3f) % vw;
                float y = 540 - ((Time.time * (12 + i % 7 * 4) + i * 61) % 560);
                float tw = 0.3f + 0.3f * Mathf.Sin(Time.time * 3 + i);
                Fill(new Rect(x, y, 3, 3), new Color(AmethystLight.r, AmethystLight.g, AmethystLight.b, tw * a));
            }
        }

        void DrawLegend(float vw, float a, float scale)
        {
            float pulse = 0.75f + 0.25f * Mathf.Sin(Time.time * 2f);
            var old = GUI.color;
            GUI.color = new Color(Amethyst.r, Amethyst.g, Amethyst.b, 0.55f * a * pulse);
            GUI.DrawTexture(new Rect(vw / 2 - 330, 290 - 120, 660, 240), spotTex);
            GUI.color = new Color(1, 1, 1, a);
            float s = 330 * scale;
            GUI.DrawTexture(new Rect(vw / 2 - s / 2, 290 - s / 2, s, s), legendSil);
            GUI.color = old;
        }

        void DrawLogo(float vw, float y)
        {
            // MONCUBS with a dark purple outline, then AMETHYST VERSION underneath with a little gem
            string word = "MONCUBS";
            for (int dx = -3; dx <= 3; dx += 3) for (int dy = -3; dy <= 3; dy += 3)
                if (dx != 0 || dy != 0) GUI.Label(new Rect(dx, y + dy, vw, 80), "<color=#1B0A33>" + word + "</color>", title);
            GUI.Label(new Rect(4, y + 6, vw, 80), "<color=#3A1666>" + word + "</color>", title);
            GUI.Label(new Rect(0, y, vw, 80), "<color=#FFFFFF>" + word + "</color>", title);
            var sub = new GUIStyle(labelCenter) { fontSize = 30, fontStyle = FontStyle.Bold };
            string ver = "AMETHYST VERSION";
            for (int dx = -2; dx <= 2; dx += 2) for (int dy = -2; dy <= 2; dy += 2)
                if (dx != 0 || dy != 0) GUI.Label(new Rect(dx, y + 72 + dy, vw, 40), "<color=#1B0A33>" + ver + "</color>", sub);
            GUI.Label(new Rect(0, y + 72, vw, 40), "<color=#C9A6FF>" + ver + "</color>", sub);
            float gx = vw / 2 + 158, gy = y + 74;
            GUI.DrawTexture(new Rect(gx, gy, 30, 36), gemTex); GUI.DrawTexture(new Rect(vw - gx - 30, gy, 30, 36), gemTex);
            float tw = Mathf.Repeat(Time.time * 0.7f, 1f);   // a twinkle that hops across the letters
            if (tw < 0.2f) { float sx = vw / 2 - 200 + tw / 0.2f * 400; Fill(new Rect(sx - 1, y + 10, 3, 14), Color.white); Fill(new Rect(sx - 6, y + 16, 13, 3), Color.white); }
        }
    }
}
