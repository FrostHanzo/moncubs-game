using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

namespace MonsterGame
{
    // Things to do besides the main story, like Gen 3-5 (made by Tools/gen_extras.py):
    //  - in-game trades       - berry planting in soft soil      - the Safari Zone
    //  - the Battle Tower     - MonCub Showcases (contests) with ribbons
    public partial class GameManager
    {
        bool ActivityTalk(NpcRt n)
        {
            switch (n.D.kind)
            {
                case "trade": TradeTalk(n); return true;
                case "soil": SoilTalk(n); return true;
                case "safari": SafariTalk(n); return true;
                case "safari_exit":
                    ShowYesNo(n.D.name, new[] { "Want to leave the Safari Zone now?" }, () => EndSafari("See you again!"), null);
                    return true;
                case "tower": TowerTalk(n); return true;
                case "contest": ContestTalk(n); return true;
            }
            return false;
        }

        // ======================= trades =======================
        void TradeTalk(NpcRt n)
        {
            var d = n.D;
            if (save.defeated.Contains(d.id)) { ShowDialog(d.name, new[] { d.after }, null); return; }
            int want = d.count;
            int idx = save.party.FindIndex(c => c.speciesId == want);
            var give = d.team[0];
            string wantName = Dex.Species[want].Name, giveName = Dex.Species[give.id].Name;
            if (idx < 0)
            {
                ShowDialog(d.name, new List<string>(d.lines) { "Come back if you catch a " + wantName + "! It has to be on your team." }.ToArray(), null);
                return;
            }
            if (save.party.Count == 1) { ShowDialog(d.name, new[] { "Oh, but that's your only MonCub! I couldn't take it." }, null); return; }
            ShowYesNo(d.name, new List<string>(d.lines) { "Trade your " + save.party[idx].Name + " for my " + giveName + "?" }.ToArray(), () =>
            {
                var old = save.party[idx];
                var c = Creature.Create(give.id, give.level);
                c.nickname = d.item;
                c.held = old.held; old.held = "";
                save.party[idx] = c;
                save.MarkSeen(c.speciesId); save.MarkCaught(c.speciesId);
                save.defeated.Add(d.id);
                Save();
                Sfx("heal");
                ShowDialog(d.name, new[] { "You sent " + old.Name + " over... and " + d.name.Replace("Trader ", "") + " sent " + c.Name + "!",
                    "Take good care of " + c.Name + ". Traded MonCubs grow fast!" }, null);
            }, () => ShowDialog(d.name, new[] { "Oh well. Let me know if you change your mind!" }, null));
        }

        // ======================= berries =======================
        // a plot is "npcId|berryId|unix seconds when planted"; ripe after an hour
        const int BerryMinutes = 60;
        static long Now() { return DateTimeOffset.UtcNow.ToUnixTimeSeconds(); }

        string PlotOf(int id)
        {
            foreach (var p in save.berryPlots) if (p.StartsWith(id + "|")) return p;
            return null;
        }

        int SoilStage(int id)
        {
            var p = PlotOf(id);
            if (p == null) return 0;
            long t; long.TryParse(p.Split('|')[2], out t);
            long mins = (Now() - t) / 60;
            return (int)Mathf.Clamp(1 + mins * 3 / BerryMinutes, 1, 4);   // sprout, growing, flowering, ripe
        }

        readonly Dictionary<int, Sprite> soilSprites = new Dictionary<int, Sprite>();
        Sprite SoilSprite(int id)
        {
            int st = SoilStage(id);
            Sprite s;
            if (!soilSprites.TryGetValue(st, out s)) soilSprites[st] = s = SpriteFactory.ToSprite(SpriteFactory.FieldObject("soil" + st), new Vector2(0.5f, 0.5f));
            return s;
        }

        void SoilTalk(NpcRt n)
        {
            int st = SoilStage(n.D.id);
            var plot = PlotOf(n.D.id);
            if (st == 0)
            {
                var berries = new List<string>();
                foreach (var it in Items.All) if (it.Kind == ItemKind.Berry && save.Count(it.Id) > 0) berries.Add(it.Id);
                if (berries.Count == 0) { ShowDialog("", new[] { "It's soft, loamy soil. A berry would grow well here.", "You don't have any berries to plant." }, null); return; }
                if (berries.Count > 5) berries = berries.GetRange(0, 5);
                var opts = new List<string>();
                foreach (var b in berries) opts.Add(ItemName(b) + " (" + save.Count(b) + ")");
                opts.Add("Not now");
                ShowChoice("", new[] { "It's soft, loamy soil. Plant a berry?" }, opts.ToArray(), k =>
                {
                    if (k >= berries.Count) return;
                    save.TakeItem(berries[k]);
                    save.berryPlots.Add(n.D.id + "|" + berries[k] + "|" + Now());
                    Save();
                    n.Sr.sprite = SoilSprite(n.D.id);
                    ShowDialog("", new[] { "You planted a " + ItemName(berries[k]) + "!", "Come back in about an hour." }, null);
                });
                return;
            }
            string berry = plot.Split('|')[1];
            if (st < 4)
            {
                string[] look = { "", "A tiny sprout is poking out of the soil.", "The plant is growing taller.", "The plant is in bloom!" };
                ShowDialog("", new[] { look[st], "(" + ItemName(berry) + ")" }, null);
                return;
            }
            int got = UnityEngine.Random.Range(2, 5);
            save.berryPlots.Remove(plot);
            save.AddItem(berry, got);
            Save();
            Sfx("pop");
            n.Sr.sprite = SoilSprite(n.D.id);
            ShowDialog("", new[] { "You picked " + got + " " + ItemName(berry) + "s!", "The soil is ready for a new berry." }, null);
        }

        // ======================= Safari Zone =======================
        const int SafariFee = 500, SafariOrbs = 30, SafariSteps = 500;
        float safariCatch = 1f, safariFlee = 1f;   // Bait and Mud change these for one battle
        bool InSafari { get { return save != null && save.safariSteps > 0 && World.Cur != null && World.Cur.id == "safari"; } }

        void SafariTalk(NpcRt n)
        {
            ShowYesNo(n.D.name, new List<string>(n.D.lines) { "Would you like to go in? (500 Coins)" }.ToArray(), () =>
            {
                if (save.coins < SafariFee) { ShowDialog(n.D.name, new[] { "Sorry, you need 500 Coins." }, null); return; }
                if (save.party.Count == 0) return;
                save.coins -= SafariFee;
                save.safariMap = World.Cur.id; save.safariX = pos.x; save.safariY = pos.y;
                save.safariSteps = SafariSteps;
                save.AddItem("safari_orb", SafariOrbs);
                Save();
                ShowDialog(n.D.name, new[] { "Here are your 30 Safari Orbs. You can't use your own MonCubs to battle in there:",
                    "throw Bait to calm a MonCub, or Mud to make it easier to catch.",
                    "Go through the doorway at the back when you're ready. Good luck!" }, null);
            }, null);
        }

        // a step inside the park; true when time is up
        bool SafariStep()
        {
            if (!InSafari) return false;
            save.safariSteps--;
            if (save.safariSteps == 100) Toast("100 steps left in the Safari Zone!", 2f);
            if (save.safariSteps <= 0) { save.safariSteps = 1; EndSafari("Ding-dong! Time's up!"); return true; }
            return false;
        }

        void EndSafari(string msg)
        {
            int left = save.Count("safari_orb");
            ShowDialog("", new[] { msg, "Your Safari Game is over. Thanks for visiting!" }, () =>
            {
                ClearSafari();
                StartCoroutine(Travel(string.IsNullOrEmpty(save.safariMap) ? "town9" : save.safariMap, new Vector2Int(save.safariX, save.safariY), facing));
            });
        }

        void ClearSafari()
        {
            int left = save.Count("safari_orb");
            for (int i = 0; i < left; i++) save.TakeItem("safari_orb");
            save.safariSteps = 0;
        }

        // the gate's doorways, like Gen 4's Great Marsh: no going in without paying, and the park's exit asks first
        bool SafariWarpCheck(WarpData warp)
        {
            if (warp.to == "safari" && save.safariSteps <= 0)
            {
                pos = prevPos; player.position = TileCenter(pos);
                facing = 0; SetPlayerSprite(0); PlaceFollower();
                ShowDialog("Warden Moss", new[] { "Hold on! Please pay at the counter before you go into the Safari Zone." }, null);
                return true;
            }
            if (warp.to == "safari_gate" && InSafari)
            {
                var back = prevPos;
                ShowYesNo("", new[] { "Leave the Safari Zone? Your Safari Game will end." },
                    () => { ClearSafari(); StartCoroutine(Travel(warp.to, new Vector2Int(warp.tx, warp.ty), warp.face)); },
                    () => { pos = back; player.position = TileCenter(pos); facing = 1; SetPlayerSprite(0); PlaceFollower(); });
                return true;
            }
            return false;
        }

        // left the park some other way: the game ends quietly
        void SafariLeftCheck()
        {
            if (save != null && save.safariSteps > 0 && World.Cur != null && World.Cur.id != "safari" && World.Cur.id != "safari_gate") ClearSafari();
        }

        IEnumerator SafariBait(bool mud)
        {
            busy = true; menu = Menu.Main;
            if (mud) { safariCatch *= 1.6f; safariFlee *= 1.6f; yield return Say("You threw some Mud! " + Enemy.Name + " is easier to catch, but it's getting angry!"); }
            else { safariCatch *= 0.8f; safariFlee *= 0.5f; yield return Say("You threw some Bait! " + Enemy.Name + " is munching happily."); }
            yield return SafariFoeAct();
        }

        // the wild MonCub's turn in the Safari Zone: it watches you, or runs off
        IEnumerator SafariFoeAct()
        {
            if (save.Count("safari_orb") == 0)
            {
                yield return Say("You're out of Safari Orbs!");
                EndBattle();
                EndSafari("PA: Ding-dong! You've used all your Safari Orbs!");
                yield break;
            }
            float flee = Mathf.Clamp(0.08f + Enemy.Species.BaseSpd / 900f, 0.05f, 0.4f) * safariFlee;
            if (UnityEngine.Random.value < flee) { yield return Say("The wild " + Enemy.Name + " ran away!"); EndBattle(); yield break; }
            yield return Say("The wild " + Enemy.Name + " is watching you carefully.");
            EndTurn();
        }

        // ======================= Battle Tower =======================
        bool towerRun;
        int towerWins;
        NpcRt towerFoe;
        static readonly string[] TowerNames = { "Ace Trainer Kai", "Veteran Rhea", "Ace Trainer Lux", "Battle Girl Nori", "Expert Odin",
            "Ace Trainer Mira", "Hiker Bruno", "Psychic Ilsa", "Dragon Tamer Zed", "Cool Trainer Ines", "Black Belt Tomo", "Lady Celeste" };

        void TowerTalk(NpcRt n)
        {
            var lines = new List<string>(n.D.lines);
            if (save.towerBest > 0) lines.Add("Your best streak so far: " + save.towerBest + " wins.");
            if (save.party.Count < 3) { lines.Add("You'll need at least 3 MonCubs to take the challenge."); ShowDialog(n.D.name, lines.ToArray(), null); return; }
            lines.Add("Take the challenge? Your team will be healed between battles.");
            ShowYesNo(n.D.name, lines.ToArray(), () =>
            {
                towerRun = true; towerWins = 0;
                if (towerFoe == null)
                {
                    var go = new GameObject("Tower trainer"); go.SetActive(false);
                    towerFoe = new NpcRt { T = go.transform, Sr = go.AddComponent<SpriteRenderer>() };
                }
                ShowDialog(n.D.name, new[] { "Then let the challenge begin!" }, TowerBattle);
            }, null);
        }

        void TowerBattle()
        {
            foreach (var p in save.party) { p.Heal(); }
            int top = 1; foreach (var c in save.party) top = Mathf.Max(top, c.level);
            int lvl = Mathf.Clamp(Mathf.Max(50, top) + towerWins / 7 * 2, 1, 100);
            var pool = new List<int>();
            foreach (var s in Dex.Species) if (s.Stage >= 2 && !s.Legendary) pool.Add(s.Id);
            var team = new TeamSlot[3];
            for (int i = 0; i < 3; i++) team[i] = new TeamSlot { id = pool[UnityEngine.Random.Range(0, pool.Count)], level = lvl };
            string name = TowerNames[UnityEngine.Random.Range(0, TowerNames.Length)];
            towerFoe.D = new NpcData { id = -7, name = name, kind = "trainer", team = team, reward = 0, badge = -1,
                lines = new string[0], defeat = "You're the real deal!", after = "" };
            Toast("Battle Tower: battle " + (towerWins + 1), 2f);
            StartTrainerBattle(towerFoe);
        }

        // after a win in the Tower: on to the next, or take a prize every 7
        void TowerNext()
        {
            towerWins++;
            save.towerBest = Mathf.Max(save.towerBest, towerWins);
            Save();
            if (towerWins % 7 == 0)
            {
                int prize = 3000 + towerWins * 200;
                save.coins += prize;
                if (towerWins == 7 && save.Count("prime_orb") == 0) save.AddItem("prime_orb", 1);
                ShowYesNo("Tower Host Vale", new[] { "Seven more wins! Your streak is " + towerWins + ". Here are " + prize + " Coins!", "Keep going?" },
                    TowerBattle, () => { towerRun = false; ShowDialog("Tower Host Vale", new[] { "Well fought! Come back any time." }, null); });
            }
            else ShowDialog("Tower Host Vale", new[] { "That's " + towerWins + (towerWins == 1 ? " win" : " wins") + " in a row! Your team has been healed.", "Next opponent, step up!" }, TowerBattle);
        }

        IEnumerator TowerLost()
        {
            towerRun = false;
            yield return Say("You have no MonCubs left that can fight!");
            yield return Say("Your Battle Tower streak ended at " + towerWins + (towerWins == 1 ? " win." : " wins."));
            foreach (var p in save.party) p.Heal();
            EndBattle();
            Save();
        }

        // ======================= MonCub Showcase (contests) =======================
        static readonly string[] Categories = { "Cool", "Beauty", "Cute", "Clever", "Tough" };
        static readonly string[] RankNames = { "Normal", "Super", "Hyper", "Master" };
        static readonly ElementType[][] CatTypes =
        {
            new[] { ElementType.Fire, ElementType.Fighting, ElementType.Dragon, ElementType.Electric },
            new[] { ElementType.Ice, ElementType.Water, ElementType.Flying, ElementType.Fairy },
            new[] { ElementType.Normal, ElementType.Grass, ElementType.Fairy, ElementType.Bug },
            new[] { ElementType.Psychic, ElementType.Ghost, ElementType.Dark, ElementType.Poison },
            new[] { ElementType.Rock, ElementType.Ground, ElementType.Steel, ElementType.Fighting },
        };

        int ContestRank(int cat)
        {
            foreach (var s in save.contestRanks) if (s.StartsWith(Categories[cat] + ":")) { int r; int.TryParse(s.Substring(Categories[cat].Length + 1), out r); return r; }
            return 0;
        }

        void SetContestRank(int cat, int rank)
        {
            save.contestRanks.RemoveAll(s => s.StartsWith(Categories[cat] + ":"));
            save.contestRanks.Add(Categories[cat] + ":" + rank);
        }

        void ContestTalk(NpcRt n)
        {
            var opts = new List<string>();
            for (int i = 0; i < Categories.Length; i++)
                opts.Add(Categories[i] + (ContestRank(i) >= 4 ? " (all won!)" : " - " + RankNames[ContestRank(i)] + " Rank"));
            opts.Add("Not now");
            ShowChoice(n.D.name, new List<string>(n.D.lines) { "Which Showcase would you like to enter?" }.ToArray(), opts.ToArray(), cat =>
            {
                if (cat >= Categories.Length) return;
                int rank = Mathf.Min(ContestRank(cat), 3);
                var mons = new List<string>();
                foreach (var c in save.party) mons.Add(c.Name + " (Lv " + c.level + ")");
                if (mons.Count > 6) mons = mons.GetRange(0, 6);
                ShowChoice(n.D.name, new[] { "The " + Categories[cat] + " Showcase, " + RankNames[rank] + " Rank! Who will you enter?" }, mons.ToArray(),
                    who => ContestRound(cat, rank, save.party[who], 0, 0, "", new int[3]));
            });
        }

        // three rounds: pick a move each round; the judges like moves that suit the Showcase
        void ContestRound(int cat, int rank, Creature c, int round, int score, string lastMove, int[] rivals)
        {
            if (round == 3) { ContestResult(cat, rank, c, score, rivals); return; }
            var moves = c.KnownMoves();
            var opts = new List<string>();
            foreach (var m in moves) opts.Add(m + "  (" + Dex.Moves[m].Type + ")");
            ShowChoice("", new[] { "Round " + (round + 1) + " of 3! Your appeal: " + score + " hearts. Which move will " + c.Name + " show off?" }, opts.ToArray(), k =>
            {
                var mv = Dex.Moves[moves[k]];
                int appeal = 2;
                if (Array.IndexOf(CatTypes[cat], mv.Type) >= 0) appeal += 3;
                appeal += Mathf.Min(3, mv.Power / 35);
                appeal += c.friendship / 85;
                appeal += UnityEngine.Random.Range(0, 3);
                string note = "";
                if (moves[k] == lastMove) { appeal /= 2; note = " The judges have seen that one already..."; }
                for (int i = 0; i < 3; i++) rivals[i] += UnityEngine.Random.Range(3, 7) + rank;
                Sfx(appeal >= 7 ? "shiny" : "pop");
                string react = appeal >= 8 ? "The crowd goes wild!" : appeal >= 5 ? "The judges look impressed." : "A polite round of applause.";
                ShowDialog("", new[] { c.Name + " showed off " + mv.Name + "! " + react + " (+" + appeal + ")" + note },
                    () => ContestRound(cat, rank, c, round + 1, score + appeal, moves[k], rivals));
            });
        }

        void ContestResult(int cat, int rank, Creature c, int score, int[] rivals)
        {
            string[] names = { "Coordinator Bree", "Coordinator Dex", "Coordinator Sol" };
            int place = 1;
            foreach (int r in rivals) if (r > score) place++;
            var lines = new List<string> { "The results are in!",
                names[0] + ": " + rivals[0] + "   " + names[1] + ": " + rivals[1] + "   " + names[2] + ": " + rivals[2] + "   " + c.Name + ": " + score };
            if (place == 1)
            {
                string ribbon = Categories[cat] + " " + RankNames[rank];
                if (!c.ribbons.Contains(ribbon)) c.ribbons.Add(ribbon);
                if (ContestRank(cat) == rank) SetContestRank(cat, rank + 1);
                c.AddFriendship(5);
                Sfx("shiny");
                lines.Add("The winner is " + c.Name + "! It got the " + ribbon + " Ribbon!");
                if (rank < 3) lines.Add("You can now enter the " + RankNames[rank + 1] + " Rank " + Categories[cat] + " Showcase.");
            }
            else lines.Add(c.Name + " came in " + (place == 2 ? "2nd" : place == 3 ? "3rd" : "4th") + ". Better luck next time!");
            Save();
            ShowDialog("Showcase Host Lyra", lines.ToArray(), null);
        }
    }
}
