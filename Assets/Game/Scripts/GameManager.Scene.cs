using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

namespace MonsterGame
{
    // Gen 4/5 presentation: battle backdrops and platforms, trainers on screen and orb send-outs,
    // day and night from the real clock, rain on marsh routes, and MonCub cries.
    public partial class GameManager
    {
        readonly Dictionary<string, Texture2D> sceneBackTex = new Dictionary<string, Texture2D>(), scenePlatTex = new Dictionary<string, Texture2D>();
        int hourOverride = -1;   // F6 (testing) cycles morning / day / evening / night / real clock

        string BattleKind()
        {
            if (encounterMethod == "surf" || encounterMethod.StartsWith("rod") || save.surfing) return "sea";
            string th = World.Cur.theme ?? "meadow";
            if (th.StartsWith("gym_")) return "gym";
            switch (th)
            {
                case "house": case "lab": case "center": case "mart": return "indoor";
                case "hideout": case "spire": return "gym";
                case "meadow": case "forest": case "beach": case "marsh": case "volcanic": case "mountain": case "cave": case "snow": case "city": return th;
            }
            return World.Cur.kind == "indoor" ? "indoor" : "meadow";
        }

        // ---------------- time of day ----------------
        int Hour { get { return hourOverride >= 0 ? hourOverride : DateTime.Now.Hour; } }
        bool Outdoors { get { return World.Cur != null && World.Cur.kind == "outdoor" && World.Cur.theme != "cave"; } }

        // the colour laid over outdoor places: warm at dawn and dusk, deep blue at night
        Color DayTint()
        {
            int h = Hour;
            if (h >= 5 && h < 7) return new Color(1f, 0.72f, 0.45f, 0.13f);
            if (h >= 17 && h < 19) return new Color(1f, 0.5f, 0.25f, 0.2f);
            if (h >= 19 || h < 5) return new Color(0.06f, 0.08f, 0.28f, 0.42f);
            return Color.clear;
        }
        string TimeName { get { int h = Hour; return h >= 5 && h < 7 ? "Morning" : h >= 17 && h < 19 ? "Evening" : h >= 19 || h < 5 ? "Night" : "Day"; } }

        void CycleTimeForTesting()
        {
            int[] seq = { 6, 12, 18, 22, -1 };
            int i = Array.IndexOf(seq, hourOverride);
            hourOverride = seq[(i + 1) % seq.Length];
            Toast(hourOverride < 0 ? "Time of day: real clock (" + TimeName + ")" : "Testing: it's " + TimeName.ToLower() + " now.");
        }

        void DrawWorldAtmosphere(float vw)
        {
            if (World.Cur == null || mode == Mode.Battle) return;
            if (World.Cur.theme == "marsh" && Outdoors)   // rain, like Gen 3's Route 119
            {
                Fill(new Rect(0, 0, vw, 540), new Color(0.1f, 0.15f, 0.3f, 0.14f));
                float t = Time.time;
                for (int i = 0; i < 90; i++)
                {
                    float x = (i * 73.7f + t * 160f) % (vw + 60) - 30;
                    float y = (i * 131.3f + t * 620f) % 580 - 30;
                    Fill(new Rect(x, y, 2, 12), new Color(0.8f, 0.88f, 1f, 0.38f));
                    Fill(new Rect(x - 2, y + 12, 2, 5), new Color(0.8f, 0.88f, 1f, 0.25f));
                }
            }
            if (Outdoors) { var c = DayTint(); if (c.a > 0) Fill(new Rect(0, 0, vw, 540), c); }
        }

        // ---------------- battle scene ----------------
        void DrawBattleScene(float vw, float ox)
        {
            Texture2D bg, pl;
            string battleKind = BattleKind();
            if (!sceneBackTex.TryGetValue(battleKind, out bg)) { bg = SpriteFactory.BattleBack(battleKind); sceneBackTex[battleKind] = bg; }
            if (!scenePlatTex.TryGetValue(battleKind, out pl)) { pl = SpriteFactory.BattlePlatform(battleKind); scenePlatTex[battleKind] = pl; }
            GUI.DrawTexture(new Rect(0, 0, vw, 400), bg);
            if (Outdoors) { var c = DayTint(); if (c.a > 0) Fill(new Rect(0, 0, vw, 400), new Color(c.r, c.g, c.b, c.a * 0.9f)); }
            GUI.DrawTexture(new Rect(ox + 550, 203, 320, 88), pl);
            GUI.DrawTexture(new Rect(ox + 70, 352, 360, 99), pl);

            // the trainers, before they send out their MonCubs
            if (trainer != null && enemyIntro < 0f && trainer.Sprites != null)
            {
                float k = Mathf.Clamp01((enemyIntro + 0.35f) / 0.35f);
                float h = 180, w = h * 16f / SpriteFactory.PersonH;
                GUI.DrawTexture(new Rect(ox + 710 - w / 2 + k * 420, 250 - h, w, h), trainer.Sprites[0].texture);
            }
            if (playerIntro < 0f)
            {
                float k = playerHeld ? 0f : Mathf.Clamp01((playerIntro + 0.35f) / 0.35f);
                float h = 220, w = h * 16f / SpriteFactory.PersonH;
                GUI.DrawTexture(new Rect(ox + 250 - w / 2 - k * 460, 402 - h, w, h), playerSprites[5].texture);
            }
        }

        // how big the MonCub is while it comes out of its orb (t: 0 thrown -> 1 out)
        static float SendOutScale(float t)
        {
            if (t >= 1f) return 1f;
            if (t < 0.5f) return 0f;
            float k = Mathf.Clamp01((t - 0.5f) / 0.4f);
            return 1f - (1f - k) * (1f - k);
        }

        // the orb arcs onto the platform and bursts open with a flash
        void DrawSendOut(float t, Vector2 ground, float size, bool player, float ox)
        {
            if (t < 0f || t >= 1f) return;
            if (t < 0.5f)
            {
                float k = t / 0.5f;
                var from = player ? new Vector2(ox + 120, 330) : new Vector2(ox + 940, 120);
                var to = new Vector2(ground.x, ground.y - size * 0.35f);
                float x = Mathf.Lerp(from.x, to.x, k), y = Mathf.Lerp(from.y, to.y, k) - Mathf.Sin(k * Mathf.PI) * 90f;
                float sq = 30 * (0.8f + 0.2f * Mathf.Abs(Mathf.Cos(k * Mathf.PI * 5)));
                GUI.DrawTexture(new Rect(x - sq / 2, y - 15, sq, 30), orbTex);
                if (k > 0.97f && !sendPopped[player ? 1 : 0]) { sendPopped[player ? 1 : 0] = true; Sfx("pop"); }
                if (k < 0.1f) sendPopped[player ? 1 : 0] = false;
                return;
            }
            float p = Mathf.Clamp01((t - 0.5f) / 0.3f);
            if (p < 1f)
            {
                float r = 20 + p * size * 0.6f;
                Fill(new Rect(ground.x - r, ground.y - size * 0.4f - r * 0.6f, r * 2, r * 1.2f), new Color(1f, 1f, 1f, (1f - p) * 0.7f));
            }
        }
        readonly bool[] sendPopped = new bool[2];

        void Cry(Creature c)
        {
            if (c == null) return;
            Sfx("cry:" + c.speciesId + ":" + Mathf.Max(1, c.Species.Stage));
        }
    
        // ---------------- the battle transition, like Gen 3-5 ----------------
        // The world flashes twice, then a wipe covers it: bars for wild MonCubs, blinds for trainers,
        // shutters with a bright streak for Gym Leaders, the rival, the Elite Four and legendaries.
        // Then the battle opens up from the middle.
        public const float TransOut = 0.95f, TransDur = 1.3f;
        float transT = 99f;
        int transKind;

        void StartTransition()
        {
            transT = 0f;
            transKind = trainer == null ? (Enemy.Species.Legendary ? 2 : 0)
                : (trainer.D.kind == "leader" || trainer.D.kind == "champion" || IsRival(trainer.D) ? 2 : 1);
        }

        IEnumerator PlayTransition()
        {
            while (transT < TransDur) { transT += Time.deltaTime; yield return null; }
        }

        bool TransitionCovers { get { return transT < TransOut; } }

        void DrawTransition(float vw)
        {
            if (transT >= TransDur) return;
            if (transT >= TransOut)
            {
                // the battle opens from the middle
                float p = Mathf.Clamp01((transT - TransOut) / (TransDur - TransOut));
                float hh = 270f * (1f - p * p);
                Fill(new Rect(0, 0, vw, hh), Color.black);
                Fill(new Rect(0, 540 - hh, vw, hh), Color.black);
                return;
            }
            // two quick white flashes
            if (transT < 0.32f)
            {
                float f = Mathf.Sin(transT / 0.16f * Mathf.PI);
                Fill(new Rect(0, 0, vw, 540), new Color(1, 1, 1, Mathf.Abs(f) * 0.85f));
                return;
            }
            float t = Mathf.Clamp01((transT - 0.32f) / (TransOut - 0.32f - 0.05f));
            if (transKind == 0)
            {
                // eight bars, sliding in from alternate sides
                int n = 8; float bh = 540f / n;
                for (int i = 0; i < n; i++)
                {
                    float k = Mathf.Clamp01(t * 1.6f - i * 0.075f);
                    float w = vw * k;
                    Fill(new Rect(i % 2 == 0 ? 0 : vw - w, i * bh, w, bh + 1), Color.black);
                }
            }
            else if (transKind == 1)
            {
                // blinds drop down one after another, with an orb rolling across
                int n = 12; float bw = vw / n;
                for (int i = 0; i < n; i++)
                {
                    float k = Mathf.Clamp01(t * 1.7f - i * 0.06f);
                    Fill(new Rect(i * bw, 0, bw + 1, 540 * k), Color.black);
                }
                if (orbTex != null && t < 0.95f)
                {
                    float x = -60 + (vw + 120) * t, y = 270 - 40;
                    var m = GUI.matrix;
                    GUIUtility.RotateAroundPivot(t * 720f, new Vector2(x + 40, y + 40));
                    GUI.DrawTexture(new Rect(x, y, 80, 80), orbTex);
                    GUI.matrix = m;
                }
            }
            else
            {
                // shutters close from top and bottom, then a bright streak where they meet
                float k = Mathf.Clamp01(t * 1.25f);
                float hh = 270f * k * k;
                Fill(new Rect(0, 0, vw, hh), Color.black);
                Fill(new Rect(0, 540 - hh, vw, hh), Color.black);
                if (k > 0.55f)
                {
                    float sw = vw * Mathf.Clamp01((k - 0.55f) / 0.4f);
                    Fill(new Rect(vw / 2 - sw / 2, 262, sw, 16), new Color(1f, 0.85f, 0.3f, 1f));
                    Fill(new Rect(vw / 2 - sw / 2, 267, sw, 6), Color.white);
                }
            }
        }
    }
}
