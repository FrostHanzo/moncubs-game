using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace MonsterGame
{
    // The small things Gen 3-5 players take for granted, and the rival and roaming legendary:
    //  - Rival Rook's first partner is the one strong against yours (team ids 9000-9002 in maps.json)
    //  - legendaries that only appear by day or at night (NpcData.time)
    //  - Abyssora roams the seas after the League: meet it while surfing; it flees, and keeps its damage
    //  - nicknames after a catch, "data added to the MonDex", the low-HP beep, the level-up stat box
    //  - "Use another Repel Spray?", Dr. Hazel rating your MonDex, and the Hall of Fame and credits
    public partial class GameManager
    {
        // ---------------- rival ----------------
        static readonly int[][] StarterLines = { new[] { 0, 8, 9 }, new[] { 1, 10, 11 }, new[] { 2, 12, 13 } };
        int PlayerStarter()
        {
            if (save.starter >= 0 && save.starter <= 2) return save.starter;
            foreach (var list in new[] { save.party, save.box })
                foreach (var c in list)
                    for (int s = 0; s < 3; s++) if (Array.IndexOf(StarterLines[s], c.speciesId) >= 0) return save.starter = s;
            return 0;
        }
        // 9000/9001/9002 = the rival's first partner (first, second, final form): strong against yours, like Gen 1-5
        int RivalSpecies(int id)
        {
            if (id < 9000 || id > 9002) return id;
            int rivalStarter = (PlayerStarter() + 1) % 3;   // Fire -> Water, Water -> Grass, Grass -> Fire
            return StarterLines[rivalStarter][id - 9000];
        }
        static bool IsRival(NpcData d) { return d != null && d.name != null && d.name.StartsWith("Rival"); }

        // ---------------- time of day ----------------
        bool TimeOk(NpcData d)
        {
            if (string.IsNullOrEmpty(d.time)) return true;
            int h = Hour;
            bool day = h >= 6 && h < 19;
            return d.time == "day" ? day : !day;
        }

        // ---------------- roaming Abyssora ----------------
        const int RoamerId = 305;
        bool roaming;
        bool TryRoamer()
        {
            if (!save.HasFlag("champion") || save.HasFlag("abyssora_done") || UnityEngine.Random.value > 1f / 12f) return false;
            enemyTeam.Clear();
            var r = Creature.Create(RoamerId, 50);
            if (save.roamHp > 0) r.hp = Mathf.Min(save.roamHp, r.MaxHp);
            enemyTeam.Add(r);
            enemyIdx = 0;
            trainer = null;
            legendFight = new NpcData { name = r.Name, setFlag = "abyssora_done" };
            BeginBattle();
            roaming = true;
            encounterMethod = "surf";
            StartCoroutine(Intro("The sea surges... Abyssora appeared!"));
            return true;
        }
        // called at the start of the foe's turn: the roamer stays one round, then runs off
        bool RoamerFlees() { return roaming && turnCount >= 2 && Enemy != null && !Enemy.Fainted; }
        IEnumerator RoamerRun()
        {
            save.roamHp = Enemy.hp;
            yield return Say(Enemy.Name + " fled!");
            yield return Say("It's still out there somewhere in the sea...");
            EndBattle();
        }

        // ---------------- catching: MonDex entry and nickname ----------------
        Creature pendingNick;
        void AfterBattleChecks()
        {
            if (pendingNick != null)
            {
                var c = pendingNick; pendingNick = null;
                ShowYesNo("", new[] { "Give a nickname to the caught " + c.Species.Name + "?" }, () => StartNickname(c), null);
            }
        }
        Creature nickTarget;
        void StartNickname(Creature c) { nickTarget = c; nameInput = ""; mode = Mode.Nickname; }
        void ConfirmNickname()
        {
            string n = (nameInput ?? "").Trim();
            if (n.Length > 12) n = n.Substring(0, 12);
            nickTarget.nickname = n.Length > 0 && n != nickTarget.Species.Name ? n : null;
            mode = Mode.World;
            Save();
            if (nickTarget.nickname != null) ShowDialog("", new[] { nickTarget.Species.Name + " is now called " + nickTarget.nickname + "!" }, null);
            nickTarget = null;
        }
        void DrawNickname(float vw)
        {
            Fill(new Rect(0, 0, vw, 540), new Color(0.04f, 0.07f, 0.14f, 0.92f));
            if (nickTarget == null) { mode = Mode.World; return; }
            GUI.DrawTexture(new Rect(vw / 2 - 70, 40, 140, 140), Front(nickTarget));
            GUI.Label(new Rect(0, 186, vw, 40), "<size=26><b>" + nickTarget.Species.Name + "'s nickname?</b></size>", labelCenter);
            GUI.SetNextControlName("NickField");
            var field = new GUIStyle(GUI.skin.textField) { fontSize = 26, alignment = TextAnchor.MiddleCenter };
            nameInput = GUI.TextField(new Rect(vw / 2 - 160, 235, 320, 50), nameInput ?? "", 12, field);
            GUI.FocusControl("NickField");
            GUI.Label(new Rect(0, 292, vw, 24), "<size=14>Up to 12 letters. Leave it empty to keep its name.</size>", labelCenter);
            var e = Event.current;
            if (e.type == EventType.KeyDown && (e.keyCode == KeyCode.Return || e.keyCode == KeyCode.KeypadEnter)) { ConfirmNickname(); e.Use(); return; }
            if (GUI.Button(new Rect(vw / 2 - 90, 330, 180, 48), "OK", button)) ConfirmNickname();
        }

        // ---------------- low HP beep ----------------
        float lowHpT;
        void UpdateLowHp()
        {
            var a = Active;
            if (busy || a == null || a.Fainted || a.hp * 4 > a.MaxHp || catchPhase != CatchPhase.None) { lowHpT = 0.6f; return; }
            lowHpT += Time.deltaTime;
            if (lowHpT >= 0.75f) { lowHpT = 0f; Sfx("lowhp"); }
        }

        // ---------------- level-up stat box ----------------
        int[] statOld, statNew;
        float statBoxT = -1f;
        static int[] StatsOf(Creature c) { return new[] { c.MaxHp, c.Atk, c.Def, c.SAtk, c.SDef, c.Spd }; }
        IEnumerator ShowStatBox(int[] before, Creature c)
        {
            statOld = before; statNew = StatsOf(c); statBoxT = 0f;
            var kb = GameKeys.current;
            while (statBoxT < 3.2f)
            {
                statBoxT += Time.deltaTime;
                if (statBoxT > 0.4f && kb != null && (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame)) break;
                yield return null;
            }
            statBoxT = -1f;
        }
        void DrawStatBox(float ox)
        {
            if (statBoxT < 0f || statOld == null) return;
            var r = new Rect(ox + 600, 100, 300, 212);
            Panel(r);
            string[] names = { "Max HP", "Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed" };
            for (int i = 0; i < 6; i++)
            {
                GUI.Label(new Rect(r.x + 16, r.y + 12 + i * 32, 140, 30), names[i], label);
                string v = statBoxT < 1.4f ? "<color=#FFD54F>+" + (statNew[i] - statOld[i]) + "</color>" : statNew[i].ToString();
                GUI.Label(new Rect(r.x + 180, r.y + 12 + i * 32, 100, 30), v, label);
            }
        }

        // ---------------- evolution can be stopped with B ----------------
        static bool CancelPressed()
        {
            var kb = GameKeys.current;
            return kb != null && (kb.escapeKey.wasPressedThisFrame || kb.bKey.wasPressedThisFrame || kb.backspaceKey.wasPressedThisFrame);
        }

        // ---------------- "Use another Repel Spray?" ----------------
        void RepelWoreOff()
        {
            string[] ids = { "repel", "super_repel", "max_repel" };
            foreach (var id in ids)
            {
                if (save.Count(id) <= 0) continue;
                var it = Items.Get(id);
                ShowYesNo("", new[] { "The Repel Spray wore off.", "Use another " + it.Name + "?" }, () =>
                {
                    save.TakeItem(id);
                    save.repelSteps = it.Steps;
                    Save();
                    ShowDialog("", new[] { "You used the " + it.Name + "." }, null);
                }, null);
                return;
            }
            Toast("The Repel Spray wore off.");
        }

        // ---------------- Dr. Hazel rates your MonDex ----------------
        string[] DexRating(string name)
        {
            int caught = save.caughtIds.Count, seen = save.seenIds.Count;
            int total = 0; foreach (var s in Dex.Species) if (!s.Legendary) total++;
            string verdict =
                caught < 10 ? "You're just getting started! Walk through tall grass and you'll meet all kinds of MonCubs." :
                caught < 25 ? "Good progress! Try fishing and surfing too. Some MonCubs only live in the water." :
                caught < 50 ? "Impressive! You're becoming a real researcher. Different routes have different MonCubs." :
                caught < 100 ? "Wonderful! Don't forget that evolving MonCubs fills in the MonDex as well." :
                caught < total ? "Remarkable! There are only a few left. Check every route, rod and cave!" :
                "You've caught every MonCub in the region! I can hardly believe it. Here, this certificate is yours. Congratulations!";
            return new[] { "Let's see your MonDex...", "You've seen " + seen + " MonCubs and caught " + caught + ".", verdict };
        }

        // ---------------- Hall of Fame and credits ----------------
        float endT; int endPhase;   // 0 Hall of Fame, 1 credits
        static readonly string[] Credits =
        {
            "<size=34><b>MonCubs Amethyst</b></size>", "", "", "<b>Created by</b>", "FrostHanzo", "", "<b>Game design</b>", "FrostHanzo", "",
            "<b>Programming, art and music</b>", "made with Claude", "", "<b>MonCubs</b>", "312 original MonCubs, drawn in code", "",
            "<b>Inspired by</b>", "the Pok\u00e9mon games, Gen 1 to 5", "", "<b>Special thanks</b>", "Dr. Hazel, Ranger Cass, Rival Rook", "Nurse Maple and every Rest Center",
            "and you, for playing!", "", "", "", "<size=40><b>THE END</b></size>"
        };
        void StartEnding()
        {
            var entry = DateTime.Now.ToString("yyyy-MM-dd") + "|";
            foreach (var c in save.party) entry += c.Name + " Lv" + c.level + ";";
            save.hallOfFame.Add(entry);
            Save();
            endT = 0f; endPhase = 0;
            musicOverride = "victory";
            mode = Mode.Ending;
        }
        void UpdateEnding(GameKeys kb)
        {
            bool held = kb != null && (kb.spaceKey.isPressed || kb.enterKey.isPressed);
            endT += Time.deltaTime * (endPhase == 1 && held ? 4f : 1f);
            bool press = kb != null && (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame);
            float hofLen = 1.8f * save.party.Count + 2.5f;
            if (endPhase == 0 && endT > hofLen && press) { endPhase = 1; endT = 0f; musicOverride = "credits"; }
            else if (endPhase == 1 && endT > Credits.Length * 1.1f + 9f && press) FinishEnding();
        }
        void FinishEnding()
        {
            musicOverride = "";
            mode = Mode.World;
            // like the games, you wake up at home in Pebble Town
            LoadMap(World.StartMap, new Vector2Int(World.StartX, World.StartY), 0);
            save.healMap = World.StartMap; save.healX = World.StartX; save.healY = World.StartY;
            Save();
            ShowDialog("Mom", new[] { "Welcome home, Champion! I watched the whole thing on TV. I'm so proud of you!", "Your MonCubs look tired. Rest up, then go see the world again. There's still so much out there!" }, null);
        }
        void DrawEnding(float vw)
        {
            if (endPhase == 0)
            {
                for (int i = 0; i < 18; i++) Fill(new Rect(0, i * 30, vw, 31), Color.Lerp(new Color(0.18f, 0.12f, 0.02f), new Color(0.05f, 0.03f, 0.01f), i / 17f));
                GUI.Label(new Rect(0, 30, vw, 50), "<size=34><b><color=#FFD54F>HALL OF FAME</color></b></size>", labelCenter);
                int shown = Mathf.Min(save.party.Count, Mathf.FloorToInt(endT / 1.8f) + 1);
                int n = save.party.Count;
                for (int i = 0; i < shown; i++)
                {
                    var c = save.party[i];
                    float x = vw / 2 - n * 75 + i * 150 + 75, y = 140 + (i % 2) * 40;
                    float pop = Mathf.Clamp01((endT - i * 1.8f) / 0.4f);
                    float s = 120 * pop;
                    GUI.DrawTexture(new Rect(x - s / 2, y + 60 - s / 2, s, s), Front(c));
                    GUI.Label(new Rect(x - 75, y + 128, 150, 26), "<b>" + c.Name + "</b>" + c.GenderTag + (c.shiny ? " <color=#FFD54F>\u2605</color>" : ""), new GUIStyle(small) { alignment = TextAnchor.MiddleCenter });
                    GUI.Label(new Rect(x - 75, y + 150, 150, 24), "Lv " + c.level, new GUIStyle(small) { alignment = TextAnchor.MiddleCenter });
                }
                if (endT > 1.8f * n + 0.6f)
                {
                    GUI.Label(new Rect(0, 400, vw, 30), "Congratulations, " + save.playerName + "! Welcome to the Hall of Fame!", labelCenter);
                    GUI.Label(new Rect(0, 432, vw, 26), "<size=14>Hall of Fame entry #" + save.hallOfFame.Count + "</size>", labelCenter);
                    if ((int)(Time.time * 2) % 2 == 0) GUI.Label(new Rect(0, 480, vw, 26), "<size=14>Press A / Space to go on</size>", labelCenter);
                }
                return;
            }
            Fill(new Rect(0, 0, vw, 540), new Color(0.03f, 0.03f, 0.08f));
            // MonCubs drifting past, then the credits rolling up
            for (int i = 0; i < 6; i++)
            {
                int id = (i * 53 + 7) % Dex.Species.Count;
                float x = (endT * 40 + i * 260) % (vw + 200) - 100, y = 60 + (i % 3) * 150;
                var old = GUI.color; GUI.color = new Color(1, 1, 1, 0.25f);
                GUI.DrawTexture(new Rect(x, y, 90, 90), Front(id));
                GUI.color = old;
            }
            float y0 = 560 - endT * 38;
            for (int i = 0; i < Credits.Length; i++)
            {
                float y = y0 + i * 42;
                if (i == Credits.Length - 1) y = Mathf.Max(y, 240);
                if (y > -40 && y < 560) GUI.Label(new Rect(0, y, vw, 40), Credits[i], labelCenter);
            }
            if (endT > Credits.Length * 1.1f + 9f && (int)(Time.time * 2) % 2 == 0) GUI.Label(new Rect(0, 480, vw, 26), "<size=14>Press A / Space</size>", labelCenter);
        }
    }
}
