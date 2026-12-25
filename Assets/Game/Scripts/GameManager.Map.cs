using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace MonsterGame
{
    // The Town Map (N key, or Menu > Map): the whole region, where you are, and what's in each place.
    public partial class GameManager
    {
        Texture2D regionTex;
        int mapSel;          // which place the cursor is on (index into SpriteFactory.RegionSpots)
        const float MapScale = 3f;
        Vector2 lastMapMouse;

        // Where the player is on the region map: interiors count as the town/route they're in.
        string MapAreaOf(string mapId)
        {
            for (int depth = 0; depth < 4 && mapId != null; depth++)
            {
                MapData m;
                if (!World.Maps.TryGetValue(mapId, out m)) return null;
                if (m.kind == "outdoor") return m.id;
                if (m.id == "league" || m.id.StartsWith("elite") || m.id == "league_champion") return "league";
                string next = null;
                if (m.warps != null) foreach (var w in m.warps) { next = w.to; MapData nm; if (World.Maps.TryGetValue(w.to, out nm) && nm.kind == "outdoor") break; }
                mapId = next;
            }
            return null;
        }

        void MarkVisited()
        {
            if (save == null || World.Cur == null) return;
            var a = MapAreaOf(World.Cur.id);
            if (a != null && !save.visited.Contains(a)) save.visited.Add(a);
        }

        // Older saves: count everything up to where you are (and your last Gym town) as visited.
        void BackfillVisited()
        {
            if (save.visited.Count > 0) return;
            int far = 0;
            var spots = SpriteFactory.RegionSpots;
            string here = World.Cur != null ? MapAreaOf(World.Cur.id) : null;
            for (int i = 0; i < spots.Count; i++)
            {
                if (spots[i].Id == here) far = Mathf.Max(far, i);
                string gym = "gym" + spots[i].Id.Replace("town", "");
                if (spots[i].IsTown && spots[i].Id != "pebble" && save.defeated.Count > 0 && World.Maps.ContainsKey(gym))
                    foreach (var n in World.Maps[gym].npcs) if (n.kind == "leader" && save.badges.Contains(n.badge)) far = Mathf.Max(far, i);
            }
            for (int i = 0; i <= far; i++) save.visited.Add(spots[i].Id);
        }

        void OpenMap(bool fromTheMenu)
        {
            fromMenu = fromTheMenu;
            if (regionTex == null)
            {
                var themes = new Dictionary<string, string>();
                foreach (var m in World.Maps.Values) if (m.kind == "outdoor") themes[m.id] = m.theme;
                regionTex = SpriteFactory.RegionMap(themes);
            }
            BackfillVisited();
            string here = World.Cur != null ? MapAreaOf(World.Cur.id) : null;
            mapSel = Mathf.Max(0, SpriteFactory.RegionSpots.FindIndex(s => s.Id == here));
            mode = Mode.Map;
        }

        void UpdateMap(GameKeys kb)
        {
            if (kb == null) return;
            int n = SpriteFactory.RegionSpots.Count;
            if (kb.nKey.wasPressedThisFrame || kb.escapeKey.wasPressedThisFrame || kb.xKey.wasPressedThisFrame) { CloseSub(); return; }
            if ((kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame) && CanFlyTo(SpriteFactory.RegionSpots[Mathf.Clamp(mapSel, 0, n - 1)])) { FlyTo(SpriteFactory.RegionSpots[mapSel].Id); return; }
            if (kb.rightArrowKey.wasPressedThisFrame || kb.dKey.wasPressedThisFrame || kb.downArrowKey.wasPressedThisFrame || kb.sKey.wasPressedThisFrame) mapSel = (mapSel + 1) % n;
            if (kb.leftArrowKey.wasPressedThisFrame || kb.aKey.wasPressedThisFrame || kb.upArrowKey.wasPressedThisFrame || kb.wKey.wasPressedThisFrame) mapSel = (mapSel + n - 1) % n;
        }

        Vector2 MapToScreen(Rect r, Vector2 p) { return new Vector2(r.x + p.x * MapScale, r.y + p.y * MapScale); }

        void DrawMap(float vw)
        {
            Fill(new Rect(0, 0, vw, 540), new Color(0.08f, 0.1f, 0.16f));
            var r = new Rect(vw / 2 - SpriteFactory.RegionW * MapScale / 2, 12, SpriteFactory.RegionW * MapScale, SpriteFactory.RegionH * MapScale);
            GUI.DrawTexture(new Rect(r.x - 6, r.y - 6, r.width + 12, r.height + 12), whiteTex(new Color(0.2f, 0.26f, 0.36f)));
            GUI.DrawTexture(r, regionTex);
            var spots = SpriteFactory.RegionSpots;

            // places you haven't been yet are greyed out
            EnsureFxTextures();
            foreach (var s in spots)
            {
                if (save.visited.Contains(s.Id)) continue;
                var c = MapToScreen(r, s.Label);
                var old = GUI.color; GUI.color = new Color(0.1f, 0.12f, 0.18f, 0.45f);
                GUI.DrawTexture(new Rect(c.x - 15, c.y - 15, 30, 30), softDotTex);
                GUI.color = old;
            }

            // the mouse picks a place
            var mouse = Event.current.mousePosition;
            if (Event.current.type == EventType.Repaint && (mouse - lastMapMouse).sqrMagnitude > 1f)
            {
                lastMapMouse = mouse;
                for (int i = 0; i < spots.Count; i++)
                    if ((mouse - MapToScreen(r, spots[i].Label)).sqrMagnitude < 18f * 18f) mapSel = i;
            }

            // the cursor
            var sel = spots[Mathf.Clamp(mapSel, 0, spots.Count - 1)];
            var sc = MapToScreen(r, sel.Label);
            float pulse = 1f + 0.12f * Mathf.Sin(Time.time * 6f);
            float half = (sel.IsTown ? 18f : 14f) * pulse;
            DrawBox(new Rect(sc.x - half, sc.y - half, half * 2, half * 2), new Color(1f, 0.85f, 0.25f), 3f);

            // you are here: a blinking marker over your current place
            string here = World.Cur != null ? MapAreaOf(World.Cur.id) : null;
            Vector2? herePos = null;
            if (here == "league") herePos = SpriteFactory.LeaguePos;
            else { var hs = spots.Find(s => s.Id == here); if (hs != null) herePos = hs.Label; }
            if (herePos.HasValue && Mathf.Repeat(Time.time, 0.9f) < 0.65f)
            {
                var hp = MapToScreen(r, herePos.Value);
                EnsureFxTextures();
                Dot(hp + new Vector2(0, -2), 16f, new Color(0.15f, 0.15f, 0.2f, 1f));
                Dot(hp + new Vector2(0, -2), 12f, new Color(0.9f, 0.2f, 0.2f, 1f));
                Dot(hp + new Vector2(0, -4), 5f, Color.white);
            }

            // the info box
            var info = new Rect(r.x, r.yMax + 12, r.width, 540 - r.yMax - 22);
            Panel(info);
            bool seen = save.visited.Contains(sel.Id);
            MapData m; World.Maps.TryGetValue(sel.Id, out m);
            string name = seen && m != null ? m.name : "???";
            GUI.Label(new Rect(info.x + 16, info.y + 4, 420, 30), "<b><size=22>" + name + "</size></b>" + (sel.Id == here ? "   <color=#FF8A80>You are here</color>" : ""), label);
            GUI.Label(new Rect(info.x + 16, info.y + 34, info.width - 32, 22), seen && m != null ? MapPlaceInfo(m) : "You haven't been here yet.", small);
            if (CanFlyTo(sel)) { if (GUI.Button(new Rect(info.xMax - 190, info.y + 8, 174, 30), "<b>Fly here</b> (A)", button)) FlyTo(sel.Id); }
            else GUI.Label(new Rect(info.xMax - 330, info.y + 10, 314, 24), "<size=14>←/→ move   ·   N or Esc: close</size>", new GUIStyle(small) { alignment = TextAnchor.UpperRight });
            if (CanFlyTo(sel)) { }
            else if (save.Count("sky_whistle") > 0 && sel.IsTown && seen && sel.Id != here && !CanFlyFromHere)
                GUI.Label(new Rect(info.xMax - 330, info.y + 40, 314, 22), "<size=12>You can only fly from outdoors.</size>", new GUIStyle(small) { alignment = TextAnchor.UpperRight });
        }

        // ---------------- Fly (the Sky Whistle) ----------------
        bool CanFlyFromHere { get { return World.Cur != null && World.Cur.kind == "outdoor"; } }
        bool CanFlyTo(SpriteFactory.RegionSpot s)
        {
            if (s == null || !s.IsTown || save.Count("sky_whistle") <= 0 || !CanFlyFromHere) return false;
            string here = World.Cur != null ? MapAreaOf(World.Cur.id) : null;
            return save.visited.Contains(s.Id) && s.Id != here && World.Maps.ContainsKey(s.Id);
        }
        // you land in front of the town's Rest Center (Pebble Town: outside your house)
        Vector2Int FlyPoint(string town)
        {
            MapData c;
            if (World.Maps.TryGetValue("center_" + town, out c))
                foreach (var w in c.warps) if (w.to == town) return new Vector2Int(w.tx, w.ty);
            var m = World.Maps[town];
            if (m.fly != null && m.fly.Length == 2) return new Vector2Int(m.fly[0], m.fly[1]);
            return m.warps.Length > 0 ? new Vector2Int(m.warps[0].x, m.warps[0].y) : new Vector2Int(1, 1);
        }
        void FlyTo(string town)
        {
            fromMenu = false;
            mode = Mode.World;
            save.surfing = false;
            Sfx("throw");
            var at = FlyPoint(town);
            StartCoroutine(Travel(town, at, 0));
        }

        string MapPlaceInfo(MapData m)
        {
            var bits = new List<string>();
            if (m.id.StartsWith("route") || m.id.StartsWith("cave_") || m.id.StartsWith("lake_"))
            {
                int lo = 999, hi = 0;
                if (m.grass != null) foreach (var g in m.grass) if (g.method == "grass") { lo = Mathf.Min(lo, g.min); hi = Mathf.Max(hi, g.max); }
                if (hi > 0) bits.Add("Wild MonCubs: Lv " + lo + "–" + hi);
                int tr = 0, beat = 0;
                if (m.npcs != null) foreach (var n in m.npcs) if (n.kind == "trainer") { tr++; if (save.defeated.Contains(n.id)) beat++; }
                if (tr > 0) bits.Add("Trainers beaten: " + beat + " / " + tr);
                bool water = false; if (m.grass != null) foreach (var g in m.grass) if (g.method != "grass") water = true;
                if (water) bits.Add("Fishing & surfing");
            }
            else
            {
                bits.Add("Rest Center · Mart");
                MapData gym;
                if (World.Maps.TryGetValue("gym" + m.id.Replace("town", ""), out gym) && m.id != "pebble")
                {
                    string ty = gym.theme != null && gym.theme.StartsWith("gym_") ? gym.theme.Substring(4) : "";
                    ty = ty.Length > 0 ? char.ToUpper(ty[0]) + ty.Substring(1) : "";
                    int badge = -1;
                    foreach (var n in gym.npcs) if (n.kind == "leader") badge = n.badge;
                    string bname = badge >= 0 && World.BadgeNames != null && badge < World.BadgeNames.Length ? World.BadgeNames[badge] : "badge";
                    bits.Add("Gym: " + ty + " type  ·  " + bname + (save.badges.Contains(badge) ? " <color=#81C784>✓</color>" : ""));
                }
                if (m.id == "pebble") bits.Add("Dr. Hazel's MonCub Lab");
                if (m.id == "town11") bits.Add("MonCub League");
                foreach (var w in m.warps)
                {
                    if (w.to == "eventide_hideout") bits.Add("<color=#B39DDB>Eventide Hideout</color>");
                    if (w.to == "tower_1f") bits.Add("<color=#B39DDB>Broadcast Tower</color>");
                    if (w.to == "spire_1f") bits.Add("<color=#B39DDB>Umbral Spire</color>");
                }
            }
            return string.Join("   ·   ", bits.ToArray());
        }

        void DrawBox(Rect b, Color c, float t)
        {
            Fill(new Rect(b.x, b.y, b.width, t), c); Fill(new Rect(b.x, b.yMax - t, b.width, t), c);
            Fill(new Rect(b.x, b.y, t, b.height), c); Fill(new Rect(b.xMax - t, b.y, t, b.height), c);
        }

        readonly Dictionary<Color, Texture2D> solidTex = new Dictionary<Color, Texture2D>();
        Texture2D whiteTex(Color c)
        {
            Texture2D t;
            if (solidTex.TryGetValue(c, out t)) return t;
            t = new Texture2D(1, 1); t.SetPixel(0, 0, c); t.Apply();
            solidTex[c] = t;
            return t;
        }
    }
}
