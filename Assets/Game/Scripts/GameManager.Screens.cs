using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace MonsterGame
{
    // The Summary screen (Gen 3-5: nature, ability, stats, moves) and the Rest Center PC (MonCub Storage System).
    public partial class GameManager
    {
        // ---------------- Summary ----------------
        List<Creature> sumList;
        int sumIdx;
        Mode sumBack;
        void OpenSummary(List<Creature> list, int idx, Mode back) { sumList = list; sumIdx = idx; sumBack = back; mode = Mode.Summary; }
        void UpdateSummary(Keyboard kb)
        {
            if (kb == null || sumList == null || sumList.Count == 0) return;
            if (kb.escapeKey.wasPressedThisFrame || kb.bKey.wasPressedThisFrame) mode = sumBack;
            if (kb.rightArrowKey.wasPressedThisFrame || kb.dKey.wasPressedThisFrame || kb.downArrowKey.wasPressedThisFrame) sumIdx = (sumIdx + 1) % sumList.Count;
            if (kb.leftArrowKey.wasPressedThisFrame || kb.aKey.wasPressedThisFrame || kb.upArrowKey.wasPressedThisFrame) sumIdx = (sumIdx + sumList.Count - 1) % sumList.Count;
        }
        void DrawSummary(float vw)
        {
            Fill(new Rect(0, 0, vw, 540), new Color(0.05f, 0.06f, 0.13f, 0.96f));
            if (sumList == null || sumList.Count == 0) { mode = sumBack; return; }
            sumIdx = Mathf.Clamp(sumIdx, 0, sumList.Count - 1);
            var c = sumList[sumIdx];
            float x0 = vw / 2 - 450;
            // left: the MonCub
            var left = new Rect(x0, 20, 330, 500);
            Panel(left);
            GUI.DrawTexture(new Rect(left.x + 45, left.y + 50, 240, 240), Front(c));
            GUI.Label(new Rect(left.x + 14, left.y + 10, 300, 32), "<size=24><b>" + c.Name + "</b></size>" + c.GenderTag + (c.shiny ? " <color=#FFD54F>\u2605</color>" : ""), label);
            if (!string.IsNullOrEmpty(c.nickname)) GUI.Label(new Rect(left.x + 14, left.y + 40, 300, 22), "<size=13>" + c.Species.Name + "</size>", small);
            GUI.Label(new Rect(left.x + 240, left.y + 14, 80, 28), "Lv " + c.level, label);
            TypeBadges(left.x + 16, left.y + 300, c.Species, 92, 22);
            GUI.Label(new Rect(left.x + 16, left.y + 332, 300, 22), "No. " + (c.speciesId + 1).ToString("000") + "   " + (c.Species.Legendary ? "Legendary MonCub" : "MonCub"), small);
            GUI.Label(new Rect(left.x + 16, left.y + 358, 300, 22), "Holds: " + (string.IsNullOrEmpty(c.held) ? "nothing" : ItemName(c.held)), small);
            GUI.Label(new Rect(left.x + 16, left.y + 384, 300, 22), "XP: " + c.xp + " / " + c.XpToNext + " to the next level", small);
            Fill(new Rect(left.x + 16, left.y + 410, 298, 8), new Color(0.2f, 0.2f, 0.25f));
            Fill(new Rect(left.x + 16, left.y + 410, 298 * Mathf.Clamp01(c.xp / (float)c.XpToNext), 8), new Color(0.35f, 0.65f, 1f));
            if (c.Species.EvolvesTo >= 0) GUI.Label(new Rect(left.x + 16, left.y + 426, 300, 22), "Evolves at Lv " + c.Species.EvolveLevel, small);
            GUI.Label(new Rect(left.x + 16, left.y + 444, 300, 22), "Friendship: <color=#FF80AB>" + new string('\u2665', c.Hearts) + "</color><color=#555555>" + new string('\u2665', 5 - c.Hearts) + "</color>", small);
            if (c.ribbons != null && c.ribbons.Count > 0) GUI.Label(new Rect(left.x + 16, left.y + 462, 300, 22), "Ribbons: <color=#FFD54F>" + c.ribbons.Count + "</color> (" + string.Join(", ", c.ribbons.ToArray()) + ")", small);
            GUI.Label(new Rect(left.x + 16, left.y + 462, 300, 22), "<size=12>" + (sumIdx + 1) + " / " + sumList.Count + "    \u2190 \u2192 to switch</size>", small);

            // right: nature, ability, stats, moves
            var right = new Rect(x0 + 345, 20, 555, 500);
            Panel(right);
            float y = right.y + 12;
            GUI.Label(new Rect(right.x + 16, y, 520, 26), "<b>Nature:</b> " + c.NatureName + "   <size=13>(" + c.NatureText + ")</size>", label); y += 32;
            GUI.Label(new Rect(right.x + 16, y, 520, 26), "<b>Ability:</b> " + c.AbilityName, label); y += 26;
            GUI.Label(new Rect(right.x + 32, y, 500, 22), "<size=13>" + c.AbilityDesc + "</size>", small); y += 32;
            string[] names = { "HP", "Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed" };
            int[] vals = { c.MaxHp, c.Atk, c.Def, c.SAtk, c.SDef, c.Spd };
            int[] bases = { c.Species.BaseHp, c.Species.BaseAtk, c.Species.BaseDef, c.Species.BaseSAtk, c.Species.BaseSDef, c.Species.BaseSpd };
            string nt = c.NatureText;
            for (int i = 0; i < 6; i++)
            {
                string col = i > 0 && nt.StartsWith(names[i] + " up") ? "#FF8A80" : i > 0 && nt.Contains(names[i] + " down") ? "#82B1FF" : "#FFFFFF";
                GUI.Label(new Rect(right.x + 16, y, 120, 24), "<color=" + col + ">" + names[i] + "</color>", label);
                GUI.Label(new Rect(right.x + 140, y, 110, 24), i == 0 ? c.hp + " / " + vals[0] : vals[i].ToString(), label);
                Fill(new Rect(right.x + 260, y + 8, 270, 8), new Color(0.2f, 0.2f, 0.25f));
                Fill(new Rect(right.x + 260, y + 8, 270 * Mathf.Clamp01(bases[i] / 150f), 8), new Color(0.4f, 0.8f, 0.5f));
                y += 25;
            }
            y += 6;
            GUI.Label(new Rect(right.x + 16, y, 520, 26), "<b>Moves</b>", label); y += 30;
            foreach (var m in c.KnownMoves())
            {
                MoveData mv;
                if (!Dex.Moves.TryGetValue(m, out mv)) continue;
                Fill(new Rect(right.x + 16, y + 2, 84, 20), Dex.TypeColor(mv.Type));
                GUI.Label(new Rect(right.x + 16, y, 84, 24), "<size=12><b>" + mv.Type + "</b></size>", new GUIStyle(small) { alignment = TextAnchor.MiddleCenter });
                GUI.Label(new Rect(right.x + 110, y, 200, 24), mv.Name, label);
                GUI.Label(new Rect(right.x + 300, y, 240, 24), "<size=13>" + mv.CategoryName + (mv.IsStatus ? "" : " " + mv.Power) + "  \u00b7  Acc " + mv.Accuracy + "  \u00b7  PP " + c.PP(m) + "/" + Creature.MaxPP(m) + "</size>", small);
                if (!string.IsNullOrEmpty(mv.EffectText)) GUI.Label(new Rect(right.x + 110, y + 22, 420, 20), "<size=11>" + mv.EffectText + "</size>", small);
                y += 46;
            }
            if (GUI.Button(new Rect(vw / 2 + 330, 482, 110, 32), "Close", button)) mode = sumBack;
            if (sumList.Count > 1)
            {
                if (GUI.Button(new Rect(vw / 2 + 90, 482, 110, 32), "\u2190 Prev", button)) sumIdx = (sumIdx + sumList.Count - 1) % sumList.Count;
                if (GUI.Button(new Rect(vw / 2 + 210, 482, 110, 32), "Next \u2192", button)) sumIdx = (sumIdx + 1) % sumList.Count;
            }
        }

        // ---------------- PC: MonCub Storage System ----------------
        int pcTeamSel = -1, pcBoxSel = -1, pcPage;
        string pcMsg = "";
        const int PcPerPage = 24;
        void OpenPC() { pcTeamSel = pcBoxSel = -1; pcPage = 0; pcMsg = "Pick a MonCub from your team or the box."; Sfx("click"); mode = Mode.PC; }
        void UpdatePC(Keyboard kb)
        {
            if (kb != null && (kb.escapeKey.wasPressedThisFrame || kb.bKey.wasPressedThisFrame)) { mode = Mode.World; Save(); }
        }
        void DrawPC(float vw)
        {
            Fill(new Rect(0, 0, vw, 540), new Color(0.04f, 0.08f, 0.16f, 0.95f));
            GUI.Label(new Rect(0, 6, vw, 36), "<size=26><b>MonCub Storage System</b></size>", labelCenter);
            float x0 = vw / 2 - 460;
            // the team
            var tr = new Rect(x0, 50, 300, 430);
            Panel(tr);
            GUI.Label(new Rect(tr.x + 12, tr.y + 6, 280, 26), "<b>Your team</b> (" + save.party.Count + "/6)", label);
            for (int i = 0; i < 6; i++)
            {
                var r = new Rect(tr.x + 10, tr.y + 38 + i * 64, 280, 60);
                if (i >= save.party.Count) { Fill(r, new Color(1, 1, 1, 0.04f)); continue; }
                var c = save.party[i];
                if (pcTeamSel == i) Fill(new Rect(r.x - 2, r.y - 2, r.width + 4, r.height + 4), new Color(0.95f, 0.8f, 0.3f));
                if (GUI.Button(r, "", button)) { pcTeamSel = pcTeamSel == i ? -1 : i; pcMsg = ""; }
                GUI.DrawTexture(new Rect(r.x + 4, r.y + 2, 56, 56), Front(c));
                GUI.Label(new Rect(r.x + 66, r.y + 6, 210, 24), "<b>" + c.Name + "</b>" + c.GenderTag + "  Lv " + c.level, small);
                GUI.Label(new Rect(r.x + 66, r.y + 30, 210, 22), "<size=12>" + c.hp + "/" + c.MaxHp + " HP</size>", small);
            }
            // the box
            var br = new Rect(x0 + 315, 50, 605, 430);
            Panel(br);
            int pages = Mathf.Max(1, (save.box.Count + PcPerPage - 1) / PcPerPage);
            pcPage = Mathf.Clamp(pcPage, 0, pages - 1);
            GUI.Label(new Rect(br.x + 12, br.y + 6, 400, 26), "<b>Box " + (pcPage + 1) + "</b> of " + pages + "   (" + save.box.Count + " MonCubs)", label);
            if (pages > 1)
            {
                if (GUI.Button(new Rect(br.xMax - 150, br.y + 6, 66, 26), "\u2190", button)) pcPage = (pcPage + pages - 1) % pages;
                if (GUI.Button(new Rect(br.xMax - 78, br.y + 6, 66, 26), "\u2192", button)) pcPage = (pcPage + 1) % pages;
            }
            for (int k = 0; k < PcPerPage; k++)
            {
                int idx = pcPage * PcPerPage + k;
                var r = new Rect(br.x + 12 + (k % 8) * 73, br.y + 40 + (k / 8) * 128, 68, 122);
                if (idx >= save.box.Count) { Fill(r, new Color(1, 1, 1, 0.04f)); continue; }
                var c = save.box[idx];
                if (pcBoxSel == idx) Fill(new Rect(r.x - 2, r.y - 2, r.width + 4, r.height + 4), new Color(0.95f, 0.8f, 0.3f));
                if (GUI.Button(r, "", button)) { pcBoxSel = pcBoxSel == idx ? -1 : idx; pcMsg = ""; }
                GUI.DrawTexture(new Rect(r.x + 4, r.y + 4, 60, 60), Front(c));
                GUI.Label(new Rect(r.x, r.y + 66, 68, 34), "<size=11>" + c.Name + "</size>", new GUIStyle(small) { alignment = TextAnchor.UpperCenter, wordWrap = true });
                GUI.Label(new Rect(r.x, r.y + 98, 68, 20), "<size=11>Lv " + c.level + "</size>", new GUIStyle(small) { alignment = TextAnchor.UpperCenter });
            }
            // actions
            float bx = x0, by = 490;
            bool canDeposit = pcTeamSel >= 0 && pcTeamSel < save.party.Count;
            bool canWithdraw = pcBoxSel >= 0 && pcBoxSel < save.box.Count;
            GUI.enabled = canDeposit && pcBoxSel < 0;
            if (GUI.Button(new Rect(bx, by, 130, 36), "Deposit", button))
            {
                if (save.party.Count <= 1) pcMsg = "You can't leave yourself with no MonCubs!";
                else { var c = save.party[pcTeamSel]; save.party.RemoveAt(pcTeamSel); c.following = false; c.Heal(); save.box.Add(c); pcMsg = c.Name + " was stored in the box."; pcTeamSel = -1; PlaceFollower(); Sfx("click"); }
            }
            GUI.enabled = canWithdraw && pcTeamSel < 0;
            if (GUI.Button(new Rect(bx + 140, by, 130, 36), "Withdraw", button))
            {
                if (save.party.Count >= 6) pcMsg = "Your team is full. Deposit or swap one first.";
                else { var c = save.box[pcBoxSel]; save.box.RemoveAt(pcBoxSel); save.party.Add(c); pcMsg = c.Name + " joined your team!"; pcBoxSel = -1; Sfx("click"); }
            }
            GUI.enabled = canDeposit && canWithdraw;
            if (GUI.Button(new Rect(bx + 280, by, 130, 36), "Swap", button))
            {
                var a = save.party[pcTeamSel]; var b = save.box[pcBoxSel];
                a.following = false; a.Heal();
                save.party[pcTeamSel] = b; save.box[pcBoxSel] = a;
                pcMsg = b.Name + " joined your team, and " + a.Name + " went to the box.";
                pcTeamSel = pcBoxSel = -1; PlaceFollower(); Sfx("click");
            }
            GUI.enabled = canDeposit || canWithdraw;
            if (GUI.Button(new Rect(bx + 420, by, 130, 36), "Summary", button))
            {
                if (canWithdraw) OpenSummary(save.box, pcBoxSel, Mode.PC); else OpenSummary(save.party, pcTeamSel, Mode.PC);
            }
            GUI.enabled = true;
            if (GUI.Button(new Rect(x0 + 800, by, 120, 36), "Close", button)) { mode = Mode.World; Save(); }
            GUI.Label(new Rect(bx + 560, by + 6, 240, 30), "<size=13>" + pcMsg + "</size>", small);
        }
    }
}
