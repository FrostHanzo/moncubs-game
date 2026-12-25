using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace MonsterGame
{
    // Every on-screen menu and box (Unity IMGUI, scaled to a 960x540 layout).
    public partial class GameManager
    {
        GUIStyle label, labelCenter, title, button, small;
        int dexPage, dexSel = -1;
        const int DexCols = 8, DexRows = 4;

        // Satchel / Mart state
        static readonly string[] BagTabs = { "Orbs", "Medicine", "Berries", "Battle", "Items", "LMs", "Treasure", "Key" };
        string bagAction = "";   // "use", "give" or "teach" while picking a MonCub
        int lmForget = -1;       // party index being taught an LM while choosing a move to forget
        bool shopSelling;
        int bagTab;
        string bagSel;
        bool bagInBattle, bagPickTarget;
        string bagMsg = "";
        Vector2 bagScroll, shopScroll;
        List<ItemData> shopStock = new List<ItemData>();
        string shopMsg = "";

        int builtTextStyle = -1;

        void EnsureStyles()
        {
            int ts = save != null ? save.textStyle : 0;
            if (label != null && builtTextStyle == ts) return;
            builtTextStyle = ts;
            int bump = ts == 2 ? 3 : 0;
            var fs = ts == 1 ? FontStyle.Bold : FontStyle.Normal;
            label = new GUIStyle(GUI.skin.label) { fontSize = 20 + bump, wordWrap = true, richText = true, fontStyle = fs };
            label.normal.textColor = Color.white;
            labelCenter = new GUIStyle(label) { alignment = TextAnchor.MiddleCenter };
            small = new GUIStyle(label) { fontSize = 15 + bump };
            title = new GUIStyle(labelCenter) { fontSize = 64, fontStyle = FontStyle.Bold };
            button = new GUIStyle(GUI.skin.button) { fontSize = 20, richText = true, wordWrap = true };
        }

        void OnGUI()
        {
            EnsureStyles();
            float s = Screen.height / 540f;
            GUI.matrix = Matrix4x4.TRS(Vector3.zero, Quaternion.identity, new Vector3(s, s, 1f));
            float vw = Screen.width / s;

            switch (mode)
            {
                case Mode.Title: DrawTitle(vw); break;
                case Mode.Name: DrawNameEntry(vw); break;
                case Mode.Intro: DrawIntro(vw); break;
                case Mode.Opening: DrawOpening(vw); break;
                case Mode.Nickname: DrawNickname(vw); break;
                case Mode.Summary: DrawSummary(vw); break;
                case Mode.PC: DrawPC(vw); break;
                case Mode.Ending: DrawEnding(vw); break;
                case Mode.Menu: DrawWorldHud(vw); DrawMenu(vw); break;
                case Mode.Starter: DrawStarter(vw); break;
                case Mode.World: case Mode.Cutscene: DrawWorldHud(vw); DrawMoveDebug(); break;
                case Mode.Dialog: DrawWorldHud(vw); DrawDialog(vw); break;
                case Mode.Battle: if (!TransitionCovers) { if (format != BattleFormat.Single) DrawMultiBattle(vw); else DrawBattle(vw); } DrawTransition(vw); break;
                case Mode.Party: DrawParty(vw); break;
                case Mode.Dex: DrawDex(vw); break;
                case Mode.Map: DrawMap(vw); break;
                case Mode.Bag: DrawBag(vw, new Rect(vw / 2 - 450, 20, 900, 500)); break;
                case Mode.Shop: DrawShop(vw); break;
            }
            if (fade > 0f) Fill(new Rect(0, 0, vw, 540), new Color(0, 0, 0, fade));
        }

        // ---------------- helpers ----------------
        void Fill(Rect r, Color c)
        {
            var old = GUI.color;
            GUI.color = c;
            GUI.DrawTexture(r, white);
            GUI.color = old;
        }

        // ---- box looks (Options) ----
        static readonly string[] BoxColorNames = { "Midnight", "Charcoal", "Forest", "Plum", "Ocean" };
        static readonly Color[] BoxColors =
        {
            new Color(0.11f, 0.13f, 0.20f, 0.96f), new Color(0.16f, 0.16f, 0.17f, 0.96f), new Color(0.10f, 0.22f, 0.15f, 0.96f),
            new Color(0.22f, 0.12f, 0.24f, 0.96f), new Color(0.07f, 0.20f, 0.26f, 0.96f)
        };
        static readonly string[] BorderNames = { "White", "Gold", "Silver Double", "Wood", "Thin" };
        static readonly string[] TextStyleNames = { "Normal", "Bold", "Large" };

        void Panel(Rect r)
        {
            int bc = save != null ? Mathf.Clamp(save.boxColor, 0, BoxColors.Length - 1) : 0;
            int bd = save != null ? save.boxBorder : 0;
            DrawBorder(r, bd);
            Fill(r, BoxColors[bc]);
            if (bd == 2) Outline(new Rect(r.x + 3, r.y + 3, r.width - 6, r.height - 6), 1, new Color(0.78f, 0.8f, 0.85f, 0.9f));
            if (bd == 3) Outline(r, 1, new Color(0.85f, 0.65f, 0.4f, 1f));
        }

        void DrawBorder(Rect r, int style)
        {
            switch (style)
            {
                case 1:   // gold with a dark edge
                    Fill(new Rect(r.x - 4, r.y - 4, r.width + 8, r.height + 8), new Color(0.3f, 0.22f, 0.05f, 1f));
                    Fill(new Rect(r.x - 3, r.y - 3, r.width + 6, r.height + 6), new Color(0.95f, 0.78f, 0.3f, 1f));
                    break;
                case 2:   // silver outer line (the inner line is drawn inside the box)
                    Fill(new Rect(r.x - 2, r.y - 2, r.width + 4, r.height + 4), new Color(0.78f, 0.8f, 0.85f, 1f));
                    break;
                case 3:   // wood frame
                    Fill(new Rect(r.x - 5, r.y - 5, r.width + 10, r.height + 10), new Color(0.35f, 0.22f, 0.12f, 1f));
                    Fill(new Rect(r.x - 4, r.y - 4, r.width + 8, r.height + 8), new Color(0.55f, 0.36f, 0.2f, 1f));
                    break;
                case 4:   // thin
                    Fill(new Rect(r.x - 1, r.y - 1, r.width + 2, r.height + 2), new Color(0.75f, 0.75f, 0.8f, 0.9f));
                    break;
                default:  // white
                    Fill(new Rect(r.x - 3, r.y - 3, r.width + 6, r.height + 6), new Color(0.95f, 0.95f, 0.95f, 0.95f));
                    break;
            }
        }

        void Outline(Rect r, float t, Color c)
        {
            Fill(new Rect(r.x, r.y, r.width, t), c);
            Fill(new Rect(r.x, r.yMax - t, r.width, t), c);
            Fill(new Rect(r.x, r.y, t, r.height), c);
            Fill(new Rect(r.xMax - t, r.y, t, r.height), c);
        }

        void HpBar(Rect r, float cur, int max)
        {
            float pct = Mathf.Clamp01(cur / Mathf.Max(1, max));
            Fill(r, new Color(0.15f, 0.15f, 0.15f));
            Color c = pct > 0.5f ? new Color(0.3f, 0.85f, 0.4f) : pct > 0.2f ? new Color(0.95f, 0.8f, 0.2f) : new Color(0.9f, 0.25f, 0.2f);
            Fill(new Rect(r.x + 2, r.y + 2, (r.width - 4) * pct, r.height - 4), c);
        }

        void TypeBadge(Rect r, ElementType t)
        {
            Fill(r, Dex.TypeColor(t));
            GUI.Label(r, "<b>" + t.ToString().ToUpper() + "</b>", new GUIStyle(small) { alignment = TextAnchor.MiddleCenter, fontSize = 13 });
        }

        float TypeBadges(float x, float y, SpeciesData s, float w = 92, float h = 20)
        {
            TypeBadge(new Rect(x, y, w, h), s.Type);
            if (!s.HasType2) return w;
            TypeBadge(new Rect(x + w + 4, y, w, h), s.Type2);
            return w * 2 + 4;
        }

        static float SizeOf(Creature c) { return Mathf.Clamp(c.Species.Size, 0.85f, 1.3f); }

        static readonly string[] BadgeColors = { "#43A047", "#1E88E5", "#E53935", "#FDD835", "#8D6E63", "#81D4FA", "#AB47BC", "#5E35B1" };

        void BadgeRow(float x, float y, float size)
        {
            for (int i = 0; i < 8; i++)
            {
                var r = new Rect(x + i * (size + 6), y, size, size);
                bool has = save.badges.Contains(i);
                Fill(r, has ? Dex.Hex(BadgeColors[i]) : new Color(0.25f, 0.27f, 0.35f));
                if (has) GUI.Label(r, "<b>" + (i + 1) + "</b>", new GUIStyle(small) { alignment = TextAnchor.MiddleCenter });
            }
        }

        // ---------------- title + starter ----------------
        void DrawTitle(float vw)
        {
            // Gen 4 style: the legendary's glowing outline behind the logo, then PRESS START
            EnsureTitleArt();
            DrawAmethystSky(vw, 1f);
            DrawLegend(vw, 1f, 1f);
            DrawLogo(vw, 28);
            if (!titlePressed)
            {
                if ((int)(Time.time * 1.6f) % 2 == 0) GUI.Label(new Rect(0, 430, vw, 40), "<size=28><b>PRESS START</b></size>", labelCenter);
                GUI.Label(new Rect(0, 500, vw, 24), "<size=13><color=#D8C8FFAA>© 2026 FrostHanzo · MonCubs Amethyst</color></size>", labelCenter);
                return;
            }

            float bx = vw / 2 - 130;
            if (confirmNew)
            {
                GUI.Label(new Rect(0, 350, vw, 30), "Start over? This replaces your saved game.", labelCenter);
                if (GUI.Button(new Rect(bx - 70, 395, 180, 50), "Yes, start over", button)) { confirmNew = false; NewGame(); }
                if (GUI.Button(new Rect(bx + 150, 395, 180, 50), "Cancel", button)) confirmNew = false;
                return;
            }
            float y = 360;
            if (hasSave)
            {
                if (GUI.Button(new Rect(bx, y, 260, 50), "Continue", button)) Continue();
                if (!string.IsNullOrEmpty(continueInfo)) GUI.Label(new Rect(0, y + 50, vw, 22), "<size=13>" + continueInfo + "</size>", labelCenter);
                y += 74;
            }
            if (GUI.Button(new Rect(bx, y, 260, 50), "New Game", button))
            {
                if (hasSave) confirmNew = true; else NewGame();
            }
        }

        void DrawStarter(float vw)
        {
            Fill(new Rect(0, 0, vw, 540), new Color(0.04f, 0.07f, 0.14f, 0.9f));
            GUI.Label(new Rect(0, 14, vw, 40), "<size=30><b>Choose your first MonCub</b></size>", labelCenter);
            GUI.Label(new Rect(0, 50, vw, 26), "<size=15>Dr. Hazel raised these three. Which one will be your partner?</size>", labelCenter);
            float cardW = 270, gap = 24, x0 = vw / 2 - (cardW * 3 + gap * 2) / 2;
            for (int i = 0; i < 3; i++)
            {
                var s = Dex.Species[i];
                var r = new Rect(x0 + i * (cardW + gap), 85, cardW, 400);
                Panel(r);
                GUI.DrawTexture(new Rect(r.x + 55, r.y + 10 + Mathf.Sin(Time.time * 2.5f + i) * 4f, 160, 160), Front(i));
                GUI.Label(new Rect(r.x, r.y + 175, cardW, 34), "<size=26><b>" + s.Name + "</b></size>", labelCenter);
                TypeBadge(new Rect(r.x + 85, r.y + 212, 100, 24), s.Type);
                GUI.Label(new Rect(r.x + 16, r.y + 245, cardW - 32, 100), s.Blurb, small);
                if (GUI.Button(new Rect(r.x + 30, r.y + 342, cardW - 60, 46), "Choose " + s.Name, button)) ChooseStarter(i);
            }
            if (GUI.Button(new Rect(vw / 2 - 70, 492, 140, 38), "Not yet", button)) mode = Mode.World;
        }

        // ---------------- world ----------------
        void DrawWorldHud(float vw)
        {
            if (save == null) return;
            DrawWorldAtmosphere(vw);   // day/night colour and rain (GameManager.Scene.cs)
            // just the coins, faint in the corner (team, MonDex and badges live in the menu, like Gen 3-5)
            var oldC = GUI.color;
            GUI.color = new Color(1, 1, 1, 0.45f);
            GUI.Label(new Rect(14, 8, 240, 24), "<size=14>Coins  " + save.coins.ToString("N0") + "</size>", small);
            if (save.repelSteps > 0) GUI.Label(new Rect(14, 28, 240, 22), "<size=12>Repel: " + save.repelSteps + "</size>", small);
            GUI.color = oldC;

            if (mode == Mode.World)
                GUI.Label(new Rect(14, 512, vw - 28, 26), GameKeys.PadConnected
                    ? "<size=13>Stick move   B run   A talk   X/Start menu   Y bike   Select map</size>"
                    : "<size=13>WASD move   Shift run   Space talk   F fish   Esc menu   B Satchel   P team   M MonDex   R bike</size>", small);

            if (!string.IsNullOrEmpty(banner) && Time.time < bannerUntil)
            {
                var b = new Rect(vw / 2 - 170, 14, 340, 40);
                Panel(b);
                GUI.Label(b, "<b>" + banner + "</b>", labelCenter);
            }

            if (mode == Mode.World && !string.IsNullOrEmpty(toast) && Time.time < toastUntil)
            {
                var t = new Rect(vw / 2 - 330, 420, 660, 70);
                Panel(t);
                GUI.Label(new Rect(t.x + 16, t.y + 8, t.width - 32, t.height - 16), toast, label);
            }
        }

        void DrawDialog(float vw)
        {
            var t = new Rect(vw / 2 - 420, 395, 840, 120);
            Panel(t);
            float y = t.y + 10;
            if (!string.IsNullOrEmpty(dialogSpeaker))
            {
                GUI.Label(new Rect(t.x + 16, y, t.width - 32, 28), "<b><color=#FFD54F>" + dialogSpeaker + "</color></b>", label);
                y += 28;
            }
            GUI.Label(new Rect(t.x + 16, y, t.width - 32, t.yMax - y - 8), dialogLine, label);
            if (YesNoShowing) DrawYesNo(t);
            else if (!cutscene && Mathf.Repeat(Time.time, 1f) < 0.6f) GUI.Label(new Rect(t.xMax - 34, t.yMax - 30, 24, 24), ">>", small);
        }

        // ---------------- battle ----------------
        void DrawBattle(float vw)
        {
            var foe = Enemy;
            if (foe == null) return;
            float ox = (vw - 960) / 2f;

            DrawBattleScene(vw, ox);   // backdrop, platforms and time of day (GameManager.Scene.cs)

            bool orbE = trainer != null;
            float slideE = orbE ? 0f : (1f - Mathf.Clamp01(enemyIntro)) * 520f;
            float popE = orbE ? SendOutScale(enemyIntro) : 1f;
            float es = enemyShake > 0 ? Mathf.Sin(Time.time * 70f) * 6f : 0f;
            float bobE = Mathf.Sin(Time.time * 2.4f) * 3f;
            float sizeE = 200f * SizeOf(foe) * popE;
            var foeRect = new Rect(ox + 710 - sizeE / 2 + es + slideE, 250 - sizeE + bobE, sizeE, sizeE);
            cE = new Vector2(ox + 710, 250 - sizeE / 2); sizeEDraw = sizeE;
            if (orbE && enemyIntro < 1f) DrawSendOut(enemyIntro, new Vector2(ox + 710, 250), 180f, false, ox);
            if (catchPhase != CatchPhase.None) DrawCatch(foeRect, Front(foe), ox, sizeE, vw);
            else if (popE <= 0.01f) { }
            else if (!(enemyShake > 0 && Mathf.Repeat(Time.time * 12f, 1f) < 0.3f))
                DrawMon(foeRect, Front(foe), true, 256f, vw);
            if (sparkE >= 0f && sparkE < 1.4f) DrawSparkles(cE, sizeE, sparkE);

            var eb = new Rect(ox + 60, 40, 360, 82);
            Panel(eb);
            GUI.Label(new Rect(eb.x + 12, eb.y + 6, 250, 28), "<b>" + foe.Name + "</b>" + foe.GenderTag + (foe.shiny ? " <color=#FFD54F>★</color>" : "") + (save.Caught(foe.speciesId) ? "  <size=13><color=#FFD54F>(caught)</color></size>" : "") + "<size=13>" + StatusTag(foe.status) + "</size>", label);
            string fst = StageTags(enAtk, enDef, enSpd, enCrit);
            if (fst != "") GUI.Label(new Rect(eb.x + 12, eb.yMax - 2, 340, 22), "<size=12>" + fst + "</size>", small);
            GUI.Label(new Rect(eb.x + 270, eb.y + 6, 80, 28), "Lv " + foe.level, label);
            float bw = TypeBadges(eb.x + 12, eb.y + 50, foe.Species, 80, 20);
            HpBar(new Rect(eb.x + 20 + bw, eb.y + 50, eb.width - 32 - bw, 18), dispEnemyHp, foe.MaxHp);
            if (trainer != null)
            {
                GUI.Label(new Rect(eb.x, eb.y - 30, 360, 26), "<b>" + trainer.D.name + "</b>", small);
                for (int i = 0; i < enemyTeam.Count; i++)
                {
                    var old = GUI.color;
                    if (enemyTeam[i].Fainted) GUI.color = new Color(0.4f, 0.4f, 0.4f, 1f);
                    GUI.DrawTexture(new Rect(eb.xMax - 22 - i * 22, eb.y - 26, 18, 18), orbTex);
                    GUI.color = old;
                }
            }
            else GUI.Label(new Rect(eb.x, eb.y - 30, 360, 26), World.Cur.name, small);

            var me = Active;
            float slideP = 0f, popP = SendOutScale(playerIntro);
            float ps = playerShake > 0 ? Mathf.Sin(Time.time * 70f) * 6f : 0f;
            float bobP = Mathf.Sin(Time.time * 2.4f + 1.5f) * 3f;
            float sizeP = 220f * SizeOf(me) * (evolving ? 1f : popP);
            var pr = new Rect(ox + 250 - sizeP / 2 + ps + slideP, 400 - sizeP + bobP, sizeP, sizeP);
            if (evolving)
            {
                float speed = 2f + evoT * 6f;
                int id = Mathf.Sin(Time.time * speed) > 0 ? evoFrom : evoTo;
                GUI.DrawTexture(pr, Back(id, me.shiny));
                Fill(new Rect(0, 0, vw, 400), new Color(1f, 1f, 1f, Mathf.Clamp01(evoT / 3f) * 0.55f * (0.5f + 0.5f * Mathf.Sin(Time.time * 12f))));
            }
            else if (popP <= 0.01f) { }
            else if (!(playerShake > 0 && Mathf.Repeat(Time.time * 12f, 1f) < 0.3f))
                DrawMon(pr, Back(me), false, 402f, vw);
            if (!evolving && playerIntro < 1f) DrawSendOut(playerIntro, new Vector2(ox + 250, 400), 200f, true, ox);
            cP = new Vector2(ox + 250, 400 - sizeP / 2); sizePDraw = sizeP;
            if (sparkP >= 0f && sparkP < 1.4f) DrawSparkles(cP, sizeP, sparkP);
            DrawFx(vw);
            DrawStatBox(ox);

            var pb = new Rect(ox + 560, 270, 360, 108);
            Panel(pb);
            GUI.Label(new Rect(pb.x + 12, pb.y + 6, 250, 28), "<b>" + me.Name + "</b>" + me.GenderTag + (me.shiny ? " <color=#FFD54F>★</color>" : "") + "<size=13>" + StatusTag(me.status) + "</size>", label);
            GUI.Label(new Rect(pb.x + 270, pb.y + 6, 80, 28), "Lv " + me.level, label);
            HpBar(new Rect(pb.x + 12, pb.y + 42, 336, 18), dispPlayerHp, me.MaxHp);
            string boosts = StageTags(stAtk, stDef, stSpd, stCrit);
            GUI.Label(new Rect(pb.x + 12, pb.y + 62, 336, 24), Mathf.CeilToInt(dispPlayerHp) + " / " + me.MaxHp + " HP" + (boosts.Length > 0 ? "  <color=#FFB74D><size=12>" + boosts + "</size></color>" : ""), small);
            Fill(new Rect(pb.x + 12, pb.y + 92, 336, 6), new Color(0.2f, 0.2f, 0.25f));
            Fill(new Rect(pb.x + 12, pb.y + 92, 336 * Mathf.Clamp01(me.xp / (float)me.XpToNext), 6), new Color(0.35f, 0.65f, 1f));

            var tb = new Rect(ox + 15, 410, busy ? 930 : 560, 115);
            Panel(tb);
            GUI.Label(new Rect(tb.x + 16, tb.y + 12, tb.width - 32, tb.height - 24), battleText, label);
            if (busy) return;

            var mb = new Rect(ox + 590, 410, 355, 115);
            Panel(mb);
            float bwid = 168, bh = 50, x1 = mb.x + 6, x2 = mb.x + 181, y1 = mb.y + 6, y2 = mb.y + 59;

            if (menu == Menu.Main && InSafari && trainer == null)
            {
                // the Safari Zone: no fighting, just orbs, bait and mud
                if (GUI.Button(new Rect(x1, y1, bwid, bh), "<b>Safari Orb</b> <size=12>x" + save.Count("safari_orb") + "</size>", button)) StartCoroutine(ThrowOrb("safari_orb"));
                if (GUI.Button(new Rect(x2, y1, bwid, bh), "<b>Bait</b>", button)) StartCoroutine(SafariBait(false));
                if (GUI.Button(new Rect(x1, y2, bwid, bh), "<b>Mud</b>", button)) StartCoroutine(SafariBait(true));
                if (GUI.Button(new Rect(x2, y2, bwid, bh), "<b>Run</b>", button)) StartCoroutine(TryRun());
            }
            else if (menu == Menu.Main)
            {
                if (GUI.Button(new Rect(x1, y1, bwid, bh), "<b>Fight</b>", button))
                {
                    if (me.NoPPLeft()) { battleText = me.Name + " has no moves left!"; StartCoroutine(UseMove("Struggle")); }   // like the games: Struggle
                    else menu = Menu.Fight;
                }
                if (GUI.Button(new Rect(x2, y1, bwid, bh), "<b>Satchel</b>", button)) { OpenBag(true); menu = Menu.Bag; }
                if (GUI.Button(new Rect(x1, y2, bwid, bh), "<b>Team</b>", button)) menu = Menu.Swap;
                if (GUI.Button(new Rect(x2, y2, bwid, bh), "<b>Run</b>", button)) StartCoroutine(TryRun());
            }
            else if (menu == Menu.Fight)
            {
                var moves = me.KnownMoves();
                Rect[] slots = { new Rect(x1, y1, bwid, bh), new Rect(x2, y1, bwid, bh), new Rect(x1, y2, bwid, bh), new Rect(x2, y2, bwid, bh) };
                for (int i = 0; i < moves.Count; i++)
                {
                    var mv = Dex.Moves[moves[i]];
                    float eff = Dex.Effectiveness(mv.Type, foe.Species);
                    string hint = eff == 0 ? " · <color=#999999>no effect</color>" : eff > 1 ? " · <color=#7CFF7C>strong!</color>" : eff < 1 ? " · <color=#FF9A9A>weak</color>" : "";
                    if (mv.IsStatus) hint = "";
                    int ppNow = me.PP(moves[i]), ppMax = Creature.MaxPP(moves[i]);
                    string ppTag = ppNow == 0 ? " · <color=#FF6E6E>PP 0/" + ppMax + "</color>" : ppNow * 4 <= ppMax ? " · <color=#FFB74D>PP " + ppNow + "/" + ppMax + "</color>" : " · PP " + ppNow + "/" + ppMax;
                    string txt = "<b>" + mv.Name + "</b>\n<size=12>" + mv.Type.ToString().ToUpper() + " · " + (mv.IsStatus ? "status" : mv.Power.ToString()) + hint + ppTag + "</size>";
                    string pick = moves[i];
                    GUI.enabled = ppNow > 0;
                    if (GUI.Button(slots[i], txt, button)) StartCoroutine(UseMove(pick));
                    GUI.enabled = true;
                }
                if (GUI.Button(new Rect(mb.x + mb.width - 70, mb.y - 34, 70, 30), "Back", button)) menu = Menu.Main;
            }
            else if (menu == Menu.Swap)
            {
                DrawSwapList(new Rect(ox + 590, 40, 355, 360), false);
                if (!forcedSwap && GUI.Button(new Rect(mb.x + 6, mb.y + 6, 343, 103), "Back", button)) menu = Menu.Main;
            }
            else if (menu == Menu.Bag)
            {
                DrawBag(vw, new Rect(ox + 20, 20, 920, 375));
                if (GUI.Button(new Rect(mb.x + 6, mb.y + 6, 343, 103), "Back", button)) { menu = Menu.Main; bagPickTarget = false; }
            }
            else if (menu == Menu.BagTarget)
            {
                DrawSwapList(new Rect(ox + 590, 40, 355, 360), true);
                if (GUI.Button(new Rect(mb.x + 6, mb.y + 6, 343, 103), "Back", button)) menu = Menu.Bag;
            }
        }

        static string StageTags(int a, int d, int s, int c)
        {
            System.Func<string, int, string> t = (n, v) => v == 0 ? "" : (v > 0 ? " <color=#7CFF7C>" + n + "+" + v + "</color>" : " <color=#FF9A9A>" + n + v + "</color>");
            return (t("ATK", a) + t("DEF", d) + t("SPD", s) + (c > 0 ? " <color=#FFB74D>CRIT+</color>" : "")).Trim();
        }

        // pickTarget: choosing who gets a Satchel item (fainted ones allowed for Revives)
        void DrawSwapList(Rect area, bool pickTarget)
        {
            Panel(area);
            string head = pickTarget ? "<b>Use " + ItemName(bagSel) + " on...</b>" : forcedSwap ? "<b>Choose who goes next</b>" : "<b>Switch MonCub</b>";
            GUI.Label(new Rect(area.x + 12, area.y + 6, area.width - 24, 28), head, label);
            for (int i = 0; i < save.party.Count; i++)
            {
                var c = save.party[i];
                var r = new Rect(area.x + 10, area.y + 40 + i * 52, area.width - 20, 48);
                bool can = pickTarget || (!c.Fainted && i != activeIdx && !(format != BattleFormat.Single && OnField(i)));
                GUI.enabled = can;
                string status = c.Fainted ? "fainted" : (!pickTarget && (i == activeIdx || (format != BattleFormat.Single && OnField(i))) ? "in battle" : c.hp + "/" + c.MaxHp + " HP") + StatusTag(c.status);
                if (GUI.Button(r, "<b>" + c.Name + "</b>" + c.GenderTag + "  Lv " + c.level + "   <size=14>" + status + "</size>", button))
                {
                    int pick = i;
                    if (pickTarget) StartCoroutine(UseBattleItem(bagSel, pick));
                    else StartCoroutine(SwapTo(pick));
                }
                GUI.enabled = true;
            }
        }

        // ---------------- Satchel (world and battle) ----------------
        void OpenBag(bool inBattle)
        {
            bagInBattle = inBattle;
            bagPickTarget = false;
            bagMsg = "";
            if (inBattle && trainer == null) bagTab = 0; else if (inBattle) bagTab = 1;
            if (!inBattle) mode = Mode.Bag;
        }

        void CloseBag() { bagPickTarget = false; CloseSub(); }

        static int TabOf(ItemKind k)
        {
            switch (k)
            {
                case ItemKind.Orb: return 0;
                case ItemKind.Medicine: case ItemKind.Revive: case ItemKind.Vitamin: case ItemKind.Treat: return 1;
                case ItemKind.Berry: return 2;
                case ItemKind.Battle: return 3;
                case ItemKind.LM: return 5;
                case ItemKind.Valuable: return 6;
                case ItemKind.Key: return 7;
                default: return 4;   // held items, evolution stones, field items
            }
        }

        static string StatusTag(string st)
        {
            switch (st)
            {
                case "brn": return "  <color=#FF7043><b>BRN</b></color>";
                case "psn": return "  <color=#BA68C8><b>PSN</b></color>";
                case "par": return "  <color=#FFD54F><b>PAR</b></color>";
                case "slp": return "  <color=#90A4AE><b>SLP</b></color>";
                case "frz": return "  <color=#81D4FA><b>FRZ</b></color>";
                default: return "";
            }
        }

        void DrawBag(float vw, Rect area)
        {
            if (!bagInBattle) Fill(new Rect(0, 0, vw, 540), new Color(0.04f, 0.07f, 0.14f, 0.9f));
            Panel(area);
            GUI.Label(new Rect(area.x + 14, area.y + 8, 300, 34), "<size=26><b>Satchel</b></size>", label);
            GUI.Label(new Rect(area.xMax - 200, area.y + 12, 186, 26), "Coins: " + save.coins, small);

            float tw = (area.width - 28) / BagTabs.Length;
            for (int i = 0; i < BagTabs.Length; i++)
            {
                var tr = new Rect(area.x + 14 + i * tw, area.y + 46, tw - 4, 34);
                Fill(tr, i == bagTab ? new Color(0.35f, 0.45f, 0.8f) : new Color(0.2f, 0.23f, 0.33f));
                if (GUI.Button(tr, BagTabs[i], new GUIStyle(labelCenter) { fontSize = 15 })) { bagTab = i; bagSel = null; bagPickTarget = false; bagMsg = ""; lmForget = -1; bagScroll = Vector2.zero; }
            }

            // this pocket's items, in a steady order (LMs by number)
            var items = new List<BagItem>();
            foreach (var b in save.bag) { var d = Items.Get(b.id); if (d != null && b.count > 0 && TabOf(d.Kind) == bagTab) items.Add(b); }
            items.Sort((x, y) => Items.All.IndexOf(Items.Get(x.id)).CompareTo(Items.All.IndexOf(Items.Get(y.id))));

            var listR = new Rect(area.x + 14, area.y + 88, area.width * 0.5f - 20, area.height - 100);
            Fill(listR, new Color(0.08f, 0.1f, 0.16f));
            bagScroll = GUI.BeginScrollView(listR, bagScroll, new Rect(0, 0, listR.width - 20, Mathf.Max(listR.height, items.Count * 40)));
            for (int i = 0; i < items.Count; i++)
            {
                var d = Items.Get(items[i].id);
                var r = new Rect(4, i * 40 + 2, listR.width - 28, 36);
                Fill(r, items[i].id == bagSel ? new Color(0.35f, 0.45f, 0.8f) : new Color(0.16f, 0.19f, 0.28f));
                if (d.Kind == ItemKind.Orb) GUI.DrawTexture(new Rect(r.x + 4, r.y + 6, 24, 24), OrbTex(d.Id));
                else Fill(new Rect(r.x + 6, r.y + 10, 16, 16), d.Kind == ItemKind.LM && Dex.Moves.ContainsKey(d.Move) ? Dex.TypeColor(Dex.Moves[d.Move].Type) : Items.KindColor(d.Kind));
                GUI.Label(new Rect(r.x + 30, r.y + 6, r.width - 90, 26), d.Name, small);
                if (d.Kind != ItemKind.LM && !d.Reusable) GUI.Label(new Rect(r.xMax - 60, r.y + 6, 56, 26), "x" + items[i].count, small);
                if (GUI.Button(r, "", GUIStyle.none)) { bagSel = items[i].id; bagPickTarget = false; bagMsg = ""; lmForget = -1; }
            }
            if (items.Count == 0) GUI.Label(new Rect(8, 8, listR.width - 30, 60), "Nothing in this pocket yet.", small);
            GUI.EndScrollView();

            // details + actions
            var dr = new Rect(area.x + area.width * 0.5f + 6, area.y + 88, area.width * 0.5f - 20, area.height - 100);
            var sel = Items.Get(bagSel);
            if (sel == null || save.Count(bagSel) <= 0)
            {
                GUI.Label(new Rect(dr.x, dr.y, dr.width, 60), bagInBattle ? "Pick an item to use it." : "Pick an item to see what it does.", small);
                if (!bagInBattle && GUI.Button(new Rect(dr.xMax - 130, dr.yMax - 44, 130, 40), "Close (B)", button)) CloseBag();
                return;
            }
            GUI.Label(new Rect(dr.x, dr.y, dr.width - 70, 30), "<b>" + sel.Name + "</b>" + (sel.Kind == ItemKind.LM || sel.Reusable ? "" : "  x" + save.Count(bagSel)), label);
            if (sel.Kind == ItemKind.Orb) GUI.DrawTexture(new Rect(dr.xMax - 70, dr.y - 4, 64, 64), OrbTex(sel.Id));
            string desc = sel.Desc;
            if (sel.Kind == ItemKind.LM && Dex.Moves.ContainsKey(sel.Move))
            {
                var mv = Dex.Moves[sel.Move];
                desc += "\n<color=#B0BEC5>" + mv.Type + " · " + (mv.IsStatus ? "Status" : "Power " + mv.Power) + " · Accuracy " + mv.Accuracy + "\n" + mv.EffectText + "</color>";
            }
            else if (Items.CanSell(sel) && !bagInBattle) desc += "\n<color=#B0BEC5>Sells for " + sel.Sell + " Coins.</color>";
            GUI.Label(new Rect(dr.x, dr.y + 32, dr.width, 90), desc, small);
            if (!string.IsNullOrEmpty(bagMsg)) GUI.Label(new Rect(dr.x, dr.y + 118, dr.width, 50), "<color=#FFD54F>" + bagMsg + "</color>", small);

            if (bagInBattle)
            {
                if (GUI.Button(new Rect(dr.x, dr.yMax - 48, 160, 44), "Use", button)) UseInBattle(sel);
                return;
            }

            if (lmForget >= 0 && lmForget < save.party.Count) { DrawLMForget(dr, sel); return; }

            if (bagPickTarget)
            {
                for (int i = 0; i < save.party.Count; i++)
                {
                    var c = save.party[i];
                    var r = new Rect(dr.x, dr.y + 168 + i * 34, dr.width, 30);
                    string extra = c.Fainted ? "fainted" : c.hp + "/" + c.MaxHp + " HP";
                    if (bagAction == "teach")
                        extra = c.KnownMoves().Contains(sel.Move) ? "<color=#B0BEC5>already knows it</color>" : c.CanLearnLM(sel.LMNumber) ? "<color=#7CFF7C>able</color>" : "<color=#FF9A9A>not able</color>";
                    else if (bagAction == "give") extra = string.IsNullOrEmpty(c.held) ? "holding nothing" : "holding " + ItemName(c.held);
                    if (GUI.Button(r, "<size=14>" + c.Name + "  Lv " + c.level + "   " + extra + StatusTag(c.status) + "</size>", button)) PickBagTarget(sel, i);
                }
            }
            else
            {
                float bx = dr.x;
                if (CanUseFromBag(sel) && GUI.Button(new Rect(bx, dr.yMax - 44, 120, 40), sel.Kind == ItemKind.LM ? "Teach" : "Use", button)) { UseInWorld(sel); }
                if (CanUseFromBag(sel)) bx += 128;
                if ((sel.Kind == ItemKind.Held || sel.Kind == ItemKind.Berry) && GUI.Button(new Rect(bx, dr.yMax - 44, 120, 40), "Give", button))
                { bagAction = "give"; bagPickTarget = true; bagMsg = "Give it to which MonCub?"; }
            }
            if (GUI.Button(new Rect(dr.xMax - 130, dr.yMax - 44, 130, 40), "Close (B)", button)) CloseBag();
        }

        static bool CanUseFromBag(ItemData d)
        {
            switch (d.Kind)
            {
                case ItemKind.Medicine: case ItemKind.Revive: case ItemKind.Treat: case ItemKind.Vitamin: case ItemKind.Berry:
                case ItemKind.Evolution: case ItemKind.LM: case ItemKind.Field: case ItemKind.Key: return true;
                default: return false;
            }
        }

        void PickBagTarget(ItemData sel, int i)
        {
            var c = save.party[i];
            if (bagAction == "give")
            {
                string old = c.held;
                if (!save.TakeItem(sel.Id)) return;
                c.held = sel.Id;
                if (!string.IsNullOrEmpty(old)) save.AddItem(old, 1);
                bagMsg = c.Name + " is now holding the " + sel.Name + "." + (string.IsNullOrEmpty(old) ? "" : " You put its " + ItemName(old) + " back in the Satchel.");
                bagPickTarget = false;
                Save();
                return;
            }
            if (bagAction == "teach")
            {
                if (c.KnownMoves().Contains(sel.Move)) { bagMsg = c.Name + " already knows " + sel.Move + "."; return; }
                if (!c.CanLearnLM(sel.LMNumber)) { bagMsg = c.Name + " can't learn " + sel.Move + "."; return; }
                if (c.moves.Count < 4) { c.moves.Add(sel.Move); bagMsg = c.Name + " learned " + sel.Move + "!"; bagPickTarget = false; Save(); return; }
                lmForget = i;
                bagPickTarget = false;
                bagMsg = c.Name + " already knows 4 moves. Forget one to learn " + sel.Move + "?";
                return;
            }
            string msg;
            if (ApplyItem(sel, c, false, out msg)) { if (!sel.Reusable) save.TakeItem(sel.Id); Save(); }
            bagMsg = msg;
            if (save.Count(sel.Id) <= 0) bagPickTarget = false;
        }

        void DrawLMForget(Rect dr, ItemData sel)
        {
            var c = save.party[lmForget];
            for (int k = 0; k < c.moves.Count; k++)
            {
                var mv = Dex.Moves[c.moves[k]];
                var r = new Rect(dr.x, dr.y + 168 + k * 34, dr.width, 30);
                if (GUI.Button(r, "<size=14>Forget <b>" + mv.Name + "</b>  (" + mv.Type + (mv.IsStatus ? ", status" : ", " + mv.Power) + ")</size>", button))
                {
                    string old = c.moves[k];
                    c.moves[k] = sel.Move;
                    bagMsg = "1, 2, and... Poof! " + c.Name + " forgot " + old + " and learned " + sel.Move + "!";
                    lmForget = -1;
                    Save();
                    return;
                }
            }
            if (GUI.Button(new Rect(dr.x, dr.y + 168 + 4 * 34 + 6, 200, 30), "<size=14>Don't learn it</size>", button)) { lmForget = -1; bagMsg = c.Name + " did not learn " + sel.Move + "."; }
        }

        void UseInBattle(ItemData it)
        {
            switch (it.Kind)
            {
                case ItemKind.Orb: StartCoroutine(ThrowOrb(it.Id)); break;
                case ItemKind.Medicine:
                case ItemKind.Revive:
                case ItemKind.Berry:
                    if (it.Kind == ItemKind.Revive && it.AllParty) { StartCoroutine(UseBattleItem(it.Id, -1)); break; }
                    menu = Menu.BagTarget; break;
                case ItemKind.Battle: StartCoroutine(UseBattleItem(it.Id, -1)); break;
                default: bagMsg = "You can't use that in battle."; break;
            }
        }

        void UseInWorld(ItemData it)
        {
            switch (it.Kind)
            {
                case ItemKind.Medicine:
                case ItemKind.Revive:
                case ItemKind.Treat:
                case ItemKind.Vitamin:
                case ItemKind.Berry:
                case ItemKind.Evolution:
                    if (it.Kind == ItemKind.Revive && it.AllParty)
                    {
                        string m;
                        if (ApplyItem(it, null, false, out m)) { save.TakeItem(it.Id); Save(); }
                        bagMsg = m;
                        return;
                    }
                    bagAction = "use";
                    bagPickTarget = true;
                    bagMsg = "Choose a MonCub.";
                    break;
                case ItemKind.LM:
                    bagAction = "teach";
                    bagPickTarget = true;
                    bagMsg = "Teach " + it.Move + " to which MonCub?";
                    break;
                case ItemKind.Field:
                    if (it.Whistle > 0)
                    {
                        save.whistle = save.whistle == it.Whistle ? 0 : it.Whistle;
                        bagMsg = save.whistle == 0 ? "You stopped playing the whistle." : save.whistle == 1 ? "You'll meet fewer wild MonCubs now." : "You'll meet more wild MonCubs now.";
                        Save();
                    }
                    else if (it.Id == "escape_rope")
                    {
                        if (World.Cur.id == save.healMap) { bagMsg = "You're already near the Rest Center."; return; }
                        save.TakeItem(it.Id);
                        mode = Mode.World;
                        StartCoroutine(Travel(save.healMap, new Vector2Int(save.healX, save.healY), 0));
                    }
                    else
                    {
                        save.TakeItem(it.Id);
                        save.repelSteps = Mathf.Max(save.repelSteps, it.Steps);
                        bagMsg = "Weaker wild MonCubs will stay away for " + it.Steps + " steps.";
                        Save();
                    }
                    break;
                case ItemKind.Key:
                    if (it.Id == "surfboard") bagMsg = "Just walk into water to start surfing!";
                    else if (it.Id == "bike") { CloseBag(); ToggleBike(); }
                    else if (it.Id == "seek_lens") { CloseBag(); UseSeekLens(); }
                    else if (it.Id == "sky_whistle") { if (!CanFlyFromHere) bagMsg = "You can only fly from outdoors."; else { CloseBag(); OpenMap(false); } }
                    else { CloseBag(); TryFish(it.Id); }
                    break;
                default:
                    bagMsg = it.Kind == ItemKind.Orb ? "Throw orbs during a battle with a wild MonCub." : "That can only be used in battle.";
                    break;
            }
        }

        // ---------------- Mart ----------------
        string shopTown = "", shopCounter = "main";
        static string DeptName(string c)
        {
            switch (c) { case "dept:orbs": return "Orb counter"; case "dept:medicine": return "Medicine counter"; case "dept:battle": return "Battle & field items";
                case "dept:stones": return "Stones & vitamins"; case "dept:lms": return "Learning Machines"; case "dept:held": return "Held items & berries"; default: return "Counter"; }
        }
        void OpenShop(string counter, bool selling)
        {
            // inside a Mart, the stock belongs to the town outside
            string town = World.Cur.id;
            if (town.StartsWith("mart_")) { foreach (var w in World.Cur.warps) { MapData tm; if (World.Maps.TryGetValue(w.to, out tm) && tm.kind == "outdoor") { town = tm.id; break; } } }
            shopTown = town; shopCounter = counter;
            shopStock = Items.MartStock(town, BadgeCount, counter);
            shopMsg = selling ? "What would you like to sell?" : counter == "special" ? "Here are this town's specialties!" : "What would you like?";
            shopSelling = selling;
            shopScroll = Vector2.zero;
            mode = Mode.Shop;
        }

        void SellItem(ItemData d, int n)
        {
            n = Mathf.Min(n, save.Count(d.Id));
            if (n <= 0) return;
            for (int i = 0; i < n; i++) save.TakeItem(d.Id);
            save.coins += d.Sell * n;
            shopMsg = "Sold " + n + " " + d.Name + (n > 1 ? "s" : "") + " for " + d.Sell * n + " Coins.";
            Save();
        }

        void Buy(ItemData d, int n)
        {
            int cost = d.Price * n;
            if (save.coins < cost) { shopMsg = "You don't have enough Coins."; return; }
            save.coins -= cost;
            save.AddItem(d.Id, n);
            shopMsg = "Bought " + n + " " + d.Name + (n > 1 ? "s" : "") + " for " + cost + " Coins. Thank you!";
            if (d.Id == "catch_orb" && n >= 10) { save.AddItem("super_orb", 1); shopMsg += " Here's a free Super Orb too!"; }
            Save();
        }

        void DrawShop(float vw)
        {
            Fill(new Rect(0, 0, vw, 540), new Color(0.04f, 0.07f, 0.14f, 0.9f));
            var area = new Rect(vw / 2 - 450, 20, 900, 500);
            Panel(area);
            MapData stm; string townName = World.Maps.TryGetValue(shopTown, out stm) ? stm.name : World.Cur.name;
            GUI.Label(new Rect(area.x + 14, area.y + 8, 500, 34), "<size=26><b>" + townName + " Mart</b></size>  <size=15>" + (shopCounter == "special" ? "Specialty counter" : shopCounter.StartsWith("dept:") ? DeptName(shopCounter) : "Main counter") + "</size>", label);
            GUI.Label(new Rect(area.xMax - 128, area.y + 12, 120, 26), "Coins: " + save.coins, small);
            GUI.Label(new Rect(area.x + 14, area.y + 46, area.width - 28, 26), "<color=#FFD54F>" + shopMsg + "</color>", small);

            if (GUI.Button(new Rect(area.xMax - 340, area.y + 8, 100, 32), shopSelling ? "Buy" : "<b>Buy</b>", button)) { shopSelling = false; shopScroll = Vector2.zero; }
            if (GUI.Button(new Rect(area.xMax - 236, area.y + 8, 100, 32), shopSelling ? "<b>Sell</b>" : "Sell", button)) { shopSelling = true; shopScroll = Vector2.zero; shopMsg = "What would you like to sell?"; }
            var listR = new Rect(area.x + 14, area.y + 78, area.width - 28, area.height - 140);
            if (shopSelling) { DrawSellList(listR); }
            else {
            shopScroll = GUI.BeginScrollView(listR, shopScroll, new Rect(0, 0, listR.width - 20, shopStock.Count * 46));
            for (int i = 0; i < shopStock.Count; i++)
            {
                var d = shopStock[i];
                var r = new Rect(0, i * 46, listR.width - 24, 42);
                Fill(r, new Color(0.16f, 0.19f, 0.28f));
                if (d.Kind == ItemKind.Orb) GUI.DrawTexture(new Rect(r.x + 4, r.y + 9, 24, 24), OrbTex(d.Id));
                else Fill(new Rect(r.x + 8, r.y + 13, 16, 16), Items.KindColor(d.Kind));
                GUI.Label(new Rect(r.x + 32, r.y + 2, 220, 22), "<b>" + d.Name + "</b>", small);
                GUI.Label(new Rect(r.x + 32, r.y + 21, 430, 20), "<size=12>" + d.Desc + "</size>", small);
                GUI.Label(new Rect(r.x + 470, r.y + 10, 110, 24), d.Price + " C", small);
                GUI.Label(new Rect(r.x + 570, r.y + 10, 80, 24), "<size=13>Have " + save.Count(d.Id) + "</size>", small);
                if (GUI.Button(new Rect(r.xMax - 200, r.y + 6, 60, 30), "<size=14>Buy 1</size>", button)) Buy(d, 1);
                if (GUI.Button(new Rect(r.xMax - 134, r.y + 6, 60, 30), "<size=14>Buy 5</size>", button)) Buy(d, 5);
                if (GUI.Button(new Rect(r.xMax - 68, r.y + 6, 64, 30), "<size=14>Buy 10</size>", button)) Buy(d, 10);
            }
            GUI.EndScrollView();
            }
            GUI.Label(new Rect(area.x + 14, area.yMax - 52, 600, 40), "<size=13>" + (shopCounter == "special" ? "Every town's specialty counter sells something different. Try them all!" : "Every badge you earn unlocks more supplies at every Mart. Buy 10 Catch Orbs and get a free Super Orb!") + "</size>", small);
            if (GUI.Button(new Rect(area.xMax - 150, area.yMax - 54, 136, 44), "Leave (Esc)", button)) mode = Mode.World;
        }

        void DrawSellList(Rect listR)
        {
            var sell = new List<BagItem>();
            foreach (var b in save.bag) { var d = Items.Get(b.id); if (b.count > 0 && Items.CanSell(d)) sell.Add(b); }
            sell.Sort((x, y) => Items.All.IndexOf(Items.Get(x.id)).CompareTo(Items.All.IndexOf(Items.Get(y.id))));
            shopScroll = GUI.BeginScrollView(listR, shopScroll, new Rect(0, 0, listR.width - 20, Mathf.Max(listR.height, sell.Count * 46)));
            for (int i = 0; i < sell.Count; i++)
            {
                var d = Items.Get(sell[i].id);
                var r = new Rect(0, i * 46, listR.width - 24, 42);
                Fill(r, new Color(0.16f, 0.19f, 0.28f));
                if (d.Kind == ItemKind.Orb) GUI.DrawTexture(new Rect(r.x + 4, r.y + 9, 24, 24), OrbTex(d.Id));
                else Fill(new Rect(r.x + 8, r.y + 13, 16, 16), Items.KindColor(d.Kind));
                GUI.Label(new Rect(r.x + 32, r.y + 2, 300, 22), "<b>" + d.Name + "</b>", small);
                GUI.Label(new Rect(r.x + 32, r.y + 21, 430, 20), "<size=12>You have " + sell[i].count + "</size>", small);
                GUI.Label(new Rect(r.x + 470, r.y + 10, 160, 24), d.Sell + " C each", small);
                var dd = d;
                if (GUI.Button(new Rect(r.xMax - 200, r.y + 6, 60, 30), "<size=14>Sell 1</size>", button)) SellItem(dd, 1);
                if (GUI.Button(new Rect(r.xMax - 134, r.y + 6, 60, 30), "<size=14>Sell 5</size>", button)) SellItem(dd, 5);
                if (GUI.Button(new Rect(r.xMax - 68, r.y + 6, 64, 30), "<size=14>Sell all</size>", button)) SellItem(dd, sell[i].count);
            }
            if (sell.Count == 0) GUI.Label(new Rect(8, 8, listR.width - 30, 60), "You don't have anything the Mart will buy. Treasures, berries and spare items sell well!", small);
            GUI.EndScrollView();
        }

        // ---------------- team ----------------
        void DrawParty(float vw)
        {
            Fill(new Rect(0, 0, vw, 540), new Color(0.04f, 0.07f, 0.14f, 0.9f));
            GUI.Label(new Rect(0, 8, vw, 40), "<size=30><b>Your Team</b></size>", labelCenter);
            BadgeRow(vw / 2 - 105, 48, 20);
            float x0 = vw / 2 - 440;
            for (int i = 0; i < save.party.Count; i++)
            {
                var c = save.party[i];
                var r = new Rect(x0 + (i % 2) * 450, 78 + (i / 2) * 136, 430, 125);
                Panel(r);
                GUI.DrawTexture(new Rect(r.x + 6, r.y + 6, 112, 112), Front(c));
                if (c.shiny) GUI.Label(new Rect(r.x + 8, r.y + 4, 30, 30), "<color=#FFD54F><size=22>★</size></color>", label);
                GUI.Label(new Rect(r.x + 125, r.y + 6, 200, 28), "<b>" + c.Name + "</b>" + c.GenderTag + "  Lv " + c.level + (c.shiny ? "  <color=#FFD54F>★</color>" : ""), label);
                TypeBadges(r.x + 125, r.y + 34, c.Species, 76, 18);
                HpBar(new Rect(r.x + 125, r.y + 58, 290, 14), c.hp, c.MaxHp);
                GUI.Label(new Rect(r.x + 125, r.y + 72, 200, 22), c.hp + " / " + c.MaxHp + " HP" + (c.Fainted ? "  (fainted)" : StatusTag(c.status)), small);
                GUI.Label(new Rect(r.x + 125, r.y + 94, 200, 30), "<size=12>" + string.Join(" · ", c.KnownMoves().ToArray()) + "</size>", small);
                if (!string.IsNullOrEmpty(c.held))
                {
                    GUI.Label(new Rect(r.x + 6, r.y + 100, 112, 22), "<size=11>Holds: " + ItemName(c.held) + "</size>", small);
                    var cc = c;
                    if (GUI.Button(new Rect(r.x + 68, r.y + 78, 50, 20), "<size=11>Take</size>", button)) { save.AddItem(cc.held, 1); cc.held = ""; Save(); }
                }
                else if (c.Species.EvolvesTo >= 0)
                    GUI.Label(new Rect(r.x + 300, r.y + 72, 125, 22), "<size=12>Evolves at Lv " + c.Species.EvolveLevel + "</size>", small);
                var fb = new Rect(r.x + 330, r.y + 6, 94, 26);
                if (c.following) Fill(new Rect(fb.x - 2, fb.y - 2, fb.width + 4, fb.height + 4), new Color(0.95f, 0.8f, 0.3f));
                if (GUI.Button(fb, c.following ? "<size=13><b>Following</b></size>" : "<size=13>Follow</size>", button)) { SetFollower(c); Save(); }
                int si = i;
                if (GUI.Button(new Rect(r.x + 330, r.y + 36, 94, 24), "<size=13>Summary</size>", button)) OpenSummary(save.party, si, Mode.Party);
                if (i == 0) GUI.Label(new Rect(r.x + 340, r.y + 96, 85, 26), "<b>Leader</b>", small);
                else if (GUI.Button(new Rect(r.x + 322, r.y + 92, 100, 28), "<size=14>Make leader</size>", button))
                {
                    var tmp = save.party[0];
                    save.party[0] = save.party[i];
                    save.party[i] = tmp;
                    Save();
                }
            }
            DrawEggs(vw);
            GUI.Label(new Rect(0, 505, vw, 30), "Storage Box: " + save.box.Count + " MonCubs (use a Rest Center PC)     \"Follow\" picks who walks with you     P or Esc to close", labelCenter);
            if (GUI.Button(new Rect(vw - 130, 8, 110, 36), "Close", button)) CloseSub();
        }

        void DrawMoveDebug()
        {
            if (!showMoveDebug) return;
            var r = new Rect(8, 440, 420, 92);
            Fill(r, new Color(0f, 0f, 0f, 0.7f));
            string held = "";
            foreach (var d in heldOrder) held += (d == Vector2Int.up ? "Up " : d == Vector2Int.down ? "Down " : d == Vector2Int.left ? "Left " : "Right ");
            GUI.Label(new Rect(r.x + 8, r.y + 4, r.width - 16, r.height - 8),
                "<size=13>Held (oldest to newest): " + (held == "" ? "none" : held) +
                "\nMoving: " + moving + "   step " + (moving ? moveT.ToString("0.00") : "-") + "   facing " + facing +
                "\nWindow focused: " + Application.isFocused + "   FPS " + Mathf.RoundToInt(1f / Mathf.Max(0.0001f, Time.smoothDeltaTime)) +
                "\nF3 to hide</size>", small);
        }

        // ---------------- Menu (Esc) ----------------
        enum MenuView { List, Card, SaveConfirm, Options }
        MenuView menuView = MenuView.List;
        int menuSel;
        bool fromMenu;
        string menuMsg = "";
        float menuMsgUntil;
        static readonly string[] MenuItems = { "MonDex", "MonCubs", "Satchel", "Map", "Trainer Card", "Save", "Options", "Close" };

        void OpenMenu()
        {
            mode = Mode.Menu;
            menuView = MenuView.List;
            menuMsg = "";
        }

        // Closing MonDex / team / Satchel goes back to the menu if that's where you came from.
        void CloseSub()
        {
            if (fromMenu) { mode = Mode.Menu; menuView = MenuView.List; }
            else mode = Mode.World;
            fromMenu = false;
        }

        void UpdateMenu(GameKeys kb)
        {
            if (kb == null) return;
            if (menuView != MenuView.List)
            {
                if (kb.escapeKey.wasPressedThisFrame) menuView = MenuView.List;
                if (menuView == MenuView.SaveConfirm && (kb.yKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame)) DoSave();
                if (menuView == MenuView.SaveConfirm && kb.nKey.wasPressedThisFrame) menuView = MenuView.List;
                return;
            }
            if (kb.escapeKey.wasPressedThisFrame || kb.tabKey.wasPressedThisFrame) { mode = Mode.World; return; }
            if (kb.downArrowKey.wasPressedThisFrame || kb.sKey.wasPressedThisFrame) menuSel = (menuSel + 1) % MenuItems.Length;
            if (kb.upArrowKey.wasPressedThisFrame || kb.wKey.wasPressedThisFrame) menuSel = (menuSel + MenuItems.Length - 1) % MenuItems.Length;
            if (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame || kb.zKey.wasPressedThisFrame) MenuSelect(menuSel);
        }

        void MenuSelect(int i)
        {
            menuSel = i;
            switch (MenuItems[i])
            {
                case "MonDex": fromMenu = true; OpenDex(); break;
                case "MonCubs":
                    if (save.party.Count == 0) { MenuMessage("You don't have any MonCubs yet. Visit Dr. Hazel's Lab!"); break; }
                    fromMenu = true; mode = Mode.Party; break;
                case "Satchel": fromMenu = true; OpenBag(false); break;
                case "Map": OpenMap(true); break;
                case "Trainer Card": menuView = MenuView.Card; break;
                case "Save":
                    if (save.party.Count == 0) { MenuMessage("Get your first MonCub from Dr. Hazel before saving."); break; }
                    menuView = MenuView.SaveConfirm; break;
                case "Options": menuView = MenuView.Options; break;
                default: mode = Mode.World; break;
            }
        }

        void MenuMessage(string m) { menuMsg = m; menuMsgUntil = Time.time + 3f; }

        void DoSave()
        {
            Save();
            ReadContinueInfo();
            menuView = MenuView.List;
            MenuMessage(save.playerName + " saved the game!");
        }

        void DrawMenu(float vw)
        {
            // the list on the right, like the classic start menu
            var r = new Rect(vw - 250, 20, 230, MenuItems.Length * 46 + 16);
            Panel(r);
            for (int i = 0; i < MenuItems.Length; i++)
            {
                var b = new Rect(r.x + 8, r.y + 8 + i * 46, r.width - 16, 42);
                if (i == menuSel) Fill(b, new Color(0.35f, 0.45f, 0.8f));
                if (GUI.Button(b, (i == menuSel ? "> " : "   ") + MenuItems[i], new GUIStyle(label) { fontSize = 20, alignment = TextAnchor.MiddleLeft })) MenuSelect(i);
            }
            GUI.Label(new Rect(r.x, r.yMax + 6, r.width, 22), "<size=12>Arrows + Space, or click. Esc closes.</size>", small);

            if (!string.IsNullOrEmpty(menuMsg) && Time.time < menuMsgUntil)
            {
                var t = new Rect(vw / 2 - 330, 420, 660, 60);
                Panel(t);
                GUI.Label(new Rect(t.x + 16, t.y + 8, t.width - 32, t.height - 16), menuMsg, label);
            }

            var c = new Rect(vw / 2 - 360, 40, 460, 420);
            if (vw < 960) c.x = 20;
            if (menuView == MenuView.Card) DrawTrainerCard(c);
            else if (menuView == MenuView.SaveConfirm) DrawSaveConfirm(c);
            else if (menuView == MenuView.Options) DrawOptions(c);
        }

        void DrawTrainerCard(Rect c)
        {
            Panel(c);
            Fill(new Rect(c.x, c.y, c.width, 44), new Color(0.85f, 0.25f, 0.25f));
            GUI.Label(new Rect(c.x + 14, c.y + 6, c.width - 28, 32), "<size=24><b>TRAINER CARD</b></size>", label);
            GUI.Label(new Rect(c.xMax - 150, c.y + 10, 140, 26), "ID No. " + save.trainerId, small);
            GUI.DrawTexture(new Rect(c.xMax - 100, c.y + 56, 96f * 16f / SpriteFactory.PersonH, 96), playerSprites[0].texture);
            float y = c.y + 60;
            GUI.Label(new Rect(c.x + 18, y, 300, 30), "Name:  <b>" + save.playerName + "</b>", label); y += 34;
            GUI.Label(new Rect(c.x + 18, y, 300, 30), "Coins:  " + save.coins, label); y += 34;
            GUI.Label(new Rect(c.x + 18, y, 320, 30), "MonDex:  " + save.caughtIds.Count + " caught / " + save.seenIds.Count + " seen", label); y += 34;
            GUI.Label(new Rect(c.x + 18, y, 300, 30), "Play time:  " + save.PlayTimeText(), label); y += 34;
            GUI.Label(new Rect(c.x + 18, y, 400, 30), save.champion ? "<color=#FFD54F><b>MonCub League Champion!</b></color>" : "Badges:", label); y += 32;
            BadgeRow(c.x + 18, y, 36);
            y += 50;
            for (int i = 0; i < save.party.Count; i++)
                GUI.DrawTexture(new Rect(c.x + 18 + i * 70, y, 64, 64), Front(save.party[i]));
            if (GUI.Button(new Rect(c.xMax - 110, c.yMax - 46, 96, 36), "Back", button)) menuView = MenuView.List;
        }

        void DrawSaveConfirm(Rect c)
        {
            c.height = 280;
            Panel(c);
            GUI.Label(new Rect(c.x + 18, c.y + 12, c.width - 36, 34), "<size=24><b>Save your game?</b></size>", label);
            float y = c.y + 58;
            GUI.Label(new Rect(c.x + 18, y, c.width - 36, 28), "Player:  " + save.playerName, label); y += 30;
            GUI.Label(new Rect(c.x + 18, y, c.width - 36, 28), "Location:  " + World.Cur.name, label); y += 30;
            GUI.Label(new Rect(c.x + 18, y, c.width - 36, 28), "Badges:  " + save.badges.Count + "     MonDex:  " + save.caughtIds.Count, label); y += 30;
            GUI.Label(new Rect(c.x + 18, y, c.width - 36, 28), "Play time:  " + save.PlayTimeText(), label);
            if (GUI.Button(new Rect(c.x + 18, c.yMax - 56, 180, 44), "<b>Yes, save</b> (Y)", button)) DoSave();
            if (GUI.Button(new Rect(c.xMax - 198, c.yMax - 56, 180, 44), "No (N)", button)) menuView = MenuView.List;
        }

        void DrawOptions(Rect c)
        {
            c.height = 516; c.width = 560; c.y = 12;
            Panel(c);
            GUI.Label(new Rect(c.x + 18, c.y + 10, c.width - 36, 34), "<size=24><b>Options</b></size>", label);
            float y = c.y + 52;
            y = OptionRow(c, y, "Battle text speed", new[] { "Slow", "Normal", "Fast" }, save.textSpeed, v => save.textSpeed = v);
            y = OptionRow(c, y, "Battle animations", new[] { "On", "Off" }, save.battleAnims, v => save.battleAnims = v);
            y = OptionRow(c, y, "Music & sound volume", VolumeNames, save.volumeDown, v => save.volumeDown = v);
            y = OptionRow(c, y, "Text style", TextStyleNames, save.textStyle, v => save.textStyle = v);
            y = OptionRow(c, y, "Box color", BoxColorNames, save.boxColor, v => save.boxColor = v);
            y = OptionRow(c, y, "Border", BorderNames, save.boxBorder, v => save.boxBorder = v);

            // live preview of a text box
            var pv = new Rect(c.x + 24, y + 2, c.width - 48, 40);
            Panel(pv);
            GUI.Label(new Rect(pv.x + 14, pv.y + 6, pv.width - 28, 30), "<b><color=#FFD54F>Dr. Hazel:</color></b> This is how your text boxes look!", label);
            if (GUI.Button(new Rect(c.xMax - 110, c.y + 10, 96, 34), "Back", button)) menuView = MenuView.List;
        }

        float OptionRow(Rect c, float y, string title, string[] names, int current, System.Action<int> set)
        {
            GUI.Label(new Rect(c.x + 18, y, c.width - 36, 26), "<size=16>" + title + "</size>", label);
            y += 24;
            float w = (c.width - 36 - (names.Length - 1) * 6) / names.Length;
            for (int i = 0; i < names.Length; i++)
            {
                var b = new Rect(c.x + 18 + i * (w + 6), y, w, 32);
                if (current == i) Fill(new Rect(b.x - 3, b.y - 3, b.width + 6, b.height + 6), new Color(0.95f, 0.8f, 0.3f));
                if (GUI.Button(b, "<size=14>" + names[i] + "</size>", button)) set(i);
            }
            return y + 42;
        }

        // ---------------- name entry (new game) ----------------
        void DrawNameEntry(float vw)
        {
            Fill(new Rect(0, 0, vw, 540), new Color(0.04f, 0.07f, 0.14f, 0.92f));
            GUI.DrawTexture(new Rect(vw / 2 - 35, 70, 96f * 16f / SpriteFactory.PersonH, 96), playerSprites[0].texture);
            // boy or girl?
            for (int g = 0; g < 2; g++)
            {
                var b = new Rect(vw / 2 - 230 + g * 360, 90, 100, 40);
                if (nameGender == g) Fill(new Rect(b.x - 3, b.y - 3, b.width + 6, b.height + 6), new Color(0.95f, 0.8f, 0.3f));
                if (GUI.Button(b, g == 0 ? "Boy" : "Girl", button) && nameGender != g) { nameGender = g; BuildPlayerSprites(g); }
            }
            GUI.Label(new Rect(0, 180, vw, 40), "<size=28><b>What's your name?</b></size>", labelCenter);
            GUI.SetNextControlName("NameField");
            var field = new GUIStyle(GUI.skin.textField) { fontSize = 26, alignment = TextAnchor.MiddleCenter };
            nameInput = GUI.TextField(new Rect(vw / 2 - 160, 235, 320, 50), nameInput ?? "", 12, field);
            GUI.FocusControl("NameField");
            GUI.Label(new Rect(0, 292, vw, 24), "<size=14>Type a name (up to 12 letters), then press Enter.</size>", labelCenter);
            var e = Event.current;
            if (e.type == EventType.KeyDown && (e.keyCode == KeyCode.Return || e.keyCode == KeyCode.KeypadEnter)) { ConfirmName(); e.Use(); }
            if (GUI.Button(new Rect(vw / 2 - 90, 330, 180, 48), "That's me!", button)) ConfirmName();
        }

        // ---------------- MonDex ----------------
        static string WhereFound(SpeciesData s)
        {
            List<string> where;
            if (World.FoundOn.TryGetValue(s.Id, out where) && where.Count > 0)
                return "Found: " + string.Join(", ", where.GetRange(0, Mathf.Min(3, where.Count)).ToArray()) + (where.Count > 3 ? " +" + (where.Count - 3) + " more" : "");
            foreach (var o in Dex.Species)
                if (o.EvolvesTo == s.Id) return "Found: evolve " + o.Name + " (or meet it at higher levels)";
            if (s.Id <= 2) return "Found: chosen as a first partner";
            return s.Legendary ? "Found: somewhere legendary..." : "Found: unknown";
        }

        void OpenDex()
        {
            mode = Mode.Dex;
            if (dexSel < 0) dexSel = 0;
        }

        void UpdateDex(GameKeys kb)
        {
            if (kb == null) return;
            int pages = Mathf.CeilToInt(Dex.Count / (float)(DexCols * DexRows));
            if (kb.mKey.wasPressedThisFrame || kb.escapeKey.wasPressedThisFrame) CloseSub();
            if (kb.rightArrowKey.wasPressedThisFrame || kb.dKey.wasPressedThisFrame) dexPage = (dexPage + 1) % pages;
            if (kb.leftArrowKey.wasPressedThisFrame || kb.aKey.wasPressedThisFrame) dexPage = (dexPage + pages - 1) % pages;
        }

        void DrawDex(float vw)
        {
            Fill(new Rect(0, 0, vw, 540), new Color(0.06f, 0.08f, 0.16f, 0.96f));
            int per = DexCols * DexRows, pages = Mathf.CeilToInt(Dex.Count / (float)per);
            GUI.Label(new Rect(20, 10, 600, 40), "<size=28><b>MonDex</b></size>   <size=16>Caught " + save.caughtIds.Count + " · Seen " + save.seenIds.Count + " · Total " + Dex.Count + "</size>", label);

            float x0 = vw / 2 - 470, y0 = 58, cell = 66;
            for (int i = 0; i < per; i++)
            {
                int slot = dexPage * per + i;
                if (slot >= Dex.Count) break;
                int id = Dex.Order[slot];
                var r = new Rect(x0 + (i % DexCols) * (cell + 4), y0 + (i / DexCols) * (cell + 18), cell, cell + 14);
                Fill(r, id == dexSel ? new Color(0.35f, 0.45f, 0.8f) : new Color(0.16f, 0.19f, 0.28f));
                bool seen = save.Seen(id), caught = save.Caught(id);
                var old = GUI.color;
                if (!seen) GUI.color = new Color(0, 0, 0, 0.6f);
                GUI.DrawTexture(new Rect(r.x + 5, r.y + 2, cell - 10, cell - 10), Front(id));
                GUI.color = old;
                GUI.Label(new Rect(r.x, r.y + cell - 10, cell, 22), "<size=11>" + (caught ? "* " : "") + "#" + Dex.Species[id].DexNo.ToString("000") + "</size>", new GUIStyle(small) { alignment = TextAnchor.MiddleCenter });
                if (GUI.Button(r, "", GUIStyle.none)) dexSel = id;
            }

            var d = new Rect(x0 + DexCols * (cell + 4) + 10, y0, 930 - DexCols * (cell + 4) - 10, 400);
            Panel(d);
            if (dexSel >= 0 && dexSel < Dex.Count)
            {
                var s = Dex.Species[dexSel];
                bool seen = save.Seen(s.Id);
                var old = GUI.color;
                if (!seen) GUI.color = new Color(0, 0, 0, 0.6f);
                GUI.DrawTexture(new Rect(d.x + (d.width - 150) / 2, d.y + 8, 150, 150), Front(s.Id));
                GUI.color = old;
                GUI.Label(new Rect(d.x + 10, d.y + 160, d.width - 20, 30), "<b>#" + s.DexNo.ToString("000") + "  " + (seen ? s.Name : "???") + "</b>", labelCenter);
                if (seen)
                {
                    float w = s.HasType2 ? 188 : 92;
                    TypeBadges(d.x + (d.width - w) / 2, d.y + 194, s, 92, 20);
                    GUI.Label(new Rect(d.x + 12, d.y + 222, d.width - 24, 80), s.Blurb, small);
                    string evo = s.Legendary ? "Legendary MonCub" :
                        s.EvolvesTo >= 0 ? "Evolves into " + (save.Seen(s.EvolvesTo) ? Dex.Species[s.EvolvesTo].Name : "???") + " at Lv " + s.EvolveLevel :
                        "Final form";
                    GUI.Label(new Rect(d.x + 12, d.y + 305, d.width - 24, 26), "<size=14>" + evo + "</size>", small);
                    GUI.Label(new Rect(d.x + 12, d.y + 326, d.width - 24, 24), "<size=13>HP " + s.BaseHp + "  ATK " + s.BaseAtk + "  DEF " + s.BaseDef + "  SPD " + s.BaseSpd + "</size>", small);
                    GUI.Label(new Rect(d.x + 12, d.y + 348, d.width - 24, 50), "<size=12>" + WhereFound(s) + "</size>", small);
                }
                else GUI.Label(new Rect(d.x + 12, d.y + 200, d.width - 24, 60), "Not seen yet. Explore tall grass and battle trainers to find it!", small);
            }

            if (GUI.Button(new Rect(x0, 470, 120, 40), "< Prev", button)) dexPage = (dexPage + pages - 1) % pages;
            GUI.Label(new Rect(x0 + 130, 475, 200, 30), "Page " + (dexPage + 1) + " / " + pages, labelCenter);
            if (GUI.Button(new Rect(x0 + 340, 470, 120, 40), "Next >", button)) dexPage = (dexPage + 1) % pages;
            if (GUI.Button(new Rect(x0 + 800, 470, 130, 40), "Close (M)", button)) CloseSub();
        }
    }
}
