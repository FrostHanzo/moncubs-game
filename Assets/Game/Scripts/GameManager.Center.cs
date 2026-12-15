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
        // ---------------- Yes / No ----------------
        bool askYesNo;          // the last dialog line is a question waiting for Yes / No
        int yesNoSel;           // 0 = Yes, 1 = No
        Action onYes, onNo;
        bool cutscene;          // dialog can't be skipped (the nurse is healing)

        void ShowYesNo(string speaker, string[] lines, Action yes, Action no)
        {
            ShowDialog(speaker, lines, null);
            askYesNo = true;
            yesNoSel = 0;
            onYes = yes;
            onNo = no;
        }

        bool YesNoShowing { get { return askYesNo && dialog.Count == 0; } }

        void UpdateDialog(Keyboard kb)
        {
            if (cutscene) return;
            if (YesNoShowing)
            {
                if (kb == null) return;
                if (kb.upArrowKey.wasPressedThisFrame || kb.wKey.wasPressedThisFrame || kb.downArrowKey.wasPressedThisFrame || kb.sKey.wasPressedThisFrame)
                    yesNoSel = 1 - yesNoSel;
                if (kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame || kb.zKey.wasPressedThisFrame) PickYesNo(yesNoSel);
                else if (kb.escapeKey.wasPressedThisFrame || kb.xKey.wasPressedThisFrame) PickYesNo(1);
                return;
            }
            if (AdvancePressed()) NextDialog();
        }

        void PickYesNo(int choice)
        {
            askYesNo = false;
            mode = Mode.World;
            var a = choice == 0 ? onYes : onNo;
            onYes = onNo = null;
            if (a != null) a();
        }

        void DrawYesNo(Rect box)
        {
            var r = new Rect(box.xMax - 150, box.y - 96, 140, 90);
            Panel(r);
            string[] opts = { "Yes", "No" };
            for (int i = 0; i < 2; i++)
            {
                var b = new Rect(r.x + 10, r.y + 8 + i * 38, r.width - 20, 34);
                string text = (yesNoSel == i ? "▶ " : "   ") + opts[i];
                if (GUI.Button(b, text, yesNoSel == i ? button : label)) { yesNoSel = i; PickYesNo(i); }
            }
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
