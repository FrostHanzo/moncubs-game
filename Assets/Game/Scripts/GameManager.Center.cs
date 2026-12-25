using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace MonsterGame
{
    // Rest Centers: Nurse Maple, the Yes/No box, and the healing machine.
    public partial class GameManager
    {
        // ---------------- choice box (Yes / No, and the Mart's Buy / Sell / See ya!) ----------------
        bool askYesNo;          // the last dialog line is a question waiting for an answer
        int yesNoSel;           // which choice the cursor is on
        string[] choiceOpts = { "Yes", "No" };
        Action<int> onChoice;
        bool cutscene;          // dialog can't be skipped (the nurse is healing)

        void ShowChoice(string speaker, string[] lines, string[] options, Action<int> pick)
        {
            ShowDialog(speaker, lines, null);
            askYesNo = true;
            yesNoSel = 0;
            choiceOpts = options;
            onChoice = pick;
        }

        void ShowYesNo(string speaker, string[] lines, Action yes, Action no)
        {
            ShowChoice(speaker, lines, new[] { "Yes", "No" }, i => { var a = i == 0 ? yes : no; if (a != null) a(); });
        }

        bool YesNoShowing { get { return askYesNo && dialog.Count == 0; } }

        void UpdateDialog(GameKeys kb)
        {
            if (cutscene) return;
            if (YesNoShowing)
            {
                if (kb == null) return;
                int n = choiceOpts.Length;
                if (kb.downArrowKey.wasPressedThisFrame || kb.sKey.wasPressedThisFrame) yesNoSel = (yesNoSel + 1) % n;
                if (kb.upArrowKey.wasPressedThisFrame || kb.wKey.wasPressedThisFrame) yesNoSel = (yesNoSel + n - 1) % n;
                if (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame || kb.zKey.wasPressedThisFrame) PickYesNo(yesNoSel);
                else if (kb.escapeKey.wasPressedThisFrame || kb.xKey.wasPressedThisFrame) PickYesNo(n - 1);   // the last choice is always "no / leave"
                return;
            }
            if (AdvancePressed()) NextDialog();
        }

        void PickYesNo(int choice)
        {
            askYesNo = false;
            mode = Mode.World;
            var a = onChoice;
            onChoice = null;
            if (a != null) a(choice);
        }

        void DrawYesNo(Rect box)
        {
            int n = choiceOpts.Length;
            float w = 0; foreach (var o in choiceOpts) w = Mathf.Max(w, o.Length);
            var r = new Rect(box.xMax - 40 - w * 12, box.y - 12 - n * 38, 30 + w * 12, 16 + n * 38);
            Panel(r);
            for (int i = 0; i < n; i++)
            {
                var b = new Rect(r.x + 10, r.y + 8 + i * 38, r.width - 20, 34);
                string text = (yesNoSel == i ? "▶ " : "   ") + choiceOpts[i];
                if (GUI.Button(b, text, yesNoSel == i ? button : label)) { yesNoSel = i; PickYesNo(i); }
            }
        }

        // ---------------- Mart clerks ----------------
        // item field of the clerk: "main" (standard supplies) or "special" (this town's specialties)
        void TalkToClerk(NpcRt n)
        {
            var d = n.D;
            string counter = string.IsNullOrEmpty(d.item) ? "main" : d.item;   // main, special, or dept:<goods>
            ShowChoice(d.name, d.lines, new[] { "Buy", "Sell", "See ya!" }, i =>
            {
                if (i == 0) OpenShop(counter, false);
                else if (i == 1) OpenShop(counter, true);
                else ShowDialog(d.name, new[] { "Please come again!" }, null);
            });
        }

        // ---------------- Nurse Maple ----------------
        void TalkToNurse(NpcRt n)
        {
            var d = n.D;
            ShowYesNo(d.name, d.lines,
                () => StartCoroutine(NurseHeal(n)),
                () => ShowDialog(d.name, new[] { "We hope to see you again!" }, null));
        }

        IEnumerator NurseHeal(NpcRt n)
        {
            string who = n.D.name;
            cutscene = true;
            ShowDialog(who, new[] { "Okay, I'll take your MonCubs for a few seconds." }, null);
            yield return new WaitForSeconds(0.7f);

            // find the healing machine on the wall
            Vector2Int mach = n.Pos + Vector2Int.left + Vector2Int.up;
            var rows = World.Cur.rows;
            for (int r = 0; r < rows.Length; r++)
                for (int c = 0; c < rows[r].Length; c++)
                    if (rows[r][c] == 'h') mach = new Vector2Int(c, rows.Length - 1 - r);
            var toward = mach - n.Pos;
            n.Facing = toward.x < 0 ? 3 : toward.x > 0 ? 2 : 1;
            SetNpcSprite(n, 0);
            yield return new WaitForSeconds(0.25f);

            // one orb goes onto the machine for each MonCub
            var orbs = new List<SpriteRenderer>();
            var orbSprite = SpriteFactory.ToSprite(OrbTex("catch_orb"), new Vector2(0.5f, 0.5f));
            int count = Mathf.Min(6, save.party.Count);
            for (int i = 0; i < count; i++)
            {
                var go = new GameObject("HealOrb");
                var sr = go.AddComponent<SpriteRenderer>();
                sr.sprite = orbSprite;
                sr.sortingOrder = OverlayOrder - 1;
                go.transform.localScale = new Vector3(0.22f, 0.22f, 1f);
                // the tray's six slots (3 across, 2 rows), matching SpriteFactory.HealMachine
                go.transform.position = new Vector3(mach.x + (4.5f + (i % 3) * 3.5f) / 16f, mach.y + (7.4f - (i / 3) * 2.2f) / 16f, 0f);
                orbs.Add(sr);
                Sfx("place");
                yield return new WaitForSeconds(0.28f);
            }

            // the healing jingle: the music dips and the orbs flash
            musDuck = 0f;
            Sfx("heal");
            float t = 0f;
            while (t < 2.1f)
            {
                t += Time.deltaTime;
                bool on = Mathf.Repeat(t * 6f, 1f) < 0.5f;
                foreach (var sr in orbs) sr.color = on ? new Color(1f, 1f, 0.75f) : Color.white;
                yield return null;
            }
            foreach (var sr in orbs) Destroy(sr.gameObject);
            musDuck = 1f;

            foreach (var p in save.party) p.Heal();
            save.healMap = World.Cur.id; save.healX = pos.x; save.healY = pos.y;   // you'll come back here if your team faints
            Save();

            n.Facing = 0;
            SetNpcSprite(n, 0);
            yield return new WaitForSeconds(0.3f);
            cutscene = false;
            ShowDialog(who, new[] { "Thank you for waiting.", "We've restored your MonCubs to full health.", "We hope to see you again!" }, null);
        }
    }
}
