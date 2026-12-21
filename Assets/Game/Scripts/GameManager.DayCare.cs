using System.Collections.Generic;
using UnityEngine;

namespace MonsterGame
{
    // The Day Care (Meadowbrook) and its Eggs, and the Move Tutors (Harborlight). Like Gen 3-5:
    //  - leave up to 2 MonCubs with the Day Care Lady; they gain 1 XP for every step you take;
    //  - a male and a female that share a type will sometimes leave an Egg with the Day Care Man;
    //  - carry the Egg and it hatches as you walk, into the first form of the mother's family;
    //  - Move Tutors teach strong moves to MonCubs that share the move's type (Normal moves: anyone), for Coins.
    public partial class GameManager
    {
        const int EggSteps = 800;          // steps for an Egg to hatch
        const int MaxEggs = 6;
        Texture2D eggTex;

        // ---------------- every step ----------------
        bool DaycareStep()
        {
            if (save == null) return false;
            foreach (var c in save.daycare) c.GainXp(1);     // quietly levels up (and learns moves) while you walk
            if (save.daycare.Count == 2)
            {
                save.daycareSteps++;
                if (!save.daycareEgg && save.daycareSteps % 256 == 0 && DaycareCompatible() && Random.value < 0.6f) save.daycareEgg = true;
            }
            for (int i = 0; i < save.eggs.Count; i++)
            {
                var e = save.eggs[i];
                if (--e.steps > 0) continue;
                save.eggs.RemoveAt(i);
                var baby = Creature.Create(e.speciesId, 1);
                baby.shiny = Random.Range(0, Creature.ShinyOdds) == 0;
                save.MarkCaught(baby.speciesId);
                string where;
                if (save.party.Count < 6) { save.party.Add(baby); where = baby.Name + " joined your team!"; }
                else { save.box.Add(baby); where = "Your team is full, so " + baby.Name + " went to your Storage Box."; }
                Save();
                Sfx("heal");
                ShowDialog("", new[] { "Oh?", "Your Egg is hatching!", "... ... ...", "It hatched into " + (baby.shiny ? "a shiny " : "a ") + baby.Name + "!" + baby.GenderTag, where }, null);
                return true;
            }
            return false;
        }

        // a male and a female (no legendaries) that share a type get along well enough to leave an Egg
        bool DaycareCompatible()
        {
            if (save.daycare.Count < 2) return false;
            var a = save.daycare[0]; var b = save.daycare[1];
            if (a.gender == 3 || b.gender == 3 || a.gender == b.gender) return false;
            var sa = a.Species; var sb = b.Species;
            if (sa.Legendary || sb.Legendary) return false;
            return sa.Type == sb.Type || (sb.HasType2 && sa.Type == sb.Type2) || (sa.HasType2 && (sa.Type2 == sb.Type || (sb.HasType2 && sa.Type2 == sb.Type2)));
        }

        // ---------------- Day Care Lady: leave or collect ----------------
        void TalkToDaycareLady(NpcRt n)
        {
            string who = n.D.name;
            var opts = new List<string>();
            if (save.daycare.Count < 2) opts.Add("Leave a MonCub");
            if (save.daycare.Count > 0) opts.Add("Take one back");
            opts.Add("No thanks");
            var lines = new List<string>(n.D.lines);
            foreach (var c in save.daycare) lines.Add("Your " + c.Name + " is doing well. It's Lv " + c.level + " now.");
            ShowChoice(who, lines.ToArray(), opts.ToArray(), i =>
            {
                string pick = opts[i];
                if (pick == "Leave a MonCub") DaycareLeave(who);
                else if (pick == "Take one back") DaycareCollect(who);
                else ShowDialog(who, new[] { "Come again anytime!" }, null);
            });
        }

        void DaycareLeave(string who)
        {
            if (save.party.Count <= 1) { ShowDialog(who, new[] { "Oh dear, that's your only MonCub! You'll need it on your journey." }, null); return; }
            var opts = new List<string>();
            foreach (var c in save.party) opts.Add(c.Name + " Lv " + c.level);
            opts.Add("Cancel");
            ShowChoice(who, new[] { "Which MonCub should we look after?" }, opts.ToArray(), i =>
            {
                if (i >= save.party.Count) return;
                var c = save.party[i];
                save.party.RemoveAt(i);
                c.following = false;
                c.Heal();
                save.daycare.Add(c); save.daycareFrom.Add(c.level);
                PlaceFollower();
                Save();
                ShowDialog(who, new[] { "We'll take good care of your " + c.Name + ".", "Come back for it whenever you like. It'll grow while you're out walking!" }, null);
            });
        }

        void DaycareCollect(string who)
        {
            var opts = new List<string>();
            for (int k = 0; k < save.daycare.Count; k++)
            {
                var c = save.daycare[k]; int gained = c.level - save.daycareFrom[k];
                opts.Add(c.Name + " Lv " + c.level + "  (" + (100 + 100 * gained) + " C)");
            }
            opts.Add("Cancel");
            ShowChoice(who, new[] { "Which MonCub would you like back? It costs 100 Coins, plus 100 for every level it grew." }, opts.ToArray(), i =>
            {
                if (i >= save.daycare.Count) return;
                if (save.party.Count >= 6) { ShowDialog(who, new[] { "Your team is full. Make some room first!" }, null); return; }
                var c = save.daycare[i]; int gained = c.level - save.daycareFrom[i], cost = 100 + 100 * gained;
                if (save.coins < cost) { ShowDialog(who, new[] { "That'll be " + cost + " Coins, but you don't have enough." }, null); return; }
                save.coins -= cost;
                save.daycare.RemoveAt(i); save.daycareFrom.RemoveAt(i);
                save.party.Add(c);
                if (save.daycare.Count < 2) save.daycareEgg = false;
                Save();
                ShowDialog(who, new[] { "Here's your " + c.Name + "!" + (gained > 0 ? " It grew " + gained + " level" + (gained == 1 ? "" : "s") + "." : ""), "Thank you! Come again." }, null);
            });
        }

        // ---------------- Day Care Man: Eggs ----------------
        void TalkToDaycareMan(NpcRt n)
        {
            string who = n.D.name;
            if (save.daycareEgg)
            {
                ShowYesNo(who, new[] { "Ah, it's you! We were looking after your MonCubs, and my goodness, we found an Egg!", "We don't know how it got there. Do you want it?" },
                    () =>
                    {
                        if (save.eggs.Count >= MaxEggs) { ShowDialog(who, new[] { "You're already carrying a lot of Eggs! Hatch some first." }, null); return; }
                        var mom = save.daycare[0].gender == 2 ? save.daycare[0] : save.daycare[1];
                        save.eggs.Add(new Egg { speciesId = Creature.BaseForm(mom.speciesId), steps = EggSteps });
                        save.daycareEgg = false;
                        Save();
                        Sfx("click");
                        ShowDialog(who, new[] { "You received the Egg!", "Keep it with you and it'll hatch as you walk. Look after it!" }, null);
                    },
                    () => ShowDialog(who, new[] { "Well then, I'll hold on to it for a while." }, null));
                return;
            }
            var lines = new List<string>(n.D.lines);
            if (save.daycare.Count == 2)
                lines.Add(DaycareCompatible() ? "Your " + save.daycare[0].Name + " and " + save.daycare[1].Name + " seem to get along very well!"
                                              : "Your two MonCubs prefer to play with other MonCubs. (A male and a female that share a type get along best.)");
            else if (save.daycare.Count == 1) lines.Add("Your " + save.daycare[0].Name + " looks a little lonely out there.");
            ShowDialog(who, lines.ToArray(), null);
        }

        void DrawEggs(float vw)
        {
            if (save.eggs.Count == 0) return;
            if (eggTex == null) eggTex = SpriteFactory.Egg();
            float x0 = vw / 2 - 440;
            GUI.Label(new Rect(x0, 476, 120, 28), "<b>Eggs:</b>", small);
            for (int i = 0; i < save.eggs.Count; i++)
            {
                var e = save.eggs[i];
                GUI.DrawTexture(new Rect(x0 + 60 + i * 64, 470, 26, 30), eggTex);
                string hint = e.steps > EggSteps / 2 ? "far off" : e.steps > 100 ? "soon" : "any moment!";
                GUI.Label(new Rect(x0 + 88 + i * 64, 476, 40, 28), "<size=11>" + hint + "</size>", small);
            }
        }

        // ---------------- Move Tutors ----------------
        // tutor data: item = "Move,Move,..." ; count = price in Coins
        static bool CanTutor(Creature c, MoveData mv)
        {
            var s = c.Species;
            return mv.Type == ElementType.Normal || s.Type == mv.Type || (s.HasType2 && s.Type2 == mv.Type);
        }

        void TalkToTutor(NpcRt n)
        {
            string who = n.D.name;
            int price = Mathf.Max(0, n.D.count);
            var moves = new List<string>();
            foreach (var m in n.D.item.Split(',')) if (Dex.Moves.ContainsKey(m.Trim())) moves.Add(m.Trim());
            var opts = new List<string>();
            foreach (var m in moves) opts.Add(m + " (" + Dex.Moves[m].Type + ")");
            opts.Add("No thanks");
            ShowChoice(who, n.D.lines, opts.ToArray(), i =>
            {
                if (i >= moves.Count) { ShowDialog(who, new[] { "Come back if you change your mind." }, null); return; }
                var mv = Dex.Moves[moves[i]];
                var ppl = new List<string>();
                foreach (var c in save.party) ppl.Add(c.Name + (c.moves.Contains(mv.Name) ? " (knows it)" : CanTutor(c, mv) ? " (able)" : " (not able)"));
                ppl.Add("Cancel");
                ShowChoice(who, new[] { mv.Name + ": " + mv.Type + " · " + (mv.IsStatus ? "status" : "power " + mv.Power) + ". " + mv.EffectText,
                                       "That's " + price + " Coins. Who should learn it?" }, ppl.ToArray(), j =>
                {
                    if (j >= save.party.Count) return;
                    var c = save.party[j];
                    if (c.moves.Contains(mv.Name)) { ShowDialog(who, new[] { c.Name + " already knows " + mv.Name + "!" }, null); return; }
                    if (!CanTutor(c, mv)) { ShowDialog(who, new[] { "Hmm. " + c.Name + " can't learn a " + mv.Type + "-type move like that. It has to share the move's type." }, null); return; }
                    if (save.coins < price) { ShowDialog(who, new[] { "You'll need " + price + " Coins for that lesson." }, null); return; }
                    if (c.moves.Count < 4) { TutorTeach(who, c, mv, -1, price); return; }
                    var forget = new List<string>(c.moves); forget.Add("Cancel");
                    ShowChoice(who, new[] { c.Name + " already knows 4 moves. Which one should it forget?" }, forget.ToArray(), k =>
                    {
                        if (k >= c.moves.Count) { ShowDialog(who, new[] { c.Name + " didn't learn " + mv.Name + "." }, null); return; }
                        TutorTeach(who, c, mv, k, price);
                    });
                });
            });
        }

        void TutorTeach(string who, Creature c, MoveData mv, int slot, int price)
        {
            save.coins -= price;
            string old = slot >= 0 ? c.moves[slot] : null;
            if (slot >= 0) c.moves[slot] = mv.Name; else c.moves.Add(mv.Name);
            Save();
            Sfx("click");
            ShowDialog(who, new[] { (old != null ? "1, 2, and... Poof! " + c.Name + " forgot " + old + ", and... " : "") + c.Name + " learned " + mv.Name + "!", "A fine student. Come back anytime!" }, null);
        }
    }
}
