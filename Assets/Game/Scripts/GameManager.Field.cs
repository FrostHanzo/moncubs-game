using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

namespace MonsterGame
{
    // Out in the field, like Gen 3-5:
    //  - Cut, Rock Smash and Strength clear small trees, cracked rocks and boulders (a badge and a MonCub that can do it)
    //  - hidden items (press A on the spot) and the Seek Lens that points to them
    //  - the Bike (R to hop on and off, outdoors and in caves)
    //  - Gym puzzles: ice you slide across, warp pads, floor switches that flip red and blue gates
    //  - Dr. Flint brings fossils back to life; trainers you've beaten want a rematch once a day (3+ badges)
    public partial class GameManager
    {
        const float BikeSpeed = 11f;
        readonly HashSet<int> clearedHere = new HashSet<int>();                       // trees and rocks cleared until you leave
        readonly Dictionary<int, Vector2Int> movedHere = new Dictionary<int, Vector2Int>();   // boulders pushed until you leave
        bool switchOn, strengthOn, sliding;
        SpriteRenderer bikeSr;
        Sprite[] bikeSprites;
        bool rematchBattle;

        static bool IsFieldKind(string k) { return k == "cut" || k == "rock" || k == "boulder" || k == "gateA" || k == "gateB"; }
        readonly Dictionary<string, Sprite> fieldSprites = new Dictionary<string, Sprite>();
        Sprite FieldSprite(string kind)
        {
            Sprite s;
            if (!fieldSprites.TryGetValue(kind, out s)) fieldSprites[kind] = s = SpriteFactory.ToSprite(SpriteFactory.FieldObject(kind), new Vector2(0.5f, 0.5f));
            return s;
        }

        // a new map: everything cleared grows back, gates reset (like the games)
        void FieldReset()
        {
            clearedHere.Clear(); movedHere.Clear();
            switchOn = strengthOn = sliding = false;
            ClearFootprints();
            SafariLeftCheck();
            if (save != null && save.biking && !CanBikeHere()) save.biking = false;
            UpdateBike();
        }

        // false hides it from the map right now
        bool FieldNpcActive(NpcData d)
        {
            switch (d.kind)
            {
                case "cut": case "rock": case "boulder": return !clearedHere.Contains(d.id);
                case "gateA": return !switchOn;
                case "gateB": return switchOn;
            }
            return true;
        }

        Vector2Int NpcStart(NpcData d)
        {
            Vector2Int p;
            return movedHere.TryGetValue(d.id, out p) ? p : new Vector2Int(d.x, d.y);
        }

        // ---------------- field moves ----------------
        static readonly ElementType[] CutTypes = { ElementType.Grass, ElementType.Bug, ElementType.Steel, ElementType.Normal, ElementType.Dark };
        static readonly ElementType[] SmashTypes = { ElementType.Fighting, ElementType.Rock, ElementType.Ground, ElementType.Steel, ElementType.Normal };
        static readonly ElementType[] StrengthTypes = { ElementType.Fighting, ElementType.Rock, ElementType.Ground, ElementType.Steel, ElementType.Dragon, ElementType.Normal };

        Creature FieldUser(ElementType[] types)
        {
            foreach (var c in save.party)
                foreach (var t in types)
                    if (c.Species.HasTypeOf(t)) return c;
            return null;
        }

        bool FieldTalk(NpcRt n)
        {
            switch (n.D.kind)
            {
                case "cut": FieldMove(n, "Cut", 2, CutTypes, "This small tree looks like it could be cut down."); return true;
                case "rock": FieldMove(n, "Rock Smash", 3, SmashTypes, "This rock is cracked. A strong MonCub could smash it."); return true;
                case "boulder":
                    if (strengthOn) ShowDialog("", new[] { "Your MonCub is ready. Walk into the boulder to push it." }, null);
                    else FieldMove(n, "Strength", 4, StrengthTypes, "It's a big boulder. A strong MonCub could push it.");
                    return true;
                case "gateA": case "gateB":
                    ShowDialog("", new[] { "A crackling " + (n.D.kind == "gateA" ? "red" : "blue") + " energy gate blocks the way.", "Maybe a floor switch turns it off..." }, null);
                    return true;
                case "fossil": FossilTalk(n); return true;
            }
            return ActivityTalk(n);   // trades, berries, the Safari Zone, the Tower, Showcases
        }

        void FieldMove(NpcRt n, string move, int badges, ElementType[] types, string desc)
        {
            var who = FieldUser(types);
            if (BadgeCount < badges)
                ShowDialog("", new[] { desc, "You'll need " + badges + " Gym badges before your MonCubs can use " + move + " out here." }, null);
            else if (who == null)
                ShowDialog("", new[] { desc, "None of your MonCubs can use " + move + ". (" + TypeList(types) + " types can.)" }, null);
            else
                ShowYesNo("", new[] { desc, "Would you like " + who.Name + " to use " + move + "?" }, () =>
                {
                    if (move == "Strength")
                    {
                        strengthOn = true;
                        ShowDialog("", new[] { who.Name + " used Strength!", "Now you can push boulders by walking into them." }, null);
                    }
                    else
                    {
                        clearedHere.Add(n.D.id);
                        Sfx("break");
                        SpawnNpcs();
                        ShowDialog("", new[] { who.Name + " used " + move + "!" }, null);
                    }
                }, null);
        }

        static string TypeList(ElementType[] types)
        {
            var s = new List<string>();
            foreach (var t in types) s.Add(t.ToString());
            return string.Join(", ", s.ToArray());
        }

        // walking into a boulder with Strength on pushes it one tile
        bool TryPushBoulder(Vector2Int at, Vector2Int dir)
        {
            if (!strengthOn) return false;
            foreach (var n in npcs)
            {
                if (n.Pos != at || n.D.kind != "boulder") continue;
                var to = at + dir;
                char c = World.TileAt(to.x, to.y);
                if (!World.Walkable(c) || c == '~' || World.WarpAt(to.x, to.y) != null) return false;
                foreach (var o in npcs) if (o.Pos == to) return false;
                if (followT != null && followT.gameObject.activeSelf && Vector3.Distance(followT.position, TileCenter(to)) < 0.3f) return false;
                n.Pos = to;
                n.T.position = TileCenter(to);
                movedHere[n.D.id] = to;
                Sfx("drop");
                return true;
            }
            return false;
        }

        // ---------------- stepping on things ----------------
        // true: something took over (a warp pad, or you keep sliding on ice)
        bool FieldArrive(char c)
        {
            if (SafariStep()) return true;   // time's up in the Safari Zone
            if (c == '&' && World.Cur.pads != null)
            {
                foreach (var p in World.Cur.pads)
                    if (p.x == pos.x && p.y == pos.y) { StartCoroutine(PadWarp(new Vector2Int(p.tx, p.ty))); return true; }
            }
            if (c == '+')
            {
                switchOn = !switchOn;
                Sfx("click");
                SpawnNpcs();
                Toast("Click! The " + (switchOn ? "red" : "blue") + " gates went down and the " + (switchOn ? "blue" : "red") + " gates went up.", 2.5f);
            }
            if (c == '$' && !save.surfing)
            {
                var dir = FacingToDir(facing);
                if (CanStand(pos + dir)) { sliding = true; TryStep(dir, 0f); return true; }
            }
            sliding = false;
            return false;
        }

        IEnumerator PadWarp(Vector2Int to)
        {
            mode = Mode.Cutscene;
            Sfx("pop");
            while (fade < 1f) { fade = Mathf.MoveTowards(fade, 1f, Time.deltaTime * 8f); yield return null; }
            pos = to;
            player.position = TileCenter(pos);
            SetPlayerSprite(0);
            PlaceFollower();
            FollowCamera();
            while (fade > 0f) { fade = Mathf.MoveTowards(fade, 0f, Time.deltaTime * 8f); yield return null; }
            mode = Mode.World;
        }

        // ---------------- hidden items and the Seek Lens ----------------
        string HiddenKey(HiddenData h) { return "hid:" + World.Cur.id + ":" + h.x + ":" + h.y; }

        HiddenData HiddenAt(Vector2Int p)
        {
            if (World.Cur.hidden == null) return null;
            foreach (var h in World.Cur.hidden)
                if (h.x == p.x && h.y == p.y && !save.flags.Contains(HiddenKey(h))) return h;
            return null;
        }

        bool TryHiddenItem(Vector2Int p)
        {
            var h = HiddenAt(p);
            if (h == null) return false;
            save.flags.Add(HiddenKey(h));
            int n = Mathf.Max(1, h.count);
            save.AddItem(h.item, n);
            Save();
            Sfx("pop");
            ShowDialog("", new[] { "You found " + (n > 1 ? n + " " : "") + ItemName(h.item) + " hidden on the ground!" }, null);
            return true;
        }

        void UseSeekLens()
        {
            HiddenData best = null; int bd = 999;
            if (World.Cur.hidden != null)
                foreach (var h in World.Cur.hidden)
                {
                    if (save.flags.Contains(HiddenKey(h))) continue;
                    int dd = Mathf.Abs(h.x - pos.x) + Mathf.Abs(h.y - pos.y);
                    if (dd < bd) { bd = dd; best = h; }
                }
            if (best == null || bd > 14) { ShowDialog("", new[] { "The Seek Lens stays dark. Nothing is hidden close by." }, null); return; }
            if (bd == 0) { ShowDialog("", new[] { "The Seek Lens is flashing like mad! It's right under your feet. Press A!" }, null); return; }
            int dx = best.x - pos.x, dy = best.y - pos.y;
            var parts = new List<string>();
            if (dy != 0) parts.Add(Mathf.Abs(dy) + (Mathf.Abs(dy) == 1 ? " step " : " steps ") + (dy > 0 ? "north" : "south"));
            if (dx != 0) parts.Add(Mathf.Abs(dx) + (Mathf.Abs(dx) == 1 ? " step " : " steps ") + (dx > 0 ? "east" : "west"));
            Sfx("click");
            ShowDialog("", new[] { "The Seek Lens glints! Something is hidden " + string.Join(" and ", parts.ToArray()) + " from here." }, null);
        }

        // ---------------- the Bike ----------------
        bool CanBikeHere()
        {
            return World.Cur != null && (World.Cur.kind == "outdoor" || World.Cur.id.StartsWith("cave"));
        }

        void ToggleBike()
        {
            if (save.Count("bike") == 0) { Toast("You don't have a Bike yet. Someone in Meadowbrook might lend you one!"); return; }
            if (save.surfing) { Toast("You can't ride a Bike on the water!"); return; }
            if (!save.biking && !CanBikeHere()) { Toast("No riding indoors! Wait until you're outside."); return; }
            save.biking = !save.biking;
            Sfx("click");
            UpdateBike();
            Toast(save.biking ? "You got on your Bike." : "You got off your Bike.", 1.5f);
        }

        void UpdateBike()
        {
            if (player == null) return;
            if (bikeSr == null)
            {
                var go = new GameObject("Bike");
                bikeSr = go.AddComponent<SpriteRenderer>();
                go.transform.SetParent(player, false);
                bikeSprites = new Sprite[3];
                for (int f = 0; f < 3; f++) bikeSprites[f] = SpriteFactory.ToSprite(SpriteFactory.Bike(f), new Vector2(0.5f, 0.5f));
            }
            bool on = save != null && save.biking;
            bikeSr.gameObject.SetActive(on);
            if (!on) return;
            int f2 = facing == 0 ? 0 : facing == 1 ? 1 : 2;
            bikeSr.sprite = bikeSprites[f2];
            bikeSr.flipX = facing == 3;
            bikeSr.transform.localPosition = new Vector3(0, f2 == 2 ? -0.32f : -0.28f, 0);
            bikeSr.sortingOrder = playerSr.sortingOrder + (facing == 0 ? 1 : -1);
        }

        // ---------------- doors that open, footprints in sand and snow (Gen 3-5 overworld touches) ----------------
        SpriteRenderer doorSr;
        readonly List<SpriteRenderer> prints = new List<SpriteRenderer>();
        readonly List<float> printT = new List<float>();
        Sprite[] printSprites;

        static bool IsDoorChar(char c) { return c == 'D' || c == 'H' || c == 'm' || c == 'G' || c == 'J'; }

        void ShowOpenDoor(Vector2Int at, bool on)
        {
            if (doorSr == null)
            {
                var go = new GameObject("Open door");
                doorSr = go.AddComponent<SpriteRenderer>();
                doorSr.sprite = SpriteFactory.ToSprite(SpriteFactory.OpenDoor(), new Vector2(0.5f, 0.5f));
            }
            doorSr.gameObject.SetActive(on);
            if (!on) return;
            doorSr.transform.position = TileCenter(at);
            doorSr.sortingOrder = playerSr.sortingOrder - 2;
        }

        // walking into a building: the door swings open, you step in, then the screen fades
        IEnumerator EnterDoor(WarpData warp)
        {
            mode = Mode.Cutscene;
            ShowOpenDoor(pos, true);
            Sfx("door");
            float t = 0;
            var from = player.position;
            while (t < 0.22f) { t += Time.deltaTime; player.position = from + new Vector3(0, 0.25f * t / 0.22f, 0); yield return null; }
            playerSr.enabled = false;
            yield return Travel(warp.to, new Vector2Int(warp.tx, warp.ty), warp.face);
            playerSr.enabled = true;
            ShowOpenDoor(pos, false);
        }

        // coming out of a building: the door behind you shows open for a moment
        IEnumerator LeftDoor()
        {
            var behind = pos + new Vector2Int(0, 1);
            if (World.Cur == null || World.Cur.kind != "outdoor" || !IsDoorChar(World.TileAt(behind.x, behind.y))) yield break;
            ShowOpenDoor(behind, true);
            yield return new WaitForSeconds(0.45f);
            ShowOpenDoor(behind, false);
        }

        void LeaveFootprint(Vector2Int at, int face)
        {
            if (World.Cur == null || World.Cur.kind != "outdoor" || save.surfing || save.biking) return;
            char c = World.TileAt(at.x, at.y);
            bool snow = World.Cur.theme == "snow" && (c == '.' || c == ',');
            bool sand = c == 'S' || (World.Cur.theme == "beach" && c == '.');
            if (!sand && !snow) return;
            if (printSprites == null)
                printSprites = new[] { SpriteFactory.ToSprite(SpriteFactory.Footprints(false), new Vector2(0.5f, 0.5f)),
                                       SpriteFactory.ToSprite(SpriteFactory.Footprints(true), new Vector2(0.5f, 0.5f)) };
            SpriteRenderer sr = null; int k = -1;
            for (int i = 0; i < prints.Count; i++) if (printT[i] <= 0f) { sr = prints[i]; k = i; break; }
            if (sr == null)
            {
                if (prints.Count >= 14) { k = 0; for (int i = 1; i < prints.Count; i++) if (printT[i] < printT[k]) k = i; sr = prints[k]; }
                else { var go = new GameObject("Footprints"); sr = go.AddComponent<SpriteRenderer>(); prints.Add(sr); printT.Add(0f); k = prints.Count - 1; }
            }
            sr.sprite = printSprites[snow ? 1 : 0];
            sr.transform.position = TileCenter(at);
            sr.transform.rotation = Quaternion.Euler(0, 0, face == 0 ? 0 : face == 1 ? 180 : face == 2 ? 90 : -90);
            sr.sortingOrder = -9;
            sr.color = Color.white;
            sr.gameObject.SetActive(true);
            printT[k] = 1.6f;
        }

        void UpdateFootprints()
        {
            for (int i = 0; i < prints.Count; i++)
            {
                if (printT[i] <= 0f) continue;
                printT[i] -= Time.deltaTime;
                prints[i].color = new Color(1, 1, 1, Mathf.Clamp01(printT[i] / 0.8f));
                if (printT[i] <= 0f) prints[i].gameObject.SetActive(false);
            }
        }

        void ClearFootprints()
        {
            for (int i = 0; i < prints.Count; i++) { printT[i] = 0f; prints[i].gameObject.SetActive(false); }
        }

        // ---------------- fossils ----------------
        static readonly string[] FossilIds = { "spiral_fossil", "dome_shell_fossil", "root_fossil", "claw_fossil", "skull_fossil",
            "shield_fossil", "cover_fossil", "wing_fossil", "jaw_fossil", "sail_fossil" };
        static readonly int[] FossilSpecies = { 211, 214, 222, 220, 208, 217, 144, 157, 220, 208 };

        void FossilTalk(NpcRt n)
        {
            var have = new List<int>();
            for (int i = 0; i < FossilIds.Length; i++) if (save.Count(FossilIds[i]) > 0) have.Add(i);
            if (have.Count == 0)
            {
                ShowDialog(n.D.name, new[] { "I'm Dr. Flint. I bring ancient MonCubs back to life from their fossils!",
                    "Fossils turn up in caves and hidden in rocky places. Bring me one, and I'll revive it for you." }, null);
                return;
            }
            var opts = new List<string>();
            foreach (int i in have) opts.Add(ItemName(FossilIds[i]));
            opts.Add("Not now");
            ShowChoice(n.D.name, new[] { "Oh! You have a fossil! Shall I bring it back to life?" }, opts.ToArray(), k =>
            {
                if (k >= have.Count) return;
                int i = have[k];
                save.TakeItem(FossilIds[i]);
                var c = Creature.Create(FossilSpecies[i % FossilSpecies.Length], 20);
                save.MarkSeen(c.speciesId); save.MarkCaught(c.speciesId);
                string where;
                if (save.party.Count < 6) { save.party.Add(c); where = c.Name + " joined your team!"; }
                else { save.box.Add(c); where = "Your team is full, so " + c.Name + " went to your Storage Box."; }
                Save();
                Sfx("heal");
                ShowDialog(n.D.name, new[] { "Hmm... hm... There! The " + ItemName(FossilIds[i]) + " came back to life!",
                    "It's " + c.Species.Name + ", a MonCub from long, long ago.", where }, null);
            });
        }

        // ---------------- rematches ----------------
        static int Today() { var t = DateTime.Now; return t.Year * 10000 + t.Month * 100 + t.Day; }

        bool TryOfferRematch(NpcRt n)
        {
            var d = n.D;
            if (d.kind != "trainer" || BadgeCount < 3 || d.team == null || d.team.Length == 0) return false;
            if (save.rematchDay != Today()) { save.rematchDay = Today(); save.rematched.Clear(); }
            if (save.rematched.Contains(d.id)) return false;
            ShowYesNo(d.name, new[] { "Hey, it's you! I've been training hard since you beat me.", "How about a rematch?" }, () =>
            {
                save.rematched.Add(d.id);
                rematchBattle = true;
                StartTrainerBattle(n);
            }, () => ShowDialog(d.name, new[] { "Aw. Come back tomorrow, then!" }, null));
            return true;
        }

        // a rematch team keeps up with you: about your strongest MonCub's level
        int RematchLevel(int baseLevel)
        {
            int top = 1;
            foreach (var c in save.party) top = Mathf.Max(top, c.level);
            return Mathf.Clamp(Mathf.Max(baseLevel + 5, top - 2), 1, 100);
        }
    }
}
