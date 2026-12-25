// Ports of GameManager.Map.cs (Town Map), GameManager.Follow.cs (walking partner), and the Mart and MonDex from GameManager.UI.cs.
import { Mathf, Random, Time, Vector2, Vector3, Color, Rect, GUI, GUIStyle, TextAnchor, Event, GameObject, SpriteRenderer } from "./engine.js";
import { Dex } from "./GameData.js";
import { World } from "./WorldData.js";
import { Items, ItemKind } from "./Items.js";
import { SpriteFactory } from "./SpriteFactory.RegionMap.js";
import "./SpriteFactory.Overworld.js";
import { GameManager, Mode, TileCenter, FacingToDir, DirToFacing } from "./GameManager.js";

const MapScale = 3, DexCols = 8, DexRows = 4;
const pad3 = (n) => String(n).padStart(3, "0");

function WhereFound(s) {
  const where = World.FoundOn.get(s.Id);
  if (where && where.length > 0) return "Found: " + where.slice(0, 3).join(", ") + (where.length > 3 ? " +" + (where.length - 3) + " more" : "");
  for (const o of Dex.Species) if (o.EvolvesTo === s.Id) return "Found: evolve " + o.Name + " (or meet it at higher levels)";
  if (s.Id <= 2) return "Found: chosen as a first partner";
  return s.Legendary ? "Found: somewhere legendary..." : "Found: unknown";
}

Object.assign(GameManager.prototype, {
  // ================= Town Map =================
  MapAreaOf(mapId) {
    for (let depth = 0; depth < 4 && mapId; depth++) {
      const m = World.Maps.get(mapId);
      if (!m) return null;
      if (m.kind === "outdoor") return m.id;
      if (m.id === "league" || m.id.startsWith("elite") || m.id === "league_champion") return "league";
      let next = null;
      for (const w of m.warps || []) { next = w.to; const nm = World.Maps.get(w.to); if (nm && nm.kind === "outdoor") break; }
      mapId = next;
    }
    return null;
  },
  MarkVisited() {
    if (!this.save || !World.Cur) return;
    const a = this.MapAreaOf(World.Cur.id);
    if (a && !this.save.visited.includes(a)) this.save.visited.push(a);
  },
  BackfillVisited() {
    if (this.save.visited.length > 0) return;
    let far = 0;
    const spots = SpriteFactory.RegionSpots, here = World.Cur ? this.MapAreaOf(World.Cur.id) : null;
    for (let i = 0; i < spots.length; i++) {
      if (spots[i].Id === here) far = Math.max(far, i);
      const gym = "gym" + spots[i].Id.replace("town", "");
      if (spots[i].IsTown && spots[i].Id !== "pebble" && this.save.defeated.length > 0 && World.Maps.has(gym))
        for (const n of World.Maps.get(gym).npcs) if (n.kind === "leader" && this.save.badges.includes(n.badge)) far = Math.max(far, i);
    }
    for (let i = 0; i <= far; i++) this.save.visited.push(spots[i].Id);
  },
  OpenMap(fromTheMenu) {
    this.fromMenu = fromTheMenu;
    if (!this.regionTex) {
      const themes = new Map();
      for (const m of World.Maps.values()) if (m.kind === "outdoor") themes.set(m.id, m.theme);
      this.regionTex = SpriteFactory.RegionMap(themes);
    }
    this.BackfillVisited();
    const here = World.Cur ? this.MapAreaOf(World.Cur.id) : null;
    this.mapSel = Math.max(0, SpriteFactory.RegionSpots.findIndex((s) => s.Id === here));
    this.lastMapMouse = new Vector2(-999, -999);
    this.mode = Mode.Map;
  },
  UpdateMap(kb) {
    const n = SpriteFactory.RegionSpots.length;
    if (kb.nKey.wasPressedThisFrame || kb.escapeKey.wasPressedThisFrame || kb.xKey.wasPressedThisFrame) { this.CloseSub(); return; }
    if ((kb.spaceKey.wasPressedThisFrame || kb.enterKey.wasPressedThisFrame) && this.CanFlyTo(SpriteFactory.RegionSpots[Mathf.Clamp(this.mapSel, 0, n - 1)])) { this.FlyTo(SpriteFactory.RegionSpots[this.mapSel].Id); return; }
    if (kb.rightArrowKey.wasPressedThisFrame || kb.dKey.wasPressedThisFrame || kb.downArrowKey.wasPressedThisFrame || kb.sKey.wasPressedThisFrame) this.mapSel = (this.mapSel + 1) % n;
    if (kb.leftArrowKey.wasPressedThisFrame || kb.aKey.wasPressedThisFrame || kb.upArrowKey.wasPressedThisFrame || kb.wKey.wasPressedThisFrame) this.mapSel = (this.mapSel + n - 1) % n;
  },
  DrawMap(vw) {
    const MapToScreen = (r, p) => new Vector2(r.x + p.x * MapScale, r.y + p.y * MapScale);
    this.Fill(new Rect(0, 0, vw, 540), new Color(0.08, 0.1, 0.16, 1));
    const r = new Rect(vw / 2 - (SpriteFactory.RegionW * MapScale) / 2, 12, SpriteFactory.RegionW * MapScale, SpriteFactory.RegionH * MapScale);
    this.Fill(new Rect(r.x - 6, r.y - 6, r.width + 12, r.height + 12), new Color(0.2, 0.26, 0.36, 1));
    GUI.DrawTexture(r, this.regionTex);
    const spots = SpriteFactory.RegionSpots;
    for (const s of spots) {
      if (this.save.visited.includes(s.Id)) continue;
      this.Dot(MapToScreen(r, s.Label), 15, new Color(0.1, 0.12, 0.18, 0.45));
    }
    const mouse = Event.current.mousePosition;
    if (mouse.sub(this.lastMapMouse).sqrMagnitude > 1) {
      this.lastMapMouse = mouse;
      for (let i = 0; i < spots.length; i++) if (mouse.sub(MapToScreen(r, spots[i].Label)).sqrMagnitude < 18 * 18) this.mapSel = i;
    }
    const sel = spots[Mathf.Clamp(this.mapSel, 0, spots.length - 1)], sc = MapToScreen(r, sel.Label);
    const half = (sel.IsTown ? 18 : 14) * (1 + 0.12 * Math.sin(Time.time * 6));
    this.Outline(new Rect(sc.x - half, sc.y - half, half * 2, half * 2), 3, new Color(1, 0.85, 0.25, 1));
    const here = World.Cur ? this.MapAreaOf(World.Cur.id) : null;
    let herePos = null;
    if (here === "league") herePos = SpriteFactory.LeaguePos;
    else { const hs = spots.find((s) => s.Id === here); if (hs) herePos = hs.Label; }
    if (herePos && Mathf.Repeat(Time.time, 0.9) < 0.65) {
      const hp = MapToScreen(r, herePos);
      this.Dot(hp.add(new Vector2(0, -2)), 16, new Color(0.15, 0.15, 0.2, 1));
      this.Dot(hp.add(new Vector2(0, -2)), 12, new Color(0.9, 0.2, 0.2, 1));
      this.Dot(hp.add(new Vector2(0, -4)), 5, Color.white);
    }
    const info = new Rect(r.x, r.yMax + 12, r.width, 540 - r.yMax - 22);
    this.Panel(info);
    const seen = this.save.visited.includes(sel.Id), m = World.Maps.get(sel.Id), name = seen && m ? m.name : "???";
    GUI.Label(new Rect(info.x + 16, info.y + 4, 420, 30), "<b><size=22>" + name + "</size></b>" + (sel.Id === here ? "   <color=#FF8A80>You are here</color>" : ""), this.label);
    GUI.Label(new Rect(info.x + 16, info.y + 34, info.width - 32, 22), seen && m ? this.MapPlaceInfo(m) : "You haven't been here yet.", this.small);
    if (this.CanFlyTo(sel)) { if (GUI.Button(new Rect(info.xMax - 190, info.y + 8, 174, 30), "<b>Fly here</b> (A)", this.button)) this.FlyTo(sel.Id); }
    else GUI.Label(new Rect(info.xMax - 330, info.y + 10, 314, 24), "<size=14>←/→ move   ·   N or Esc: close</size>", GUIStyle.from(this.small, { alignment: TextAnchor.UpperRight }));
    if (this.CanFlyTo(sel)) { /* button drawn above */ }
    else if (this.save.Count("sky_whistle") > 0 && sel.IsTown && seen && sel.Id !== here && !this.CanFlyFromHere())
      GUI.Label(new Rect(info.xMax - 330, info.y + 40, 314, 22), "<size=12>You can only fly from outdoors.</size>", GUIStyle.from(this.small, { alignment: TextAnchor.UpperRight }));
  },
  MapPlaceInfo(m) {
    const bits = [];
    if (m.id.startsWith("route") || m.id.startsWith("cave_") || m.id.startsWith("lake_")) {
      let lo = 999, hi = 0;
      for (const g of m.grass || []) if (g.method === "grass") { lo = Math.min(lo, g.min); hi = Math.max(hi, g.max); }
      if (hi > 0) bits.push("Wild MonCubs: Lv " + lo + "–" + hi);
      let tr = 0, beat = 0;
      for (const n of m.npcs || []) if (n.kind === "trainer") { tr++; if (this.save.defeated.includes(n.id)) beat++; }
      if (tr > 0) bits.push("Trainers beaten: " + beat + " / " + tr);
      if ((m.grass || []).some((g) => g.method !== "grass")) bits.push("Fishing & surfing");
    } else {
      bits.push("Rest Center · Mart");
      const gym = World.Maps.get("gym" + m.id.replace("town", ""));
      if (gym && m.id !== "pebble") {
        let ty = gym.theme && gym.theme.startsWith("gym_") ? gym.theme.substring(4) : "";
        ty = ty.length > 0 ? ty[0].toUpperCase() + ty.substring(1) : "";
        let badge = -1;
        for (const n of gym.npcs) if (n.kind === "leader") badge = n.badge;
        const bname = badge >= 0 && badge < World.BadgeNames.length ? World.BadgeNames[badge] : "badge";
        bits.push("Gym: " + ty + " type  ·  " + bname + (this.save.badges.includes(badge) ? " <color=#81C784>✓</color>" : ""));
      }
      if (m.id === "pebble") bits.push("Dr. Hazel's MonCub Lab");
      if (m.id === "town11") bits.push("MonCub League");
      for (const w of m.warps || []) {
        if (w.to === "eventide_hideout") bits.push("<color=#B39DDB>Eventide Hideout</color>");
        if (w.to === "tower_1f") bits.push("<color=#B39DDB>Broadcast Tower</color>");
        if (w.to === "spire_1f") bits.push("<color=#B39DDB>Umbral Spire</color>");
      }
    }
    return bits.join("   ·   ");
  },

  // ================= Mart =================
  OpenShop(counter, selling) {
    // inside a Mart, the stock belongs to the town outside
    let town = World.Cur.id;
    if (town.startsWith("mart_")) for (const w of World.Cur.warps || []) { const tm = World.Maps.get(w.to); if (tm && tm.kind === "outdoor") { town = tm.id; break; } }
    this.shopTown = town; this.shopCounter = counter || "main";
    this.shopStock = Items.MartStock(town, this.BadgeCount, this.shopCounter);
    this.shopMsg = selling ? "What would you like to sell?" : this.shopCounter === "special" ? "Here are this town's specialties!" : "What would you like?";
    this.shopSelling = !!selling; this.shopScroll = Vector2.zero;
    this.mode = Mode.Shop;
  },
  SellItem(d, n) {
    n = Math.min(n, this.save.Count(d.Id));
    if (n <= 0) return;
    for (let i = 0; i < n; i++) this.save.TakeItem(d.Id);
    this.save.coins += d.Sell * n;
    this.shopMsg = "Sold " + n + " " + d.Name + (n > 1 ? "s" : "") + " for " + d.Sell * n + " Coins.";
    this.Save();
  },
  Buy(d, n) {
    const cost = d.Price * n;
    if (this.save.coins < cost) { this.shopMsg = "You don't have enough Coins."; return; }
    this.save.coins -= cost;
    this.save.AddItem(d.Id, n);
    this.shopMsg = "Bought " + n + " " + d.Name + (n > 1 ? "s" : "") + " for " + cost + " Coins. Thank you!";
    if (d.Id === "catch_orb" && n >= 10) { this.save.AddItem("super_orb", 1); this.shopMsg += " Here's a free Super Orb too!"; }
    this.Save();
  },
  ItemIcon(r, d) {
    if (d.Kind === ItemKind.Orb) GUI.DrawTexture(new Rect(r.x + 4, r.y + 9, 24, 24), this.OrbTex(d.Id));
    else this.Fill(new Rect(r.x + 8, r.y + 13, 16, 16), Items.KindColor(d.Kind));
  },
  DrawShop(vw) {
    this.Fill(new Rect(0, 0, vw, 540), new Color(0.04, 0.07, 0.14, 0.9));
    const area = new Rect(vw / 2 - 450, 20, 900, 500);
    this.Panel(area);
    const stm = World.Maps.get(this.shopTown), townName = stm ? stm.name : World.Cur.name;
    GUI.Label(new Rect(area.x + 14, area.y + 8, 500, 34), "<size=26><b>" + townName + " Mart</b></size>  <size=15>" + (this.shopCounter === "special" ? "Specialty counter" : this.shopCounter.startsWith("dept:") ? ({ "dept:orbs": "Orb counter", "dept:medicine": "Medicine counter", "dept:battle": "Battle & field items", "dept:stones": "Stones & vitamins", "dept:lms": "Learning Machines", "dept:held": "Held items & berries" }[this.shopCounter] || "Counter") : "Main counter") + "</size>", this.label);
    GUI.Label(new Rect(area.xMax - 128, area.y + 12, 120, 26), "Coins: " + this.save.coins, this.small);
    GUI.Label(new Rect(area.x + 14, area.y + 46, area.width - 28, 26), "<color=#FFD54F>" + this.shopMsg + "</color>", this.small);
    if (GUI.Button(new Rect(area.xMax - 340, area.y + 8, 100, 32), this.shopSelling ? "Buy" : "<b>Buy</b>", this.button)) { this.shopSelling = false; this.shopScroll = Vector2.zero; }
    if (GUI.Button(new Rect(area.xMax - 236, area.y + 8, 100, 32), this.shopSelling ? "<b>Sell</b>" : "Sell", this.button)) { this.shopSelling = true; this.shopScroll = Vector2.zero; this.shopMsg = "What would you like to sell?"; }
    const listR = new Rect(area.x + 14, area.y + 78, area.width - 28, area.height - 140);
    if (this.shopSelling) this.DrawSellList(listR);
    else {
      this.shopScroll = GUI.BeginScrollView(listR, this.shopScroll, new Rect(0, 0, listR.width - 20, this.shopStock.length * 46));
      for (let i = 0; i < this.shopStock.length; i++) {
        const d = this.shopStock[i], r = new Rect(0, i * 46, listR.width - 24, 42);
        this.Fill(r, new Color(0.16, 0.19, 0.28, 1));
        this.ItemIcon(r, d);
        GUI.Label(new Rect(r.x + 32, r.y + 2, 220, 22), "<b>" + d.Name + "</b>", this.small);
        GUI.Label(new Rect(r.x + 32, r.y + 21, 430, 20), "<size=12>" + d.Desc + "</size>", this.small);
        GUI.Label(new Rect(r.x + 470, r.y + 10, 110, 24), d.Price + " C", this.small);
        GUI.Label(new Rect(r.x + 570, r.y + 10, 80, 24), "<size=13>Have " + this.save.Count(d.Id) + "</size>", this.small);
        if (GUI.Button(new Rect(r.xMax - 200, r.y + 6, 60, 30), "<size=14>Buy 1</size>", this.button)) this.Buy(d, 1);
        if (GUI.Button(new Rect(r.xMax - 134, r.y + 6, 60, 30), "<size=14>Buy 5</size>", this.button)) this.Buy(d, 5);
        if (GUI.Button(new Rect(r.xMax - 68, r.y + 6, 64, 30), "<size=14>Buy 10</size>", this.button)) this.Buy(d, 10);
      }
      GUI.EndScrollView();
    }
    GUI.Label(new Rect(area.x + 14, area.yMax - 52, 600, 40), "<size=13>" + (this.shopCounter === "special" ? "Every town's specialty counter sells something different. Try them all!" : "Every badge you earn unlocks more supplies at every Mart. Buy 10 Catch Orbs and get a free Super Orb!") + "</size>", this.small);
    if (GUI.Button(new Rect(area.xMax - 150, area.yMax - 54, 136, 44), "Leave (Esc)", this.button)) this.mode = Mode.World;
  },
  DrawSellList(listR) {
    const sell = this.save.bag.filter((b) => { const d = Items.Get(b.id); return b.count > 0 && d && Items.CanSell(d); });
    sell.sort((x, y) => Items.All.indexOf(Items.Get(x.id)) - Items.All.indexOf(Items.Get(y.id)));
    this.shopScroll = GUI.BeginScrollView(listR, this.shopScroll, new Rect(0, 0, listR.width - 20, Math.max(listR.height, sell.length * 46)));
    for (let i = 0; i < sell.length; i++) {
      const d = Items.Get(sell[i].id), r = new Rect(0, i * 46, listR.width - 24, 42);
      this.Fill(r, new Color(0.16, 0.19, 0.28, 1));
      this.ItemIcon(r, d);
      GUI.Label(new Rect(r.x + 32, r.y + 2, 300, 22), "<b>" + d.Name + "</b>", this.small);
      GUI.Label(new Rect(r.x + 32, r.y + 21, 430, 20), "<size=12>You have " + sell[i].count + "</size>", this.small);
      GUI.Label(new Rect(r.x + 470, r.y + 10, 160, 24), d.Sell + " C each", this.small);
      if (GUI.Button(new Rect(r.xMax - 200, r.y + 6, 60, 30), "<size=14>Sell 1</size>", this.button)) this.SellItem(d, 1);
      if (GUI.Button(new Rect(r.xMax - 134, r.y + 6, 60, 30), "<size=14>Sell 5</size>", this.button)) this.SellItem(d, 5);
      if (GUI.Button(new Rect(r.xMax - 68, r.y + 6, 64, 30), "<size=14>Sell all</size>", this.button)) this.SellItem(d, sell[i].count);
    }
    if (sell.length === 0) GUI.Label(new Rect(8, 8, listR.width - 30, 60), "You don't have anything the Mart will buy. Treasures, berries and spare items sell well!", this.small);
    GUI.EndScrollView();
  },

  // ================= MonDex =================
  OpenDex() { this.mode = Mode.Dex; if (this.dexSel == null || this.dexSel < 0) this.dexSel = 0; if (this.dexPage == null) this.dexPage = 0; },
  UpdateDex(kb) {
    const pages = Math.ceil(Dex.Count / (DexCols * DexRows));
    if (kb.mKey.wasPressedThisFrame || kb.escapeKey.wasPressedThisFrame) this.CloseSub();
    if (kb.rightArrowKey.wasPressedThisFrame || kb.dKey.wasPressedThisFrame) this.dexPage = (this.dexPage + 1) % pages;
    if (kb.leftArrowKey.wasPressedThisFrame || kb.aKey.wasPressedThisFrame) this.dexPage = (this.dexPage + pages - 1) % pages;
  },
  DrawDex(vw) {
    const save = this.save, per = DexCols * DexRows, pages = Math.ceil(Dex.Count / per);
    this.Fill(new Rect(0, 0, vw, 540), new Color(0.06, 0.08, 0.16, 0.96));
    GUI.Label(new Rect(20, 10, 600, 40), "<size=28><b>MonDex</b></size>   <size=16>Caught " + save.caughtIds.length + " · Seen " + save.seenIds.length + " · Total " + Dex.Count + "</size>", this.label);
    const x0 = vw / 2 - 470, y0 = 58, cell = 66, numStyle = GUIStyle.from(this.small, { alignment: TextAnchor.MiddleCenter });
    for (let i = 0; i < per; i++) {
      const slot = this.dexPage * per + i;
      if (slot >= Dex.Count) break;
      const id = Dex.Order[slot];
      const r = new Rect(x0 + (i % DexCols) * (cell + 4), y0 + Math.trunc(i / DexCols) * (cell + 18), cell, cell + 14);
      this.Fill(r, id === this.dexSel ? new Color(0.35, 0.45, 0.8, 1) : new Color(0.16, 0.19, 0.28, 1));
      const seen = save.Seen(id), caught = save.Caught(id), old = GUI.color;
      if (!seen) GUI.color = new Color(0, 0, 0, 0.6);
      GUI.DrawTexture(new Rect(r.x + 5, r.y + 2, cell - 10, cell - 10), this.Front(id));
      GUI.color = old;
      GUI.Label(new Rect(r.x, r.y + cell - 10, cell, 22), "<size=11>" + (caught ? "* " : "") + "#" + pad3(Dex.Species[id].DexNo) + "</size>", numStyle);
      if (GUI.Button(r, "", GUIStyle.none)) this.dexSel = id;
    }
    const d = new Rect(x0 + DexCols * (cell + 4) + 10, y0, 930 - DexCols * (cell + 4) - 10, 400);
    this.Panel(d);
    if (this.dexSel >= 0 && this.dexSel < Dex.Count) {
      const s = Dex.Species[this.dexSel], seen = save.Seen(s.Id), old = GUI.color;
      if (!seen) GUI.color = new Color(0, 0, 0, 0.6);
      GUI.DrawTexture(new Rect(d.x + (d.width - 150) / 2, d.y + 8, 150, 150), this.Front(s.Id));
      GUI.color = old;
      GUI.Label(new Rect(d.x + 10, d.y + 160, d.width - 20, 30), "<b>#" + pad3(s.DexNo) + "  " + (seen ? s.Name : "???") + "</b>", this.labelCenter);
      if (seen) {
        const w = s.HasType2 ? 188 : 92;
        this.TypeBadges(d.x + (d.width - w) / 2, d.y + 194, s, 92, 20);
        GUI.Label(new Rect(d.x + 12, d.y + 222, d.width - 24, 80), s.Blurb, this.small);
        const evo = s.Legendary ? "Legendary MonCub" : s.EvolvesTo >= 0 ? "Evolves into " + (save.Seen(s.EvolvesTo) ? Dex.Species[s.EvolvesTo].Name : "???") + " at Lv " + s.EvolveLevel : "Final form";
        GUI.Label(new Rect(d.x + 12, d.y + 305, d.width - 24, 26), "<size=14>" + evo + "</size>", this.small);
        GUI.Label(new Rect(d.x + 12, d.y + 326, d.width - 24, 24), "<size=13>HP " + s.BaseHp + "  ATK " + s.BaseAtk + "  DEF " + s.BaseDef + "  SPD " + s.BaseSpd + "</size>", this.small);
        GUI.Label(new Rect(d.x + 12, d.y + 348, d.width - 24, 50), "<size=12>" + WhereFound(s) + "</size>", this.small);
      } else GUI.Label(new Rect(d.x + 12, d.y + 200, d.width - 24, 60), "Not seen yet. Explore tall grass and battle trainers to find it!", this.small);
    }
    if (GUI.Button(new Rect(x0, 470, 120, 40), "< Prev", this.button)) this.dexPage = (this.dexPage + pages - 1) % pages;
    GUI.Label(new Rect(x0 + 130, 475, 200, 30), "Page " + (this.dexPage + 1) + " / " + pages, this.labelCenter);
    if (GUI.Button(new Rect(x0 + 340, 470, 120, 40), "Next >", this.button)) this.dexPage = (this.dexPage + 1) % pages;
    if (GUI.Button(new Rect(x0 + 800, 470, 130, 40), "Close (M)", this.button)) this.CloseSub();
  },

  // ================= walking partner =================
  SetFollower(c) {
    const turnOn = !!c && !c.following;
    for (const p of this.save.party) p.following = false;
    for (const p of this.save.box) p.following = false;
    if (turnOn) c.following = true;
    this.PlaceFollower();
  },
  EnsureFollowerObject() {
    if (this.followT) return;
    const go = new GameObject("Follower");
    this.followSr = go.AddComponent(SpriteRenderer);
    this.followSr.sortingOrder = 9;
    this.followT = go.transform;
    this.followT.localScale = Vector3.one.mul(0.42);
    go.SetActive(false);
    this.followFront = new Map(); this.followBack = new Map();
    this.followStepping = false; this.followFacing = 0;
  },
  PlaceFollower() {
    this.EnsureFollowerObject();
    if (!this.player) return;
    const behind = this.pos.sub(FacingToDir(this.facing)), ok = this.CanStand(behind) && World.TileAt(behind.x, behind.y) !== "~";
    this.followPos = ok ? behind : this.pos;
    this.followFacing = this.facing; this.followStepping = false;
    this.followBase = TileCenter(this.followPos);
    this.UpdateFollowerSprite();
  },
  FollowerStep(leftTile) {
    if (!this.followT || !this.followPos) return;
    const gap = leftTile.sub(this.followPos);
    if (Math.abs(gap.x) + Math.abs(gap.y) > 1) { this.followPos = leftTile; this.followBase = TileCenter(leftTile); this.followStepping = false; return; }
    if (!(gap.x === 0 && gap.y === 0)) this.followFacing = DirToFacing(gap);
    this.followFrom = TileCenter(this.followPos); this.followTo = TileCenter(leftTile);
    this.followPrevPos = this.followPos; this.followPos = leftTile;
    this.followStepping = true;
  },
  FollowerReverse() {
    if (!this.followT || !this.followStepping) return;
    [this.followFrom, this.followTo] = [this.followTo, this.followFrom];
    [this.followPos, this.followPrevPos] = [this.followPrevPos, this.followPos];
    if (this.followPos.eq(this.pos)) { this.followPos = this.followPrevPos; this.followStepping = false; this.followBase = TileCenter(this.followPos); }
  },
  UpdateFollower() {
    this.EnsureFollowerObject();
    const show = this.FollowerShown;
    if (this.followT.gameObject.activeSelf !== show) this.followT.gameObject.SetActive(show);
    if (!show) return;
    if (!this.followPos) this.PlaceFollower();
    if (this.followStepping) {
      this.followBase = Vector3.Lerp(this.followFrom, this.followTo, Math.min(this.moveT, 1));
      if (!this.moving) { this.followStepping = false; this.followBase = this.followTo; }
    }
    const bob = this.followStepping ? Math.abs(Math.sin(this.moveT * Math.PI)) * 0.12 : Math.abs(Math.sin(Time.time * 2.2)) * 0.04;
    this.followT.position = this.SnapPx(this.followBase.add(new Vector3(0, 0.05 + bob, 0)));
    this.UpdateFollowerSprite();
  },
  UpdateFollowerSprite() {
    const c = this.Follower;
    if (!c || !this.followSr) return;
    const id = c.speciesId * 2 + (c.shiny ? 1 : 0), back = this.followFacing === 1, cache = back ? this.followBack : this.followFront;
    if (!cache.has(id)) cache.set(id, SpriteFactory.ToSprite(back ? this.Back(c) : this.Front(c), new Vector2(0.5, 0.3)));
    this.followSr.sprite = cache.get(id);
    this.followSr.flipX = this.followFacing === 2;
  },
  TryTalkToFollower(front) {
    if (!this.FollowerShown || !this.followPos || !front.eq(this.followPos)) return false;
    const c = this.Follower;
    this.followFacing = DirToFacing(this.pos.sub(this.followPos));
    this.UpdateFollowerSprite();
    const lines = [], hp = c.hp / Math.max(1, c.MaxHp), tile = World.TileAt(this.followPos.x, this.followPos.y), theme = World.Cur ? World.Cur.theme : "";
    if (hp < 0.34) lines.push(c.Name + " looks worn out. A rest at a Rest Center would help!");
    else if (theme === "snow") lines.push(c.Name + " is shivering a little in the cold.");
    else if (theme === "volcanic") lines.push(c.Name + " is feeling the heat around here!");
    else if (theme === "beach") lines.push(c.Name + " is enjoying the sea breeze.");
    else if (theme === "forest") lines.push(c.Name + " is peering into the trees, curious.");
    else if (theme === "city") lines.push(c.Name + " is looking around at all the buildings.");
    else if (SpriteFactory.IsTallGrass(tile)) lines.push(c.Name + " is rustling around in the tall grass.");
    else lines.push(c.Name + [" is happily keeping pace with you!", " is sniffing around, curious about everything.", " gives a happy little hop!", " seems really glad to be out of its orb.", " is looking at you with sparkling eyes."][Random.Range(0, 5)]);
    if (c.level >= 30 && Random.value < 0.4) lines.push(c.Name + " looks proud of how strong it's become.");
    this.ShowDialog("", lines, null);
    return true;
  },
});
Object.defineProperty(GameManager.prototype, "Follower", { get() { if (!this.save) return null; const c = this.save.party.find((x) => x.following); return c && !c.Fainted ? c : null; } });
Object.defineProperty(GameManager.prototype, "FollowerShown", { get() { return !!this.Follower && !!this.player && this.player.gameObject.activeSelf && !this.save.surfing && this.mode !== Mode.Title && this.mode !== Mode.Name && this.mode !== Mode.Intro; } });

export { GameManager };
