using System.Collections;
using UnityEngine;
using UnityEngine.InputSystem;

namespace MonsterGame
{
    // The opening, like the Pokemon games: Dr. Hazel welcomes you, a MonCub pops out of a Catch Orb,
    // she asks if you're a boy or a girl and what your name is, then you shrink into the world.
    public partial class GameManager
    {
        // steps: 0-4 Hazel talks (orb at 2), 5 boy/girl, 6 name, 7 "is that right?", 8-9 Hazel again, 10 shrink and go
        int introStep;
        float introT, introChars, introStepT;
        Texture2D[] hazelTex, kidTex;
        Texture2D spotTex;
        const int IntroMon = 5;   // Puffbun

        string IntroLine()
        {
            string n = save != null && !string.IsNullOrEmpty(save.playerName) ? save.playerName : "";
            switch (introStep)
            {
                case 0: return "Hello there! Welcome to the world of MonCubs!";
                case 1: return "My name is Dr. Hazel. Everyone around here calls me the MonCub Professor.";
                case 2: return "This world is home to amazing creatures called MonCubs!";
                case 3: return "Some people keep MonCubs as friends. Others train them for battles. As for me... I study them, to learn all their secrets.";
                case 4: return "But that's enough about me. Tell me a little about yourself!";
                case 5: return "Now, are you a boy, or are you a girl?";
                case 6: return "And what's your name?";
                case 7: return "So your name is " + n + "? Is that right?";
                case 8: return n + "! Your very own MonCub story is about to begin!";
                case 9: return "A world of dreams and adventures with MonCubs is waiting for you! Let's go!";
            }
            return "";
        }

        void StartIntro()
        {
            introStep = 0; introT = 0; introChars = 0; introStepT = 0;
            nameInput = ""; nameGender = 0;
            if (hazelTex == null)
            {
                hazelTex = new Texture2D[2];
                for (int fr = 0; fr < 2; fr++) hazelTex[fr] = SpriteFactory.Person(0, fr == 0 ? 0 : 1, Color.white, Color.white, Dex.Hex("#8D6E63"), false, true);
                kidTex = new[]
                {
                    SpriteFactory.Person(0, 0, Dex.Hex("#D83A3A"), Dex.Hex("#3A6FD8"), Dex.Hex("#5A3A1A"), true),
                    SpriteFactory.Person(0, 0, Dex.Hex("#F5F5F5"), Dex.Hex("#E53935"), Dex.Hex("#4E342E"), true, true),
                };
                spotTex = SpriteFactory.Spotlight();
            }
            mode = Mode.Intro;
        }

        void IntroNext(int step)
        {
            introStep = step; introChars = 0; introStepT = 0;
            if (step == 3 || step == 8) Sfx("click");
        }

        bool IntroTyped { get { return introChars >= IntroLine().Length; } }

        // Space / Enter / click: finish the line, or go on to the next one
        void IntroAdvance()
        {
            if (introStep == 5 || introStep == 6 || introStep == 7 || introStep >= 10) return;
            if (!IntroTyped) { introChars = 9999; return; }
            if (introStep == 2 && introStepT < 1.4f) return;   // let the orb finish popping
            if (introStep == 9) { IntroNext(10); Sfx("throw"); return; }
            IntroNext(introStep + 1);
        }

        void UpdateIntro(GameKeys kb)
        {
            introT += Time.deltaTime; introStepT += Time.deltaTime;
            introChars += Time.deltaTime * (save != null && save.textSpeed == 0 ? 30f : save != null && save.textSpeed == 2 ? 120f : 55f);
            if (introStep == 2 && introStepT > 0.55f && introStepT - Time.deltaTime <= 0.55f) Sfx("pop");
            if (kb == null) return;
            if (introStep == 5)
            {
                if (kb.leftArrowKey.wasPressedThisFrame || kb.aKey.wasPressedThisFrame) IntroPickGender(0);
                if (kb.rightArrowKey.wasPressedThisFrame || kb.dKey.wasPressedThisFrame) IntroPickGender(1);
                if (introStepT > 0.5f && (kb.enterKey.wasPressedThisFrame || kb.spaceKey.wasPressedThisFrame)) { BuildPlayerSprites(nameGender); IntroNext(6); }   // a short pause so mashing Space doesn't skip the choice
                return;
            }
            if (introStep == 6) return;   // the text field handles Enter
            if (introStep == 7)
            {
                if (introStepT > 0.5f && (kb.enterKey.wasPressedThisFrame || kb.spaceKey.wasPressedThisFrame)) IntroNext(8);
                if (kb.escapeKey.wasPressedThisFrame || kb.backspaceKey.wasPressedThisFrame) IntroNext(6);
                return;
            }
            if (introStep == 10)
            {
                if (introStepT > 2.2f) IntroFinish();
                return;
            }
            if (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame || kb.zKey.wasPressedThisFrame) IntroAdvance();
            if (kb.escapeKey.wasPressedThisFrame && introStep < 4) IntroNext(4);   // skip Hazel's speech
        }

        void IntroPickGender(int g)
        {
            if (nameGender != g) Sfx("click");
            nameGender = g;
        }

        void IntroConfirmName()
        {
            string n = (nameInput ?? "").Trim();
            if (n.Length == 0) n = nameGender == 1 ? "Mia" : "Alex";
            if (n.Length > 12) n = n.Substring(0, 12);
            save.playerName = n;
            save.playerGender = nameGender;
            IntroNext(7);
        }

        void IntroFinish()
        {
            EnterWorld();
            fade = 1f;
            StartCoroutine(IntroFadeIn());
            ShowDialog("", new[]
            {
                "Welcome to the world of MonCubs, " + save.playerName + "!",
                "Dr. Hazel is waiting for you at her MonCub Lab. It's the building with the green roof, just up the path.",
                "She'll let you choose your very first MonCub!"
            }, null);
        }

        IEnumerator IntroFadeIn()
        {
            yield return new WaitForSeconds(0.2f);
            while (fade > 0f) { fade = Mathf.MoveTowards(fade, 0f, Time.deltaTime * 1.5f); yield return null; }
        }

        // ---------------- drawing ----------------
        void DrawIntro(float vw)
        {
            // a deep night-blue backdrop that brightens towards the bottom, like the Gen 3-5 intros
            for (int i = 0; i < 18; i++)
            {
                float k = i / 17f;
                Fill(new Rect(0, i * 30, vw, 31), Color.Lerp(new Color(0.05f, 0.07f, 0.16f), new Color(0.16f, 0.27f, 0.42f), k));
            }
            // drifting sparkles
            for (int i = 0; i < 26; i++)
            {
                float x = (i * 137.5f + introT * (8 + i % 5 * 3)) % (vw + 40) - 20;
                float y = 30 + (i * 71) % 300 + Mathf.Sin(introT + i) * 6;
                float a = 0.25f + 0.25f * Mathf.Sin(introT * 2f + i * 1.7f);
                Fill(new Rect(x, y, 3, 3), new Color(1f, 1f, 0.85f, a));
            }

            float cx = vw / 2;
            float appear = Mathf.Clamp01(introT / 0.9f);
            var oldC = GUI.color;
            bool hazel = introStep <= 4 || introStep == 8 || introStep == 9;

            if (hazel)
            {
                bool withMon = introStep >= 2 && introStep <= 4;
                float hx = withMon ? cx - 130 : cx;
                GUI.color = new Color(1, 1, 1, appear);
                GUI.DrawTexture(new Rect(hx - 110, 318, 220, 50), spotTex);
                float h = 240, w = h * 16f / SpriteFactory.PersonH;
                int fr = !IntroTyped && ((int)(introT * 6) % 2 == 0) ? 1 : 0;   // a little bob while she talks
                GUI.DrawTexture(new Rect(hx - w / 2, 335 - h + (fr == 1 ? -3 : 0), w, h), hazelTex[0]);
                GUI.color = oldC;
                if (withMon) DrawIntroMon(cx + 150);
            }
            else if (introStep == 5)
            {
                for (int g = 0; g < 2; g++)
                {
                    float kx = cx + (g == 0 ? -150 : 150);
                    bool sel = nameGender == g;
                    GUI.color = sel ? Color.white : new Color(1, 1, 1, 0.45f);
                    GUI.DrawTexture(new Rect(kx - 100, 318, 200, 46), spotTex);
                    float h = sel ? 230 : 200, w = h * 16f / SpriteFactory.PersonH;
                    GUI.DrawTexture(new Rect(kx - w / 2, 335 - h + (sel ? Mathf.Sin(introT * 5) * 3 : 0), w, h), kidTex[g]);
                    GUI.color = oldC;
                    if (GUI.Button(new Rect(kx - 60, 345, 120, 40), g == 0 ? "Boy" : "Girl", button))
                    {
                        if (nameGender == g) { BuildPlayerSprites(g); IntroNext(6); }
                        else IntroPickGender(g);
                    }
                }
            }
            else if (introStep == 6 || introStep == 7)
            {
                GUI.DrawTexture(new Rect(cx - 100, 300, 200, 46), spotTex);
                float h = 200, w = h * 16f / SpriteFactory.PersonH;
                GUI.DrawTexture(new Rect(cx - w / 2, 318 - h, w, h), kidTex[nameGender]);
                if (introStep == 6)
                {
                    GUI.SetNextControlName("IntroName");
                    var field = new GUIStyle(GUI.skin.textField) { fontSize = 24, alignment = TextAnchor.MiddleCenter };
                    nameInput = GUI.TextField(new Rect(cx - 150, 336, 300, 44), nameInput ?? "", 12, field);
                    GUI.FocusControl("IntroName");
                    var e = Event.current;
                    if (introStepT > 0.3f && e.type == EventType.KeyDown && (e.keyCode == KeyCode.Return || e.keyCode == KeyCode.KeypadEnter)) { IntroConfirmName(); e.Use(); }
                    if (GUI.Button(new Rect(cx + 160, 336, 110, 44), "That's me!", button)) IntroConfirmName();
                }
                else
                {
                    if (GUI.Button(new Rect(cx - 130, 338, 120, 42), "Yes", button)) IntroNext(8);
                    if (GUI.Button(new Rect(cx + 10, 338, 120, 42), "No", button)) IntroNext(6);
                }
            }
            else if (introStep == 10)
            {
                // you shrink down to your size in the world, then everything fades out
                float t = introStepT;
                float s = Mathf.Lerp(240f, 30f, Mathf.SmoothStep(0, 1, Mathf.Clamp01((t - 0.3f) / 1.1f)));
                float w = s * 16f / SpriteFactory.PersonH;
                GUI.DrawTexture(new Rect(cx - w / 2, 335 - s, w, s), playerSprites[0].texture);
                float a = Mathf.Clamp01((t - 1.5f) / 0.6f);
                Fill(new Rect(0, 0, vw, 540), new Color(0, 0, 0, a));
                return;
            }

            // the text box
            var box = new Rect(cx - 420, 400, 840, 116);
            Panel(box);
            string line = IntroLine();
            int shown = Mathf.Min(line.Length, (int)introChars);
            if (hazel) GUI.Label(new Rect(box.x + 18, box.y + 8, 300, 26), "<b>Dr. Hazel</b>", small);
            GUI.Label(new Rect(box.x + 18, box.y + (hazel ? 32 : 18), box.width - 36, box.height - 40), line.Substring(0, shown), label);
            if (IntroTyped && introStep != 5 && introStep != 6 && introStep != 7 && (int)(introT * 2) % 2 == 0)
                GUI.Label(new Rect(box.xMax - 34, box.yMax - 32, 24, 24), "▼", label);
            if (introStep < 4) GUI.Label(new Rect(cx - 200, 518, 400, 20), "<size=12>Space / click: next     Esc: skip</size>", labelCenter);

            // click anywhere (outside the buttons) to go on
            var ev = Event.current;
            if (ev.type == EventType.MouseDown && ev.button == 0 && introStep != 5 && introStep != 6 && introStep != 7) { IntroAdvance(); ev.Use(); }
        }

        // the orb flies out of Dr. Hazel's hand, pops open, and a MonCub appears
        void DrawIntroMon(float mx)
        {
            float t = introStep == 2 ? introStepT : 9f;
            GUI.DrawTexture(new Rect(mx - 100, 318, 200, 46), spotTex);
            if (t < 0.55f)
            {
                float k = t / 0.55f;
                float x = Mathf.Lerp(mx - 200, mx, k), y = Mathf.Lerp(250, 300, k) - Mathf.Sin(k * Mathf.PI) * 110;
                GUIUtility.RotateAroundPivot(k * 720f, new Vector2(x, y));
                GUI.DrawTexture(new Rect(x - 18, y - 18, 36, 36), orbTex);
                GUI.matrix = Matrix4x4.TRS(Vector3.zero, Quaternion.identity, new Vector3(Screen.height / 540f, Screen.height / 540f, 1f));
                return;
            }
            float p = Mathf.Clamp01((t - 0.55f) / 0.5f);
            if (p < 1f)   // a white flash
            {
                float r = 30 + p * 90;
                var old = GUI.color; GUI.color = new Color(1, 1, 1, 1 - p);
                GUI.DrawTexture(new Rect(mx - r, 280 - r, r * 2, r * 2), spotTex);
                GUI.color = old;
            }
            float size = 170 * Mathf.Min(1f, 0.3f + p * 0.9f);
            float bob = Mathf.Sin(introT * 2.5f) * 4;
            GUI.DrawTexture(new Rect(mx - size / 2, 340 - size + bob, size, size), Front(IntroMon));
        }
    }
}
